import Booking from '../models/bookingModel.js';
import Tour from '../models/tourModel.js';
import User from '../models/userModel.js';
import AppError from '../utils/appError.js';
import catchAsync from '../utils/catchAsync.js';
import sendEmail from '../utils/email.js';

const sendBookingEmail = async ({ email, subject, message }) => {
  if (!email || !process.env.EMAIL_HOST) return;
  try {
    await sendEmail({ email, subject, message });
  } catch (error) {
    // A mail outage must never undo a completed booking decision.
    // eslint-disable-next-line no-console
    console.error('Booking notification could not be sent:', error.message);
  }
};

const isDuplicateReservationError = (error) => error?.code === 11000;

const createReservation = catchAsync(async (req, res, next) => {
  const guests = Number(req.body.guests || 1);
  if (!Number.isInteger(guests) || guests < 1) {
    return next(new AppError('Please select at least one guest.', 400));
  }

  const tour = await Tour.findById(req.params.tourId);
  if (!tour) return next(new AppError('No tour found with that ID.', 404));
  const startDate = new Date(req.body.startDate);
  if (Number.isNaN(startDate.getTime()) || !tour.startDates.some((date) => date.getTime() === startDate.getTime())) {
    return next(new AppError('Please select a valid departure date for this tour.', 400));
  }
  if (startDate < new Date()) return next(new AppError('This departure date has already passed.', 400));
  if (guests > tour.maxGroupSize) {
    return next(new AppError(`This tour allows a maximum of ${tour.maxGroupSize} guests.`, 400));
  }

  const assignedGuide = await User.findOne({
    _id: { $in: tour.guides },
    role: { $in: ['guide', 'lead-guide'] },
  }).select('_id');
  if (!assignedGuide) {
    return next(new AppError('This tour is not currently available for booking.', 409));
  }

  // Price, name, and allowed guest count are always read from MongoDB—not the client.
  const existingReservation = await Booking.findOne({
    user: req.user.id,
    tour: tour.id,
    startDate,
    status: { $in: ['pending', 'confirmed'] },
  });
  if (existingReservation) {
    return next(new AppError('You already have an active reservation for this departure.', 409));
  }

  const bookedSeats = await Booking.aggregate([
    { $match: { tour: tour._id, startDate, status: { $in: ['pending', 'confirmed'] } } },
    { $group: { _id: null, guests: { $sum: '$guests' } } },
  ]);
  const reservedGuests = bookedSeats[0]?.guests || 0;
  if (reservedGuests + guests > tour.maxGroupSize) {
    return next(new AppError(`Only ${tour.maxGroupSize - reservedGuests} place(s) remain for this departure.`, 409));
  }

  let booking;
  try {
    booking = await Booking.create({
      user: req.user.id,
      assignedGuide: assignedGuide.id,
      tour: tour.id,
      startDate,
      price: tour.price * guests,
      guests,
      paid: false,
      status: 'pending',
    });
  } catch (error) {
    if (isDuplicateReservationError(error)) {
      return next(new AppError('You already have an active reservation for this departure.', 409));
    }
    throw error;
  }

  res.status(201).json({
    status: 'success',
    message: 'Reservation created. Your assigned guide will contact you about payment.',
    data: { booking },
  });
});

const getMyBookings = catchAsync(async (req, res) => {
  const bookings = await Booking.find({ user: req.user.id })
    .populate({ path: 'tour', select: 'name imageCover duration maxGroupSize startLocation startDates' })
    .populate({ path: 'assignedGuide', select: 'name email photo role' })
    .sort('-bookedAt');

  res.status(200).json({
    status: 'success',
    results: bookings.length,
    data: bookings,
  });
});

const cancellationDeadlinePassed = (startDate) => Date.now() >= new Date(startDate).getTime() - 24 * 60 * 60 * 1000;

const updateMyBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findOne({ _id: req.params.id, user: req.user.id });
  if (!booking) return next(new AppError('This booking was not found.', 404));
  if (booking.status !== 'pending') return next(new AppError('Only pending bookings can be edited.', 400));

  const guests = Number(req.body.guests);
  if (!Number.isInteger(guests) || guests < 1) return next(new AppError('Please select at least one guest.', 400));
  const tour = await Tour.findById(booking.tour);
  if (!tour) return next(new AppError('The tour for this booking no longer exists.', 404));
  const startDate = new Date(req.body.startDate);
  if (Number.isNaN(startDate.getTime()) || !tour.startDates.some((date) => date.getTime() === startDate.getTime())) {
    return next(new AppError('Please select a valid departure date for this tour.', 400));
  }
  if (startDate < new Date()) return next(new AppError('This departure date has already passed.', 400));
  if (guests > tour.maxGroupSize) return next(new AppError(`This tour allows a maximum of ${tour.maxGroupSize} guests.`, 400));

  const duplicate = await Booking.findOne({
    _id: { $ne: booking.id }, user: req.user.id, tour: tour.id, startDate, status: { $in: ['pending', 'confirmed'] },
  });
  if (duplicate) return next(new AppError('You already have an active reservation for this departure.', 409));

  const bookedSeats = await Booking.aggregate([
    { $match: { _id: { $ne: booking._id }, tour: tour._id, startDate, status: { $in: ['pending', 'confirmed'] } } },
    { $group: { _id: null, guests: { $sum: '$guests' } } },
  ]);
  const reservedGuests = bookedSeats[0]?.guests || 0;
  if (reservedGuests + guests > tour.maxGroupSize) return next(new AppError(`Only ${tour.maxGroupSize - reservedGuests} place(s) remain for this departure.`, 409));

  booking.guests = guests;
  booking.startDate = startDate;
  booking.price = tour.price * guests;
  try {
    await booking.save();
  } catch (error) {
    if (isDuplicateReservationError(error)) {
      return next(new AppError('You already have an active reservation for this departure.', 409));
    }
    throw error;
  }
  const populatedBooking = await booking.populate([
    { path: 'tour', select: 'name imageCover duration startLocation' },
    { path: 'assignedGuide', select: 'name email photo role' },
  ]);
  res.status(200).json({ status: 'success', message: 'Booking updated successfully.', data: { booking: populatedBooking } });
});

const cancelMyBooking = catchAsync(async (req, res, next) => {
  const booking = await Booking.findOne({ _id: req.params.id, user: req.user.id });
  if (!booking) return next(new AppError('This booking was not found.', 404));
  if (booking.status === 'cancelled') return next(new AppError('This booking is already cancelled.', 400));
  if (cancellationDeadlinePassed(booking.startDate)) {
    return next(new AppError('Bookings can only be cancelled until 24 hours before departure.', 400));
  }

  booking.status = 'cancelled';
  await booking.save();
  res.status(200).json({ status: 'success', message: 'Your booking was cancelled.', data: { booking } });
});

const getMyAssignedBookings = catchAsync(async (req, res) => {
  const bookings = await Booking.find({ assignedGuide: req.user.id })
    .populate({ path: 'tour', select: 'name imageCover duration startLocation' })
    .populate({ path: 'user', select: 'name email photo' })
    .sort('-bookedAt');

  res.status(200).json({ status: 'success', results: bookings.length, data: bookings });
});

const requestBookingRejection = catchAsync(async (req, res, next) => {
  const booking = await Booking.findOne({ _id: req.params.id, assignedGuide: req.user.id });
  if (!booking) return next(new AppError('This assignment was not found.', 404));
  if (booking.status === 'cancelled') return next(new AppError('This booking is already cancelled.', 400));
  if (booking.guideRejectionRequest?.status === 'pending') {
    return next(new AppError('A rejection request for this assignment is already pending.', 409));
  }

  const reason = req.body.reason?.trim();
  if (!reason) return next(new AppError('Please tell the administrator why this session should be rejected.', 400));

  booking.guideRejectionRequest = { reason, status: 'pending', requestedAt: new Date() };
  await booking.save();
  res.status(200).json({ status: 'success', message: 'Your rejection request was sent to an administrator.', data: { booking } });
});

const getRejectionRequests = catchAsync(async (req, res) => {
  const bookings = await Booking.find({ 'guideRejectionRequest.status': 'pending' })
    .populate({ path: 'tour', select: 'name duration' })
    .populate({ path: 'user', select: 'name email' })
    .populate({ path: 'assignedGuide', select: 'name email' })
    .sort('-guideRejectionRequest.requestedAt');
  res.status(200).json({ status: 'success', results: bookings.length, data: bookings });
});

const reviewRejectionRequest = catchAsync(async (req, res, next) => {
  const { decision } = req.body;
  if (!['approved', 'declined'].includes(decision)) return next(new AppError('Decision must be approved or declined.', 400));
  const booking = await Booking.findById(req.params.id);
  if (!booking || booking.guideRejectionRequest?.status !== 'pending') {
    return next(new AppError('No pending guide rejection request was found.', 404));
  }
  booking.guideRejectionRequest.status = decision;
  booking.guideRejectionRequest.reviewedAt = new Date();
  booking.guideRejectionRequest.reviewedBy = req.user.id;
  let replacementGuide;
  const previousGuide = await User.findById(booking.assignedGuide).select('name email');
  if (decision === 'approved') {
    const tour = await Tour.findById(booking.tour);
    replacementGuide = await User.findOne({
      _id: { $in: tour?.guides || [], $ne: booking.assignedGuide },
      role: { $in: ['guide', 'lead-guide'] },
    });
    if (replacementGuide) booking.assignedGuide = replacementGuide.id;
    else booking.status = 'cancelled';
  }
  await booking.save();
  const populatedBooking = await booking.populate([
    { path: 'tour', select: 'name duration' },
    { path: 'user', select: 'name email' },
    { path: 'assignedGuide', select: 'name email' },
  ]);
  if (decision === 'approved') {
    const session = new Date(booking.startDate).toLocaleDateString('en-US');
    if (replacementGuide) {
      await Promise.all([
        sendBookingEmail({ email: populatedBooking.user.email, subject: 'Your Tourvesta guide has changed', message: `Your ${populatedBooking.tour.name} departure on ${session} is still confirmed. Your new guide is ${replacementGuide.name}.` }),
        sendBookingEmail({ email: replacementGuide.email, subject: 'New Tourvesta assignment', message: `You have been assigned to guide ${populatedBooking.tour.name} on ${session}.` }),
        sendBookingEmail({ email: previousGuide?.email, subject: 'Tourvesta assignment released', message: `Your request to be released from ${populatedBooking.tour.name} on ${session} was approved.` }),
      ]);
    } else {
      await Promise.all([
        sendBookingEmail({ email: populatedBooking.user.email, subject: 'Your Tourvesta booking was cancelled', message: `We could not find a replacement guide for ${populatedBooking.tour.name} on ${session}, so your booking has been cancelled.` }),
        sendBookingEmail({ email: previousGuide?.email, subject: 'Tourvesta assignment released', message: `Your request to be released from ${populatedBooking.tour.name} on ${session} was approved. No replacement guide was available, so the booking was cancelled.` }),
      ]);
    }
  }
  res.status(200).json({ status: 'success', message: decision === 'declined' ? 'Guide request declined.' : replacementGuide ? 'Guide released and booking reassigned.' : 'Guide released and booking cancelled because no replacement was available.', data: { booking: populatedBooking } });
});

export default { createReservation, getMyBookings, updateMyBooking, cancelMyBooking, getMyAssignedBookings, requestBookingRejection, getRejectionRequests, reviewRejectionRequest };

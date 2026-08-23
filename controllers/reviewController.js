import mongoose from 'mongoose';
import Review from '../models/reviewModel.js';
import AppError from '../utils/appError.js';
import catchAsync from '../utils/catchAsync.js';
import factory from './handlerFactory.js';

const setTourUserIds = (req, res, next) => {
  if (!req.body.tour) req.body.tour = req.params.tourId;
  // Never trust a user id sent by the client. The authenticated user's ObjectId
  // is the only identity allowed to be stored on a review.
  req.body.user = req.user._id;
  next();
};

const hideReviewerDetailsForGuides = (reviews) =>
  reviews.map((review) => {
    const sanitizedReview = review.toObject();
    delete sanitizedReview.user;
    return sanitizedReview;
  });

const getAllReviews = catchAsync(async (req, res) => {
  const reviews = await Review.find().populate({
    path: 'tour',
    select: 'name',
  });

  res.status(200).json({
    status: 'success',
    results: reviews.length,
    data:
      req.user.role === 'guide' || req.user.role === 'lead-guide'
        ? hideReviewerDetailsForGuides(reviews)
        : reviews,
  });
});
const createReview = catchAsync(async (req, res, next) => {
  if (!req.body.tour) {
    return next(new AppError('Please select a tour before publishing a review.', 400));
  }

  const review = await Review.create({
    review: req.body.review,
    rating: req.body.rating,
    tour: req.body.tour,
    user: req.user._id,
  });

  res.status(201).json({
    status: 'success',
    message: 'Review created successfully.',
    data: { data: review },
  });
});
const deleteReview = factory.deleteOne(Review);
const updateReview = catchAsync(async (req, res, next) => {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    {
      review: req.body.review,
      rating: req.body.rating,
    },
    { new: true, runValidators: true },
  );

  if (!review) return next(new AppError('No Document found with that ID!', 404));

  res.status(200).json({
    status: 'success',
    message: 'Review updated successfully.',
    data: { data: review },
  });
});

const restrictReviewOwner = catchAsync(async (req, res, next) => {
  if (req.user.role === 'admin') return next();

  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(new AppError('Invalid review ID.', 400));
  }

  const review = await Review.collection.findOne(
    { _id: new mongoose.Types.ObjectId(req.params.id) },
    { projection: { user: 1 } },
  );

  if (!review) return next(new AppError('No Document found with that ID!', 404));

  if (review.user.toString() !== req.user._id.toString()) {
    return next(new AppError('You can only modify your own reviews.', 403));
  }

  next();
});
const getReview = catchAsync(async (req, res, next) => {
  const review = await Review.findById(req.params.id).populate({
    path: 'tour',
    select: 'name',
  });

  if (!review) return next(new AppError('No Document found with that ID!', 404));

  res.status(200).json({
    status: 'success',
    data:
      req.user.role === 'guide' || req.user.role === 'lead-guide'
        ? hideReviewerDetailsForGuides([review])[0]
        : review,
  });
});

const getReviewByUserId = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const { ObjectId } = mongoose.Types;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new AppError('Invalid user ID', 400));
  }

  const reviews = await Review.find({ user: ObjectId.createFromHexString(id) }).select('+createdAt');

  res.json({
    status: 'success',
    results: reviews.length,
    data:
      req.user.role === 'guide' || req.user.role === 'lead-guide'
        ? hideReviewerDetailsForGuides(reviews)
        : reviews,
  });
});

const getMyReviews = catchAsync(async (req, res) => {
  const reviews = await Review.find({ user: req.user.id }).populate({
    path: 'tour',
    select: 'name',
  });

  res.status(200).json({
    status: 'success',
    results: reviews.length,
    data: reviews,
  });
});

export default {
  getAllReviews,
  createReview,
  deleteReview,
  updateReview,
  setTourUserIds,
  getReview,
  getReviewByUserId,
  getMyReviews,
  restrictReviewOwner,
};

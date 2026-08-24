import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import Booking from '../models/bookingModel.js';

const id = () => new mongoose.Types.ObjectId();

const validBooking = () => new Booking({
  tour: id(),
  user: id(),
  assignedGuide: id(),
  price: 500,
  guests: 2,
  startDate: new Date('2030-06-15T10:00:00.000Z'),
});

test('a reservation must select a departure date', () => {
  const booking = validBooking();
  booking.startDate = undefined;
  const error = booking.validateSync();

  assert.ok(error?.errors.startDate);
});

test('a reservation records the selected departure and starts pending', () => {
  const booking = validBooking();
  const error = booking.validateSync();

  assert.equal(error, undefined);
  assert.equal(booking.status, 'pending');
  assert.equal(booking.startDate.toISOString(), '2030-06-15T10:00:00.000Z');
});

test('a guide rejection request has an auditable pending state', () => {
  const booking = validBooking();
  booking.guideRejectionRequest = {
    reason: 'I have a medical appointment at the same time.',
    status: 'pending',
    requestedAt: new Date(),
  };
  const error = booking.validateSync();

  assert.equal(error, undefined);
  assert.equal(booking.guideRejectionRequest.status, 'pending');
});

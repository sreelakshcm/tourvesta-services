import { Router } from 'express';
import authController from '../controllers/authController.js';
import bookingController from '../controllers/bookingController.js';

const router = Router();

router.use(authController.protect);
router.get('/me', authController.restrictTo('user'), bookingController.getMyBookings);
router.patch('/me/:id', authController.restrictTo('user'), bookingController.updateMyBooking);
router.delete('/me/:id', authController.restrictTo('user'), bookingController.cancelMyBooking);
router.post('/:tourId', authController.restrictTo('user'), bookingController.createReservation);
router.get('/assigned', authController.restrictTo('guide', 'lead-guide'), bookingController.getMyAssignedBookings);
router.patch('/:id/rejection-request', authController.restrictTo('guide', 'lead-guide'), bookingController.requestBookingRejection);
router.get('/rejection-requests', authController.restrictTo('admin'), bookingController.getRejectionRequests);
router.patch('/:id/rejection-request/review', authController.restrictTo('admin'), bookingController.reviewRejectionRequest);

export default router;

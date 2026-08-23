import express from 'express';
import reviewController from '../controllers/reviewController.js';
import authController from '../controllers/authController.js';

const router = express.Router({
  mergeParams: true,
});

router.use(authController.protect);

router
  .route('/')
  .get(reviewController.getAllReviews)
  .post(
    authController.restrictTo('user'),
    reviewController.setTourUserIds,
    reviewController.createReview
  );

router.get('/me', reviewController.getMyReviews);

router
  .route('/user/:id')
  .get(reviewController.getReviewByUserId);

router
  .route('/:id')
  .get(reviewController.getReview)
  .patch(
    authController.restrictTo('user'),
    reviewController.restrictReviewOwner,
    reviewController.updateReview
  )
  .delete(
    authController.restrictTo('user', 'admin'),
    reviewController.restrictReviewOwner,
    reviewController.deleteReview
  );

export default router;

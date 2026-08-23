import { Router } from 'express';
import userController from '../controllers/userController.js';
import authController from '../controllers/authController.js';
import rateLimit from 'express-rate-limit';

const router = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many authentication attempts. Please try again in 15 minutes.',
});

router.post('/signup', authLimiter, authController.uploadSignupPhoto, authController.signUp);
router.post('/login', authLimiter, authController.login);
router.post('/logout', authController.logout);
router.post('/forgotPassword', authLimiter, authController.forgotPassword);
router.patch('/resetPassword/:token', authLimiter, authController.resetPassword);

//middleware
router.use(authController.protect); // protects all below routes, only after login we can use below routes

router.patch('/updatePassword', authController.updatePassword);
router.get('/me', userController.getMe, userController.getUser);
router.patch('/updateMe', userController.uploadUserPhoto, userController.updateMe);
router.delete('/deleteMyPhoto', userController.deleteMyPhoto);
router.delete('/deleteMe', userController.deleteMe);
router.post('/apply-for-guide', userController.applyForGuide);

router.use(authController.restrictTo('admin'));

router.post('/invitations', userController.createRoleInvitation);
router.get('/guide-applications', userController.getGuideApplications);
router.patch('/:id/role', userController.updateUserRole);

router
  .route('/')
  .get(userController.getAllUsers)
  .post(userController.createUser);

router
  .route('/:id')
  .get(userController.getUser)
  .delete(userController.deleteUser)
  .patch(userController.updateUser);

export default router;

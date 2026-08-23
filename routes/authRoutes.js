import express from 'express';
import authController from '../controllers/authController.js';

const router = express.Router();

router.route('/refresh').get(authController.refreshToken);
router.route('/logout').post(authController.logout);

export default router;

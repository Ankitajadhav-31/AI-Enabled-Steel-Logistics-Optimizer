const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const authController = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validation.middleware');

router.post('/register', [
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('firstName').notEmpty().withMessage('First name is required'),
  body('lastName').notEmpty().withMessage('Last name is required'),
  validate,
], authController.register);

router.post('/login', [
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('password').notEmpty().withMessage('Password is required'),
  validate,
], authController.login);

router.get('/me', protect, authController.getMe);
router.post('/logout', protect, authController.logout);
router.post('/refresh', authController.refresh);

// Password Reset with OTP
router.post('/forgot-password', [
  body('email').isEmail().withMessage('Please provide a valid email'),
  validate,
], authController.forgotPassword);

router.post('/reset-password', [
  body('email').isEmail().withMessage('Please provide a valid email'),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits'),
  body('newPassword').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  validate,
], authController.resetPassword);

router.post('/resend-otp', [
  body('email').isEmail().withMessage('Please provide a valid email'),
  validate,
], authController.resendOtp);

module.exports = router;

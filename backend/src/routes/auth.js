const express = require('express');
const router = express.Router();
const {
  register, login, logout, refreshToken,
  initTOTP, enableTOTP, disableTOTP, getMe,
  registerValidators, loginValidators,
} = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

router.post('/register', registerValidators, register);
router.post('/login', loginValidators, login);
router.post('/logout', authenticate, logout);
router.post('/refresh', refreshToken);
router.get('/me', authenticate, getMe);

// TOTP
router.post('/totp/init', authenticate, initTOTP);
router.post('/totp/enable', authenticate, enableTOTP);
router.post('/totp/disable', authenticate, disableTOTP);

module.exports = router;

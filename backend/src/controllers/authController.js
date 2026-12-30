const User = require('../models/User');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { generateTOTPSecret, verifyTOTPToken, generateQRCode } = require('../utils/totp');
const { body } = require('express-validator');
const validate = require('../middleware/validate');

// ─── Validators ────────────────────────────────────────────────────────────────
const registerValidators = [
  body('username').trim().isLength({ min: 3, max: 30 }).withMessage('Username must be 3-30 chars'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 chars'),
  validate,
];

const loginValidators = [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
  validate,
];

// ─── Controllers ───────────────────────────────────────────────────────────────

const register = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    const exists = await User.findOne({ $or: [{ email }, { username }] });
    if (exists) {
      const field = exists.email === email ? 'Email' : 'Username';
      return res.status(409).json({ message: `${field} already in use` });
    }

    const user = await User.create({ username, email, password, role: 'superadmin',});
    const accessToken = generateAccessToken(user._id, user.role);
    const refreshToken = generateRefreshToken(user._id);

    await User.findByIdAndUpdate(user._id, { $push: { refreshTokens: refreshToken } });

    res.status(201).json({
      message: 'Registration successful',
      accessToken,
      refreshToken,
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        totpEnabled: user.totpEnabled,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: 'Server error during registration' });
  }
};

const login = async (req, res) => {
  try {
    const { email, password, totpToken } = req.body;

    const user = await User.findOne({ email }).select('+password +totpSecret +refreshTokens');
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    if (!user.isActive) return res.status(403).json({ message: 'Account deactivated' });
    if (user.isBanned) {
      return res.status(403).json({
        message: 'Your account has been blocked by admin',
      });
    }

    const valid = await user.comparePassword(password);
    if (!valid) return res.status(401).json({ message: 'Invalid credentials' });

    // TOTP check
    if (user.totpEnabled) {
      if (!totpToken) {
        return res.status(200).json({ requiresTOTP: true, message: 'TOTP code required' });
      }
      const totpValid = verifyTOTPToken(user.totpSecret, totpToken);
      if (!totpValid) return res.status(401).json({ message: 'Invalid TOTP code' });
    }

    const accessToken = generateAccessToken(user._id, user.role);
    const refreshToken = generateRefreshToken(user._id);

    // Store refresh token (keep last 5)
    const tokens = [...(user.refreshTokens || []), refreshToken].slice(-5);
    await User.findByIdAndUpdate(user._id, {
      refreshTokens: tokens,
      status: 'online',
      lastSeen: new Date(),
    });

    res.json({
      message: 'Login successful',
      accessToken,
      refreshToken,
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        status: 'online',
        totpEnabled: user.totpEnabled,
        customStatus: user.customStatus,
        dmPrivacy: user.dmPrivacy,
        bio: user.bio,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error during login' });
  }
};

const refreshToken = async (req, res) => {
  try {
    const { refreshToken: token } = req.body;
    if (!token) return res.status(401).json({ message: 'Refresh token required' });

    const decoded = verifyRefreshToken(token);
    const user = await User.findById(decoded.userId).select('+refreshTokens');
    if (!user || !user.refreshTokens.includes(token)) {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }
    if (!user.isActive || user.isBanned) {
      return res.status(403).json({
        message: 'Account is inactive or blocked by admin',
      });
    }

    const newAccessToken = generateAccessToken(user._id, user.role);
    const newRefreshToken = generateRefreshToken(user._id);

    // Rotate refresh token
    const tokens = user.refreshTokens.filter((t) => t !== token);
    tokens.push(newRefreshToken);
    await User.findByIdAndUpdate(user._id, { refreshTokens: tokens.slice(-5) });

    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  } catch {
    res.status(401).json({ message: 'Invalid or expired refresh token' });
  }
};

const logout = async (req, res) => {
  try {
    const { refreshToken: token } = req.body;
    if (token) {
      await User.findByIdAndUpdate(req.user._id, {
        $pull: { refreshTokens: token },
        status: 'offline',
        lastSeen: new Date(),
      });
    }
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─── TOTP setup ────────────────────────────────────────────────────────────────
const initTOTP = async (req, res) => {
  try {
    const secret = generateTOTPSecret(req.user.email);
    await User.findByIdAndUpdate(req.user._id, { totpTempSecret: secret.base32 });
    const qr = await generateQRCode(secret.otpauth_url);
    res.json({ secret: secret.base32, qrCode: qr });
  } catch (err) {
    res.status(500).json({ message: 'Failed to initialize TOTP' });
  }
};

const enableTOTP = async (req, res) => {
  try {
    const { token } = req.body;
    const user = await User.findById(req.user._id).select('+totpTempSecret');
    if (!user.totpTempSecret) return res.status(400).json({ message: 'TOTP not initialized' });

    const valid = verifyTOTPToken(user.totpTempSecret, token);
    if (!valid) return res.status(400).json({ message: 'Invalid TOTP token' });

    await User.findByIdAndUpdate(req.user._id, {
      totpSecret: user.totpTempSecret,
      totpEnabled: true,
      totpTempSecret: null,
    });
    res.json({ message: 'TOTP enabled successfully' });
  } catch {
    res.status(500).json({ message: 'Failed to enable TOTP' });
  }
};

const disableTOTP = async (req, res) => {
  try {
    const { token } = req.body;
    const user = await User.findById(req.user._id).select('+totpSecret');
    if (!user.totpEnabled) return res.status(400).json({ message: 'TOTP not enabled' });

    const valid = verifyTOTPToken(user.totpSecret, token);
    if (!valid) return res.status(400).json({ message: 'Invalid TOTP token' });

    await User.findByIdAndUpdate(req.user._id, {
      totpSecret: null,
      totpEnabled: false,
    });
    res.json({ message: 'TOTP disabled' });
  } catch {
    res.status(500).json({ message: 'Failed to disable TOTP' });
  }
};

const getMe = async (req, res) => {
  res.json({ user: req.user });
};

module.exports = {
  register,
  login,
  logout,
  refreshToken,
  initTOTP,
  enableTOTP,
  disableTOTP,
  getMe,
  registerValidators,
  loginValidators,
};

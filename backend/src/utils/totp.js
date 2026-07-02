const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

const generateTOTPSecret = (email) => {
  const secret = speakeasy.generateSecret({
    name: `ChatApp (${email})`,
    length: 20,
  });
  return secret;
};

const verifyTOTPToken = (secret, token) => {
  return speakeasy.totp.verify({
    secret,
    encoding: 'base32',
    token,
    window: 1, // allow 30s drift
  });
};

const generateQRCode = async (otpauthUrl) => {
  return QRCode.toDataURL(otpauthUrl);
};

module.exports = { generateTOTPSecret, verifyTOTPToken, generateQRCode };

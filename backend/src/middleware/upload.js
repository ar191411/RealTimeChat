const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/mkv', 'video/mov', 'video/avi', 'video/webm', 'video/quicktime'];
const ALLOWED_AUDIO_TYPES = ['audio/mpeg', 'audio/mp3', 'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/aac', 'audio/flac', 'audio/webm'];
const ALLOWED_DOC_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'application/zip',
  'application/x-zip-compressed',
];

const ALL_ALLOWED = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES, ...ALLOWED_AUDIO_TYPES, ...ALLOWED_DOC_TYPES];

const getSubDir = (mimeType) => {
  if (ALLOWED_IMAGE_TYPES.includes(mimeType)) return 'images';
  if (ALLOWED_VIDEO_TYPES.includes(mimeType)) return 'videos';
  if (ALLOWED_AUDIO_TYPES.includes(mimeType)) return 'audio';
  return 'documents';
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const subDir = getSubDir(file.mimetype);
    const dir = path.join(__dirname, '../../uploads', subDir);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  if (ALL_ALLOWED.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype} not allowed`), false);
  }
};

const getFileSizeLimit = (mimeType) => {
  if (ALLOWED_IMAGE_TYPES.includes(mimeType)) {
    return parseInt(process.env.MAX_FILE_SIZE_IMAGE) || 10 * 1024 * 1024;
  }
  if (ALLOWED_VIDEO_TYPES.includes(mimeType)) {
    return parseInt(process.env.MAX_FILE_SIZE_VIDEO) || 50 * 1024 * 1024;
  }
  if (ALLOWED_AUDIO_TYPES.includes(mimeType)) {
    return parseInt(process.env.MAX_FILE_SIZE_AUDIO) || 25 * 1024 * 1024;
  }
  return parseInt(process.env.MAX_FILE_SIZE_DOC) || 25 * 1024 * 1024;
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 }, // max 50MB absolute limit
});

// Determine file type for DB
const getFileType = (mimeType) => {
  if (mimeType === 'image/gif') return 'gif';
  if (ALLOWED_IMAGE_TYPES.includes(mimeType)) return 'image';
  if (ALLOWED_VIDEO_TYPES.includes(mimeType)) return 'video';
  if (ALLOWED_AUDIO_TYPES.includes(mimeType)) return 'audio';
  return 'document';
};

// Validate file size per type after multer runs
const validateFileSize = (req, res, next) => {
  if (!req.file && (!req.files || req.files.length === 0)) return next();

  const files = req.file ? [req.file] : req.files;
  for (const file of files) {
    const limit = getFileSizeLimit(file.mimetype);
    if (file.size > limit) {
      fs.unlinkSync(file.path);
      return res.status(400).json({ message: `${file.originalname} exceeds size limit` });
    }
  }
  next();
};

// Avatar upload (images only, 5MB)
const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = path.join(__dirname, '../../uploads/avatars');
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${uuidv4()}${ext}`);
    },
  }),
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only images allowed for avatar'), false);
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

module.exports = { upload, avatarUpload, validateFileSize, getFileType };

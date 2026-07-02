const express = require('express');
const router = express.Router();
const {
  getGroupMessages, sendGroupMessage,
  getDMConversations, getDMMessages, sendDMMessage,
  editMessage, deleteMessage, reactToMessage,
  searchMessages, flagMessage,
} = require('../controllers/messageController');
const { authenticate } = require('../middleware/auth');
const { upload, validateFileSize } = require('../middleware/upload');
const { uploadLimiter } = require('../middleware/rateLimiter');

// Group messages
router.get('/group/:groupId', authenticate, getGroupMessages);
router.post('/group/:groupId', authenticate, uploadLimiter, upload.array('files', 5), validateFileSize, sendGroupMessage);

// DMs
router.get('/dm/conversations', authenticate, getDMConversations);
router.get('/dm/:conversationId', authenticate, getDMMessages);
router.post('/dm/:recipientId', authenticate, uploadLimiter, upload.array('files', 5), validateFileSize, sendDMMessage);

// Message actions
router.put('/:id', authenticate, editMessage);
router.delete('/:id', authenticate, deleteMessage);
router.post('/:id/react', authenticate, reactToMessage);
router.post('/:id/flag', authenticate, flagMessage);

// Search
router.get('/search', authenticate, searchMessages);

module.exports = router;

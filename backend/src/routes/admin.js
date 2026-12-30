const express = require('express');
const router = express.Router();
const {
  getUsers, updateUser, deleteUser, blockUser,
  adminGetGroups, adminDeleteGroup,
  getFlaggedMessages, moderateMessage, banUserFromGroup,
  getAnalytics,
} = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');

const adminOnly = [authenticate, authorize('admin', 'superadmin')];

router.get('/analytics', ...adminOnly, getAnalytics);

// User management
router.get('/users', ...adminOnly, getUsers);
router.put('/users/:id', ...adminOnly, updateUser);
router.delete('/users/:id', ...adminOnly, deleteUser);
router.post('/users/:id/block', ...adminOnly, blockUser);

// Group management
router.get('/groups', ...adminOnly, adminGetGroups);
router.delete('/groups/:id', ...adminOnly, adminDeleteGroup);

// Content moderation
router.get('/flagged', ...adminOnly, getFlaggedMessages);
router.put('/messages/:id/moderate', ...adminOnly, moderateMessage);
router.post('/groups/:groupId/ban/:userId', ...adminOnly, banUserFromGroup);

module.exports = router;

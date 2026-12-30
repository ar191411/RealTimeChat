const express = require('express');
const router = express.Router();
const {
  getProfile, updateProfile, updateAvatar, updateStatus,
  blockUser, unblockUser, sendFriendRequest, respondFriendRequest,
  getFriendRequests, searchUsers, getBlockedUsers, getMyFriends,
} = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');
const { avatarUpload } = require('../middleware/upload');

router.get('/search', authenticate, searchUsers);
router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));
router.put('/me', authenticate, updateProfile);
router.put('/me/avatar', authenticate, avatarUpload.single('avatar'), updateAvatar);
router.put('/me/status', authenticate, updateStatus);
router.get('/me/blocked', authenticate, getBlockedUsers);
router.get('/me/friend-requests', authenticate, getFriendRequests);
router.get('/me/friends', authenticate, getMyFriends);

router.get('/:id', authenticate, getProfile);
router.post('/:userId/block', authenticate, blockUser);
router.delete('/:userId/block', authenticate, unblockUser);
router.post('/:userId/friend-request', authenticate, sendFriendRequest);
router.put('/:userId/friend-request', authenticate, respondFriendRequest);

module.exports = router;

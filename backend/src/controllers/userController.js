const User = require('../models/User');
const Message = require('../models/Message');
const DirectMessage = require('../models/DirectMessage');
const Notification = require('../models/Notification');
const path = require('path');
const fs = require('fs');

const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.params.id || req.user._id)
      .select('-password -refreshTokens -totpSecret -totpTempSecret -friendRequests -blockedUsers');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const updateProfile = async (req, res) => {
  try {
    const { username, bio, customStatus, dmPrivacy } = req.body;
    const updates = {};

    if (username) {
      const existing = await User.findOne({ username, _id: { $ne: req.user._id } });
      if (existing) return res.status(409).json({ message: 'Username already taken' });
      updates.username = username;
    }
    if (bio !== undefined) updates.bio = bio;
    if (customStatus !== undefined) updates.customStatus = customStatus;
    if (dmPrivacy && ['everyone', 'friends', 'none'].includes(dmPrivacy)) {
      updates.dmPrivacy = dmPrivacy;
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true })
      .select('-password -refreshTokens -totpSecret');
    res.json({ user });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const updateAvatar = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    // Delete old avatar if it exists
    const user = await User.findById(req.user._id);
    if (user.avatar) {
      const oldPath = path.join(__dirname, '../../', user.avatar.replace(/^\//, ''));
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: avatarUrl },
      { new: true }
    ).select('-password -refreshTokens -totpSecret');

    res.json({ user: updated });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const updateStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['online', 'offline', 'away', 'busy'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    await User.findByIdAndUpdate(req.user._id, { status });

    // Broadcast via socket
    const io = req.app.get('io');
    io.emit('user_status_change', { userId: req.user._id, status });

    res.json({ message: 'Status updated', status });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const blockUser = async (req, res) => {
  try {
    const { userId } = req.params;
    if (userId === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot block yourself' });
    }
    const target = await User.findById(userId);
    if (!target) return res.status(404).json({ message: 'User not found' });

    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { blockedUsers: userId },
      $pull: { friends: userId },
    });

    // Also close DM conversation
    await DirectMessage.updateOne(
      { participants: { $all: [req.user._id, userId] } },
      { $addToSet: { blockedBy: req.user._id } }
    );

    res.json({ message: 'User blocked' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const unblockUser = async (req, res) => {
  try {
    const { userId } = req.params;
    await User.findByIdAndUpdate(req.user._id, { $pull: { blockedUsers: userId } });
    await DirectMessage.updateOne(
      { participants: { $all: [req.user._id, userId] } },
      { $pull: { blockedBy: req.user._id } }
    );
    res.json({ message: 'User unblocked' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const sendFriendRequest = async (req, res) => {
  try {
    const { userId } = req.params;
    if (userId === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot add yourself' });
    }
    const target = await User.findById(userId);
    if (!target) return res.status(404).json({ message: 'User not found' });

    // Check already friends
    if (req.user.friends.includes(userId)) {
      return res.status(400).json({ message: 'Already friends' });
    }

    // Check blocked
    const currentUser = await User.findById(req.user._id);
    if (currentUser.blockedUsers.includes(userId)) {
      return res.status(400).json({ message: 'Cannot add a blocked user' });
    }

    const alreadyRequested = target.friendRequests.some(
      (r) => r.from.toString() === req.user._id.toString()
    );
    if (alreadyRequested) {
      return res.status(400).json({ message: 'Friend request already sent' });
    }

    await User.findByIdAndUpdate(userId, {
      $addToSet: { friendRequests: { from: req.user._id } },
    });

    // Send notification
    const notification = await Notification.create({
      recipient: userId,
      sender: req.user._id,
      type: 'friend_request',
      title: 'Friend Request',
      body: `${req.user.username} sent you a friend request`,
    });

    const io = req.app.get('io');
    io.to(`user_${userId}`).emit('notification', notification);

    res.json({ message: 'Friend request sent' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const respondFriendRequest = async (req, res) => {
  try {
    const { userId } = req.params;
    const { accept } = req.body;

    // Remove request from current user's list
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { friendRequests: { from: userId } },
    });

    if (accept) {
      await User.findByIdAndUpdate(req.user._id, { $addToSet: { friends: userId } });
      await User.findByIdAndUpdate(userId, { $addToSet: { friends: req.user._id } });

      const notification = await Notification.create({
        recipient: userId,
        sender: req.user._id,
        type: 'friend_accepted',
        title: 'Friend Request Accepted',
        body: `${req.user.username} accepted your friend request`,
      });
      const io = req.app.get('io');
      io.to(`user_${userId}`).emit('notification', notification);
    }
    res.json({ message: accept ? 'Friend request accepted' : 'Friend request declined' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const getFriendRequests = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('friendRequests.from', 'username avatar status');
    res.json({ requests: user.friendRequests });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const searchUsers = async (req, res) => {
  try {
    const q = req.query.q?.trim() || '';

    const filter = {
      _id: { $ne: req.user._id },
      isActive: true,
    };

    if (q) {
      if (q.length < 2) {
        return res.json({ users: [] });
      }

      const safeQuery = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

      filter.$or = [
        { username: { $regex: safeQuery, $options: 'i' } },
        { email: { $regex: safeQuery, $options: 'i' } },
      ];
    }

    const users = await User.find(filter)
      .select('username avatar status customStatus')
      .sort({ username: 1 })
      .limit(50);

    res.json({ users });
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const getMyFriends = async (req, res) => {
  try {
    const currentUser = await User.findById(req.user._id)
      .populate('friends', 'username avatar status customStatus');

    res.json({
      friends: currentUser?.friends || [],
    });
  } catch (error) {
    console.error('Get friends error:', error);
    res.status(500).json({ message: 'Failed to load friends' });
  }
};

const getBlockedUsers = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate('blockedUsers', 'username avatar');
    res.json({ blockedUsers: user.blockedUsers });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  updateAvatar,
  updateStatus,
  blockUser,
  unblockUser,
  sendFriendRequest,
  respondFriendRequest,
  getFriendRequests,
  searchUsers,
  getBlockedUsers,
  getMyFriends,
};

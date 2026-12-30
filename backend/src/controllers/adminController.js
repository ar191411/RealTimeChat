const User = require('../models/User');
const Group = require('../models/Group');
const Message = require('../models/Message');
const Notification = require('../models/Notification');

// ─── User Management ──────────────────────────────────────────────────────────
const getUsers = async (req, res) => {
  try {
    const { search, role, status, isActive, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (search) filter.$or = [
      { username: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .select('-password -refreshTokens -totpSecret -totpTempSecret')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({ users, total, page: parseInt(page), pages: Math.ceil(total / limit) });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const updateUser = async (req, res) => {
  try {
    const { isActive, role } = req.body;
    const updates = {};
    if (isActive !== undefined) updates.isActive = isActive;
    if (role && ['user', 'admin', 'superadmin'].includes(role)) {
      // Only superadmin can grant superadmin
      if (role === 'superadmin' && req.user.role !== 'superadmin') {
        return res.status(403).json({ message: 'Only superadmin can assign superadmin role' });
      }
      updates.role = role;
    }

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true })
      .select('-password -refreshTokens -totpSecret');
    if (!user) return res.status(404).json({ message: 'User not found' });

    res.json({ user });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const deleteUser = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ message: 'User deactivated' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};
// Admin Block User
const blockUser = async (req, res) => {
  try {
    const { reason } = req.body;

    const user = await User.findByIdAndUpdate(
      req.params.id,
      {
        isBanned: true,
        banReason: reason || 'Blocked by admin',
        refreshTokens: [],
      },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const io = req.app.get('io');

    if (io) {
      io.to(`user_${user._id}`).emit('account_blocked');
    }

    res.json({ message: 'User blocked successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─── Group Management ─────────────────────────────────────────────────────────
const adminGetGroups = async (req, res) => {
  try {
    const { search, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (search) filter.$text = { $search: search };

    const total = await Group.countDocuments(filter);
    const groups = await Group.find(filter)
      .populate('createdBy', 'username email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({ groups, total, page: parseInt(page), pages: Math.ceil(total / limit) });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const adminDeleteGroup = async (req, res) => {
  try {
    await Group.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ message: 'Group deleted' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─── Content Moderation ───────────────────────────────────────────────────────
const getFlaggedMessages = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const total = await Message.countDocuments({ isFlagged: true });
    const messages = await Message.find({ isFlagged: true })
      .populate('sender', 'username avatar email')
      .populate('group', 'name')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));
    res.json({ messages, total, page: parseInt(page), pages: Math.ceil(total / limit) });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const moderateMessage = async (req, res) => {
  try {
    const { action } = req.body; // 'delete' | 'dismiss'
    const msg = await Message.findById(req.params.id);
    if (!msg) return res.status(404).json({ message: 'Message not found' });

    if (action === 'delete') {
      msg.isDeleted = true;
      msg.deletedAt = new Date();
      msg.content = '[Removed by moderator]';
      msg.attachments = [];
    }
    msg.isFlagged = false;
    msg.flagReason = null;
    await msg.save();

    res.json({ message: `Message ${action}d` });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const banUserFromGroup = async (req, res) => {
  try {
    const { groupId, userId } = req.params;
    const { reason } = req.body;
    await Group.findByIdAndUpdate(groupId, {
      $addToSet: { bannedUsers: { user: userId, reason } },
      $pull: { members: { user: userId }, admins: userId },
    });
    const io = req.app.get('io');
    io.to(`user_${userId}`).emit('removed_from_group', { groupId });
    res.json({ message: 'User banned from group' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─── Analytics ────────────────────────────────────────────────────────────────
const getAnalytics = async (req, res) => {
  try {
    const [
      totalUsers,
      activeUsers,
      totalGroups,
      activeGroups,
      totalMessages,
      messagesLast24h,
      messagesLast7d,
      flaggedMessages,
      newUsersLast7d,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ status: { $ne: 'offline' } }),
      Group.countDocuments(),
      Group.countDocuments({ isActive: true }),
      Message.countDocuments({ isDeleted: false }),
      Message.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        isDeleted: false,
      }),
      Message.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        isDeleted: false,
      }),
      Message.countDocuments({ isFlagged: true }),
      User.countDocuments({
        createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      }),
    ]);

    // Message volume per day (last 7 days)
    const msgPerDay = await Message.aggregate([
      {
        $match: {
          createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
          isDeleted: false,
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Top active groups
    const topGroups = await Message.aggregate([
      {
        $match: {
          group: { $ne: null },
          createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
      },
      { $group: { _id: '$group', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'groups', localField: '_id', foreignField: '_id', as: 'group' } },
      { $unwind: '$group' },
      { $project: { name: '$group.name', count: 1 } },
    ]);

    // Users by role
    const usersByRole = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]);

    res.json({
      overview: {
        totalUsers,
        activeUsers,
        totalGroups,
        activeGroups,
        totalMessages,
        messagesLast24h,
        messagesLast7d,
        flaggedMessages,
        newUsersLast7d,
      },
      charts: {
        msgPerDay,
        topGroups,
        usersByRole,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getUsers,
  updateUser,
  deleteUser,
  blockUser,
  adminGetGroups,
  adminDeleteGroup,
  getFlaggedMessages,
  moderateMessage,
  banUserFromGroup,
  getAnalytics,
};

const Group = require('../models/Group');
const User = require('../models/User');
const Message = require('../models/Message');
const Notification = require('../models/Notification');
const path = require('path');
const fs = require('fs');

const createGroup = async (req, res) => {
  try {
    if (!['superadmin', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Only admins can create groups' });
    }
    const { name, description, type } = req.body;
    const group = await Group.create({
      name,
      description,
      type: type || 'public',
      createdBy: req.user._id,
      admins: [req.user._id],
      members: [{ user: req.user._id, role: 'admin' }],
    });
    const populated = await Group.findById(group._id)
      .populate('createdBy', 'username avatar')
      .populate('admins', 'username avatar')
      .populate('members.user', 'username avatar status');
    res.status(201).json({ group: populated });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

const getGroups = async (req, res) => {
  try {
    const { search, type } = req.query;
    const filter = { isActive: true };
    if (type) filter.type = type;
    if (search) filter.$text = { $search: search };
    // Show only public groups or groups user is a member of
    filter.$or = [
      { type: 'public' },
      { 'members.user': req.user._id },
    ];
    const groups = await Group.find(filter)
      .populate('createdBy', 'username avatar')
      .populate('admins', 'username avatar')
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ groups });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const getMyGroups = async (req, res) => {
  try {
    const groups = await Group.find({
      'members.user': req.user._id,
      isActive: true,
    })
      .populate('createdBy', 'username avatar')
      .populate('admins', 'username avatar')
      .populate('members.user', 'username avatar status')
      .sort({ updatedAt: -1 });

    const groupsWithLastMessage = await Promise.all(
      groups.map(async (group) => {
        const lastMessage = await Message.findOne({
          group: group._id,
        }).sort({ createdAt: -1 });

        return {
          ...group.toObject(),
          lastMessage,
        };
      })
    );

    res.json({ groups: groupsWithLastMessage });
  } catch (err) {
    console.error('Get my groups error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

const getGroup = async (req, res) => {
  try {
    const group = await Group.findById(req.params.id)
      .populate('createdBy', 'username avatar')
      .populate('admins', 'username avatar')
      .populate('members.user', 'username avatar status customStatus');
    if (!group) return res.status(404).json({ message: 'Group not found' });
    // Must be public or member
    if (group.type === 'private' && !group.isMember(req.user._id)) {
      return res.status(403).json({ message: 'Access denied' });
    }
    res.json({ group });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const joinGroup = async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group || !group.isActive) return res.status(404).json({ message: 'Group not found' });
    if (group.type === 'private') {
      return res.status(403).json({ message: 'Private group requires invitation' });
    }
    if (group.isBanned(req.user._id)) {
      return res.status(403).json({ message: 'You are banned from this group' });
    }
    if (group.isMember(req.user._id)) {
      return res.status(400).json({ message: 'Already a member' });
    }

    await Group.findByIdAndUpdate(req.params.id, {
      $push: { members: { user: req.user._id, joinedAt: new Date() } },
    });

    // System message
    const msg = await Message.create({
      content: `${req.user.username} joined the group`,
      type: 'system',
      sender: req.user._id,
      group: group._id,
    });

    const io = req.app.get('io');
    io.to(`group_${group._id}`).emit('new_message', msg);
    io.to(`group_${group._id}`).emit('group_member_joined', {
      groupId: group._id,
      user: { _id: req.user._id, username: req.user.username, avatar: req.user.avatar },
    });

    res.json({ message: 'Joined group successfully' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const leaveGroup = async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: 'Group not found' });
    if (!group.isMember(req.user._id)) {
      return res.status(400).json({ message: 'Not a member' });
    }

    await Group.findByIdAndUpdate(req.params.id, {
      $pull: {
        members: { user: req.user._id },
        admins: req.user._id,
      },
    });

    const msg = await Message.create({
      content: `${req.user.username} left the group`,
      type: 'system',
      sender: req.user._id,
      group: group._id,
    });

    const io = req.app.get('io');
    io.to(`group_${group._id}`).emit('new_message', msg);
    io.to(`group_${group._id}`).emit('group_member_left', {
      groupId: group._id,
      userId: req.user._id,
    });

    res.json({ message: 'Left group successfully' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const addMember = async (req, res) => {
  try {
    const { userId } = req.body;
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: 'Group not found' });

    const canAdd =
      group.isAdmin(req.user._id) ||
      req.user.role === 'superadmin' ||
      req.user.role === 'admin';

    if (!canAdd) return res.status(403).json({ message: 'No permission to add members' });
    if (group.isMember(userId)) return res.status(400).json({ message: 'User already a member' });
    if (group.isBanned(userId)) return res.status(400).json({ message: 'User is banned' });

    const targetUser = await User.findById(userId).select('username avatar status');
    if (!targetUser) return res.status(404).json({ message: 'User not found' });

    await Group.findByIdAndUpdate(req.params.id, {
      $push: { members: { user: userId, joinedAt: new Date() } },
    });

    const msg = await Message.create({
      content: `${targetUser.username} was added to the group`,
      type: 'system',
      sender: req.user._id,
      group: group._id,
    });

    const io = req.app.get('io');
    io.to(`group_${group._id}`).emit('new_message', msg);
    io.to(`user_${userId}`).emit('added_to_group', { group });

    // Create notification
    const notification = await Notification.create({
      recipient: userId,
      sender: req.user._id,
      type: 'group_invite',
      title: 'Added to Group',
      body: `${req.user.username} added you to "${group.name}"`,
      data: { groupId: group._id },
    });
    io.to(`user_${userId}`).emit('notification', notification);

    res.json({ message: 'Member added', user: targetUser });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const removeMember = async (req, res) => {
  try {
    const { userId } = req.params;
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: 'Group not found' });

    if (!group.isAdmin(req.user._id) && req.user.role !== 'superadmin') {
      return res.status(403).json({ message: 'No permission' });
    }

    const targetUser = await User.findById(userId).select('username');

    await Group.findByIdAndUpdate(req.params.id, {
      $pull: { members: { user: userId }, admins: userId },
    });

    const msg = await Message.create({
      content: `${targetUser?.username || 'A user'} was removed from the group`,
      type: 'system',
      sender: req.user._id,
      group: group._id,
    });

    const io = req.app.get('io');
    io.to(`group_${group._id}`).emit('new_message', msg);
    io.to(`user_${userId}`).emit('removed_from_group', { groupId: group._id });

    res.json({ message: 'Member removed' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const assignAdmin = async (req, res) => {
  try {
    const { userId } = req.body;
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: 'Group not found' });

    if (
      group.createdBy.toString() !== req.user._id.toString() &&
      req.user.role !== 'superadmin'
    ) {
      return res.status(403).json({ message: 'Only group owner or superadmin can assign admins' });
    }

    if (!group.isMember(userId)) {
      return res.status(400).json({ message: 'User must be a member first' });
    }

    await Group.findByIdAndUpdate(req.params.id, {
      $addToSet: { admins: userId },
      $set: { 'members.$[elem].role': 'admin' },
    }, { arrayFilters: [{ 'elem.user': userId }] });

    // Also mark user as admin in system if needed
    await User.findByIdAndUpdate(userId, { $max: { role: 'admin' } });

    res.json({ message: 'Admin assigned' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const removeAdmin = async (req, res) => {
  try {
    const { userId } = req.params;
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: 'Group not found' });
    if (group.createdBy.toString() !== req.user._id.toString() && req.user.role !== 'superadmin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    await Group.findByIdAndUpdate(req.params.id, {
      $pull: { admins: userId },
      $set: { 'members.$[elem].role': 'member' },
    }, { arrayFilters: [{ 'elem.user': userId }] });

    res.json({ message: 'Admin removed' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const updateGroup = async (req, res) => {
  try {
    const { name, description, type, settings } = req.body;
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: 'Group not found' });

    if (!group.isAdmin(req.user._id) && req.user.role !== 'superadmin') {
      return res.status(403).json({ message: 'No permission' });
    }

    const updates = {};
    if (name) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (type) updates.type = type;
    if (settings) updates.settings = { ...group.settings, ...settings };

    if (req.file) {
      updates.avatar = `/uploads/images/${req.file.filename}`;
    }

    const updated = await Group.findByIdAndUpdate(req.params.id, updates, { new: true })
      .populate('createdBy', 'username avatar')
      .populate('members.user', 'username avatar status');

    res.json({ group: updated });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const deleteGroup = async (req, res) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: 'Group not found' });
    if (group.createdBy.toString() !== req.user._id.toString() && req.user.role !== 'superadmin') {
      return res.status(403).json({ message: 'No permission' });
    }
    await Group.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ message: 'Group deleted' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  createGroup,
  getGroups,
  getMyGroups,
  getGroup,
  joinGroup,
  leaveGroup,
  addMember,
  removeMember,
  assignAdmin,
  removeAdmin,
  updateGroup,
  deleteGroup,
};

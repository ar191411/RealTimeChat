const mongoose = require('mongoose');
const Message = require('../models/Message');
const Group = require('../models/Group');
const DirectMessage = require('../models/DirectMessage');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { getFileType } = require('../middleware/upload');
const path = require('path');

// ─── Group Messages ────────────────────────────────────────────────────────────
const getGroupMessages = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { before, limit = 50 } = req.query;

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: 'Group not found' });
    if (!group.isMember(req.user._id)) return res.status(403).json({ message: 'Not a member' });

    const filter = { group: groupId, isDeleted: false };
    if (before) filter.createdAt = { $lt: new Date(before) };

    const messages = await Message.find(filter)
      .populate('sender', 'username avatar status')
      .populate('replyTo', 'content sender type attachments')
      .populate('mentions', 'username')
      .sort({ createdAt: -1 })
      .limit(Math.min(parseInt(limit), 100));

    res.json({ messages: messages.reverse() });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const sendGroupMessage = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { content, replyTo, mentions } = req.body;

    const group = await Group.findById(groupId);
    if (!group || !group.isActive) return res.status(404).json({ message: 'Group not found' });
    if (!group.isMember(req.user._id)) return res.status(403).json({ message: 'Not a member' });
    if (group.settings.onlyAdminsCanPost && !group.isAdmin(req.user._id)) {
      return res.status(403).json({ message: 'Only admins can post in this group' });
    }

    // Build attachments if files uploaded
    const attachments = (req.files || []).map((file) => ({
      url: `/uploads/${path.relative(path.join(__dirname, '../../uploads'), file.destination).replace(/\\/g, '/')}/${file.filename}`,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      fileType: getFileType(file.mimetype),
    }));

    const messageType = attachments.length > 0 ? attachments[0].fileType : 'text';

    const message = await Message.create({
      content: content || '',
      type: messageType,
      sender: req.user._id,
      group: groupId,
      attachments,
      replyTo: replyTo || null,
      mentions: mentions ? JSON.parse(mentions) : [],
    });

    await message.populate('sender', 'username avatar status');
    if (replyTo) await message.populate('replyTo', 'content sender type attachments');
    if (message.mentions?.length) await message.populate('mentions', 'username');

    const io = req.app.get('io');
    io.to(`group_${groupId}`).emit('new_message', message);

    // Notify mentioned users

    const memberIds = group.members
      .map((member) => member.user)
      .filter(
        (memberId) =>
          memberId.toString() !== req.user._id.toString()
      );

    for (const memberId of memberIds) {
      const notif = await Notification.create({
        recipient: memberId,
        sender: req.user._id,
        type: 'message',
        title: `New message in ${group.name}`,
        body: `${req.user.username}: ${message.content || '[attachment]'}`,
        data: { groupId, messageId: message._id },
      });

      io.to(`user_${memberId}`).emit('notification', notif);
    }

    res.status(201).json({ message });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─── DM Messages ──────────────────────────────────────────────────────────────
const getDMConversations = async (req, res) => {
  try {
    const conversations = await DirectMessage.find({
      participants: req.user._id,
      isActive: true,
    })
      .populate('participants', 'username avatar status customStatus')
      .populate('lastMessage')
      .sort({ lastActivity: -1 });
    console.log('Logged in user:', req.user._id.toString());

    console.log(
      'DM conversations:',
      conversations.map((conv) => ({
        id: conv._id,
        participants: conv.participants.map((p) => p._id.toString()),
        blockedBy: conv.blockedBy.map((id) => id.toString()),
      }))
    );


    // Filter out conversations blocked by the other user
    const filtered = conversations.filter(
      (conv) => !conv.blockedBy.some((id) => id.toString() !== req.user._id.toString())
    );

    res.json({ conversations: filtered });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const getDMMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { before, limit = 50 } = req.query;

    const conv = await DirectMessage.findById(conversationId);
    if (!conv) return res.status(404).json({ message: 'Conversation not found' });
    if (!conv.participants.some((p) => p.toString() === req.user._id.toString())) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const filter = { conversation: conversationId, isDeleted: false };
    if (before) filter.createdAt = { $lt: new Date(before) };

    const messages = await Message.find(filter)
      .populate('sender', 'username avatar status')
      .populate('replyTo', 'content sender type attachments')
      .sort({ createdAt: -1 })
      .limit(Math.min(parseInt(limit), 100));

    // Reset unread count for current user
    await DirectMessage.updateOne(
      { _id: conversationId, 'unreadCounts.user': req.user._id },
      { $set: { 'unreadCounts.$.count': 0 } }
    );

    res.json({ messages: messages.reverse() });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const sendDMMessage = async (req, res) => {
  try {
    const { recipientId } = req.params;

    if (recipientId === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot DM yourself' });
    }

    const recipient = await User.findById(recipientId);
    if (!recipient) return res.status(404).json({ message: 'User not found' });

    // Check if sender is blocked
    if (recipient.blockedUsers.some((id) => id.toString() === req.user._id.toString())) {
      return res.status(403).json({ message: 'You cannot message this user' });
    }

    // Check DM privacy
    if (recipient.dmPrivacy === 'none') {
      return res.status(403).json({ message: 'This user does not accept DMs' });
    }
    if (recipient.dmPrivacy === 'friends') {
      const senderUser = await User.findById(req.user._id);
      if (!senderUser.friends.includes(recipientId)) {
        return res.status(403).json({ message: 'This user only accepts DMs from friends' });
      }
    }

    const conversation = await DirectMessage.findOrCreate(req.user._id, recipientId);

    const attachments = (req.files || []).map((file) => ({
      url: `/uploads/${path.relative(path.join(__dirname, '../../uploads'), file.destination).replace(/\\/g, '/')}/${file.filename}`,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      fileType: getFileType(file.mimetype),
    }));

    const messageType = attachments.length > 0 ? attachments[0].fileType : 'text';

    const message = await Message.create({
      content: req.body.content || '',
      type: messageType,
      sender: req.user._id,
      conversation: conversation._id,
      attachments,
    });

    await message.populate('sender', 'username avatar status');

    // Update conversation
    await DirectMessage.findByIdAndUpdate(conversation._id, {
      lastMessage: message._id,
      lastActivity: new Date(),
      $inc: { 'unreadCounts.$[elem].count': 1 },
    }, { arrayFilters: [{ 'elem.user': recipientId }] });

    const io = req.app.get('io');
    io.to(`user_${recipientId}`).emit('new_dm_message', {
      message,
      conversationId: conversation._id,
    });

    // Notify recipient
    const notif = await Notification.create({
      recipient: recipientId,
      sender: req.user._id,
      type: 'dm',
      title: 'New Message',
      body: `${req.user.username}: ${message.content || '[attachment]'}`,
      data: { conversationId: conversation._id, messageId: message._id },
    });
    io.to(`user_${recipientId}`).emit('notification', notif);

    res.status(201).json({ message, conversationId: conversation._id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─── Message Actions ───────────────────────────────────────────────────────────
const editMessage = async (req, res) => {
  try {
    const { content } = req.body;
    const message = await Message.findById(req.params.id);
    if (!message) return res.status(404).json({ message: 'Message not found' });
    if (message.sender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Cannot edit others messages' });
    }
    if (message.type !== 'text') return res.status(400).json({ message: 'Only text messages can be edited' });

    message.content = content;
    message.isEdited = true;
    message.editedAt = new Date();
    await message.save();
    await message.populate('sender', 'username avatar');

    const io = req.app.get('io');
    const room = message.group ? `group_${message.group}` : `dm_${message.conversation}`;
    io.to(room).emit('message_edited', message);

    res.json({ message });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const deleteMessage = async (req, res) => {
  try {
    const msg = await Message.findById(req.params.id);
    if (!msg) return res.status(404).json({ message: 'Message not found' });

    const isOwner = msg.sender.toString() === req.user._id.toString();
    const isAdminOrSuperadmin = ['admin', 'superadmin'].includes(req.user.role);

    if (!isOwner && !isAdminOrSuperadmin) {
      return res.status(403).json({ message: 'Not authorized to delete this message' });
    }

    msg.isDeleted = true;
    msg.deletedAt = new Date();
    msg.content = '';
    msg.attachments = [];
    await msg.save();

    const io = req.app.get('io');
    const room = msg.group ? `group_${msg.group}` : `dm_${msg.conversation}`;
    io.to(room).emit('message_deleted', { messageId: msg._id });

    res.json({ message: 'Message deleted' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const reactToMessage = async (req, res) => {
  try {
    const { emoji } = req.body;
    const msg = await Message.findById(req.params.id);
    if (!msg) return res.status(404).json({ message: 'Message not found' });

    const existing = msg.reactions.find(
      (r) => r.user.toString() === req.user._id.toString() && r.emoji === emoji
    );

    if (existing) {
      // Toggle off
      msg.reactions = msg.reactions.filter(
        (r) => !(r.user.toString() === req.user._id.toString() && r.emoji === emoji)
      );
    } else {
      msg.reactions.push({ user: req.user._id, emoji });
    }

    await msg.save();

    const io = req.app.get('io');
    const room = msg.group ? `group_${msg.group}` : `dm_${msg.conversation}`;
    io.to(room).emit('reaction_updated', { messageId: msg._id, reactions: msg.reactions });

    res.json({ reactions: msg.reactions });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

const searchMessages = async (req, res) => {
  try {
    const {
      q,
      groupId,
      conversationId,
      before,
      after,
      senderId,
      contentType,
    } = req.query;

    const keyword = q?.trim();

    if (!keyword) {
      return res.json({ messages: [] });
    }

    // Get groups where the user is a member
    const groupIds = await Group.find({
      'members.user': req.user._id,
      isActive: true,
    }).distinct('_id');

    // Get DM conversations where the user is a participant
    const conversationIds = await DirectMessage.find({
      participants: req.user._id,
      isActive: true,
    }).distinct('_id');

    const accessConditions = [];

    if (groupIds.length) {
      accessConditions.push({ group: { $in: groupIds } });
    }

    if (conversationIds.length) {
      accessConditions.push({
        conversation: { $in: conversationIds },
      });
    }

    if (!accessConditions.length) {
      return res.json({ messages: [] });
    }

    const filter = {
      $text: { $search: keyword },
      isDeleted: false,
      $or: accessConditions,
    };

    // Filter by group
    if (groupId) {
      if (!mongoose.Types.ObjectId.isValid(groupId)) {
        return res.status(400).json({ message: 'Invalid group ID' });
      }

      if (!groupIds.some((id) => id.toString() === groupId)) {
        return res.status(403).json({ message: 'Access denied' });
      }

      filter.group = groupId;
    }

    // Filter by DM conversation
    if (conversationId) {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        return res.status(400).json({ message: 'Invalid conversation ID' });
      }

      if (!conversationIds.some((id) => id.toString() === conversationId)) {
        return res.status(403).json({ message: 'Access denied' });
      }

      filter.conversation = conversationId;
    }

    // Filter by sender
    if (senderId) {
      if (!mongoose.Types.ObjectId.isValid(senderId)) {
        return res.status(400).json({ message: 'Invalid sender ID' });
      }

      filter.sender = senderId;
    }

    // Filter by content type
    const allowedTypes = [
      'text',
      'image',
      'video',
      'audio',
      'document',
      'system',
      'gif',
    ];

    if (contentType) {
      if (!allowedTypes.includes(contentType)) {
        return res.status(400).json({
          message: 'Invalid content type',
        });
      }

      filter.type = contentType;
    }

    // Filter by date
    const dateFilter = {};

    if (before) {
      const beforeDate = new Date(before);

      if (Number.isNaN(beforeDate.getTime())) {
        return res.status(400).json({ message: 'Invalid before date' });
      }

      dateFilter.$lt = beforeDate;
    }

    if (after) {
      const afterDate = new Date(after);

      if (Number.isNaN(afterDate.getTime())) {
        return res.status(400).json({ message: 'Invalid after date' });
      }

      dateFilter.$gte = afterDate;
    }

    if (Object.keys(dateFilter).length) {
      filter.createdAt = dateFilter;
    }

    const messages = await Message.find(filter)
      .populate('sender', 'username avatar')
      .populate('group', 'name avatar')
      .sort({ createdAt: -1 })
      .limit(50);

    return res.json({ messages });
  } catch (error) {
    console.error('Search messages error:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

const flagMessage = async (req, res) => {
  try {
    const { reason } = req.body;
    await Message.findByIdAndUpdate(req.params.id, {
      isFlagged: true,
      flagReason: reason || 'Reported by user',
    });
    res.json({ message: 'Message reported' });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getGroupMessages,
  sendGroupMessage,
  getDMConversations,
  getDMMessages,
  sendDMMessage,
  editMessage,
  deleteMessage,
  reactToMessage,
  searchMessages,
  flagMessage,
};

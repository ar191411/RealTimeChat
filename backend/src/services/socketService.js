const { authenticateSocket } = require('../middleware/auth');
const Group = require('../models/Group');
const User = require('../models/User');
const Message = require('../models/Message');

// Track online users: userId -> Set of socketIds
const onlineUsers = new Map();

const initializeSocket = (io) => {
  io.use(authenticateSocket);

  io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();
    console.log(`Socket connected: ${socket.user.username} (${socket.id})`);

    // Track online
    if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
    onlineUsers.get(userId).add(socket.id);

    // Set user online
    await User.findByIdAndUpdate(userId, { status: 'online', lastSeen: new Date() });
    io.emit('user_status_change', { userId, status: 'online' });

    // Send the full current online users list to THIS socket only
    socket.emit('online_users_list', [...onlineUsers.keys()]);

    // Join personal room
    socket.join(`user_${userId}`);

    // Join all group rooms
    try {
      const groups = await Group.find({ 'members.user': userId, isActive: true }).select('_id');
      for (const group of groups) {
        socket.join(`group_${group._id}`);
      }
    } catch (err) {
      console.error('Error joining group rooms:', err);
    }

    // ─── Group Events ─────────────────────────────────────────────────────────
    socket.on('join_group_room', (groupId) => {
      socket.join(`group_${groupId}`);
    });

    socket.on('leave_group_room', (groupId) => {
      socket.leave(`group_${groupId}`);
    });

    // ─── DM Room ──────────────────────────────────────────────────────────────
    socket.on('join_dm_room', (conversationId) => {
      socket.join(`dm_${conversationId}`);
    });

    socket.on('leave_dm_room', (conversationId) => {
      socket.leave(`dm_${conversationId}`);
    });

    // ─── Typing Indicators ────────────────────────────────────────────────────
    socket.on('typing_start', ({ roomId, type }) => {
      // type = 'group' | 'dm'
      const room = type === 'group' ? `group_${roomId}` : `dm_${roomId}`;
      socket.to(room).emit('user_typing', {
        userId,
        username: socket.user.username,
        avatar: socket.user.avatar,
        roomId,
        type,
      });
    });

    socket.on('typing_stop', ({ roomId, type }) => {
      const room = type === 'group' ? `group_${roomId}` : `dm_${roomId}`;
      socket.to(room).emit('user_stop_typing', { userId, roomId, type });
    });

    // ─── Status Update ────────────────────────────────────────────────────────
    socket.on('update_status', async ({ status }) => {
      if (!['online', 'offline', 'away', 'busy'].includes(status)) return;
      await User.findByIdAndUpdate(userId, { status });
      io.emit('user_status_change', { userId, status });
    });

    // ─── Mark messages as read (socket path for real-time) ────────────────────
    socket.on('mark_read', async ({ messageId, conversationId }) => {
      try {
        await Message.updateOne(
          { _id: messageId, 'readBy.user': { $ne: userId } },
          { $push: { readBy: { user: userId, readAt: new Date() } } }
        );
        // Notify others in the DM room
        socket.to(`dm_${conversationId}`).emit('message_read', { messageId, userId });
      } catch (err) {
        console.error('mark_read error:', err);
      }
    });

    // ─── Real-time message send via socket (optional but faster) ──────────────
    socket.on('send_socket_message', async (data) => {
      try {
        const { groupId, content, type = 'text', replyTo, tempId } = data;
        const group = await Group.findById(groupId);
        if (!group || !group.isMember(userId)) {
          return socket.emit('error', { message: 'Not authorized' });
        }

        const message = await Message.create({
          content,
          type,
          sender: userId,
          group: groupId,
          replyTo: replyTo || null,
        });
        await message.populate('sender', 'username avatar status');

        io.to(`group_${groupId}`).emit('new_message', { ...message.toObject(), tempId });
      } catch (err) {
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // ─── Disconnect ───────────────────────────────────────────────────────────
    socket.on('disconnect', async () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          await User.findByIdAndUpdate(userId, { status: 'offline', lastSeen: new Date() });
          io.emit('user_status_change', { userId, status: 'offline' });
        }
      }
      console.log(`Socket disconnected: ${socket.user.username} (${socket.id})`);
    });
  });
};

const isUserOnline = (userId) => onlineUsers.has(userId.toString());

module.exports = { initializeSocket, isUserOnline };

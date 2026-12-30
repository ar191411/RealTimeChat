const { authenticateSocket } = require('../middleware/auth');
const Group = require('../models/Group');
const DirectMessage = require('../models/DirectMessage');
const User = require('../models/User');
const Message = require('../models/Message');

// Track online users: userId -> Set of socketIds
const onlineUsers = new Map();
const activeCalls = new Map();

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
    socket.on('join_group_room', async (groupId) => {
      try {
        const group = await Group.findOne({
          _id: groupId,
          'members.user': userId,
          isActive: true,
        });

        if (!group || group.isBanned(userId)) return;

        socket.join(`group_${groupId}`);
      } catch (error) {
        console.error('Group room join error:', error);
      }
    });

    socket.on('leave_group_room', (groupId) => {
      socket.leave(`group_${groupId}`);
    });

    // ─── DM Room ─────────────────────────────────────────────
    socket.on('join_dm_room', async (conversationId) => {
      try {
        const conversation = await DirectMessage.findOne({
          _id: conversationId,
          participants: userId,
          isActive: true,
        });

        if (!conversation) return;

        socket.join(`dm_${conversationId}`);
      } catch (error) {
        console.error('DM room join error:', error);
      }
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
    // ─── Audio / Video Call Events ──────────────────────────────

    // Start Call
    socket.on('call_invite', async ({ roomId, type, mode }) => {
      try {
        if (!roomId || !['dm', 'group'].includes(type) ||
          !['audio', 'video'].includes(mode)) {
          return socket.emit('call_error', { message: 'Invalid call request' });
        }

        const callId = `${type}:${roomId}`;
        let targetUsers = [];



        if (activeCalls.has(callId)) {
          return socket.emit('call_error', { message: 'Call already active' });
        }



        if (type === 'dm') {
          const conversation = await DirectMessage.findOne({
            _id: roomId,
            participants: userId,
            isActive: true,
            blockedBy: { $size: 0 },
          });

          if (!conversation) {
            return socket.emit('call_error', { message: 'Call not allowed' });
          }

          const otherUserId = conversation.participants.find(
            (id) => id.toString() !== userId
          ).toString();

          targetUsers = [otherUserId];
        } else {
          const group = await Group.findOne({
            _id: roomId,
            'members.user': userId,
            isActive: true,
          });

          if (!group || group.isBanned(userId)) {
            return socket.emit('call_error', { message: 'Call not allowed' });
          }

          targetUsers = group.members
            .map((member) => member.user.toString())
            .filter((id) => id !== userId);
        }

        if (targetUsers.length === 0) {
          return socket.emit('call_error', {
            message: 'Call recipient not found',
          });
        }
        console.log('GROUP CALL INVITE DEBUG:', {
          caller: userId,
          roomId,
          type,
          targetUsers,
        });

        activeCalls.set(callId, {
          roomId,
          type,
          mode,
          callerId: userId,
          participants: new Set([userId]),
          invitedUsers: new Set(targetUsers),
        });

        const invitation = {
          callId,
          roomId,
          type,
          mode,
          from: userId,
          username: socket.user.username,
        };

        targetUsers.forEach((targetId) => {
          io.to(`user_${targetId}`).emit('incoming_call', invitation);
        });

        socket.emit('call_started', {
          callId,
          roomId,
          type,
          mode,
          targetId: targetUsers[0],
        });

      } catch (error) {
        console.error('Call invite error:', error);
        socket.emit('call_error', { message: 'Failed to start call' });
      }
    });


    // Accept Call
    socket.on('call_accept', async ({ roomId, type }) => {
      try {
        const callId = `${type}:${roomId}`;
        const call = activeCalls.get(callId);

        if (!call || !call.invitedUsers.has(userId)) {
          return socket.emit('call_error', { message: 'Call unavailable' });
        }

        if (type === 'dm') {
          const conversation = await DirectMessage.findOne({
            _id: roomId,
            participants: userId,
            isActive: true,
            blockedBy: { $size: 0 },
          });

          if (!conversation) return;
        } else {
          const group = await Group.findOne({
            _id: roomId,
            'members.user': userId,
            isActive: true,
          });

          if (!group || group.isBanned(userId)) return;
        }

        const existingParticipants = [...call.participants];

        call.participants.add(userId);
        call.invitedUsers.delete(userId);

        io.to(`user_${call.callerId}`).emit('call_accepted', {
          callId,
          userId,
          username: socket.user.username,
        });

        existingParticipants.forEach((participantId) => {
          if (
            participantId !== call.callerId
          ) {
            io.to(`user_${participantId}`).emit('call_participant_joined', {
              callId,
              userId,
              username: socket.user.username,
            });
          }
        });

      } catch (error) {
        console.error('Call accept error:', error);
      }
    });

    // Reject Call
    socket.on('call_reject', ({ roomId, type }) => {
      const callId = `${type}:${roomId}`;
      const call = activeCalls.get(callId);

      if (!call || !call.invitedUsers.has(userId)) return;

      call.invitedUsers.delete(userId);

      io.to(`user_${call.callerId}`).emit('call_rejected', {
        callId,
        userId,
      });

      if (call.invitedUsers.size === 0 && call.participants.size === 1) {
        call.participants.forEach((participantId) => {
          io.to(`user_${participantId}`).emit('call_ended', { callId });
        });

        activeCalls.delete(callId);
      }
    });

    // End Call
    socket.on('call_end', ({ roomId, type }) => {
      const callId = `${type}:${roomId}`;
      const call = activeCalls.get(callId);

      if (!call || !call.participants.has(userId)) return;

      if (call.callerId === userId || type === 'dm') {
        const allUsers = new Set([
          ...call.participants,
          ...call.invitedUsers,
        ]);

        allUsers.forEach((participantId) => {
          io.to(`user_${participantId}`).emit('call_ended', { callId });
        });

        activeCalls.delete(callId);
      } else {
        call.participants.delete(userId);

        call.participants.forEach((participantId) => {
          io.to(`user_${participantId}`).emit('call_participant_left', {
            callId,
            userId,
          });
        });
      }
    });

    // WebRTC Signaling
    socket.on('call_signal', ({ roomId, type, targetId, signal }) => {
      const callId = `${type}:${roomId}`;
      const call = activeCalls.get(callId);

      if (
        !call ||
        !call.participants.has(userId) ||
        !call.participants.has(targetId) ||
        !signal
      ) {
        return socket.emit('call_error', {
          message: 'Invalid call signal',
        });
      }

      io.to(`user_${targetId}`).emit('incoming_call_signal', {
        callId,
        roomId,
        type,
        signal,
        from: userId,
        username: socket.user.username,
      });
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

          await User.findByIdAndUpdate(userId, {
            status: 'offline',
            lastSeen: new Date(),
          });

          io.emit('user_status_change', { userId, status: 'offline' });
        }
      }

      // Cleanup active calls when user disconnects
      if (!onlineUsers.has(userId)) {
        for (const [callId, call] of activeCalls.entries()) {

          // If caller disconnects, end the entire call
          if (call.callerId === userId) {
            const allUsers = new Set([
              ...call.participants,
              ...call.invitedUsers,
            ]);

            allUsers.forEach((participantId) => {
              if (participantId !== userId) {
                io.to(`user_${participantId}`).emit('call_ended', {
                  callId,
                });
              }
            });

            activeCalls.delete(callId);
            continue;
          }

          // Remove disconnected user from pending invitations
          call.invitedUsers.delete(userId);

          // Remove disconnected participant
          if (call.participants.has(userId)) {
            call.participants.delete(userId);

            call.participants.forEach((participantId) => {
              io.to(`user_${participantId}`).emit('call_participant_left', {
                callId,
                userId,
              });
            });
          }

          if (
            call.participants.size === 0 &&
            call.invitedUsers.size === 0
          ) {
            activeCalls.delete(callId);
          }
        }
      }

      console.log(`Socket disconnected: ${socket.user.username} (${socket.id})`);
    });
  });
};

const isUserOnline = (userId) => onlineUsers.has(userId.toString());

module.exports = { initializeSocket, isUserOnline };

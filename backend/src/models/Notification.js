const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    type: {
      type: String,
      enum: [
        'message',
        'mention',
        'group_invite',
        'friend_request',
        'friend_accepted',
        'group_join',
        'group_remove',
        'system',
        'dm',
      ],
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    body: {
      type: String,
      default: '',
    },
    // Extra context data
    data: {
      groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null },
      messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
      conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'DirectMessage', default: null },
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);

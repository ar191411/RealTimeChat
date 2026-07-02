const mongoose = require('mongoose');

const directMessageSchema = new mongoose.Schema(
  {
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
    ],
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
      default: null,
    },
    lastActivity: {
      type: Date,
      default: Date.now,
    },
    // Track unread counts per participant
    unreadCounts: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        count: { type: Number, default: 0 },
      },
    ],
    // Block tracking at conversation level
    blockedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Ensure exactly 2 participants
directMessageSchema.path('participants').validate(function (val) {
  return val.length === 2;
}, 'A direct message must have exactly 2 participants.');

// Helper to get conversation between two users
directMessageSchema.statics.findOrCreate = async function (user1Id, user2Id) {
  const existing = await this.findOne({
    participants: { $all: [user1Id, user2Id] },
  });
  if (existing) return existing;

  return this.create({
    participants: [user1Id, user2Id],
    unreadCounts: [
      { user: user1Id, count: 0 },
      { user: user2Id, count: 0 },
    ],
  });
};

directMessageSchema.index({ participants: 1 });
directMessageSchema.index({ lastActivity: -1 });

module.exports = mongoose.model('DirectMessage', directMessageSchema);

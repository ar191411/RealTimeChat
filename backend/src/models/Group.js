const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    description: {
      type: String,
      maxlength: 500,
      default: '',
    },
    avatar: {
      type: String,
      default: null,
    },
    type: {
      type: String,
      enum: ['public', 'private'],
      default: 'public',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    admins: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    members: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        joinedAt: { type: Date, default: Date.now },
        role: { type: String, enum: ['member', 'admin'], default: 'member' },
      },
    ],
    bannedUsers: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        bannedAt: { type: Date, default: Date.now },
        reason: { type: String, default: '' },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    pinnedMessages: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message',
      },
    ],
    settings: {
      onlyAdminsCanPost: { type: Boolean, default: false },
      onlyAdminsCanAddMembers: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

// Virtual member count
groupSchema.virtual('memberCount').get(function () {
  return this.members.length;
});

// Check if user is a member
groupSchema.methods.isMember = function (userId) {
  return this.members.some((m) => m.user.toString() === userId.toString());
};

// Check if user is an admin
groupSchema.methods.isAdmin = function (userId) {
  return (
    this.admins.some((id) => id.toString() === userId.toString()) ||
    this.createdBy.toString() === userId.toString()
  );
};

// Check if user is banned
groupSchema.methods.isBanned = function (userId) {
  return this.bannedUsers.some((b) => b.user.toString() === userId.toString());
};

groupSchema.index({ name: 'text', description: 'text' });
groupSchema.index({ type: 1 });
groupSchema.index({ 'members.user': 1 });

module.exports = mongoose.model('Group', groupSchema);

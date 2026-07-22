const mongoose = require("mongoose");

const onlineSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    profileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Profile",
      default: null,
      index: true,
    },

    privacyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Privacy",
      default: null,
      index: true,
    },

    isOnline: {
      type: Boolean,
      default: false,
      index: true,
    },

    activeConnections: {
      type: Number,
      default: 0,
      min: 0,
    },

    onlineAt: {
      type: Date,
      default: null,
    },

    lastSeenAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model(
  "Online",
  onlineSchema
);
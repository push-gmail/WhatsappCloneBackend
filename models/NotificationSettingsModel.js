const mongoose = require("mongoose");

const notificationCategorySchema = new mongoose.Schema(
  {
    showNotifications: {
      type: Boolean,
      default: false,
    },

    showReactionNotifications: {
      type: Boolean,
      default: false,
    },

    playSound: {
      type: Boolean,
      default: true,
    },
  },
  {
    _id: false,
  }
);

const statusNotificationSchema = new mongoose.Schema(
  {
    showNotifications: {
      type: Boolean,
      default: false,
    },

    playSound: {
      type: Boolean,
      default: true,
    },
  },
  {
    _id: false,
  }
);

const notificationSettingsSchema = new mongoose.Schema(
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
      required: true,
      index: true,
    },

    privacyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Privacy",
      required: true,
      index: true,
    },

    chatSettingsId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ChatSettings",
      required: true,
      index: true,
    },

    messages: {
      type: notificationCategorySchema,
      default: () => ({
        showNotifications: false,
        showReactionNotifications: false,
        playSound: true,
      }),
    },

    groups: {
      type: notificationCategorySchema,
      default: () => ({
        showNotifications: false,
        showReactionNotifications: false,
        playSound: true,
      }),
    },

    status: {
      type: statusNotificationSchema,
      default: () => ({
        showNotifications: false,
        playSound: true,
      }),
    },

    showPreviews: {
      type: Boolean,
      default: true,
    },

    playOutgoingSound: {
      type: Boolean,
      default: false,
    },

    backgroundSyncEnabled: {
      type: Boolean,
      default: false,
    },

    browserPermissionStatus: {
      type: String,
      enum: ["default", "granted", "denied", "unsupported"],
      default: "default",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model(
  "NotificationSettings",
  notificationSettingsSchema
);
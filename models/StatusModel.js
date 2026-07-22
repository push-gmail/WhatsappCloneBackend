const mongoose = require("mongoose");

const statusViewerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    profileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Profile",
      required: true,
    },

    seenAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    _id: false,
  }
);

const statusItemSchema = new mongoose.Schema(
  {
    mediaType: {
      type: String,
      enum: ["image", "video"],
      required: true,
    },

    mediaUrl: {
      type: String,
      required: true,
      trim: true,
    },

    caption: {
      type: String,
      trim: true,
      maxlength: 700,
      default: "",
    },

    viewsCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    seenBy: {
      type: [statusViewerSchema],
      default: [],
    },

    createdAt: {
      type: Date,
      default: Date.now,
    },

    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  {
    _id: true,
  }
);

const statusSchema = new mongoose.Schema(
  {
    /*
     * One user = one parent Status document.
     */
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

    notificationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "NotificationSettings",
      required: true,
      index: true,
    },

    statusExist: {
      type: String,
      enum: ["yes", "no"],
      default: "no",
      index: true,
    },

    /*
     * User ke saare images/videos isi array mein rahenge.
     */
    statuses: {
      type: [statusItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

statusSchema.index({
  userId: 1,
  statusExist: 1,
});

statusSchema.index({
  "statuses.expiresAt": 1,
});

module.exports = mongoose.model(
  "Status",
  statusSchema
);
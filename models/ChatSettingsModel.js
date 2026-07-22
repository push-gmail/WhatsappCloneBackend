const mongoose = require("mongoose");

const wallpaperSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["default", "color", "preset", "image"],
      default: "default",
    },

    value: {
      type: String,
      default: "",
      trim: true,
    },

    doodlesEnabled: {
      type: Boolean,
      default: true,
    },
  },
  {
    _id: false,
  }
);

const mediaAutoDownloadSchema = new mongoose.Schema(
  {
    photos: {
      type: Boolean,
      default: true,
    },

    audio: {
      type: Boolean,
      default: true,
    },

    videos: {
      type: Boolean,
      default: false,
    },

    documents: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);

const chatSettingsSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
      required: true,
      index: true,
    },

    privacyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Privacy",
      required: true,
      index: true,
    },

    theme: {
      type: String,
      enum: ["light", "dark", "system"],
      default: "system",
    },

    wallpaper: {
      type: wallpaperSchema,
      default: () => ({
        type: "default",
        value: "",
        doodlesEnabled: true,
      }),
    },

    mediaUploadQuality: {
      type: String,
      enum: ["standard", "hd"],
      default: "standard",
    },

    mediaAutoDownload: {
      type: mediaAutoDownloadSchema,
      default: () => ({
        photos: true,
        audio: true,
        videos: false,
        documents: false,
      }),
    },

    spellCheckEnabled: {
      type: Boolean,
      default: true,
    },

    replaceTextWithEmoji: {
      type: Boolean,
      default: true,
    },

    enterIsSend: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model(
  "ChatSettings",
  chatSettingsSchema
);
const mongoose = require("mongoose");

const userRefs = [
  {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
];

const visibilitySchema = new mongoose.Schema(
  {
    mode: {
      type: String,
      enum: [
        "everyone",
        "my_contacts",
        "my_contacts_except",
        "nobody",
        "only_share_with",
      ],
      default: "everyone",
    },

    includedUsers: {
      type: userRefs,
      default: [],
    },

    excludedUsers: {
      type: userRefs,
      default: [],
    },
  },
  {
    _id: false,
  }
);

const privacySchema = new mongoose.Schema(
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
      unique: true,
      index: true,
    },

    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
      required: true,
      unique: true,
      index: true,
    },

    lastSeen: {
      type: visibilitySchema,
      default: () => ({
        mode: "everyone",
      }),
    },

    onlineVisibility: {
      type: String,
      enum: ["everyone", "same_as_last_seen"],
      default: "everyone",
    },

    profilePicture: {
      type: visibilitySchema,
      default: () => ({
        mode: "everyone",
      }),
    },

    about: {
      type: visibilitySchema,
      default: () => ({
        mode: "everyone",
      }),
    },

    status: {
      type: visibilitySchema,
      default: () => ({
        mode: "my_contacts",
      }),
    },

    readReceiptsEnabled: {
      type: Boolean,
      default: true,
    },

    defaultMessageTimer: {
      type: String,
      enum: [
        "off",
        "24_hours",
        "7_days",
        "30_days",
        "90_days",
      ],
      default: "off",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Privacy", privacySchema);
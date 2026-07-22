const mongoose = require("mongoose");

const profileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    profilePhoto: {
      type: String,
      default: "",
    },

    name: {
      type: String,
      trim: true,
      maxlength: 50,
      default: "",
    },

    about: {
      type: String,
      trim: true,
      maxlength: 50,
      default: "",
    },

    aboutDuration: {
      type: String,
      enum: ["until_changed", "custom"],
      default: "until_changed",
    },

    aboutExpiresAt: {
      type: Date,
      default: null,
    },

    aboutVisibility: {
      type: String,
      enum: [
        "everyone",
        "contacts",
        "contacts_except",
        "nobody",
      ],
      default: "everyone",
    },

    aboutExcludedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    phoneNumber: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model(
  "Profile",
  profileSchema
);
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },

    /*
     * User ka password plain text me save nahi hoga.
     * Sirf bcrypt hash database me store hoga.
     */
    passwordHash: {
      type: String,
      default: "",
      select: false,
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    userName: {
      type: String,
      trim: true,
      default: "",
    },

    country: {
      type: String,
      trim: true,
      default: "",
    },

    pincode: {
      type: String,
      trim: true,
      default: "",
    },

    phoneNumber: {
      type: String,
      trim: true,
      default: "",
    },

    twoStepVerificationEnabled: {
      type: Boolean,
      default: false,
    },

    twoStepPinHash: {
      type: String,
      default: "",
      select: false,
    },

    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },

    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model(
  "User",
  userSchema
);
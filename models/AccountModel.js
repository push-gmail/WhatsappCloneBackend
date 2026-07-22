const mongoose = require("mongoose");

const addedAccountSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    isEmailVerified: { type: Boolean, default: false },
    verifiedAt: { type: Date, default: null },
  },
  { _id: true, timestamps: true }
);

const securityEventSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["login"], default: "login" },
    email: { type: String, trim: true, lowercase: true },
    sent: { type: Boolean, default: false },
    sentAt: { type: Date, default: null },
    error: { type: String, default: "" },
  },
  { _id: true, timestamps: true }
);

const accountSchema = new mongoose.Schema(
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

    addedAccounts: { type: [addedAccountSchema], default: [] },

    twoStepVerificationEnabled: { type: Boolean, default: false },
    twoStepPinHash: { type: String, default: "", select: false },

    phoneNumber: { type: String, trim: true, default: "" },

    securityNotificationsEnabled: { type: Boolean, default: true },
    securityNotificationGone: { type: Boolean, default: false },
    lastSecurityNotificationAt: { type: Date, default: null },
    securityEvents: { type: [securityEventSchema], default: [] },

    accountInfoRequestStatus: {
      type: String,
      enum: ["none", "requested", "ready"],
      default: "none",
    },
    accountInfoRequestedAt: { type: Date, default: null },

    isAccountDeleted: { type: Boolean, default: false },
    accountDeletedAt: { type: Date, default: null },
    accountDeletionReason: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Account", accountSchema);

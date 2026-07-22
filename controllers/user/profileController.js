const fs = require("fs");
const path = require("path");
const ProfileModel = require("../../models/ProfileModel");

const getMyProfile = async (req, res) => {
  const profile = await ProfileModel.findOne({ userId: req.user._id }).populate(
    "userId",
    "email userName country pincode phoneNumber"
  );

  if (!profile) return res.status(404).json({ message: "Profile not found" });
  res.json({ profile });
};

const updateMyProfile = async (req, res) => {
  const allowedFields = [
    "name",
    "about",
    "aboutDuration",
    "aboutExpiresAt",
    "aboutVisibility",
    "aboutExcludedUsers",
  ];

  const update = {};
  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) update[field] = req.body[field];
  }

  if (update.aboutDuration === "until_changed") update.aboutExpiresAt = null;

  const profile = await ProfileModel.findOneAndUpdate(
    { userId: req.user._id },
    { $set: update },
    { new: true, runValidators: true }
  );

  if (!profile) return res.status(404).json({ message: "Profile not found" });
  res.json({ message: "Profile updated successfully", profile });
};

const uploadProfilePhoto = async (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Profile image is required" });

  const profile = await ProfileModel.findOne({ userId: req.user._id });
  if (!profile) return res.status(404).json({ message: "Profile not found" });

  if (profile.profilePhoto && profile.profilePhoto.startsWith("/uploads/")) {
    const oldPath = path.join(process.cwd(), profile.profilePhoto.replace(/^\//, ""));
    if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
  }

  profile.profilePhoto = `/uploads/${req.file.filename}`;
  await profile.save();

  res.json({ message: "Profile photo uploaded", profilePhoto: profile.profilePhoto });
};

const removeProfilePhoto = async (req, res) => {
  const profile = await ProfileModel.findOne({ userId: req.user._id });
  if (!profile) return res.status(404).json({ message: "Profile not found" });

  if (profile.profilePhoto && profile.profilePhoto.startsWith("/uploads/")) {
    const imagePath = path.join(process.cwd(), profile.profilePhoto.replace(/^\//, ""));
    if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
  }

  profile.profilePhoto = "";
  await profile.save();

  res.json({ message: "Profile photo removed" });
};

module.exports = {
  getMyProfile,
  updateMyProfile,
  uploadProfilePhoto,
  removeProfilePhoto,
};

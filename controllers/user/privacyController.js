const mongoose = require("mongoose");

const PrivacyModel = require("../../models/PrivacyModel");
const ProfileModel = require("../../models/ProfileModel");
const AccountModel = require("../../models/AccountModel");
const UserModel = require("../../models/UserModel");

const allowedModes = new Set([
  "everyone",
  "my_contacts",
  "my_contacts_except",
  "nobody",
  "only_share_with",
]);

const allowedTimers = new Set([
  "off",
  "24_hours",
  "7_days",
  "30_days",
  "90_days",
]);

const visibilitySections = new Set([
  "lastSeen",
  "profilePicture",
  "about",
  "status",
]);

const sanitizeUserIds = (items) => {
  if (!Array.isArray(items)) {
    return [];
  }

  return [...new Set(items.map(String))].filter((id) =>
    mongoose.isValidObjectId(id)
  );
};

const ensurePrivacy = async (userId) => {
  let privacy = await PrivacyModel.findOne({
    userId,
  });

  if (privacy) {
    return privacy;
  }

  const [profile, account] = await Promise.all([
    ProfileModel.findOne({
      userId,
    }),
    AccountModel.findOne({
      userId,
    }),
  ]);

  if (!profile) {
    throw new Error("Profile not found");
  }

  if (!account) {
    throw new Error("Account not found");
  }

  privacy = await PrivacyModel.create({
    userId,
    profileId: profile._id,
    accountId: account._id,
  });

  return privacy;
};

const getPrivacy = async (req, res) => {
  try {
    const privacy = await ensurePrivacy(req.user._id);

    return res.status(200).json({
      privacy,
    });
  } catch (error) {
    console.error("Get privacy error:", error);

    return res.status(500).json({
      message: error.message || "Failed to fetch privacy settings",
    });
  }
};

const updatePrivacy = async (req, res) => {
  try {
    const privacy = await ensurePrivacy(req.user._id);
    const section = String(req.params.section || "").trim();

    if (visibilitySections.has(section)) {
      const mode = String(req.body.mode || "").trim();

      if (!allowedModes.has(mode)) {
        return res.status(400).json({
          message: "Invalid visibility mode",
        });
      }

      privacy[section] = {
        mode,
        includedUsers: sanitizeUserIds(
          req.body.includedUsers
        ),
        excludedUsers: sanitizeUserIds(
          req.body.excludedUsers
        ),
      };
    } else if (section === "onlineVisibility") {
      const value = String(req.body.value || "").trim();

      if (
        !["everyone", "same_as_last_seen"].includes(value)
      ) {
        return res.status(400).json({
          message: "Invalid online visibility",
        });
      }

      privacy.onlineVisibility = value;
    } else if (section === "readReceipts") {
      privacy.readReceiptsEnabled = Boolean(
        req.body.enabled
      );
    } else if (section === "defaultMessageTimer") {
      const value = String(req.body.value || "").trim();

      if (!allowedTimers.has(value)) {
        return res.status(400).json({
          message: "Invalid message timer",
        });
      }

      privacy.defaultMessageTimer = value;
    } else {
      return res.status(400).json({
        message: "Invalid privacy section",
      });
    }

    await privacy.save();

    return res.status(200).json({
      message: "Privacy settings updated successfully",
      privacy,
    });
  } catch (error) {
    console.error("Update privacy error:", error);

    return res.status(500).json({
      message:
        error.message || "Failed to update privacy settings",
    });
  }
};

const listPrivacyUsers = async (req, res) => {
  try {
    const search = String(req.query.search || "")
      .trim()
      .toLowerCase();

    const userFilter = {
      _id: {
        $ne: req.user._id,
      },
      isDeleted: false,
    };

    const users = await UserModel.find(userFilter)
      .select("email")
      .limit(200)
      .lean();

    const userIds = users.map((user) => user._id);

    const profiles = await ProfileModel.find({
      userId: {
        $in: userIds,
      },
    })
      .select("userId name profilePhoto")
      .lean();

    const profileMap = new Map(
      profiles.map((profile) => [
        String(profile.userId),
        profile,
      ])
    );

    const rows = users
      .map((user) => {
        const profile = profileMap.get(
          String(user._id)
        );

        return {
          userId: user._id,
          email: user.email,
          name: profile?.name || "",
          profilePhoto: profile?.profilePhoto || "",
        };
      })
      .filter((user) => {
        if (!search) {
          return true;
        }

        return (
          user.email.toLowerCase().includes(search) ||
          user.name.toLowerCase().includes(search)
        );
      });

    return res.status(200).json({
      users: rows,
    });
  } catch (error) {
    console.error("List privacy users error:", error);

    return res.status(500).json({
      message:
        error.message || "Failed to fetch users",
    });
  }
};

module.exports = {
  getPrivacy,
  updatePrivacy,
  listPrivacyUsers,
  ensurePrivacy,
};
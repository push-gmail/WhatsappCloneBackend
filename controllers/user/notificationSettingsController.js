const mongoose = require("mongoose");

const NotificationSettingsModel = require(
  "../../models/NotificationSettingsModel"
);

const PrivacyModel = require(
  "../../models/PrivacyModel"
);

const ChatSettingsModel = require(
  "../../models/ChatSettingsModel"
);

const {
  ensureChatSettings,
} = require("./chatSettingsController");

const ALLOWED_PERMISSION_STATUSES = new Set([
  "default",
  "granted",
  "denied",
  "unsupported",
]);

const getRequestUserId = (req) => {
  const userId =
    req.user?._id ||
    req.user?.id ||
    req.headers["x-user-id"];

  return String(userId || "").trim();
};

const ensureNotificationSettings = async (userId) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new Error("Valid user ID is required");
  }

  let notificationSettings =
    await NotificationSettingsModel.findOne({
      userId,
    });

  if (notificationSettings) {
    return notificationSettings;
  }

  const privacy = await PrivacyModel.findOne({
    userId,
  }).select("_id profileId");

  if (!privacy) {
    throw new Error(
      "Privacy settings not found for this user"
    );
  }

  let chatSettings =
    await ChatSettingsModel.findOne({
      userId,
    }).select("_id");

  if (!chatSettings) {
    chatSettings = await ensureChatSettings(userId);
  }

  if (!chatSettings?._id) {
    throw new Error(
      "Chat settings not found for this user"
    );
  }

  try {
    notificationSettings =
      await NotificationSettingsModel.create({
        userId,
        profileId: privacy.profileId,
        privacyId: privacy._id,
        chatSettingsId: chatSettings._id,
      });
  } catch (error) {
    if (error?.code === 11000) {
      notificationSettings =
        await NotificationSettingsModel.findOne({
          userId,
        });
    } else {
      throw error;
    }
  }

  return notificationSettings;
};

const getNotificationSettings = async (req, res) => {
  try {
    const userId = getRequestUserId(req);

    const notificationSettings =
      await ensureNotificationSettings(userId);

    return res.status(200).json({
      notificationSettings,
    });
  } catch (error) {
    console.error(
      "Get notification settings error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to fetch notification settings",
    });
  }
};

const updateGeneralNotifications = async (
  req,
  res
) => {
  try {
    const userId = getRequestUserId(req);

    const notificationSettings =
      await ensureNotificationSettings(userId);

    if (typeof req.body.showPreviews === "boolean") {
      notificationSettings.showPreviews =
        req.body.showPreviews;
    }

    if (
      typeof req.body.playOutgoingSound === "boolean"
    ) {
      notificationSettings.playOutgoingSound =
        req.body.playOutgoingSound;
    }

    if (
      typeof req.body.backgroundSyncEnabled === "boolean"
    ) {
      notificationSettings.backgroundSyncEnabled =
        req.body.backgroundSyncEnabled;
    }

    if (
      typeof req.body.browserPermissionStatus ===
      "string"
    ) {
      const permissionStatus = String(
        req.body.browserPermissionStatus
      ).trim();

      if (
        !ALLOWED_PERMISSION_STATUSES.has(
          permissionStatus
        )
      ) {
        return res.status(400).json({
          message:
            "Invalid browser permission status",
        });
      }

      notificationSettings.browserPermissionStatus =
        permissionStatus;
    }

    await notificationSettings.save();

    return res.status(200).json({
      message:
        "General notification settings updated",
      notificationSettings,
    });
  } catch (error) {
    console.error(
      "Update general notification settings error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to update notification settings",
    });
  }
};

const updateCategoryNotifications = async (
  req,
  res
) => {
  try {
    const userId = getRequestUserId(req);
    const category = String(
      req.params.category || ""
    ).trim();

    if (
      !["messages", "groups", "status"].includes(
        category
      )
    ) {
      return res.status(400).json({
        message: "Invalid notification category",
      });
    }

    const notificationSettings =
      await ensureNotificationSettings(userId);

    const currentSettings =
      notificationSettings[category];

    if (
      typeof req.body.showNotifications === "boolean"
    ) {
      currentSettings.showNotifications =
        req.body.showNotifications;

      if (!req.body.showNotifications) {
        if (
          typeof currentSettings
            .showReactionNotifications === "boolean"
        ) {
          currentSettings.showReactionNotifications =
            false;
        }
      }
    }

    if (
      category !== "status" &&
      typeof req.body.showReactionNotifications ===
        "boolean"
    ) {
      currentSettings.showReactionNotifications =
        currentSettings.showNotifications
          ? req.body.showReactionNotifications
          : false;
    }

    if (typeof req.body.playSound === "boolean") {
      currentSettings.playSound =
        req.body.playSound;
    }

    notificationSettings.markModified(category);

    await notificationSettings.save();

    return res.status(200).json({
      message: `${category} notification settings updated`,
      notificationSettings,
    });
  } catch (error) {
    console.error(
      "Update notification category error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to update notification category",
    });
  }
};

module.exports = {
  getNotificationSettings,
  updateGeneralNotifications,
  updateCategoryNotifications,
  ensureNotificationSettings,
};
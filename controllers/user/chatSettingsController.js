const mongoose = require("mongoose");

const ChatSettingsModel = require(
  "../../models/ChatSettingsModel"
);
const AccountModel = require("../../models/AccountModel");
const PrivacyModel = require("../../models/PrivacyModel");

const ALLOWED_THEMES = new Set([
  "light",
  "dark",
  "system",
]);

const ALLOWED_WALLPAPER_TYPES = new Set([
  "default",
  "color",
  "preset",
  "image",
]);

const ALLOWED_UPLOAD_QUALITY = new Set([
  "standard",
  "hd",
]);

const getRequestUserId = (req) => {
  const userId =
    req.user?._id ||
    req.user?.id ||
    req.headers["x-user-id"];

  return String(userId || "").trim();
};

const ensureChatSettings = async (userId) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new Error("Valid user ID is required");
  }

  let chatSettings = await ChatSettingsModel.findOne({
    userId,
  });

  if (chatSettings) {
    return chatSettings;
  }

  const [account, privacy] = await Promise.all([
    AccountModel.findOne({ userId }).select("_id"),
    PrivacyModel.findOne({ userId }).select("_id"),
  ]);

  if (!account) {
    throw new Error("Account document not found");
  }

  if (!privacy) {
    throw new Error(
      "Privacy document not found. Open Privacy settings once."
    );
  }

  try {
    chatSettings = await ChatSettingsModel.create({
      userId,
      accountId: account._id,
      privacyId: privacy._id,
    });
  } catch (error) {
    if (error?.code === 11000) {
      chatSettings = await ChatSettingsModel.findOne({
        userId,
      });
    } else {
      throw error;
    }
  }

  return chatSettings;
};

const getChatSettings = async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    const chatSettings = await ensureChatSettings(userId);

    return res.status(200).json({
      chatSettings,
    });
  } catch (error) {
    console.error("Get chat settings error:", error);

    return res.status(500).json({
      message:
        error.message || "Failed to fetch chat settings",
    });
  }
};

const updateTheme = async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    const theme = String(req.body.theme || "").trim();

    if (!ALLOWED_THEMES.has(theme)) {
      return res.status(400).json({
        message: "Invalid theme",
      });
    }

    const chatSettings = await ensureChatSettings(userId);

    chatSettings.theme = theme;
    await chatSettings.save();

    return res.status(200).json({
      message: "Theme updated successfully",
      chatSettings,
    });
  } catch (error) {
    console.error("Update theme error:", error);

    return res.status(500).json({
      message: error.message || "Failed to update theme",
    });
  }
};

const updateWallpaper = async (req, res) => {
  try {
    const userId = getRequestUserId(req);

    const type = String(req.body.type || "").trim();
    const value = String(req.body.value || "").trim();
    const doodlesEnabled =
      req.body.doodlesEnabled !== false;

    if (!ALLOWED_WALLPAPER_TYPES.has(type)) {
      return res.status(400).json({
        message: "Invalid wallpaper type",
      });
    }

    if (
      ["color", "preset", "image"].includes(type) &&
      !value
    ) {
      return res.status(400).json({
        message: "Wallpaper value is required",
      });
    }

    const chatSettings = await ensureChatSettings(userId);

    chatSettings.wallpaper = {
      type,
      value: type === "default" ? "" : value,
      doodlesEnabled,
    };

    await chatSettings.save();

    return res.status(200).json({
      message: "Wallpaper updated successfully",
      chatSettings,
    });
  } catch (error) {
    console.error("Update wallpaper error:", error);

    return res.status(500).json({
      message:
        error.message || "Failed to update wallpaper",
    });
  }
};

const updateMediaUploadQuality = async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    const quality = String(
      req.body.quality || ""
    ).trim();

    if (!ALLOWED_UPLOAD_QUALITY.has(quality)) {
      return res.status(400).json({
        message: "Invalid media upload quality",
      });
    }

    const chatSettings = await ensureChatSettings(userId);

    chatSettings.mediaUploadQuality = quality;
    await chatSettings.save();

    return res.status(200).json({
      message: "Media upload quality updated",
      chatSettings,
    });
  } catch (error) {
    console.error(
      "Update media upload quality error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to update media upload quality",
    });
  }
};

const updateMediaAutoDownload = async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    const chatSettings = await ensureChatSettings(userId);

    const current = chatSettings.mediaAutoDownload;

    chatSettings.mediaAutoDownload = {
      photos:
        typeof req.body.photos === "boolean"
          ? req.body.photos
          : current.photos,

      audio:
        typeof req.body.audio === "boolean"
          ? req.body.audio
          : current.audio,

      videos:
        typeof req.body.videos === "boolean"
          ? req.body.videos
          : current.videos,

      documents:
        typeof req.body.documents === "boolean"
          ? req.body.documents
          : current.documents,
    };

    await chatSettings.save();

    return res.status(200).json({
      message: "Media auto-download settings updated",
      chatSettings,
    });
  } catch (error) {
    console.error(
      "Update media auto-download error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to update auto-download settings",
    });
  }
};

const updateChatBehaviour = async (req, res) => {
  try {
    const userId = getRequestUserId(req);
    const chatSettings = await ensureChatSettings(userId);

    if (typeof req.body.spellCheckEnabled === "boolean") {
      chatSettings.spellCheckEnabled =
        req.body.spellCheckEnabled;
    }

    if (
      typeof req.body.replaceTextWithEmoji === "boolean"
    ) {
      chatSettings.replaceTextWithEmoji =
        req.body.replaceTextWithEmoji;
    }

    if (typeof req.body.enterIsSend === "boolean") {
      chatSettings.enterIsSend =
        req.body.enterIsSend;
    }

    await chatSettings.save();

    return res.status(200).json({
      message: "Chat behaviour settings updated",
      chatSettings,
    });
  } catch (error) {
    console.error(
      "Update chat behaviour error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to update chat behaviour settings",
    });
  }
};

module.exports = {
  getChatSettings,
  updateTheme,
  updateWallpaper,
  updateMediaUploadQuality,
  updateMediaAutoDownload,
  updateChatBehaviour,
  ensureChatSettings,
};
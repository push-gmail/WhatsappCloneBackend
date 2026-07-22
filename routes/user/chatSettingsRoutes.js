const express = require("express");

const {
  getChatSettings,
  updateTheme,
  updateWallpaper,
  updateMediaUploadQuality,
  updateMediaAutoDownload,
  updateChatBehaviour,
} = require(
  "../../controllers/user/chatSettingsController"
);

const router = express.Router();

router.get("/", getChatSettings);

router.patch("/theme", updateTheme);

router.patch("/wallpaper", updateWallpaper);

router.patch(
  "/media-upload-quality",
  updateMediaUploadQuality
);

router.patch(
  "/media-auto-download",
  updateMediaAutoDownload
);

router.patch("/behaviour", updateChatBehaviour);

module.exports = router;
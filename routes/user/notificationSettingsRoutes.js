const express = require("express");

const {
  getNotificationSettings,
  updateGeneralNotifications,
  updateCategoryNotifications,
} = require(
  "../../controllers/user/notificationSettingsController"
);

const router = express.Router();

router.get("/", getNotificationSettings);

router.patch(
  "/general",
  updateGeneralNotifications
);

router.patch(
  "/:category",
  updateCategoryNotifications
);

module.exports = router;
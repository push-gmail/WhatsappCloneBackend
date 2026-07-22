const express = require("express");

const profileRoutes = require(
  "./profileRoutes"
);

const accountRoutes = require(
  "./accountRoutes"
);

const chatRoutes = require(
  "./chatRoutes"
);

const privacyRoutes = require(
  "./privacyRoutes"
);

const chatSettingsRoutes = require(
  "./chatSettingsRoutes"
);

const notificationSettingsRoutes =
  require(
    "./notificationSettingsRoutes"
  );

const statusRoutes = require(
  "./statusRoutes"
);

const presenceRoutes = require(
  "./presenceRoutes"
);

const contactRoutes = require(
  "./contactRoutes"
);

const router = express.Router();

router.use(
  "/profile",
  profileRoutes
);

router.use(
  "/account",
  accountRoutes
);

router.use(
  "/chat",
  chatRoutes
);

router.use(
  "/privacy",
  privacyRoutes
);

router.use(
  "/chat-settings",
  chatSettingsRoutes
);

router.use(
  "/notifications",
  notificationSettingsRoutes
);

router.use(
  "/status",
  statusRoutes
);

router.use(
  "/presence",
  presenceRoutes
);

/*
 * Isolated saved-contact flow.
 * Existing profile/chat/account routes unchanged.
 */
router.use(
  "/contacts",
  contactRoutes
);

module.exports = router;

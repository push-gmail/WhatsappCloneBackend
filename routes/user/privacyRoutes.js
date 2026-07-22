const express = require("express");

const requireUser = require(
  "../../middlewares/requireUser"
);

const {
  getPrivacy,
  updatePrivacy,
  listPrivacyUsers,
} = require(
  "../../controllers/user/privacyController"
);

const router = express.Router();

router.use(requireUser);

/*
GET /api/user/privacy
*/
router.get("/", getPrivacy);

/*
GET /api/user/privacy/users
GET /api/user/privacy/users?search=surbhi
*/
router.get("/users", listPrivacyUsers);

/*
PATCH /api/user/privacy/lastSeen
PATCH /api/user/privacy/profilePicture
PATCH /api/user/privacy/about
PATCH /api/user/privacy/status
PATCH /api/user/privacy/onlineVisibility
PATCH /api/user/privacy/readReceipts
PATCH /api/user/privacy/defaultMessageTimer
*/
router.patch("/:section", updatePrivacy);

module.exports = router;
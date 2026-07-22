const express = require("express");

const requireUser = require(
  "../../middlewares/requireUser"
);

const {
  getUserPresence,
} = require(
  "../../controllers/user/presenceController"
);

const router = express.Router();

router.use(requireUser);

router.get(
  "/:otherUserId",
  getUserPresence
);

module.exports = router;
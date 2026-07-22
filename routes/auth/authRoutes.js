const express = require("express");

// const {
//   requestOtp,
//   verifyOtp,
//   verifyTwoStepPin,
// } = require("../controllers/auth/authController");


const {requestOtp,verifyOtp,verifyTwoStepPin,} = require("../../controllers/auth/authController");

const {
  checkSession,
  logoutSession,
} = require("../../controllers/auth/sessionController");

// const requireValidSession = require(
//   "../../middlewares/requireValidSession"
// );

const router = express.Router();

/* Public authentication routes */

router.post("/request-otp", requestOtp);

router.post("/verify-otp", verifyOtp);

router.post(
  "/verify-two-step-pin",
  verifyTwoStepPin
);

/* Session validation */

router.get(
  "/check-session",
  checkSession
);

/*
 * Logout se pehle middleware exact userId +
 * sessionId database mein validate karega.
 */
router.post(
  "/logout",
  logoutSession
);

module.exports = router;
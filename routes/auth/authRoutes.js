const express = require("express");

const {
  checkEmail,
  signupWithPassword,
  loginWithPassword,

  /*
   * OTP methods abhi reference ke liye
   * controller me available hain.
   */
  // requestOtp,
  // verifyOtp,

  verifyTwoStepPin,
  requestOtp,
  verifyOtp,
} = require(
  "../../controllers/auth/authController"
);

const {
  checkSession,
  logoutSession,
} = require(
  "../../controllers/auth/sessionController"
);

const router = express.Router();

/* =====================================================
   EMAIL + PASSWORD AUTHENTICATION
===================================================== */

router.post(
  "/check-email",
  checkEmail
);

router.post(
  "/signup-password",
  signupWithPassword
);

router.post(
  "/login-password",
  loginWithPassword
);

/* =====================================================
   OTP ROUTES TEMPORARILY INACTIVE
===================================================== */

router.post(
  "/request-otp",
  requestOtp
);

router.post(
  "/verify-otp",
  verifyOtp
);

/* =====================================================
   TWO-STEP VERIFICATION
===================================================== */

router.post(
  "/verify-two-step-pin",
  verifyTwoStepPin
);

/* =====================================================
   SESSION VALIDATION
===================================================== */

router.get(
  "/check-session",
  checkSession
);

router.post(
  "/logout",
  logoutSession
);

module.exports = router;
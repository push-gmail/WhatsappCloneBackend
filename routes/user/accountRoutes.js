const express = require("express");
const requireUser = require("../../middlewares/requireUser");
const {
  getMyAccount,
  requestAddedAccountOtp,
  verifyAddedAccountOtp,
  updateAddedAccountEmail,
  removeAddedAccount,
  updateTwoStepVerification,
  changePhoneNumber,
  updateSecurityNotifications,
  requestAccountInfo,
  deleteMyAccount,
} = require("../../controllers/user/accountController");

const router = express.Router();
router.use(requireUser);

router.get("/", getMyAccount);
router.post("/added-accounts/request-otp", requestAddedAccountOtp);
router.post("/added-accounts/verify-otp", verifyAddedAccountOtp);
router.patch("/added-accounts/:addedAccountId", updateAddedAccountEmail);
router.delete("/added-accounts/:addedAccountId", removeAddedAccount);
router.patch("/two-step-verification", updateTwoStepVerification);
router.patch("/change-phone-number", changePhoneNumber);
router.patch("/security-notifications", updateSecurityNotifications);
router.post("/request-info", requestAccountInfo);
router.delete("/delete-account", deleteMyAccount);

module.exports = router;

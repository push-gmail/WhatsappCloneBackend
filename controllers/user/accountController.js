const UserModel = require("../../models/UserModel");
const ProfileModel = require("../../models/ProfileModel");
const AccountModel = require("../../models/AccountModel");
const OtpModel = require("../../models/OtpModel");
const normalizeEmail = require("../../utils/normalizeEmail");
const { generateOtp, hashValue, compareValue } = require("../../utils/otp");
const { sendOtpEmail } = require("../../utils/mailer");

const getMyAccount = async (req, res) => {
  const account = await AccountModel.findOne({ userId: req.user._id })
    .select("-twoStepPinHash")
    .populate("profileId", "name profilePhoto about phoneNumber")
    .populate("userId", "email userName country pincode phoneNumber twoStepVerificationEnabled");

  if (!account) return res.status(404).json({ message: "Account not found" });
  res.json({ account });
};

const requestAddedAccountOtp = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  if (!email) return res.status(400).json({ message: "Email is required" });
  if (email === req.user.email) {
    return res.status(400).json({ message: "This is already your primary email" });
  }

  const account = await AccountModel.findOne({ userId: req.user._id });
  if (!account) return res.status(404).json({ message: "Account not found" });
  if (account.addedAccounts.some((item) => item.email === email)) {
    return res.status(409).json({ message: "Email already added" });
  }

  const otp = generateOtp();
  const otpHash = await hashValue(otp);
  const expiresAt = new Date(
    Date.now() + Number(process.env.OTP_EXPIRES_MINUTES || 10) * 60 * 1000
  );

  await OtpModel.deleteMany({ email, purpose: "add_account" });
  await OtpModel.create({ email, purpose: "add_account", otpHash, expiresAt });
  await sendOtpEmail({ email, otp, purpose: "add_account" });

  res.json({ message: "OTP sent to added account email", email });
};

const verifyAddedAccountOtp = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const otp = String(req.body.otp || "").trim();
  if (!email || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({ message: "Email and six-digit OTP are required" });
  }

  const otpRecord = await OtpModel.findOne({
    email,
    purpose: "add_account",
    isUsed: false,
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .select("+otpHash");

  if (!otpRecord) return res.status(400).json({ message: "OTP expired or not found" });
  const valid = await compareValue(otp, otpRecord.otpHash);
  if (!valid) return res.status(400).json({ message: "Invalid OTP" });

  otpRecord.isUsed = true;
  await otpRecord.save();

  const account = await AccountModel.findOne({ userId: req.user._id });
  if (account.addedAccounts.some((item) => item.email === email)) {
    return res.status(409).json({ message: "Email already added" });
  }

  account.addedAccounts.push({ email, isEmailVerified: true, verifiedAt: new Date() });
  await account.save();

  res.status(201).json({ message: "Account email added successfully", addedAccounts: account.addedAccounts });
};

const updateAddedAccountEmail = async (req, res) => {
  const { addedAccountId } = req.params;
  const newEmail = normalizeEmail(req.body.email);
  if (!newEmail) return res.status(400).json({ message: "New email is required" });

  const account = await AccountModel.findOne({ userId: req.user._id });
  const addedAccount = account?.addedAccounts.id(addedAccountId);
  if (!addedAccount) return res.status(404).json({ message: "Added account not found" });

  addedAccount.email = newEmail;
  addedAccount.isEmailVerified = false;
  addedAccount.verifiedAt = null;
  await account.save();

  const otp = generateOtp();
  const otpHash = await hashValue(otp);
  const expiresAt = new Date(Date.now() + Number(process.env.OTP_EXPIRES_MINUTES || 10) * 60000);
  await OtpModel.deleteMany({ email: newEmail, purpose: "add_account" });
  await OtpModel.create({ email: newEmail, purpose: "add_account", otpHash, expiresAt });
  await sendOtpEmail({ email: newEmail, otp, purpose: "add_account" });

  res.json({ message: "Email changed. Verify the OTP sent to new email", addedAccount });
};

const removeAddedAccount = async (req, res) => {
  const account = await AccountModel.findOne({ userId: req.user._id });
  if (!account) return res.status(404).json({ message: "Account not found" });

  const before = account.addedAccounts.length;
  account.addedAccounts = account.addedAccounts.filter(
    (item) => String(item._id) !== req.params.addedAccountId
  );
  if (account.addedAccounts.length === before) {
    return res.status(404).json({ message: "Added account not found" });
  }

  await account.save();
  res.json({ message: "Added account removed", addedAccounts: account.addedAccounts });
};

const updateTwoStepVerification = async (req, res) => {
  const enabled = Boolean(req.body.enabled);
  const pin = String(req.body.pin || "").trim();

  if (enabled && !/^\d{6}$/.test(pin)) {
    return res.status(400).json({ message: "A valid six-digit PIN is required" });
  }

  const pinHash = enabled ? await hashValue(pin) : "";

  await Promise.all([
    UserModel.updateOne(
      { _id: req.user._id },
      { $set: { twoStepVerificationEnabled: enabled, twoStepPinHash: pinHash } }
    ),
    AccountModel.updateOne(
      { userId: req.user._id },
      { $set: { twoStepVerificationEnabled: enabled, twoStepPinHash: pinHash } }
    ),
  ]);

  res.json({ message: enabled ? "Two-step verification enabled" : "Two-step verification disabled", enabled });
};

const changePhoneNumber = async (req, res) => {
  const phoneNumber = String(req.body.phoneNumber || "").trim();
  if (!phoneNumber) return res.status(400).json({ message: "Phone number is required" });

  const account = await AccountModel.findOne({ userId: req.user._id });
  if (!account) return res.status(404).json({ message: "Account not found" });

  await Promise.all([
    UserModel.updateOne({ _id: req.user._id }, { $set: { phoneNumber } }),
    ProfileModel.updateOne({ _id: account.profileId }, { $set: { phoneNumber } }),
    AccountModel.updateOne({ _id: account._id }, { $set: { phoneNumber } }),
  ]);

  res.json({ message: "Phone number updated everywhere", phoneNumber });
};

const updateSecurityNotifications = async (req, res) => {
  const enabled = Boolean(req.body.enabled);
  const account = await AccountModel.findOneAndUpdate(
    { userId: req.user._id },
    { $set: { securityNotificationsEnabled: enabled } },
    { new: true }
  );
  if (!account) return res.status(404).json({ message: "Account not found" });
  res.json({ message: "Security notification preference updated", enabled });
};

const requestAccountInfo = async (req, res) => {
  const account = await AccountModel.findOneAndUpdate(
    { userId: req.user._id },
    { $set: { accountInfoRequestStatus: "requested", accountInfoRequestedAt: new Date() } },
    { new: true }
  );
  if (!account) return res.status(404).json({ message: "Account not found" });
  res.json({ message: "Account information report requested", status: account.accountInfoRequestStatus });
};

const deleteMyAccount = async (req, res) => {
  const reason = String(req.body.reason || "").trim();
  const deletedAt = new Date();

  await Promise.all([
    UserModel.updateOne(
      { _id: req.user._id },
      { $set: { isDeleted: true, deletedAt } }
    ),
    AccountModel.updateOne(
      { userId: req.user._id },
      {
        $set: {
          isAccountDeleted: true,
          accountDeletedAt: deletedAt,
          accountDeletionReason: reason,
        },
      }
    ),
  ]);

  res.json({ message: "Account deleted successfully", deletedAt });
};

module.exports = {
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
};

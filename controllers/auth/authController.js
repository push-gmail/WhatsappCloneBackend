const UserModel = require(
  "../../models/UserModel"
);

const ProfileModel = require(
  "../../models/ProfileModel"
);

const AccountModel = require(
  "../../models/AccountModel"
);

const OtpModel = require(
  "../../models/OtpModel"
);

const normalizeEmail = require(
  "../../utils/normalizeEmail"
);

const {
  generateOtp,
  hashValue,
  compareValue,
} = require("../../utils/otp");

const {
  sendOtpEmail,
  sendSecurityLoginEmail,
} = require("../../utils/mailer");

const createUserSession = require(
  "../../utils/createUserSession"
);

/* =====================================================
   INTERNAL HELPERS
===================================================== */

const getOrCreateProfile = async (user) => {
  let profile = await ProfileModel.findOne({
    userId: user._id,
  });

  if (!profile) {
    profile = await ProfileModel.create({
      userId: user._id,
      profilePhoto: "",
      name: user.userName || "",
      about: "",
      phoneNumber: user.phoneNumber || "",
    });
  }

  return profile;
};

const createLatestSession = async (user) => {
  const profile = await getOrCreateProfile(user);

  const session = await createUserSession({
    userId: user._id,
    profileId: profile._id,
  });

  return {
    profile,
    session,
  };
};

const sendLoginSecurityNotification = async (
  user
) => {
  const account = await AccountModel.findOne({
    userId: user._id,
  });

  if (
    !account ||
    !account.securityNotificationsEnabled
  ) {
    return;
  }

  let sent = false;
  let errorMessage = "";

  try {
    await sendSecurityLoginEmail({
      email: user.email,
    });

    sent = true;
  } catch (error) {
    errorMessage =
      error instanceof Error
        ? error.message
        : "Security email failed";
  }

  account.securityNotificationGone = sent;

  if (sent) {
    account.lastSecurityNotificationAt =
      new Date();
  }

  if (!Array.isArray(account.securityEvents)) {
    account.securityEvents = [];
  }

  account.securityEvents.push({
    type: "login",
    email: user.email,
    sent,
    sentAt: sent ? new Date() : null,
    error: errorMessage,
  });

  await account.save();
};

/* =====================================================
   REQUEST OTP
===================================================== */

const requestOtp = async (req, res) => {
  try {
    const email = normalizeEmail(
      req.body.email
    );

    if (!email) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    const existingUser =
      await UserModel.findOne({
        email,
        isDeleted: false,
      });

    const purpose = existingUser
      ? "login"
      : "signup";

    const otp = generateOtp();

    const otpHash = await hashValue(otp);

    const expiresAt = new Date(
      Date.now() +
        Number(
          process.env
            .OTP_EXPIRES_MINUTES || 10
        ) *
          60 *
          1000
    );

    await OtpModel.deleteMany({
      email,
      purpose,
    });

    await OtpModel.create({
      email,
      purpose,
      otpHash,
      expiresAt,
    });

    await sendOtpEmail({
      email,
      otp,
      purpose,
    });

    return res.status(200).json({
      message: "OTP sent successfully",
      email,
      isExistingUser:
        Boolean(existingUser),
      purpose,
    });
  } catch (error) {
    console.error(
      "Request OTP error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to send OTP",
    });
  }
};

/* =====================================================
   VERIFY OTP
===================================================== */

const verifyOtp = async (req, res) => {
  try {
    const email = normalizeEmail(
      req.body.email
    );

    const otp = String(
      req.body.otp || ""
    ).trim();

    if (
      !email ||
      !/^\d{6}$/.test(otp)
    ) {
      return res.status(400).json({
        message:
          "Email and valid six-digit OTP are required",
      });
    }

    const existingUser =
      await UserModel.findOne({
        email,
        isDeleted: false,
      }).select("+twoStepPinHash");

    const purpose = existingUser
      ? "login"
      : "signup";

    const otpRecord =
      await OtpModel.findOne({
        email,
        purpose,
        isUsed: false,
        expiresAt: {
          $gt: new Date(),
        },
      })
        .sort({
          createdAt: -1,
        })
        .select("+otpHash");

    if (!otpRecord) {
      return res.status(400).json({
        message:
          "OTP expired or not found",
      });
    }

    if (otpRecord.attempts >= 5) {
      return res.status(429).json({
        message:
          "Too many invalid OTP attempts",
      });
    }

    const validOtp =
      await compareValue(
        otp,
        otpRecord.otpHash
      );

    if (!validOtp) {
      otpRecord.attempts += 1;
      await otpRecord.save();

      return res.status(400).json({
        message: "Invalid OTP",
      });
    }

    otpRecord.isUsed = true;
    await otpRecord.save();

    /*
     * NEW USER SIGNUP
     */
    if (!existingUser) {
      const user =
        await UserModel.create({
          email,
          isEmailVerified: true,
          userName: "",
          country: "",
          pincode: "",
          phoneNumber: "",
        });

      const profile =
        await ProfileModel.create({
          userId: user._id,
          profilePhoto: "",
          name: "",
          about: "",
          phoneNumber: "",
        });

      const account =
        await AccountModel.create({
          userId: user._id,
          profileId: profile._id,
          phoneNumber: "",
        });

      const session =
        await createUserSession({
          userId: user._id,
          profileId: profile._id,
        });

      return res.status(201).json({
        message:
          "Email verified and new user created",

        isNewUser: true,
        requiresTwoStep: false,

        userId: user._id,
        profileId: profile._id,
        accountId: account._id,

        sessionId:
          session.sessionId,
      });
    }

    /*
     * EXISTING USER
     */
    existingUser.isEmailVerified = true;

    await existingUser.save();

    /*
     * 2FA ON:
     * OTP verification ke baad abhi session create
     * nahi hogi. PIN correct hone ke baad hogi.
     */
    if (
      existingUser
        .twoStepVerificationEnabled
    ) {
      return res.status(200).json({
        message:
          "OTP verified. Enter your six-digit two-step PIN",

        isNewUser: false,
        requiresTwoStep: true,
        userId: existingUser._id,
      });
    }

    /*
     * 2FA OFF:
     * Direct latest session create hogi.
     */
    const {
      profile,
      session,
    } = await createLatestSession(
      existingUser
    );

    await sendLoginSecurityNotification(
      existingUser
    );

    return res.status(200).json({
      message:
        "Login verified successfully",

      isNewUser: false,
      requiresTwoStep: false,

      userId: existingUser._id,
      profileId: profile._id,
      sessionId: session.sessionId,
    });
  } catch (error) {
    console.error(
      "Verify OTP error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "OTP verification failed",
    });
  }
};

/* =====================================================
   VERIFY TWO-STEP PIN
===================================================== */

const verifyTwoStepPin = async (
  req,
  res
) => {
  try {
    const email = normalizeEmail(
      req.body.email
    );

    const pin = String(
      req.body.pin || ""
    ).trim();

    if (
      !email ||
      !/^\d{6}$/.test(pin)
    ) {
      return res.status(400).json({
        message:
          "Email and valid six-digit PIN are required",
      });
    }

    const user =
      await UserModel.findOne({
        email,
        isDeleted: false,
      }).select("+twoStepPinHash");

    if (
      !user ||
      !user.twoStepVerificationEnabled ||
      !user.twoStepPinHash
    ) {
      return res.status(400).json({
        message:
          "Two-step verification is not enabled",
      });
    }

    const validPin =
      await compareValue(
        pin,
        user.twoStepPinHash
      );

    if (!validPin) {
      return res.status(400).json({
        message:
          "Incorrect six-digit PIN",
      });
    }

    /*
     * PIN correct hone ke baad:
     *
     * 1. Previous session delete
     * 2. New session create
     * 3. Latest session frontend ko return
     */
    const {
      profile,
      session,
    } = await createLatestSession(user);

    await sendLoginSecurityNotification(
      user
    );

    return res.status(200).json({
      message:
        "Two-step PIN verified successfully",

      requiresTwoStep: false,

      userId: user._id,
      profileId: profile._id,
      sessionId: session.sessionId,
    });
  } catch (error) {
    console.error(
      "Verify two-step PIN error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Two-step PIN verification failed",
    });
  }
};

module.exports = {
  requestOtp,
  verifyOtp,
  verifyTwoStepPin,
};
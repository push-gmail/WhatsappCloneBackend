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
  const profile =
    await getOrCreateProfile(user);

  const session =
    await createUserSession({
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
  const account =
    await AccountModel.findOne({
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

  if (
    !Array.isArray(
      account.securityEvents
    )
  ) {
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

const validatePassword = (password) => {
  if (!password) {
    return "Password is required";
  }

  if (password.length < 6) {
    return "Password must be at least 6 characters";
  }

  if (password.length > 72) {
    return "Password must not exceed 72 characters";
  }

  return "";
};

/* =====================================================
   CHECK EMAIL
===================================================== */

const checkEmail = async (req, res) => {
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
      }).select("_id email");

    return res.status(200).json({
      message: existingUser
        ? "Email found. Enter your password"
        : "Email not registered. Create your password",

      email,
      isExistingUser:
        Boolean(existingUser),
    });
  } catch (error) {
    console.error(
      "Check email error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to check email",
    });
  }
};

/* =====================================================
   SIGNUP WITH PASSWORD
===================================================== */

const signupWithPassword = async (
  req,
  res
) => {
  try {
    const email = normalizeEmail(
      req.body.email
    );

    const password = String(
      req.body.password || ""
    );

    const confirmPassword = String(
      req.body.confirmPassword || ""
    );

    if (!email) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    const passwordError =
      validatePassword(password);

    if (passwordError) {
      return res.status(400).json({
        message: passwordError,
      });
    }

    if (!confirmPassword) {
      return res.status(400).json({
        message:
          "Confirm password is required",
      });
    }

    if (
      password !== confirmPassword
    ) {
      return res.status(400).json({
        message:
          "Password and confirm password do not match",
      });
    }

    const existingUser =
      await UserModel.findOne({
        email,
        isDeleted: false,
      });

    if (existingUser) {
      return res.status(409).json({
        message:
          "Email already registered. Please login",
      });
    }

    const passwordHash =
      await hashValue(password);

    /*
     * Existing signup structure same hai:
     * User -> Profile -> Account -> Session
     */
    const user =
      await UserModel.create({
        email,
        passwordHash,

        /*
         * OTP temporarily disabled hai.
         * Existing downstream flow preserve karne
         * ke liye true rakha gaya hai.
         */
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
        "Account created successfully",

      isNewUser: true,
      requiresTwoStep: false,

      userId: user._id,
      profileId: profile._id,
      accountId: account._id,
      sessionId: session.sessionId,
    });
  } catch (error) {
    console.error(
      "Password signup error:",
      error
    );

    if (error.code === 11000) {
      return res.status(409).json({
        message:
          "Email already registered. Please login",
      });
    }

    return res.status(500).json({
      message:
        error.message ||
        "Account creation failed",
    });
  }
};

/* =====================================================
   LOGIN WITH PASSWORD
===================================================== */

const loginWithPassword = async (
  req,
  res
) => {
  try {
    const email = normalizeEmail(
      req.body.email
    );

    const password = String(
      req.body.password || ""
    );

    if (!email) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    if (!password) {
      return res.status(400).json({
        message: "Password is required",
      });
    }

    const user =
      await UserModel.findOne({
        email,
        isDeleted: false,
      }).select(
        "+passwordHash +twoStepPinHash"
      );

    if (!user) {
      return res.status(404).json({
        message:
          "Email is not registered",
      });
    }

    /*
     * Purane OTP-created user ke paas
     * passwordHash na ho sakta hai.
     */
    if (!user.passwordHash) {
      return res.status(400).json({
        message:
          "Password is not set for this account",
      });
    }

    const validPassword =
      await compareValue(
        password,
        user.passwordHash
      );

    if (!validPassword) {
      return res.status(400).json({
        message:
          "Incorrect password",
      });
    }

    /*
     * Existing two-step flow same hai.
     * Password correct hone ke baad PIN screen.
     * Session PIN verification ke baad create hogi.
     */
    if (
      user.twoStepVerificationEnabled
    ) {
      return res.status(200).json({
        message:
          "Password verified. Enter your six-digit two-step PIN",

        isNewUser: false,
        requiresTwoStep: true,
        userId: user._id,
      });
    }

    /*
     * Two-step OFF:
     * Existing helper se session create hogi.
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
        "Login successful",

      isNewUser: false,
      requiresTwoStep: false,

      userId: user._id,
      profileId: profile._id,
      sessionId: session.sessionId,
    });
  } catch (error) {
    console.error(
      "Password login error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Login failed",
    });
  }
};

/* =====================================================
   REQUEST OTP
   TEMPORARILY INACTIVE FROM ROUTES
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

    const otpHash =
      await hashValue(otp);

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
   TEMPORARILY INACTIVE FROM ROUTES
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

    existingUser.isEmailVerified = true;

    await existingUser.save();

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
      }).select(
        "+twoStepPinHash"
      );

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
     * Profile and session creation
     * pehle ki tarah await hogi.
     */
    const {
      profile,
      session,
    } = await createLatestSession(
      user
    );

    /*
     * Login response immediately frontend
     * ko bhej denge.
     *
     * Security email ke complete hone ka
     * wait nahi hoga.
     */
    res.status(200).json({
      message:
        "Two-step PIN verified successfully",

      requiresTwoStep: false,

      userId: user._id,
      profileId: profile._id,
      sessionId:
        session.sessionId,
    });

    /*
     * Security notification background me.
     * Iski failure login ko fail nahi karegi.
     */
    void sendLoginSecurityNotification(
      user
    ).catch((error) => {
      console.error(
        "Background login security notification failed:",
        error
      );
    });

    return;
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
  checkEmail,
  signupWithPassword,
  loginWithPassword,

  /*
   * OTP methods reference ke liye exported hain,
   * lekin routes currently commented hain.
   */
  requestOtp,
  verifyOtp,

  verifyTwoStepPin,
};
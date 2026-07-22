const mongoose = require("mongoose");

const SessionModel = require(
  "../../models/SessionModel"
);

/* =====================================================
   CHECK CURRENT SESSION
===================================================== */

const checkSession = async (req, res) => {
  try {
    const userId = String(
      req.headers["x-user-id"] || ""
    ).trim();

    const sessionId = String(
      req.headers["x-session-id"] || ""
    ).trim();

    if (
      !userId ||
      !sessionId ||
      !mongoose.isValidObjectId(userId)
    ) {
      return res.status(401).json({
        authenticated: false,
        message: "Session expired or invalid",
      });
    }

    const session = await SessionModel.findOne({
      userId,
      sessionId,
    });

    if (!session) {
      return res.status(401).json({
        authenticated: false,
        message: "Session expired or invalid",
      });
    }

    return res.status(200).json({
      authenticated: true,
      userId: session.userId,
      profileId: session.profileId,
      sessionId: session.sessionId,
    });
  } catch (error) {
    console.error("Check session error:", error);

    return res.status(500).json({
      authenticated: false,
      message: "Failed to validate session",
    });
  }
};

/* =====================================================
   LOGOUT CURRENT SESSION
===================================================== */


const logoutSession = async (req, res) => {
  try {
    const userId = String(
      req.headers["x-user-id"] || ""
    ).trim();

    const sessionId = String(
      req.headers["x-session-id"] || ""
    ).trim();

    if (
      userId &&
      sessionId &&
      mongoose.isValidObjectId(userId)
    ) {
      await SessionModel.deleteOne({
        userId,
        sessionId,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout error:", error);

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  }
};

module.exports = {
  checkSession,
  logoutSession,
};
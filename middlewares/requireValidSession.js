const mongoose = require("mongoose");

const SessionModel = require(
  "../models/SessionModel"
);

const requireValidSession = async (
  req,
  res,
  next
) => {
  try {
    const userId = String(
      req.headers["x-user-id"] || ""
    ).trim();

    const sessionId = String(
      req.headers["x-session-id"] || ""
    ).trim();

    if (!userId || !sessionId) {
      return res.status(401).json({
        authenticated: false,
        message:
          "User ID and session ID are required",
      });
    }

    if (
      !mongoose.isValidObjectId(userId)
    ) {
      return res.status(401).json({
        authenticated: false,
        message:
          "Invalid user session",
      });
    }

    const session =
      await SessionModel.findOne({
        userId,
        sessionId,
      });

    if (!session) {
      return res.status(401).json({
        authenticated: false,
        message:
          "Session expired or invalid",
      });
    }

    req.user = {
      id: String(session.userId),
      _id: session.userId,
      userId: String(
        session.userId
      ),
      profileId: String(
        session.profileId
      ),
      sessionId:
        session.sessionId,
    };

    return next();
  } catch (error) {
    console.error(
      "Session validation error:",
      error
    );

    return res.status(500).json({
      authenticated: false,
      message:
        "Session validation failed",
    });
  }
};

module.exports = requireValidSession;
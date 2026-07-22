const mongoose = require("mongoose");

const UserModel = require(
  "../../models/UserModel"
);

const {
  getPresenceForViewer,
} = require(
  "../../services/presenceService"
);

const getUserPresence = async (
  req,
  res,
  next
) => {
  try {
    const otherUserId = String(
      req.params.otherUserId || ""
    ).trim();

    if (
      !mongoose.isValidObjectId(
        otherUserId
      )
    ) {
      return res.status(400).json({
        message:
          "Valid user ID is required",
      });
    }

    const otherUser =
      await UserModel.findOne({
        _id: otherUserId,
        isDeleted: false,
      })
        .select("_id")
        .lean();

    if (!otherUser) {
      return res.status(404).json({
        message:
          "User not found",
      });
    }

    const presence =
      await getPresenceForViewer({
        ownerUserId:
          otherUserId,

        viewerUserId:
          req.user._id,
      });

    return res.json({
      presence,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getUserPresence,
};
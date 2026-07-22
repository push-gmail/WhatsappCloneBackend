const mongoose = require("mongoose");
const UserModel = require("../models/UserModel");

const requireUser = async (req, res, next) => {
  try {
    const userId = req.headers["x-user-id"];

    if (!userId || !mongoose.isValidObjectId(userId)) {
      return res.status(401).json({ message: "Valid x-user-id header is required" });
    }

    const user = await UserModel.findOne({ _id: userId, isDeleted: false });
    if (!user) {
      return res.status(401).json({ message: "User not found or account deleted" });
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = requireUser;

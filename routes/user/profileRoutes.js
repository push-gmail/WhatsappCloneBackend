const express = require("express");
const requireUser = require("../../middlewares/requireUser");
const upload = require("../../middlewares/upload");
const {
  getMyProfile,
  updateMyProfile,
  uploadProfilePhoto,
  removeProfilePhoto,
} = require("../../controllers/user/profileController");

const router = express.Router();
router.use(requireUser);

router.get("/", getMyProfile);
router.patch("/", updateMyProfile);
router.post("/photo", upload.single("profilePhoto"), uploadProfilePhoto);
router.delete("/photo", removeProfilePhoto);

module.exports = router;

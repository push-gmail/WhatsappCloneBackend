const express = require("express");

const {
  getMyContacts,
  getContactDetails,
  saveContact,
  deleteContact,
} = require(
  "../../controllers/user/contactController"
);

const router = express.Router();

router.get("/", getMyContacts);

router.get(
  "/:contactUserId",
  getContactDetails
);

router.patch(
  "/:contactUserId",
  saveContact
);

router.delete(
  "/:contactUserId",
  deleteContact
);

module.exports = router;

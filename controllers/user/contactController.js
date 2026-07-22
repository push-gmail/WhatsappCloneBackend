const mongoose = require("mongoose");

const ContactModel = require(
  "../../models/ContactModel"
);
const UserModel = require(
  "../../models/UserModel"
);
const ProfileModel = require(
  "../../models/ProfileModel"
);
const ConversationModel = require(
  "../../models/ConversationModel"
);

const normalizeId = (value) =>
  String(value || "").trim();

const ensureValidObjectId = (
  value,
  message
) => {
  if (!mongoose.isValidObjectId(value)) {
    const error = new Error(message);
    error.status = 400;
    throw error;
  }
};

const ensureChatAccess = async ({
  ownerUserId,
  contactUserId,
}) => {
  const conversation =
    await ConversationModel.findOne({
      participants: {
        $all: [
          ownerUserId,
          contactUserId,
        ],
      },
    })
      .select("_id")
      .lean();

  if (!conversation) {
    const error = new Error(
      "Conversation not found or access denied"
    );
    error.status = 403;
    throw error;
  }
};

const loadPublicContact = async ({
  ownerUserId,
  contactUserId,
  requestedProfileId,
}) => {
  await ensureChatAccess({
    ownerUserId,
    contactUserId,
  });

  const user = await UserModel.findOne({
    _id: contactUserId,
    isDeleted: false,
  })
    .select(
      "_id email userName phoneNumber"
    )
    .lean();

  if (!user) {
    const error = new Error(
      "Contact user not found"
    );
    error.status = 404;
    throw error;
  }

  const profileFilter = {
    userId: contactUserId,
  };

  if (requestedProfileId) {
    ensureValidObjectId(
      requestedProfileId,
      "Invalid profile ID"
    );

    profileFilter._id =
      requestedProfileId;
  }

  const profile =
    await ProfileModel.findOne(
      profileFilter
    )
      .select(
        "_id userId profilePhoto name about phoneNumber"
      )
      .lean();

  if (!profile) {
    const error = new Error(
      "Contact profile not found"
    );
    error.status = 404;
    throw error;
  }

  const savedContact =
    await ContactModel.findOne({
      ownerUserId,
      contactUserId,
    })
      .select(
        "_id ownerUserId contactUserId contactProfileId customName createdAt updatedAt"
      )
      .lean();

  return {
    contactId:
      savedContact?._id || null,
    ownerUserId:
      String(ownerUserId),
    contactUserId:
      String(user._id),
    contactProfileId:
      String(profile._id),
    customName:
      savedContact?.customName || "",
    displayName:
      savedContact?.customName ||
      profile.name ||
      user.userName ||
      user.email,
    user: {
      userId: String(user._id),
      email: user.email || "",
      userName: user.userName || "",
      phoneNumber:
        user.phoneNumber || "",
    },
    profile: {
      profileId: String(profile._id),
      userId: String(profile.userId),
      profilePhoto:
        profile.profilePhoto || "",
      name: profile.name || "",
      about: profile.about || "",
      phoneNumber:
        profile.phoneNumber || "",
    },
    isSavedContact:
      Boolean(savedContact),
    createdAt:
      savedContact?.createdAt || null,
    updatedAt:
      savedContact?.updatedAt || null,
  };
};

const getMyContacts = async (
  req,
  res,
  next
) => {
  try {
    const ownerUserId = req.user._id;

    const contacts =
      await ContactModel.find({
        ownerUserId,
      })
        .populate({
          path: "contactUserId",
          select:
            "_id email userName phoneNumber isDeleted",
        })
        .populate({
          path: "contactProfileId",
          select:
            "_id userId profilePhoto name about phoneNumber",
        })
        .sort({ updatedAt: -1 })
        .lean();

    const safeContacts = contacts
      .filter(
        (contact) =>
          contact.contactUserId &&
          !contact.contactUserId
            .isDeleted &&
          contact.contactProfileId
      )
      .map((contact) => ({
        contactId:
          String(contact._id),
        ownerUserId:
          String(contact.ownerUserId),
        contactUserId:
          String(
            contact.contactUserId._id
          ),
        contactProfileId:
          String(
            contact.contactProfileId._id
          ),
        customName:
          contact.customName || "",
        displayName:
          contact.customName ||
          contact.contactProfileId
            .name ||
          contact.contactUserId
            .userName ||
          contact.contactUserId.email,
        profilePhoto:
          contact.contactProfileId
            .profilePhoto || "",
        about:
          contact.contactProfileId
            .about || "",
        email:
          contact.contactUserId.email ||
          "",
        phoneNumber:
          contact.contactProfileId
            .phoneNumber ||
          contact.contactUserId
            .phoneNumber ||
          "",
        createdAt:
          contact.createdAt,
        updatedAt:
          contact.updatedAt,
      }));

    return res.json({
      contacts: safeContacts,
    });
  } catch (error) {
    return next(error);
  }
};

const getContactDetails = async (
  req,
  res,
  next
) => {
  try {
    const ownerUserId = req.user._id;
    const contactUserId = normalizeId(
      req.params.contactUserId
    );
    const requestedProfileId =
      normalizeId(req.query.profileId);

    ensureValidObjectId(
      contactUserId,
      "Invalid contact user ID"
    );

    const contact =
      await loadPublicContact({
        ownerUserId,
        contactUserId,
        requestedProfileId,
      });

    return res.json({ contact });
  } catch (error) {
    return next(error);
  }
};

const saveContact = async (
  req,
  res,
  next
) => {
  try {
    const ownerUserId = req.user._id;
    const contactUserId = normalizeId(
      req.params.contactUserId
    );
    const requestedProfileId =
      normalizeId(
        req.body.profileId ||
          req.query.profileId
      );
    const customName = String(
      req.body.customName || ""
    ).trim();

    ensureValidObjectId(
      contactUserId,
      "Invalid contact user ID"
    );

    if (!customName) {
      return res.status(400).json({
        message:
          "Contact name is required",
      });
    }

    if (customName.length > 100) {
      return res.status(400).json({
        message:
          "Contact name cannot exceed 100 characters",
      });
    }

    const publicContact =
      await loadPublicContact({
        ownerUserId,
        contactUserId,
        requestedProfileId,
      });

    await ContactModel.findOneAndUpdate(
      {
        ownerUserId,
        contactUserId,
      },
      {
        $set: {
          contactProfileId:
            publicContact.contactProfileId,
          customName,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    const contact =
      await loadPublicContact({
        ownerUserId,
        contactUserId,
        requestedProfileId:
          publicContact.contactProfileId,
      });

    return res.json({
      message:
        "Contact saved successfully",
      contact,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteContact = async (
  req,
  res,
  next
) => {
  try {
    const ownerUserId = req.user._id;
    const contactUserId = normalizeId(
      req.params.contactUserId
    );
    const requestedProfileId =
      normalizeId(req.query.profileId);

    ensureValidObjectId(
      contactUserId,
      "Invalid contact user ID"
    );

    await ensureChatAccess({
      ownerUserId,
      contactUserId,
    });

    const deleteFilter = {
      ownerUserId,
      contactUserId,
    };

    if (requestedProfileId) {
      ensureValidObjectId(
        requestedProfileId,
        "Invalid profile ID"
      );

      deleteFilter.contactProfileId =
        requestedProfileId;
    }

    await ContactModel.deleteOne(
      deleteFilter
    );

    return res.json({
      message:
        "Contact deleted successfully",
      deletedContactUserId:
        contactUserId,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getMyContacts,
  getContactDetails,
  saveContact,
  deleteContact,
};

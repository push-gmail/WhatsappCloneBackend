const mongoose = require("mongoose");

const StatusModel = require(
  "../../models/StatusModel"
);

const UserModel = require(
  "../../models/UserModel"
);

const ProfileModel = require(
  "../../models/ProfileModel"
);

const PrivacyModel = require(
  "../../models/PrivacyModel"
);

const ChatSettingsModel = require(
  "../../models/ChatSettingsModel"
);

const NotificationSettingsModel = require(
  "../../models/NotificationSettingsModel"
);

const ConversationModel = require(
  "../../models/ConversationModel"
);

const {
  removeFileAtPath,
  removeStatusFile,
} = require(
  "../../utils/removeStatusFile"
);

const STATUS_DURATION_MS =
  24 * 60 * 60 * 1000;

const IMAGE_MAX_SIZE =
  10 * 1024 * 1024;

const getPublicMediaUrl = (
  req,
  mediaUrl
) => {
  const cleanMediaUrl = String(
    mediaUrl || ""
  ).trim();

  if (!cleanMediaUrl) {
    return "";
  }

  if (
    /^https?:\/\//i.test(
      cleanMediaUrl
    )
  ) {
    return cleanMediaUrl;
  }

  const configuredBackendUrl =
    String(
      process.env.BACKEND_URL ||
        process.env.API_BASE_URL ||
        ""
    )
      .trim()
      .replace(/\/+$/, "");

  const backendOrigin =
    configuredBackendUrl ||
    `${req.protocol}://${req.get(
      "host"
    )}`;

  const normalizedPath =
    cleanMediaUrl.startsWith("/")
      ? cleanMediaUrl
      : `/${cleanMediaUrl}`;

  return `${backendOrigin}${normalizedPath}`;
};

const normalizeIdList = (items) => {
  if (!Array.isArray(items)) {
    return [];
  }

  return [
    ...new Set(
      items.map((item) => String(item))
    ),
  ];
};

const isStatusItemActive = (
  statusItem,
  currentTime = new Date()
) => {
  if (!statusItem?.expiresAt) {
    return false;
  }

  return (
    new Date(statusItem.expiresAt) >
    currentTime
  );
};

/*
 * ConversationModel ko current Contact relation
 * maana gaya hai.
 */
const isConversationContact = async (
  ownerUserId,
  viewerUserId
) => {
  const conversation =
    await ConversationModel.exists({
      participants: {
        $all: [
          ownerUserId,
          viewerUserId,
        ],
      },
    });

  return Boolean(conversation);
};

/*
 * Existing PrivacyModel.status read karega.
 * Privacy model/controller modify nahi hoga.
 */
const canViewerSeeOwnerStatus = async ({
  ownerUserId,
  viewerUserId,
  privacyId,
}) => {
  const normalizedOwnerId = String(
    ownerUserId
  );

  const normalizedViewerId = String(
    viewerUserId
  );

  if (
    normalizedOwnerId ===
    normalizedViewerId
  ) {
    return true;
  }

  let privacy = null;

  if (
    privacyId &&
    mongoose.isValidObjectId(privacyId)
  ) {
    privacy = await PrivacyModel.findById(
      privacyId
    )
      .select("status")
      .lean();
  }

  /*
   * Old/incomplete status documents ke liye fallback.
   */
  if (!privacy) {
    privacy =
      await PrivacyModel.findOne({
        userId: ownerUserId,
      })
        .select("status")
        .lean();
  }

  const statusPrivacy =
    privacy?.status || {
      mode: "my_contacts",
      includedUsers: [],
      excludedUsers: [],
    };

  const mode = String(
    statusPrivacy.mode ||
      "my_contacts"
  );

  const includedUsers =
    normalizeIdList(
      statusPrivacy.includedUsers
    );

  const excludedUsers =
    normalizeIdList(
      statusPrivacy.excludedUsers
    );

  if (mode === "everyone") {
    return true;
  }

  if (mode === "nobody") {
    return false;
  }

  if (
    mode === "only_share_with"
  ) {
    return includedUsers.includes(
      normalizedViewerId
    );
  }

  const isContact =
    await isConversationContact(
      ownerUserId,
      viewerUserId
    );

  if (mode === "my_contacts") {
    return isContact;
  }

  if (
    mode === "my_contacts_except"
  ) {
    return (
      isContact &&
      !excludedUsers.includes(
        normalizedViewerId
      )
    );
  }

  return false;
};

/*
 * POST /api/user/status/upload
 *
 * multipart/form-data:
 * media
 * caption
 */
const uploadStatus = async (
  req,
  res
) => {
  let statusSaved = false;

  try {
    if (!req.file) {
      return res.status(400).json({
        message:
          "Status image or video is required",
      });
    }

    const isImage =
      req.file.mimetype.startsWith(
        "image/"
      );

    const isVideo =
      req.file.mimetype.startsWith(
        "video/"
      );

    if (!isImage && !isVideo) {
      await removeFileAtPath(
        req.file.path
      );

      return res.status(400).json({
        message:
          "Only image and video statuses are allowed",
      });
    }

    if (
      isImage &&
      req.file.size > IMAGE_MAX_SIZE
    ) {
      await removeFileAtPath(
        req.file.path
      );

      return res.status(400).json({
        message:
          "Status image cannot exceed 10 MB",
      });
    }

    const caption = String(
      req.body.caption || ""
    ).trim();

    if (caption.length > 700) {
      await removeFileAtPath(
        req.file.path
      );

      return res.status(400).json({
        message:
          "Status caption cannot exceed 700 characters",
      });
    }

    const userId = req.user._id;

    const [
      profile,
      privacy,
      chatSettings,
      notificationSettings,
    ] = await Promise.all([
      ProfileModel.findOne({
        userId,
      }).select("_id"),

      PrivacyModel.findOne({
        userId,
      }).select("_id"),

      ChatSettingsModel.findOne({
        userId,
      }).select("_id"),

      NotificationSettingsModel.findOne({
        userId,
      }).select("_id"),
    ]);

    if (!profile) {
      await removeFileAtPath(
        req.file.path
      );

      return res.status(404).json({
        message: "Profile not found",
      });
    }

    if (!privacy) {
      await removeFileAtPath(
        req.file.path
      );

      return res.status(404).json({
        message:
          "Privacy settings not found",
      });
    }

    if (!chatSettings) {
      await removeFileAtPath(
        req.file.path
      );

      return res.status(404).json({
        message:
          "Chat settings not found",
      });
    }

    if (!notificationSettings) {
      await removeFileAtPath(
        req.file.path
      );

      return res.status(404).json({
        message:
          "Notification settings not found",
      });
    }

    const createdAt = new Date();

    const expiresAt = new Date(
      createdAt.getTime() +
        STATUS_DURATION_MS
    );

    const statusItemId =
      new mongoose.Types.ObjectId();

    const mediaType = isImage
      ? "image"
      : "video";

    const mediaUrl =
      `/uploads/statuses/${req.file.filename}`;

    const statusItem = {
      _id: statusItemId,
      mediaType,
      mediaUrl,
      caption,
      viewsCount: 0,
      seenBy: [],
      createdAt,
      expiresAt,
    };

    /*
     * First upload:
     * parent Status document create.
     *
     * Next upload:
     * same parent statuses[] mein push.
     */
    const statusDocument =
      await StatusModel.findOneAndUpdate(
        {
          userId,
        },
        {
          $set: {
            profileId:
              profile._id,

            privacyId:
              privacy._id,

            chatSettingsId:
              chatSettings._id,

            notificationId:
              notificationSettings._id,

            statusExist: "yes",
          },

          $push: {
            statuses: statusItem,
          },
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );

    statusSaved = true;

    const savedStatus =
      statusDocument.statuses.id(
        statusItemId
      );

    return res.status(201).json({
      message:
        "Status uploaded successfully",

      statusDocumentId:
        statusDocument._id,

      statusExist:
        statusDocument.statusExist,

      status: {
        ...savedStatus.toObject(),

        mediaUrl:
          getPublicMediaUrl(
            req,
            savedStatus.mediaUrl
          ),
      },
    });
  } catch (error) {
    if (
      !statusSaved &&
      req.file?.path
    ) {
      await removeFileAtPath(
        req.file.path
      );
    }

    console.error(
      "Upload status error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to upload status",
    });
  }
};

/*
 * GET /api/user/status/me
 */
const getMyStatuses = async (
  req,
  res
) => {
  try {
    const now = new Date();

    const [
      statusDocument,
      profile,
    ] = await Promise.all([
      StatusModel.findOne({
        userId: req.user._id,
      }).lean(),

      ProfileModel.findOne({
        userId: req.user._id,
      })
        .select(
          "_id userId name profilePhoto"
        )
        .lean(),
    ]);

    if (!statusDocument) {
      return res.status(200).json({
        statusExist: "no",
        profile: profile || null,
        statuses: [],
      });
    }

    const activeStatuses =
      statusDocument.statuses
        .filter((statusItem) =>
          isStatusItemActive(
            statusItem,
            now
          )
        )
        .sort(
          (first, second) =>
            new Date(first.createdAt) -
            new Date(second.createdAt)
        )
        .map((statusItem) => ({
          ...statusItem,

          mediaUrl:
            getPublicMediaUrl(
              req,
              statusItem.mediaUrl
            ),
        }));

    return res.status(200).json({
      statusDocumentId:
        statusDocument._id,

      statusExist:
        activeStatuses.length > 0
          ? "yes"
          : "no",

      profile: profile || null,

      statuses: activeStatuses,
    });
  } catch (error) {
    console.error(
      "Get my statuses error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to fetch your statuses",
    });
  }
};

/*
 * GET /api/user/status/feed
 */
const getStatusFeed = async (
  req,
  res
) => {
  try {
    const viewerUserId =
      req.user._id;

    const now = new Date();

    const statusDocuments =
      await StatusModel.find({
        userId: {
          $ne: viewerUserId,
        },

        statusExist: "yes",

        statuses: {
          $elemMatch: {
            expiresAt: {
              $gt: now,
            },
          },
        },
      }).lean();

    if (
      statusDocuments.length === 0
    ) {
      return res.status(200).json({
        statuses: [],
      });
    }

    const ownerUserIds =
      statusDocuments.map(
        (statusDocument) =>
          statusDocument.userId
      );

    const [
      ownerUsers,
      ownerProfiles,
    ] = await Promise.all([
      UserModel.find({
        _id: {
          $in: ownerUserIds,
        },

        isDeleted: false,
      })
        .select("_id email")
        .lean(),

      ProfileModel.find({
        userId: {
          $in: ownerUserIds,
        },
      })
        .select(
          "_id userId name profilePhoto"
        )
        .lean(),
    ]);

    const validOwnerIds = new Set(
      ownerUsers.map((user) =>
        String(user._id)
      )
    );

    const userMap = new Map(
      ownerUsers.map((user) => [
        String(user._id),
        user,
      ])
    );

    const profileMap = new Map(
      ownerProfiles.map((profile) => [
        String(profile.userId),
        profile,
      ])
    );

    const feed = [];

    for (
      const statusDocument of
      statusDocuments
    ) {
      const ownerUserId = String(
        statusDocument.userId
      );

      if (
        !validOwnerIds.has(
          ownerUserId
        )
      ) {
        continue;
      }

      const allowed =
        await canViewerSeeOwnerStatus({
          ownerUserId:
            statusDocument.userId,

          viewerUserId,

          privacyId:
            statusDocument.privacyId,
        });

      if (!allowed) {
        continue;
      }

      const activeStatuses =
        statusDocument.statuses
          .filter((statusItem) =>
            isStatusItemActive(
              statusItem,
              now
            )
          )
          .sort(
            (first, second) =>
              new Date(
                first.createdAt
              ) -
              new Date(
                second.createdAt
              )
          )
          .map((statusItem) => {
            const isSeenByMe =
              statusItem.seenBy.some(
                (viewer) =>
                  String(
                    viewer.userId
                  ) ===
                  String(
                    viewerUserId
                  )
              );

            return {
              _id:
                statusItem._id,

              mediaType:
                statusItem.mediaType,

              mediaUrl:
                getPublicMediaUrl(
                  req,
                  statusItem.mediaUrl
                ),

              caption:
                statusItem.caption,

              createdAt:
                statusItem.createdAt,

              expiresAt:
                statusItem.expiresAt,

              isSeenByMe,
            };
          });

      if (
        activeStatuses.length === 0
      ) {
        continue;
      }

      const latestStatusAt =
        activeStatuses[
          activeStatuses.length - 1
        ].createdAt;

      const ownerProfile =
        profileMap.get(ownerUserId);

      const ownerUser =
        userMap.get(ownerUserId);

      feed.push({
        statusDocumentId:
          statusDocument._id,

        userId:
          statusDocument.userId,

        profileId:
          statusDocument.profileId,

        profile: {
          name:
            ownerProfile?.name ||
            "",

          profilePhoto:
            ownerProfile
              ?.profilePhoto || "",

          email:
            ownerUser?.email || "",
        },

        statusExist: "yes",

        statuses:
          activeStatuses,

        allStatusesSeenByMe:
          activeStatuses.every(
            (statusItem) =>
              statusItem.isSeenByMe
          ),

        latestStatusAt,
      });
    }

    /*
     * Unseen users first.
     * Uske baad latest status.
     */
    feed.sort((first, second) => {
      if (
        first.allStatusesSeenByMe !==
        second.allStatusesSeenByMe
      ) {
        return first
          .allStatusesSeenByMe
          ? 1
          : -1;
      }

      return (
        new Date(
          second.latestStatusAt
        ) -
        new Date(
          first.latestStatusAt
        )
      );
    });

    return res.status(200).json({
      statuses: feed,
    });
  } catch (error) {
    console.error(
      "Get status feed error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to fetch status feed",
    });
  }
};

/*
 * POST /api/user/status/:statusItemId/view
 */
const markStatusViewed = async (
  req,
  res
) => {
  try {
    const statusItemId = String(
      req.params.statusItemId || ""
    ).trim();

    if (
      !mongoose.isValidObjectId(
        statusItemId
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid status item ID",
      });
    }

    const now = new Date();

    const statusDocument =
      await StatusModel.findOne({
        "statuses._id":
          statusItemId,
      });

    if (!statusDocument) {
      return res.status(404).json({
        message: "Status not found",
      });
    }

    const statusItem =
      statusDocument.statuses.id(
        statusItemId
      );

    if (
      !statusItem ||
      !isStatusItemActive(
        statusItem,
        now
      )
    ) {
      return res.status(410).json({
        message:
          "Status has expired",
      });
    }

    /*
     * Owner apna status dekhe to view count
     * increase nahi hoga.
     */
    if (
      String(
        statusDocument.userId
      ) ===
      String(req.user._id)
    ) {
      return res.status(200).json({
        message:
          "Own status opened",

        alreadyViewed: true,

        viewsCount:
          statusItem.viewsCount,
      });
    }

    const allowed =
      await canViewerSeeOwnerStatus({
        ownerUserId:
          statusDocument.userId,

        viewerUserId:
          req.user._id,

        privacyId:
          statusDocument.privacyId,
      });

    if (!allowed) {
      return res.status(403).json({
        message:
          "You are not allowed to view this status",
      });
    }

    /*
     * requireUser req.user ko User document bana deta hai.
     * Isliye viewer profile DB se fetch ki ja rahi hai.
     */
    const viewerProfile =
      await ProfileModel.findOne({
        userId: req.user._id,
      }).select("_id");

    if (!viewerProfile) {
      return res.status(404).json({
        message:
          "Viewer profile not found",
      });
    }

    /*
     * Atomic unique view.
     * Same viewer dobara count nahi badhayega.
     */
    const updatedDocument =
      await StatusModel.findOneAndUpdate(
        {
          _id:
            statusDocument._id,

          statuses: {
            $elemMatch: {
              _id:
                new mongoose.Types.ObjectId(
                  statusItemId
                ),

              expiresAt: {
                $gt: now,
              },

              seenBy: {
                $not: {
                  $elemMatch: {
                    userId:
                      req.user._id,
                  },
                },
              },
            },
          },
        },
        {
          $push: {
            "statuses.$.seenBy": {
              userId:
                req.user._id,

              profileId:
                viewerProfile._id,

              seenAt: now,
            },
          },

          $inc: {
            "statuses.$.viewsCount": 1,
          },
        },
        {
          new: true,
        }
      );

    /*
     * Null ka matlab viewer already seenBy mein hai.
     */
    if (!updatedDocument) {
      const currentDocument =
        await StatusModel.findOne({
          _id:
            statusDocument._id,

          "statuses._id":
            statusItemId,
        });

      const currentStatus =
        currentDocument?.statuses.id(
          statusItemId
        );

      return res.status(200).json({
        message:
          "Status already viewed",

        alreadyViewed: true,

        viewsCount:
          currentStatus
            ?.viewsCount || 0,
      });
    }

    const updatedStatus =
      updatedDocument.statuses.id(
        statusItemId
      );

    return res.status(200).json({
      message:
        "Status view recorded",

      alreadyViewed: false,

      viewsCount:
        updatedStatus.viewsCount,
    });
  } catch (error) {
    console.error(
      "Mark status viewed error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to record status view",
    });
  }
};

/*
 * GET /api/user/status/:statusItemId/viewers
 *
 * Sirf status owner viewers dekh sakta hai.
 */
const getStatusViewers = async (
  req,
  res
) => {
  try {
    const statusItemId = String(
      req.params.statusItemId || ""
    ).trim();

    if (
      !mongoose.isValidObjectId(
        statusItemId
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid status item ID",
      });
    }

    const statusDocument =
      await StatusModel.findOne({
        userId: req.user._id,

        "statuses._id":
          statusItemId,
      }).lean();

    if (!statusDocument) {
      return res.status(404).json({
        message:
          "Status not found or access denied",
      });
    }

    const statusItem =
      statusDocument.statuses.find(
        (item) =>
          String(item._id) ===
          statusItemId
      );

    if (!statusItem) {
      return res.status(404).json({
        message: "Status not found",
      });
    }

    const viewerUserIds =
      statusItem.seenBy.map(
        (viewer) => viewer.userId
      );

    const viewerProfileIds =
      statusItem.seenBy.map(
        (viewer) =>
          viewer.profileId
      );

    const [
      viewerUsers,
      viewerProfiles,
    ] = await Promise.all([
      UserModel.find({
        _id: {
          $in: viewerUserIds,
        },

        isDeleted: false,
      })
        .select("_id email")
        .lean(),

      ProfileModel.find({
        _id: {
          $in: viewerProfileIds,
        },
      })
        .select(
          "_id userId name profilePhoto"
        )
        .lean(),
    ]);

    const userMap = new Map(
      viewerUsers.map((user) => [
        String(user._id),
        user,
      ])
    );

    const profileMap = new Map(
      viewerProfiles.map((profile) => [
        String(profile._id),
        profile,
      ])
    );

    const viewers =
      statusItem.seenBy
        .map((viewer) => {
          const viewerUser =
            userMap.get(
              String(viewer.userId)
            );

          const viewerProfile =
            profileMap.get(
              String(
                viewer.profileId
              )
            );

          if (!viewerUser) {
            return null;
          }

          return {
            userId:
              viewer.userId,

            profileId:
              viewer.profileId,

            name:
              viewerProfile?.name ||
              "",

            profilePhoto:
              viewerProfile
                ?.profilePhoto || "",

            email:
              viewerUser.email ||
              "",

            seenAt:
              viewer.seenAt,
          };
        })
        .filter(Boolean)
        .sort(
          (first, second) =>
            new Date(
              second.seenAt
            ) -
            new Date(
              first.seenAt
            )
        );

    return res.status(200).json({
      statusId:
        statusItem._id,

      mediaType:
        statusItem.mediaType,

      mediaUrl:
        getPublicMediaUrl(
          req,
          statusItem.mediaUrl
        ),

      viewsCount:
        statusItem.viewsCount,

      viewers,
    });
  } catch (error) {
    console.error(
      "Get status viewers error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to fetch status viewers",
    });
  }
};

/*
 * DELETE /api/user/status/:statusItemId
 */
const deleteStatusItem = async (
  req,
  res
) => {
  try {
    const statusItemId = String(
      req.params.statusItemId || ""
    ).trim();

    if (
      !mongoose.isValidObjectId(
        statusItemId
      )
    ) {
      return res.status(400).json({
        message:
          "Invalid status item ID",
      });
    }

    const statusDocument =
      await StatusModel.findOne({
        userId: req.user._id,

        "statuses._id":
          statusItemId,
      });

    if (!statusDocument) {
      return res.status(404).json({
        message:
          "Status not found or access denied",
      });
    }

    const statusItem =
      statusDocument.statuses.id(
        statusItemId
      );

    if (!statusItem) {
      return res.status(404).json({
        message: "Status not found",
      });
    }

    const mediaUrl =
      statusItem.mediaUrl;

    statusDocument.statuses.pull({
      _id: statusItemId,
    });

    const now = new Date();

    const hasActiveStatus =
      statusDocument.statuses.some(
        (item) =>
          isStatusItemActive(
            item,
            now
          )
      );

    statusDocument.statusExist =
      hasActiveStatus
        ? "yes"
        : "no";

    await statusDocument.save();

    await removeStatusFile(mediaUrl);

    return res.status(200).json({
      message:
        "Status deleted successfully",

      statusExist:
        statusDocument.statusExist,
    });
  } catch (error) {
    console.error(
      "Delete status error:",
      error
    );

    return res.status(500).json({
      message:
        error.message ||
        "Failed to delete status",
    });
  }
};

module.exports = {
  uploadStatus,
  getMyStatuses,
  getStatusFeed,
  markStatusViewed,
  getStatusViewers,
  deleteStatusItem,
};
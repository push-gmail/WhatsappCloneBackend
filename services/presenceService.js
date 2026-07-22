const mongoose = require("mongoose");

const OnlineModel = require(
  "../models/OnlineModel"
);

const PrivacyModel = require(
  "../models/PrivacyModel"
);

const ConversationModel = require(
  "../models/ConversationModel"
);

const normalizeId = (value) =>
  String(value || "");

const containsUser = (
  users,
  userId
) => {
  if (!Array.isArray(users)) {
    return false;
  }

  return users.some(
    (value) =>
      normalizeId(value) ===
      normalizeId(userId)
  );
};

const areUsersContacts = async (
  ownerUserId,
  viewerUserId
) => {
  if (
    !mongoose.isValidObjectId(
      ownerUserId
    ) ||
    !mongoose.isValidObjectId(
      viewerUserId
    )
  ) {
    return false;
  }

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

const canViewerSeeRule = async ({
  rule,
  ownerUserId,
  viewerUserId,
}) => {
  if (
    normalizeId(ownerUserId) ===
    normalizeId(viewerUserId)
  ) {
    return true;
  }

  const mode =
    rule?.mode || "everyone";

  if (mode === "everyone") {
    return true;
  }

  if (mode === "nobody") {
    return false;
  }

  if (
    mode === "only_share_with"
  ) {
    return containsUser(
      rule?.includedUsers,
      viewerUserId
    );
  }

  const isContact =
    await areUsersContacts(
      ownerUserId,
      viewerUserId
    );

  if (mode === "my_contacts") {
    return isContact;
  }

  if (
    mode ===
    "my_contacts_except"
  ) {
    return (
      isContact &&
      !containsUser(
        rule?.excludedUsers,
        viewerUserId
      )
    );
  }

  return false;
};

const getPresenceForViewer =
  async ({
    ownerUserId,
    viewerUserId,
  }) => {
    const [
      presence,
      privacy,
    ] = await Promise.all([
      OnlineModel.findOne({
        userId: ownerUserId,
      }).lean(),

      PrivacyModel.findOne({
        userId: ownerUserId,
      }).lean(),
    ]);

    const defaultPresence = {
      userId:
        normalizeId(ownerUserId),

      isOnline: false,
      onlineAt: null,
      lastSeenAt: null,

      canSeeOnline: true,
      canSeeLastSeen: true,
    };

    if (!presence) {
      return defaultPresence;
    }

    if (
      normalizeId(ownerUserId) ===
      normalizeId(viewerUserId)
    ) {
      return {
        userId:
          normalizeId(ownerUserId),

        isOnline:
          Boolean(
            presence.isOnline
          ),

        onlineAt:
          presence.onlineAt ||
          null,

        lastSeenAt:
          presence.lastSeenAt ||
          null,

        canSeeOnline: true,
        canSeeLastSeen: true,
      };
    }

    const canSeeLastSeen =
      await canViewerSeeRule({
        rule:
          privacy?.lastSeen || {
            mode: "everyone",
          },

        ownerUserId,
        viewerUserId,
      });

    const onlineVisibility =
      privacy?.onlineVisibility ||
      "everyone";

    const canSeeOnline =
      onlineVisibility ===
      "same_as_last_seen"
        ? canSeeLastSeen
        : true;

    return {
      userId:
        normalizeId(ownerUserId),

      isOnline:
        canSeeOnline
          ? Boolean(
              presence.isOnline
            )
          : false,

      onlineAt:
        canSeeOnline
          ? presence.onlineAt ||
            null
          : null,

      lastSeenAt:
        canSeeLastSeen
          ? presence.lastSeenAt ||
            null
          : null,

      canSeeOnline,
      canSeeLastSeen,
    };
  };

const emitPresenceChange =
  async ({
    io,
    ownerUserId,
    connectedUserIds,
  }) => {
    const uniqueViewerIds = [
      ...new Set(
        Array.from(
          connectedUserIds || []
        ).map(normalizeId)
      ),
    ];

    await Promise.all(
      uniqueViewerIds.map(
        async (viewerUserId) => {
          try {
            const payload =
              await getPresenceForViewer(
                {
                  ownerUserId,
                  viewerUserId,
                }
              );

            io.to(
              `user:${viewerUserId}`
            ).emit(
              "presence_changed",
              payload
            );
          } catch (error) {
            console.error(
              "Presence event generation failed:",
              error
            );
          }
        }
      )
    );
  };

module.exports = {
  getPresenceForViewer,
  emitPresenceChange,
};
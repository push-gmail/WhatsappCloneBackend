const mongoose = require("mongoose");

const UserModel = require(
  "../models/UserModel"
);

const ProfileModel = require(
  "../models/ProfileModel"
);

const PrivacyModel = require(
  "../models/PrivacyModel"
);

const OnlineModel = require(
  "../models/OnlineModel"
);

const ConversationModel = require(
  "../models/ConversationModel"
);

const MessageModel = require(
  "../models/MessageModel"
);

const {
  getPresenceForViewer,
  emitPresenceChange,
} = require(
  "../services/presenceService"
);

/*
 * One user multiple tabs/devices par connected ho sakta hai.
 *
 * Map:
 * userId -> Set(socketId)
 */
const onlineUsers = new Map();

const getActiveConnectionCount = (
  userId
) => {
  const sockets =
    onlineUsers.get(
      String(userId)
    );

  return sockets?.size || 0;
};

const isUserOnline = (
  userId
) => {
  return (
    getActiveConnectionCount(
      userId
    ) > 0
  );
};

const addOnlineSocket = (
  userId,
  socketId
) => {
  const normalizedUserId =
    String(userId);

  const sockets =
    onlineUsers.get(
      normalizedUserId
    ) || new Set();

  sockets.add(socketId);

  onlineUsers.set(
    normalizedUserId,
    sockets
  );

  return sockets.size;
};

const removeOnlineSocket = (
  userId,
  socketId
) => {
  const normalizedUserId =
    String(userId);

  const sockets =
    onlineUsers.get(
      normalizedUserId
    );

  if (!sockets) {
    return {
      becameOffline: false,
      activeConnections: 0,
    };
  }

  sockets.delete(socketId);

  if (sockets.size === 0) {
    onlineUsers.delete(
      normalizedUserId
    );

    return {
      becameOffline: true,
      activeConnections: 0,
    };
  }

  return {
    becameOffline: false,
    activeConnections:
      sockets.size,
  };
};

const updateOnlinePresence =
  async ({
    userId,
    activeConnections,
  }) => {
    const now = new Date();

    const [
      profile,
      privacy,
      existingPresence,
    ] = await Promise.all([
      ProfileModel.findOne({
        userId,
      })
        .select("_id")
        .lean(),

      PrivacyModel.findOne({
        userId,
      })
        .select("_id")
        .lean(),

      OnlineModel.findOne({
        userId,
      })
        .select(
          "_id isOnline onlineAt"
        )
        .lean(),
    ]);

    const setPayload = {
      profileId:
        profile?._id || null,

      privacyId:
        privacy?._id || null,

      isOnline: true,
      activeConnections,
    };

    /*
     * First active socket par onlineAt update.
     * Second tab/device par onlineAt reset nahi hoga.
     */
    if (
      !existingPresence?.isOnline ||
      activeConnections === 1
    ) {
      setPayload.onlineAt = now;
    }

    return OnlineModel.findOneAndUpdate(
      {
        userId,
      },
      {
        $set: setPayload,

        $setOnInsert: {
          lastSeenAt: null,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    );
  };

const updateOfflinePresence =
  async ({
    userId,
    activeConnections,
  }) => {
    if (
      activeConnections > 0
    ) {
      return OnlineModel.findOneAndUpdate(
        {
          userId,
        },
        {
          $set: {
            isOnline: true,
            activeConnections,
          },
        },
        {
          new: true,
        }
      );
    }

    const now = new Date();

    return OnlineModel.findOneAndUpdate(
      {
        userId,
      },
      {
        $set: {
          isOnline: false,
          activeConnections: 0,
          lastSeenAt: now,
        },
      },
      {
        new: true,
        upsert: true,
      }
    );
  };

/*
 * Typing event receiver ke personal room me jayega.
 *
 * Isse:
 * 1. Open chat header me typing dikhega.
 * 2. Chat list preview me bhi typing dikhega.
 *
 * Typing MongoDB me save nahi hoti.
 */
const emitTypingChanged = ({
  io,
  receiverUserIds,
  conversationId,
  typingUserId,
  isTyping,
}) => {
  receiverUserIds.forEach(
    (receiverUserId) => {
      io.to(
        `user:${String(
          receiverUserId
        )}`
      ).emit(
        "typing_changed",
        {
          conversationId:
            String(conversationId),

          userId:
            String(typingUserId),

          isTyping:
            Boolean(isTyping),
        }
      );
    }
  );
};

const registerChatSocket = (
  io
) => {
  /*
   * Socket authentication middleware.
   */
  io.use(
    async (socket, next) => {
      try {
        const userId = String(
          socket.handshake.auth
            ?.userId || ""
        ).trim();

        if (
          !mongoose.isValidObjectId(
            userId
          )
        ) {
          return next(
            new Error(
              "Valid userId is required in socket authentication"
            )
          );
        }

        const user =
          await UserModel.findOne({
            _id: userId,
            isDeleted: false,
          }).select("_id email");

        if (!user) {
          return next(
            new Error(
              "User not found"
            )
          );
        }

        socket.userId =
          String(user._id);

        socket.socketRole =
          socket.handshake.auth
            ?.socketRole ===
          "presence"
            ? "presence"
            : "chat";

        return next();
      } catch (error) {
        return next(error);
      }
    }
  );

  io.on(
    "connection",
    async (socket) => {
      const userId =
        socket.userId;

      /*
       * conversationId -> receiver user IDs
       *
       * Sirf current socket ki temporary
       * typing state store hoti hai.
       */
      socket.typingConversations =
        new Map();

      const activeConnections =
        addOnlineSocket(
          userId,
          socket.id
        );

      /*
       * Personal room.
       */
      socket.join(
        `user:${userId}`
      );

      try {
        await updateOnlinePresence({
          userId,
          activeConnections,
        });

        await emitPresenceChange({
          io,

          ownerUserId:
            userId,

          connectedUserIds:
            onlineUsers.keys(),
        });
      } catch (error) {
        console.error(
          "Online presence update failed:",
          error
        );
      }

      /*
       * Current presence request through socket.
       */
      socket.on(
        "get_user_presence",
        async (
          payload = {},
          callback = () => {}
        ) => {
          try {
            const otherUserId =
              String(
                payload.otherUserId ||
                  ""
              ).trim();

            if (
              !mongoose.isValidObjectId(
                otherUserId
              )
            ) {
              throw new Error(
                "Invalid user ID"
              );
            }

            const presence =
              await getPresenceForViewer(
                {
                  ownerUserId:
                    otherUserId,

                  viewerUserId:
                    userId,
                }
              );

            callback({
              ok: true,
              presence,
            });
          } catch (error) {
            callback({
              ok: false,
              error:
                error.message,
            });
          }
        }
      );

      /*
       * User online hua to pending sent
       * messages delivered mark.
       *
       * Presence-only socket par ye logic
       * run nahi hoga.
       */
      if (
        socket.socketRole !==
        "presence"
      ) {
        try {
          const deliveredAt =
            new Date();

          const pendingMessages =
            await MessageModel.find(
              {
                receiverId:
                  userId,

                status: "sent",
              }
            ).select(
              "_id conversationId senderId"
            );

          if (
            pendingMessages.length >
            0
          ) {
            await MessageModel.updateMany(
              {
                receiverId:
                  userId,

                status: "sent",
              },
              {
                $set: {
                  status:
                    "delivered",

                  deliveredAt,
                },
              }
            );

            const conversationIds =
              [
                ...new Set(
                  pendingMessages.map(
                    (message) =>
                      String(
                        message.conversationId
                      )
                  )
                ),
              ];

            conversationIds.forEach(
              (
                conversationId
              ) => {
                io.to(
                  `conversation:${conversationId}`
                ).emit(
                  "messages_delivered",
                  {
                    conversationId,
                    deliveredTo:
                      userId,
                    deliveredAt,
                  }
                );
              }
            );
          }
        } catch (error) {
          console.error(
            "Pending message delivery update failed:",
            error
          );
        }
      }

      socket.on(
        "join_conversation",
        async (
          payload = {},
          callback = () => {}
        ) => {
          try {
            const conversationId =
              String(
                payload.conversationId ||
                  ""
              );

            if (
              !mongoose.isValidObjectId(
                conversationId
              )
            ) {
              throw new Error(
                "Invalid conversation ID"
              );
            }

            const conversation =
              await ConversationModel.findOne(
                {
                  _id:
                    conversationId,

                  participants:
                    userId,
                }
              ).select("_id");

            if (!conversation) {
              throw new Error(
                "Conversation not found or access denied"
              );
            }

            socket.join(
              `conversation:${conversationId}`
            );

            callback({
              ok: true,
              conversationId,
            });
          } catch (error) {
            callback({
              ok: false,
              error:
                error.message,
            });
          }
        }
      );

      /*
       * Typing start.
       */
      socket.on(
        "typing_start",
        async (
          payload = {},
          callback = () => {}
        ) => {
          try {
            const conversationId =
              String(
                payload.conversationId ||
                  ""
              ).trim();

            if (
              !mongoose.isValidObjectId(
                conversationId
              )
            ) {
              throw new Error(
                "Invalid conversation ID"
              );
            }

            /*
             * Same socket se repeated typing_start
             * event ko duplicate emit nahi karna.
             */
            if (
              socket.typingConversations.has(
                conversationId
              )
            ) {
              callback({
                ok: true,
              });

              return;
            }

            const conversation =
              await ConversationModel.findOne(
                {
                  _id:
                    conversationId,

                  participants:
                    userId,
                }
              )
                .select(
                  "_id participants"
                )
                .lean();

            if (!conversation) {
              throw new Error(
                "Conversation not found or access denied"
              );
            }

            const receiverUserIds =
              conversation.participants
                .map(
                  (participantId) =>
                    String(
                      participantId
                    )
                )
                .filter(
                  (participantId) =>
                    participantId !==
                    String(userId)
                );

            if (
              receiverUserIds.length ===
              0
            ) {
              throw new Error(
                "Typing receiver not found"
              );
            }

            /*
             * Temporary memory state.
             */
            socket.typingConversations.set(
              conversationId,
              receiverUserIds
            );

            emitTypingChanged({
              io,
              receiverUserIds,
              conversationId,
              typingUserId:
                userId,
              isTyping: true,
            });

            callback({
              ok: true,
            });
          } catch (error) {
            callback({
              ok: false,
              error:
                error.message,
            });
          }
        }
      );

      /*
       * Typing stop.
       */
      socket.on(
        "typing_stop",
        (
          payload = {},
          callback = () => {}
        ) => {
          try {
            const conversationId =
              String(
                payload.conversationId ||
                  ""
              ).trim();

            if (
              !mongoose.isValidObjectId(
                conversationId
              )
            ) {
              throw new Error(
                "Invalid conversation ID"
              );
            }

            const receiverUserIds =
              socket.typingConversations.get(
                conversationId
              );

            if (
              receiverUserIds
            ) {
              socket.typingConversations.delete(
                conversationId
              );

              emitTypingChanged({
                io,
                receiverUserIds,
                conversationId,
                typingUserId:
                  userId,
                isTyping: false,
              });
            }

            callback({
              ok: true,
            });
          } catch (error) {
            callback({
              ok: false,
              error:
                error.message,
            });
          }
        }
      );

      socket.on(
        "leave_conversation",
        (
          payload = {},
          callback = () => {}
        ) => {
          try {
            const conversationId =
              String(
                payload.conversationId ||
                  ""
              );

            if (
              mongoose.isValidObjectId(
                conversationId
              )
            ) {
              /*
               * Conversation leave se pehle
               * typing state clear.
               */
              const receiverUserIds =
                socket.typingConversations.get(
                  conversationId
                );

              if (
                receiverUserIds
              ) {
                socket.typingConversations.delete(
                  conversationId
                );

                emitTypingChanged({
                  io,
                  receiverUserIds,
                  conversationId,
                  typingUserId:
                    userId,
                  isTyping: false,
                });
              }

              socket.leave(
                `conversation:${conversationId}`
              );
            }

            callback({
              ok: true,
            });
          } catch (error) {
            callback({
              ok: false,
              error:
                error.message,
            });
          }
        }
      );

      socket.on(
        "send_message",
        async (
          payload = {},
          callback = () => {}
        ) => {
          try {
            const conversationId =
              String(
                payload.conversationId ||
                  ""
              );

            const messageType =
              String(
                payload.messageType ||
                  "text"
              );

            const text = String(
              payload.text || ""
            ).trim();

            const fileUrl =
              String(
                payload.fileUrl ||
                  ""
              ).trim();

            if (
              !mongoose.isValidObjectId(
                conversationId
              )
            ) {
              throw new Error(
                "Invalid conversation ID"
              );
            }

            if (
              messageType ===
                "text" &&
              text.length === 0
            ) {
              throw new Error(
                "Message text is required"
              );
            }

            const conversation =
              await ConversationModel.findOne(
                {
                  _id:
                    conversationId,

                  participants:
                    userId,
                }
              );

            if (!conversation) {
              throw new Error(
                "Conversation not found or access denied"
              );
            }

            /*
             * Message send hote hi typing
             * state safety ke liye clear.
             */
            const typingReceiverUserIds =
              socket.typingConversations.get(
                conversationId
              );

            if (
              typingReceiverUserIds
            ) {
              socket.typingConversations.delete(
                conversationId
              );

              emitTypingChanged({
                io,

                receiverUserIds:
                  typingReceiverUserIds,

                conversationId,

                typingUserId:
                  userId,

                isTyping: false,
              });
            }

            const receiverId =
              conversation.participants.find(
                (
                  participantId
                ) =>
                  String(
                    participantId
                  ) !==
                  String(userId)
              );

            if (!receiverId) {
              throw new Error(
                "Receiver not found"
              );
            }

            const receiverOnline =
              isUserOnline(
                receiverId
              );

            const createdAt =
              new Date();

            const message =
              await MessageModel.create(
                {
                  conversationId,
                  senderId:
                    userId,
                  receiverId,
                  messageType,
                  text,
                  fileUrl,

                  status:
                    receiverOnline
                      ? "delivered"
                      : "sent",

                  deliveredAt:
                    receiverOnline
                      ? createdAt
                      : null,

                  readAt: null,
                }
              );

            conversation.lastMessageId =
              message._id;

            conversation.lastMessageText =
              text ||
              messageType;

            conversation.lastMessageAt =
              createdAt;

            await conversation.save();

            const savedMessage =
              message.toObject();

            io.to(
              `conversation:${conversationId}`
            ).emit(
              "receive_message",
              savedMessage
            );

            /*
             * Receiver ke personal room me bhi
             * message emit hoga.
             *
             * Isse User B conversation room join
             * miss kar de ya reconnect hua ho,
             * tab bhi message instantly milega.
             */
            io.to(
              `user:${String(
                receiverId
              )}`
            ).emit(
              "receive_message",
              savedMessage
            );

            io.to(
              `user:${String(
                receiverId
              )}`
            ).emit(
              "conversation_updated",
              {
                conversationId,
                message:
                  savedMessage,
              }
            );

            io.to(
              `user:${String(
                userId
              )}`
            ).emit(
              "conversation_updated",
              {
                conversationId,
                message:
                  savedMessage,
              }
            );

            callback({
              ok: true,
              message:
                savedMessage,
            });
          } catch (error) {
            callback({
              ok: false,
              error:
                error.message,
            });
          }
        }
      );

      socket.on(
        "mark_messages_read",
        async (
          payload = {},
          callback = () => {}
        ) => {
          try {
            const conversationId =
              String(
                payload.conversationId ||
                  ""
              );

            if (
              !mongoose.isValidObjectId(
                conversationId
              )
            ) {
              throw new Error(
                "Invalid conversation ID"
              );
            }

            const conversation =
              await ConversationModel.findOne(
                {
                  _id:
                    conversationId,

                  participants:
                    userId,
                }
              ).select(
                "_id participants"
              );

            if (!conversation) {
              throw new Error(
                "Conversation not found or access denied"
              );
            }

            const readAt =
              new Date();

            await MessageModel.updateMany(
              {
                conversationId,
                receiverId:
                  userId,

                status: {
                  $ne: "read",
                },
              },
              {
                $set: {
                  status: "read",
                  deliveredAt:
                    readAt,
                  readAt,
                },
              }
            );

            io.to(
              `conversation:${conversationId}`
            ).emit(
              "messages_read",
              {
                conversationId,
                readBy: userId,
                readAt,
              }
            );

            conversation.participants.forEach(
              (
                participantId
              ) => {
                io.to(
                  `user:${String(
                    participantId
                  )}`
                ).emit(
                  "conversation_updated",
                  {
                    conversationId,
                  }
                );
              }
            );

            callback({
              ok: true,
            });
          } catch (error) {
            callback({
              ok: false,
              error:
                error.message,
            });
          }
        }
      );

      socket.on(
        "disconnect",
        async () => {
          /*
           * Browser close, refresh ya internet
           * disconnect par pending typing states
           * clear karna.
           */
          for (
            const [
              conversationId,
              receiverUserIds,
            ] of socket
              .typingConversations
              .entries()
          ) {
            emitTypingChanged({
              io,
              receiverUserIds,
              conversationId,
              typingUserId:
                userId,
              isTyping: false,
            });
          }

          socket.typingConversations.clear();

          const {
            becameOffline,
            activeConnections:
              remainingConnections,
          } = removeOnlineSocket(
            userId,
            socket.id
          );

          try {
            await updateOfflinePresence(
              {
                userId,

                activeConnections:
                  remainingConnections,
              }
            );

            /*
             * Ek tab close hua lekin doosra open
             * hai to offline event nahi jayega.
             */
            if (
              becameOffline
            ) {
              await emitPresenceChange(
                {
                  io,

                  ownerUserId:
                    userId,

                  connectedUserIds:
                    onlineUsers.keys(),
                }
              );
            }
          } catch (error) {
            console.error(
              "Offline presence update failed:",
              error
            );
          }
        }
      );
    }
  );
};

module.exports =
  registerChatSocket;
const mongoose = require("mongoose");
const UserModel = require("../../models/UserModel");
const ProfileModel = require("../../models/ProfileModel");
const ConversationModel = require("../../models/ConversationModel");
const MessageModel = require("../../models/MessageModel");
const normalizeEmail = require("../../utils/normalizeEmail");
const buildConversationKey = require("../../utils/conversationKey");

const searchUserByEmail = async (req, res) => {
  const email = normalizeEmail(req.query.email);
  if (!email) return res.status(400).json({ message: "Email query is required" });

  const user = await UserModel.findOne({
    email,
    isDeleted: false,
    _id: { $ne: req.user._id },
  }).select("email");

  if (!user) return res.status(404).json({ message: "No user found" });

  const profile = await ProfileModel.findOne({ userId: user._id }).select(
    "name profilePhoto about phoneNumber"
  );

  res.json({
    user: {
      userId: user._id,
      email: user.email,
      name: profile?.name || "",
      profilePhoto: profile?.profilePhoto || "",
      about: profile?.about || "",
      phoneNumber: profile?.phoneNumber || "",
    },
  });
};

const openOrCreateConversation = async (req, res) => {
  const { otherUserId } = req.params;
  if (!mongoose.isValidObjectId(otherUserId) || String(otherUserId) === String(req.user._id)) {
    return res.status(400).json({ message: "Valid other user is required" });
  }

  const otherUser = await UserModel.findOne({ _id: otherUserId, isDeleted: false });
  if (!otherUser) return res.status(404).json({ message: "Other user not found" });

  const conversationKey = buildConversationKey(req.user._id, otherUserId);
  const conversation = await ConversationModel.findOneAndUpdate(
    { conversationKey },
    {
      $setOnInsert: {
        conversationKey,
        participants: [req.user._id, otherUserId],
      },
    },
    { new: true, upsert: true, runValidators: true }
  );

  res.status(201).json({ message: "Conversation ready", conversation });
};

const listConversations = async (req, res) => {
  const conversations = await ConversationModel.find({ participants: req.user._id })
    .sort({ lastMessageAt: -1, updatedAt: -1 })
    .lean();

  const results = await Promise.all(
    conversations.map(async (conversation) => {
      const otherUserId = conversation.participants.find(
        (participantId) => String(participantId) !== String(req.user._id)
      );

      const [otherUser, profile, unreadCount] = await Promise.all([
        UserModel.findOne({ _id: otherUserId, isDeleted: false }).select("email").lean(),
        ProfileModel.findOne({ userId: otherUserId })
          .select("name profilePhoto about")
          .lean(),
        MessageModel.countDocuments({
          conversationId: conversation._id,
          receiverId: req.user._id,
          status: { $ne: "read" },
        }),
      ]);

      return {
        ...conversation,
        otherUser: {
          userId: otherUserId,
          email: otherUser?.email || "",
          name: profile?.name || "",
          profilePhoto: profile?.profilePhoto || "",
          about: profile?.about || "",
        },
        unreadCount,
      };
    })
  );

  res.json({ conversations: results });
};

const getConversationMessages = async (req, res) => {
  const { conversationId } = req.params;
  const page = Math.max(Number(req.query.page || 1), 1);
  const limit = Math.min(Math.max(Number(req.query.limit || 30), 1), 100);
  const skip = (page - 1) * limit;

  const conversation = await ConversationModel.findOne({
    _id: conversationId,
    participants: req.user._id,
  });
  if (!conversation) return res.status(404).json({ message: "Conversation not found" });

  const [messages, total] = await Promise.all([
    MessageModel.find({ conversationId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    MessageModel.countDocuments({ conversationId }),
  ]);

  res.json({
    messages: messages.reverse(),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
};

const markConversationRead = async (req, res) => {
  const { conversationId } = req.params;
  const conversation = await ConversationModel.findOne({
    _id: conversationId,
    participants: req.user._id,
  });
  if (!conversation) return res.status(404).json({ message: "Conversation not found" });

  const now = new Date();
  const result = await MessageModel.updateMany(
    {
      conversationId,
      receiverId: req.user._id,
      status: { $ne: "read" },
    },
    { $set: { status: "read", readAt: now, deliveredAt: now } }
  );

  res.json({ message: "Messages marked as read", modifiedCount: result.modifiedCount });
};

module.exports = {
  searchUserByEmail,
  openOrCreateConversation,
  listConversations,
  getConversationMessages,
  markConversationRead,
};

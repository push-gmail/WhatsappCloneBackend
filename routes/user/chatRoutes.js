const express = require("express");
const requireUser = require("../../middlewares/requireUser");
const {
  searchUserByEmail,
  openOrCreateConversation,
  listConversations,
  getConversationMessages,
  markConversationRead,
} = require("../../controllers/user/chatController");

const router = express.Router();
router.use(requireUser);

router.get("/search", searchUserByEmail);
router.post("/conversations/with/:otherUserId", openOrCreateConversation);
router.get("/conversations", listConversations);
router.get("/conversations/:conversationId/messages", getConversationMessages);
router.patch("/conversations/:conversationId/read", markConversationRead);

module.exports = router;

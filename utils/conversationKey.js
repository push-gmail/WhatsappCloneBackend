const buildConversationKey = (userIdA, userIdB) =>
  [String(userIdA), String(userIdB)].sort().join(":");

module.exports = buildConversationKey;

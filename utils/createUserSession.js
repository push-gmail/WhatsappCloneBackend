const crypto = require("crypto");

const SessionModel = require(
  "../models/SessionModel"
);

const createUserSession = async ({
  userId,
  profileId,
}) => {
  if (!userId || !profileId) {
    throw new Error(
      "User ID and profile ID are required"
    );
  }

  /*
   * Same user ki sabhi previous sessions delete.
   */
  await SessionModel.deleteMany({
    userId,
  });

  /*
   * Har successful login par new unique session ID.
   */
  const sessionId =
    crypto.randomUUID();

  const session =
    await SessionModel.create({
      userId,
      profileId,
      sessionId,
    });

  return session;
};

module.exports = createUserSession;
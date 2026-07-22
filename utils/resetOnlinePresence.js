const OnlineModel = require(
  "../models/OnlineModel"
);

const resetOnlinePresence =
  async () => {
    const now = new Date();

    const result =
      await OnlineModel.updateMany(
        {
          $or: [
            {
              isOnline: true,
            },
            {
              activeConnections: {
                $gt: 0,
              },
            },
          ],
        },
        {
          $set: {
            isOnline: false,
            activeConnections: 0,
            lastSeenAt: now,
          },
        }
      );

    console.log(
      `Presence reset completed. Modified: ${result.modifiedCount}`
    );
  };

module.exports = resetOnlinePresence;
const cron = require("node-cron");

const StatusModel = require(
  "../models/StatusModel"
);

const {
  removeStatusFile,
} = require(
  "../utils/removeStatusFile"
);

const STATUS_EXPIRY_CRON_TIME =
  process.env.STATUS_EXPIRY_CRON_TIME ||
  "* * * * *";

const STATUS_EXPIRY_TIME_ZONE =
  process.env.STATUS_EXPIRY_TIME_ZONE ||
  "Asia/Kolkata";

let isStatusExpiryCronRunning =
  false;

const cleanupExpiredStatuses =
  async () => {
    if (
      isStatusExpiryCronRunning
    ) {
      console.log(
        "[Status Expiry Cron] Previous cycle still running"
      );

      return;
    }

    isStatusExpiryCronRunning =
      true;

    const now = new Date();

    try {
      const statusDocuments =
        await StatusModel.find({
          statuses: {
            $elemMatch: {
              expiresAt: {
                $lte: now,
              },
            },
          },
        })
          .select(
            "_id statuses statusExist"
          )
          .lean();

      let expiredItemsFound = 0;
      let expiredItemsRemoved = 0;
      let mediaFilesRemoved = 0;

      for (
        const statusDocument of
        statusDocuments
      ) {
        const expiredStatuses =
          statusDocument.statuses.filter(
            (statusItem) =>
              new Date(
                statusItem.expiresAt
              ) <= now
          );

        expiredItemsFound +=
          expiredStatuses.length;

        for (
          const expiredStatus of
          expiredStatuses
        ) {
          /*
           * Atomic item removal.
           * Same time par new upload overwrite nahi hoga.
           */
          const removeResult =
            await StatusModel.updateOne(
              {
                _id:
                  statusDocument._id,

                statuses: {
                  $elemMatch: {
                    _id:
                      expiredStatus._id,

                    expiresAt: {
                      $lte: now,
                    },
                  },
                },
              },
              {
                $pull: {
                  statuses: {
                    _id:
                      expiredStatus._id,
                  },
                },
              }
            );

          if (
            removeResult.modifiedCount >
            0
          ) {
            expiredItemsRemoved += 1;

            const fileRemoved =
              await removeStatusFile(
                expiredStatus.mediaUrl
              );

            if (fileRemoved) {
              mediaFilesRemoved += 1;
            }
          }
        }
      }

      /*
       * Empty statuses array:
       * statusExist = no
       */
      const inactiveResult =
        await StatusModel.updateMany(
          {
            "statuses.0": {
              $exists: false,
            },

            statusExist: {
              $ne: "no",
            },
          },
          {
            $set: {
              statusExist: "no",
            },
          }
        );

      /*
       * At least one active status:
       * statusExist = yes
       */
      const activeResult =
        await StatusModel.updateMany(
          {
            statuses: {
              $elemMatch: {
                expiresAt: {
                  $gt: now,
                },
              },
            },

            statusExist: {
              $ne: "yes",
            },
          },
          {
            $set: {
              statusExist: "yes",
            },
          }
        );

      console.log(
        "[Status Expiry Cron]",
        {
          checkedAt:
            now.toISOString(),

          parentDocumentsChecked:
            statusDocuments.length,

          expiredItemsFound,

          expiredItemsRemoved,

          mediaFilesRemoved,

          parentsMarkedInactive:
            inactiveResult.modifiedCount ||
            0,

          parentsMarkedActive:
            activeResult.modifiedCount ||
            0,
        }
      );
    } catch (error) {
      console.error(
        "[Status Expiry Cron] Failed:",
        error
      );
    } finally {
      isStatusExpiryCronRunning =
        false;
    }
  };

const startStatusExpiryCron = () => {
  if (
    !cron.validate(
      STATUS_EXPIRY_CRON_TIME
    )
  ) {
    throw new Error(
      `Invalid STATUS_EXPIRY_CRON_TIME: ${STATUS_EXPIRY_CRON_TIME}`
    );
  }

  cron.schedule(
    STATUS_EXPIRY_CRON_TIME,
    () => {
      void cleanupExpiredStatuses();
    },
    {
      timezone:
        STATUS_EXPIRY_TIME_ZONE,
    }
  );

  console.log(
    `[Status Expiry Cron] Started: ${STATUS_EXPIRY_CRON_TIME} (${STATUS_EXPIRY_TIME_ZONE})`
  );
};

module.exports = {
  startStatusExpiryCron,
  cleanupExpiredStatuses,
};
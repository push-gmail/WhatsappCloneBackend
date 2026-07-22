const express = require("express");

const requireUser = require(
  "../../middlewares/requireUser"
);

const uploadSingleStatus = require(
  "../../middlewares/statusUpload"
);

const {
  uploadStatus,
  getMyStatuses,
  getStatusFeed,
  markStatusViewed,
  getStatusViewers,
  deleteStatusItem,
} = require(
  "../../controllers/user/statusController"
);

const router = express.Router();

/*
 * /api/user already protected by
 * requireValidSession in app.js.
 *
 * requireUser actual user document verify karega.
 */
router.use(requireUser);

/*
 * POST /api/user/status/upload
 *
 * FormData:
 * media
 * caption
 */
router.post(
  "/upload",
  uploadSingleStatus,
  uploadStatus
);

/*
 * GET /api/user/status/me
 */
router.get(
  "/me",
  getMyStatuses
);

/*
 * GET /api/user/status/feed
 */
router.get(
  "/feed",
  getStatusFeed
);

/*
 * POST /api/user/status/:statusItemId/view
 */
router.post(
  "/:statusItemId/view",
  markStatusViewed
);

/*
 * GET /api/user/status/:statusItemId/viewers
 */
router.get(
  "/:statusItemId/viewers",
  getStatusViewers
);

/*
 * DELETE /api/user/status/:statusItemId
 */
router.delete(
  "/:statusItemId",
  deleteStatusItem
);

module.exports = router;
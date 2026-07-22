const fs = require("fs");
const path = require("path");
const multer = require("multer");

const statusUploadDirectory = path.join(
  process.cwd(),
  "uploads",
  "statuses"
);

fs.mkdirSync(statusUploadDirectory, {
  recursive: true,
});

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, statusUploadDirectory);
  },

  filename: (_req, file, callback) => {
    const extension = path
      .extname(file.originalname)
      .toLowerCase();

    const randomPart = Math.round(
      Math.random() * 1e9
    );

    callback(
      null,
      `${Date.now()}-${randomPart}${extension}`
    );
  },
});

const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",

  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-matroska",
]);

const fileFilter = (
  _req,
  file,
  callback
) => {
  if (!allowedMimeTypes.has(file.mimetype)) {
    return callback(
      new Error(
        "Only supported image and video files are allowed"
      )
    );
  }

  return callback(null, true);
};

const multerStatusUpload = multer({
  storage,
  fileFilter,

  limits: {
    files: 1,
    fileSize: 50 * 1024 * 1024,
  },
});

const uploadSingleStatus = (
  req,
  res,
  next
) => {
  multerStatusUpload.single("media")(
    req,
    res,
    (error) => {
      if (!error) {
        return next();
      }

      if (
        error instanceof multer.MulterError
      ) {
        if (
          error.code === "LIMIT_FILE_SIZE"
        ) {
          return res.status(400).json({
            message:
              "Status file cannot exceed 50 MB",
          });
        }

        return res.status(400).json({
          message:
            error.message ||
            "Status upload failed",
        });
      }

      return res.status(400).json({
        message:
          error.message ||
          "Invalid status file",
      });
    }
  );
};

module.exports = uploadSingleStatus;
const fs = require("fs");
const path = require("path");

const STATUS_URL_PREFIX =
  "/uploads/statuses/";

const statusDirectory = path.resolve(
  process.cwd(),
  "uploads",
  "statuses"
);

const removeFileAtPath = async (
  filePath
) => {
  const normalizedPath = String(
    filePath || ""
  ).trim();

  if (!normalizedPath) {
    return false;
  }

  try {
    await fs.promises.unlink(
      normalizedPath
    );

    return true;
  } catch (error) {
    if (error.code === "ENOENT") {
      return false;
    }

    console.error(
      "Remove file error:",
      error
    );

    return false;
  }
};

const removeStatusFile = async (
  mediaUrl
) => {
  const normalizedUrl = String(
    mediaUrl || ""
  ).trim();

  if (
    !normalizedUrl.startsWith(
      STATUS_URL_PREFIX
    )
  ) {
    return false;
  }

  const filename = path.basename(
    normalizedUrl
  );

  if (!filename) {
    return false;
  }

  const filePath = path.resolve(
    statusDirectory,
    filename
  );

  /*
   * uploads/statuses folder ke bahar
   * koi file delete nahi honi chahiye.
   */
  if (
    !filePath.startsWith(
      `${statusDirectory}${path.sep}`
    )
  ) {
    return false;
  }

  return removeFileAtPath(filePath);
};

module.exports = {
  removeFileAtPath,
  removeStatusFile,
};
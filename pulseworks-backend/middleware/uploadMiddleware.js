const multer = require("multer");

const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp"];

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function matchesImageSignature(file) {
  const { buffer, mimetype } = file;

  if (mimetype === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimetype === "image/png") {
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
  }

  if (mimetype === "image/webp") {
    return buffer.length >= 12
      && buffer.toString("ascii", 0, 4) === "RIFF"
      && buffer.toString("ascii", 8, 12) === "WEBP";
  }

  return false;
}

const uploadAttachment = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return callback(badRequest("Only JPEG, PNG, and WEBP images are allowed."));
    }
    callback(null, true);
  },
}).single("attachment");

function validateAttachmentContent(req, res, next) {
  if (!req.file) {
    return next(badRequest("An attachment image is required."));
  }
  if (!matchesImageSignature(req.file)) {
    return next(badRequest("The uploaded file is not a valid JPEG, PNG, or WEBP image."));
  }
  next();
}

module.exports = { uploadAttachment, validateAttachmentContent, matchesImageSignature };

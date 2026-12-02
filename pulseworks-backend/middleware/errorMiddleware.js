function errorMiddleware(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = error.statusCode || error.status || 500;
  let message = error.message || "An unexpected server error occurred.";

  if (error.name === "MulterError") {
    statusCode = 400;
    message = error.code === "LIMIT_FILE_SIZE"
      ? "Image size must not exceed 5 MB."
      : error.code === "LIMIT_UNEXPECTED_FILE"
        ? "Upload one image using the 'attachment' field."
        : "The uploaded file could not be accepted.";
  } else if (error.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Request body contains malformed JSON.";
  } else if (error.name === "ValidationError") {
    statusCode = 400;
    message = "Validation failed.";
    error.details = Object.values(error.errors).map((item) => item.message);
  } else if (error.name === "CastError") {
    statusCode = 400;
    message = "A value in the request is invalid.";
  } else if (error.code === 11000) {
    statusCode = 409;
    message = "A record with that email address already exists.";
  }

  if (statusCode >= 500) {
    console.error(error);
    if (process.env.NODE_ENV === "production") {
      message = "An unexpected server error occurred.";
    }
  }

  const response = { success: false, message };
  if (error.details) {
    response.errors = error.details;
  }

  res.status(statusCode).json(response);
}

module.exports = errorMiddleware;

require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const userRoutes = require("./routes/userRoutes");
const taskRoutes = require("./routes/taskRoutes");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const activityRoutes = require("./routes/activityRoutes");
const chatRoutes = require("./routes/chatRoutes");
const notFoundMiddleware = require("./middleware/notFoundMiddleware");
const errorMiddleware = require("./middleware/errorMiddleware");

const app = express();

if (process.env.VERCEL) {
  app.set("trust proxy", 1);
}

const allowedFrontendOrigins = new Set(
  [
    "https://pulse-work-ai-vikashkrishnaa.vercel.app/",
    process.env.FRONTEND_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : null,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : null,
  ].filter(Boolean)
);

function isSameOriginRequest(req, origin) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (!host) return false;
  const protoHeader = req.headers["x-forwarded-proto"];
  const proto = typeof protoHeader === "string"
    ? protoHeader.split(",")[0].trim()
    : req.protocol || "http";
  return origin === `${proto}://${host}`;
}

app.use(helmet());
app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    if (!origin || allowedFrontendOrigins.has(origin) || isSameOriginRequest(req, origin)) {
      return callback(null, { origin: true, credentials: true });
    }
    return callback(new Error("Frontend origin is not allowed."));
  })
);
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

app.get("/api/health", (req, res) => {
  res.json({ success: true, status: "ok" });
});

app.use("/api", async (req, res, next) => {
  if (process.env.VERCEL && mongoose.connection.readyState !== 1) {
    try {
      await connectDB();
    } catch (error) {
      return next(error);
    }
  }
  next();
});

app.use("/api/users", userRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/chat", chatRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

module.exports = app;
module.exports.allowedFrontendOrigins = allowedFrontendOrigins;


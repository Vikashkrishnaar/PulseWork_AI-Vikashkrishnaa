require("dotenv").config();

const express = require("express");
const http = require("node:http");
const jwt = require("jsonwebtoken");
const cookie = require("cookie");
const { Server } = require("socket.io");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const connectDB = require("./config/db");
const userRoutes = require("./routes/userRoutes");
const taskRoutes = require("./routes/taskRoutes");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const activityRoutes = require("./routes/activityRoutes");
const chatRoutes = require("./routes/chatRoutes");
const User = require("./models/User");
const ChatMessage = require("./models/ChatMessage");
const notFoundMiddleware = require("./middleware/notFoundMiddleware");
const errorMiddleware = require("./middleware/errorMiddleware");

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

app.get("/api/health", (req, res) => {
  res.json({ success: true, status: "ok" });
});
app.use("/api/users", userRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/chat", chatRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

async function startServer() {
  await connectDB();

  const port = Number(process.env.PORT) || 5000;
  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || "http://localhost:5173",
      credentials: true,
    },
  });

  app.set("io", io);

  io.use(async (socket, next) => {
    try {
      const cookies = cookie.parse(socket.handshake.headers.cookie || "");
      const token = cookies.pulseworks_token;
      if (!token) {
        return next(new Error("Authentication required."));
      }
      if (!process.env.JWT_SECRET) {
        return next(new Error("Server authentication is not configured."));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId).select("-password");
      if (!user) {
        return next(new Error("User not found."));
      }

      socket.user = user;
      next();
    } catch {
      next(new Error("Invalid or expired authentication token."));
    }
  });

  io.on("connection", (socket) => {
    socket.join("workspace");

    socket.on("chat:send", async (text, acknowledge) => {
      const safeAcknowledge = typeof acknowledge === "function" ? acknowledge : () => {};
      const message = typeof text === "string" ? text.trim() : "";

      if (!message) {
        return safeAcknowledge({ ok: false, message: "Message cannot be empty." });
      }
      if (message.length > 500) {
        return safeAcknowledge({ ok: false, message: "Message cannot exceed 500 characters." });
      }

      try {
        const saved = await ChatMessage.create({
          sender: socket.user._id,
          message,
        });
        const payload = {
          id: saved._id,
          senderId: socket.user._id,
          senderName: socket.user.name,
          message: saved.message,
          createdAt: saved.createdAt,
        };
        io.to("workspace").emit("chat:new", payload);
        safeAcknowledge({ ok: true, data: payload });
      } catch {
        safeAcknowledge({ ok: false, message: "Message could not be saved." });
      }
    });
  });

  httpServer.listen(port, () => {
    console.log(`PulseWorks API listening on port ${port}.`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Server startup failed:", error.message);
    process.exitCode = 1;
  });
}

module.exports = app;

require("dotenv").config();

const http = require("node:http");
const jwt = require("jsonwebtoken");
const cookie = require("cookie");
const mongoose = require("mongoose");
const { Server } = require("socket.io");
const connectDB = require("./config/db");
const {
  connectToMongoDB,
  disconnectFromMongoDB,
} = require("./config/mongoClient");
const User = require("./models/User");
const ChatMessage = require("./models/ChatMessage");
const app = require("./app");

const { allowedFrontendOrigins } = app;

async function startServer() {
  const mongoClient = await connectToMongoDB();
  try {
    await connectDB();
  } catch (error) {
    await disconnectFromMongoDB().catch(() => {});
    throw error;
  }

  const port = Number(process.env.PORT) || 5000;
  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: Array.from(allowedFrontendOrigins),
      credentials: true,
    },
  });

  app.set("io", io);
  app.set("mongoClient", mongoClient);

  io.use(async (socket, next) => {
    try {
      const cookies = cookie.parseCookie(socket.handshake.headers.cookie || "");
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

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;

    await new Promise((resolve) => httpServer.close(resolve));
    await Promise.allSettled([disconnectFromMongoDB(), mongoose.disconnect()]);
    process.exit(0);
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Server startup failed:", error.message);
    process.exitCode = 1;
  });
}

module.exports = app;

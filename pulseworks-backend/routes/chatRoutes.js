const express = require("express");
const ChatMessage = require("../models/ChatMessage");
const { authenticate } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/messages", authenticate, async (req, res, next) => {
  try {
    const latestMessages = await ChatMessage.find()
      .populate("sender", "name")
      .sort({ createdAt: -1 })
      .limit(50);
    const messages = latestMessages.reverse();

    const data = messages.map((message) => ({
      id: message._id,
      senderId: message.sender?._id,
      senderName: message.sender?.name || "Unknown user",
      message: message.message,
      createdAt: message.createdAt,
    }));

    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

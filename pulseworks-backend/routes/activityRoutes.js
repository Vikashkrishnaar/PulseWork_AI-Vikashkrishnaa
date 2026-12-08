const express = require("express");
const Activity = require("../models/Activity");
const { authenticate } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", authenticate, async (req, res, next) => {
  try {
    const activities = await Activity.find()
      .populate("user", "name")
      .sort({ createdAt: -1 })
      .limit(20);

    const data = activities.map((activity) => ({
      id: activity._id,
      action: activity.action,
      taskTitle: activity.taskTitle,
      actorId: activity.user?._id,
      actorName: activity.user?.name || "Unknown user",
      createdAt: activity.createdAt,
    }));

    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

const express = require("express");
const { body, param, validationResult } = require("express-validator");
const { rateLimit } = require("express-rate-limit");
const Task = require("../models/Task");
const User = require("../models/User");
const cloudinary = require("../config/cloudinary");
const { uploadAttachment, validateAttachmentContent } = require("../middleware/uploadMiddleware");
const { authenticate } = require("../middleware/authMiddleware");
const { summarizeTask } = require("../services/aiService");
const Activity = require("../models/Activity");
const { Readable } = require("node:stream");

const router = express.Router();
const summarizeRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => req.user._id.toString(),
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many summary requests. Please try again later.",
    });
  },
});
const taskFields = [
  "title",
  "description",
  "status",
  "priority",
  "assignedTo",
  "dueDate",
];
const allowedStatuses = ["Todo", "In Progress", "Review", "Completed"];
const allowedPriorities = ["Low", "Medium", "High", "Urgent"];

function allowOnlyFields(req, res, next) {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    const error = new Error("Request body must be a JSON object.");
    error.statusCode = 400;
    return next(error);
  }

  const unknownFields = Object.keys(req.body).filter(
    (field) => !taskFields.includes(field)
  );
  if (unknownFields.length > 0) {
    const error = new Error(`Unknown field(s): ${unknownFields.join(", ")}.`);
    error.statusCode = 400;
    return next(error);
  }

  if (req.method === "PUT" && Object.keys(req.body).length === 0) {
    const error = new Error("Provide at least one field to update.");
    error.statusCode = 400;
    return next(error);
  }

  next();
}

function validateRequest(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Validation failed.",
      errors: errors.array().map(({ path, msg }) => ({
        field: path,
        message: msg,
      })),
    });
  }
  next();
}

function validateTaskFields(required) {
  const titleValidation = body("title");
  if (required) {
    titleValidation.exists().withMessage("Title is required.").bail();
  } else {
    titleValidation.optional();
  }

  return [
    titleValidation
      .isString()
      .withMessage("Title must be a string.")
      .bail()
      .trim()
      .isLength({ min: 3 })
      .withMessage("Title must be at least 3 characters long."),
    body("description")
      .optional()
      .isString()
      .withMessage("Description must be a string.")
      .bail()
      .trim(),
    body("status")
      .optional()
      .isString()
      .withMessage("Status must be a string.")
      .bail()
      .isIn(allowedStatuses)
      .withMessage(`Status must be one of: ${allowedStatuses.join(", ")}.`),
    body("priority")
      .optional()
      .isString()
      .withMessage("Priority must be a string.")
      .bail()
      .isIn(allowedPriorities)
      .withMessage(`Priority must be one of: ${allowedPriorities.join(", ")}.`),
    body("assignedTo")
      .optional({ nullable: true })
      .isString()
      .withMessage("Assigned user ID must be a string.")
      .bail()
      .isMongoId()
      .withMessage("Assigned user ID must be a valid MongoDB ID."),
    body("dueDate")
      .optional({ nullable: true })
      .isISO8601({ strict: true })
      .withMessage("Due date must be a valid ISO 8601 date."),
  ];
}

async function verifyAssignedUser(assignedTo) {
  if (assignedTo === undefined || assignedTo === null) {
    return;
  }
  const userExists = await User.exists({ _id: assignedTo });
  if (!userExists) {
    const error = new Error("Assigned user was not found.");
    error.statusCode = 404;
    throw error;
  }
}

function pickTaskFields(body) {
  const updates = {};
  for (const field of taskFields) {
    if (body[field] !== undefined) {
      updates[field] = body[field];
    }
  }
  return updates;
}

const populateAssignee = {
  path: "assignedTo",
  select: "name email role",
};

function findTaskForAttachment(req, res, next) {
  Task.findById(req.params.id)
    .then((task) => {
      if (!task) {
        return res.status(404).json({ success: false, message: "Task not found." });
      }
      req.task = task;
      next();
    })
    .catch(next);
}

function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder: "pulseworks/tasks", resource_type: "image", secure: true },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );
    Readable.from([buffer]).pipe(uploadStream);
  });
}

router.post(
  "/:id/attachments",
  param("id").isMongoId().withMessage("Task ID must be a valid MongoDB ID."),
  validateRequest,
  findTaskForAttachment,
  uploadAttachment,
  validateAttachmentContent,
  async (req, res, next) => {
    let uploadedImage;
    try {
      uploadedImage = await uploadToCloudinary(req.file.buffer);
      if (!uploadedImage?.secure_url?.startsWith("https://") || !uploadedImage.public_id) {
        throw new Error("Cloudinary returned incomplete image information.");
      }
    } catch (error) {
      console.error("Cloudinary image upload failed:", error);
      const uploadError = new Error("Image upload failed. Please try again.");
      uploadError.statusCode = 500;
      return next(uploadError);
    }

    req.task.attachmentUrl = uploadedImage.secure_url;
    req.task.attachmentPublicId = uploadedImage.public_id;
    try {
      await req.task.save();
    } catch (error) {
      try {
        await cloudinary.uploader.destroy(uploadedImage.public_id, { resource_type: "image" });
      } catch (cleanupError) {
        console.error("Could not remove orphaned Cloudinary image:", cleanupError);
      }
      console.error("Task attachment could not be saved:", error);
      const saveError = new Error("The image uploaded, but the task could not be updated.");
      saveError.statusCode = 500;
      return next(saveError);
    }

    res.status(200).json({
      success: true,
      message: "Attachment uploaded successfully",
      data: {
        attachmentUrl: req.task.attachmentUrl,
        attachmentPublicId: req.task.attachmentPublicId,
      },
    });
  }
);

router.get("/", async (req, res) => {
  const tasks = await Task.find()
    .populate(populateAssignee)
    .sort({ createdAt: -1 });
  res.json({ success: true, count: tasks.length, data: tasks });
});

router.post(
  "/:id/summarize",
  authenticate,
  summarizeRateLimiter,
  param("id").isMongoId().withMessage("Task ID must be a valid MongoDB ID."),
  validateRequest,
  async (req, res) => {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }

    const summary = await summarizeTask(task.title, task.description);
    res.json({ success: true, summary });
  }
);

router.get(
  "/:id",
  param("id").isMongoId().withMessage("Task ID must be a valid MongoDB ID."),
  validateRequest,
  async (req, res) => {
    const task = await Task.findById(req.params.id).populate(populateAssignee);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }
    res.json({ success: true, data: task });
  }
);

router.post(
  "/",
  authenticate,
  allowOnlyFields,
  ...validateTaskFields(true),
  validateRequest,
  async (req, res) => {
    await verifyAssignedUser(req.body.assignedTo);
    const task = await Task.create(pickTaskFields(req.body));
    await task.populate(populateAssignee);
    const activity = await Activity.create({
      action: "Task Created",
      taskTitle: task.title,
      user: req.user._id,
    });
    await activity.populate("user", "name");
    req.app.get("io")?.to("workspace").emit("activity:new", {
      id: activity._id,
      action: activity.action,
      taskTitle: activity.taskTitle,
      actorId: activity.user._id,
      actorName: activity.user.name,
      createdAt: activity.createdAt,
    });
    res.status(201).json({ success: true, data: task });
  }
);

router.put(
  "/:id",
  authenticate,
  allowOnlyFields,
  param("id").isMongoId().withMessage("Task ID must be a valid MongoDB ID."),
  ...validateTaskFields(false),
  validateRequest,
  async (req, res) => {
    const updates = pickTaskFields(req.body);
    if (Object.prototype.hasOwnProperty.call(updates, "assignedTo")) {
      await verifyAssignedUser(updates.assignedTo);
    }

    const task = await Task.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: "after",
      runValidators: true,
    }).populate(populateAssignee);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }
    const activity = await Activity.create({
      action: "Task Updated",
      taskTitle: task.title,
      user: req.user._id,
    });
    await activity.populate("user", "name");
    req.app.get("io")?.to("workspace").emit("activity:new", {
      id: activity._id,
      action: activity.action,
      taskTitle: activity.taskTitle,
      actorId: activity.user._id,
      actorName: activity.user.name,
      createdAt: activity.createdAt,
    });
    res.json({ success: true, data: task });
  }
);

router.delete(
  "/:id",
  authenticate,
  param("id").isMongoId().withMessage("Task ID must be a valid MongoDB ID."),
  validateRequest,
  async (req, res) => {
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }
    const activity = await Activity.create({
      action: "Task Deleted",
      taskTitle: task.title,
      user: req.user._id,
    });
    await activity.populate("user", "name");
    req.app.get("io")?.to("workspace").emit("activity:new", {
      id: activity._id,
      action: activity.action,
      taskTitle: activity.taskTitle,
      actorId: activity.user._id,
      actorName: activity.user.name,
      createdAt: activity.createdAt,
    });
    res.json({ success: true, message: "Task deleted successfully." });
  }
);

module.exports = router;

const express = require("express");
const { body, param, validationResult } = require("express-validator");
const User = require("../models/User");

const router = express.Router();
const allowedRoles = ["Admin", "Manager", "Member"];

function allowOnlyFields(allowedFields) {
  return (req, res, next) => {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      const error = new Error("Request body must be a JSON object.");
      error.statusCode = 400;
      return next(error);
    }

    const unknownFields = Object.keys(req.body).filter(
      (field) => !allowedFields.includes(field)
    );

    if (unknownFields.length > 0) {
      const error = new Error(
        `Unknown field(s): ${unknownFields.join(", ")}.`
      );
      error.statusCode = 400;
      return next(error);
    }

    if (req.method === "PUT" && Object.keys(req.body).length === 0) {
      const error = new Error("Provide at least one field to update.");
      error.statusCode = 400;
      return next(error);
    }

    next();
  };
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

const userFields = ["name", "email", "role"];
const validateUserFields = [
  body("name")
    .optional()
    .isString()
    .withMessage("Name must be a string.")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Name cannot be empty."),
  body("email")
    .optional()
    .isString()
    .withMessage("Email must be a string.")
    .bail()
    .trim()
    .normalizeEmail({
      all_lowercase: true,
      gmail_remove_dots: false,
      gmail_remove_subaddress: false,
      outlookdotcom_remove_subaddress: false,
      yahoo_remove_subaddress: false,
      icloud_remove_subaddress: false,
    })
    .isEmail()
    .withMessage("Enter a valid email address."),
  body("role")
    .optional()
    .isString()
    .withMessage("Role must be a string.")
    .bail()
    .isIn(allowedRoles)
    .withMessage(`Role must be one of: ${allowedRoles.join(", ")}.`),
];

router.get("/", async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.json({ success: true, count: users.length, data: users });
});

router.get(
  "/:id",
  param("id").isMongoId().withMessage("User ID must be a valid MongoDB ID."),
  validateRequest,
  async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    res.json({ success: true, data: user });
  }
);

router.post(
  "/",
  allowOnlyFields(userFields),
  body("name")
    .isString()
    .withMessage("Name must be a string.")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Name is required."),
  body("email")
    .isString()
    .withMessage("Email must be a string.")
    .bail()
    .trim()
    .normalizeEmail({
      all_lowercase: true,
      gmail_remove_dots: false,
      gmail_remove_subaddress: false,
      outlookdotcom_remove_subaddress: false,
      yahoo_remove_subaddress: false,
      icloud_remove_subaddress: false,
    })
    .isEmail()
    .withMessage("Enter a valid email address."),
  body("role")
    .optional()
    .isString()
    .withMessage("Role must be a string.")
    .bail()
    .isIn(allowedRoles)
    .withMessage(`Role must be one of: ${allowedRoles.join(", ")}.`),
  validateRequest,
  async (req, res) => {
    const user = await User.create({
      name: req.body.name,
      email: req.body.email,
      ...(req.body.role !== undefined && { role: req.body.role }),
    });
    res.status(201).json({ success: true, data: user });
  }
);

router.put(
  "/:id",
  allowOnlyFields(userFields),
  param("id").isMongoId().withMessage("User ID must be a valid MongoDB ID."),
  ...validateUserFields,
  validateRequest,
  async (req, res) => {
    const updates = {};
    for (const field of userFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const user = await User.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    res.json({ success: true, data: user });
  }
);

router.delete(
  "/:id",
  param("id").isMongoId().withMessage("User ID must be a valid MongoDB ID."),
  validateRequest,
  async (req, res) => {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    res.json({ success: true, message: "User deleted successfully." });
  }
);

module.exports = router;

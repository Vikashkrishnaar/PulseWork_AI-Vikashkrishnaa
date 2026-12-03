const express = require("express");
const { body, validationResult } = require("express-validator");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { authenticate } = require("../middleware/authMiddleware");

const router = express.Router();

function validateRequest(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Validation failed.",
      errors: errors.array().map(({ path, msg }) => ({ field: path, message: msg })),
    });
  }
  next();
}

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role };
}

function setAuthCookie(res, token) {
  const isProduction = process.env.NODE_ENV === "production";
  res.cookie("pulseworks_token", token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000,
    path: "/",
  });
}

router.post(
  "/register",
  body("name").isString().trim().notEmpty().withMessage("Name is required."),
  body("email").isString().trim().normalizeEmail().isEmail().withMessage("Enter a valid email address."),
  body("password").isString().isLength({ min: 6 }).withMessage("Password must be at least 6 characters long."),
  validateRequest,
  async (req, res, next) => {
    try {
      const email = req.body.email.trim().toLowerCase();
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(409).json({ success: false, message: "An account with this email already exists." });
      }

      const user = await User.create({
        name: req.body.name,
        email,
        password: req.body.password,
        role: "Member",
      });
      res.status(201).json({ success: true, message: "Registration successful.", data: publicUser(user) });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  "/login",
  body("email").isString().trim().normalizeEmail().isEmail().withMessage("Enter a valid email address."),
  body("password").isString().notEmpty().withMessage("Password is required."),
  validateRequest,
  async (req, res, next) => {
    try {
      const email = req.body.email.trim().toLowerCase();
      const user = await User.findOne({ email }).select("+password");
      if (!user || !(await user.comparePassword(req.body.password))) {
        return res.status(401).json({ success: false, message: "Invalid email or password." });
      }
      if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not configured.");
      }

      const token = jwt.sign(
        { userId: user._id.toString() },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
      );
      setAuthCookie(res, token);
      res.json({ success: true, message: "Login successful.", data: publicUser(user) });
    } catch (error) {
      next(error);
    }
  }
);

router.post("/logout", (req, res) => {
  res.clearCookie("pulseworks_token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
  res.json({ success: true, message: "Logout successful." });
});

router.get("/me", authenticate, (req, res) => {
  res.json({ success: true, data: publicUser(req.user) });
});

module.exports = router;

const express = require("express");
const { authenticate, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/dashboard", authenticate, requireRole("Admin"), (req, res) => {
  res.json({
    success: true,
    message: "Admin dashboard access granted.",
    data: {
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
    },
  });
});

module.exports = router;

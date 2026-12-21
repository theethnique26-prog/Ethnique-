const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { safeErrorMessage } = require("../utils/security");

router.get("/profile", authMiddleware, async (req, res) => {
  try {
    res.json(req.user);
  } catch (err) {
    console.error("USER PROFILE ERROR:", err);
    res.status(500).json({
      message: safeErrorMessage(err, "Failed to fetch profile"),
    });
  }
});

module.exports = router;

const express = require("express");
const router = express.Router();

const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const { cleanString, safeErrorMessage } = require("../utils/security");

const pickAddress = (body = {}) => ({
  fullName: cleanString(body.fullName, 120),
  phone: cleanString(body.phone, 20),
  addressLine1: cleanString(body.addressLine1, 250),
  addressLine2: cleanString(body.addressLine2, 250),
  city: cleanString(body.city, 100),
  state: cleanString(body.state, 100),
  pincode: cleanString(body.pincode, 12),
  country: cleanString(body.country || "India", 80),
});

router.put("/update", authMiddleware, async (req, res) => {
  try {
    const { name, phone } = req.body || {};
    const updateData = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({ message: "Valid name is required" });
      }
      updateData.name = cleanString(name, 100);
    }

    if (phone !== undefined) {
      if (typeof phone !== "string") {
        return res.status(400).json({ message: "Valid phone number is required" });
      }
      updateData.phone = cleanString(phone, 20);
    }

    const user = await User.findByIdAndUpdate(req.user._id, updateData, {
      new: true,
      runValidators: true,
    }).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json(user);
  } catch (err) {
    console.error("PROFILE UPDATE ERROR:", err);
    res.status(500).json({
      message: safeErrorMessage(err, "Failed to update profile"),
    });
  }
});

router.post("/address", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const addr = pickAddress(req.body);
    if (!addr.fullName || !addr.addressLine1 || !addr.pincode) {
      return res.status(400).json({ message: "Full name, address, and pincode are required" });
    }

    user.addresses.push(addr);
    await user.save();

    res.json(user.addresses);
  } catch (err) {
    console.error("PROFILE ADDRESS ADD ERROR:", err);
    res.status(500).json({
      message: safeErrorMessage(err, "Failed to save address"),
    });
  }
});

router.get("/addresses", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("addresses");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(user.addresses);
  } catch (err) {
    console.error("PROFILE ADDRESSES GET ERROR:", err);
    res.status(500).json({
      message: safeErrorMessage(err, "Failed to fetch addresses"),
    });
  }
});

module.exports = router;

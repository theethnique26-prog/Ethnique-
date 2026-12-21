const express = require("express");
const router = express.Router();

const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const { cleanString, isValidObjectId, safeErrorMessage } = require("../utils/security");

// Get all addresses of logged-in user
router.get("/", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("addresses");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    res.json(user.addresses);
  } catch (error) {
    console.error("GET ADDRESSES ERROR:", error);
    res.status(500).json({
      message: safeErrorMessage(error, "Failed to load addresses"),
    });
  }
});

// Add new address
router.post("/", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const body = req.body || {};
    const address = {
      fullName: cleanString(body.fullName, 120),
      phone: cleanString(body.phone, 20),
      addressLine1: cleanString(body.addressLine1, 250),
      addressLine2: cleanString(body.addressLine2, 250),
      city: cleanString(body.city, 100),
      state: cleanString(body.state, 100),
      pincode: cleanString(body.pincode, 12),
      country: cleanString(body.country || "India", 80),
    };

    if (!address.fullName || !address.phone || !address.addressLine1 || !address.pincode) {
      return res.status(400).json({
        success: false,
        message: "Full name, phone, address line 1, and pincode are required",
      });
    }

    user.addresses.push(address);
    await user.save();

    res.json({
      success: true,
      addresses: user.addresses,
    });
  } catch (error) {
    console.error("ADD ADDRESS ERROR:", error);
    res.status(500).json({
      message: safeErrorMessage(error, "Failed to add address"),
    });
  }
});

// Delete address
router.delete("/:addressId", authMiddleware, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.addressId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address ID",
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    user.addresses = user.addresses.filter(
      (address) => address._id.toString() !== req.params.addressId
    );

    await user.save();

    res.json({
      success: true,
    });
  } catch (error) {
    console.error("DELETE ADDRESS ERROR:", error);
    res.status(500).json({
      message: safeErrorMessage(error, "Failed to delete address"),
    });
  }
});

module.exports = router;

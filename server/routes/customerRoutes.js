const express = require("express");
const router = express.Router();

const User = require("../models/User");
const Order = require("../models/Order");
const adminAuth = require("../middleware/Adminauth");
const { isValidObjectId, safeErrorMessage } = require("../utils/security");

// ====================================
// GET ALL CUSTOMERS
// ====================================
router.get("/", adminAuth, async (req, res) => {
  try {
    const users = await User.find({ role: "user" })
      .select("-password")
      .sort({ createdAt: -1 })
      .lean();

    const customers = await Promise.all(
      users.map(async (user) => {
        const orders = await Order.find({ customer: user._id }).lean();
        const orderCount = orders.length;
        const totalSpent = orders.reduce(
          (sum, order) => sum + (Number(order.totalAmount) || 0),
          0
        );

        return {
          _id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone || user.addresses?.[0]?.phone || "—",
          loyaltyPoints: user.loyaltyPoints,
          createdAt: user.createdAt,
          addresses: user.addresses,
          orderCount,
          totalSpent,
        };
      })
    );

    res.json({
      success: true,
      customers,
    });
  } catch (err) {
    console.error("GET CUSTOMERS ERROR:", err);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(err, "Failed to fetch customers"),
    });
  }
});

// ====================================
// GET SINGLE CUSTOMER
// ====================================
router.get("/:id", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid customer ID",
      });
    }

    const customer = await User.findById(req.params.id).select("-password").lean();

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    const orders = await Order.find({ customer: customer._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      customer,
      orders,
    });
  } catch (err) {
    console.error("GET CUSTOMER ERROR:", err);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(err, "Failed to fetch customer"),
    });
  }
});

module.exports = router;

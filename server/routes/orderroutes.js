const express = require("express");
const router = express.Router();

const Order = require("../models/Order");
const adminAuth = require("../middleware/Adminauth");
const authMiddleware = require("../middleware/authMiddleware");
const {
  sendOrderPlacedNotifications,
  sendOrderCancelledNotification,
} = require("../utils/emailService");

// =====================================
// GET ALL ORDERS
// =====================================
router.get("/", adminAuth, async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("customer", "name email")
      .populate("items.product", "name images")
      .sort({ createdAt: -1 });

    const stats = {
      totalOrders: orders.length,

      pending: orders.filter(
        (o) => o.orderStatus === "Pending"
      ).length,

      shipped: orders.filter(
        (o) => o.orderStatus === "Shipped"
      ).length,

      delivered: orders.filter(
        (o) => o.orderStatus === "Delivered"
      ).length,

      revenue: orders.reduce(
        (sum, order) => sum + order.totalAmount,
        0
      ),
    };

    res.json({
      success: true,
      stats,
      orders,
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });

  }
});
// =====================================
// GET MY ORDERS - CUSTOMER
// =====================================
router.get("/my-orders", authMiddleware, async (req, res) => {
  try {
    const orders = await Order.find({
      customer: req.user._id,
    })
      .populate("items.product", "name images")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      orders,
    });

  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =====================================
// GET SINGLE ORDER
// =====================================
router.get("/:id", adminAuth, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate("customer", "name email")
      .populate("items.product");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.json({
      success: true,
      order,
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =====================================
// CREATE ORDER
// =====================================
router.post("/",authMiddleware, async (req, res) => {
  try {
    const order = new Order(req.body);

    await order.save();

    const populatedOrder = await Order.findById(order._id)
      .populate("customer", "name email")
      .populate("items.product");

    // Dispatch automated order confirmation emails (Client & Admin)
    sendOrderPlacedNotifications(populatedOrder).catch((err) =>
      console.warn("Async order creation email warning:", err.message)
    );

    res.status(201).json({
      success: true,
      order: populatedOrder,
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =====================================
// UPDATE ORDER STATUS
// =====================================
router.put("/:id/status", adminAuth, async (req, res) => {
  try {
    const { orderStatus, cancellationReason } = req.body;

    const updateFields = { orderStatus };
    if (orderStatus === "Cancelled") {
      updateFields.cancellationReason =
        cancellationReason || "Order cancelled by store administrator";
      updateFields.cancelledAt = new Date();
      updateFields.cancelledBy = "Admin";
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true }
    )
      .populate("customer", "name email")
      .populate("items.product");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    // If order was cancelled, dispatch automated cancellation email to customer
    if (orderStatus === "Cancelled") {
      sendOrderCancelledNotification(order, updateFields.cancellationReason).catch(
        (err) => console.warn("Async cancellation email warning:", err.message)
      );
    }

    res.json({
      success: true,
      order,
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =====================================
// DELETE ORDER
// =====================================
router.delete("/:id", adminAuth, async (req, res) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.json({
      success: true,
      message: "Order deleted successfully",
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

module.exports = router;
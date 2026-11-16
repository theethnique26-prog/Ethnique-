const express = require("express");
const router = express.Router();

const Order = require("../models/Order");
const adminAuth = require("../middleware/Adminauth");
const authMiddleware = require("../middleware/authMiddleware");
const {
  sendOrderPlacedNotifications,
  sendOrderStatusUpdateNotification,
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

    // Ensure all orders have a sequential ETH- format invoice number
    const ordersWithInvoice = orders.map((o, idx) => {
      const obj = o.toObject ? o.toObject() : { ...o };
      if (!obj.invoiceNo) {
        const seq = orders.length - idx;
        obj.invoiceNo = `ETH-${String(seq > 0 ? seq : 1).padStart(3, "0")}`;
        Order.updateOne({ _id: o._id }, { $set: { invoiceNo: obj.invoiceNo } }).catch(() => {});
      }
      return obj;
    });

    const stats = {
      totalOrders: orders.length,

      pending: orders.filter(
        (o) => o.orderStatus === "Pending"
      ).length,

      shipped: orders.filter(
        (o) => ["Shipped", "In Transit", "Out for Delivery"].includes(o.orderStatus)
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
      orders: ordersWithInvoice,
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

    const orderObj = order.toObject ? order.toObject() : { ...order };
    if (!orderObj.invoiceNo) {
      const count = await Order.countDocuments({ createdAt: { $lte: order.createdAt } });
      orderObj.invoiceNo = `ETH-${String(count > 0 ? count : 1).padStart(3, "0")}`;
      Order.updateOne({ _id: order._id }, { $set: { invoiceNo: orderObj.invoiceNo } }).catch(() => {});
    }

    res.json({
      success: true,
      order: orderObj,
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
    const count = await Order.countDocuments();
    const invoiceNo = `ETH-${String(count + 1).padStart(3, "0")}`;
    const order = new Order({
      ...req.body,
      invoiceNo,
    });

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

    const existingOrder = await Order.findById(req.params.id);
    const previousStatus = existingOrder ? existingOrder.orderStatus : "Pending";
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

    // Dispatch automated status update emails to BOTH Admin and Client
    let emailResult = null;
    try {
      emailResult = await sendOrderStatusUpdateNotification(
        order,
        previousStatus,
        orderStatus,
        updateFields.cancellationReason
      );
    } catch (emailErr) {
      console.warn("Async status update email warning:", emailErr.message);
    }

    res.json({
      success: true,
      message: `Order status updated to ${orderStatus}. Notifications dispatched to Client & Admin.`,
      order,
      emailResult,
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
// RESEND ORDER STATUS EMAIL (ADMIN)
// =====================================
router.post("/:id/resend-email", adminAuth, async (req, res) => {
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

    const emailResult = await sendOrderStatusUpdateNotification(
      order,
      order.orderStatus,
      order.orderStatus,
      order.cancellationReason || "Status update email resent by administrator",
      true // forceSend
    );

    res.json({
      success: true,
      message: `Status notification email for "${order.orderStatus}" dispatched to Client & Admin!`,
      emailResult,
      order,
    });
  } catch (error) {
    console.error("Resend email error:", error);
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

// =====================================
// PUBLIC: GET ORDER ACTION INFO (For WhatsApp Customer Confirmation Page)
// =====================================
router.get("/action-info/:id", async (req, res) => {
  try {
    let order = null;
    const { id } = req.params;

    if (id && id.match(/^[0-9a-fA-F]{24}$/)) {
      order = await Order.findById(id).populate("items.product", "name sku images priceINR");
    }

    if (!order) {
      // Allow lookup by orderRef slice or waybill
      const allOrders = await Order.find().populate("items.product", "name sku images priceINR").limit(50);
      order = allOrders.find((o) => o._id.toString().endsWith(id.toUpperCase()) || o.waybill === id);
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    return res.status(200).json({
      success: true,
      order: {
        _id: order._id,
        orderRef: order._id.toString().slice(-6).toUpperCase(),
        items: order.items,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        shippingAddress: order.shippingAddress,
        customerConfirmation: order.customerConfirmation || "Pending",
        customerConfirmedAt: order.customerConfirmedAt,
        customerDeclineReason: order.customerDeclineReason,
        createdAt: order.createdAt,
      },
    });
  } catch (error) {
    console.error("GET ACTION INFO ERROR:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =====================================
// PUBLIC: CUSTOMER CONFIRM / DECLINE ORDER ACTION
// =====================================
router.post("/:id/customer-action", async (req, res) => {
  try {
    const { action, reason } = req.body;
    let order = null;
    const { id } = req.params;

    if (id && id.match(/^[0-9a-fA-F]{24}$/)) {
      order = await Order.findById(id);
    }

    if (!order) {
      const allOrders = await Order.find().limit(50);
      order = allOrders.find((o) => o._id.toString().endsWith(id.toUpperCase()) || o.waybill === id);
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (action === "confirm") {
      order.customerConfirmation = "Confirmed";
      order.customerConfirmedAt = new Date();
      if (order.orderStatus === "Pending") {
        order.orderStatus = "Confirmed";
      }
      await order.save();
      const populatedOrder = await Order.findById(order._id).populate("customer", "name email").populate("items.product");
      sendOrderStatusUpdateNotification(populatedOrder, "Pending", "Confirmed").catch((e) => console.warn(e.message));

      return res.status(200).json({
        success: true,
        message: "Order confirmed successfully! Our Chiplun atelier has begun inspection & packing for Delhivery pickup.",
        order,
      });
    } else if (action === "decline") {
      order.customerConfirmation = "Declined";
      order.customerDeclineReason = reason || "Customer requested cancellation via WhatsApp";
      order.orderStatus = "Cancelled";
      order.cancelledAt = new Date();
      order.cancelledBy = "Customer via WhatsApp";
      await order.save();

      return res.status(200).json({
        success: true,
        message: "Order cancelled as per your request.",
        order,
      });
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid action. Must be 'confirm' or 'decline'.",
      });
    }
  } catch (error) {
    console.error("CUSTOMER ORDER ACTION ERROR:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

module.exports = router;
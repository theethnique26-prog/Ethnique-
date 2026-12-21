const express = require("express");
const jwt = require("jsonwebtoken");
const router = express.Router();

const Order = require("../models/Order");
const adminAuth = require("../middleware/Adminauth");
const authMiddleware = require("../middleware/authMiddleware");
const { publicWriteLimiter } = require("../middleware/rateLimiter");
const {
  sendOrderPlacedNotifications,
  sendOrderStatusUpdateNotification,
} = require("../utils/emailService");
const {
  isValidObjectId,
  signOrderActionToken,
  verifyOrderActionToken,
  safeErrorMessage,
  cleanString,
} = require("../utils/security");
const { generateOrderIdentifiers } = require("../utils/orderId");

const ALLOWED_ORDER_STATUSES = new Set([
  "Pending",
  "Confirmed",
  "Packed",
  "Shipped",
  "In Transit",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
]);

const attachActionToken = (orderDoc) => {
  const obj = orderDoc.toObject ? orderDoc.toObject() : { ...orderDoc };
  obj.actionToken = signOrderActionToken(obj._id);
  return obj;
};

// =====================================
// GET ALL ORDERS (ADMIN)
// =====================================
router.get("/", adminAuth, async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("customer", "name email")
      .populate("items.product", "name images")
      .sort({ createdAt: -1 });

    const ordersWithInvoice = await Promise.all(
      orders.map(async (o, idx) => {
        const obj = attachActionToken(o);
        if (!obj.orderId || !obj.invoiceNo) {
          const seq = orders.length - idx;
          const generated = await generateOrderIdentifiers(Order, obj.items, seq > 0 ? seq : 1);
          const updates = {};
          if (!obj.orderId) {
            obj.orderId = generated.orderId;
            updates.orderId = generated.orderId;
          }
          if (!obj.invoiceNo) {
            obj.invoiceNo = generated.invoiceNo;
            updates.invoiceNo = generated.invoiceNo;
          }
          Order.updateOne({ _id: o._id }, { $set: updates }).catch(() => {});
        }
        return obj;
      })
    );

    const stats = {
      totalOrders: orders.length,
      pending: orders.filter((o) => o.orderStatus === "Pending").length,
      shipped: orders.filter((o) =>
        ["Shipped", "In Transit", "Out for Delivery"].includes(o.orderStatus)
      ).length,
      delivered: orders.filter((o) => o.orderStatus === "Delivered").length,
      revenue: orders.reduce((sum, order) => sum + (order.totalAmount || 0), 0),
    };

    res.json({
      success: true,
      stats,
      orders: ordersWithInvoice,
    });
  } catch (error) {
    console.error("GET ORDERS ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to load orders"),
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
    console.error("GET MY ORDERS ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to load orders"),
    });
  }
});

// =====================================
// GET ORDER ACTION INFO (Requires valid ObjectId + signed HMAC token)
// =====================================
router.get("/action-info/:id", publicWriteLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const token = String(req.query.t || req.header("X-Order-Token") || "").trim();

    if (!isValidObjectId(id) || !verifyOrderActionToken(id, token)) {
      return res.status(403).json({
        success: false,
        message: "Invalid or unauthorized order link.",
      });
    }

    const order = await Order.findById(id).populate("items.product", "name sku images priceINR");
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
        orderId: order.orderId,
        orderRef: order.orderId || `ETH-SAR-${order._id.toString().slice(-4).toUpperCase()}`,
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
      message: safeErrorMessage(error, "Failed to load order details"),
    });
  }
});

// =====================================
// GET SINGLE ORDER (ADMIN)
// =====================================
router.get("/:id", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

    const order = await Order.findById(req.params.id)
      .populate("customer", "name email")
      .populate("items.product");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const orderObj = attachActionToken(order);
    if (!orderObj.orderId || !orderObj.invoiceNo) {
      const generated = await generateOrderIdentifiers(Order, orderObj.items);
      const updates = {};
      if (!orderObj.orderId) {
        orderObj.orderId = generated.orderId;
        updates.orderId = generated.orderId;
      }
      if (!orderObj.invoiceNo) {
        orderObj.invoiceNo = generated.invoiceNo;
        updates.invoiceNo = generated.invoiceNo;
      }
      Order.updateOne({ _id: order._id }, { $set: updates }).catch(() => {});
    }

    res.json({
      success: true,
      order: orderObj,
    });
  } catch (error) {
    console.error("GET ORDER ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to fetch order"),
    });
  }
});

// =====================================
// CREATE ORDER (Admin only - customer checkout uses /api/payment/*)
// =====================================
router.post("/", adminAuth, async (req, res) => {
  try {
    const body = req.body || {};
    if (!isValidObjectId(String(body.customer || ""))) {
      return res.status(400).json({ success: false, message: "Valid customer ID is required" });
    }

    const safeStatus = ALLOWED_ORDER_STATUSES.has(body.orderStatus) ? body.orderStatus : "Pending";
    const allowedPayments = new Set(["COD", "Razorpay", "Stripe", "UPI"]);
    const allowedPayStatuses = new Set(["Pending", "Paid", "Failed", "Refunded"]);

    const order = new Order({
      customer: body.customer,
      items: Array.isArray(body.items) ? body.items : [],
      shippingAddress: body.shippingAddress || {},
      subtotal: Math.max(0, Number(body.subtotal) || 0),
      shippingCharge: Math.max(0, Number(body.shippingCharge) || 0),
      discount: Math.max(0, Number(body.discount) || 0),
      couponCode: cleanString(body.couponCode || "", 40),
      totalAmount: Math.max(0, Number(body.totalAmount) || 0),
      paymentMethod: allowedPayments.has(body.paymentMethod) ? body.paymentMethod : "COD",
      paymentStatus: allowedPayStatuses.has(body.paymentStatus) ? body.paymentStatus : "Pending",
      orderStatus: safeStatus,
      notes: cleanString(body.notes || "", 500),
    });

    await order.save();

    const populatedOrder = await Order.findById(order._id)
      .populate("customer", "name email")
      .populate("items.product");

    sendOrderPlacedNotifications(populatedOrder).catch((err) =>
      console.warn("Async order creation email warning:", err.message)
    );

    res.status(201).json({
      success: true,
      order: attachActionToken(populatedOrder),
    });
  } catch (error) {
    console.error("CREATE ORDER ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to create order"),
    });
  }
});

// =====================================
// UPDATE ORDER STATUS (ADMIN)
// =====================================
router.put("/:id/status", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

    const { orderStatus, cancellationReason } = req.body || {};
    if (!ALLOWED_ORDER_STATUSES.has(orderStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status value.",
      });
    }

    const existingOrder = await Order.findById(req.params.id);
    if (!existingOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const previousStatus = existingOrder.orderStatus || "Pending";
    const updateFields = { orderStatus };
    if (orderStatus === "Cancelled") {
      updateFields.cancellationReason =
        cleanString(cancellationReason, 500) || "Order cancelled by store administrator";
      updateFields.cancelledAt = new Date();
      updateFields.cancelledBy = "Admin";
    }

    const order = await Order.findByIdAndUpdate(req.params.id, updateFields, { new: true })
      .populate("customer", "name email")
      .populate("items.product");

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
      order: attachActionToken(order),
      emailResult,
    });
  } catch (error) {
    console.error("UPDATE ORDER STATUS ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to update order status"),
    });
  }
});

// =====================================
// SAVE COURIER & TRACKING DETAILS (ADMIN)
// Used for sharing parcel packed / dispatched info on WhatsApp
// =====================================
router.patch("/:id/courier", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

    const { shippingProvider, waybill, trackingUrl, courierStatus, orderStatus } = req.body || {};
    const existingOrder = await Order.findById(req.params.id);
    if (!existingOrder) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const updateFields = {};
    if (shippingProvider !== undefined) {
      updateFields.shippingProvider = cleanString(String(shippingProvider), 100);
    }
    if (waybill !== undefined) {
      updateFields.waybill = cleanString(String(waybill), 80);
    }
    if (trackingUrl !== undefined) {
      const cleanUrl = String(trackingUrl || "").trim();
      if (cleanUrl) {
        try {
          const parsed = new URL(cleanUrl);
          if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
            return res.status(400).json({ success: false, message: "Tracking link must start with http:// or https://" });
          }
          updateFields.trackingUrl = cleanUrl.slice(0, 500);
        } catch {
          return res.status(400).json({ success: false, message: "Please enter a valid tracking URL" });
        }
      } else {
        updateFields.trackingUrl = "";
      }
    }
    if (courierStatus !== undefined) {
      updateFields.courierStatus = cleanString(String(courierStatus), 80);
    }
    if (orderStatus !== undefined) {
      if (!ALLOWED_ORDER_STATUSES.has(orderStatus)) {
        return res.status(400).json({ success: false, message: "Invalid order status value." });
      }
      updateFields.orderStatus = orderStatus;
    }

    const updated = await Order.findByIdAndUpdate(req.params.id, updateFields, {
      new: true,
      runValidators: true,
    })
      .populate("customer", "name email")
      .populate("items.product");

    return res.json({
      success: true,
      message: "Courier & tracking details saved successfully.",
      order: attachActionToken(updated),
    });
  } catch (error) {
    console.error("UPDATE COURIER ERROR:", error);
    return res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to save courier details"),
    });
  }
});

// =====================================
// RESEND ORDER STATUS EMAIL (ADMIN)
// =====================================
router.post("/:id/resend-email", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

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
      true
    );

    res.json({
      success: true,
      message: `Status notification email for "${order.orderStatus}" dispatched to Client & Admin!`,
      emailResult,
      order: attachActionToken(order),
    });
  } catch (error) {
    console.error("Resend email error:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to resend email"),
    });
  }
});

// =====================================
// DELETE ORDER (ADMIN)
// =====================================
router.delete("/:id", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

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
    console.error("DELETE ORDER ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to delete order"),
    });
  }
});

const getOptionalUserId = (req) => {
  try {
    const authHeader = req.header("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ") || !process.env.JWT_SECRET) {
      return null;
    }
    const decoded = jwt.verify(authHeader.slice(7).trim(), process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    return decoded?.id ? String(decoded.id) : null;
  } catch {
    return null;
  }
};

// =====================================
// ADMIN: MANUALLY UPDATE CLIENT APPROVAL
// (e.g. customer confirmed via phone call or WhatsApp text reply)
// =====================================
router.patch("/:id/approval", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid order ID" });
    }

    const { customerConfirmation, reason } = req.body || {};
    const allowed = new Set(["Pending", "Confirmed", "Declined"]);
    if (!allowed.has(customerConfirmation)) {
      return res.status(400).json({
        success: false,
        message: "Approval status must be 'Pending', 'Confirmed', or 'Declined'.",
      });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const previousStatus = order.orderStatus || "Pending";
    order.customerConfirmation = customerConfirmation;

    if (customerConfirmation === "Confirmed") {
      order.customerConfirmedAt = new Date();
      order.customerDeclineReason = "";
      if (order.orderStatus === "Pending") {
        order.orderStatus = "Confirmed";
      }
    } else if (customerConfirmation === "Declined") {
      order.customerDeclineReason =
        cleanString(reason, 300) || "Declined by customer (recorded by admin)";
      if (!["Shipped", "In Transit", "Out for Delivery", "Delivered"].includes(order.orderStatus)) {
        order.orderStatus = "Cancelled";
        order.cancelledAt = new Date();
        order.cancelledBy = "Admin (Customer Request)";
      }
    } else {
      order.customerConfirmedAt = undefined;
      order.customerDeclineReason = "";
    }

    await order.save();

    const populated = await Order.findById(order._id)
      .populate("customer", "name email")
      .populate("items.product");

    if (order.orderStatus !== previousStatus) {
      sendOrderStatusUpdateNotification(
        populated,
        previousStatus,
        order.orderStatus,
        order.customerDeclineReason
      ).catch((e) => console.warn(e.message));
    }

    return res.json({
      success: true,
      message: `Client approval updated to "${customerConfirmation}".`,
      order: attachActionToken(populated),
    });
  } catch (error) {
    console.error("UPDATE APPROVAL ERROR:", error);
    return res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to update client approval"),
    });
  }
});

// =====================================
// CUSTOMER CONFIRM / DECLINE ORDER ACTION
// Authorized via valid HMAC WhatsApp token OR authenticated order owner JWT
// =====================================
router.post("/:id/customer-action", publicWriteLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reason, token } = req.body || {};
    const actionToken = String(token || req.query.t || req.header("X-Order-Token") || "").trim();

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const hasValidToken = verifyOrderActionToken(id, actionToken);
    const userId = getOptionalUserId(req);
    const isOwner = Boolean(userId && order.customer && String(order.customer) === userId);

    if (!hasValidToken && !isOwner) {
      return res.status(403).json({
        success: false,
        message: "Invalid or unauthorized order action link.",
      });
    }

    if (["Shipped", "In Transit", "Out for Delivery", "Delivered"].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: "This order has already been dispatched and cannot be modified online.",
      });
    }

    if (order.orderStatus === "Cancelled") {
      return res.status(400).json({
        success: false,
        message: "This order has already been cancelled.",
      });
    }

    if (action === "confirm") {
      order.customerConfirmation = "Confirmed";
      order.customerConfirmedAt = new Date();
      if (order.orderStatus === "Pending") {
        order.orderStatus = "Confirmed";
      }
      await order.save();
      const populatedOrder = await Order.findById(order._id)
        .populate("customer", "name email")
        .populate("items.product");
      sendOrderStatusUpdateNotification(populatedOrder, "Pending", "Confirmed").catch((e) =>
        console.warn(e.message)
      );

      return res.status(200).json({
        success: true,
        message:
          "Order confirmed successfully! Our Chiplun atelier has begun inspection & packing for Delhivery pickup.",
        order: {
          _id: order._id,
          orderStatus: order.orderStatus,
          customerConfirmation: order.customerConfirmation,
        },
      });
    } else if (action === "decline") {
      order.customerConfirmation = "Declined";
      order.customerDeclineReason =
        cleanString(reason, 300) || "Customer requested cancellation via WhatsApp";
      order.orderStatus = "Cancelled";
      order.cancelledAt = new Date();
      order.cancelledBy = "Customer via WhatsApp";
      await order.save();

      return res.status(200).json({
        success: true,
        message: "Order cancelled as per your request.",
        order: {
          _id: order._id,
          orderStatus: order.orderStatus,
          customerConfirmation: order.customerConfirmation,
        },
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
      message: safeErrorMessage(error, "Failed to update order"),
    });
  }
});

module.exports = router;

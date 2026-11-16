const express = require("express");
const router = express.Router();
const Razorpay = require("razorpay");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const Order = require("../models/Order");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const { sendOrderPlacedNotifications } = require("../utils/emailService");
const delhiveryService = require("../services/delhiveryService");

// Optional auth middleware so API endpoints work with or without JWT tokens
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.header("Authorization");
    if (authHeader) {
      const token = authHeader.startsWith("Bearer ")
        ? authHeader.split(" ")[1]
        : authHeader;
      if (token && process.env.JWT_SECRET) {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id).select("-password");
        if (user) req.user = user;
      }
    }
  } catch (err) {
    // Continue without attached user if token invalid
  }
  next();
};

// Helper to get razorpay instance safely
const getRazorpayInstance = () => {
  const key_id = (process.env.RAZORPAY_KEY_ID || "").trim();
  const key_secret = (process.env.RAZORPAY_KEY_SECRET || "").trim();

  if (!key_id || !key_secret) {
    return null;
  }

  return new Razorpay({
    key_id,
    key_secret,
  });
};

// =====================================
// 1. CREATE RAZORPAY ORDER
// =====================================
router.post("/create-order", optionalAuth, async (req, res) => {
  try {
    const { amount, currency = "INR", receipt } = req.body;

    if (amount === undefined || amount === null) {
      return res.status(400).json({
        success: false,
        message: "Amount is required",
      });
    }

    // Convert to paise: if amount is passed in paise already (e.g. from tests) or rupees from checkout
    let amountInPaise;
    if (req.body.in_paise || req.body.amountInPaise) {
      amountInPaise = Math.round(Number(amount));
    } else {
      // By default in rupees (e.g. ₹1500 => 150000 paise). If already >= 100 with in_paise, leave as is
      amountInPaise = Math.round(Number(amount) * 100);
    }

    // Minimum order amount is 100 paise (₹1.00)
    if (isNaN(amountInPaise) || amountInPaise < 100) {
      return res.status(400).json({
        success: false,
        message: "Amount must be at least 100 paise (₹1.00)",
      });
    }

    const key_id = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;

    if (!key_id || !key_secret) {
      return res.status(500).json({
        success: false,
        message:
          "Razorpay API keys are not configured in server .env (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET)",
      });
    }

    const razorpay = getRazorpayInstance();

    const options = {
      amount: amountInPaise,
      currency: currency.toUpperCase(),
      receipt: receipt || `receipt_${Date.now()}`,
    };

    const razorpayOrder = await razorpay.orders.create(options);

    return res.status(200).json({
      success: true,
      order_id: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      order: razorpayOrder,
      keyId: key_id,
    });
  } catch (error) {
    console.error("RAZORPAY CREATE ORDER ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create Razorpay order",
    });
  }
});

// =====================================
// 2. VERIFY PAYMENT & CREATE ORDER
// =====================================
router.post("/verify-payment", optionalAuth, async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      items,
      shippingAddress,
      subtotal,
      shippingCharge = 0,
      discount = 0,
      couponCode = "",
      pointsRedeemed = 0,
      totalAmount,
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Missing required payment verification parameters (razorpay_order_id, razorpay_payment_id, razorpay_signature)",
      });
    }

    const key_secret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
    if (!key_secret) {
      return res.status(500).json({
        success: false,
        message: "RAZORPAY_KEY_SECRET is not configured on server",
      });
    }

    // Verify signature with HMAC SHA256: order_id + "|" + payment_id
    const body = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac("sha256", key_secret)
      .update(body)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Payment verification failed: invalid signature",
      });
    }

    // If order items or shippingAddress are provided (from standard store checkout)
    let order = null;
    let pointsEarned = 0;
    let user = req.user ? await User.findById(req.user._id) : null;

    if (items && Array.isArray(items) && items.length > 0) {
      // Validate Maharashtra delivery restriction
      if (shippingAddress && !delhiveryService.isMaharashtraAddress(shippingAddress)) {
        return res.status(400).json({
          success: false,
          message: "Shipping is currently restricted to Maharashtra only. Delivery outside Maharashtra is unavailable.",
        });
      }

      const isVip = user && user.loyaltyPoints >= 1500;
      const earnRate = isVip ? 0.2 : user && user.loyaltyPoints >= 500 ? 0.15 : 0.1;
      const paidBasis = Math.max(0, (subtotal || totalAmount || 0) - (discount || 0));
      pointsEarned = Math.max(0, Math.floor(paidBasis * earnRate));

      order = new Order({
        customer: user ? user._id : undefined,
        items,
        shippingAddress: shippingAddress || {},
        subtotal: subtotal || totalAmount || 0,
        shippingCharge,
        discount,
        couponCode: couponCode || "",
        pointsEarned,
        pointsRedeemed: Number(pointsRedeemed) || 0,
        totalAmount: totalAmount || (subtotal - discount + shippingCharge),
        paymentMethod: "Razorpay",
        paymentStatus: "Paid",
        orderStatus: "Confirmed",
        notes: `Razorpay Payment ID: ${razorpay_payment_id}`,
      });

      await order.save();

      const populatedOrder = await Order.findById(order._id)
        .populate("customer", "name email")
        .populate("items.product", "name images priceINR");

      // Dispatch automated order confirmation emails (Client & Admin)
      sendOrderPlacedNotifications(populatedOrder || order).catch((err) =>
        console.warn("Async order email notification warning:", err.message)
      );

      if (user) {
        if (Number(pointsRedeemed) > 0) {
          user.loyaltyPoints = Math.max(0, (user.loyaltyPoints || 0) - Number(pointsRedeemed));
        }
        user.loyaltyPoints = (user.loyaltyPoints || 0) + pointsEarned;
        if (!user.orders.includes(order._id)) {
          user.orders.push(order._id);
        }
        await user.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      razorpay_order_id,
      razorpay_payment_id,
      order,
      pointsEarned,
      newPointsBalance: user ? user.loyaltyPoints : 0,
    });
  } catch (error) {
    console.error("VERIFY PAYMENT ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to verify payment",
    });
  }
});

// =====================================
// 3. CASH ON DELIVERY (COD) ORDER
// =====================================
router.post("/cod-order", authMiddleware, async (req, res) => {
  try {
    const {
      items,
      shippingAddress,
      subtotal,
      shippingCharge = 0,
      discount = 0,
      couponCode = "",
      pointsRedeemed = 0,
      totalAmount,
    } = req.body;

    // Validate Maharashtra delivery restriction for COD
    if (shippingAddress && !delhiveryService.isMaharashtraAddress(shippingAddress)) {
      return res.status(400).json({
        success: false,
        message: "Shipping is currently restricted to Maharashtra only. Delivery outside Maharashtra is unavailable.",
      });
    }

    // Calculate Clan Points earned
    const user = await User.findById(req.user._id);
    const earnRate = user && user.loyaltyPoints >= 500 ? 0.15 : 0.1;
    const paidBasis = Math.max(0, (subtotal || totalAmount) - (discount || 0));
    const pointsEarned = Math.max(0, Math.floor(paidBasis * earnRate));

    const order = new Order({
      customer: req.user._id,
      items,
      shippingAddress,
      subtotal: subtotal || totalAmount,
      shippingCharge,
      discount,
      couponCode: couponCode || "",
      pointsEarned,
      pointsRedeemed: Number(pointsRedeemed) || 0,
      totalAmount,
      paymentMethod: "COD",
      paymentStatus: "Pending",
      orderStatus: "Pending",
      notes: "Cash on Delivery",
    });

    await order.save();

    // Update user clan points & orders list
    if (user) {
      if (Number(pointsRedeemed) > 0) {
        user.loyaltyPoints = Math.max(0, (user.loyaltyPoints || 0) - Number(pointsRedeemed));
      }
      user.loyaltyPoints = (user.loyaltyPoints || 0) + pointsEarned;
      if (!user.orders.includes(order._id)) {
        user.orders.push(order._id);
      }
      await user.save();
    }

    const populatedOrder = await Order.findById(order._id)
      .populate("customer", "name email")
      .populate("items.product", "name images priceINR");

    // Dispatch automated order confirmation emails (Client & Admin)
    sendOrderPlacedNotifications(populatedOrder || order).catch((err) =>
      console.warn("Async COD order email notification warning:", err.message)
    );

    res.status(201).json({
      success: true,
      message: "Order placed successfully with Cash on Delivery",
      order: populatedOrder,
      pointsEarned,
      newPointsBalance: user ? user.loyaltyPoints : 0,
    });
  } catch (error) {
    console.error("COD ORDER ERROR:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to place COD order",
    });
  }
});

module.exports = router;

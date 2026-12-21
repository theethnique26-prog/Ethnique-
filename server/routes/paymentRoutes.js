const express = require("express");
const router = express.Router();
const Razorpay = require("razorpay");
const crypto = require("crypto");
const Order = require("../models/Order");
const Product = require("../models/Product");
const Coupon = require("../models/Coupon");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const { sendOrderPlacedNotifications } = require("../utils/emailService");
const delhiveryService = require("../services/delhiveryService");
const {
  isValidObjectId,
  timingSafeEqualStr,
  safeErrorMessage,
  cleanString,
} = require("../utils/security");

const getRazorpayInstance = () => {
  const key_id = (process.env.RAZORPAY_KEY_ID || "").trim();
  const key_secret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (!key_id || !key_secret) return null;
  return new Razorpay({ key_id, key_secret });
};

const sanitizeShippingAddress = (addr = {}) => ({
  fullName: cleanString(addr.fullName, 120),
  phone: cleanString(addr.phone, 20),
  addressLine1: cleanString(addr.addressLine1, 250),
  addressLine2: cleanString(addr.addressLine2, 250),
  city: cleanString(addr.city, 100),
  state: cleanString(addr.state, 100),
  pincode: cleanString(addr.pincode, 12),
  country: cleanString(addr.country || "India", 80),
});

/**
 * Authoritatively computes order items, subtotal, coupon discount, loyalty redemption,
 * shipping charge, final total, and earned points directly from MongoDB.
 * Client-supplied prices, discounts, totals, and earned points are never trusted.
 */
const calculateOrderPricing = async ({
  rawItems,
  user,
  couponCode = "",
  pointsRedeemed = 0,
}) => {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    const err = new Error("Order must include at least one item.");
    err.statusCode = 400;
    throw err;
  }

  if (rawItems.length > 50) {
    const err = new Error("Too many line items in a single order.");
    err.statusCode = 400;
    throw err;
  }

  // Merge duplicate product entries and validate quantities
  const qtyByProductId = new Map();
  for (const item of rawItems) {
    const productId = item?.product || item?._id;
    if (!isValidObjectId(String(productId || ""))) {
      const err = new Error("Invalid product ID in cart.");
      err.statusCode = 400;
      throw err;
    }
    const qty = Math.floor(Number(item?.quantity));
    if (!Number.isFinite(qty) || qty < 1 || qty > 20) {
      const err = new Error("Item quantity must be between 1 and 20.");
      err.statusCode = 400;
      throw err;
    }
    const key = String(productId);
    qtyByProductId.set(key, (qtyByProductId.get(key) || 0) + qty);
  }

  const productIds = Array.from(qtyByProductId.keys());
  const dbProducts = await Product.find({ _id: { $in: productIds } }).lean();
  const productMap = new Map(dbProducts.map((p) => [p._id.toString(), p]));

  const verifiedItems = [];
  let subtotal = 0;

  for (const [productId, qty] of qtyByProductId.entries()) {
    const product = productMap.get(productId);
    if (!product) {
      const err = new Error("One or more products in your cart are no longer available.");
      err.statusCode = 404;
      throw err;
    }
    if (product.inStock === false) {
      const err = new Error(`"${product.name}" is currently out of stock.`);
      err.statusCode = 400;
      throw err;
    }

    const unitPrice = Number(product.priceINR);
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      const err = new Error(`Invalid price configured for "${product.name}".`);
      err.statusCode = 400;
      throw err;
    }

    subtotal += unitPrice * qty;
    verifiedItems.push({
      product: product._id,
      name: product.name,
      sku: product.sku || "",
      category: product.category || "",
      image: product.images?.[0] || product.image || "",
      price: unitPrice,
      quantity: qty,
    });
  }

  subtotal = Math.round(subtotal);
  const userPoints = Math.max(0, Number(user?.loyaltyPoints) || 0);

  // Validate coupon strictly against DB
  let couponDiscount = 0;
  let couponFreeShipping = false;
  let appliedCouponCode = "";

  if (typeof couponCode === "string" && couponCode.trim()) {
    const cleanCode = couponCode.trim().toUpperCase().slice(0, 40);
    const coupon = await Coupon.findOne({ code: cleanCode, isActive: true }).lean();
    if (!coupon) {
      const err = new Error(`Coupon code '${cleanCode}' is invalid or inactive.`);
      err.statusCode = 400;
      throw err;
    }
    if (coupon.expiryDate && new Date(coupon.expiryDate) < new Date()) {
      const err = new Error(`Coupon '${cleanCode}' has expired.`);
      err.statusCode = 400;
      throw err;
    }
    if (subtotal < coupon.minOrderAmount) {
      const err = new Error(
        `Minimum order of ₹${coupon.minOrderAmount.toLocaleString("en-IN")} required for '${cleanCode}'.`
      );
      err.statusCode = 400;
      throw err;
    }
    if (coupon.requiredTier === "elite" && userPoints < 500) {
      const err = new Error(`Coupon '${cleanCode}' requires Club Elite (500+ pts).`);
      err.statusCode = 403;
      throw err;
    }
    if (coupon.requiredTier === "ultimate" && userPoints < 1500) {
      const err = new Error(`Coupon '${cleanCode}' requires Ultimate Glam Club (1,500+ pts).`);
      err.statusCode = 403;
      throw err;
    }

    appliedCouponCode = coupon.code;
    if (coupon.discountType === "percentage") {
      couponDiscount = (subtotal * coupon.discountValue) / 100;
      if (coupon.maxDiscount && couponDiscount > coupon.maxDiscount) {
        couponDiscount = coupon.maxDiscount;
      }
    } else if (coupon.discountType === "flat") {
      couponDiscount = Math.min(coupon.discountValue, subtotal);
    } else if (coupon.discountType === "shipping") {
      couponFreeShipping = true;
    }
    couponDiscount = Math.round(couponDiscount);
  }

  // Validate loyalty points redemption strictly against user balance & 50% cap
  let actualPointsRedeemed = 0;
  let pointsDiscount = 0;
  const requestedPoints = Math.floor(Number(pointsRedeemed) || 0);
  if (requestedPoints > 0) {
    if (requestedPoints > userPoints) {
      const err = new Error(`Insufficient Club Points. Available: ${userPoints}.`);
      err.statusCode = 400;
      throw err;
    }
    const maxAllowedPoints = Math.min(userPoints, Math.floor((subtotal * 0.5) / 5));
    actualPointsRedeemed = Math.min(requestedPoints, maxAllowedPoints);
    pointsDiscount = Math.round(actualPointsRedeemed * 5);
  }

  const isFreeShipping = subtotal >= 999 || couponFreeShipping || userPoints >= 500;
  const shippingCharge = isFreeShipping ? 0 : 99;
  const totalDiscount = Math.min(subtotal, couponDiscount + pointsDiscount);
  const finalTotal = Math.max(0, Math.round(subtotal - totalDiscount + shippingCharge));

  const isVip = userPoints >= 1500;
  const earnRate = isVip ? 0.2 : userPoints >= 500 ? 0.15 : 0.1;
  const paidBasis = Math.max(0, subtotal - totalDiscount);
  const pointsEarned = Math.max(0, Math.floor(paidBasis * earnRate));

  return {
    verifiedItems,
    subtotal,
    shippingCharge,
    discount: totalDiscount,
    couponCode: appliedCouponCode,
    pointsRedeemed: actualPointsRedeemed,
    pointsEarned,
    finalTotal,
  };
};

// =====================================
// 1. CREATE RAZORPAY ORDER (Server-computed amount)
// =====================================
router.post("/create-order", authMiddleware, async (req, res) => {
  try {
    const { items, couponCode = "", pointsRedeemed = 0, currency = "INR", receipt } = req.body || {};

    const key_id = (process.env.RAZORPAY_KEY_ID || "").trim();
    const key_secret = (process.env.RAZORPAY_KEY_SECRET || "").trim();

    if (!key_id || !key_secret) {
      return res.status(500).json({
        success: false,
        message: "Payment gateway is not configured on the server.",
      });
    }

    const user = await User.findById(req.user._id).select("loyaltyPoints");
    const pricing = await calculateOrderPricing({
      rawItems: items,
      user,
      couponCode,
      pointsRedeemed,
    });

    const amountInPaise = Math.round(pricing.finalTotal * 100);
    if (amountInPaise < 100) {
      return res.status(400).json({
        success: false,
        message: "Order total must be at least ₹1.00 for online payment.",
      });
    }

    const razorpay = getRazorpayInstance();
    const options = {
      amount: amountInPaise,
      currency: typeof currency === "string" ? currency.toUpperCase().slice(0, 3) : "INR",
      receipt:
        typeof receipt === "string" && receipt.trim()
          ? receipt.trim().slice(0, 40)
          : `rcpt_${Date.now()}`,
      notes: {
        userId: req.user._id.toString(),
        couponCode: pricing.couponCode || "",
        pointsRedeemed: String(pricing.pointsRedeemed),
      },
    };

    const razorpayOrder = await razorpay.orders.create(options);

    return res.status(200).json({
      success: true,
      order_id: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      order: razorpayOrder,
      keyId: key_id,
      serverTotal: pricing.finalTotal,
    });
  } catch (error) {
    console.error("RAZORPAY CREATE ORDER ERROR:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : safeErrorMessage(error, "Failed to create Razorpay order"),
    });
  }
});

// =====================================
// 2. VERIFY PAYMENT & CREATE ORDER
// =====================================
router.post("/verify-payment", authMiddleware, async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      items,
      shippingAddress,
      couponCode = "",
      pointsRedeemed = 0,
    } = req.body || {};

    if (
      typeof razorpay_order_id !== "string" ||
      !razorpay_order_id.trim() ||
      typeof razorpay_payment_id !== "string" ||
      !razorpay_payment_id.trim() ||
      typeof razorpay_signature !== "string" ||
      !razorpay_signature.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Missing required payment verification parameters.",
      });
    }

    const cleanOrderId = razorpay_order_id.trim();
    const cleanPaymentId = razorpay_payment_id.trim();
    const cleanSignature = razorpay_signature.trim();

    const key_secret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
    if (!key_secret) {
      return res.status(500).json({
        success: false,
        message: "Payment gateway is not configured on server.",
      });
    }

    // 1. Constant-time HMAC-SHA256 signature verification
    const expectedSignature = crypto
      .createHmac("sha256", key_secret)
      .update(`${cleanOrderId}|${cleanPaymentId}`)
      .digest("hex");

    if (!timingSafeEqualStr(expectedSignature, cleanSignature)) {
      return res.status(400).json({
        success: false,
        message: "Payment verification failed: invalid signature.",
      });
    }

    // 2. Replay protection: reject if this Razorpay order/payment was already redeemed
    const existingOrder = await Order.findOne({
      $or: [
        { razorpayOrderId: cleanOrderId },
        { razorpayPaymentId: cleanPaymentId },
      ],
    });
    if (existingOrder) {
      return res.status(409).json({
        success: false,
        message: "This payment has already been processed for an order.",
      });
    }

    // 3. Recompute authoritative order totals from DB
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
      });
    }

    const safeAddress = sanitizeShippingAddress(shippingAddress);
    if (!delhiveryService.isMaharashtraAddress(safeAddress)) {
      return res.status(400).json({
        success: false,
        message:
          "Shipping is currently restricted to Maharashtra only. Delivery outside Maharashtra is unavailable.",
      });
    }

    const pricing = await calculateOrderPricing({
      rawItems: items,
      user,
      couponCode,
      pointsRedeemed,
    });

    // 4. Cross-check amount & order linkage directly with Razorpay API
    const razorpay = getRazorpayInstance();
    if (!razorpay) {
      return res.status(500).json({
        success: false,
        message: "Payment gateway is unavailable.",
      });
    }

    const expectedAmountPaise = Math.round(pricing.finalTotal * 100);
    const [rzpOrder, rzpPayment] = await Promise.all([
      razorpay.orders.fetch(cleanOrderId),
      razorpay.payments.fetch(cleanPaymentId),
    ]);

    if (!rzpOrder || Number(rzpOrder.amount) !== expectedAmountPaise) {
      return res.status(400).json({
        success: false,
        message: "Payment amount mismatch. Order could not be verified.",
      });
    }

    if (
      !rzpPayment ||
      rzpPayment.order_id !== cleanOrderId ||
      Number(rzpPayment.amount) !== expectedAmountPaise ||
      !["captured", "authorized"].includes(rzpPayment.status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment is not completed or does not match this order.",
      });
    }

    // 5. Atomically deduct redeemed points (prevents double-spend race conditions)
    if (pricing.pointsRedeemed > 0) {
      const deducted = await User.findOneAndUpdate(
        {
          _id: user._id,
          loyaltyPoints: { $gte: pricing.pointsRedeemed },
        },
        {
          $inc: { loyaltyPoints: -pricing.pointsRedeemed },
        },
        { new: true }
      );
      if (!deducted) {
        return res.status(400).json({
          success: false,
          message: "Insufficient loyalty points balance to complete this order.",
        });
      }
    }

    // 6. Save order with unique Razorpay IDs
    const order = new Order({
      customer: user._id,
      items: pricing.verifiedItems,
      shippingAddress: safeAddress,
      subtotal: pricing.subtotal,
      shippingCharge: pricing.shippingCharge,
      discount: pricing.discount,
      couponCode: pricing.couponCode,
      pointsEarned: pricing.pointsEarned,
      pointsRedeemed: pricing.pointsRedeemed,
      totalAmount: pricing.finalTotal,
      paymentMethod: "Razorpay",
      paymentStatus: "Paid",
      orderStatus: "Confirmed",
      razorpayOrderId: cleanOrderId,
      razorpayPaymentId: cleanPaymentId,
      notes: `Razorpay Payment ID: ${cleanPaymentId}`,
    });

    await order.save();

    // Credit earned loyalty points and link order
    const updatedUser = await User.findByIdAndUpdate(
      user._id,
      {
        $inc: { loyaltyPoints: pricing.pointsEarned },
        $addToSet: { orders: order._id },
      },
      { new: true }
    ).select("loyaltyPoints");

    const populatedOrder = await Order.findById(order._id)
      .populate("customer", "name email")
      .populate("items.product", "name images priceINR");

    sendOrderPlacedNotifications(populatedOrder || order).catch((err) =>
      console.warn("Async order email notification warning:", err.message)
    );

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      razorpay_order_id: cleanOrderId,
      razorpay_payment_id: cleanPaymentId,
      order: populatedOrder || order,
      pointsEarned: pricing.pointsEarned,
      newPointsBalance: updatedUser ? updatedUser.loyaltyPoints : 0,
    });
  } catch (error) {
    console.error("VERIFY PAYMENT ERROR:", error);
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This payment has already been processed for an order.",
      });
    }
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : safeErrorMessage(error, "Failed to verify payment"),
    });
  }
});

// =====================================
// 3. CASH ON DELIVERY (COD) ORDER (Server-computed totals)
// =====================================
router.post("/cod-order", authMiddleware, async (req, res) => {
  try {
    const {
      items,
      shippingAddress,
      couponCode = "",
      pointsRedeemed = 0,
    } = req.body || {};

    const safeAddress = sanitizeShippingAddress(shippingAddress);
    if (!delhiveryService.isMaharashtraAddress(safeAddress)) {
      return res.status(400).json({
        success: false,
        message:
          "Shipping is currently restricted to Maharashtra only. Delivery outside Maharashtra is unavailable.",
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
      });
    }

    const pricing = await calculateOrderPricing({
      rawItems: items,
      user,
      couponCode,
      pointsRedeemed,
    });

    // Atomically deduct redeemed points
    if (pricing.pointsRedeemed > 0) {
      const deducted = await User.findOneAndUpdate(
        {
          _id: user._id,
          loyaltyPoints: { $gte: pricing.pointsRedeemed },
        },
        {
          $inc: { loyaltyPoints: -pricing.pointsRedeemed },
        },
        { new: true }
      );
      if (!deducted) {
        return res.status(400).json({
          success: false,
          message: "Insufficient loyalty points balance.",
        });
      }
    }

    const order = new Order({
      customer: user._id,
      items: pricing.verifiedItems,
      shippingAddress: safeAddress,
      subtotal: pricing.subtotal,
      shippingCharge: pricing.shippingCharge,
      discount: pricing.discount,
      couponCode: pricing.couponCode,
      pointsEarned: pricing.pointsEarned,
      pointsRedeemed: pricing.pointsRedeemed,
      totalAmount: pricing.finalTotal,
      paymentMethod: "COD",
      paymentStatus: "Pending",
      orderStatus: "Pending",
      notes: "Cash on Delivery",
    });

    await order.save();

    const updatedUser = await User.findByIdAndUpdate(
      user._id,
      {
        $inc: { loyaltyPoints: pricing.pointsEarned },
        $addToSet: { orders: order._id },
      },
      { new: true }
    ).select("loyaltyPoints");

    const populatedOrder = await Order.findById(order._id)
      .populate("customer", "name email")
      .populate("items.product", "name images priceINR");

    sendOrderPlacedNotifications(populatedOrder || order).catch((err) =>
      console.warn("Async COD order email notification warning:", err.message)
    );

    res.status(201).json({
      success: true,
      message: "Order placed successfully with Cash on Delivery",
      order: populatedOrder,
      pointsEarned: pricing.pointsEarned,
      newPointsBalance: updatedUser ? updatedUser.loyaltyPoints : 0,
    });
  } catch (error) {
    console.error("COD ORDER ERROR:", error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : safeErrorMessage(error, "Failed to place COD order"),
    });
  }
});

module.exports = router;

const express = require("express");
const jwt = require("jsonwebtoken");
const router = express.Router();
const Review = require("../models/Review");
const Order = require("../models/Order");
const User = require("../models/User");
const adminAuth = require("../middleware/Adminauth");
const { publicWriteLimiter } = require("../middleware/rateLimiter");
const {
  isValidObjectId,
  verifyOrderActionToken,
  safeErrorMessage,
  cleanString,
} = require("../utils/security");

const SEED_REVIEWS = [
  {
    name: "Priya Sharma",
    location: "Bangalore",
    occasion: "Festive Drape",
    short: "Soft and breathable all day long.",
    full: "The cotton is incredibly soft and breathable. It feels light in tropical weather and still looks regal even after long hours.",
    rating: 5,
    featured: true,
    isActive: true,
  },
  {
    name: "Ananya Deshmukh",
    location: "Mumbai",
    occasion: "Daily Festive",
    short: "Minimal, classy & comfortable.",
    full: "Minimal, classy, and perfect for everyday elegance. I’ve already ordered another saree because the fabric quality is unmatched.",
    rating: 5,
    featured: true,
    isActive: true,
  },
  {
    name: "Meera Iyer",
    location: "Chennai",
    occasion: "Temple Celebration",
    short: "Craftsmanship in every thread.",
    full: "You can really feel the exquisite craftsmanship in every thread. The saree drapes like a dream and earned me countless compliments.",
    rating: 5,
    featured: true,
    isActive: true,
  },
  {
    name: "Radhika Sen",
    location: "Kolkata",
    occasion: "Festive Connoisseur",
    short: "Authentic Jayant Saree Center quality.",
    full: "Finding genuine pure cotton with rich borders online used to be rare. Ethnique by Jayant Saree Center has become my trusted boutique for authentic drapes.",
    rating: 5,
    featured: true,
    isActive: true,
  },
];

const ensureReviewsSeeded = async () => {
  try {
    const count = await Review.countDocuments();
    if (count === 0) {
      await Review.insertMany(SEED_REVIEWS);
      console.log("Default Customer Reviews seeded successfully.");
    }
  } catch (err) {
    console.error("Review seed error:", err.message);
  }
};

ensureReviewsSeeded();

const getOptionalUserId = (req) => {
  try {
    const authHeader = req.header("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ") || !process.env.JWT_SECRET) return null;
    const decoded = jwt.verify(authHeader.slice(7).trim(), process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    return decoded?.id ? String(decoded.id) : null;
  } catch {
    return null;
  }
};

// 1. GET ALL REVIEWS (Public)
router.get("/", async (req, res) => {
  try {
    res.set("Cache-Control", "public, max-age=60, s-maxage=180, stale-while-revalidate=600");
    await ensureReviewsSeeded();
    const reviews = await Review.find({ isActive: true })
      .select("-customerEmail -customerPhone")
      .sort({ createdAt: -1 })
      .lean();
    res.json({
      success: true,
      reviews,
    });
  } catch (error) {
    console.error("GET REVIEWS ERROR:", error);
    res.status(500).json({ success: false, message: "Failed to fetch reviews" });
  }
});

// 2. GET ALL REVIEWS (Admin - includes inactive)
router.get("/admin", adminAuth, async (req, res) => {
  try {
    await ensureReviewsSeeded();
    const reviews = await Review.find().sort({ createdAt: -1 });
    res.json({
      success: true,
      reviews,
    });
  } catch (error) {
    console.error("ADMIN GET REVIEWS ERROR:", error);
    res.status(500).json({ success: false, message: "Failed to fetch admin reviews" });
  }
});

// 2.5 GET ORDER CONTEXT FOR FEEDBACK (Requires valid ObjectId + signed token or owner JWT; no phone exposed)
router.get("/order-context/:orderRef", publicWriteLimiter, async (req, res) => {
  try {
    const { orderRef } = req.params;
    if (!isValidObjectId(orderRef)) {
      return res.status(400).json({ success: false, message: "Invalid order reference" });
    }

    const token = String(req.query.t || "").trim();
    const userId = getOptionalUserId(req);

    const order = await Order.findById(orderRef).populate("customer", "name");
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const isAuthorizedByToken = verifyOrderActionToken(orderRef, token);
    const isOwner = userId && order.customer && String(order.customer._id || order.customer) === userId;

    if (!isAuthorizedByToken && !isOwner) {
      return res.status(403).json({ success: false, message: "Unauthorized order reference" });
    }

    res.json({
      success: true,
      order: {
        _id: order._id,
        orderId: order.orderId,
        orderRef: order.orderId || `ETH-SAR-${order._id.toString().slice(-4).toUpperCase()}`,
        customerName: order.shippingAddress?.fullName || order.customer?.name || "",
        location:
          [order.shippingAddress?.city, order.shippingAddress?.state]
            .filter(Boolean)
            .join(", ") || "India",
        items: (order.items || []).map((i) => ({
          name: i.name,
          image: i.image,
          price: i.price,
        })),
        orderStatus: order.orderStatus,
      },
    });
  } catch (error) {
    console.error("GET ORDER CONTEXT ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to load order details"),
    });
  }
});

// 2.6 CUSTOMER FEEDBACK SUBMISSION (Public, rate-limited, single-reward per delivered order)
router.post("/feedback", publicWriteLimiter, async (req, res) => {
  try {
    const {
      name,
      location,
      occasion,
      short,
      full,
      rating,
      orderRef,
      orderId,
      orderToken,
      productName,
    } = req.body || {};

    if (typeof name !== "string" || !name.trim() || (!short && !full)) {
      return res.status(400).json({
        success: false,
        message: "Your name and feedback are required.",
      });
    }

    const shortText =
      typeof short === "string" && short.trim()
        ? cleanString(short, 160)
        : cleanString(full || "", 80) || "Cherished drape experience";
    const fullText =
      typeof full === "string" && full.trim() ? cleanString(full, 1500) : shortText;

    const validOrderId = isValidObjectId(String(orderId || "")) ? String(orderId) : undefined;

    const review = new Review({
      name: cleanString(name, 100),
      location: cleanString(location || "India", 100) || "India",
      occasion: cleanString(occasion || "Festive Drape", 80) || "Festive Drape",
      short: shortText,
      full: fullText,
      rating: Math.min(5, Math.max(1, Number(rating) || 5)),
      featured: false,
      isActive: false, // Pending admin approval
      isCustomerFeedback: true,
      orderRef: cleanString(String(orderRef || ""), 30).toUpperCase(),
      orderId: validOrderId,
      productName: cleanString(String(productName || ""), 160),
    });

    await review.save();

    // Award +100 loyalty points ONLY ONCE per Delivered order, atomically, and only if authorized
    let pointsAwarded = 0;
    if (validOrderId) {
      const userId = getOptionalUserId(req);
      const tokenStr = typeof orderToken === "string" ? orderToken.trim() : "";
      const hasValidToken = verifyOrderActionToken(validOrderId, tokenStr);

      const filter = {
        _id: validOrderId,
        orderStatus: "Delivered",
        feedbackRewarded: { $ne: true },
      };

      if (!hasValidToken && userId) {
        filter.customer = userId;
      }

      if (hasValidToken || userId) {
        const rewardedOrder = await Order.findOneAndUpdate(
          filter,
          { $set: { feedbackRewarded: true } },
          { new: true }
        );

        if (rewardedOrder && rewardedOrder.customer) {
          await User.findByIdAndUpdate(rewardedOrder.customer, {
            $inc: { loyaltyPoints: 100 },
          });
          pointsAwarded = 100;
        }
      }
    }

    res.status(201).json({
      success: true,
      pointsAwarded,
      message: pointsAwarded
        ? "Thank you! Your feedback has been received and +100 Privilege Points have been unlocked. Our team will review your story to feature it on our homepage."
        : "Thank you! Your feedback has been received. Our team will review your story to feature it on our homepage.",
      review,
    });
  } catch (error) {
    console.error("SUBMIT CUSTOMER FEEDBACK ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to submit feedback"),
    });
  }
});

// 3. CREATE REVIEW (Admin)
router.post("/", adminAuth, async (req, res) => {
  try {
    const { name, location, occasion, short, full, rating } = req.body || {};

    if (!name || !short || !full) {
      return res.status(400).json({
        success: false,
        message: "Customer name, highlight, and full review are required",
      });
    }

    const review = new Review({
      name: cleanString(name, 100),
      location: cleanString(location || "India", 100) || "India",
      occasion: cleanString(occasion || "Festive Drape", 80) || "Festive Drape",
      short: cleanString(short, 200),
      full: cleanString(full, 1500),
      rating: Math.min(5, Math.max(1, Number(rating) || 5)),
      featured: true,
      isActive: true,
    });

    await review.save();

    res.status(201).json({
      success: true,
      review,
      message: "Customer review published successfully",
    });
  } catch (error) {
    console.error("CREATE REVIEW ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to create review"),
    });
  }
});

// 4. TOGGLE REVIEW ACTIVE STATUS (Admin)
router.patch("/:id/toggle", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid review ID" });
    }

    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }

    review.isActive = !review.isActive;
    await review.save();

    res.json({
      success: true,
      review,
    });
  } catch (error) {
    console.error("TOGGLE REVIEW ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to update review"),
    });
  }
});

// 4.5 TOGGLE REVIEW FEATURED STATUS (Admin)
router.patch("/:id/feature", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid review ID" });
    }

    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }

    review.featured = !review.featured;
    await review.save();

    res.json({
      success: true,
      review,
    });
  } catch (error) {
    console.error("FEATURE REVIEW ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to update review"),
    });
  }
});

// 5. DELETE REVIEW (Admin)
router.delete("/:id", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid review ID" });
    }

    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }

    res.json({
      success: true,
      message: "Customer review removed successfully",
    });
  } catch (error) {
    console.error("DELETE REVIEW ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to delete review"),
    });
  }
});

module.exports = router;

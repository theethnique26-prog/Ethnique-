const express = require("express");
const router = express.Router();
const Product = require("../models/Product");

// Public route - no authentication
router.get("/", async (req, res) => {
  try {
    // Edge & Browser Cache for blazing speed
    res.set("Cache-Control", "public, max-age=60, s-maxage=180, stale-while-revalidate=600");
    const products = await Product.find({ inStock: { $ne: false } })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      products,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Get one product
router.get("/:id", async (req, res) => {
  try {
    res.set("Cache-Control", "public, max-age=60, s-maxage=180, stale-while-revalidate=600");
    const product = await Product.findById(req.params.id).lean();

    res.json({
      success: true,
      product,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

module.exports = router;
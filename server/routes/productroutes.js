const express = require("express");
const router = express.Router();
const Product = require("../models/Product");
const { isValidObjectId, safeErrorMessage } = require("../utils/security");

// Public route - no authentication
router.get("/", async (req, res) => {
  try {
    res.set("Cache-Control", "public, max-age=60, s-maxage=180, stale-while-revalidate=600");
    const products = await Product.find({ inStock: { $ne: false } })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      products,
    });
  } catch (error) {
    console.error("GET PRODUCTS ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to fetch products"),
    });
  }
});

// Get one product
router.get("/:id", async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product ID",
      });
    }

    res.set("Cache-Control", "public, max-age=60, s-maxage=180, stale-while-revalidate=600");
    const product = await Product.findById(req.params.id).lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.json({
      success: true,
      product,
    });
  } catch (error) {
    console.error("GET PRODUCT ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to fetch product"),
    });
  }
});

module.exports = router;
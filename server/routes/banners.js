const express = require("express");
const router = express.Router();
const Banner = require("../models/Banner");

// ===============================
// 1. GET ALL / FILTERED BANNERS
// ===============================
router.get("/", async (req, res) => {
  try {
    const { page, active } = req.query;
    const filter = {};

    if (active === "true") {
      filter.active = true;
    }

    if (page === "homepage") {
      filter.active = true;
      filter.showOnHomepage = { $ne: false };
    } else if (page === "products") {
      filter.active = true;
      filter.showOnProductsPage = { $ne: false };
    }

    res.set("Cache-Control", "public, max-age=60, s-maxage=180, stale-while-revalidate=600");
    const banners = await Banner.find(filter)
      .sort({
        priority: -1,
        createdAt: -1,
      })
      .lean();

    res.json(banners);
  } catch (err) {
    res.status(500).json({
      message: err.message,
    });
  }
});

// ===============================
// 2. GET SINGLE BANNER
// ===============================
router.get("/:id", async (req, res) => {
  try {
    const banner = await Banner.findById(req.params.id);
    if (!banner) {
      return res.status(404).json({ message: "Banner not found" });
    }
    res.json(banner);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ===============================
// 3. CREATE BANNER
// ===============================
router.post("/", async (req, res) => {
  try {
    const banner = await Banner.create(req.body);
    res.status(201).json(banner);
  } catch (err) {
    res.status(400).json({
      message: err.message,
    });
  }
});

// ===============================
// 4. UPDATE BANNER (FULL EDIT)
// ===============================
router.put("/:id", async (req, res) => {
  try {
    const banner = await Banner.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!banner) {
      return res.status(404).json({ message: "Banner not found" });
    }

    res.json(banner);
  } catch (err) {
    res.status(400).json({
      message: err.message,
    });
  }
});

// ===============================
// 5. QUICK TOGGLE ACTIVE STATUS (Live / Hidden)
// ===============================
router.patch("/:id/toggle", async (req, res) => {
  try {
    const banner = await Banner.findById(req.params.id);
    if (!banner) {
      return res.status(404).json({ message: "Banner not found" });
    }

    banner.active = !banner.active;
    await banner.save();

    res.json({
      success: true,
      message: banner.active ? "Banner is now LIVE!" : "Banner hidden from website.",
      banner,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ===============================
// 6. QUICK TOGGLE SHOW ON HOMEPAGE
// ===============================
router.patch("/:id/toggle-homepage", async (req, res) => {
  try {
    const banner = await Banner.findById(req.params.id);
    if (!banner) {
      return res.status(404).json({ message: "Banner not found" });
    }

    banner.showOnHomepage = !banner.showOnHomepage;
    await banner.save();

    res.json({
      success: true,
      message: banner.showOnHomepage
        ? "Banner will be shown on Homepage."
        : "Banner removed from Homepage.",
      banner,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ===============================
// 7. QUICK TOGGLE SHOW ON PRODUCTS PAGE
// ===============================
router.patch("/:id/toggle-products", async (req, res) => {
  try {
    const banner = await Banner.findById(req.params.id);
    if (!banner) {
      return res.status(404).json({ message: "Banner not found" });
    }

    banner.showOnProductsPage = !banner.showOnProductsPage;
    await banner.save();

    res.json({
      success: true,
      message: banner.showOnProductsPage
        ? "Banner will be shown on Products page."
        : "Banner removed from Products page.",
      banner,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ===============================
// 8. DELETE BANNER
// ===============================
router.delete("/:id", async (req, res) => {
  try {
    const banner = await Banner.findByIdAndDelete(req.params.id);
    if (!banner) {
      return res.status(404).json({ message: "Banner not found" });
    }

    res.json({
      success: true,
      message: "Banner deleted permanently",
    });
  } catch (err) {
    res.status(500).json({
      message: err.message,
    });
  }
});

module.exports = router;
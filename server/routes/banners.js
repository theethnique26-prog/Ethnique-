const express = require("express");
const router = express.Router();
const Banner = require("../models/Banner");
const adminAuth = require("../middleware/Adminauth");
const {
  isValidObjectId,
  isSafeUrl,
  safeErrorMessage,
  cleanString,
} = require("../utils/security");

const ALLOWED_POSITIONS = new Set(["Top", "Middle", "Bottom"]);

const pickBannerFields = (body = {}) => {
  const data = {};
  if (body.title !== undefined) data.title = cleanString(String(body.title), 150);
  if (body.subtitle !== undefined) data.subtitle = cleanString(String(body.subtitle), 400);
  if (body.imageUrl !== undefined) {
    if (!isSafeUrl(String(body.imageUrl), { allowRelative: false })) {
      throw new Error("Invalid banner image URL. Only http/https URLs are allowed.");
    }
    data.imageUrl = String(body.imageUrl).trim();
  }
  if (body.buttonText !== undefined) data.buttonText = cleanString(String(body.buttonText), 80);
  if (body.buttonLink !== undefined) {
    const link = String(body.buttonLink).trim();
    if (link && !isSafeUrl(link, { allowRelative: true })) {
      throw new Error("Invalid button link URL.");
    }
    data.buttonLink = link;
  }
  if (body.badgeText !== undefined) data.badgeText = cleanString(String(body.badgeText), 80);
  if (body.position !== undefined && ALLOWED_POSITIONS.has(body.position)) {
    data.position = body.position;
  }
  if (body.showOnHomepage !== undefined) data.showOnHomepage = Boolean(body.showOnHomepage);
  if (body.showOnProductsPage !== undefined) data.showOnProductsPage = Boolean(body.showOnProductsPage);
  if (body.priority !== undefined) data.priority = Number(body.priority) || 0;
  if (body.active !== undefined) data.active = Boolean(body.active);
  return data;
};

// 1. GET ALL / FILTERED BANNERS (Public)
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
    console.error("GET BANNERS ERROR:", err);
    res.status(500).json({
      message: safeErrorMessage(err, "Failed to fetch banners"),
    });
  }
});

// 2. GET SINGLE BANNER (Public)
router.get("/:id", async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid banner ID" });
    }
    const banner = await Banner.findById(req.params.id);
    if (!banner) {
      return res.status(404).json({ message: "Banner not found" });
    }
    res.json(banner);
  } catch (err) {
    console.error("GET BANNER ERROR:", err);
    res.status(500).json({ message: safeErrorMessage(err, "Failed to fetch banner") });
  }
});

// 3. CREATE BANNER (Admin only)
router.post("/", adminAuth, async (req, res) => {
  try {
    const payload = pickBannerFields(req.body);
    if (!payload.title || !payload.imageUrl) {
      return res.status(400).json({ message: "Title and valid imageUrl are required" });
    }
    const banner = await Banner.create(payload);
    res.status(201).json(banner);
  } catch (err) {
    res.status(400).json({
      message: err.message || "Failed to create banner",
    });
  }
});

// 4. UPDATE BANNER (Admin only)
router.put("/:id", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid banner ID" });
    }
    const payload = pickBannerFields(req.body);
    const banner = await Banner.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    });

    if (!banner) {
      return res.status(404).json({ message: "Banner not found" });
    }

    res.json(banner);
  } catch (err) {
    res.status(400).json({
      message: err.message || "Failed to update banner",
    });
  }
});

// 5. QUICK TOGGLE ACTIVE STATUS (Admin only)
router.patch("/:id/toggle", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid banner ID" });
    }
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
    console.error("TOGGLE BANNER ERROR:", err);
    res.status(500).json({ message: safeErrorMessage(err, "Failed to update banner") });
  }
});

// 6. QUICK TOGGLE SHOW ON HOMEPAGE (Admin only)
router.patch("/:id/toggle-homepage", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid banner ID" });
    }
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
    console.error("TOGGLE BANNER HOMEPAGE ERROR:", err);
    res.status(500).json({ message: safeErrorMessage(err, "Failed to update banner") });
  }
});

// 7. QUICK TOGGLE SHOW ON PRODUCTS PAGE (Admin only)
router.patch("/:id/toggle-products", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid banner ID" });
    }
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
    console.error("TOGGLE BANNER PRODUCTS ERROR:", err);
    res.status(500).json({ message: safeErrorMessage(err, "Failed to update banner") });
  }
});

// 8. DELETE BANNER (Admin only)
router.delete("/:id", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid banner ID" });
    }
    const banner = await Banner.findByIdAndDelete(req.params.id);
    if (!banner) {
      return res.status(404).json({ message: "Banner not found" });
    }

    res.json({
      success: true,
      message: "Banner deleted permanently",
    });
  } catch (err) {
    console.error("DELETE BANNER ERROR:", err);
    res.status(500).json({
      message: safeErrorMessage(err, "Failed to delete banner"),
    });
  }
});

module.exports = router;

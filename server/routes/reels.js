const express = require("express");
const router = express.Router();

const Reel = require("../models/Reels.js");
const adminAuth = require("../middleware/Adminauth");
const {
  isValidObjectId,
  isSafeUrl,
  safeErrorMessage,
  cleanString,
} = require("../utils/security");

// GET ACTIVE REELS (Public)
router.get("/", async (req, res) => {
  try {
    const reels = await Reel.find({ active: { $ne: false } }).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      reels,
    });
  } catch (error) {
    console.error("GET REELS ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to fetch reels"),
    });
  }
});

// CREATE SINGLE REEL (Admin only)
router.post("/", adminAuth, async (req, res) => {
  try {
    const {
      title,
      videoUrl,
      thumbnail,
      category,
      description,
      duration,
      sareeName,
      sareePrice,
      sareeImage,
    } = req.body || {};

    if (!title || !videoUrl || !thumbnail) {
      return res.status(400).json({
        success: false,
        message: "Title, video URL and thumbnail are required",
      });
    }

    if (
      !isSafeUrl(String(videoUrl), { allowRelative: false }) ||
      !isSafeUrl(String(thumbnail), { allowRelative: false })
    ) {
      return res.status(400).json({
        success: false,
        message: "Video URL and thumbnail must be valid http/https URLs",
      });
    }

    const safeSareeImage =
      sareeImage && isSafeUrl(String(sareeImage), { allowRelative: false })
        ? String(sareeImage).trim()
        : "";

    const reel = await Reel.create({
      title: cleanString(String(title), 180),
      videoUrl: String(videoUrl).trim(),
      thumbnail: String(thumbnail).trim(),
      category: cleanString(String(category || "Drape & Styling"), 80),
      description: cleanString(String(description || ""), 1000),
      duration: cleanString(String(duration || "0:45"), 20),
      sareeName: cleanString(String(sareeName || ""), 150),
      sareePrice: Math.max(0, Number(sareePrice) || 0),
      sareeImage: safeSareeImage,
      active: true,
    });

    res.status(201).json({
      success: true,
      message: "Reel created successfully",
      reel,
    });
  } catch (error) {
    console.error("CREATE REEL ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to create reel"),
    });
  }
});

// BULK IMPORT REELS FROM EXCEL (Admin only)
router.post("/bulk", adminAuth, async (req, res) => {
  try {
    const { reels } = req.body || {};

    if (!Array.isArray(reels) || reels.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No reels data provided in array",
      });
    }

    if (reels.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Maximum 500 reels can be imported per batch.",
      });
    }

    const processedReels = [];

    for (let i = 0; i < reels.length; i++) {
      const item = reels[i] || {};
      const title = cleanString(String(item.title || ""), 180);
      const videoUrl = String(item.videoUrl || item.video || "").trim();
      let thumbnail = String(item.thumbnail || item.image || "").trim();

      if (!title || !videoUrl) continue;
      if (!isSafeUrl(videoUrl, { allowRelative: false })) continue;

      if (!thumbnail && videoUrl.includes("cloudinary.com")) {
        thumbnail = videoUrl
          .replace(/\.[a-zA-Z0-9]+$/, ".jpg")
          .replace("/video/upload/", "/video/upload/so_1/");
      }

      if (!thumbnail || !isSafeUrl(thumbnail, { allowRelative: false })) {
        thumbnail =
          "https://res.cloudinary.com/djs5fhvwd/image/upload/v1783224920/poroduct10.1_rnqfuz.png";
      }

      const safeSareeImage =
        item.sareeImage && isSafeUrl(String(item.sareeImage), { allowRelative: false })
          ? String(item.sareeImage).trim()
          : "";

      processedReels.push({
        title,
        videoUrl,
        thumbnail,
        category: cleanString(String(item.category || "Drape & Styling"), 80),
        description: cleanString(String(item.description || ""), 1000),
        duration: cleanString(String(item.duration || "0:45"), 20),
        views: cleanString(String(item.views || `${(20 + (i % 15) * 2.5).toFixed(1)}K`), 20),
        likes: Math.max(0, Number(item.likes) || 850 + (i % 20) * 65),
        sareeName: cleanString(String(item.sareeName || ""), 150),
        sareePrice: Math.max(0, Number(item.sareePrice) || 0),
        sareeImage: safeSareeImage,
        active: item.active !== false,
      });
    }

    if (processedReels.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid reels found. Each row must contain at least a Title and valid Video URL.",
      });
    }

    let createdCount = 0;
    let updatedCount = 0;

    for (const reelData of processedReels) {
      const existing = await Reel.findOne({ videoUrl: reelData.videoUrl });
      if (existing) {
        existing.title = reelData.title;
        existing.thumbnail = reelData.thumbnail;
        if (reelData.category) existing.category = reelData.category;
        if (reelData.description) existing.description = reelData.description;
        if (reelData.duration) existing.duration = reelData.duration;
        if (reelData.sareeName) existing.sareeName = reelData.sareeName;
        if (reelData.sareePrice) existing.sareePrice = reelData.sareePrice;
        await existing.save();
        updatedCount++;
      } else {
        await Reel.create(reelData);
        createdCount++;
      }
    }

    const allReels = await Reel.find().sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: `Bulk import completed! ${createdCount} created, ${updatedCount} updated.`,
      count: processedReels.length,
      createdCount,
      updatedCount,
      reels: allReels,
    });
  } catch (error) {
    console.error("BULK IMPORT REELS ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to bulk import reels"),
    });
  }
});

// DELETE REEL (Admin only)
router.delete("/:id", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid reel ID",
      });
    }

    const reel = await Reel.findByIdAndDelete(req.params.id);
    if (!reel) {
      return res.status(404).json({
        success: false,
        message: "Reel not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Reel deleted successfully",
    });
  } catch (error) {
    console.error("DELETE REEL ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to delete reel"),
    });
  }
});

module.exports = router;

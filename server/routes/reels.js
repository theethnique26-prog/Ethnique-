const express = require("express");
const router = express.Router();

const Reel = require("../models/Reels.js");

// =====================================
// GET ACTIVE REELS
// =====================================
router.get("/", async (req, res) => {
  try {
    const reels = await Reel.find({ active: { $ne: false } })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      reels,
    });
  } catch (error) {
    console.error("GET REELS ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch reels",
      error: error.message,
    });
  }
});

// =====================================
// CREATE SINGLE REEL
// =====================================
router.post("/", async (req, res) => {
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
    } = req.body;

    if (!title || !videoUrl || !thumbnail) {
      return res.status(400).json({
        success: false,
        message: "Title, video URL and thumbnail are required",
      });
    }

    const reel = await Reel.create({
      title: title.trim(),
      videoUrl: videoUrl.trim(),
      thumbnail: thumbnail.trim(),
      category: category || "Drape & Styling",
      description: description || "",
      duration: duration || "0:45",
      sareeName: sareeName || "",
      sareePrice: Number(sareePrice) || 0,
      sareeImage: sareeImage || "",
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
      message: "Failed to create reel",
      error: error.message,
    });
  }
});

// =====================================
// BULK IMPORT REELS FROM EXCEL
// =====================================
router.post("/bulk", async (req, res) => {
  try {
    const { reels } = req.body;

    if (!Array.isArray(reels) || reels.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No reels data provided in array",
      });
    }

    const processedReels = [];

    for (let i = 0; i < reels.length; i++) {
      const item = reels[i];
      const title = String(item.title || "").trim();
      const videoUrl = String(item.videoUrl || item.video || "").trim();
      let thumbnail = String(item.thumbnail || item.image || "").trim();

      // Skip completely empty rows
      if (!title && !videoUrl) continue;

      if (!title || !videoUrl) {
        continue;
      }

      // Auto-generate Cloudinary start offset thumbnail if thumbnail is missing
      if (!thumbnail && videoUrl.includes("cloudinary.com")) {
        thumbnail = videoUrl
          .replace(/\.[a-zA-Z0-9]+$/, ".jpg")
          .replace("/video/upload/", "/video/upload/so_1/");
      }

      if (!thumbnail) {
        thumbnail = "https://res.cloudinary.com/djs5fhvwd/image/upload/v1783224920/poroduct10.1_rnqfuz.png";
      }

      processedReels.push({
        title,
        videoUrl,
        thumbnail,
        category: item.category || "Drape & Styling",
        description: item.description || "",
        duration: item.duration || "0:45",
        views: item.views || `${(20 + (i % 15) * 2.5).toFixed(1)}K`,
        likes: Number(item.likes) || (850 + (i % 20) * 65),
        sareeName: item.sareeName || "",
        sareePrice: Number(item.sareePrice) || 0,
        sareeImage: item.sareeImage || "",
        active: item.active !== false,
      });
    }

    if (processedReels.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid reels found. Each row must contain at least a Title and Video URL.",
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
      message: "Failed to bulk import reels",
      error: error.message,
    });
  }
});

// =====================================
// DELETE REEL
// =====================================
router.delete("/:id", async (req, res) => {
  try {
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
      message: "Failed to delete reel",
      error: error.message,
    });
  }
});

module.exports = router;
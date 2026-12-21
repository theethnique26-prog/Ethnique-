const express = require("express");
const router = express.Router();

const HomepageSection = require("../models/HomepageSection");
const HeritageStory = require("../models/HeritageStory");
const adminAuth = require("../middleware/Adminauth");
const { pickFields, isSafeUrl, safeErrorMessage, cleanString } = require("../utils/security");

const ALLOWED_HOMEPAGE_FIELDS = [
  "heroSealBadge",
  "heroTitle",
  "heroHighlightWord",
  "heroSubtitle",
  "primaryButtonText",
  "primaryButtonLink",
  "secondaryButtonText",
  "secondaryButtonLink",
  "videoUrl",
  "active",
  "archway1",
  "archway2",
  "archway3",
  "stat1Value",
  "stat1Label",
  "stat2Value",
  "stat2Label",
  "stat3Value",
  "stat3Label",
  "stat4Value",
  "stat4Label",
  "sareesSectionBadge",
  "sareesSectionTitle",
  "sareesSectionSubtitle",
  "viewAllButtonText",
  "reviewsSectionBadge",
  "reviewsSectionTitle",
  "reviewsSectionSubtitle",
  "heritageTitle",
  "heritageSubtitle",
  "heritageStory",
  "heritagePhilosophy",
  "foundingYear",
  "location",
  "journeyTimeline",
  "footerSettings",
];

const ALLOWED_HERITAGE_FIELDS = [
  "heroTagline",
  "title",
  "subtitle",
  "retailRootsHeading",
  "paragraph1",
  "paragraph2",
  "quoteText",
  "imageUrl",
  "stat1Number",
  "stat1Label",
  "stat2Number",
  "stat2Label",
  "stat3Number",
  "stat3Label",
  "story",
  "philosophy",
  "foundingYear",
  "location",
];

const sanitizeLinksList = (list, { allowRelative = true, includePlatform = false } = {}) => {
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, 30)
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const label = cleanString(String(item.label || ""), 80);
      const url = String(item.url || "").trim();
      if (!label || !url) return null;
      if (!isSafeUrl(url, { allowRelative })) {
        throw new Error(`Invalid URL for footer link "${label}".`);
      }
      const entry = { label, url };
      if (includePlatform) {
        entry.platform = cleanString(String(item.platform || "link"), 30).toLowerCase();
      }
      return entry;
    })
    .filter(Boolean);
};

const sanitizeLinksInPayload = (payload) => {
  for (const key of ["primaryButtonLink", "secondaryButtonLink", "videoUrl", "imageUrl"]) {
    if (payload[key] && typeof payload[key] === "string" && payload[key].trim()) {
      const allowRel = key.endsWith("Link");
      if (!isSafeUrl(payload[key], { allowRelative: allowRel })) {
        throw new Error(`Invalid URL provided for ${key}`);
      }
    }
  }
  for (const archKey of ["archway1", "archway2", "archway3"]) {
    const arch = payload[archKey];
    if (arch && typeof arch === "object") {
      if (arch.link && !isSafeUrl(arch.link, { allowRelative: true })) {
        throw new Error(`Invalid link URL in ${archKey}`);
      }
      for (const imgKey of ["image1", "image2"]) {
        if (arch[imgKey] && !isSafeUrl(arch[imgKey], { allowRelative: false })) {
          throw new Error(`Invalid image URL in ${archKey}.${imgKey}`);
        }
      }
    }
  }
  if (payload.footerSettings && typeof payload.footerSettings === "object") {
    const fs = payload.footerSettings;
    const cleanFooter = {};
    if (fs.brandDescription !== undefined) {
      cleanFooter.brandDescription = cleanString(String(fs.brandDescription), 400);
    }
    if (fs.shopHeading !== undefined) {
      cleanFooter.shopHeading = cleanString(String(fs.shopHeading), 60);
    }
    if (fs.careHeading !== undefined) {
      cleanFooter.careHeading = cleanString(String(fs.careHeading), 60);
    }
    if (fs.atelierHeading !== undefined) {
      cleanFooter.atelierHeading = cleanString(String(fs.atelierHeading), 60);
    }
    if (fs.atelierSubheading !== undefined) {
      cleanFooter.atelierSubheading = cleanString(String(fs.atelierSubheading), 80);
    }
    if (fs.supportEmail !== undefined) {
      cleanFooter.supportEmail = cleanString(String(fs.supportEmail), 120);
    }
    if (fs.phoneDisplay !== undefined) {
      cleanFooter.phoneDisplay = cleanString(String(fs.phoneDisplay), 80);
    }
    if (fs.whatsappUrl !== undefined) {
      const wa = String(fs.whatsappUrl || "").trim();
      if (wa && !isSafeUrl(wa, { allowRelative: false })) {
        throw new Error("Invalid WhatsApp URL in footer settings.");
      }
      cleanFooter.whatsappUrl = wa;
    }
    if (fs.socialLinks !== undefined) {
      cleanFooter.socialLinks = sanitizeLinksList(fs.socialLinks, {
        allowRelative: false,
        includePlatform: true,
      });
    }
    if (fs.shopLinks !== undefined) {
      cleanFooter.shopLinks = sanitizeLinksList(fs.shopLinks, { allowRelative: true });
    }
    if (fs.careLinks !== undefined) {
      cleanFooter.careLinks = sanitizeLinksList(fs.careLinks, { allowRelative: true });
    }
    if (fs.bottomLinks !== undefined) {
      cleanFooter.bottomLinks = sanitizeLinksList(fs.bottomLinks, { allowRelative: true });
    }
    payload.footerSettings = cleanFooter;
  }
};

// GET /api/homepage (Public)
router.get("/", async (req, res) => {
  try {
    res.set("Cache-Control", "public, max-age=60, s-maxage=180, stale-while-revalidate=600");
    let section = await HomepageSection.findOne().lean();
    if (!section) {
      section = await HomepageSection.create({});
    }

    const story = await HeritageStory.findOne().lean();
    if (story) {
      if (!section.heritageTitle) section.heritageTitle = story.title;
      if (!section.heritageSubtitle) section.heritageSubtitle = story.subtitle;
      if (!section.heritageStory) section.heritageStory = story.story;
      if (!section.heritagePhilosophy) section.heritagePhilosophy = story.philosophy;
      if (!section.foundingYear) section.foundingYear = story.foundingYear;
      if (!section.location) section.location = story.location;
    }

    res.json(section);
  } catch (error) {
    console.error("GET HOMEPAGE ERROR:", error);
    res.status(500).json({
      message: safeErrorMessage(error, "Failed to load homepage content"),
    });
  }
});

// POST /api/homepage (Admin only)
router.post("/", adminAuth, async (req, res) => {
  try {
    const payload = pickFields(req.body, ALLOWED_HOMEPAGE_FIELDS);
    sanitizeLinksInPayload(payload);

    const section = await HomepageSection.findOneAndUpdate({}, payload, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    });

    if (payload.heritageTitle || payload.heritageStory) {
      await HeritageStory.findOneAndUpdate(
        {},
        {
          title: payload.heritageTitle,
          subtitle: payload.heritageSubtitle,
          story: payload.heritageStory,
          philosophy: payload.heritagePhilosophy,
          foundingYear: payload.foundingYear,
          location: payload.location,
        },
        { upsert: true, setDefaultsOnInsert: true }
      );
    }

    res.json({
      success: true,
      section,
      message: "Homepage settings saved successfully!",
    });
  } catch (error) {
    console.error("UPDATE HOMEPAGE ERROR:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Failed to save homepage settings",
    });
  }
});

// GET /api/homepage/footer (Public)
router.get("/footer", async (req, res) => {
  try {
    res.set("Cache-Control", "public, max-age=60, s-maxage=180, stale-while-revalidate=600");
    const section = await HomepageSection.findOne().select("footerSettings").lean();
    res.json({
      success: true,
      footerSettings: section?.footerSettings || null,
    });
  } catch (error) {
    console.error("GET FOOTER SETTINGS ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to load footer settings"),
    });
  }
});

// POST /api/homepage/footer (Admin only)
router.post("/footer", adminAuth, async (req, res) => {
  try {
    const payload = { footerSettings: req.body?.footerSettings || req.body || {} };
    sanitizeLinksInPayload(payload);

    const section = await HomepageSection.findOneAndUpdate(
      {},
      { $set: { footerSettings: payload.footerSettings } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json({
      success: true,
      footerSettings: section.footerSettings,
      message: "Footer links and settings saved successfully!",
    });
  } catch (error) {
    console.error("UPDATE FOOTER SETTINGS ERROR:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Failed to save footer settings",
    });
  }
});

// GET /api/homepage/heritage (Public)
router.get("/heritage", async (req, res) => {
  try {
    let story = await HeritageStory.findOne();
    if (!story) {
      story = await HeritageStory.create({});
    }
    res.json({
      success: true,
      story,
      heritage: story,
    });
  } catch (error) {
    console.error("GET HERITAGE ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to load heritage story"),
    });
  }
});

// POST /api/homepage/heritage (Admin only)
router.post("/heritage", adminAuth, async (req, res) => {
  try {
    const payload = pickFields(req.body, ALLOWED_HERITAGE_FIELDS);
    sanitizeLinksInPayload(payload);

    const story = await HeritageStory.findOneAndUpdate({}, payload, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    });

    await HomepageSection.findOneAndUpdate(
      {},
      {
        heritageTitle: story.title,
        heritageSubtitle: story.subtitle,
        heritageStory: story.story,
        heritagePhilosophy: story.philosophy,
        foundingYear: story.foundingYear,
        location: story.location,
      },
      { upsert: true }
    );

    res.json({
      success: true,
      story,
      message: "Heritage story saved successfully",
    });
  } catch (error) {
    console.error("UPDATE HERITAGE ERROR:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Failed to save heritage story",
    });
  }
});

module.exports = router;

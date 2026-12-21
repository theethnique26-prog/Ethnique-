const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");
const Coupon = require("../models/Coupon");
const adminAuth = require("../middleware/Adminauth.js");
const { authLimiter } = require("../middleware/rateLimiter");
const {
  isValidObjectId,
  timingSafeEqualStr,
  isSafeUrl,
  safeErrorMessage,
  cleanString,
} = require("../utils/security");

const router = express.Router();

const signAdminToken = (admin) => {
  return jwt.sign(
    {
      id: admin._id,
      email: admin.email,
      role: "admin",
    },
    process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: "7d" }
  );
};

router.post("/login", authLimiter, async (req, res) => {
  try {
    const { email, phone, identifier, password } = req.body || {};
    const rawIdentifier =
      typeof identifier === "string"
        ? identifier
        : typeof email === "string"
        ? email
        : typeof phone === "string"
        ? phone
        : "";
    const inputIdentifier = rawIdentifier.trim();

    if (!inputIdentifier || typeof password !== "string" || !password) {
      return res.status(400).json({
        success: false,
        message: "Email or phone number, and password are required",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Authentication service unavailable",
      });
    }

    const normalizedEmail = (typeof email === "string" && email.trim() ? email : inputIdentifier)
      .trim()
      .toLowerCase();
    const adminEmail = process.env.ADMIN_EMAIL ? process.env.ADMIN_EMAIL.trim().toLowerCase() : "";
    const adminPassword = process.env.ADMIN_PASSWORD || "";
    const cleanDigits = inputIdentifier.replace(/[\s\-\(\)\.]/g, "").replace(/^\+91/, "");
    const isEmailFormat =
      inputIdentifier.includes("@") || (typeof email === "string" && email.includes("@"));

    if (isEmailFormat) {
      const isGmail = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(normalizedEmail);
      if (!isGmail) {
        return res.status(400).json({
          success: false,
          message: "Security restriction: Only @gmail.com email addresses are allowed.",
        });
      }
    }

    // Check against .env admin credentials using constant-time comparison
    const isAdminEmailMatch =
      Boolean(adminEmail) &&
      (timingSafeEqualStr(normalizedEmail, adminEmail) ||
        timingSafeEqualStr(inputIdentifier.toLowerCase(), adminEmail));
    const isAdminPassMatch =
      Boolean(adminPassword) && timingSafeEqualStr(password, adminPassword);

    if (isAdminEmailMatch && isAdminPassMatch) {
      let admin = await User.findOne({ email: adminEmail });
      if (!admin) {
        const hashedPassword = await bcrypt.hash(adminPassword, 12);
        admin = await User.create({
          name: cleanString(process.env.ADMIN_NAME || "Admin", 100),
          email: adminEmail,
          password: hashedPassword,
          role: "admin",
        });
      } else if (admin.role !== "admin") {
        admin.role = "admin";
        await admin.save();
      }

      const token = signAdminToken(admin);

      return res.status(200).json({
        success: true,
        token,
        admin: {
          id: admin._id,
          name: admin.name,
          email: admin.email,
          phone: admin.phone || "",
          role: "admin",
        },
        user: {
          _id: admin._id,
          name: admin.name,
          email: admin.email,
          phone: admin.phone || "",
          role: "admin",
        },
      });
    }

    // Check against DB user with admin role
    const searchConditions = [{ email: normalizedEmail, role: "admin" }];
    if (!isEmailFormat && cleanDigits) {
      searchConditions.push({ phone: cleanDigits, role: "admin" });
      searchConditions.push({ phone: `+91${cleanDigits}`, role: "admin" });
      searchConditions.push({ phone: inputIdentifier, role: "admin" });
    }

    const admin = await User.findOne({ $or: searchConditions });

    if (!admin) {
      return res.status(400).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const isMatch = await bcrypt.compare(password, admin.password);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const token = signAdminToken(admin);

    return res.status(200).json({
      success: true,
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: "admin",
      },
      user: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
        role: "admin",
      },
    });
  } catch (error) {
    console.error("ADMIN LOGIN ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Admin login failed"),
    });
  }
});

router.get("/dashboard", adminAuth, async (req, res) => {
  try {
    const totalUsers = await User.countDocuments({ role: "user" });
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();

    const validOrders = await Order.find({ orderStatus: { $ne: "Cancelled" } });
    const revenue = validOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0);

    const recentOrders = await Order.find()
      .populate("customer", "name email")
      .sort({ createdAt: -1 })
      .limit(5);

    const recentOrdersFormatted = recentOrders.map((o) => ({
      id: o.orderId || `ETH-SAR-${String(o._id).slice(-4).toUpperCase()}`,
      amount: `₹${Number(o.totalAmount || 0).toLocaleString("en-IN")}`,
      status: o.orderStatus,
      customerName: o.customer?.name || "Customer",
    }));

    const productSalesMap = {};
    validOrders.forEach((order) => {
      (order.items || []).forEach((item) => {
        const name = item.name || (item.product && item.product.name);
        if (name) {
          productSalesMap[name] = (productSalesMap[name] || 0) + (item.quantity || 1);
        }
      });
    });

    const topProducts = Object.entries(productSalesMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const activeCoupons = await Coupon.find({ isActive: true }).limit(5);

    const days = 7;
    const salesTimeline = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayLabel = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      const startOfDay = new Date(d.setHours(0, 0, 0, 0));
      const endOfDay = new Date(d.setHours(23, 59, 59, 999));

      const dayRevenue = validOrders
        .filter((o) => {
          const orderDate = new Date(o.createdAt);
          return orderDate >= startOfDay && orderDate <= endOfDay;
        })
        .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

      salesTimeline.push({
        day: dayLabel,
        sales: dayRevenue,
      });
    }

    res.json({
      success: true,
      stats: {
        totalUsers,
        totalProducts,
        totalOrders,
        revenue,
      },
      recentOrders: recentOrdersFormatted,
      topProducts,
      activeCoupons,
      salesTimeline,
    });
  } catch (error) {
    console.error("DASHBOARD ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to load dashboard"),
    });
  }
});

router.get("/check-token", adminAuth, (req, res) => {
  res.json({
    success: true,
    admin: {
      email: req.admin.email,
      role: req.admin.role,
    },
  });
});

router.get("/products", adminAuth, async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json({
      success: true,
      products,
    });
  } catch (error) {
    console.error("ADMIN GET PRODUCTS ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to fetch products"),
    });
  }
});

// Explicit allowlist normalizer (prevents mass assignment & unsafe URLs)
const normalizeProductPayload = (item, idx = 0) => {
  const src = item && typeof item === "object" ? item : {};
  const rawList = [];

  for (let i = 1; i <= 10; i++) {
    const val =
      src[`image${i}`] ||
      src[`Image${i}`] ||
      src[`Image ${i}`] ||
      src[`photo${i}`] ||
      src[`Photo${i}`] ||
      src[`Photo ${i}`];
    if (typeof val === "string" && val.trim()) {
      rawList.push(val.trim());
    }
  }

  const compound =
    src.images ||
    src.Images ||
    src.photos ||
    src.Photos ||
    src["Image URLs"] ||
    src["Photo URLs"] ||
    src.image ||
    src.Image ||
    src["Image URL"] ||
    src["Photo URL"];

  if (Array.isArray(compound)) {
    compound.forEach((img) => {
      if (typeof img === "string" && img.trim()) rawList.push(img.trim());
    });
  } else if (typeof compound === "string" && compound.trim()) {
    compound.split(/[\r\n,;|]+/).forEach((img) => {
      if (img.trim()) rawList.push(img.trim());
    });
  }

  const cleaned = rawList
    .map((url) => {
      if (typeof url !== "string") return "";
      let u = url.trim().replace(/^['"]|['"]$/g, "");
      const gdriveMatch = u.match(
        /(?:drive\.google\.com\/(?:file\/d\/|open\?id=)|lh3\.googleusercontent\.com\/d\/)([a-zA-Z0-9_-]+)/
      );
      if (gdriveMatch && gdriveMatch[1]) {
        return `https://drive.google.com/thumbnail?id=${gdriveMatch[1]}&sz=w1600`;
      }
      return isSafeUrl(u, { allowRelative: false }) ? u : "";
    })
    .filter(Boolean);

  const uniqueImages = Array.from(new Set(cleaned));
  const finalImages =
    uniqueImages.length > 0
      ? uniqueImages
      : ["https://images.unsplash.com/photo-1610030469983-98e550d6193c"];

  const rawPriceINR = Number(src.priceINR);
  const priceINR = Number.isFinite(rawPriceINR) && rawPriceINR > 0 ? rawPriceINR : 1999;
  const rawPriceUSD = Number(src.priceUSD);
  const priceUSD = Number.isFinite(rawPriceUSD) && rawPriceUSD >= 0 ? rawPriceUSD : 0;
  const rawStock = Number(src.stock);
  const stock = Number.isFinite(rawStock) && rawStock >= 0 ? Math.floor(rawStock) : 10;

  const p = {
    name: cleanString(src.name || src.Name || "Untitled Saree", 200),
    sku:
      src.sku && String(src.sku).trim()
        ? cleanString(String(src.sku), 64).toUpperCase()
        : `ETH-IMP-${Date.now().toString().slice(-4)}-${idx + 1}`,
    video:
      typeof src.video === "string" && isSafeUrl(src.video, { allowRelative: false })
        ? src.video.trim()
        : "",
    description: cleanString(src.description || "", 5000),
    highlight: cleanString(src.highlight || "", 500),
    fabric: cleanString(src.fabric || "", 150),
    color: cleanString(src.color || "", 100),
    sareeLength: cleanString(src.sareeLength || "", 100),
    blouse: cleanString(src.blouse || "", 150),
    priceINR,
    priceUSD,
    stock,
    inStock: src.inStock !== false && stock > 0,
    images: finalImages,
    image: finalImages[0] || "",
    collection: cleanString(src.collection || "", 150),
    category: cleanString(src.category || "Cotton Saree", 150),
    featured: Boolean(src.featured),
  };

  if (src.showOnHomepage !== undefined) {
    p.showOnHomepage = Boolean(src.showOnHomepage);
  }

  return p;
};

router.post("/products", adminAuth, async (req, res) => {
  try {
    const normalized = normalizeProductPayload(req.body);

    if (normalized.showOnHomepage) {
      const currentCount = await Product.countDocuments({ showOnHomepage: true });
      if (currentCount >= 6) {
        return res.status(400).json({
          success: false,
          message:
            "Maximum 6 sarees can be displayed on homepage. Please uncheck another saree first.",
        });
      }
    }

    const product = await Product.create(normalized);

    res.json({
      success: true,
      product,
    });
  } catch (error) {
    console.error("POST PRODUCT ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to create product"),
    });
  }
});

router.post("/products/bulk", adminAuth, async (req, res) => {
  try {
    const { products } = req.body || {};
    if (!Array.isArray(products) || products.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide a non-empty array of products",
      });
    }

    if (products.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Maximum 500 products can be imported per batch.",
      });
    }

    const normalized = products.map((item, idx) => normalizeProductPayload(item, idx));

    const bulkOps = normalized.map((p) => ({
      updateOne: {
        filter: { sku: p.sku },
        update: { $set: p },
        upsert: true,
      },
    }));

    const result = await Product.bulkWrite(bulkOps);
    const totalAffected = (result.upsertedCount || 0) + (result.modifiedCount || 0);

    res.status(200).json({
      success: true,
      count: totalAffected || normalized.length,
      upserted: result.upsertedCount || 0,
      modified: result.modifiedCount || 0,
      message: `Successfully processed ${normalized.length} sarees (${result.upsertedCount || 0} new added, ${result.modifiedCount || 0} updated with photos & details)!`,
    });
  } catch (error) {
    console.error("BULK PRODUCT IMPORT ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Bulk product import failed"),
    });
  }
});

router.delete("/products/:id", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID" });
    }

    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    res.json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("DELETE PRODUCT ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to delete product"),
    });
  }
});

router.put("/products/:id", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID" });
    }

    const normalized = normalizeProductPayload(req.body);

    if (normalized.showOnHomepage) {
      const currentCount = await Product.countDocuments({
        showOnHomepage: true,
        _id: { $ne: req.params.id },
      });
      if (currentCount >= 6) {
        return res.status(400).json({
          success: false,
          message:
            "Maximum 6 sarees can be displayed on homepage. Please uncheck another saree first.",
        });
      }
    }

    const product = await Product.findByIdAndUpdate(req.params.id, normalized, {
      new: true,
      runValidators: true,
    });

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    res.json({
      success: true,
      product,
    });
  } catch (error) {
    console.error("UPDATE PRODUCT ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to update product"),
    });
  }
});

router.patch("/products/:id/toggle-homepage", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID" });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    const nextStatus = !product.showOnHomepage;

    if (nextStatus) {
      const currentFeaturedCount = await Product.countDocuments({
        showOnHomepage: true,
        _id: { $ne: product._id },
      });
      if (currentFeaturedCount >= 6) {
        return res.status(400).json({
          success: false,
          message:
            "Maximum 6 sarees can be displayed on the homepage. Please unselect another saree first.",
          currentCount: currentFeaturedCount,
        });
      }
    }

    product.showOnHomepage = nextStatus;
    await product.save();

    const totalCount = await Product.countDocuments({ showOnHomepage: true });

    res.json({
      success: true,
      product,
      showOnHomepage: product.showOnHomepage,
      totalCount,
      message: product.showOnHomepage
        ? `Added '${product.name}' to Homepage display (${totalCount}/6 selected).`
        : `Removed '${product.name}' from Homepage display (${totalCount}/6 selected).`,
    });
  } catch (error) {
    console.error("TOGGLE HOMEPAGE ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to toggle homepage visibility"),
    });
  }
});

const handleToggleStockRequest = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID" });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    if (req.body.stock !== undefined && req.body.stock !== null && req.body.stock !== "") {
      const stockNum = Math.max(0, parseInt(req.body.stock, 10) || 0);
      product.stock = stockNum;
      if (typeof req.body.inStock === "boolean") {
        product.inStock = req.body.inStock;
      } else {
        product.inStock = stockNum > 0;
      }
    } else {
      const targetInStock =
        typeof req.body.inStock === "boolean"
          ? req.body.inStock
          : product.inStock === false
          ? true
          : false;

      product.inStock = targetInStock;

      if (!targetInStock) {
        product.stock = 0;
      } else if (targetInStock && (Number(product.stock) <= 0 || product.stock === undefined)) {
        product.stock = 10;
      }
    }

    await product.save();

    res.json({
      success: true,
      product,
      message: `Stock updated to ${product.stock} (${product.inStock ? "In Stock" : "Out of Stock"})`,
    });
  } catch (error) {
    console.error("TOGGLE STOCK ERROR:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to update stock"),
    });
  }
};

router.patch("/products/:id/toggle-stock", adminAuth, handleToggleStockRequest);
router.put("/products/:id/toggle-stock", adminAuth, handleToggleStockRequest);
router.patch("/products/:id/stock", adminAuth, handleToggleStockRequest);
router.put("/products/:id/stock", adminAuth, handleToggleStockRequest);

router.get("/products/:id", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid product ID" });
    }

    const product = await Product.findById(req.params.id);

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

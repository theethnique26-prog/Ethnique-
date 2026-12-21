const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const streamifier = require("streamifier");
const multer = require("multer");
require("dotenv").config();

// Fail fast if JWT_SECRET is missing in production; warn if weak
if (!process.env.JWT_SECRET) {
  console.error("[SECURITY CRITICAL]: JWT_SECRET environment variable is not set!");
  if (process.env.NODE_ENV === "production") {
    process.exit(1);
  }
} else if (process.env.JWT_SECRET.length < 32) {
  console.warn(
    "[SECURITY WARNING]: JWT_SECRET should be at least 32 characters long for strong HS256 security."
  );
}

const adminRoutes = require("./routes/adminRoutes");
const cloudinary = require("./config/cloudinary");
const homepageRoutes = require("./routes/homepageRoutes");
const profileRoutes = require("./routes/profileRoutes");
const orderRoutes = require("./routes/orderroutes");
const customerRoutes = require("./routes/customerRoutes");
const addressRoutes = require("./routes/addressRoutes");
const reportsRoutes = require("./routes/reports");
const productRoutes = require("./routes/productroutes");
const reelRoutes = require("./routes/reels");
const userRoutes = require("./routes/userroutes");
const bannerRoutes = require("./routes/banners");
const connectDB = require("./config/db");
const adminAuth = require("./middleware/Adminauth");
const { apiLimiter } = require("./middleware/rateLimiter");
const {
  isValidImageBuffer,
  isValidVideoBuffer,
  safeErrorMessage,
} = require("./utils/security");

const app = express();
connectDB();

// Hide server technology footprint
app.disable("x-powered-by");

// Trust single reverse proxy hop (Render / Cloudflare / Nginx)
app.set("trust proxy", 1);

// Strict CORS origin allowlist
const extraOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const allowedOrigins = new Set(
  [
    "https://theethnique.com",
    "https://www.theethnique.com",
    "https://ethnique.netlify.app",
    process.env.CLIENT_URL ? process.env.CLIENT_URL.trim().replace(/\/+$/, "") : "",
    ...(process.env.NODE_ENV !== "production"
      ? ["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"]
      : []),
    ...extraOrigins,
  ].filter(Boolean)
);

const allowedPreviewPatterns = [
  /^https:\/\/ethnique[a-z0-9-]*\.vercel\.app$/i,
  /^https:\/\/ethnique[a-z0-9-]*\.netlify\.app$/i,
];

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow non-browser requests (health checks, server-to-server, curl)
      if (!origin) return callback(null, true);
      const normalized = origin.trim().replace(/\/+$/, "");
      if (
        allowedOrigins.has(normalized) ||
        allowedPreviewPatterns.some((pattern) => pattern.test(normalized))
      ) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS policy"));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    maxAge: 86400,
  })
);

// Enhanced HTTP Security Headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  })
);

// Enforce request body size limits to mitigate DoS payloads
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

// Prevent NoSQL Injection & Prototype Pollution:
// recursively strip keys starting with "$", containing ".", or prototype keys.
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const sanitizeValue = (value, depth = 0) => {
  if (depth > 12 || value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  const clean = {};
  for (const key of Object.keys(value)) {
    if (key.startsWith("$") || key.includes(".") || FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    clean[key] = sanitizeValue(value[key], depth + 1);
  }
  return clean;
};

app.use((req, res, next) => {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeValue(req.body);
  }
  if (req.params && typeof req.params === "object") {
    const cleanParams = sanitizeValue(req.params);
    for (const key of Object.keys(req.params)) {
      if (!(key in cleanParams)) {
        delete req.params[key];
      } else {
        req.params[key] = cleanParams[key];
      }
    }
  }
  // Express 5 defines req.query as a getter; override safely so sanitized query persists
  if (req.query && typeof req.query === "object") {
    const cleanQuery = sanitizeValue(req.query);
    try {
      Object.defineProperty(req, "query", {
        value: cleanQuery,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    } catch {
      // Fallback: ignore if non-configurable
    }
  }
  next();
});

// Fast Health Check & Render Pre-warming endpoints (< 1ms, zero DB load)
app.get(["/health", "/api/health", "/ping", "/api/ping"], (req, res) => {
  res.set("Cache-Control", "no-cache");
  return res.status(200).json({
    status: "ok",
    message: "Ethnique API is alive",
    uptime: Math.floor(process.uptime()),
    timestamp: Date.now(),
  });
});

// Normalize URLs: if request was made without /api (e.g. /products), rewrite to /api/products
app.use((req, res, next) => {
  if (
    !req.url.startsWith("/api") &&
    req.url !== "/" &&
    req.url !== "/health" &&
    req.url !== "/ping" &&
    req.url !== "/test" &&
    req.url !== "/db-status" &&
    !req.url.startsWith("/test") &&
    !req.url.startsWith("/db-status")
  ) {
    req.url = "/api" + req.url;
  }
  next();
});

// Global rate limiting for API endpoints
app.use("/api", apiLimiter);

// Route registrations
app.use("/api/auth", require("./routes/auth"));
app.use("/api/admin", adminRoutes);
app.use("/api/user", userRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/homepage", homepageRoutes);
app.use("/api/address", addressRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/banners", bannerRoutes);
app.use("/api/admin/banners", bannerRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/reels", reelRoutes);
app.use("/api/admin/reels", reelRoutes);
app.use("/api/payment", require("./routes/paymentRoutes"));
app.use("/api/coupons", require("./routes/couponRoutes"));
app.use("/api/loyalty", require("./routes/loyaltyRoutes"));
app.use("/api/reviews", require("./routes/reviewRoutes"));
app.use("/api/appointments", require("./routes/appointmentRoutes"));
app.use("/api/delhivery", require("./routes/delhiveryRoutes"));

app.get("/", (req, res) => {
  res.send("Server is running");
});

// ==========================================
// Hardened Media Upload Endpoints (Admin Only)
// ==========================================
const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const ALLOWED_VIDEO_MIMES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-msvideo",
  "video/x-matroska",
]);

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB per image
    files: 10,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && ALLOWED_IMAGE_MIMES.has(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error("Only JPEG, PNG, WEBP, or GIF images are allowed."));
    }
  },
});

const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB max video
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && ALLOWED_VIDEO_MIMES.has(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error("Only MP4, MOV, WEBM, MKV, or AVI videos are allowed."));
    }
  },
});

app.post(
  "/api/upload/video",
  adminAuth,
  (req, res, next) => {
    videoUpload.single("video")(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          success: false,
          message: err.message || "Invalid video upload",
        });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      if (!req.file || !req.file.buffer) {
        return res.status(400).json({
          success: false,
          message: "No video file provided",
        });
      }

      if (!isValidVideoBuffer(req.file.buffer)) {
        return res.status(400).json({
          success: false,
          message: "Invalid or unsupported video file content",
        });
      }

      const streamUpload = () => {
        return new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              resource_type: "video",
              folder: "ethnique-videos",
            },
            (error, result) => {
              if (result) resolve(result);
              else reject(error);
            }
          );

          streamifier.createReadStream(req.file.buffer).pipe(stream);
        });
      };

      const result = await streamUpload();

      return res.json({
        success: true,
        videoUrl: result.secure_url,
      });
    } catch (error) {
      console.error("Video upload failed:", error);
      return res.status(500).json({
        success: false,
        message: "Video upload failed",
      });
    }
  }
);

app.post(
  "/api/upload/image",
  adminAuth,
  (req, res, next) => {
    imageUpload.any()(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          success: false,
          message: err.message || "Invalid image upload",
        });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const files =
        req.files && req.files.length > 0 ? req.files : req.file ? [req.file] : [];
      if (files.length === 0) {
        return res.status(400).json({
          success: false,
          message: "No image file provided",
        });
      }

      for (const file of files) {
        if (!isValidImageBuffer(file.buffer)) {
          return res.status(400).json({
            success: false,
            message: "One or more files are not valid images.",
          });
        }
      }

      const uploadOne = (file) => {
        return new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              resource_type: "image",
              folder: "ethnique-images",
            },
            (error, result) => {
              if (result) resolve(result);
              else reject(error);
            }
          );

          streamifier.createReadStream(file.buffer).pipe(stream);
        });
      };

      const results = await Promise.all(files.map(uploadOne));
      const urls = results.map((r) => r.secure_url);

      return res.json({
        success: true,
        imageUrl: urls[0],
        url: urls[0],
        imageUrls: urls,
        urls: urls,
      });
    } catch (error) {
      console.error("Image upload failed:", error);
      return res.status(500).json({
        success: false,
        message: safeErrorMessage(error, "Image upload failed"),
      });
    }
  }
);

app.get("/test", (req, res) => {
  res.json({ success: true });
});

app.get("/db-status", adminAuth, (req, res) => {
  res.json({
    readyState: require("mongoose").connection.readyState,
  });
});

// 404 handler for unknown API endpoints
app.use("/api", (req, res) => {
  return res.status(404).json({
    success: false,
    message: "Endpoint not found",
  });
});

// Global error handler (prevents leaking stack traces or internal errors)
app.use((err, req, res, _next) => {
  if (err && err.message === "Not allowed by CORS policy") {
    return res.status(403).json({
      success: false,
      message: "Origin not permitted by CORS policy",
    });
  }
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON payload",
    });
  }
  if (err && err.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request payload too large",
    });
  }
  console.error("UNHANDLED SERVER ERROR:", err);
  return res.status(500).json({
    success: false,
    message: safeErrorMessage(err, "Internal server error"),
  });
});

const { startKeepAlive } = require("./services/keepAlive");
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  startKeepAlive();
});

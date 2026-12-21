const jwt = require("jsonwebtoken");
const { timingSafeEqualStr } = require("../utils/security");

const adminAuth = (req, res, next) => {
  try {
    const authHeader = req.header("Authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Authentication service unavailable",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    const adminEmail = process.env.ADMIN_EMAIL
      ? process.env.ADMIN_EMAIL.trim().toLowerCase()
      : "";
    const tokenEmail =
      typeof decoded.email === "string" ? decoded.email.trim().toLowerCase() : "";

    // Verify this is a valid admin token; if ADMIN_EMAIL is configured, enforce exact match
    if (decoded.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Forbidden",
      });
    }

    if (adminEmail && !timingSafeEqualStr(tokenEmail, adminEmail)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden",
      });
    }

    req.admin = {
      id: decoded.id,
      email: tokenEmail,
      role: decoded.role,
    };

    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};

module.exports = adminAuth;

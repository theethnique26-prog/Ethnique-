const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

/**
 * Helper to safely derive normalized IP key using Express req.ip
 * (never trusts raw spoofable x-forwarded-for headers directly).
 */
const getClientIpKey = (req) => {
  const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
  try {
    return ipKeyGenerator(ip);
  } catch {
    return ip;
  }
};

/**
 * 1. Global API Rate Limiter
 * Allows up to 300 requests per 15 minutes per IP.
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: getClientIpKey,
  message: {
    success: false,
    message: "Too many requests from this IP. Please try again after 15 minutes.",
  },
  handler: (req, res, next, options) => {
    return res.status(options.statusCode).json(options.message);
  },
});

/**
 * 2. OTP Send Rate Limiter
 * Prevents SMS spam, toll fraud, and flooding.
 * Allows at most 5 OTP send requests per 10 minutes per IP & phone number.
 */
const otpSendLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => {
    const rawPhone = req.body?.phone || "";
    const cleanDigits = rawPhone.toString().replace(/\D/g, "").slice(-10);
    const ip = getClientIpKey(req);
    return cleanDigits ? `otp_send_${ip}_${cleanDigits}` : `otp_send_${ip}`;
  },
  message: {
    success: false,
    message:
      "Too many OTP requests. For security, please wait 10 minutes before requesting another verification code.",
  },
  handler: (req, res, next, options) => {
    return res.status(options.statusCode).json(options.message);
  },
});

/**
 * 3. OTP Verify Rate Limiter
 * Protects against brute-force attacks on 6-digit OTP codes.
 * Allows at most 10 verification attempts per 15 minutes.
 */
const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => {
    const rawPhone = req.body?.phone || "";
    const cleanDigits = rawPhone.toString().replace(/\D/g, "").slice(-10);
    const ip = getClientIpKey(req);
    return cleanDigits ? `otp_verify_${ip}_${cleanDigits}` : `otp_verify_${ip}`;
  },
  message: {
    success: false,
    message:
      "Too many failed OTP verification attempts. Please wait 15 minutes before trying again.",
  },
  handler: (req, res, next, options) => {
    return res.status(options.statusCode).json(options.message);
  },
});

/**
 * 4. General Auth Rate Limiter
 * Protects login and signup endpoints from password guessing and credential stuffing.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => {
    const ip = getClientIpKey(req);
    const emailOrPhone = String(req.body?.email || req.body?.phone || req.body?.identifier || "")
      .trim()
      .toLowerCase();
    return emailOrPhone ? `auth_${ip}_${emailOrPhone}` : `auth_${ip}`;
  },
  message: {
    success: false,
    message:
      "Too many login/signup attempts. Please try again after 15 minutes.",
  },
  handler: (req, res, next, options) => {
    return res.status(options.statusCode).json(options.message);
  },
});

/**
 * 5. Public Form / Abuse Limiter (appointments, feedback, order actions, uploads)
 */
const publicWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: getClientIpKey,
  message: {
    success: false,
    message: "Too many submissions from this IP. Please try again later.",
  },
  handler: (req, res, next, options) => {
    return res.status(options.statusCode).json(options.message);
  },
});

module.exports = {
  apiLimiter,
  otpSendLimiter,
  otpVerifyLimiter,
  authLimiter,
  publicWriteLimiter,
};

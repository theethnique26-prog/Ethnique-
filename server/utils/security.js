const crypto = require("crypto");
const mongoose = require("mongoose");

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

/**
 * Checks whether a value is a valid 24-hex MongoDB ObjectId string.
 */
const isValidObjectId = (id) => {
  return typeof id === "string" && OBJECT_ID_REGEX.test(id) && mongoose.Types.ObjectId.isValid(id);
};

/**
 * Constant-time string comparison using SHA-256 digests so input lengths do not leak.
 */
const timingSafeEqualStr = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
};

/**
 * Escapes user-controlled strings before interpolating into HTML (prevents XSS).
 */
const escapeHtml = (value) => {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

/**
 * Computes a SHA-256 hex digest (used for storing OTP hashes instead of plaintext).
 */
const sha256Hex = (value) => {
  return crypto.createHash("sha256").update(String(value), "utf8").digest("hex");
};

/**
 * Returns a copy of an object containing only explicitly allowed keys (prevents mass assignment).
 */
const pickFields = (source, allowedKeys = []) => {
  const result = {};
  if (!source || typeof source !== "object") return result;
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
};

/**
 * Allows only safe http/https URLs or relative paths starting with "/".
 * Rejects javascript:, data:, vbscript:, etc.
 */
const isSafeUrl = (url, { allowRelative = true } = {}) => {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (allowRelative && /^\/(?!\/)/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
};

const getSigningSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("Server signing secret is not properly configured.");
  }
  return secret;
};

/**
 * Generates an HMAC-SHA256 token tied to an order ID for WhatsApp confirm/cancel links.
 */
const signOrderActionToken = (orderId) => {
  if (!orderId) return "";
  try {
    const secret = getSigningSecret();
    return crypto
      .createHmac("sha256", secret)
      .update(`order-action:${String(orderId)}`)
      .digest("base64url")
      .slice(0, 32);
  } catch {
    return "";
  }
};

/**
 * Verifies an order action token using constant-time comparison.
 */
const verifyOrderActionToken = (orderId, token) => {
  if (!orderId || !token || typeof token !== "string") return false;
  const expected = signOrderActionToken(orderId);
  if (!expected) return false;
  return timingSafeEqualStr(expected, token.trim());
};

/**
 * Generates a short-lived HMAC-signed query token for internal invoice/label links.
 */
const signDocumentToken = (resource, id, ttlMs = 15 * 60 * 1000) => {
  const exp = Date.now() + ttlMs;
  const secret = getSigningSecret();
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`doc:${resource}:${String(id)}:${exp}`)
    .digest("base64url");
  return { exp, sig };
};

/**
 * Verifies a short-lived HMAC-signed document token.
 */
const verifyDocumentToken = (resource, id, exp, sig) => {
  if (!resource || !id || !exp || !sig) return false;
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || Date.now() > expNum) return false;
  try {
    const secret = getSigningSecret();
    const expected = crypto
      .createHmac("sha256", secret)
      .update(`doc:${resource}:${String(id)}:${expNum}`)
      .digest("base64url");
    return timingSafeEqualStr(expected, String(sig));
  } catch {
    return false;
  }
};

/**
 * Validates common image magic bytes (JPEG, PNG, GIF, WEBP).
 */
const isValidImageBuffer = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return true;
  }
  // GIF: 47 49 46 38 (37|39) 61
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return true;
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return true;
  }
  return false;
};

/**
 * Validates common video magic bytes (MP4/MOV ftyp, WebM/MKV EBML, AVI RIFF).
 */
const isValidVideoBuffer = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  // MP4 / MOV / M4V: "ftyp" at offset 4
  if (buffer.toString("ascii", 4, 8) === "ftyp") return true;
  // WebM / Matroska: 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return true;
  }
  // AVI: RIFF....AVI 
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "AVI "
  ) {
    return true;
  }
  return false;
};

/**
 * Returns a generic message in error responses to avoid leaking internal stack/DB details.
 */
const safeErrorMessage = (err, fallback = "An unexpected error occurred") => {
  if (process.env.NODE_ENV === "development" && err?.message) {
    return err.message;
  }
  return fallback;
};

/**
 * Extracts a safe single-hop client IP via Express (respecting trust proxy setting).
 */
const getSafeClientIp = (req) => {
  return req.ip || req.socket?.remoteAddress || "unknown-ip";
};

/**
 * Strips leading/trailing whitespace and clamps string length.
 */
const cleanString = (value, maxLength = 500) => {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
};

module.exports = {
  isValidObjectId,
  timingSafeEqualStr,
  escapeHtml,
  sha256Hex,
  pickFields,
  isSafeUrl,
  signOrderActionToken,
  verifyOrderActionToken,
  signDocumentToken,
  verifyDocumentToken,
  isValidImageBuffer,
  isValidVideoBuffer,
  safeErrorMessage,
  getSafeClientIp,
  cleanString,
};

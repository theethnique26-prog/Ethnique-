const crypto = require("crypto");
const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Otp = require("../models/Otp");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const authMiddleware = require("../middleware/authMiddleware");
const {
  authLimiter,
  otpSendLimiter,
  otpVerifyLimiter,
} = require("../middleware/rateLimiter");
const {
  timingSafeEqualStr,
  sha256Hex,
  safeErrorMessage,
  cleanString,
} = require("../utils/security");

const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
const MAX_OTP_ATTEMPTS = 5;

const signAuthToken = (user, roleOverride) => {
  return jwt.sign(
    {
      id: user._id,
      email: user.email,
      role: roleOverride || user.role,
    },
    process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: "7d" }
  );
};

// Helper to strip non-digit formatting characters and extract 10-digit Indian mobile
const cleanPhone = (phoneStr) => {
  if (!phoneStr) return "";
  let digits = String(phoneStr).replace(/[\s\-\(\)\.]/g, "").replace(/^\+?91/, "");
  if (digits.length > 10) {
    digits = digits.slice(-10);
  }
  return digits;
};

// SIGNUP
router.post("/signup", authLimiter, async (req, res) => {
  try {
    const { name, email, phone, password } = req.body || {};

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof phone !== "string" ||
      !phone.trim() ||
      typeof password !== "string" ||
      !password.trim()
    ) {
      return res.status(400).json({
        success: false,
        msg: "All fields are required: Full Name, Email Address, Mobile Number, and Password",
      });
    }

    if (password.trim().length < 8) {
      return res.status(400).json({
        success: false,
        msg: "Password must be at least 8 characters long.",
      });
    }

    if (password.length > 128) {
      return res.status(400).json({
        success: false,
        msg: "Password is too long.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const rawPhone = phone.trim();
    const cleanedDigits = cleanPhone(rawPhone);

    if (!GMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        msg: "Security restriction: Only @gmail.com email addresses are allowed.",
      });
    }

    if (cleanedDigits.length !== 10 || !/^\d{10}$/.test(cleanedDigits)) {
      return res.status(400).json({
        success: false,
        msg: "Please enter a valid 10-digit mobile number.",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ success: false, msg: "Authentication service unavailable" });
    }

    const existingUser = await User.findOne({
      $or: [
        { email: normalizedEmail },
        { phone: cleanedDigits },
        { phone: `+91${cleanedDigits}` },
        { phone: rawPhone },
      ],
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        msg: "An account with this email or mobile number already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: cleanString(name, 100),
      email: normalizedEmail,
      phone: cleanedDigits,
      password: hashedPassword,
      role: "user",
    });

    const token = signAuthToken(user, "user");

    return res.status(201).json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || "",
        role: user.role,
        loyaltyPoints: user.loyaltyPoints || 0,
      },
    });
  } catch (err) {
    console.error("SIGNUP ERROR:", err);
    return res.status(500).json({
      success: false,
      msg: safeErrorMessage(err, "Unable to create account"),
    });
  }
});

// LOGIN (Supports Email or Phone Number)
router.post("/login", authLimiter, async (req, res) => {
  try {
    const { email, phone, identifier, password } = req.body || {};
    const rawIdentifier =
      typeof identifier === "string"
        ? identifier
        : typeof phone === "string"
        ? phone
        : typeof email === "string"
        ? email
        : "";
    const inputIdentifier = rawIdentifier.trim();

    if (!inputIdentifier || typeof password !== "string" || !password) {
      return res.status(400).json({
        success: false,
        message: "Email or mobile number, and password are required",
      });
    }

    const isEmailFormat =
      inputIdentifier.includes("@") || (typeof email === "string" && email.includes("@"));
    const normalizedEmail = (typeof email === "string" && email.trim() ? email : inputIdentifier)
      .trim()
      .toLowerCase();
    const cleanedDigits = cleanPhone(inputIdentifier);
    const adminEmail = process.env.ADMIN_EMAIL ? process.env.ADMIN_EMAIL.trim().toLowerCase() : "";
    const adminPassword = process.env.ADMIN_PASSWORD || "";

    if (isEmailFormat && !GMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Security restriction: Only @gmail.com email addresses are allowed for login.",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Authentication service unavailable",
      });
    }

    // ==========================
    // ADMIN LOGIN (.env match, constant-time)
    // ==========================
    const isAdminEmailMatch =
      Boolean(adminEmail) &&
      (timingSafeEqualStr(normalizedEmail, adminEmail) ||
        timingSafeEqualStr(inputIdentifier.toLowerCase(), adminEmail));
    const isAdminPassMatch =
      Boolean(adminPassword) && timingSafeEqualStr(password, adminPassword);

    if (isAdminEmailMatch && isAdminPassMatch) {
      let adminUser = await User.findOne({ email: adminEmail });
      if (!adminUser) {
        const hashedPassword = await bcrypt.hash(adminPassword, 12);
        adminUser = await User.create({
          name: cleanString(process.env.ADMIN_NAME || "Admin", 100),
          email: adminEmail,
          password: hashedPassword,
          role: "admin",
        });
      } else if (adminUser.role !== "admin") {
        adminUser.role = "admin";
        await adminUser.save();
      }

      const token = signAuthToken(adminUser, "admin");

      return res.json({
        success: true,
        token,
        user: {
          _id: adminUser._id,
          name: adminUser.name,
          email: adminUser.email,
          phone: adminUser.phone || "",
          role: "admin",
          loyaltyPoints: adminUser.loyaltyPoints || 0,
        },
      });
    }

    // ==========================
    // USER / ADMIN LOGIN (Database check)
    // ==========================
    const searchConditions = [{ email: normalizedEmail }];
    if (!isEmailFormat && cleanedDigits) {
      searchConditions.push({ phone: cleanedDigits });
      searchConditions.push({ phone: `+91${cleanedDigits}` });
      searchConditions.push({ phone: inputIdentifier });
    }

    const user = await User.findOne({ $or: searchConditions });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid credentials. Please check your login details and password.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Invalid credentials. Please check your login details and password.",
      });
    }

    const token = signAuthToken(user);

    return res.json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || "",
        role: user.role,
        loyaltyPoints: user.loyaltyPoints || 0,
      },
    });
  } catch (err) {
    console.error("LOGIN ERROR:", err);
    return res.status(500).json({
      success: false,
      message: safeErrorMessage(err, "Login failed"),
    });
  }
});

// GET CURRENT USER / VERIFY TOKEN
router.get("/me", authMiddleware, (req, res) => {
  return res.json({
    success: true,
    user: {
      _id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone || "",
      role: req.user.role,
      loyaltyPoints: req.user.loyaltyPoints || 0,
    },
  });
});

// SEND OTP FOR PHONE LOGIN & REGISTRATION
router.post("/send-otp", otpSendLimiter, async (req, res) => {
  try {
    const { phone, email, purpose } = req.body || {};
    if (!phone) {
      return res.status(400).json({
        success: false,
        message: "Mobile number is required",
      });
    }

    const cleanedDigits = cleanPhone(phone);
    if (!/^\d{10}$/.test(cleanedDigits)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit mobile number",
      });
    }

    if (purpose === "register") {
      if (typeof email !== "string" || !email.trim()) {
        return res.status(400).json({
          success: false,
          message: "Email address is required to create an account",
        });
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (!GMAIL_REGEX.test(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Security restriction: Only @gmail.com email addresses are allowed.",
        });
      }

      const existingUser = await User.findOne({
        $or: [
          { phone: cleanedDigits },
          { phone: `+91${cleanedDigits}` },
          { phone: `+91 ${cleanedDigits}` },
          { email: normalizedEmail },
        ],
      });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: "An account with this mobile number or email already exists. Please Sign In.",
        });
      }
    }

    // Generate cryptographically secure 6-digit OTP and store ONLY its SHA-256 hash
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = sha256Hex(`${cleanedDigits}:${otp}`);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes expiry

    await Otp.deleteMany({ phone: cleanedDigits });
    await Otp.create({
      phone: cleanedDigits,
      otp: otpHash,
      attempts: 0,
      expiresAt,
    });

    let smsDelivered = false;
    if (process.env.FAST2SMS_API_KEY) {
      try {
        const smsRes = await fetch("https://www.fast2sms.com/dev/bulkV2", {
          method: "POST",
          headers: {
            authorization: process.env.FAST2SMS_API_KEY.trim(),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            route: "q",
            message: `Your Ethnique verification code is ${otp}. Valid for 5 minutes. Please do not share this code.`,
            numbers: cleanedDigits,
            flash: 0,
          }),
        });
        const smsData = await smsRes.json();
        if (smsData && smsData.return) {
          smsDelivered = true;
        } else {
          console.warn("[FAST2SMS NOTICE]: Delivery rejected by SMS gateway.");
        }
      } catch (smsErr) {
        console.error("[FAST2SMS GATEWAY ERROR]:", smsErr.message);
      }
    }

    // Never log OTP values in production
    if (process.env.NODE_ENV !== "production" && !smsDelivered) {
      console.log(`[ETHNIQUE DEV OTP] Code for +91 ${cleanedDigits}: ${otp}`);
    }

    const responseMessage = smsDelivered
      ? `Verification code sent to +91 ${cleanedDigits} via SMS`
      : `Verification code generated for +91 ${cleanedDigits}`;

    return res.json({
      success: true,
      message: responseMessage,
      smsSent: smsDelivered,
    });
  } catch (err) {
    console.error("SEND OTP ERROR:", err);
    return res.status(500).json({
      success: false,
      message: safeErrorMessage(err, "Failed to send verification code"),
    });
  }
});

// VERIFY OTP & SIGN IN (OR CREATE ACCOUNT)
router.post("/verify-otp", otpVerifyLimiter, async (req, res) => {
  try {
    const { phone, otp, name, email, password } = req.body || {};
    if (!phone || !otp) {
      return res.status(400).json({
        success: false,
        message: "Mobile number and verification code are required",
      });
    }

    const cleanedDigits = cleanPhone(phone);
    const trimmedOtp = String(otp).trim();

    if (!/^\d{10}$/.test(cleanedDigits) || !/^\d{6}$/.test(trimmedOtp)) {
      return res.status(400).json({
        success: false,
        message: "Invalid mobile number or verification code format.",
      });
    }

    const record = await Otp.findOne({ phone: cleanedDigits });
    if (!record) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification code. Please request a new code.",
      });
    }

    if (new Date() > record.expiresAt) {
      await Otp.deleteOne({ _id: record._id });
      return res.status(400).json({
        success: false,
        message: "Verification code has expired. Please request a new code.",
      });
    }

    if ((record.attempts || 0) >= MAX_OTP_ATTEMPTS) {
      await Otp.deleteOne({ _id: record._id });
      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Please request a new verification code.",
      });
    }

    const expectedHash = sha256Hex(`${cleanedDigits}:${trimmedOtp}`);
    // Support constant-time hash comparison
    if (!timingSafeEqualStr(record.otp, expectedHash)) {
      record.attempts = (record.attempts || 0) + 1;
      if (record.attempts >= MAX_OTP_ATTEMPTS) {
        await Otp.deleteOne({ _id: record._id });
      } else {
        await record.save();
      }
      return res.status(400).json({
        success: false,
        message: "Invalid verification code. Please check and try again.",
      });
    }

    // OTP verified successfully - delete immediately (single-use)
    await Otp.deleteOne({ _id: record._id });

    let user = await User.findOne({
      $or: [
        { phone: cleanedDigits },
        { phone: `+91${cleanedDigits}` },
        { phone: `+91 ${cleanedDigits}` },
      ],
    });

    if (!user) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Full Name is required to complete registration",
        });
      }

      if (typeof email !== "string" || !email.trim()) {
        return res.status(400).json({
          success: false,
          message: "Email Address is required to complete registration",
        });
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (!GMAIL_REGEX.test(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Security restriction: Only @gmail.com email addresses are allowed.",
        });
      }

      if (typeof password !== "string" || password.trim().length < 8) {
        return res.status(400).json({
          success: false,
          message: "Password is required (minimum 8 characters) to complete registration",
        });
      }

      const existingEmail = await User.findOne({ email: normalizedEmail });
      if (existingEmail) {
        return res.status(400).json({
          success: false,
          message: "An account with this email address already exists. Please Sign In.",
        });
      }

      const hashedPassword = await bcrypt.hash(password.trim(), 12);

      user = await User.create({
        name: cleanString(name, 100),
        email: normalizedEmail,
        phone: cleanedDigits,
        password: hashedPassword,
        role: "user",
      });
    } else {
      let needsSave = false;
      if (
        typeof name === "string" &&
        name.trim() &&
        (user.name.startsWith("Guest ") || user.name.startsWith("Patron "))
      ) {
        user.name = cleanString(name, 100);
        needsSave = true;
      }
      if (
        typeof password === "string" &&
        password.trim().length >= 8 &&
        (!user.password || user.password.startsWith("phone_"))
      ) {
        user.password = await bcrypt.hash(password.trim(), 12);
        needsSave = true;
      }
      if (needsSave) {
        await user.save();
      }
    }

    const token = signAuthToken(user);

    return res.json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || "",
        role: user.role,
        loyaltyPoints: user.loyaltyPoints || 0,
      },
    });
  } catch (err) {
    console.error("VERIFY OTP ERROR:", err);
    return res.status(500).json({
      success: false,
      message: safeErrorMessage(err, "Failed to verify code"),
    });
  }
});

module.exports = router;

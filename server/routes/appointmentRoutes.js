const crypto = require("crypto");
const express = require("express");
const router = express.Router();
const Appointment = require("../models/Appointment");
const adminAuth = require("../middleware/Adminauth");
const { publicWriteLimiter } = require("../middleware/rateLimiter");
const {
  sendAppointmentNotification,
  buildGoogleCalendarUrl,
} = require("../utils/emailService");
const { isValidObjectId, safeErrorMessage, cleanString } = require("../utils/security");

const ALLOWED_SESSION_TYPES = new Set([
  "Virtual Video Drape",
  "In-Store Private Styling",
  "Bridal Trousseau Curation",
  "Custom Blouse & Fall-Pico Consultation",
]);

const ALLOWED_STATUSES = new Set(["Confirmed", "Pending", "Completed", "Cancelled"]);

const generateBookingRef = () => {
  const randomNum = crypto.randomInt(10000, 100000);
  return `APT-${randomNum}`;
};

// 1. PUBLIC: Book a Video Drape or In-Store Consultation
router.post("/book", publicWriteLimiter, async (req, res) => {
  try {
    const {
      clientName,
      clientEmail,
      clientPhone,
      sessionType,
      consultationFocus,
      date,
      timeSlot,
      notes,
    } = req.body || {};

    if (
      typeof clientName !== "string" ||
      !clientName.trim() ||
      typeof clientPhone !== "string" ||
      !clientPhone.trim() ||
      typeof date !== "string" ||
      !date.trim() ||
      typeof timeSlot !== "string" ||
      !timeSlot.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, phone number, preferred date, and time slot are required.",
      });
    }

    const safeSessionType = ALLOWED_SESSION_TYPES.has(sessionType)
      ? sessionType
      : "Virtual Video Drape";

    const bookingRef = generateBookingRef();

    const appointment = await Appointment.create({
      bookingRef,
      clientName: cleanString(clientName, 120),
      clientEmail: cleanString(clientEmail || "client@ethnique.concierge", 160),
      clientPhone: cleanString(clientPhone, 20),
      sessionType: safeSessionType,
      consultationFocus: cleanString(consultationFocus || "General Saree Styling", 120),
      date: cleanString(date, 30),
      timeSlot: cleanString(timeSlot, 30),
      notes: cleanString(notes || "", 1000),
      status: "Confirmed",
    });

    const googleCalendarUrl = buildGoogleCalendarUrl(appointment);

    sendAppointmentNotification(appointment).catch((err) => {
      console.error("[EMAIL NOTIFICATION FAILED]:", err.message);
    });

    return res.status(201).json({
      success: true,
      message: "Your luxury consultation has been reserved successfully!",
      appointment,
      googleCalendarUrl,
    });
  } catch (err) {
    console.error("APPOINTMENT BOOKING ERROR:", err);
    return res.status(500).json({
      success: false,
      message: safeErrorMessage(err, "Failed to book appointment"),
    });
  }
});

// 2. ADMIN: Get all appointments
router.get("/", adminAuth, async (req, res) => {
  try {
    const { status, type } = req.query || {};
    const filter = {};
    if (typeof status === "string" && ALLOWED_STATUSES.has(status)) {
      filter.status = status;
    }
    if (typeof type === "string" && ALLOWED_SESSION_TYPES.has(type)) {
      filter.sessionType = type;
    }

    const appointments = await Appointment.find(filter).sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: appointments.length,
      appointments,
    });
  } catch (err) {
    console.error("GET APPOINTMENTS ERROR:", err);
    return res.status(500).json({
      success: false,
      message: safeErrorMessage(err, "Failed to fetch appointments"),
    });
  }
});

// 3. ADMIN: Update appointment status
router.patch("/:id", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID",
      });
    }

    const { status, notes } = req.body || {};
    const updateData = {};

    if (status !== undefined) {
      if (!ALLOWED_STATUSES.has(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid appointment status",
        });
      }
      updateData.status = status;
    }

    if (notes !== undefined) {
      updateData.notes = cleanString(notes, 1000);
    }

    const appointment = await Appointment.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    return res.json({
      success: true,
      message: "Appointment updated successfully",
      appointment,
    });
  } catch (err) {
    console.error("UPDATE APPOINTMENT ERROR:", err);
    return res.status(500).json({
      success: false,
      message: safeErrorMessage(err, "Failed to update appointment"),
    });
  }
});

// 4. ADMIN: Delete appointment
router.delete("/:id", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID",
      });
    }

    const appointment = await Appointment.findByIdAndDelete(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    return res.json({
      success: true,
      message: "Appointment removed successfully",
    });
  } catch (err) {
    console.error("DELETE APPOINTMENT ERROR:", err);
    return res.status(500).json({
      success: false,
      message: safeErrorMessage(err, "Failed to delete appointment"),
    });
  }
});

module.exports = router;

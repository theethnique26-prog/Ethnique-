const express = require("express");
const router = express.Router();
const Order = require("../models/Order");
const adminAuth = require("../middleware/Adminauth");
const delhiveryService = require("../services/delhiveryService");
const { sendOrderStatusUpdateNotification } = require("../utils/emailService");
const {
  isValidObjectId,
  verifyDocumentToken,
  safeErrorMessage,
} = require("../utils/security");
const { generateOrderIdentifiers } = require("../utils/orderId");

/**
 * Allows access if caller holds a valid admin JWT OR a valid short-lived HMAC document token.
 */
const adminOrSignedDocAuth = (resource) => (req, res, next) => {
  const idParam = resource === "label" ? req.params.waybill : req.params.orderId;
  const { exp, sig } = req.query || {};
  if (exp && sig && verifyDocumentToken(resource, idParam, exp, sig)) {
    return next();
  }
  return adminAuth(req, res, next);
};

// 1. PINCODE SERVICEABILITY CHECK (Public for checkout)
router.get("/serviceability/:pincode", async (req, res) => {
  try {
    const cleanPin = String(req.params.pincode || "").trim().replace(/\D/g, "");
    if (!/^\d{6}$/.test(cleanPin)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid 6-digit PIN code.",
      });
    }
    const result = await delhiveryService.checkServiceability(cleanPin);
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Delhivery serviceability check error:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to check pincode serviceability"),
    });
  }
});

// 2. MANIFEST ORDER & CREATE DELHIVERY WAYBILL (Admin only)
router.post("/ship/:orderId", adminAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
    }

    const order = await Order.findById(req.params.orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (!order.shippingAddress || !order.shippingAddress.pincode) {
      return res.status(400).json({
        success: false,
        message: "Order is missing complete shipping address",
      });
    }

    const manifestResult = await delhiveryService.createShipment(order);

    if (manifestResult.success) {
      order.shippingProvider = "Delhivery";
      order.waybill = manifestResult.waybill;
      order.courierStatus = manifestResult.courierStatus || "Manifested";
      order.shippingLabelUrl =
        manifestResult.labelUrl || `/api/delhivery/label/${manifestResult.waybill}`;
      order.orderStatus = "Shipped";
      order.delhiveryPickupDate = new Date();
      order.delhiveryHistory = [
        {
          timestamp: new Date(),
          status: "Manifested with Delhivery Surface Express",
          location: "Jayant Saree Center Warehouse, Chiplun",
        },
      ];

      await order.save();

      const populatedOrder = await Order.findById(order._id)
        .populate("customer", "name email")
        .populate("items.product");

      sendOrderStatusUpdateNotification(
        populatedOrder,
        "Packed",
        "Shipped",
        `Manifested with Delhivery Surface Express. AWB: ${manifestResult.waybill}`
      ).catch((err) => console.warn("Delhivery ship email notification warning:", err.message));

      return res.json({
        success: true,
        message: `Shipment manifested successfully with Delhivery! AWB: ${manifestResult.waybill}`,
        waybill: manifestResult.waybill,
        labelUrl: order.shippingLabelUrl,
        order,
      });
    } else {
      return res.status(400).json({
        success: false,
        message: manifestResult.message || "Failed to manifest shipment with Delhivery",
      });
    }
  } catch (error) {
    console.error("Delhivery ship error:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to manifest shipment"),
    });
  }
});

// 3. TRACK DELHIVERY SHIPMENT (Public tracking by sanitized AWB Waybill)
router.get("/track/:waybill", async (req, res) => {
  try {
    const cleanWaybill = String(req.params.waybill || "").trim();
    if (!/^[a-zA-Z0-9-]{4,30}$/.test(cleanWaybill)) {
      return res.status(400).json({
        success: false,
        message: "Invalid waybill format.",
      });
    }

    const tracking = await delhiveryService.trackShipment(cleanWaybill);
    res.json({
      success: true,
      tracking,
    });
  } catch (error) {
    console.error("Delhivery tracking error:", error);
    res.status(500).json({
      success: false,
      message: safeErrorMessage(error, "Failed to track shipment"),
    });
  }
});

// 4. PRINTABLE SHIPPING LABEL (Admin only or signed short-lived link)
router.get("/label/:waybill", adminOrSignedDocAuth("label"), async (req, res) => {
  try {
    const cleanWaybill = String(req.params.waybill || "").trim();
    if (!/^[a-zA-Z0-9-]{4,30}$/.test(cleanWaybill)) {
      return res.status(400).send("Invalid waybill format");
    }

    const order = await Order.findOne({ waybill: cleanWaybill }).populate("customer", "name email");
    if (!order) {
      return res.status(404).send("<h1>Shipping label not found</h1>");
    }

    const html = delhiveryService.generatePrintableLabelHtml({
      waybill: cleanWaybill,
      order,
    });

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Security-Policy", "default-src 'self' 'unsafe-inline' https://api.qrserver.com;");
    res.send(html);
  } catch (error) {
    console.error("Delhivery label generation error:", error);
    res.status(500).send("Error generating shipping label");
  }
});

// 5. PRINTABLE GST TAX INVOICE (Admin only or signed short-lived link)
router.get("/invoice/:orderId", adminOrSignedDocAuth("invoice"), async (req, res) => {
  try {
    const { orderId } = req.params;
    let order = null;

    if (isValidObjectId(orderId)) {
      order = await Order.findById(orderId).populate("customer", "name email");
    } else if (/^[a-zA-Z0-9-]{4,30}$/.test(String(orderId || ""))) {
      order = await Order.findOne({ waybill: orderId }).populate("customer", "name email");
    } else {
      return res.status(400).send("<h1>Invalid order identifier</h1>");
    }

    if (!order) {
      return res.status(404).send("<h1>Order not found</h1>");
    }

    if (!order.orderId || !order.invoiceNo) {
      try {
        const generated = await generateOrderIdentifiers(Order, order.items);
        const updates = {};
        if (!order.orderId) {
          order.orderId = generated.orderId;
          updates.orderId = generated.orderId;
        }
        if (!order.invoiceNo) {
          order.invoiceNo = generated.invoiceNo;
          updates.invoiceNo = generated.invoiceNo;
        }
        await Order.updateOne({ _id: order._id }, { $set: updates });
      } catch {
        if (!order.orderId) order.orderId = `ETH-SAR-${order._id.toString().slice(-4).toUpperCase()}`;
        if (!order.invoiceNo) order.invoiceNo = `ETH-INV-SAR-${order._id.toString().slice(-4).toUpperCase()}`;
      }
    }

    const html = delhiveryService.generateTaxInvoiceHtml(order);

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Security-Policy", "default-src 'self' 'unsafe-inline';");
    res.send(html);
  } catch (error) {
    console.error("Invoice generation error:", error);
    res.status(500).send("Error generating tax invoice");
  }
});

module.exports = router;

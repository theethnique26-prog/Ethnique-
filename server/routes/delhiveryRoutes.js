const express = require("express");
const router = express.Router();
const Order = require("../models/Order");
const adminAuth = require("../middleware/Adminauth");
const delhiveryService = require("../services/delhiveryService");
const { sendOrderStatusUpdateNotification } = require("../utils/emailService");

// =====================================
// 1. PINCODE SERVICEABILITY CHECK
// Public for checkout validation
// =====================================
router.get("/serviceability/:pincode", async (req, res) => {
  try {
    const { pincode } = req.params;
    const result = await delhiveryService.checkServiceability(pincode);
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Delhivery serviceability check error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =====================================
// 2. MANIFEST ORDER & CREATE DELHIVERY WAYBILL
// Admin only: Triggered when admin ships order
// =====================================
router.post("/ship/:orderId", adminAuth, async (req, res) => {
  try {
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

    // Call Delhivery shipment manifest
    const manifestResult = await delhiveryService.createShipment(order);

    if (manifestResult.success) {
      order.shippingProvider = "Delhivery";
      order.waybill = manifestResult.waybill;
      order.courierStatus = manifestResult.courierStatus || "Manifested";
      order.shippingLabelUrl = manifestResult.labelUrl || `/api/delhivery/label/${manifestResult.waybill}`;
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

      // Dispatch automated dispatched status email to Client and Admin with Delhivery AWB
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
      message: error.message,
    });
  }
});

// =====================================
// 3. TRACK DELHIVERY SHIPMENT
// Public tracking by AWB Waybill
// =====================================
router.get("/track/:waybill", async (req, res) => {
  try {
    const { waybill } = req.params;
    const tracking = await delhiveryService.trackShipment(waybill);
    res.json({
      success: true,
      tracking,
    });
  } catch (error) {
    console.error("Delhivery tracking error:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =====================================
// 4. PRINTABLE SHIPPING LABEL (PACKING SLIP)
// =====================================
router.get("/label/:waybill", async (req, res) => {
  try {
    const { waybill } = req.params;
    const order = await Order.findOne({ waybill }).populate("customer", "name email");

    const html = delhiveryService.generatePrintableLabelHtml({
      waybill,
      order,
    });

    res.setHeader("Content-Type", "text/html");
    res.send(html);
  } catch (error) {
    console.error("Delhivery label generation error:", error);
    res.status(500).send("Error generating shipping label");
  }
});

// =====================================
// 5. PRINTABLE GST TAX INVOICE (BILL)
// =====================================
router.get("/invoice/:orderId", async (req, res) => {
  try {
    const { orderId } = req.params;
    let order = null;

    if (orderId && orderId.match(/^[0-9a-fA-F]{24}$/)) {
      order = await Order.findById(orderId).populate("customer", "name email");
    }

    if (!order) {
      order = await Order.findOne({ waybill: orderId }).populate("customer", "name email");
    }

    if (!order) {
      return res.status(404).send("<h1>Order not found</h1>");
    }

    // Auto-generate invoice number in ETH-001 format if not yet assigned
    if (!order.invoiceNo) {
      try {
        const count = await Order.countDocuments({ createdAt: { $lte: order.createdAt } });
        order.invoiceNo = `ETH-${String(count > 0 ? count : 1).padStart(3, "0")}`;
        await Order.updateOne({ _id: order._id }, { $set: { invoiceNo: order.invoiceNo } });
      } catch (err) {
        order.invoiceNo = "ETH-001";
      }
    }

    const html = delhiveryService.generateTaxInvoiceHtml(order);

    res.setHeader("Content-Type", "text/html");
    res.send(html);
  } catch (error) {
    console.error("Invoice generation error:", error);
    res.status(500).send("Error generating tax invoice");
  }
});

module.exports = router;

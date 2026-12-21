const crypto = require("crypto");
const mongoose = require("mongoose");
const { generateOrderIdentifiers } = require("../utils/orderId");

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    name: {
      type: String,
      required: true,
    },

    sku: {
      type: String,
      default: "",
    },

    category: {
      type: String,
      default: "",
    },

    image: {
      type: String,
      default: "",
    },

    price: {
      type: Number,
      required: true,
    },

    quantity: {
      type: Number,
      required: true,
      default: 1,
    },
  },
  { _id: false }
);

const shippingSchema = new mongoose.Schema(
  {
    fullName: String,
    phone: String,
    addressLine1: String,
    addressLine2: String,
    city: String,
    state: String,
    pincode: String,
    country: String,
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    items: {
      type: [orderItemSchema],
      default: [],
    },

    shippingAddress: shippingSchema,

    subtotal: {
      type: Number,
      default: 0,
    },

    shippingCharge: {
      type: Number,
      default: 0,
    },

    discount: {
      type: Number,
      default: 0,
    },

    couponCode: {
      type: String,
      default: "",
    },

    pointsEarned: {
      type: Number,
      default: 0,
    },

    pointsRedeemed: {
      type: Number,
      default: 0,
    },

    totalAmount: {
      type: Number,
      required: true,
    },

    paymentMethod: {
      type: String,
      enum: ["COD", "Razorpay", "Stripe", "UPI"],
      default: "COD",
    },

    paymentStatus: {
      type: String,
      enum: ["Pending", "Paid", "Failed", "Refunded"],
      default: "Pending",
    },

    orderStatus: {
      type: String,
      enum: [
        "Pending",
        "Confirmed",
        "Packed",
        "Shipped",
        "In Transit",
        "Out for Delivery",
        "Delivered",
        "Cancelled",
      ],
      default: "Pending",
    },

    notes: {
      type: String,
      default: "",
    },

    // Order Cancellation tracking
    cancellationReason: {
      type: String,
      default: "",
    },
    cancelledAt: {
      type: Date,
    },
    cancelledBy: {
      type: String,
      default: "",
    },

    // Customer WhatsApp Order Confirmation / Decline Tracking
    customerConfirmation: {
      type: String,
      enum: ["Pending", "Confirmed", "Declined"],
      default: "Pending",
    },
    customerConfirmedAt: {
      type: Date,
    },
    customerDeclineReason: {
      type: String,
      default: "",
    },

    // Logistics & Courier Information (for WhatsApp dispatch updates)
    shippingProvider: {
      type: String,
      default: "Delhivery",
    },
    waybill: {
      type: String,
      default: "",
    },
    trackingUrl: {
      type: String,
      default: "",
    },
    courierStatus: {
      type: String,
      default: "Unassigned",
    },
    shippingLabelUrl: {
      type: String,
      default: "",
    },
    delhiveryPickupDate: {
      type: Date,
    },
    delhiveryHistory: {
      type: Array,
      default: [],
    },

    // Branded Category-Based Order ID (e.g. ETH-COT-0001, ETH-PAI-0002)
    orderId: {
      type: String,
      unique: true,
      sparse: true,
    },

    // Tax Invoice Number (e.g. ETH-INV-COT-0001)
    invoiceNo: {
      type: String,
      default: "",
    },

    // Payment replay protection (unique per verified Razorpay transaction)
    razorpayOrderId: {
      type: String,
      unique: true,
      sparse: true,
      default: undefined,
    },
    razorpayPaymentId: {
      type: String,
      unique: true,
      sparse: true,
      default: undefined,
    },

    // Prevent repeated loyalty point farming on the same order review
    feedbackRewarded: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.pre("save", async function () {
  if (!this.orderId || !this.invoiceNo) {
    try {
      const generated = await generateOrderIdentifiers(this.constructor, this.items);
      if (!this.orderId) this.orderId = generated.orderId;
      if (!this.invoiceNo) this.invoiceNo = generated.invoiceNo;
    } catch {
      const fallbackNum = crypto.randomInt(1000, 10000);
      if (!this.orderId) this.orderId = `ETH-SAR-${fallbackNum}`;
      if (!this.invoiceNo) this.invoiceNo = `ETH-INV-SAR-${fallbackNum}`;
    }
  }
});

module.exports = mongoose.model("Order", orderSchema);

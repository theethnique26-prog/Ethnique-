const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },

    sku: {
      type: String,
      required: true,
      unique: true,
    },
    video: {
  type: String,
  default: "",
},

    description: String,

    highlight: String,

    fabric: String,

    color: String,

    sareeLength: String,

    blouse: String,

    priceINR: {
      type: Number,
      required: true,
    },

    priceUSD: {
      type: Number,
      default: 0,
    },

    stock: {
      type: Number,
      default: 0,
    },

    inStock: {
      type: Boolean,
      default: true,
    },

    images: [
      {
        type: String,
      },
    ],

    image: {
      type: String,
      default: "",
    },

    collection: String,

    category: {
      type: String,
      default: "Cotton Saree",
    },

    featured: {
      type: Boolean,
      default: false,
    },

    showOnHomepage: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-generate unique Product ID / SKU if not provided (e.g. ETH-PAI-839201)
productSchema.pre("validate", function (next) {
  if (!this.sku || !String(this.sku).trim()) {
    const rawCat = String(this.category || "SAR").toUpperCase().replace(/[^A-Z]/g, "");
    const prefix = rawCat.slice(0, 3) || "SAR";
    const randomDigits = Math.floor(100000 + Math.random() * 900000);
    this.sku = `ETH-${prefix}-${randomDigits}`;
  } else {
    this.sku = String(this.sku).trim().toUpperCase();
  }
  next();
});

module.exports = mongoose.model(
  "Product",
  productSchema
);
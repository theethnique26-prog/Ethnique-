const mongoose = require("mongoose");

const bannerSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },

    subtitle: String,

    imageUrl: {
      type: String,
      required: true,
    },

    buttonText: String,

    buttonLink: String,

    badgeText: {
      type: String,
      default: "",
    },

    position: {
      type: String,
      enum: ["Top", "Middle", "Bottom"],
      default: "Top",
    },

    showOnHomepage: {
      type: Boolean,
      default: true,
    },

    showOnProductsPage: {
      type: Boolean,
      default: true,
    },

    priority: {
      type: Number,
      default: 0,
    },

    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Banner", bannerSchema);
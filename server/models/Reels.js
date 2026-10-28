const mongoose = require("mongoose");

const reelSchema = new mongoose.Schema(
{
  title: {
    type: String,
    required: true,
  },

  videoUrl: {
    type: String,
    required: true,
  },

  thumbnail: {
    type: String,
    required: true,
  },

  category: {
    type: String,
    default: "Drape & Styling",
  },

  description: {
    type: String,
    default: "",
  },

  duration: {
    type: String,
    default: "0:45",
  },

  views: {
    type: String,
    default: "18.5K",
  },

  likes: {
    type: Number,
    default: 1120,
  },

  sareeName: {
    type: String,
    default: "",
  },

  sareePrice: {
    type: Number,
    default: 0,
  },

  sareeImage: {
    type: String,
    default: "",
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

module.exports = mongoose.model(
  "Reel",
  reelSchema
);
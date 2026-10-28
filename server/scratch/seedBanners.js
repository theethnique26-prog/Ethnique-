const mongoose = require("mongoose");
const dotenv = require("dotenv");
dotenv.config();
const Banner = require("../models/Banner");

async function checkAndSeed() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB");

    const count = await Banner.countDocuments();
    console.log("Existing banners count:", count);

    if (count === 0) {
      console.log("Seeding initial banners...");
      await Banner.create([
        {
          title: "Diwali Grand Silk & Festive Collection",
          subtitle: "Authentic Paithani, Pure Banarasi & Kanjeevaram sarees curated for weddings and festive grandeur. Insured express delivery across Maharashtra.",
          badgeText: "✦ FESTIVE ATELIER OFFER • BY JAYANT SAREE CENTER ✦",
          imageUrl: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1600&q=80",
          buttonText: "Explore Festive Silks",
          buttonLink: "/products?search=silk",
          position: "Top",
          showOnHomepage: true,
          showOnProductsPage: true,
          active: true,
          priority: 10,
        },
        {
          title: "Maharashtra Express Courier Delivery",
          subtitle: "Every heirloom saree is authenticated and dispatched directly from our Chiplun atelier via Delhivery Express within 2-4 business days.",
          badgeText: "✦ SAFE & INSURED SHIPPING ACROSS MAHARASHTRA ✦",
          imageUrl: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=1600&q=80",
          buttonText: "View All Handlooms",
          buttonLink: "/products",
          position: "Middle",
          showOnHomepage: true,
          showOnProductsPage: true,
          active: true,
          priority: 5,
        },
      ]);
      console.log("Seeding complete!");
    } else {
      await Banner.updateMany(
        { showOnHomepage: { $exists: false } },
        { $set: { showOnHomepage: true, showOnProductsPage: true } }
      );
      console.log("Updated existing banners with defaults");
    }

    const currentBanners = await Banner.find();
    console.log("Current total banners:", currentBanners.length);
    process.exit(0);
  } catch (err) {
    console.error("Error:", err);
    process.exit(1);
  }
}

checkAndSeed();

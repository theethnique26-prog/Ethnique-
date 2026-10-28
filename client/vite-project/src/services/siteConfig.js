/**
 * Global Site Contact & Brand Configuration
 * Change your support email, WhatsApp number, or address here once,
 * and it will automatically reflect across the entire website.
 */

export const SITE_CONFIG = {
  brandName: "The Ethnique",
  parentCompany: "Jayant Saree Center",
  tagline: "Curated Handcrafted Sarees & Royal Heritage Weaves",

  // Support & Inquiries
  supportEmail: import.meta.env.VITE_SUPPORT_EMAIL || "support@theethnique.com",
  adminEmail: "theethnique26@gmail.com",
  phone: "+91 73870 20612",
  phoneRaw: "917387020612",
  whatsappUrl: "https://wa.me/917387020612",

  // Physical Store & Warehouse
  storeAddress: {
    line1: "Jayant Saree Center",
    line2: "Main Road, Kherdi",
    city: "Chiplun",
    district: "Ratnagiri",
    state: "Maharashtra",
    pincode: "415605",
    full: "Jayant Saree Center, Kherdi, Chiplun, Ratnagiri, Maharashtra 415605",
  },

  // Social Links
  social: {
    instagram: "https://instagram.com/theethnique",
    whatsapp: "https://wa.me/917387020612",
  },
};

export default SITE_CONFIG;

/**
 * Instant Catalog Cache & Stale-While-Revalidate Engine
 * Ensures products and homepage content render in 0.00ms even when the backend is sleeping or on cold start.
 */

export const DEFAULT_FALLBACK_PRODUCTS = [
  {
    _id: "6a492652d2023479666d8129",
    name: "Soft Handwoven Cotton Saree",
    price: 2499,
    priceINR: 2499,
    images: [
      "https://res.cloudinary.com/djs5fhvwd/image/upload/v1782967996/Copilot_20260506_155948_eqlcby.png",
      "https://res.cloudinary.com/djs5fhvwd/image/upload/v1782967943/Copilot_20260506_160116_mk5vtm.png"
    ],
    category: "Cotton Saree",
    description: "Elegant handwoven cotton saree crafted for everyday comfort and timeless style.",
    inStock: true,
    showOnHomepage: true
  },
  {
    _id: "6a4928c1d2023479666d8135",
    name: "Magenta & Gold Handcrafted Saree",
    price: 2499,
    priceINR: 2499,
    images: [
      "https://res.cloudinary.com/djs5fhvwd/image/upload/v1782968020/Copilot_20260506_162938_j2r6mp.png",
      "https://res.cloudinary.com/djs5fhvwd/image/upload/v1783179399/product4.2_kctngn.png"
    ],
    category: "Cotton Saree",
    description: "Rich magenta borders with authentic handwoven heritage motifs.",
    inStock: true,
    showOnHomepage: true
  },
  {
    _id: "6a49298cd2023479666d8137",
    name: "Mustard Yellow Silk Drape",
    price: 2499,
    priceINR: 2499,
    images: [
      "https://res.cloudinary.com/djs5fhvwd/image/upload/v1783179607/product7.1_iyiq4d.png",
      "https://res.cloudinary.com/djs5fhvwd/image/upload/v1783179620/product7.2_e2sq7u.png"
    ],
    category: "Silk",
    description: "Vibrant mustard drape embellished with exquisite festive Zari borders.",
    inStock: true,
    showOnHomepage: true
  },
  {
    _id: "6a4929e3d2023479666d8139",
    name: "Olive Green Festive Saree",
    price: 2499,
    priceINR: 2499,
    images: [
      "https://res.cloudinary.com/djs5fhvwd/image/upload/v1783179729/final_small_31019_2_qsp6j9.jpg",
      "https://res.cloudinary.com/djs5fhvwd/image/upload/v1783179739/final_small_31019_3_bffhqa.jpg"
    ],
    category: "Cotton Saree",
    description: "Royal olive green hue combined with traditional handloom border weaving.",
    inStock: true,
    showOnHomepage: true
  },
  {
    _id: "6a492a63d2023479666d813c",
    name: "Ivory White Heritage Saree",
    price: 2499,
    priceINR: 2499,
    images: [
      "https://res.cloudinary.com/djs5fhvwd/image/upload/v1783179827/product9.1_rrtnul.png",
      "https://res.cloudinary.com/djs5fhvwd/image/upload/v1783179836/product9.2_gak99t.png"
    ],
    category: "Cotton Saree",
    description: "Pure serene ivory white drape crafted for auspicious occasions.",
    inStock: true,
    showOnHomepage: true
  },
  {
    _id: "6a49da9194721e57d49db3cc",
    name: "Grey Cotton Artisanal Saree",
    price: 2499,
    priceINR: 2499,
    images: [
      "https://res.cloudinary.com/djs5fhvwd/image/upload/v1783224920/poroduct10.1_rnqfuz.png",
      "https://res.cloudinary.com/djs5fhvwd/image/upload/v1783224936/product10.2_hrgrvn.png"
    ],
    category: "Cotton Saree",
    description: "Subtle silver-grey tones woven with premium lightweight breathable yarns.",
    inStock: true,
    showOnHomepage: true
  }
];

export const getCachedProducts = () => {
  try {
    const raw = localStorage.getItem("ethnique_cached_products");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn("Error reading product cache:", err);
  }
  return DEFAULT_FALLBACK_PRODUCTS;
};

export const saveCachedProducts = (products) => {
  if (!Array.isArray(products) || products.length === 0) return;
  try {
    localStorage.setItem("ethnique_cached_products", JSON.stringify(products));
  } catch (err) {
    console.warn("Error saving product cache:", err);
  }
};

export const getCachedHomepage = () => {
  try {
    const raw = localStorage.getItem("ethnique_cached_homepage");
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn("Error reading homepage cache:", err);
  }
  return {
    heroTitle: "A Symphony of Heritage & Grace",
    heroHighlightWord: "Heritage",
    sareesSectionBadge: "Curated Atelier",
    sareesSectionTitle: "New Arrivals",
  };
};

export const saveCachedHomepage = (data) => {
  if (!data || typeof data !== "object") return;
  try {
    localStorage.setItem("ethnique_cached_homepage", JSON.stringify(data));
  } catch (err) {
    console.warn("Error saving homepage cache:", err);
  }
};


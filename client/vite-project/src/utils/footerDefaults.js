import { SITE_CONFIG } from "../services/siteConfig";

export const DEFAULT_FOOTER_SETTINGS = {
  brandDescription:
    "Crafting sacred bridal heirlooms, traditional Banarasi treasures, and breathable everyday handlooms since 1964.",
  socialLinks: [
    {
      platform: "facebook",
      label: "Facebook",
      url: "https://www.facebook.com/ethniquebyjayant",
    },
    {
      platform: "pinterest",
      label: "Pinterest",
      url: "https://www.pinterest.com/ethniquebyjayant",
    },
    {
      platform: "instagram",
      label: "Instagram",
      url: "https://www.instagram.com/ethniquebyjayant",
    },
    {
      platform: "youtube",
      label: "YouTube",
      url: "https://www.youtube.com/@ethniquebyjayant",
    },
  ],
  shopHeading: "Shop Collections",
  shopLinks: [
    { label: "All Collections", url: "/products" },
    { label: "Pure Cotton Sarees", url: "/products?cat=cotton" },
    { label: "Art Sarees", url: "/products?cat=art" },
    { label: "Designer Silk Edit", url: "/products?cat=silk" },
    { label: "Maheshwari Drapes", url: "/products?cat=maheshwari" },
    { label: "Video Lookbook", url: "/reels" },
  ],
  careHeading: "Customer Care",
  careLinks: [
    { label: "Heritage Story", url: "/about" },
    { label: "Contact & Concierge", url: "/contact" },
    { label: "Insured Shipping & Store Policy", url: "/shipping" },
    { label: "Privilege Rewards Club", url: "/loyalty" },
  ],
  atelierHeading: "Atelier",
  atelierSubheading: "Boutique Inquiries",
  supportEmail: SITE_CONFIG.supportEmail,
  phoneDisplay: `${SITE_CONFIG.phone} (WhatsApp Concierge)`,
  whatsappUrl: SITE_CONFIG.whatsappUrl,
  bottomLinks: [
    { label: "Shipping", url: "/shipping" },
    { label: "Returns", url: "/returns" },
    { label: "Privacy & Terms", url: "/contact" },
  ],
};

export const mergeFooterSettings = (incoming) => {
  if (!incoming || typeof incoming !== "object") {
    return DEFAULT_FOOTER_SETTINGS;
  }
  return {
    brandDescription:
      incoming.brandDescription || DEFAULT_FOOTER_SETTINGS.brandDescription,
    socialLinks: Array.isArray(incoming.socialLinks)
      ? incoming.socialLinks
      : DEFAULT_FOOTER_SETTINGS.socialLinks,
    shopHeading: incoming.shopHeading || DEFAULT_FOOTER_SETTINGS.shopHeading,
    shopLinks: Array.isArray(incoming.shopLinks)
      ? incoming.shopLinks
      : DEFAULT_FOOTER_SETTINGS.shopLinks,
    careHeading: incoming.careHeading || DEFAULT_FOOTER_SETTINGS.careHeading,
    careLinks: Array.isArray(incoming.careLinks)
      ? incoming.careLinks
      : DEFAULT_FOOTER_SETTINGS.careLinks,
    atelierHeading:
      incoming.atelierHeading || DEFAULT_FOOTER_SETTINGS.atelierHeading,
    atelierSubheading:
      incoming.atelierSubheading || DEFAULT_FOOTER_SETTINGS.atelierSubheading,
    supportEmail: incoming.supportEmail || DEFAULT_FOOTER_SETTINGS.supportEmail,
    phoneDisplay: incoming.phoneDisplay || DEFAULT_FOOTER_SETTINGS.phoneDisplay,
    whatsappUrl: incoming.whatsappUrl || DEFAULT_FOOTER_SETTINGS.whatsappUrl,
    bottomLinks: Array.isArray(incoming.bottomLinks)
      ? incoming.bottomLinks
      : DEFAULT_FOOTER_SETTINGS.bottomLinks,
  };
};

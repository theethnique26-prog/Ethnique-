const mongoose = require("mongoose");

const CATEGORY_CODE_MAP = [
  { match: /paithani/i, code: "PAI" },
  { match: /banarasi|banaras/i, code: "BAN" },
  { match: /kanjivaram|kanchipuram|kanchi/i, code: "KAN" },
  { match: /maheshwari/i, code: "MAH" },
  { match: /chanderi/i, code: "CHA" },
  { match: /mulmul|cotton/i, code: "COT" },
  { match: /tussar|tasar/i, code: "TUS" },
  { match: /organza/i, code: "ORG" },
  { match: /linen/i, code: "LIN" },
  { match: /georgette/i, code: "GEO" },
  { match: /chiffon/i, code: "CHI" },
  { match: /bridal/i, code: "BRD" },
  { match: /festive/i, code: "FST" },
  { match: /art\s*saree|art\s*silk/i, code: "ART" },
  { match: /silk/i, code: "SIL" },
  { match: /designer/i, code: "DES" },
  { match: /handloom/i, code: "HLM" },
  { match: /bandhani/i, code: "BND" },
  { match: /patola/i, code: "PAT" },
  { match: /nauvari/i, code: "NAU" },
];

/**
 * Resolves a short 3-letter saree category code from a category string,
 * SKU prefix, or product name.
 */
const resolveCategoryCodeFromText = (text = "") => {
  const clean = String(text || "").trim();
  if (!clean) return "";

  for (const rule of CATEGORY_CODE_MAP) {
    if (rule.match.test(clean)) return rule.code;
  }

  // Fallback: first 3 A-Z letters of the text
  const alpha = clean.toUpperCase().replace(/[^A-Z]/g, "");
  return alpha.length >= 3 ? alpha.slice(0, 3) : "";
};

/**
 * Extracts a 3-letter category code from an order's items array.
 * Checks item.category, populated item.product.category, item.name, and item.sku.
 */
const getCategoryCodeFromItems = async (items = []) => {
  if (!Array.isArray(items) || items.length === 0) return "SAR";

  const first = items[0] || {};
  const candidates = [
    first.category,
    first.product && typeof first.product === "object" ? first.product.category : "",
    first.name,
  ];

  for (const c of candidates) {
    const code = resolveCategoryCodeFromText(c);
    if (code) return code;
  }

  // Try SKU format like ETH-PAI-123456
  if (typeof first.sku === "string") {
    const skuMatch = first.sku.match(/^ETH-([A-Z]{2,5})-/i);
    if (skuMatch && skuMatch[1] && skuMatch[1].toUpperCase() !== "IMP") {
      return skuMatch[1].toUpperCase().slice(0, 3);
    }
  }

  // If product is just an ObjectId, look up its category in DB
  if (first.product && mongoose.isValidObjectId(first.product)) {
    try {
      const Product = mongoose.models.Product || require("../models/Product");
      const doc = await Product.findById(first.product).select("category name sku").lean();
      if (doc) {
        const fromDb =
          resolveCategoryCodeFromText(doc.category) ||
          resolveCategoryCodeFromText(doc.name);
        if (fromDb) return fromDb;
      }
    } catch {
      // Ignore lookup failures and fall back to SAR
    }
  }

  return "SAR";
};

/**
 * Finds the next safe sequential order number by inspecting the highest
 * trailing numeric sequence across existing orderId and invoiceNo values.
 */
const getNextOrderSequence = async (OrderModel) => {
  const existing = await OrderModel.find({}, { orderId: 1, invoiceNo: 1 }).lean();
  let maxSeq = 0;

  for (const doc of existing) {
    for (const val of [doc.orderId, doc.invoiceNo]) {
      if (typeof val === "string") {
        const match = val.match(/(\d+)$/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (Number.isFinite(num) && num > maxSeq) {
            maxSeq = num;
          }
        }
      }
    }
  }

  return maxSeq + 1;
};

/**
 * Generates clean year-independent identifiers:
 *   orderId:   ETH-<CAT>-0001   (e.g. ETH-COT-0001, ETH-PAI-0002)
 *   invoiceNo: ETH-INV-<CAT>-0001
 */
const generateOrderIdentifiers = async (OrderModel, items = [], forcedSeq = null) => {
  const categoryCode = await getCategoryCodeFromItems(items);
  const seq = forcedSeq !== null ? forcedSeq : await getNextOrderSequence(OrderModel);
  const padded = String(seq).padStart(4, "0");

  return {
    categoryCode,
    orderId: `ETH-${categoryCode}-${padded}`,
    invoiceNo: `ETH-INV-${categoryCode}-${padded}`,
  };
};

module.exports = {
  resolveCategoryCodeFromText,
  getCategoryCodeFromItems,
  getNextOrderSequence,
  generateOrderIdentifiers,
};

const mongoose = require("mongoose");
const dotenv = require("dotenv");
dotenv.config();
const Order = require("../models/Order");
const { generateOrderIdentifiers } = require("../utils/orderId");

/**
 * Migrates existing orders (e.g. ETH-2026-0001) to the year-independent
 * category-based format: ETH-<CAT>-0001 and ETH-INV-<CAT>-0001.
 *
 * Usage: node server/scratch/migrateOrderIds.js
 */
async function populateOrderIds() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB");

    const orders = await Order.find()
      .populate("items.product", "category name sku")
      .sort({ createdAt: 1 });
    console.log(`Found ${orders.length} orders`);

    for (let i = 0; i < orders.length; i++) {
      const order = orders[i];
      const seq = i + 1;

      // Preserve existing numeric suffix if already assigned (e.g. ETH-2026-0002 -> 2)
      const existingSeqMatch =
        typeof order.orderId === "string" && order.orderId.match(/(\d+)$/);
      const targetSeq = existingSeqMatch ? parseInt(existingSeqMatch[1], 10) : seq;

      const isLegacyYearFormat =
        typeof order.orderId === "string" && /^ETH-\d{4}-\d+$/i.test(order.orderId);
      const needsOrderId = !order.orderId || isLegacyYearFormat;
      const needsInvoice =
        !order.invoiceNo ||
        /^ETH-\d+$/i.test(order.invoiceNo) ||
        /^ETH-INV-\d+$/i.test(order.invoiceNo);

      if (needsOrderId || needsInvoice) {
        const generated = await generateOrderIdentifiers(Order, order.items, targetSeq);
        const updates = {};
        if (needsOrderId) updates.orderId = generated.orderId;
        if (needsInvoice) updates.invoiceNo = generated.invoiceNo;

        await Order.updateOne({ _id: order._id }, { $set: updates });
        console.log(
          `Updated ${order._id}: ${order.orderId || "(none)"} -> ${
            updates.orderId || order.orderId
          } | Invoice: ${order.invoiceNo || "(none)"} -> ${
            updates.invoiceNo || order.invoiceNo
          }`
        );
      }
    }

    console.log("Migration complete!");
    process.exit(0);
  } catch (err) {
    console.error("Migration error:", err);
    process.exit(1);
  }
}

populateOrderIds();

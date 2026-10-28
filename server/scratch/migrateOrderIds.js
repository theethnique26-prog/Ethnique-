const mongoose = require("mongoose");
const dotenv = require("dotenv");
dotenv.config();
const Order = require("../models/Order");

async function populateOrderIds() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB");

    const orders = await Order.find().sort({ createdAt: 1 });
    console.log(`Found ${orders.length} orders`);

    for (let i = 0; i < orders.length; i++) {
      const order = orders[i];
      let needsSave = false;
      const orderYear = new Date(order.createdAt || Date.now()).getFullYear();

      if (!order.orderId) {
        order.orderId = `ETH-${orderYear}-${String(i + 1).padStart(4, "0")}`;
        needsSave = true;
      }
      if (!order.invoiceNo) {
        order.invoiceNo = `ETH-INV-${String(i + 1).padStart(4, "0")}`;
        needsSave = true;
      }

      if (needsSave) {
        await order.save();
        console.log(`Updated Order ${order._id} -> ${order.orderId}`);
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

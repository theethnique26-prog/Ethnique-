import { getProductionShareableUrl } from "../services/apiConfig";

const resolveCourierName = (order) => {
  const name = (order?.shippingProvider || "").trim();
  return name || "Courier Partner";
};

const resolveTrackingUrl = (order) => {
  const custom = (order?.trackingUrl || "").trim();
  if (custom) return custom;
  const waybill = (order?.waybill || "").trim();
  const courier = resolveCourierName(order).toLowerCase();
  if (waybill && courier.includes("delhivery")) {
    return `https://www.delhivery.com/track/package/${encodeURIComponent(waybill)}`;
  }
  return "";
};

/**
 * Rich WhatsApp Notification Templates for Ethnique
 * Supports:
 * - confirm_request / placed: 1-tap Confirm or Cancel link
 * - confirmed: Order confirmed notice
 * - packed: Parcel packed with full order details + courier service + tracking ID
 * - shipped: Dispatched with courier service, tracking ID, and link
 * - out_for_delivery: Arriving today alert
 * - delivered: Feedback / Review request (+100 Privilege Points)
 * - cancelled: Cancellation notice with reason
 */
export const generateOrderWhatsAppMessage = (order, type = "status") => {
  if (!order) return "";

  const addr = order.shippingAddress || {};
  const name = addr.fullName || order.customer?.name || "Valued Patron";
  const orderRef =
    order.orderId ||
    (order._id ? `ETH-SAR-${order._id.slice(-4).toUpperCase()}` : "ETH-SAR");

  const itemsText =
    (order.items || [])
      .map((i) => {
        const qty = Number(i.quantity) || 1;
        const price = Number(i.price || 0);
        const skuPart = i.sku ? ` [${i.sku}]` : "";
        return `• ${i.name}${skuPart} — Qty: ${qty}${price > 0 ? ` (₹${(price * qty).toLocaleString("en-IN")})` : ""}`;
      })
      .join("\n") || "• Handcrafted Saree";

  const total = Number(order.totalAmount || 0).toLocaleString("en-IN");
  const address = [
    addr.addressLine1,
    addr.addressLine2,
    addr.city,
    addr.state,
    addr.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  const courierName = resolveCourierName(order);
  const waybill = (order.waybill || "").trim();
  const trackingUrl = resolveTrackingUrl(order);
  const paymentMode =
    order.paymentMethod === "COD" ? "Cash on Delivery" : "Prepaid Online";
  const tokenQuery = order.actionToken
    ? `&t=${encodeURIComponent(order.actionToken)}`
    : "";
  const feedbackUrl = getProductionShareableUrl(
    `/feedback?order=${order._id || orderRef}${tokenQuery}`
  );

  const courierBlock = [
    `🚚 *Courier Service:* ${courierName}`,
    waybill ? `🔖 *Tracking / AWB No:* ${waybill}` : null,
    trackingUrl ? `🔗 *Track Parcel:* ${trackingUrl}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  switch (type) {
    case "confirm_request":
    case "placed": {
      const orderIdStr = order._id || orderRef;
      const confirmUrl = getProductionShareableUrl(
        `/order-action/${orderIdStr}?action=confirm${tokenQuery}`
      );
      const cancelUrl = getProductionShareableUrl(
        `/order-action/${orderIdStr}?action=decline${tokenQuery}`
      );
      return `✨ *ETHNIQUE BY JAYANT SAREE CENTER* ✨\n\nHi ${name}! 🛍️ Thank you for shopping with us!\n\nYour order *#${orderRef}* has been received at our Chiplun atelier.\n\n📦 *Order Details:*\n${itemsText}\n\n💰 *Total Amount:* ₹${total} (${paymentMode})\n📍 *Delivery Address:* ${address || "As provided at checkout"}\n\n━━━━━━━━━━━━━━━━━━━━━━\n⚡ *ACTION REQUIRED: CONFIRM YOUR ORDER*\nTo proceed with quality inspection and packing, please choose below:\n\n👉 *TAP TO CONFIRM ORDER:*\n${confirmUrl}\n\n👉 *TAP TO CANCEL ORDER:*\n${cancelUrl}\n━━━━━━━━━━━━━━━━━━━━━━\n\nNeed assistance? Reply directly or contact our concierge at +91 73870 20612.\nhttps://www.theethnique.com`;
    }

    case "confirmed":
      return `✨ *ETHNIQUE BY JAYANT SAREE CENTER* ✨\n\nHi ${name}! 🛍️ Thank you for shopping with us!\n\nYour order *#${orderRef}* is *CONFIRMED* and is currently being hand-inspected and packed with care at our Chiplun atelier.\n\n📦 *Order Details:*\n${itemsText}\n\n💰 *Total Amount:* ₹${total} (${paymentMode})\n📍 *Delivery Address:* ${address || "As provided at checkout"}\n\nWe will send your parcel packed & courier details here on WhatsApp once ready for dispatch! ✨\n\nNeed assistance? Reply directly or contact our concierge at +91 73870 20612.\nhttps://www.theethnique.com`;

    case "packed":
      return `📦 *YOUR PARCEL IS PACKED & READY!* ✨\n\nHi ${name}! Your Ethnique order *#${orderRef}* has passed our quality inspection, been carefully packed in our signature keepsake packaging, and is ready for dispatch.\n\n🛍️ *Order Details:*\n${itemsText}\n\n💰 *Total Amount:* ₹${total} (${paymentMode})\n📍 *Delivery Address:* ${address || "As provided at checkout"}\n\n${courierBlock}\n\nWe will share any further delivery updates right here on WhatsApp.\n\nNeed help? Reply to this message or call +91 73870 20612.\n— *The Ethnique by Jayant Saree Center*`;

    case "shipped":
      return `🚚 *YOUR ETHNIQUE PARCEL IS DISPATCHED!* ✨\n\nHi ${name}, great news! Your order *#${orderRef}* has been handed over to our courier partner.\n\n${courierBlock}\n\n📦 *Order Details:*\n${itemsText}\n\n💰 *Total Amount:* ₹${total} (${paymentMode})\n📍 *Destination:* ${address || `${addr.city || "Maharashtra"}`}\n\nExpect delivery in 2–5 business days depending on your location. Keep an eye out for your royal drape! 💖\n\nWith love,\n*Ethnique by Jayant Saree Center* (+91 73870 20612)`;

    case "out_for_delivery":
      return `🛵 *ORDER ARRIVING TODAY!* ✨\n\nHi ${name}, your Ethnique saree (Order *#${orderRef}*) is *OUT FOR DELIVERY*!\n\n${courierBlock}\n📍 *Delivery Address:* ${address || "As provided at checkout"}\n${order.paymentMethod === "COD" ? `💵 *Amount to Pay (COD):* ₹${total}\n` : ""}\nPlease keep your phone reachable for seamless delivery. We hope you fall in love with your drape! 💖\n\n— *Ethnique Concierge* (+91 73870 20612)`;

    case "delivered":
      return `🎉 *ORDER DELIVERED!* ✨\n\nHi ${name}, your Ethnique order *#${orderRef}* has been successfully delivered!\n\nWe hope you cherish the craftsmanship, softness, and elegance of your drape as much as we loved curating it for you. ✨\n\n⭐ *HOW WAS YOUR DRAPE? SHARE YOUR FEEDBACK:*\nYour review helps our artisans and fellow patrons! Please tap below to share your experience:\n👉 ${feedbackUrl}\n\n👑 *Bonus Reward:*\nSharing your review unlocks *+100 Privilege Points* for your next order!\n\nWarm regards,\n*Jayant Saree Center & Ethnique Atelier* (+91 73870 20612)`;

    case "cancelled": {
      const reason =
        order.cancellationReason || "Cancelled by store administrator";
      return `⚠️ *ORDER CANCELLED - ETHNIQUE*\n\nHi ${name}, your order *#${orderRef}* has been cancelled.\n\n📝 *Reason:* ${reason}\n${
        order.paymentMethod !== "COD"
          ? "\n💳 Full refund has been initiated to your original payment method and will reflect in 3–5 business days.\n"
          : ""
      }\nIf you have any questions or would like styling assistance, please reply to this message or call our concierge at +91 73870 20612.`;
    }

    default:
      return `Hello ${name}! ✨ Greetings from Ethnique Concierge (+91 73870 20612).\n\nYour order *#${orderRef}* status is currently: *${order.orderStatus}*.\n\n📦 *Order Details:*\n${itemsText}\n\n💰 *Total:* ₹${total} (${paymentMode})\n${courierBlock}\n\nThank you for choosing Ethnique!`;
  }
};

export const getWhatsAppUrl = (phone, message) => {
  const cleanPhone = String(phone || "").replace(/\D/g, "").slice(-10);
  if (!cleanPhone) return null;
  return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(message)}`;
};

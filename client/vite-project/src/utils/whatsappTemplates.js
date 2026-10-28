import { getShareableUrl } from "../services/apiConfig";

/**
 * Savana-style Rich WhatsApp Notification Templates for Ethnique
 * Provides 1-click customer order tracking updates for:
 * - Order Placed / Confirmed
 * - Dispatched via Delhivery (with Live AWB Tracking Link)
 * - Out for Delivery / Arriving Today
 * - Order Delivered & Post-Delivery Review / Feedback Request
 * - Order Cancelled (with reason)
 */

export const generateOrderWhatsAppMessage = (order, type = "status") => {
  if (!order || !order.shippingAddress) return "";

  const name = order.shippingAddress.fullName || "Valued Patron";
  const orderRef = order.orderId || (order._id ? `ETH-2026-${order._id.slice(-4).toUpperCase()}` : "ETH-ORD");
  const itemsText = (order.items || [])
    .map((i) => `• ${i.name} (Qty: ${i.quantity || 1})`)
    .join("\n") || "Handcrafted Saree";
  const total = Number(order.totalAmount || 0).toLocaleString("en-IN");
  const address = [
    order.shippingAddress.addressLine1,
    order.shippingAddress.addressLine2,
    order.shippingAddress.city,
    order.shippingAddress.pincode,
  ]
    .filter(Boolean)
    .join(", ");
  const waybill = order.waybill || "";
  const trackingUrl = waybill
    ? `https://www.delhivery.com/track/package/${waybill}`
    : getShareableUrl("/profile");
  const paymentMode = order.paymentMethod === "COD" ? "Cash on Delivery" : "Prepaid Online";
  const feedbackUrl = getShareableUrl(`/feedback?order=${order._id || orderRef}`);

  switch (type) {
    case "confirm_request":
    case "placed":
      const orderIdStr = order._id || orderRef;
      const confirmUrl = getShareableUrl(`/order-action/${orderIdStr}?action=confirm`);
      const cancelUrl = getShareableUrl(`/order-action/${orderIdStr}?action=decline`);
      return `✨ *ETHNIQUE BY JAYANT SAREE CENTER* ✨\n\nHi ${name}! 🛍️ Thank you for shopping with us!\n\nYour order *#${orderRef}* has been received at our Chiplun atelier.\n\n📦 *Item(s):*\n${itemsText}\n\n💰 *Total Amount:* ₹${total} (${paymentMode})\n📍 *Delivery Address:* ${address}\n\n━━━━━━━━━━━━━━━━━━━━━━\n⚡ *ACTION REQUIRED: CONFIRM YOUR ORDER*\nTo proceed with ceremonial handloom inspection and express dispatch via *Delhivery*, please choose below:\n\n👉 *TAP TO CONFIRM ORDER:*\n${confirmUrl}\n\n👉 *TAP TO CANCEL ORDER:*\n${cancelUrl}\n━━━━━━━━━━━━━━━━━━━━━━\n\nNeed assistance? Reply directly to this message or contact our concierge at +91 73870 20612.\nhttps://www.theethnique.com`;

    case "confirmed":
      return `✨ *ETHNIQUE BY JAYANT SAREE CENTER* ✨\n\nHi ${name}! 🛍️ Thank you for shopping with us!\n\nYour order *#${orderRef}* is *CONFIRMED* and is currently being hand-inspected and packed with care at our Chiplun atelier.\n\n📦 *Item(s):*\n${itemsText}\n\n💰 *Total Amount:* ₹${total} (${paymentMode})\n📍 *Delivery Address:* ${address}\n\nWe will share your Delhivery live courier tracking link as soon as your parcel is dispatched! ✨\n\nNeed assistance? Reply to this message or contact our concierge at +91 73870 20612.\nhttps://www.theethnique.com`;

    case "shipped":
      return `🚚 *YOUR ETHNIQUE DRAPE IS ON ITS WAY!* ✨\n\nHi ${name}, great news! Your order *#${orderRef}* has been handed over to *Delhivery Surface Express*.\n\n🔖 *Delhivery Tracking AWB:* ${waybill || "Assigned"}\n📦 *Carrier:* Delhivery Surface Express B2C\n📍 *Destination:* ${order.shippingAddress.city || "Chiplun"}, PIN ${order.shippingAddress.pincode || ""}\n\n🔗 *Track Your Parcel Live on Delhivery:*\n${trackingUrl}\n\nExpect delivery in 2-4 business days. Keep an eye out for your royal drape! 💖\n\nWith love,\n*Ethnique by Jayant Saree Center* (+91 73870 20612)`;

    case "out_for_delivery":
      return `🛵 *ORDER ARRIVING TODAY!* ✨\n\nHi ${name}, your Ethnique designer saree (Order *#${orderRef}*) is *OUT FOR DELIVERY* via Delhivery!\n\n📦 The delivery executive will arrive today at:\n📍 ${address}\n\n🔖 *Tracking AWB:* ${waybill || "Assigned"}\n🔗 *Live Track:* ${trackingUrl}\n\nPlease keep your phone reachable. We hope you fall in love with your drape! 💖\n\n— *Ethnique Concierge* (+91 73870 20612)`;

    case "delivered":
      return `🎉 *ORDER DELIVERED!* ✨\n\nHi ${name}, your Ethnique order *#${orderRef}* has been successfully delivered!\n\nWe hope you cherish the craftsmanship, softness, and elegance of your drape as much as we loved weaving it for you. ✨\n\n⭐ *HOW WAS YOUR DRAPE? SHARE YOUR REVIEW:*\nYour feedback guides our master weavers! Please tap the link below to share your experience:\n👉 ${feedbackUrl}\n\n👑 *Bonus Reward:*\nSharing your review unlocks *+100 Privilege Points* for your next order!\n\nWarm regards,\n*Jayant Saree Center & Ethnique Atelier* (+91 73870 20612)`;

    case "cancelled":
      const reason = order.cancellationReason || "Cancelled by store administrator";
      return `⚠️ *ORDER CANCELLED - ETHNIQUE*\n\nHi ${name}, your order *#${orderRef}* has been cancelled.\n\n📝 *Reason:* ${reason}\n${
        order.paymentMethod !== "COD"
          ? "\n💳 Full refund has been initiated to your original payment method and will reflect in 3-5 business days.\n"
          : ""
      }\nIf you have any questions or would like styling assistance, please reply to this message or call our concierge at +91 73870 20612.`;

    default:
      return `Hello ${name}! ✨ Greetings from Ethnique Concierge (+91 73870 20612).\n\nYour order #${orderRef} status is currently: *${order.orderStatus}*.\nTotal: ₹${total} (${paymentMode})\n\nThank you for choosing Ethnique!`;
  }
};

export const getWhatsAppUrl = (phone, message) => {
  const cleanPhone = String(phone || "").replace(/\D/g, "").slice(-10);
  if (!cleanPhone) return null;
  return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(message)}`;
};

const nodemailer = require("nodemailer");
const { escapeHtml, isSafeUrl } = require("./security");

/**
 * Parses date ("YYYY-MM-DD") and timeSlot ("11:00 AM" / "01:30 PM") in IST (UTC+5:30)
 * to UTC date strings for Google Calendar and iCal format: YYYYMMDDTHHmmssZ
 */
const parseSlotToUTC = (dateStr, timeSlot) => {
  try {
    const [year, month, day] = dateStr.split("-").map(Number);
    const match = timeSlot.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!match) return null;

    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const period = match[3].toUpperCase();
    if (period === "PM" && hours !== 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;

    // IST is UTC+5:30 -> subtract 5h 30m
    const istDate = new Date(Date.UTC(year, month - 1, day, hours, minutes));
    const utcStart = new Date(istDate.getTime() - (5 * 60 + 30) * 60 * 1000);
    const utcEnd = new Date(utcStart.getTime() + 45 * 60 * 1000); // 45-min appointment

    const toCalString = (d) =>
      d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

    return {
      startStr: toCalString(utcStart),
      endStr: toCalString(utcEnd),
    };
  } catch (err) {
    console.error("Error parsing slot for calendar:", err);
    return null;
  }
};

/**
 * Builds direct Google Calendar reservation URL
 */
const buildGoogleCalendarUrl = (appointment) => {
  const {
    bookingRef,
    clientName,
    clientPhone,
    clientEmail,
    sessionType,
    consultationFocus,
    date,
    timeSlot,
    notes,
  } = appointment;

  const slotUTC = parseSlotToUTC(date, timeSlot);
  const datesParam = slotUTC ? `${slotUTC.startStr}/${slotUTC.endStr}` : "";

  const title = `👑 VIP Saree Consultation: ${clientName} (${bookingRef})`;
  const details = [
    `✨ Ethnique VIP Saree Consultation`,
    `Reference: ${bookingRef}`,
    `Client: ${clientName}`,
    `Phone: +91 ${clientPhone}`,
    `Email: ${clientEmail}`,
    `Session: ${sessionType}`,
    `Focus: ${consultationFocus}`,
    notes ? `Requirements: "${notes}"` : ``,
    `---`,
    `Manage booking in Ethnique Admin: ${(process.env.CLIENT_URL || "https://www.theethnique.com").replace(/\/+$/, "")}/admin/appointments`,
  ]
    .filter(Boolean)
    .join("\n");

  const location =
    sessionType === "In-Store Private Styling"
      ? "Jayant Saree Center Flagship Store, Main Market, India"
      : `WhatsApp Video Call (+91 73870 20612 / +91 ${clientPhone})`;

  const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    title
  )}&dates=${datesParam}&details=${encodeURIComponent(
    details
  )}&location=${encodeURIComponent(location)}`;

  return url;
};

/**
 * Builds RFC 5545 standard .ics file content for blocking Outlook / Apple / Google Calendar
 */
const buildIcsContent = (appointment) => {
  const {
    bookingRef,
    clientName,
    clientPhone,
    sessionType,
    consultationFocus,
    date,
    timeSlot,
    notes,
  } = appointment;

  const slotUTC = parseSlotToUTC(date, timeSlot);
  const startStr = slotUTC?.startStr || "20260910T053000Z";
  const endStr = slotUTC?.endStr || "20260910T061500Z";

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ethnique//VIP Saree Consultation//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${bookingRef}@ethnique.internal`,
    `DTSTAMP:${startStr}`,
    `DTSTART:${startStr}`,
    `DTEND:${endStr}`,
    `SUMMARY:👑 VIP Consultation - ${clientName} (${bookingRef})`,
    `DESCRIPTION:Client: ${clientName}\\nPhone: +91 ${clientPhone}\\nSession: ${sessionType}\\nFocus: ${consultationFocus}\\nNotes: ${notes || "None"}`,
    `LOCATION:${sessionType === "In-Store Private Styling" ? "Jayant Saree Center Flagship Store" : "WhatsApp Video Call (+91 73870 20612)"}`,
    "STATUS:CONFIRMED",
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Reminder: Upcoming Ethnique VIP Consultation in 15 minutes",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
};

/**
 * Creates and returns Nodemailer transporter if valid credentials exist
 */
const getTransporter = () => {
  const emailUser = (process.env.EMAIL_USER || "").trim();
  const emailPass = (process.env.EMAIL_PASS || "").trim();

  // If missing or using placeholder
  if (!emailUser || !emailPass || emailPass === "your_16_letter_gmail_app_password") {
    return null;
  }

  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: emailUser,
        pass: emailPass,
      },
    });
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: emailUser,
      pass: emailPass,
    },
  });
};

/**
 * Resolves full customer and order details, fetching customer info from User model if needed
 */
const resolveOrderData = async (order) => {
  let customerEmail = order.customer?.email || order.shippingAddress?.email || "";
  let customerName = order.shippingAddress?.fullName || order.customer?.name || "Valued Customer";
  let customerPhone = order.shippingAddress?.phone || order.customer?.phone || "";

  // If customer is just an ObjectId or lacks email/name, look up in database
  if ((!customerEmail || !customerName) && order.customer) {
    try {
      const User = require("../models/User");
      const userId = order.customer._id || order.customer;
      const userDoc = await User.findById(userId).select("name email phone");
      if (userDoc) {
        customerEmail = customerEmail || userDoc.email || "";
        customerName = customerName === "Valued Customer" ? (userDoc.name || customerName) : customerName;
        customerPhone = customerPhone || userDoc.phone || "";
      }
    } catch {
      // Continue with available data
    }
  }

  const orderShortId =
    order.orderId ||
    (order._id
      ? `ETH-SAR-${order._id.toString().slice(-4).toUpperCase()}`
      : `ETH-SAR-${Date.now().toString().slice(-4)}`);

  const clientUrl = (process.env.CLIENT_URL || "https://www.theethnique.com").replace(/\/+$/, "");
  const adminEmail = process.env.ADMIN_EMAIL || "theethnique26@gmail.com";

  return {
    orderShortId,
    customerName,
    customerEmail,
    customerPhone,
    clientUrl,
    adminEmail,
    totalAmount: order.totalAmount || 0,
    subtotal: order.subtotal || order.totalAmount || 0,
    shippingCharge: order.shippingCharge || 0,
    discount: order.discount || 0,
    paymentMethod: order.paymentMethod || "COD",
    paymentStatus: order.paymentStatus || "Pending",
    orderStatus: order.orderStatus || "Pending",
    waybill: order.waybill || "",
    shippingProvider: order.shippingProvider || "Delhivery",
    items: order.items || [],
    shippingAddress: order.shippingAddress || {},
    invoiceNo: order.invoiceNo || `ETH-INV-SAR-${order._id ? order._id.toString().slice(-4).toUpperCase() : "0001"}`,
    cancellationReason: order.cancellationReason || "",
    notes: order.notes || "",
  };
};

/**
 * Builds HTML table for order items
 */
const buildItemsHtml = (items) => {
  if (!items || items.length === 0) {
    return `<tr><td colspan="2" style="padding: 10px; color: #777;">No item details available</td></tr>`;
  }

  return items
    .map(
      (item) => `
      <tr>
        <td style="padding: 12px 0; border-bottom: 1px solid #E8DFD3;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              ${
                item.image && isSafeUrl(item.image, { allowRelative: false })
                  ? `<td style="width: 58px; vertical-align: top; padding-right: 12px;">
                      <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" width="54" height="54" style="border-radius: 8px; object-fit: cover; border: 1px solid #D4B483; display: block;" />
                    </td>`
                  : ""
              }
              <td style="vertical-align: middle;">
                <div style="font-weight: bold; color: #2B2523; font-size: 13px; line-height: 1.4;">${escapeHtml(item.name)}</div>
                ${item.sku ? `<div style="font-size: 11px; color: #8C2F4D; font-family: monospace; margin-top: 2px;">SKU: ${escapeHtml(item.sku)}</div>` : ""}
                <div style="font-size: 12px; color: #666; margin-top: 2px;">Qty: <strong>${Number(item.quantity) || 1}</strong> &times; ₹${Number(item.price || 0).toLocaleString("en-IN")}</div>
              </td>
            </tr>
          </table>
        </td>
        <td style="padding: 12px 0; border-bottom: 1px solid #E8DFD3; text-align: right; vertical-align: middle; font-weight: bold; color: #6D1830; font-size: 14px; white-space: nowrap;">
          ₹${((item.price || 0) * (item.quantity || 1)).toLocaleString("en-IN")}
        </td>
      </tr>
    `
    )
    .join("");
};

/**
 * Builds HTML representation of shipping address
 */
const buildAddressHtml = (addr) => {
  if (!addr || !addr.fullName) {
    return `<span style="color: #888;">Delivery address provided at checkout</span>`;
  }
  return `
    <strong>${escapeHtml(addr.fullName)}</strong><br/>
    ${escapeHtml(addr.addressLine1 || "")}${addr.addressLine2 ? `<br/>${escapeHtml(addr.addressLine2)}` : ""}<br/>
    ${escapeHtml(addr.city || "")}, ${escapeHtml(addr.state || "")} - <strong>${escapeHtml(addr.pincode || "")}</strong><br/>
    ${addr.country ? `${escapeHtml(addr.country)}<br/>` : ""}
    ${addr.phone ? `Phone: <strong>+91 ${escapeHtml(addr.phone)}</strong>` : ""}
  `;
};

/**
 * Status visual configurations, badges and descriptions
 */
const STATUS_CONFIGS = {
  Pending: {
    color: "#D97706",
    bgColor: "#FEF3C7",
    borderColor: "#F59E0B",
    icon: "🛍️",
    label: "Order Placed",
    clientTitle: "We Have Received Your Order!",
    clientSubtitle: "Thank you for choosing Ethnique by Jayant Saree Center.",
    clientMessage:
      "Your order has been logged into our boutique system. Our master weavers and artisans at our Chiplun atelier have initiated fabric review and item allocation.",
    adminTitle: "New Order Placed",
    adminMessage:
      "A new customer order has been placed in the store. Please inspect stock availability and prepare for packaging.",
  },
  Confirmed: {
    color: "#059669",
    bgColor: "#D1FAE5",
    borderColor: "#10B981",
    icon: "✨",
    label: "Order Confirmed",
    clientTitle: "Your Order is Confirmed!",
    clientSubtitle: "Our artisans are now preparing your drape with care.",
    clientMessage:
      "Your order has been officially verified and confirmed! Our team has allocated your pure fabric saree for multi-point quality inspection and signature packaging.",
    adminTitle: "Order Confirmed & Approved",
    adminMessage:
      "Order has been confirmed. Proceed with final inspection, luxury packaging, and Delhivery courier booking.",
  },
  Packed: {
    color: "#2563EB",
    bgColor: "#DBEAFE",
    borderColor: "#3B82F6",
    icon: "📦",
    label: "Packed & Inspected",
    clientTitle: "Your Saree is Beautifully Packed!",
    clientSubtitle: "Protected in our signature luxury keepsake box.",
    clientMessage:
      "Your saree has passed quality inspection, has been steam-finished, and is sealed inside our signature protective keepsake packaging. It is now awaiting courier pickup.",
    adminTitle: "Order Packed & Ready",
    adminMessage:
      "Order has been boxed and labeled. Ready for Delhivery logistics courier pickup scan.",
  },
  Shipped: {
    color: "#4F46E5",
    bgColor: "#E0E7FF",
    borderColor: "#6366F1",
    icon: "🚚",
    label: "Dispatched & Shipped",
    clientTitle: "Your Order Has Shipped!",
    clientSubtitle: "Handed over to Delhivery Surface Express for safe transit.",
    clientMessage:
      "Exciting news! Your package has been dispatched via Delhivery Surface Express. It is on its way to your city with insured courier transit.",
    adminTitle: "Shipment Dispatched",
    adminMessage:
      "Order has been dispatched. AWB waybill tracking has been linked.",
  },
  "In Transit": {
    color: "#7C3AED",
    bgColor: "#EDE9FE",
    borderColor: "#8B5CF6",
    icon: "🛣️",
    label: "In Transit",
    clientTitle: "Your Package is In Transit",
    clientSubtitle: "Moving smoothly between transit hubs to your local center.",
    clientMessage:
      "Your shipment is currently in active transit between distribution hubs. It will arrive at your nearest local delivery hub shortly.",
    adminTitle: "Shipment In Transit",
    adminMessage:
      "Package is in transit between Delhivery sorting facilities.",
  },
  "Out for Delivery": {
    color: "#0284C7",
    bgColor: "#E0F2FE",
    borderColor: "#38BDF8",
    icon: "🛵",
    label: "Out for Delivery Today",
    clientTitle: "Out for Delivery Today!",
    clientSubtitle: "Your package will arrive at your doorstep today.",
    clientMessage:
      "Great news! Your Ethnique order is in the hands of the local delivery executive and is out for delivery today. Please keep your mobile reachable for seamless delivery.",
    adminTitle: "Order Out for Delivery",
    adminMessage:
      "Delhivery courier rider is out for delivery to the recipient today.",
  },
  Delivered: {
    color: "#16A34A",
    bgColor: "#DCFCE7",
    borderColor: "#22C55E",
    icon: "🎉",
    label: "Delivered Successfully",
    clientTitle: "Delivered With Love!",
    clientSubtitle: "May your handcrafted drape bring elegance to your celebrations.",
    clientMessage:
      "Your Ethnique package has been successfully delivered! We hope you love the weave, rich borders, and fabric feel. We would love to hear your feedback on your experience.",
    adminTitle: "Order Delivered",
    adminMessage:
      "Package was successfully delivered to the customer.",
  },
  Cancelled: {
    color: "#DC2626",
    bgColor: "#FEE2E2",
    borderColor: "#EF4444",
    icon: "⚠️",
    label: "Order Cancelled",
    clientTitle: "Order Cancellation Notice",
    clientSubtitle: "Update regarding your Ethnique order.",
    clientMessage:
      "We are writing to notify you that your order has been cancelled.",
    adminTitle: "Order Cancelled",
    adminMessage:
      "Order has been marked as Cancelled in the system.",
  },
};

/**
 * Builds visual progress stepper HTML for client email
 */
const buildStepperHtml = (currentStatus) => {
  const steps = ["Pending", "Confirmed", "Packed", "Shipped", "Delivered"];
  const statusMap = {
    Pending: 0,
    Confirmed: 1,
    Packed: 2,
    Shipped: 3,
    "In Transit": 3,
    "Out for Delivery": 3,
    Delivered: 4,
    Cancelled: -1,
  };

  const currentIndex = statusMap[currentStatus] !== undefined ? statusMap[currentStatus] : 0;
  if (currentStatus === "Cancelled") {
    return "";
  }

  const stepLabels = ["Placed", "Confirmed", "Packed", "Shipped", "Delivered"];

  const stepsHtml = stepLabels
    .map((lbl, idx) => {
      const isDone = idx <= currentIndex;
      const isCurrent = idx === currentIndex;
      return `
        <td style="text-align: center; width: 20%; padding: 0 2px;">
          <div style="width: 24px; height: 24px; border-radius: 50%; margin: 0 auto; background: ${
            isDone ? "#6D1830" : "#E8DFD3"
          }; color: ${isDone ? "#FAF6F0" : "#888"}; font-size: 11px; line-height: 24px; font-weight: bold; text-align: center; ${
        isCurrent ? "box-shadow: 0 0 0 3px #E5C583;" : ""
      }">
            ${isDone ? "&#10003;" : idx + 1}
          </div>
          <div style="font-size: 10px; margin-top: 4px; font-weight: ${
            isCurrent ? "bold" : "normal"
          }; color: ${isCurrent ? "#6D1830" : isDone ? "#2B2523" : "#999"}; text-transform: uppercase; letter-spacing: 0.5px;">
            ${lbl}
          </div>
        </td>
      `;
    })
    .join("");

  return `
    <div style="background: #FFFFFF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 14px 10px; margin-bottom: 20px;">
      <table style="width: 100%; border-collapse: collapse;">
        <tr>${stepsHtml}</tr>
      </table>
    </div>
  `;
};

/**
 * Sends Email notification to Admin and Client with Calendar invite (.ics & Google Calendar link)
 */
const sendAppointmentNotification = async (appointment) => {
  const adminEmail = process.env.ADMIN_EMAIL || "theethnique26@gmail.com";
  const googleCalUrl = buildGoogleCalendarUrl(appointment);
  const icsContent = buildIcsContent(appointment);

  console.log(`\n=============================================================`);
  console.log(`[APPOINTMENT EMAIL NOTIFICATION ALERT]`);
  console.log(`To Admin: ${adminEmail}`);
  console.log(`Booking Ref: ${appointment.bookingRef}`);
  console.log(`Client: ${appointment.clientName} (+91 ${appointment.clientPhone})`);
  console.log(`Slot: ${appointment.date} @ ${appointment.timeSlot} (${appointment.sessionType})`);
  console.log(`=============================================================\n`);

  const transporter = getTransporter();
  const emailUser = process.env.EMAIL_USER;

  if (!transporter) {
    console.log(
      `[SIMULATION NOTE]: Live SMTP (EMAIL_PASS) not yet active. Appointment notification logged for Admin (${adminEmail}).`
    );
    return { sent: false, reason: "Missing valid EMAIL_PASS in .env", googleCalUrl };
  }

  try {
    const htmlContent = `
      <div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; background: #FAF6F0; border: 1px solid #D4B483; border-radius: 16px; overflow: hidden; color: #2B2523;">
        <div style="background: linear-gradient(135deg, #6D1830, #8C2F4D); padding: 24px; text-align: center; color: #FAF6F0;">
          <h1 style="margin: 0; font-size: 24px; letter-spacing: 2px;">ETHNIQUE</h1>
          <p style="margin: 4px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 3px; color: #E5C583;">By Jayant Saree Center &bull; Private Client Concierge</p>
        </div>

        <div style="padding: 28px;">
          <div style="display: inline-block; background: #D4B48320; border: 1px solid #D4B483; color: #8C2F4D; padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px;">
            👑 New VIP Consultation Reserved
          </div>
          <h2 style="margin: 0 0 16px; font-size: 20px; color: #6D1830;">A new client has reserved a consultation session!</h2>

          <div style="background: #FFFFFF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 18px; margin-bottom: 20px;">
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <tr>
                <td style="padding: 6px 0; color: #888;">Booking Reference:</td>
                <td style="padding: 6px 0; font-weight: bold; color: #6D1830; font-family: monospace; font-size: 14px;">${escapeHtml(appointment.bookingRef)}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #888;">Client Name:</td>
                <td style="padding: 6px 0; font-weight: bold;">${escapeHtml(appointment.clientName)}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #888;">Mobile (WhatsApp):</td>
                <td style="padding: 6px 0; font-weight: bold;">+91 ${escapeHtml(appointment.clientPhone)}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #888;">Email Address:</td>
                <td style="padding: 6px 0;">${escapeHtml(appointment.clientEmail || "Not provided")}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #888;">Session Format:</td>
                <td style="padding: 6px 0; font-weight: bold;">${escapeHtml(appointment.sessionType)}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #888;">Scheduled Date:</td>
                <td style="padding: 6px 0; font-weight: bold;">${escapeHtml(appointment.date)}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #888;">Time Slot:</td>
                <td style="padding: 6px 0; font-weight: bold; color: #8C2F4D;">${escapeHtml(appointment.timeSlot)} (IST)</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #888;">Focus:</td>
                <td style="padding: 6px 0;">${escapeHtml(appointment.consultationFocus || "Bridal / Trousseau")}</td>
              </tr>
            </table>
          </div>

          <div style="text-align: center; margin-top: 24px;">
            <a href="${googleCalUrl}" target="_blank" style="display: inline-block; background: #6D1830; color: #FAF6F0; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; margin-right: 8px;">
              📅 Block in Google Calendar
            </a>
            <a href="https://wa.me/91${appointment.clientPhone.replace(/\D/g, "").slice(-10)}" target="_blank" style="display: inline-block; background: #059669; color: #FFFFFF; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px;">
              💬 WhatsApp Client
            </a>
          </div>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"Ethnique Concierge" <${emailUser}>`,
      to: adminEmail,
      subject: `👑 New VIP Consultation: ${appointment.clientName} (${appointment.date} @ ${appointment.timeSlot})`,
      html: htmlContent,
      icalEvent: {
        filename: `consultation_${appointment.bookingRef}.ics`,
        method: "REQUEST",
        content: icsContent,
      },
    });

    console.log(`[EMAIL SENT]: Successfully delivered appointment email to Admin (${adminEmail})`);

    // If client has real email, send client copy
    if (appointment.clientEmail && appointment.clientEmail.includes("@") && !appointment.clientEmail.endsWith("@ethnique.client")) {
      await transporter.sendMail({
        from: `"Ethnique Concierge" <${emailUser}>`,
        to: appointment.clientEmail,
        subject: `✨ Your Ethnique Saree Consultation is Confirmed (${appointment.date} @ ${appointment.timeSlot})`,
        html: htmlContent,
        icalEvent: {
          filename: `ethnique_consultation_${appointment.bookingRef}.ics`,
          method: "REQUEST",
          content: icsContent,
        },
      });
      console.log(`[EMAIL SENT]: Successfully delivered appointment email to Client (${appointment.clientEmail})`);
    }

    return { sent: true, googleCalUrl };
  } catch (emailErr) {
    console.error("[APPOINTMENT EMAIL ERROR]:", emailErr.message);
    return { sent: false, error: emailErr.message, googleCalUrl };
  }
};

/**
 * Sends Order Placement Notifications to Admin and Client
 */
const sendOrderPlacedNotifications = async (order) => {
  const data = await resolveOrderData(order);
  const {
    orderShortId,
    customerName,
    customerEmail,
    customerPhone,
    clientUrl,
    adminEmail,
    totalAmount,
    paymentMethod,
    paymentStatus,
    items,
    shippingAddress,
    invoiceNo,
    notes,
  } = data;

  console.log(`\n=============================================================`);
  console.log(`[ORDER NOTIFICATION DISPATCH - ORDER PLACED]`);
  console.log(`Order ID: #${orderShortId} (Invoice: ${invoiceNo})`);
  console.log(`To Admin: ${adminEmail}`);
  console.log(`To Customer: ${customerEmail || "No email provided"} (${customerName}, ${customerPhone})`);
  console.log(`Total: ₹${Number(totalAmount).toLocaleString("en-IN")} (${paymentMethod} - ${paymentStatus})`);
  console.log(`Items: ${items.length} product(s)`);
  console.log(`Destination: ${shippingAddress?.city || "N/A"}, PIN ${shippingAddress?.pincode || "N/A"}`);
  console.log(`=============================================================\n`);

  const transporter = getTransporter();
  const emailUser = process.env.EMAIL_USER;

  if (!transporter) {
    console.log(
      `[SIMULATION NOTE]: Live SMTP credentials (EMAIL_PASS) not set or using placeholder. Logged order placed emails for Admin (${adminEmail}) and Client (${customerEmail || "N/A"}).`
    );
    return {
      sent: false,
      simulated: true,
      reason: "Missing EMAIL_PASS in server/.env",
      adminEmail,
      customerEmail,
    };
  }

  const itemsTableHtml = buildItemsHtml(items);
  const addressTextHtml = buildAddressHtml(shippingAddress);
  const stepperHtml = buildStepperHtml("Pending");

  // 1. ADMIN NOTIFICATION EMAIL
  const adminHtml = `
    <div style="font-family: Georgia, serif; max-width: 620px; margin: 0 auto; background: #FAF6F0; border: 1px solid #D4B483; border-radius: 16px; overflow: hidden; color: #2B2523;">
      <div style="background: linear-gradient(135deg, #6D1830, #8C2F4D); padding: 24px; text-align: center; color: #FAF6F0;">
        <h1 style="margin: 0; font-size: 24px; letter-spacing: 2px;">ETHNIQUE</h1>
        <p style="margin: 4px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 3px; color: #E5C583;">Admin Order Management Alert</p>
      </div>

      <div style="padding: 24px;">
        <div style="background: #FEF3C7; border: 1px solid #F59E0B; color: #92400E; padding: 6px 14px; border-radius: 20px; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; display: inline-block; margin-bottom: 12px;">
          🛍️ New Order Received #${orderShortId}
        </div>

        <h2 style="margin: 0 0 16px; color: #6D1830; font-size: 20px;">
          New Order from ${escapeHtml(customerName)} (₹${Number(totalAmount).toLocaleString("en-IN")})
        </h2>

        <div style="background: #FFFFFF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <tr><td style="color: #666; padding: 4px 0; width: 140px;">Order ID:</td><td style="font-weight: bold; font-family: monospace; color: #6D1830;">${escapeHtml(orderShortId)}</td></tr>
            <tr><td style="color: #666; padding: 4px 0;">Tax Invoice No:</td><td style="font-weight: bold; font-family: monospace;">${escapeHtml(invoiceNo)}</td></tr>
            <tr><td style="color: #666; padding: 4px 0;">Customer Name:</td><td style="font-weight: bold;">${escapeHtml(customerName)}</td></tr>
            <tr><td style="color: #666; padding: 4px 0;">Contact Phone:</td><td><a href="tel:+91${encodeURIComponent(String(customerPhone || "").replace(/\D/g, ""))}" style="color: #6D1830; font-weight: bold; text-decoration: none;">+91 ${escapeHtml(customerPhone)}</a></td></tr>
            <tr><td style="color: #666; padding: 4px 0;">Customer Email:</td><td>${escapeHtml(customerEmail || "Not provided")}</td></tr>
            <tr><td style="color: #666; padding: 4px 0;">Payment:</td><td><strong style="color: ${paymentStatus === "Paid" ? "#059669" : "#D97706"};">${escapeHtml(paymentMethod)} &bull; ${escapeHtml(paymentStatus)}</strong></td></tr>
            ${notes ? `<tr><td style="color: #666; padding: 4px 0;">Notes / Ref:</td><td style="font-family: monospace; font-size: 11px;">${escapeHtml(notes)}</td></tr>` : ""}
          </table>
        </div>

        <div style="background: #FFFFFF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
          <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #8C2F4D; display: block; margin-bottom: 8px;">Delivery Destination:</strong>
          <div style="font-size: 13px; line-height: 1.5; color: #444;">${addressTextHtml}</div>
        </div>

        <div style="background: #FFFFFF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
          <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #8C2F4D; display: block; margin-bottom: 8px;">Purchased Ensemble:</strong>
          <table style="width: 100%; border-collapse: collapse;">
            ${itemsTableHtml}
          </table>
          <div style="text-align: right; margin-top: 14px; font-size: 14px; border-top: 1px solid #E8DFD3; padding-top: 10px;">
            <strong>Total Order Value: <span style="color: #6D1830; font-size: 17px;">₹${Number(totalAmount).toLocaleString("en-IN")}</span></strong>
          </div>
        </div>

        <div style="text-align: center; margin-top: 24px;">
          <a href="${clientUrl}/admin/orders" target="_blank" style="display: inline-block; background: #6D1830; color: #FAF6F0; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; margin-right: 8px;">
            Manage in Admin Console &rarr;
          </a>
          ${customerPhone ? `
            <a href="https://wa.me/91${customerPhone.replace(/\D/g, "").slice(-10)}" target="_blank" style="display: inline-block; background: #059669; color: #FFFFFF; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px;">
              💬 WhatsApp Client
            </a>
          ` : ""}
        </div>
      </div>
    </div>
  `;

  // 2. CLIENT ORDER CONFIRMATION EMAIL
  const clientHtml = `
    <div style="font-family: Georgia, serif; max-width: 620px; margin: 0 auto; background: #FAF6F0; border: 1px solid #D4B483; border-radius: 16px; overflow: hidden; color: #2B2523;">
      <div style="background: linear-gradient(135deg, #6D1830, #8C2F4D); padding: 24px; text-align: center; color: #FAF6F0;">
        <h1 style="margin: 0; font-size: 24px; letter-spacing: 2px;">ETHNIQUE</h1>
        <p style="margin: 4px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 3px; color: #E5C583;">By Jayant Saree Center &bull; Order Confirmation</p>
      </div>

      <div style="padding: 24px;">
        <div style="background: #05966915; border: 1px solid #059669; color: #059669; padding: 6px 14px; border-radius: 20px; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; display: inline-block; margin-bottom: 12px;">
          ✓ Order Placed Successfully #${orderShortId}
        </div>

        <h2 style="margin: 0 0 10px; color: #6D1830; font-size: 20px;">Dear ${escapeHtml(customerName)},</h2>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #555;">
          Thank you for trusting Ethnique! We have received your order, and our boutique team at Jayant Saree Center has initiated fabric inspection and packaging.
        </p>

        ${stepperHtml}

        <div style="background: #FFFFFF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
          <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #8C2F4D; display: block; margin-bottom: 8px;">Order Summary:</strong>
          <table style="width: 100%; border-collapse: collapse;">
            ${itemsTableHtml}
          </table>
          <div style="text-align: right; margin-top: 14px; font-size: 14px; border-top: 1px solid #E8DFD3; padding-top: 10px;">
            <div style="font-size: 12px; color: #777; margin-bottom: 4px;">Payment Method: <strong>${paymentMethod} (${paymentStatus})</strong></div>
            <strong>Total Amount: <span style="color: #6D1830; font-size: 18px;">₹${Number(totalAmount).toLocaleString("en-IN")}</span></strong>
          </div>
        </div>

        <div style="background: #FFFFFF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
          <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #8C2F4D; display: block; margin-bottom: 8px;">Shipping Destination:</strong>
          <div style="font-size: 13px; line-height: 1.5; color: #444;">${addressTextHtml}</div>
        </div>

        <div style="text-align: center; margin-top: 24px;">
          <a href="${clientUrl}/profile" target="_blank" style="display: inline-block; background: #6D1830; color: #FAF6F0; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; margin-right: 8px;">
            Track Order Status &rarr;
          </a>
          <a href="https://wa.me/917387020612?text=${encodeURIComponent(`Hello Ethnique Concierge! I have a question regarding my Order #${orderShortId}.`)}" target="_blank" style="display: inline-block; background: #059669; color: #FFFFFF; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px;">
            💬 WhatsApp Concierge
          </a>
        </div>

        <p style="margin-top: 24px; font-size: 11px; color: #888; text-align: center; line-height: 1.5;">
          You will receive automatic email updates at every milestone as your saree moves through quality packing, dispatch, and final doorstep delivery.
        </p>
      </div>
    </div>
  `;

  let adminSent = false;
  let clientSent = false;

  try {
    // Send to Admin
    await transporter.sendMail({
      from: `"Ethnique Boutique" <${emailUser}>`,
      to: adminEmail,
      subject: `🛍️ New Order Received: #${orderShortId} by ${customerName} (₹${Number(totalAmount).toLocaleString("en-IN")})`,
      html: adminHtml,
    });
    adminSent = true;
    console.log(`[ORDER EMAIL]: Delivered new order alert to Admin (${adminEmail})`);

    // Send to Customer if valid email
    if (customerEmail && customerEmail.includes("@") && !customerEmail.endsWith("@ethnique.client")) {
      await transporter.sendMail({
        from: `"Ethnique by Jayant" <${emailUser}>`,
        to: customerEmail,
        subject: `✨ Order Confirmed: #${orderShortId} - Ethnique by Jayant Saree Center`,
        html: clientHtml,
      });
      clientSent = true;
      console.log(`[ORDER EMAIL]: Delivered order confirmation email to Customer (${customerEmail})`);
    }

    return { sent: true, adminSent, clientSent, adminEmail, customerEmail };
  } catch (err) {
    console.error("[ORDER EMAIL ERROR]:", err.message);
    return { sent: false, error: err.message, adminSent, clientSent };
  }
};

/**
 * Sends Order Status Update Notification to BOTH Admin and Client
 * Handles: Confirmed, Packed, Shipped, In Transit, Out for Delivery, Delivered, Cancelled
 */
const sendOrderStatusUpdateNotification = async (
  order,
  previousStatus,
  newStatus,
  extraNotes = "",
  forceSend = false
) => {
  const currentStatus = newStatus || order.orderStatus || "Pending";

  // Prevent duplicate sending if status didn't change unless forced
  if (
    !forceSend &&
    previousStatus &&
    previousStatus.trim().toLowerCase() === currentStatus.trim().toLowerCase()
  ) {
    return { sent: false, reason: "Status unchanged" };
  }

  const data = await resolveOrderData(order);
  const {
    orderShortId,
    customerName,
    customerEmail,
    customerPhone,
    clientUrl,
    adminEmail,
    totalAmount,
    paymentMethod,
    paymentStatus,
    waybill,
    shippingProvider,
    items,
    shippingAddress,
    invoiceNo,
    cancellationReason,
  } = data;

  const cfg = STATUS_CONFIGS[currentStatus] || STATUS_CONFIGS.Pending;
  const reasonText = extraNotes || cancellationReason || "Updated by store administration";

  console.log(`\n=============================================================`);
  console.log(`[ORDER STATUS UPDATE EMAIL DISPATCH]`);
  console.log(`Order ID: #${orderShortId} (Invoice: ${invoiceNo})`);
  console.log(`Previous Status: ${previousStatus || "N/A"} -> New Status: ${currentStatus}`);
  console.log(`To Admin: ${adminEmail}`);
  console.log(`To Client: ${customerEmail || "No email provided"} (${customerName})`);
  if (waybill) console.log(`AWB Waybill: ${waybill} (${shippingProvider})`);
  console.log(`=============================================================\n`);

  const transporter = getTransporter();
  const emailUser = process.env.EMAIL_USER;

  if (!transporter) {
    console.log(
      `[SIMULATION NOTE]: Live SMTP credentials (EMAIL_PASS) not configured. Status update "${currentStatus}" logged for Admin (${adminEmail}) and Client (${customerEmail || "N/A"}).`
    );
    return {
      sent: false,
      simulated: true,
      reason: "Missing EMAIL_PASS in server/.env",
      currentStatus,
      adminEmail,
      customerEmail,
    };
  }

  const itemsTableHtml = buildItemsHtml(items);
  const addressTextHtml = buildAddressHtml(shippingAddress);
  const stepperHtml = buildStepperHtml(currentStatus);

  // Delhivery tracking block
  const trackingBlockHtml = waybill
    ? `
      <div style="background: #F0FDF4; border: 1px solid #86EFAC; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td>
              <span style="font-size: 11px; text-transform: uppercase; font-weight: bold; color: #166534; letter-spacing: 1px;">
                🚚 Courier Tracking Information
              </span>
              <div style="font-size: 14px; font-weight: bold; color: #14532D; margin-top: 4px; font-family: monospace;">
                ${escapeHtml(shippingProvider || "Delhivery Surface Express")} &bull; AWB: ${escapeHtml(waybill)}
              </div>
            </td>
            <td style="text-align: right; vertical-align: middle;">
              <a href="https://www.delhivery.com/track/package/${encodeURIComponent(waybill)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background: #166534; color: #FFFFFF; padding: 8px 16px; border-radius: 6px; text-decoration: none; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px;">
                Track on Delhivery &rarr;
              </a>
            </td>
          </tr>
        </table>
      </div>
    `
    : "";

  // Cancellation block if cancelled
  const cancellationBlockHtml =
    currentStatus === "Cancelled"
      ? `
      <div style="background: #FEF2F2; border: 1px solid #FCA5A5; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
        <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #991B1B; display: block; margin-bottom: 6px;">
          Reason for Cancellation:
        </strong>
        <p style="margin: 0; font-size: 14px; color: #7F1D1D; font-weight: 500;">
          &ldquo;${escapeHtml(reasonText)}&rdquo;
        </p>
        <p style="margin: 8px 0 0; font-size: 12px; color: #991B1B; line-height: 1.4;">
          If payment was already completed online via Razorpay, a full refund of <strong>₹${Number(totalAmount).toLocaleString("en-IN")}</strong> has been initiated to your original payment method (typically reflects in 3-5 business days).
        </p>
      </div>
    `
      : "";

  // 1. ADMIN NOTIFICATION EMAIL
  const adminSubject = `[Admin Alert] Order #${orderShortId} status is now: ${currentStatus} (${customerName})`;
  const adminHtml = `
    <div style="font-family: Georgia, serif; max-width: 620px; margin: 0 auto; background: #FAF6F0; border: 1px solid #D4B483; border-radius: 16px; overflow: hidden; color: #2B2523;">
      <div style="background: linear-gradient(135deg, #6D1830, #8C2F4D); padding: 24px; text-align: center; color: #FAF6F0;">
        <h1 style="margin: 0; font-size: 24px; letter-spacing: 2px;">ETHNIQUE</h1>
        <p style="margin: 4px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 3px; color: #E5C583;">Admin Order Status Update</p>
      </div>

      <div style="padding: 24px;">
        <div style="background: ${cfg.bgColor}; border: 1px solid ${cfg.borderColor}; color: ${cfg.color}; padding: 6px 14px; border-radius: 20px; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; display: inline-block; margin-bottom: 12px;">
          ${cfg.icon} Status Changed: ${currentStatus}
        </div>

        <h2 style="margin: 0 0 8px; color: #6D1830; font-size: 20px;">
          Order #${orderShortId} &bull; ${cfg.adminTitle}
        </h2>
        <p style="margin: 0 0 16px; font-size: 13px; color: #666;">
          ${cfg.adminMessage}
        </p>

        ${cancellationBlockHtml}
        ${trackingBlockHtml}

        <div style="background: #FFFFFF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <tr><td style="color: #666; padding: 4px 0; width: 140px;">Order ID:</td><td style="font-weight: bold; font-family: monospace; color: #6D1830;">${escapeHtml(orderShortId)}</td></tr>
            <tr><td style="color: #666; padding: 4px 0;">Customer:</td><td style="font-weight: bold;">${escapeHtml(customerName)} (+91 ${escapeHtml(customerPhone)})</td></tr>
            <tr><td style="color: #666; padding: 4px 0;">Email:</td><td>${escapeHtml(customerEmail || "N/A")}</td></tr>
            <tr><td style="color: #666; padding: 4px 0;">Total Amount:</td><td style="font-weight: bold; color: #6D1830;">₹${Number(totalAmount).toLocaleString("en-IN")} (${escapeHtml(paymentMethod)} - ${escapeHtml(paymentStatus)})</td></tr>
            <tr><td style="color: #666; padding: 4px 0;">Updated At:</td><td>${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</td></tr>
          </table>
        </div>

        <div style="background: #FFFFFF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
          <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #8C2F4D; display: block; margin-bottom: 8px;">Shipping Destination:</strong>
          <div style="font-size: 13px; line-height: 1.5; color: #444;">${addressTextHtml}</div>
        </div>

        <div style="background: #FFFFFF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
          <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #8C2F4D; display: block; margin-bottom: 8px;">Order Items:</strong>
          <table style="width: 100%; border-collapse: collapse;">
            ${itemsTableHtml}
          </table>
        </div>

        <div style="text-align: center; margin-top: 24px;">
          <a href="${clientUrl}/admin/orders" target="_blank" style="display: inline-block; background: #6D1830; color: #FAF6F0; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px;">
            Open in Admin Console &rarr;
          </a>
        </div>
      </div>
    </div>
  `;

  // 2. CLIENT NOTIFICATION EMAIL
  const clientSubject =
    currentStatus === "Confirmed"
      ? `✨ Order Confirmed: #${orderShortId} - Preparing your handcrafted saree`
      : currentStatus === "Packed"
      ? `📦 Order Packed: #${orderShortId} - Ready for Handover`
      : currentStatus === "Shipped"
      ? `🚚 Order Dispatched: #${orderShortId} is on its way via Delhivery!`
      : currentStatus === "In Transit"
      ? `🛣️ Shipment Update: #${orderShortId} is in transit to your city`
      : currentStatus === "Out for Delivery"
      ? `🛵 Out for Delivery: #${orderShortId} will reach you today!`
      : currentStatus === "Delivered"
      ? `🎉 Order Delivered: #${orderShortId} - Thank you for shopping with Ethnique!`
      : currentStatus === "Cancelled"
      ? `⚠️ Order Cancelled: #${orderShortId} - Ethnique Notification`
      : `📋 Order Status Update: #${orderShortId} is now ${currentStatus}`;

  const clientHtml = `
    <div style="font-family: Georgia, serif; max-width: 620px; margin: 0 auto; background: #FAF6F0; border: 1px solid #D4B483; border-radius: 16px; overflow: hidden; color: #2B2523;">
      <div style="background: linear-gradient(135deg, #6D1830, #8C2F4D); padding: 24px; text-align: center; color: #FAF6F0;">
        <h1 style="margin: 0; font-size: 24px; letter-spacing: 2px;">ETHNIQUE</h1>
        <p style="margin: 4px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 3px; color: #E5C583;">By Jayant Saree Center &bull; Order Update</p>
      </div>

      <div style="padding: 24px;">
        <div style="background: ${cfg.bgColor}; border: 1px solid ${cfg.borderColor}; color: ${cfg.color}; padding: 6px 14px; border-radius: 20px; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; display: inline-block; margin-bottom: 12px;">
          ${cfg.icon} ${cfg.label} #${orderShortId}
        </div>

        <h2 style="margin: 0 0 6px; color: #6D1830; font-size: 20px;">Dear ${escapeHtml(customerName)},</h2>
        <h3 style="margin: 0 0 12px; color: ${cfg.color}; font-size: 16px; font-weight: 600;">
          ${cfg.clientTitle}
        </h3>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #555;">
          ${cfg.clientMessage}
        </p>

        ${cancellationBlockHtml}
        ${trackingBlockHtml}
        ${stepperHtml}

        <div style="background: #FFFFFF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
          <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #8C2F4D; display: block; margin-bottom: 8px;">Order Summary:</strong>
          <table style="width: 100%; border-collapse: collapse;">
            ${itemsTableHtml}
          </table>
          <div style="text-align: right; margin-top: 14px; font-size: 14px; border-top: 1px solid #E8DFD3; padding-top: 10px;">
            <div style="font-size: 12px; color: #777; margin-bottom: 4px;">Payment: <strong>${paymentMethod} (${paymentStatus})</strong></div>
            <strong>Total: <span style="color: #6D1830; font-size: 18px;">₹${Number(totalAmount).toLocaleString("en-IN")}</span></strong>
          </div>
        </div>

        <div style="background: #FFFFFF; border: 1px solid #E8DFD3; border-radius: 12px; padding: 16px; margin-bottom: 16px;">
          <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 1px; color: #8C2F4D; display: block; margin-bottom: 8px;">Delivery Address:</strong>
          <div style="font-size: 13px; line-height: 1.5; color: #444;">${addressTextHtml}</div>
        </div>

        <div style="text-align: center; margin-top: 24px;">
          <a href="${clientUrl}/profile" target="_blank" style="display: inline-block; background: #6D1830; color: #FAF6F0; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; margin-right: 8px;">
            Track Order on Ethnique &rarr;
          </a>
          <a href="https://wa.me/917387020612?text=${encodeURIComponent(`Hello Ethnique Concierge! I am inquiring about Order #${orderShortId} (Status: ${currentStatus}).`)}" target="_blank" style="display: inline-block; background: #059669; color: #FFFFFF; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px;">
            💬 WhatsApp Concierge
          </a>
        </div>

        <p style="margin-top: 24px; font-size: 11px; color: #888; text-align: center; line-height: 1.5;">
          For inquiries or assistance, reply directly to this email or contact Jayant Saree Center Private Concierge at support@theethnique.com.
        </p>
      </div>
    </div>
  `;

  let adminSent = false;
  let clientSent = false;

  try {
    // 1. Send update email to Admin
    await transporter.sendMail({
      from: `"Ethnique Boutique" <${emailUser}>`,
      to: adminEmail,
      subject: adminSubject,
      html: adminHtml,
    });
    adminSent = true;
    console.log(`[STATUS EMAIL]: Delivered status "${currentStatus}" notification to Admin (${adminEmail})`);

    // 2. Send update email to Customer
    if (customerEmail && customerEmail.includes("@") && !customerEmail.endsWith("@ethnique.client")) {
      await transporter.sendMail({
        from: `"Ethnique by Jayant" <${emailUser}>`,
        to: customerEmail,
        subject: clientSubject,
        html: clientHtml,
      });
      clientSent = true;
      console.log(`[STATUS EMAIL]: Delivered status "${currentStatus}" notification to Customer (${customerEmail})`);
    }

    return {
      sent: true,
      currentStatus,
      adminSent,
      clientSent,
      adminEmail,
      customerEmail,
    };
  } catch (err) {
    console.error("[STATUS EMAIL ERROR]:", err.message);
    return {
      sent: false,
      error: err.message,
      currentStatus,
      adminSent,
      clientSent,
    };
  }
};

/**
 * Sends Cancellation Notification Email (delegates to sendOrderStatusUpdateNotification)
 */
const sendOrderCancelledNotification = async (order, reason) => {
  return sendOrderStatusUpdateNotification(order, order.orderStatus, "Cancelled", reason, true);
};

module.exports = {
  buildGoogleCalendarUrl,
  buildIcsContent,
  sendAppointmentNotification,
  sendOrderPlacedNotifications,
  sendOrderStatusUpdateNotification,
  sendOrderCancelledNotification,
};

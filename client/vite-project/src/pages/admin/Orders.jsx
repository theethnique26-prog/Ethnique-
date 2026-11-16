import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import orderApi from "../../services/orderApi";
import { API_BASE, getShareableUrl } from "../../services/apiConfig";
import { Truck, Printer, ExternalLink, ShieldCheck, Loader2, MessageCircle, CheckCircle2, Clock, Sparkles, MessageSquare, Send, FileText, ScanLine, Barcode, XCircle, Mail } from "lucide-react";
import { generateOrderWhatsAppMessage, getWhatsAppUrl } from "../../utils/whatsappTemplates";

function Orders() {

  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({});
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
const [loadingOrder, setLoadingOrder] = useState(false); 
const [shippingLoading, setShippingLoading] = useState(false);
const [resendingEmail, setResendingEmail] = useState(false);

const ORDER_STATUSES = [
  "Pending",
  "Confirmed",
  "Packed",
  "Shipped",
  "In Transit",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

const handleShipDelhivery = async (orderId) => {
  if (!window.confirm("Generate Delhivery AWB and manifest this order for courier pickup?")) return;
  setShippingLoading(true);
  try {
    const res = await orderApi.shipWithDelhivery(orderId);
    if (res.success) {
      alert(`Success! Delhivery Waybill AWB generated: ${res.waybill}`);
      loadOrders();
      const data = await orderApi.getOrder(orderId);
      setSelectedOrder(data.order);
    }
  } catch (err) {
    console.error(err);
    alert(err.message || "Failed to manifest order with Delhivery");
  } finally {
    setShippingLoading(false);
  }
};

const handleView = async (id) => {
  try {
    setLoadingOrder(true);

    const data = await orderApi.getOrder(id);

    setSelectedOrder(data.order);

  } catch (err) {
    console.log(err);
  }

  setLoadingOrder(false);
};

  useEffect(() => {
    loadOrders();
  }, []);
const handleStatusChange = async (orderId, status) => {
  try {
    let cancellationReason = "";
    if (status === "Cancelled") {
      const reasonInput = window.prompt(
        "Please enter the reason for cancelling this order (this will be shown to the customer and emailed to them):",
        "Out of stock / Customer requested cancellation"
      );
      if (reasonInput === null) {
        // User clicked cancel on prompt
        return;
      }
      cancellationReason = reasonInput.trim() || "Cancelled by store administrator";
    }

    await orderApi.updateStatus(orderId, status, cancellationReason);

    // Refresh orders list
    loadOrders();

    // Refresh modal
    const data = await orderApi.getOrder(orderId);
    setSelectedOrder(data.order);

    const clientEmail = data.order?.customer?.email || data.order?.shippingAddress?.email;
    const msg = clientEmail
      ? `Order status updated to "${status}"!\nAutomated notification emails dispatched to:\n• Client: ${clientEmail}\n• Store Admin: theethnique26@gmail.com`
      : `Order status updated to "${status}"!\nAutomated notification email dispatched to Store Admin (theethnique26@gmail.com).`;
    alert(msg);

  } catch (err) {
    console.log(err);
    alert("Failed to update order status");
  }
};

const handleResendEmail = async (orderId) => {
  setResendingEmail(true);
  try {
    const res = await orderApi.resendStatusEmail(orderId);
    if (res.success) {
      alert("Email notifications successfully resent to both Client and Store Admin!");
    }
  } catch (err) {
    console.error(err);
    alert(err.message || "Failed to resend email notification");
  } finally {
    setResendingEmail(false);
  }
};

const handleDelete = async (id) => {
  if (!window.confirm("Delete this order?")) return;

  try {
    await orderApi.deleteOrder(id);

    loadOrders();

    if (selectedOrder?._id === id) {
      setSelectedOrder(null);
    }

  } catch (err) {
    console.log(err);
    alert("Failed to delete order");
  }
};
  const loadOrders = async () => {

    try {

      const data = await orderApi.getOrders();

      setOrders(data.orders);

      setStats(data.stats);

    } catch (err) {

      console.log(err);

    }

  };

  const filteredOrders = orders.filter((order) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      order.customer?.name?.toLowerCase().includes(q) ||
      order.customer?.email?.toLowerCase().includes(q) ||
      order.shippingAddress?.fullName?.toLowerCase().includes(q) ||
      order.shippingAddress?.phone?.includes(q) ||
      order._id?.toLowerCase().includes(q) ||
      (order.waybill && order.waybill.toLowerCase().includes(q))
    );
  });

  return (
  <>
    <div className="space-y-6 max-w-7xl mx-auto">

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#18101C] rounded-3xl p-6 sm:p-8 shadow-sm border border-[#E8E2DC]/80 dark:border-[#2C1F32] transition-colors">

        <div>
          <h1 className="text-3xl font-serif font-bold text-[#6D1830] dark:text-[#E5C583]">
            Orders
          </h1>

          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Manage all customer orders &amp; shipments
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Barcode size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            placeholder="Scan AWB barcode or search order..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="border border-gray-200 dark:border-[#2C1F32] bg-white dark:bg-[#120B15] text-gray-800 dark:text-gray-100 rounded-xl pl-10 pr-4 py-2.5 w-full text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
          />
        </div>

      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">

        <Card title="Total Orders" value={stats.totalOrders || 0} />
        <Card title="Pending" value={stats.pending || 0} />
        <Card title="Delivered" value={stats.delivered || 0} />
        <Card title="Revenue" value={`₹${Number(stats.revenue || 0).toLocaleString("en-IN")}`} />

      </div>

      <div className="bg-white dark:bg-[#18101C] rounded-3xl shadow-sm border border-[#E8E2DC]/80 dark:border-[#2C1F32] overflow-hidden transition-colors">

        <table className="w-full">

          <thead className="bg-gray-100">

            <tr>

              <th className="p-4 text-left">Customer</th>
              <th className="p-4 text-left">Status</th>
              <th className="p-4 text-left">Client Approval</th>
              <th className="p-4 text-left">Payment</th>
              <th className="p-4 text-left">Total</th>
              <th className="p-4 text-left">Date</th>
              <th className="p-4 text-left">Actions</th>

            </tr>

          </thead>

          <tbody>

            {filteredOrders.map((order) => (

              <tr
                key={order._id}
                className="border-t"
              >

                <td className="p-4">

                  <div className="font-medium">
                    {order.customer?.name}
                  </div>

                  <div className="text-sm text-gray-500">
                    {order.customer?.email}
                  </div>

                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      {order.orderId || `ETH-2026-${order._id.slice(-4).toUpperCase()}`}
                    </span>
                  </div>

                </td>

                <td className="p-4">
                  <div className="flex flex-col gap-1 items-start">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                        order.orderStatus === "Delivered"
                          ? "bg-green-100 text-green-800 border-green-200 dark:bg-green-950/40 dark:text-green-300 dark:border-green-800"
                          : order.orderStatus === "Shipped"
                          ? "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800"
                          : order.orderStatus === "In Transit"
                          ? "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800"
                          : order.orderStatus === "Out for Delivery"
                          ? "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800"
                          : order.orderStatus === "Packed"
                          ? "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800"
                          : order.orderStatus === "Confirmed"
                          ? "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                          : order.orderStatus === "Cancelled"
                          ? "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"
                          : "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
                      }`}
                    >
                      {order.orderStatus}
                    </span>
                    {order.waybill && (
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono font-semibold flex items-center gap-1">
                        <Truck size={10} /> {order.waybill}
                      </div>
                    )}
                    <span className="text-[10px] text-gray-500 dark:text-gray-400 flex items-center gap-1 font-medium" title="Automated email notifications active for client & admin">
                      <Mail size={10} className="text-[#6D1830] dark:text-[#E5C583]" /> Email active
                    </span>
                  </div>
                </td>

                <td className="p-4">
                  {order.customerConfirmation === "Confirmed" ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      <CheckCircle2 size={12} /> Confirmed
                    </span>
                  ) : order.customerConfirmation === "Declined" ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200" title={order.customerDeclineReason || "Declined by customer"}>
                      <XCircle size={12} /> Declined
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                      <Clock size={12} /> Awaiting
                    </span>
                  )}
                </td>

                <td className="p-4">
                  {order.paymentStatus}
                </td>

                <td className="p-4">
                  ₹{order.totalAmount}
                </td>

                <td className="p-4">
                  {new Date(order.createdAt).toLocaleDateString()}
                </td>

                <td className="p-4 flex flex-wrap gap-1.5 items-center">

                  <button
                    onClick={() => handleView(order._id)}
                    className="px-2.5 py-1 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-xs font-medium cursor-pointer"
                  >
                    View
                  </button>

                  {order.shippingAddress?.phone && (
                    <a
                      href={getWhatsAppUrl(
                        order.shippingAddress.phone,
                        generateOrderWhatsAppMessage(order, "confirm_request")
                      )}
                      target="_blank"
                      rel="noreferrer"
                      title="Send WhatsApp 1-Click Order Confirmation / Decline message to customer"
                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition shadow-2xs"
                    >
                      <MessageSquare size={12} />
                      <span>Ask WP</span>
                    </a>
                  )}

                  <a
                    href={`${API_BASE}/delhivery/invoice/${order._id}`}
                    target="_blank"
                    rel="noreferrer"
                    title="Print Tax Invoice (GST Bill)"
                    className="px-2.5 py-1 bg-[#6D1830] text-white rounded-lg hover:bg-[#571225] text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition"
                  >
                    <FileText size={12} />
                    <span>Bill</span>
                  </a>

                  {order.waybill && (
                    <a
                      href={`${API_BASE}/delhivery/label/${order.waybill}`}
                      target="_blank"
                      rel="noreferrer"
                      title="Print 4x6 Delhivery Barcode Label"
                      className="px-2.5 py-1 bg-gray-900 text-white rounded-lg hover:bg-black text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition"
                    >
                      <Barcode size={12} />
                      <span>Label</span>
                    </a>
                  )}

                  {order.orderStatus === "Delivered" && order.shippingAddress?.phone && (
                    <a
                      href={getWhatsAppUrl(
                        order.shippingAddress.phone,
                        generateOrderWhatsAppMessage(order, "delivered")
                      )}
                      target="_blank"
                      rel="noreferrer"
                      title="Send post-delivery review & feedback link to client on WhatsApp"
                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs inline-flex items-center gap-1 font-medium shadow-2xs transition"
                    >
                      <MessageCircle size={12} />
                      <span>Feedback</span>
                    </a>
                  )}

                  <button
                    onClick={() => handleDelete(order._id)}
                    className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-medium cursor-pointer"
                  >
                    Delete
                  </button>

                </td>

              </tr>

            ))}

          </tbody>

        </table>

      </div>

      {selectedOrder && (

        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">

          <div className="bg-white rounded-2xl w-[850px] max-h-[90vh] overflow-y-auto p-8">

            <div className="flex flex-wrap justify-between items-center gap-3 mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">

              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold">
                  Order Details
                </h2>
                <span className="font-mono text-xs px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-300 dark:border-emerald-800">
                  {selectedOrder.orderId || `ETH-2026-${selectedOrder._id.slice(-4).toUpperCase()}`}
                </span>
                <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-[#6D1830]/10 text-[#6D1830] dark:text-[#E5C583] border border-[#6D1830]/20 font-bold" title="Tax Invoice Number">
                  Invoice: {selectedOrder.invoiceNo || "ETH-INV-0001"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`${API_BASE}/delhivery/invoice/${selectedOrder._id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#6D1830] hover:bg-[#571225] text-white text-xs font-semibold shadow-xs transition"
                  title="Print Official GST Tax Invoice"
                >
                  <FileText size={13} />
                  <span>Tax Invoice (Bill)</span>
                </a>

                {selectedOrder.waybill && (
                  <a
                    href={`${API_BASE}/delhivery/label/${selectedOrder.waybill}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold shadow-xs transition"
                    title="Print 4x6 Delhivery Barcode Shipping Label"
                  >
                    <Barcode size={13} />
                    <span>Shipping Label</span>
                  </a>
                )}

                <button
                  onClick={() => setSelectedOrder(null)}
                  className="text-2xl hover:text-gray-600 px-2 leading-none cursor-pointer"
                >
                  ×
                </button>
              </div>

            </div>

            {/* Customer WhatsApp Approval Status Card */}
            <div className={`mb-6 p-4 rounded-2xl border ${
              selectedOrder.customerConfirmation === "Confirmed"
                ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800"
                : selectedOrder.customerConfirmation === "Declined"
                ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800"
                : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800"
            }`}>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs uppercase tracking-wider font-bold text-gray-600 dark:text-gray-400">
                      Client WhatsApp Confirmation
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
                      selectedOrder.customerConfirmation === "Confirmed"
                        ? "bg-emerald-200 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
                        : selectedOrder.customerConfirmation === "Declined"
                        ? "bg-rose-200 dark:bg-rose-900 text-rose-800 dark:text-rose-200"
                        : "bg-amber-200 dark:bg-amber-900 text-amber-800 dark:text-amber-200"
                    }`}>
                      {selectedOrder.customerConfirmation === "Confirmed" && <CheckCircle2 size={12} />}
                      {selectedOrder.customerConfirmation === "Declined" && <XCircle size={12} />}
                      {selectedOrder.customerConfirmation || "Pending Response"}
                    </span>
                  </div>

                  {selectedOrder.customerConfirmation === "Confirmed" && (
                    <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-1">
                      ✅ Client clicked <strong>Confirm Order</strong> on {selectedOrder.customerConfirmedAt ? new Date(selectedOrder.customerConfirmedAt).toLocaleString() : "WhatsApp link"}. Ready for Delhivery manifest!
                    </p>
                  )}

                  {selectedOrder.customerConfirmation === "Declined" && (
                    <p className="text-xs text-rose-800 dark:text-rose-300 mt-1">
                      ❌ Client clicked <strong>Cancel Order</strong>. Reason: <strong>{selectedOrder.customerDeclineReason || "Order cancelled by client"}</strong>
                    </p>
                  )}

                  {(!selectedOrder.customerConfirmation || selectedOrder.customerConfirmation === "Pending") && (
                    <p className="text-xs text-amber-800 dark:text-amber-300 mt-1">
                      ⏳ Awaiting client WhatsApp 1-tap confirmation. Send or resend confirmation link below.
                    </p>
                  )}
                </div>

                {selectedOrder.shippingAddress?.phone && (
                  <div className="flex items-center gap-2 flex-wrap">
                    <a
                      href={getWhatsAppUrl(
                        selectedOrder.shippingAddress.phone,
                        generateOrderWhatsAppMessage(selectedOrder, "confirm_request")
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition"
                      title="Send pre-filled WhatsApp message with 1-click Confirm and Cancel buttons"
                    >
                      <MessageCircle size={14} />
                      <span>Send WhatsApp 1-Tap Links</span>
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-8">

              <div>

                <h3 className="font-semibold mb-3">
                  Customer
                </h3>

                <p><strong>Sold by:</strong> The Ethnique by Jayant</p>
                <p><strong>Invoice No:</strong> <span className="font-mono text-[#6D1830] dark:text-[#E5C583] font-semibold">{selectedOrder.invoiceNo || "ETH-001"}</span></p>
                <p><strong>Name:</strong> {selectedOrder.customer?.name}</p>
                <p><strong>Email:</strong> {selectedOrder.customer?.email}</p>
                <p><strong>Payment:</strong> {selectedOrder.paymentMethod}</p>
                <p><strong>Payment Status:</strong> {selectedOrder.paymentStatus}</p>
                <p><strong>Total:</strong> ₹{selectedOrder.totalAmount}</p>

              </div>

              <div>

                <h3 className="font-semibold mb-3">
                  Shipping Address
                </h3>

                <p>{selectedOrder.shippingAddress?.fullName}</p>
                <p>{selectedOrder.shippingAddress?.phone}</p>
                <p>{selectedOrder.shippingAddress?.addressLine1}</p>
                <p>{selectedOrder.shippingAddress?.addressLine2}</p>
                <p>{selectedOrder.shippingAddress?.city}</p>
                <p>{selectedOrder.shippingAddress?.state}</p>
                <p>{selectedOrder.shippingAddress?.pincode}</p>

              </div>

            </div>

            <hr className="my-6" />

            <h3 className="font-semibold mb-5">
              Products
            </h3>

            <div className="space-y-4">

              {selectedOrder.items.map((item) => (

                <div
                  key={item.product?._id || item.name}
                  className="flex items-center gap-4 border rounded-xl p-4"
                >

                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-20 h-20 rounded-xl object-cover"
                  />

                  <div className="flex-1">

                    <h4 className="font-semibold text-lg">
                      {item.name}
                    </h4>

                    <div className="flex flex-wrap items-center gap-2 mt-1 mb-1.5">
                      <span className="font-mono text-xs px-2.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-[#6D1830] dark:text-amber-300 border border-[#8B1E3F]/20 font-bold">
                        Product ID: {item.sku || item.product?.sku || (item.product?._id ? `ETH-${String(item.product._id).slice(-6).toUpperCase()}` : "ETH-PROD")}
                      </span>
                    </div>

                    <p className="text-xs text-gray-500">Quantity : {item.quantity}</p>

                    <p className="text-[#6D1830] font-semibold">
                      ₹{item.price}
                    </p>

                  </div>

                  <div className="font-bold text-lg">
                    ₹{item.price * item.quantity}
                  </div>

                </div>

              ))}

            </div>

            <div className="mt-6">

              <label className="block font-semibold mb-2">
                Order Status
              </label>

              <select
                value={selectedOrder.orderStatus}
                onChange={(e) =>
                  handleStatusChange(
                    selectedOrder._id,
                    e.target.value
                  )
                }
                className="border rounded-lg px-3 py-2"
              >

                {ORDER_STATUSES.map((status) => (

                  <option
                    key={status}
                    value={status}
                  >
                    {status}
                  </option>

                ))}

              </select>

              {selectedOrder.orderStatus === "Cancelled" && (
                <div className="mt-3 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  <strong className="block mb-1 text-red-800 dark:text-red-200">Cancellation Reason:</strong>
                  <span>{selectedOrder.cancellationReason || "No specific reason provided."}</span>
                </div>
              )}

            </div>

            {/* Live Automated Email Notification Hub */}
            <div className="mt-5 p-4 rounded-2xl bg-[#6D1830]/5 dark:bg-[#1f1524] border border-[#6D1830]/20 dark:border-[#3d2746]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-[#6D1830] text-white flex items-center justify-center">
                      <Mail size={13} />
                    </div>
                    <span className="text-xs uppercase tracking-wider font-bold text-[#6D1830] dark:text-[#E5C583]">
                      Email Notification Updates
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                      Auto-Triggers Live
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-300">
                    Order confirmation &amp; every milestone status change are dispatched automatically via email to:
                  </p>
                  <ul className="text-xs text-gray-700 dark:text-gray-300 space-y-0.5 list-disc list-inside">
                    <li>
                      <strong>Client:</strong> {selectedOrder.customer?.email || selectedOrder.shippingAddress?.email || <span className="text-amber-600 dark:text-amber-400 italic">No customer email provided</span>}
                    </li>
                    <li>
                      <strong>Store Admin:</strong> theethnique26@gmail.com
                    </li>
                  </ul>
                </div>

                <div>
                  <button
                    onClick={() => handleResendEmail(selectedOrder._id)}
                    disabled={resendingEmail}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#120B15] hover:bg-gray-50 dark:hover:bg-gray-900 border border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-200 text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-50"
                    title="Resend latest status update email to both Client and Admin"
                  >
                    {resendingEmail ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Mail size={13} className="text-[#6D1830] dark:text-[#E5C583]" />
                    )}
                    <span>{resendingEmail ? "Sending..." : "Resend Status Email"}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Delhivery Express Logistics & Shipping Panel */}
            <div className="mt-6 p-5 rounded-2xl bg-[#8B1E3F]/5 border border-[#8B1E3F]/20 dark:border-[#E5C583]/20">
              <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#8B1E3F] text-white flex items-center justify-center">
                    <Truck size={16} />
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm text-gray-900 dark:text-white">
                      Delhivery Surface Express Courier
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Destination: {selectedOrder.shippingAddress?.city || "Chiplun"}, PIN {selectedOrder.shippingAddress?.pincode}
                    </p>
                  </div>
                </div>

                {selectedOrder.waybill ? (
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 border border-emerald-200 dark:border-emerald-800">
                    <ShieldCheck size={14} />
                    <span>AWB: {selectedOrder.waybill}</span>
                  </span>
                ) : (
                  <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                    Ready for Courier Booking
                  </span>
                )}
              </div>

              {selectedOrder.waybill ? (
                <div className="space-y-3 pt-2 border-t border-gray-200/60 dark:border-gray-800/60">
                  <div className="flex flex-wrap items-center justify-between text-xs gap-2">
                    <span className="text-gray-600 dark:text-gray-400">
                      Courier Status: <strong className="text-gray-900 dark:text-white">{selectedOrder.courierStatus || "Manifested"}</strong>
                    </span>
                    <span className="text-gray-600 dark:text-gray-400">
                      Carrier: <strong>Delhivery Surface B2C</strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={`${API_BASE}/delhivery/label/${selectedOrder.waybill}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold transition shadow-sm"
                    >
                      <Printer size={14} />
                      <span>Print Shipping Label (4x6)</span>
                    </a>

                    <a
                      href={`${API_BASE}/delhivery/invoice/${selectedOrder._id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#6D1830] hover:bg-[#571225] text-white text-xs font-semibold transition shadow-sm"
                    >
                      <FileText size={14} />
                      <span>Print Tax Invoice (Bill)</span>
                    </a>

                    <a
                      href={`https://www.delhivery.com/track/package/${selectedOrder.waybill}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-800 dark:text-gray-200 text-xs font-semibold transition"
                    >
                      <ExternalLink size={13} />
                      <span>Track on Delhivery</span>
                    </a>

                    {selectedOrder.shippingAddress?.phone && (
                      <a
                        href={getWhatsAppUrl(
                          selectedOrder.shippingAddress.phone,
                          generateOrderWhatsAppMessage(selectedOrder, "shipped")
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition shadow-sm"
                      >
                        <MessageCircle size={14} />
                        <span>Send Delhivery AWB on WhatsApp</span>
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={shippingLoading}
                    onClick={() => handleShipDelhivery(selectedOrder._id)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#8B1E3F] hover:bg-[#721833] text-white text-xs font-semibold uppercase tracking-wider transition shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {shippingLoading ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Generating Delhivery AWB...</span>
                      </>
                    ) : (
                      <>
                        <Truck size={14} />
                        <span>Ship via Delhivery Express (Generate AWB & Label)</span>
                      </>
                    )}
                  </button>
                  <p className="text-[11px] text-gray-400 mt-1.5">
                    Generates official barcode shipping label, schedules pickup at Chiplun warehouse, and changes order status to Shipped.
                  </p>
                </div>
              )}
            </div>

            {/* Savana-Style WhatsApp Customer Notifications Card */}
            {selectedOrder.shippingAddress?.phone && (
              <div className="mt-6 p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 shadow-xs">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3 pb-3 border-b border-emerald-200/60 dark:border-emerald-900/50">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                      <MessageCircle size={17} />
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-gray-900 dark:text-white flex items-center gap-1.5">
                        <span>WhatsApp Customer Updates</span>
                        <span className="text-[10px] bg-emerald-600/15 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                          Savana D2C Flow
                        </span>
                      </h4>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        Recipient: <strong>+91 {selectedOrder.shippingAddress.phone.replace(/\D/g, "").slice(-10)}</strong> ({selectedOrder.shippingAddress.fullName || "Customer"})
                      </p>
                    </div>
                  </div>

                  <span className="text-[11px] text-gray-500 dark:text-gray-400 font-mono">
                    Concierge Helpline: +91 73870 20612
                  </span>
                </div>

                <p className="text-xs text-gray-600 dark:text-gray-300 mb-3 font-medium">
                  Click any update stage below to send a formatted order tracking message to the customer on WhatsApp:
                </p>

                {/* Quick 1-Click Update Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {/* 1. Confirmed */}
                  <a
                    href={getWhatsAppUrl(
                      selectedOrder.shippingAddress.phone,
                      generateOrderWhatsAppMessage(selectedOrder, "confirmed")
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="p-3 rounded-xl bg-white dark:bg-[#1E1423] border border-gray-200 dark:border-gray-800 hover:border-emerald-500 hover:shadow-xs transition flex flex-col justify-between group"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-900 dark:text-white mb-1">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                        1. Confirmed
                      </span>
                      <ExternalLink size={12} className="text-gray-400 group-hover:text-emerald-600 transition" />
                    </div>
                    <span className="text-[10px] text-gray-500 dark:text-gray-400">
                      Artisanal packing started in Chiplun atelier.
                    </span>
                  </a>

                  {/* 2. Dispatched with Delhivery */}
                  <a
                    href={getWhatsAppUrl(
                      selectedOrder.shippingAddress.phone,
                      generateOrderWhatsAppMessage(selectedOrder, "shipped")
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="p-3 rounded-xl bg-white dark:bg-[#1E1423] border border-gray-200 dark:border-gray-800 hover:border-emerald-500 hover:shadow-xs transition flex flex-col justify-between group"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-900 dark:text-white mb-1">
                      <span className="flex items-center gap-1.5">
                        <Truck size={14} className="text-blue-600 shrink-0" />
                        2. Dispatched
                      </span>
                      <ExternalLink size={12} className="text-gray-400 group-hover:text-emerald-600 transition" />
                    </div>
                    <span className="text-[10px] text-gray-500 dark:text-gray-400">
                      Sends live Delhivery AWB &amp; tracking link.
                    </span>
                  </a>

                  {/* 3. Out for Delivery / Arriving Today */}
                  <a
                    href={getWhatsAppUrl(
                      selectedOrder.shippingAddress.phone,
                      generateOrderWhatsAppMessage(selectedOrder, "out_for_delivery")
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="p-3 rounded-xl bg-white dark:bg-[#1E1423] border border-gray-200 dark:border-gray-800 hover:border-emerald-500 hover:shadow-xs transition flex flex-col justify-between group"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-900 dark:text-white mb-1">
                      <span className="flex items-center gap-1.5">
                        <Clock size={14} className="text-amber-600 shrink-0" />
                        3. Arriving Today
                      </span>
                      <ExternalLink size={12} className="text-gray-400 group-hover:text-emerald-600 transition" />
                    </div>
                    <span className="text-[10px] text-gray-500 dark:text-gray-400">
                      Alerts client the parcel is out for delivery.
                    </span>
                  </a>

                  {/* 4. Delivered */}
                  <a
                    href={getWhatsAppUrl(
                      selectedOrder.shippingAddress.phone,
                      generateOrderWhatsAppMessage(selectedOrder, "delivered")
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="p-3 rounded-xl bg-white dark:bg-[#1E1423] border border-gray-200 dark:border-gray-800 hover:border-emerald-500 hover:shadow-xs transition flex flex-col justify-between group"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-900 dark:text-white mb-1">
                      <span className="flex items-center gap-1.5">
                        <Sparkles size={14} className="text-purple-600 shrink-0" />
                        4. Delivered
                      </span>
                      <ExternalLink size={12} className="text-gray-400 group-hover:text-emerald-600 transition" />
                    </div>
                    <span className="text-[10px] text-gray-500 dark:text-gray-400">
                      Confirms delivery &amp; requests review (+100 pts).
                    </span>
                  </a>
                </div>

                {/* Post-Delivery Customer Feedback Box */}
                {selectedOrder.orderStatus === "Delivered" && (
                  <div className="mt-4 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                        <Sparkles size={14} className="text-emerald-600" />
                        <span>Post-Delivery Customer Feedback</span>
                      </div>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                        Send feedback request on WhatsApp (+100 Privilege Points). Once submitted, review lands in <Link to="/admin/reviews" className="underline font-bold">Admin Reviews</Link>!
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {selectedOrder.shippingAddress?.phone && (
                        <a
                          href={getWhatsAppUrl(
                            selectedOrder.shippingAddress.phone,
                            generateOrderWhatsAppMessage(selectedOrder, "delivered")
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageCircle size={14} />
                          <span>Send WhatsApp Message</span>
                          <ExternalLink size={11} />
                        </a>
                      )}

                      <a
                        href={`/feedback?order=${selectedOrder._id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-xl border border-emerald-600 bg-white dark:bg-[#1E1423] text-emerald-800 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-50 transition inline-flex items-center gap-1"
                      >
                        <span>Test Form (Localhost)</span>
                        <ExternalLink size={11} />
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          const url = `${window.location.origin}/feedback?order=${selectedOrder._id}`;
                          navigator.clipboard.writeText(url);
                          alert("Feedback link copied to clipboard:\n" + url);
                        }}
                        className="px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#1E1423] text-gray-700 dark:text-gray-200 text-xs font-medium hover:bg-gray-50 transition cursor-pointer"
                      >
                        Copy Link
                      </button>
                    </div>
                  </div>
                )}

                {/* 5. Cancelled Notice if Cancelled */}
                {selectedOrder.orderStatus === "Cancelled" && (
                  <div className="mt-3">
                    <a
                      href={getWhatsAppUrl(
                        selectedOrder.shippingAddress.phone,
                        generateOrderWhatsAppMessage(selectedOrder, "cancelled")
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 hover:border-red-500 transition flex items-center justify-between group"
                    >
                      <div>
                        <div className="text-xs font-semibold text-red-700 dark:text-red-300">
                          ⚠️ Send Cancellation Notice to Client
                        </div>
                        <div className="text-[11px] text-red-600 dark:text-red-400 mt-0.5">
                          Sends reason: &ldquo;{selectedOrder.cancellationReason || "Cancelled by store administrator"}&rdquo; and refund info.
                        </div>
                      </div>
                      <ExternalLink size={14} className="text-red-500 group-hover:scale-110 transition shrink-0" />
                    </a>
                  </div>
                )}
              </div>
            )}

          </div>

        </div>

      )}

    </div>
  </>
);

}

function Card({ title, value }) {
  return (
    <div className="bg-white dark:bg-[#18101C] rounded-2xl shadow-sm border border-[#E8E2DC]/60 dark:border-[#2C1F32] p-5 transition-colors">
      <div className="text-gray-500 dark:text-gray-400 text-xs font-medium uppercase tracking-wider">{title}</div>
      <div className="text-2xl font-bold font-serif text-gray-900 dark:text-[#FAF5EF] mt-2">{value}</div>
    </div>
  );
}

export default Orders;
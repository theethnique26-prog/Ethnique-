import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import orderApi from "../../services/orderApi";
import { API_BASE, getProductionShareableUrl } from "../../services/apiConfig";
import {
  Truck,
  Package,
  ExternalLink,
  Loader2,
  MessageCircle,
  CheckCircle2,
  Clock,
  Sparkles,
  MessageSquare,
  FileText,
  XCircle,
  Mail,
  Copy,
  Save,
  Search,
  Edit3,
  RotateCcw,
  Send,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  generateOrderWhatsAppMessage,
  getWhatsAppUrl,
} from "../../utils/whatsappTemplates";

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

const COURIER_PRESETS = [
  "Delhivery",
  "India Post (Speed Post)",
  "DTDC",
  "Blue Dart",
  "Professional Courier",
  "Shree Maruti Courier",
  "Shree Anjani Courier",
  "Trackon Courier",
  "XpressBees",
  "Local / Hand Delivery",
];

const WP_TEMPLATES = [
  { key: "confirm_request", label: "Ask Confirm" },
  { key: "confirmed", label: "Confirmed" },
  { key: "packed", label: "Parcel Packed" },
  { key: "shipped", label: "Dispatched" },
  { key: "out_for_delivery", label: "Arriving Today" },
  { key: "delivered", label: "Ask Feedback" },
  { key: "cancelled", label: "Cancelled" },
];

const openProtectedDocument = async (path) => {
  try {
    const token =
      localStorage.getItem("token") || localStorage.getItem("adminToken");
    const res = await fetch(`${API_BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error(`Failed to open document (${res.status})`);
    }
    const html = await res.text();
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  } catch (err) {
    console.error("Protected document error:", err);
    toast.error(err.message || "Unable to open document. Please log in again.");
  }
};

function Orders() {
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({});
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [savingCourier, setSavingCourier] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);

  // Admin editable courier info for WhatsApp parcel packed / dispatch message
  const [courierForm, setCourierForm] = useState({
    shippingProvider: "DTDC",
    waybill: "",
    trackingUrl: "",
  });

  // Editable WhatsApp Message Composer state
  const [wpComposer, setWpComposer] = useState({
    open: false,
    order: null,
    type: "confirm_request",
    message: "",
  });

  const openWpComposer = (order, type = "confirm_request") => {
    if (!order?.shippingAddress?.phone) {
      toast.error("No phone number found for this customer.");
      return;
    }
    setWpComposer({
      open: true,
      order,
      type,
      message: generateOrderWhatsAppMessage(order, type),
    });
  };

  const switchWpTemplate = (type) => {
    if (!wpComposer.order) return;
    setWpComposer((prev) => ({
      ...prev,
      type,
      message: generateOrderWhatsAppMessage(prev.order, type),
    }));
  };

  const handleSendWpComposer = () => {
    if (!wpComposer.order?.shippingAddress?.phone) return;
    if (!wpComposer.message.trim()) {
      toast.error("Message cannot be empty.");
      return;
    }
    const url = getWhatsAppUrl(
      wpComposer.order.shippingAddress.phone,
      wpComposer.message
    );
    if (url) {
      window.open(url, "_blank", "noopener,noreferrer");
      toast.success("Opening WhatsApp with your edited message!");
    }
  };

  const handleCopyWpText = async (text, label = "WhatsApp") => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} message copied!`);
    } catch {
      toast.error("Could not copy message. Please copy manually.");
    }
  };

  const syncCourierForm = (order) => {
    setCourierForm({
      shippingProvider: order?.shippingProvider || "",
      waybill: order?.waybill || "",
      trackingUrl: order?.trackingUrl || "",
    });
  };

  // Build an order object merged with current unsaved courier edits for live WP preview/send
  const orderWithCourierDraft = selectedOrder
    ? {
        ...selectedOrder,
        shippingProvider: courierForm.shippingProvider,
        waybill: courierForm.waybill,
        trackingUrl: courierForm.trackingUrl,
      }
    : null;

  const handleView = async (id) => {
    try {
      setLoadingOrder(true);
      const data = await orderApi.getOrder(id);
      setSelectedOrder(data.order);
      syncCourierForm(data.order);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load order details");
    } finally {
      setLoadingOrder(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    try {
      const data = await orderApi.getOrders();
      setOrders(data.orders || []);
      setStats(data.stats || {});
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveCourier = async ({
    nextStatus = null,
    openWhatsAppType = null,
  } = {}) => {
    if (!selectedOrder) return;
    const provider = courierForm.shippingProvider.trim();
    if (!provider) {
      toast.error("Please enter or select a courier service name.");
      return;
    }

    setSavingCourier(true);
    try {
      const payload = {
        shippingProvider: provider,
        waybill: courierForm.waybill.trim(),
        trackingUrl: courierForm.trackingUrl.trim(),
        courierStatus: nextStatus || selectedOrder.courierStatus || "Packed",
      };
      if (nextStatus) {
        payload.orderStatus = nextStatus;
      }

      const res = await orderApi.updateCourierDetails(
        selectedOrder._id,
        payload
      );
      if (res?.success && res.order) {
        setSelectedOrder(res.order);
        syncCourierForm(res.order);
        loadOrders();
        toast.success(
          nextStatus
            ? `Saved courier details & updated order to "${nextStatus}"!`
            : "Courier & tracking details saved!"
        );

        if (openWhatsAppType && res.order.shippingAddress?.phone) {
          openWpComposer(res.order, openWhatsAppType);
        }
      } else {
        toast.error(res?.message || "Failed to save courier details");
      }
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to save courier details");
    } finally {
      setSavingCourier(false);
    }
  };

  const handleStatusChange = async (orderId, status) => {
    try {
      let cancellationReason = "";
      if (status === "Cancelled") {
        const reasonInput = window.prompt(
          "Please enter the reason for cancelling this order (this will be shown to the customer and emailed to them):",
          "Out of stock / Customer requested cancellation"
        );
        if (reasonInput === null) return;
        cancellationReason =
          reasonInput.trim() || "Cancelled by store administrator";
      }

      await orderApi.updateStatus(orderId, status, cancellationReason);
      loadOrders();

      const data = await orderApi.getOrder(orderId);
      setSelectedOrder(data.order);
      syncCourierForm(data.order);

      toast.success(`Order status updated to "${status}"`);
    } catch (err) {
      console.error(err);
      toast.error("Failed to update order status");
    }
  };

  const handleApprovalChange = async (orderId, nextApproval) => {
    try {
      let reason = "";
      if (nextApproval === "Declined") {
        const input = window.prompt(
          "Reason for declining / cancelling this order (optional):",
          "Customer requested cancellation"
        );
        if (input === null) return;
        reason = input.trim();
      }
      const res = await orderApi.updateClientApproval(
        orderId,
        nextApproval,
        reason
      );
      if (res?.success && res.order) {
        setSelectedOrder(res.order);
        syncCourierForm(res.order);
        loadOrders();
        toast.success(`Client approval marked as "${nextApproval}"`);
      }
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to update client approval");
    }
  };

  const handleResendEmail = async (orderId) => {
    setResendingEmail(true);
    try {
      const res = await orderApi.resendStatusEmail(orderId);
      if (res.success) {
        toast.success("Status email resent to client and store admin!");
      }
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Failed to resend email notification");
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
      toast.success("Order deleted");
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete order");
    }
  };

  // Always uses deployed production URL (never localhost)
  const getFeedbackUrl = (order) => {
    const tokenPart = order?.actionToken
      ? `&t=${encodeURIComponent(order.actionToken)}`
      : "";
    return getProductionShareableUrl(
      `/feedback?order=${order._id}${tokenPart}`
    );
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
      order.orderId?.toLowerCase().includes(q) ||
      (order.shippingProvider &&
        order.shippingProvider.toLowerCase().includes(q)) ||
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
              Manage orders, save courier details &amp; edit/send WhatsApp updates
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              placeholder="Search order ID, courier, tracking or phone..."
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
          <Card
            title="Revenue"
            value={`₹${Number(stats.revenue || 0).toLocaleString("en-IN")}`}
          />
        </div>

        <div className="bg-white dark:bg-[#18101C] rounded-3xl shadow-sm border border-[#E8E2DC]/80 dark:border-[#2C1F32] overflow-x-auto transition-colors">
          <table className="w-full min-w-[780px]">
            <thead className="bg-gray-100 dark:bg-[#120B15]">
              <tr>
                <th className="p-4 text-left text-xs uppercase tracking-wider">
                  Customer
                </th>
                <th className="p-4 text-left text-xs uppercase tracking-wider">
                  Status / Courier
                </th>
                <th className="p-4 text-left text-xs uppercase tracking-wider">
                  Client Approval
                </th>
                <th className="p-4 text-left text-xs uppercase tracking-wider">
                  Payment
                </th>
                <th className="p-4 text-left text-xs uppercase tracking-wider">
                  Total
                </th>
                <th className="p-4 text-left text-xs uppercase tracking-wider">
                  Date
                </th>
                <th className="p-4 text-left text-xs uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {filteredOrders.map((order) => (
                <tr
                  key={order._id}
                  className="border-t border-gray-100 dark:border-[#2C1F32]"
                >
                  <td className="p-4">
                    <div className="font-medium text-gray-900 dark:text-white">
                      {order.customer?.name || order.shippingAddress?.fullName}
                    </div>
                    <div className="text-xs text-gray-500">
                      {order.customer?.email}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        {order.orderId ||
                          `ETH-SAR-${order._id.slice(-4).toUpperCase()}`}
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
                      {(order.waybill || order.shippingProvider) && (
                        <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono font-semibold flex items-center gap-1">
                          <Truck size={10} />
                          <span>
                            {order.shippingProvider || "Courier"}
                            {order.waybill ? `: ${order.waybill}` : ""}
                          </span>
                        </div>
                      )}
                    </div>
                  </td>

                  <td className="p-4">
                    {order.customerConfirmation === "Confirmed" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 size={12} /> Confirmed
                      </span>
                    ) : order.customerConfirmation === "Declined" ? (
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200"
                        title={
                          order.customerDeclineReason || "Declined by customer"
                        }
                      >
                        <XCircle size={12} /> Declined
                      </span>
                    ) : order.orderStatus === "Cancelled" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                        <XCircle size={12} /> Cancelled
                      </span>
                    ) : order.orderStatus === "Delivered" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 size={12} /> Completed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                        <Clock size={12} /> Awaiting
                      </span>
                    )}
                  </td>

                  <td className="p-4 text-sm">{order.paymentStatus}</td>
                  <td className="p-4 text-sm font-semibold">
                    ₹{order.totalAmount}
                  </td>
                  <td className="p-4 text-xs text-gray-500">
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
                      <button
                        type="button"
                        onClick={() =>
                          openWpComposer(order, "confirm_request")
                        }
                        title="Edit & send WhatsApp 1-Click Order Confirmation / Cancel message"
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition shadow-2xs"
                      >
                        <MessageSquare size={12} />
                        <span>Ask WP</span>
                      </button>
                    )}

                    {order.shippingAddress?.phone && (
                      <button
                        type="button"
                        onClick={() => openWpComposer(order, "packed")}
                        title="Edit & send Parcel Packed + Courier & Order Details on WhatsApp"
                        className="px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition shadow-2xs"
                      >
                        <Package size={12} />
                        <span>Packed WP</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        openProtectedDocument(`/delhivery/invoice/${order._id}`)
                      }
                      title="Print Tax Invoice (GST Bill)"
                      className="px-2.5 py-1 bg-[#6D1830] text-white rounded-lg hover:bg-[#571225] text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition"
                    >
                      <FileText size={12} />
                      <span>Bill</span>
                    </button>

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

        {/* Order Details Modal */}
        {selectedOrder && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-40 p-4">
            <div className="bg-white dark:bg-[#18101C] rounded-2xl w-full max-w-[880px] max-h-[92vh] overflow-y-auto p-6 sm:p-8 text-gray-900 dark:text-gray-100">
              <div className="flex flex-wrap justify-between items-center gap-3 mb-6 pb-4 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-2xl font-bold font-serif">
                    Order Details
                  </h2>
                  <span className="font-mono text-xs px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-300 dark:border-emerald-800">
                    {selectedOrder.orderId ||
                      `ETH-SAR-${selectedOrder._id.slice(-4).toUpperCase()}`}
                  </span>
                  <span
                    className="font-mono text-xs px-2.5 py-1 rounded-full bg-[#6D1830]/10 text-[#6D1830] dark:text-[#E5C583] border border-[#6D1830]/20 font-bold"
                    title="Tax Invoice Number"
                  >
                    Invoice: {selectedOrder.invoiceNo || `ETH-INV-SAR-${selectedOrder._id.slice(-4).toUpperCase()}`}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openProtectedDocument(
                        `/delhivery/invoice/${selectedOrder._id}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#6D1830] hover:bg-[#571225] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                    title="Print Official GST Tax Invoice"
                  >
                    <FileText size={13} />
                    <span>Tax Invoice (Bill)</span>
                  </button>

                  <button
                    onClick={() => setSelectedOrder(null)}
                    className="text-2xl hover:text-gray-600 px-2 leading-none cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              </div>

              {/* Client WhatsApp Approval Status Card */}
              <div
                className={`mb-6 p-4 rounded-2xl border ${
                  selectedOrder.customerConfirmation === "Confirmed"
                    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800"
                    : selectedOrder.customerConfirmation === "Declined"
                    ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800"
                    : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800"
                }`}
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs uppercase tracking-wider font-bold text-gray-600 dark:text-gray-400">
                        Client WhatsApp Confirmation
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
                          selectedOrder.customerConfirmation === "Confirmed"
                            ? "bg-emerald-200 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
                            : selectedOrder.customerConfirmation === "Declined"
                            ? "bg-rose-200 dark:bg-rose-900 text-rose-800 dark:text-rose-200"
                            : "bg-amber-200 dark:bg-amber-900 text-amber-800 dark:text-amber-200"
                        }`}
                      >
                        {selectedOrder.customerConfirmation === "Confirmed" && (
                          <CheckCircle2 size={12} />
                        )}
                        {selectedOrder.customerConfirmation === "Declined" && (
                          <XCircle size={12} />
                        )}
                        {selectedOrder.customerConfirmation ||
                          "Pending Response"}
                      </span>
                    </div>

                    {selectedOrder.customerConfirmation === "Confirmed" && (
                      <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-1">
                        Client clicked <strong>Confirm Order</strong> on{" "}
                        {selectedOrder.customerConfirmedAt
                          ? new Date(
                              selectedOrder.customerConfirmedAt
                            ).toLocaleString()
                          : "WhatsApp link"}
                        . Ready to pack and share courier details on WhatsApp!
                      </p>
                    )}

                    {selectedOrder.customerConfirmation === "Declined" && (
                      <p className="text-xs text-rose-800 dark:text-rose-300 mt-1">
                        Client clicked <strong>Cancel Order</strong>. Reason:{" "}
                        <strong>
                          {selectedOrder.customerDeclineReason ||
                            "Order cancelled by client"}
                        </strong>
                      </p>
                    )}

                    {(!selectedOrder.customerConfirmation ||
                      selectedOrder.customerConfirmation === "Pending") && (
                      <p className="text-xs text-amber-800 dark:text-amber-300 mt-1">
                        Awaiting client WhatsApp 1-tap confirmation.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {selectedOrder.customerConfirmation !== "Confirmed" && (
                      <button
                        type="button"
                        onClick={() =>
                          handleApprovalChange(selectedOrder._id, "Confirmed")
                        }
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white dark:bg-[#120B15] border border-emerald-500 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 text-xs font-semibold transition cursor-pointer"
                        title="Manually mark approved (e.g. customer confirmed via call or WhatsApp reply)"
                      >
                        <CheckCircle2 size={13} />
                        <span>Mark Confirmed</span>
                      </button>
                    )}

                    {selectedOrder.customerConfirmation !== "Declined" &&
                      !["Shipped", "In Transit", "Out for Delivery", "Delivered"].includes(
                        selectedOrder.orderStatus
                      ) && (
                        <button
                          type="button"
                          onClick={() =>
                            handleApprovalChange(selectedOrder._id, "Declined")
                          }
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white dark:bg-[#120B15] border border-rose-400 text-rose-700 dark:text-rose-300 hover:bg-rose-50 text-xs font-semibold transition cursor-pointer"
                        >
                          <XCircle size={13} />
                          <span>Mark Declined</span>
                        </button>
                      )}

                    {selectedOrder.shippingAddress?.phone && (
                      <button
                        type="button"
                        onClick={() =>
                          openWpComposer(selectedOrder, "confirm_request")
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition shrink-0 cursor-pointer"
                      >
                        <Edit3 size={13} />
                        <span>Edit &amp; Send Confirm WP</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-1 text-sm">
                  <h3 className="font-semibold mb-2 text-[#6D1830] dark:text-[#E5C583]">
                    Customer
                  </h3>
                  <p>
                    <strong>Name:</strong> {selectedOrder.customer?.name}
                  </p>
                  <p>
                    <strong>Email:</strong> {selectedOrder.customer?.email}
                  </p>
                  <p>
                    <strong>Payment:</strong> {selectedOrder.paymentMethod} (
                    {selectedOrder.paymentStatus})
                  </p>
                  <p>
                    <strong>Total:</strong> ₹{selectedOrder.totalAmount}
                  </p>
                </div>

                <div className="space-y-0.5 text-sm">
                  <h3 className="font-semibold mb-2 text-[#6D1830] dark:text-[#E5C583]">
                    Shipping Address
                  </h3>
                  <p className="font-medium">
                    {selectedOrder.shippingAddress?.fullName}
                  </p>
                  <p>{selectedOrder.shippingAddress?.phone}</p>
                  <p>{selectedOrder.shippingAddress?.addressLine1}</p>
                  {selectedOrder.shippingAddress?.addressLine2 && (
                    <p>{selectedOrder.shippingAddress.addressLine2}</p>
                  )}
                  <p>
                    {selectedOrder.shippingAddress?.city},{" "}
                    {selectedOrder.shippingAddress?.state} -{" "}
                    {selectedOrder.shippingAddress?.pincode}
                  </p>
                </div>
              </div>

              <hr className="my-5 border-gray-200 dark:border-gray-800" />

              <h3 className="font-semibold mb-3">Products</h3>
              <div className="space-y-3">
                {selectedOrder.items.map((item) => (
                  <div
                    key={item.product?._id || item.name}
                    className="flex items-center gap-4 border border-gray-200 dark:border-gray-800 rounded-xl p-3"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-16 h-16 rounded-xl object-cover"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-sm sm:text-base truncate">
                        {item.name}
                      </h4>
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-[#6D1830] dark:text-amber-300 border border-[#8B1E3F]/20 font-bold inline-block mt-1">
                        SKU:{" "}
                        {item.sku ||
                          item.product?.sku ||
                          (item.product?._id
                            ? `ETH-${String(item.product._id)
                                .slice(-6)
                                .toUpperCase()}`
                            : "ETH-PROD")}
                      </span>
                      <p className="text-xs text-gray-500 mt-1">
                        Qty: {item.quantity} × ₹{item.price}
                      </p>
                    </div>
                    <div className="font-bold text-base">
                      ₹{item.price * item.quantity}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-4">
                <div>
                  <label className="block font-semibold text-xs uppercase tracking-wider text-gray-500 mb-1">
                    Order Status
                  </label>
                  <select
                    value={selectedOrder.orderStatus}
                    onChange={(e) =>
                      handleStatusChange(selectedOrder._id, e.target.value)
                    }
                    className="border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#120B15] rounded-lg px-3 py-2 text-sm"
                  >
                    {ORDER_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedOrder.orderStatus === "Cancelled" && (
                  <div className="flex-1 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                    <strong className="block mb-0.5">
                      Cancellation Reason:
                    </strong>
                    <span>
                      {selectedOrder.cancellationReason ||
                        "No specific reason provided."}
                    </span>
                  </div>
                )}
              </div>

              {/* Parcel Packed & Courier Details (WhatsApp Share Hub) */}
              <div className="mt-6 p-5 rounded-2xl bg-sky-50/70 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-800/60 space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center">
                    <Package size={18} />
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm text-gray-900 dark:text-white">
                      Parcel Packed &amp; Courier Details (Edit &amp; Send via
                      WhatsApp)
                    </h4>
                    <p className="text-[11px] text-gray-600 dark:text-gray-400">
                      Enter courier partner &amp; tracking info, save it, then
                      edit and send the message directly to the customer on
                      WhatsApp.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Courier Service Name *
                    </label>
                    <input
                      list="courier-presets"
                      type="text"
                      value={courierForm.shippingProvider}
                      onChange={(e) =>
                        setCourierForm((prev) => ({
                          ...prev,
                          shippingProvider: e.target.value,
                        }))
                      }
                      placeholder="e.g. DTDC, India Post, Blue Dart"
                      className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#120B15] text-xs focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                    <datalist id="courier-presets">
                      {COURIER_PRESETS.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Tracking / AWB Number
                    </label>
                    <input
                      type="text"
                      value={courierForm.waybill}
                      onChange={(e) =>
                        setCourierForm((prev) => ({
                          ...prev,
                          waybill: e.target.value,
                        }))
                      }
                      placeholder="e.g. D123456789"
                      className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#120B15] text-xs font-mono focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Tracking Link (Optional)
                    </label>
                    <input
                      type="text"
                      value={courierForm.trackingUrl}
                      onChange={(e) =>
                        setCourierForm((prev) => ({
                          ...prev,
                          trackingUrl: e.target.value,
                        }))
                      }
                      placeholder="https://www.dtdc.in/tracking.asp"
                      className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#120B15] text-xs font-mono focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={savingCourier}
                    onClick={() => handleSaveCourier()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-sky-600 bg-white dark:bg-[#120B15] text-sky-800 dark:text-sky-300 hover:bg-sky-50 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    {savingCourier ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Save size={13} />
                    )}
                    <span>Save Details</span>
                  </button>

                  {selectedOrder.shippingAddress?.phone && (
                    <>
                      <button
                        type="button"
                        disabled={savingCourier}
                        onClick={() =>
                          handleSaveCourier({
                            nextStatus: "Packed",
                            openWhatsAppType: "packed",
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-50"
                      >
                        <Package size={13} />
                        <span>Mark Packed &amp; Edit WP</span>
                      </button>

                      <button
                        type="button"
                        disabled={savingCourier}
                        onClick={() =>
                          handleSaveCourier({
                            nextStatus: "Shipped",
                            openWhatsAppType: "shipped",
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-50"
                      >
                        <Truck size={13} />
                        <span>Mark Dispatched &amp; Edit WP</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* WhatsApp Quick Customer Updates Hub */}
              {selectedOrder.shippingAddress?.phone && (
                <div className="mt-6 p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 shadow-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2 mb-3 pb-3 border-b border-emerald-200/60 dark:border-emerald-900/50">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                        <MessageCircle size={17} />
                      </div>
                      <div>
                        <h4 className="font-semibold text-sm text-gray-900 dark:text-white">
                          All WhatsApp Customer Updates (Editable Before Send)
                        </h4>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400">
                          Recipient:{" "}
                          <strong>
                            +91{" "}
                            {selectedOrder.shippingAddress.phone
                              .replace(/\D/g, "")
                              .slice(-10)}
                          </strong>{" "}
                          ({selectedOrder.shippingAddress.fullName || "Customer"}
                          ) &bull; Uses live{" "}
                          <strong>https://www.theethnique.com</strong> links
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    {[
                      {
                        key: "confirmed",
                        label: "1. Confirmed",
                        desc: "Order confirmed & inspection started.",
                        icon: CheckCircle2,
                        color: "text-emerald-600",
                      },
                      {
                        key: "packed",
                        label: "2. Parcel Packed",
                        desc: "Order items + courier service & tracking.",
                        icon: Package,
                        color: "text-sky-600",
                      },
                      {
                        key: "shipped",
                        label: "3. Dispatched",
                        desc: "Courier name, tracking ID & link.",
                        icon: Truck,
                        color: "text-indigo-600",
                      },
                      {
                        key: "out_for_delivery",
                        label: "4. Arriving Today",
                        desc: "Alerts client parcel is out for delivery.",
                        icon: Clock,
                        color: "text-amber-600",
                      },
                      {
                        key: "delivered",
                        label: "5. Ask Feedback",
                        desc: "Requests review & unlocks +100 pts.",
                        icon: Sparkles,
                        color: "text-purple-600",
                      },
                    ].map((stage) => {
                      const Icon = stage.icon;
                      const draftOrder = orderWithCourierDraft || selectedOrder;
                      return (
                        <button
                          key={stage.key}
                          type="button"
                          onClick={() => openWpComposer(draftOrder, stage.key)}
                          className="text-left p-3 rounded-xl bg-white dark:bg-[#1E1423] border border-gray-200 dark:border-gray-800 hover:border-emerald-500 hover:shadow-xs transition flex flex-col justify-between group cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-xs font-semibold text-gray-900 dark:text-white mb-1 w-full">
                            <span className="flex items-center gap-1.5">
                              <Icon
                                size={14}
                                className={`${stage.color} shrink-0`}
                              />
                              {stage.label}
                            </span>
                            <Edit3
                              size={11}
                              className="text-gray-400 group-hover:text-emerald-600 transition shrink-0"
                            />
                          </div>
                          <span className="text-[10px] text-gray-500 dark:text-gray-400">
                            {stage.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Signed Feedback Request Box */}
                  <div className="mt-4 p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                        <Sparkles size={14} className="text-purple-600" />
                        <span>
                          Feedback-Asking WhatsApp Message (+100 Points)
                        </span>
                      </div>
                      <p className="text-[11px] text-purple-700 dark:text-purple-300 mt-0.5">
                        Uses the deployed{" "}
                        <strong>https://www.theethnique.com</strong> signed
                        link. Reviews land in{" "}
                        <Link
                          to="/admin/reviews"
                          className="underline font-bold"
                        >
                          Admin Reviews
                        </Link>
                        .
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          openWpComposer(selectedOrder, "delivered")
                        }
                        className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 size={13} />
                        <span>Edit &amp; Send Feedback WP</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const url = getFeedbackUrl(selectedOrder);
                          navigator.clipboard.writeText(url);
                          toast.success("Production feedback link copied!");
                        }}
                        className="px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#1E1423] text-gray-700 dark:text-gray-200 text-xs font-medium hover:bg-gray-50 transition cursor-pointer inline-flex items-center gap-1"
                      >
                        <Copy size={12} />
                        <span>Copy Link</span>
                      </button>
                    </div>
                  </div>

                  {selectedOrder.orderStatus === "Cancelled" && (
                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() =>
                          openWpComposer(selectedOrder, "cancelled")
                        }
                        className="w-full text-left p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 hover:border-red-500 transition flex items-center justify-between group cursor-pointer"
                      >
                        <div>
                          <div className="text-xs font-semibold text-red-700 dark:text-red-300">
                            Edit &amp; Send Cancellation Notice on WhatsApp
                          </div>
                          <div className="text-[11px] text-red-600 dark:text-red-400 mt-0.5">
                            Reason: &ldquo;
                            {selectedOrder.cancellationReason ||
                              "Cancelled by store administrator"}
                            &rdquo;
                          </div>
                        </div>
                        <Edit3
                          size={14}
                          className="text-red-500 group-hover:scale-110 transition shrink-0"
                        />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Automated Email Notification Hub */}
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
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-300">
                      Client:{" "}
                      <strong>
                        {selectedOrder.customer?.email || "No customer email"}
                      </strong>{" "}
                      &bull; Admin: <strong>theethnique26@gmail.com</strong>
                    </p>
                  </div>

                  <button
                    onClick={() => handleResendEmail(selectedOrder._id)}
                    disabled={resendingEmail}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#120B15] hover:bg-gray-50 border border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-200 text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-50"
                  >
                    {resendingEmail ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Mail
                        size={13}
                        className="text-[#6D1830] dark:text-[#E5C583]"
                      />
                    )}
                    <span>
                      {resendingEmail ? "Sending..." : "Resend Status Email"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Editable WhatsApp Message Composer Modal */}
        {wpComposer.open && wpComposer.order && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-[#18101C] rounded-3xl w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6 shadow-2xl border border-emerald-200 dark:border-emerald-900/60 space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <MessageCircle size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-serif font-bold text-gray-900 dark:text-white">
                      Edit &amp; Send WhatsApp Message
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      To:{" "}
                      <strong>
                        {wpComposer.order.shippingAddress?.fullName ||
                          wpComposer.order.customer?.name ||
                          "Customer"}
                      </strong>{" "}
                      (+91{" "}
                      {String(wpComposer.order.shippingAddress?.phone || "")
                        .replace(/\D/g, "")
                        .slice(-10)}
                      ) &bull; Order{" "}
                      <span className="font-mono font-semibold">
                        {wpComposer.order.orderId ||
                          `#${String(wpComposer.order._id).slice(-6).toUpperCase()}`}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setWpComposer((prev) => ({ ...prev, open: false }))
                  }
                  className="text-2xl text-gray-400 hover:text-gray-700 dark:hover:text-white leading-none px-1 cursor-pointer"
                >
                  ×
                </button>
              </div>

              {/* Template switcher pills */}
              <div className="flex flex-wrap gap-1.5">
                {WP_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => switchWpTemplate(tpl.key)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                      wpComposer.type === tpl.key
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "bg-gray-100 dark:bg-[#120B15] text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#2C1F32]"
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>

              {/* Editable textarea */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Message Text (edit anything before sending)
                  </label>
                  <button
                    type="button"
                    onClick={() => switchWpTemplate(wpComposer.type)}
                    className="inline-flex items-center gap-1 text-[11px] text-gray-500 hover:text-[#6D1830] dark:hover:text-[#E5C583] cursor-pointer"
                  >
                    <RotateCcw size={11} /> Reset Template
                  </button>
                </div>
                <textarea
                  rows={14}
                  value={wpComposer.message}
                  onChange={(e) =>
                    setWpComposer((prev) => ({
                      ...prev,
                      message: e.target.value,
                    }))
                  }
                  className="w-full p-3.5 rounded-2xl border border-gray-300 dark:border-[#38283E] bg-[#FAF7F2] dark:bg-[#120B15] text-gray-900 dark:text-gray-100 text-xs sm:text-sm leading-relaxed font-sans focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  All customer links automatically use{" "}
                  <strong>https://www.theethnique.com</strong>. You can use{" "}
                  <code>*bold*</code> formatting for WhatsApp.
                </p>
              </div>

              {/* Composer actions */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-gray-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() =>
                    handleCopyWpText(wpComposer.message, "WhatsApp")
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-[#120B15] text-gray-700 dark:text-gray-200 hover:bg-gray-50 text-xs font-semibold transition cursor-pointer"
                >
                  <Copy size={14} />
                  <span>Copy Text</span>
                </button>

                <button
                  type="button"
                  onClick={handleSendWpComposer}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
                >
                  <Send size={14} />
                  <span>Send on WhatsApp</span>
                  <ExternalLink size={12} />
                </button>
              </div>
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
      <div className="text-gray-500 dark:text-gray-400 text-xs font-medium uppercase tracking-wider">
        {title}
      </div>
      <div className="text-2xl font-bold font-serif text-gray-900 dark:text-[#FAF5EF] mt-2">
        {value}
      </div>
    </div>
  );
}

export default Orders;

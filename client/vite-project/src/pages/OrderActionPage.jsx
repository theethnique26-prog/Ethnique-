import React, { useEffect, useState } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import {
  CheckCircle2,
  XCircle,
  Truck,
  Package,
  Clock,
  Sparkles,
  PhoneCall,
  ArrowRight,
  ShieldCheck,
  Store,
  MapPin,
} from "lucide-react";
import toast from "react-hot-toast";
import { API_BASE } from "../services/apiConfig";

const DECLINE_REASONS = [
  "Ordered by mistake",
  "Need to modify shipping address",
  "Found another saree in the boutique",
  "Delivery timeline doesn't fit my occasion",
  "Changed my mind",
  "Other",
];

export default function OrderActionPage() {
  const { orderId } = useParams();
  const [searchParams] = useSearchParams();
  const initialAction = searchParams.get("action") || "confirm";
  const actionToken = searchParams.get("t") || "";

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionType, setActionType] = useState(initialAction);
  const [selectedReason, setSelectedReason] = useState(DECLINE_REASONS[0]);
  const [customReason, setCustomReason] = useState("");
  const [actionDone, setActionDone] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  useEffect(() => {
    fetchOrderDetails();
  }, [orderId]);

  const fetchOrderDetails = async () => {
    try {
      setLoading(true);
      const query = actionToken ? `?t=${encodeURIComponent(actionToken)}` : "";
      const res = await fetch(`${API_BASE}/orders/action-info/${orderId}${query}`);
      const data = await res.json();
      if (data.success && data.order) {
        setOrder(data.order);
        if (data.order.customerConfirmation === "Confirmed") {
          setActionDone(true);
          setActionMessage("Your order is officially confirmed! Our Chiplun atelier has begun inspection & packing for Delhivery pickup.");
        } else if (data.order.customerConfirmation === "Declined" || data.order.orderStatus === "Cancelled") {
          setActionDone(true);
          setActionMessage("This order has been cancelled as per your request.");
        }
      } else {
        toast.error(data.message || "Order not found");
      }
    } catch (err) {
      console.error("Fetch order action error:", err);
      toast.error("Failed to load order details");
    } finally {
      setLoading(false);
    }
  };

  const handleExecuteAction = async (actionToRun) => {
    try {
      setSubmitting(true);
      const finalReason = selectedReason === "Other" && customReason.trim()
        ? customReason.trim()
        : selectedReason;

      const res = await fetch(`${API_BASE}/orders/${orderId}/customer-action`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: actionToRun,
          reason: finalReason,
          token: actionToken,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setActionDone(true);
        setActionMessage(data.message);
        setOrder((prev) => ({
          ...prev,
          customerConfirmation: actionToRun === "confirm" ? "Confirmed" : "Declined",
          orderStatus: actionToRun === "confirm" ? "Confirmed" : "Cancelled",
        }));
        toast.success(actionToRun === "confirm" ? "Order Confirmed!" : "Order Cancelled");
      } else {
        toast.error(data.message || "Failed to process your request");
      }
    } catch (err) {
      console.error("Action error:", err);
      toast.error("Network error while updating order");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF5EF] dark:bg-[#120B15] p-6">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 border-4 border-[#8B1E3F] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="font-serif text-[#6D1830] dark:text-[#E8C58D] text-sm">
            Retrieving your order from Jayant Saree Center atelier...
          </p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF5EF] dark:bg-[#120B15] p-6">
        <div className="bg-white dark:bg-[#18101C] rounded-3xl p-8 max-w-md w-full text-center shadow-lg border border-[#E8E2DC] dark:border-[#2C1F32]">
          <Package size={48} className="mx-auto text-gray-300 dark:text-gray-600 mb-4" />
          <h2 className="text-2xl font-serif font-bold text-[#6D1830] dark:text-[#E8C58D] mb-2">
            Order Not Found
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-6">
            We could not locate this order reference. Please check your WhatsApp link or contact our boutique concierge.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#8B1E3F] text-white text-xs font-semibold uppercase tracking-wider shadow-md hover:bg-[#721833] transition"
          >
            <span>Visit Boutique Storefront</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    );
  }

  const orderRef = order.orderId || order.orderRef || (order._id ? `ETH-SAR-${order._id.slice(-4).toUpperCase()}` : "");
  const formattedTotal = Number(order.totalAmount || 0).toLocaleString("en-IN");

  return (
    <div className="min-h-screen bg-[#FAF7F5] dark:bg-[#120B15] py-12 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Atelier Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#8B1E3F]/10 dark:bg-[#E8C58D]/15 text-[#8B1E3F] dark:text-[#E8C58D] text-xs uppercase tracking-[0.25em] font-semibold border border-[#8B1E3F]/20 dark:border-[#E8C58D]/30 shadow-xs">
            <Sparkles size={13} />
            <span>Jayant Saree Center Chiplun</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#6D1830] dark:text-[#E8C58D]">
            Order Confirmation Desk
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
            Please confirm your bespoke drape order so our atelier can commence steam inspection and Delhivery courier dispatch.
          </p>
        </div>

        {/* Order Summary Card */}
        <div className="bg-white dark:bg-[#18101C] rounded-3xl p-6 sm:p-8 shadow-sm border border-[#E8E2DC] dark:border-[#2C1F32] space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-[#2C1F32]">
            <div>
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                Order Reference
              </span>
              <span className="font-mono text-xl font-bold text-[#6D1830] dark:text-[#E8C58D]">
                #{orderRef}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block">
                Total Amount
              </span>
              <span className="text-xl font-bold text-gray-900 dark:text-white">
                ₹{formattedTotal}
              </span>
            </div>
          </div>

          {/* Items List with Product ID / SKU */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Ordered Items ({order.items?.length || 0})
            </h3>
            <div className="divide-y divide-gray-100 dark:divide-[#2C1F32]">
              {order.items?.map((item, idx) => (
                <div key={idx} className="pt-3 first:pt-0 flex items-center gap-4">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-16 h-20 rounded-xl object-cover border border-gray-100 dark:border-[#38283E] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="font-serif font-semibold text-sm text-gray-900 dark:text-white truncate">
                      {item.name}
                    </h4>
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 font-mono">
                      Product ID: <span className="text-[#8B1E3F] dark:text-[#E8C58D] font-semibold">{item.sku || item.product?.sku || `ETH-SAR-${idx + 1}`}</span>
                    </div>
                    <div className="text-xs text-gray-600 dark:text-gray-300 mt-1">
                      Qty: {item.quantity || 1} • ₹{Number(item.price || 0).toLocaleString("en-IN")}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Shipping Address */}
          {order.shippingAddress && (
            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-[#201426] border border-gray-100 dark:border-[#38283E] text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-gray-700 dark:text-gray-300 mb-1">
                <MapPin size={14} className="text-[#8B1E3F] dark:text-[#E8C58D]" />
                <span>Delivery Address (Maharashtra Express):</span>
              </div>
              <p className="text-gray-800 dark:text-gray-200 font-medium">
                {order.shippingAddress.fullName} ({order.shippingAddress.phone})
              </p>
              <p className="text-gray-500 dark:text-gray-400">
                {[order.shippingAddress.addressLine1, order.shippingAddress.addressLine2, order.shippingAddress.city, order.shippingAddress.state, order.shippingAddress.pincode].filter(Boolean).join(", ")}
              </p>
            </div>
          )}

          {/* Status Display if Already Completed */}
          {actionDone ? (
            <div className={`p-6 rounded-2xl text-center space-y-3 ${order.customerConfirmation === "Confirmed" ? "bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300" : "bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300"}`}>
              {order.customerConfirmation === "Confirmed" ? (
                <CheckCircle2 size={36} className="mx-auto text-emerald-600" />
              ) : (
                <XCircle size={36} className="mx-auto text-rose-600" />
              )}
              <h3 className="font-serif font-bold text-lg">
                {order.customerConfirmation === "Confirmed" ? "Order Confirmed!" : "Order Cancelled"}
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed max-w-md mx-auto">
                {actionMessage}
              </p>
              <div className="pt-2">
                <a
                  href="https://wa.me/917387020612"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition"
                >
                  <PhoneCall size={13} />
                  <span>Chat with Concierge (+91 73870 20612)</span>
                </a>
              </div>
            </div>
          ) : (
            /* Action Choices: Confirm or Cancel */
            <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-[#2C1F32]">
              <div className="flex rounded-2xl bg-gray-100 dark:bg-[#201426] p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActionType("confirm")}
                  className={`flex-1 py-2.5 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 ${actionType === "confirm" ? "bg-emerald-600 text-white shadow-xs" : "text-gray-600 dark:text-gray-400 hover:text-gray-900"}`}
                >
                  <CheckCircle2 size={15} />
                  <span>Confirm Order</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionType("decline")}
                  className={`flex-1 py-2.5 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 ${actionType === "decline" ? "bg-rose-600 text-white shadow-xs" : "text-gray-600 dark:text-gray-400 hover:text-gray-900"}`}
                >
                  <XCircle size={15} />
                  <span>Cancel Order</span>
                </button>
              </div>

              {actionType === "confirm" ? (
                <div className="p-5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 space-y-4">
                  <div className="space-y-1 text-xs text-emerald-900 dark:text-emerald-200">
                    <p className="font-semibold flex items-center gap-1.5">
                      <Truck size={14} className="text-emerald-600" />
                      Ready for Delhivery Express Courier Dispatch
                    </p>
                    <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                      Tapping confirm authorizes our master atelier in Chiplun to steam-press, pack, and schedule Delhivery pickup for delivery in 2-4 business days.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleExecuteAction("confirm")}
                    className="w-full py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 size={18} />
                    <span>{submitting ? "Confirming Order..." : "Yes, Confirm My Order"}</span>
                  </button>
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 space-y-4 text-xs">
                  <div>
                    <label className="block font-semibold text-rose-950 dark:text-rose-200 mb-1.5">
                      Please tell us why you are cancelling:
                    </label>
                    <select
                      value={selectedReason}
                      onChange={(e) => setSelectedReason(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-[#1e1322] text-gray-900 dark:text-gray-200 text-xs focus:outline-none"
                    >
                      {DECLINE_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedReason === "Other" && (
                    <div>
                      <input
                        type="text"
                        placeholder="Please specify reason..."
                        value={customReason}
                        onChange={(e) => setCustomReason(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-[#1e1322] text-gray-900 dark:text-gray-200 text-xs focus:outline-none"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleExecuteAction("decline")}
                    className="w-full py-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs uppercase tracking-wider shadow-md hover:shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle size={16} />
                    <span>{submitting ? "Cancelling Order..." : "Confirm Order Cancellation"}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Back Link */}
        <div className="text-center pt-2">
          <Link
            to="/"
            className="text-xs text-gray-500 hover:text-[#8B1E3F] dark:hover:text-[#E8C58D] font-medium transition"
          >
            ← Back to The Ethnique Homepage
          </Link>
        </div>
      </div>
    </div>
  );
}

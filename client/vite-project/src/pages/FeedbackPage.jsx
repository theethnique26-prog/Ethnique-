import React, { useState, useEffect } from "react";
import { useSearchParams, Link, useNavigate } from "react-router-dom";
import {
  Star,
  Sparkles,
  CheckCircle2,
  Package,
  Heart,
  MessageSquare,
  ShieldCheck,
  Send,
  ArrowRight,
  Crown,
} from "lucide-react";
import { API_BASE } from "../services/apiConfig";
import toast from "react-hot-toast";

const OCCASIONS = [
  "Festive Drape",
  "Wedding Reception",
  "Temple Celebration",
  "Puja & Rituals",
  "Family Gathering",
  "Daily Elegance",
  "Heirloom Collection",
];

const RATING_DESCRIPTIONS = {
  5: "Exceptional! Heirloom quality & dream drape ✨",
  4: "Loved it! Beautiful fabric & craftsmanship 💖",
  3: "Good drape, comfortable wear 👍",
  2: "Average experience",
  1: "Needs improvement",
};

export default function FeedbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const orderParam = searchParams.get("order") || "";
  const orderToken = searchParams.get("t") || "";
  const nameParam = searchParams.get("name") || "";

  const [loadingOrder, setLoadingOrder] = useState(false);
  const [orderDetails, setOrderDetails] = useState(null);

  // Form states
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [name, setName] = useState(nameParam);
  const [location, setLocation] = useState("");
  const [occasion, setOccasion] = useState("Festive Drape");
  const [short, setShort] = useState("");
  const [full, setFull] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [pointsAwarded, setPointsAwarded] = useState(0);

  // Fetch order context if order parameter provided
  useEffect(() => {
    if (!orderParam) return;

    const fetchOrderContext = async () => {
      setLoadingOrder(true);
      try {
        const token = localStorage.getItem("token");
        const query = orderToken ? `?t=${encodeURIComponent(orderToken)}` : "";
        const res = await fetch(`${API_BASE}/reviews/order-context/${orderParam}${query}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json();
        if (data.success && data.order) {
          setOrderDetails(data.order);
          if (!name && data.order.customerName) {
            setName(data.order.customerName);
          }
          if (data.order.location) {
            setLocation(data.order.location);
          }
        }
      } catch (err) {
        console.log("Order context lookup fallback:", err);
      } finally {
        setLoadingOrder(false);
      }
    };

    fetchOrderContext();
  }, [orderParam, orderToken]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Please provide your name");
      return;
    }
    if (!short.trim() && !full.trim()) {
      toast.error("Please share a short review or experience");
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      const payload = {
        name: name.trim(),
        location: location.trim() || "India",
        occasion: occasion || "Festive Drape",
        rating: Number(rating) || 5,
        short: short.trim() || full.trim().slice(0, 80),
        full: full.trim() || short.trim(),
        orderRef: orderDetails?.orderRef || (orderParam ? orderParam.slice(-6).toUpperCase() : ""),
        orderId: orderDetails?._id || (orderParam.length === 24 ? orderParam : undefined),
        orderToken: orderToken || undefined,
        productName: orderDetails?.items?.[0]?.name || "",
      };

      const res = await fetch(`${API_BASE}/reviews/feedback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setPointsAwarded(Number(data.pointsAwarded) || 0);
        setSubmitted(true);
        toast.success("Thank you! Your feedback has been received.");
      } else {
        toast.error(data.message || "Failed to submit review");
      }
    } catch (err) {
      console.error("Submit feedback error:", err);
      toast.error("Network error while submitting feedback");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full bg-white dark:bg-[#18101C] rounded-3xl p-8 sm:p-10 border border-[#E8E2DC] dark:border-[#2C1F32] shadow-xl text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-tr from-[#6D1830] to-[#8C2F4D] dark:from-[#32173B] dark:to-[#5B2245] text-[#E5C583] flex items-center justify-center border-2 border-[#D4B483] shadow-md animate-bounce">
            <Sparkles size={36} />
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold uppercase tracking-wider mb-3">
              <CheckCircle2 size={13} />
              Review Submitted
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#6D1830] dark:text-[#FAF5EF]">
              Thank You, {name}!
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 mt-2 leading-relaxed">
              Your feedback honors the master weavers and artisans at Jayant Saree Center &amp; Ethnique.
            </p>
          </div>

          {pointsAwarded > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 text-left flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 shrink-0">
                <Crown size={20} />
              </div>
              <div>
                <p className="text-xs font-bold text-amber-900 dark:text-amber-300">
                  +{pointsAwarded} Privilege Points Unlocked!
                </p>
                <p className="text-[11px] text-amber-700 dark:text-amber-400/90 mt-0.5">
                  Our atelier team will review your story and feature it on our homepage customer stories.
                </p>
              </div>
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <Link
              to="/products"
              className="flex-1 py-3 px-4 rounded-xl bg-[#6D1830] hover:bg-[#571225] text-white text-xs font-semibold uppercase tracking-wider transition shadow-sm text-center"
            >
              Explore Saree Collection
            </Link>
            <Link
              to="/profile"
              className="py-3 px-4 rounded-xl border border-gray-200 dark:border-[#38283E] hover:bg-gray-50 dark:hover:bg-[#201426] text-xs font-semibold text-gray-700 dark:text-gray-200 transition text-center"
            >
              My Profile
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-10 sm:py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header Banner */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8B1E3F]/10 dark:bg-[#E5C583]/15 text-[#8B1E3F] dark:text-[#E5C583] text-[11px] font-semibold tracking-[2px] uppercase">
            <Sparkles size={12} />
            <span>Patron Testimonial</span>
            <Sparkles size={12} />
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-[#6D1830] dark:text-[#FAF5EF]">
            How Was Your Drape Experience?
          </h1>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 max-w-md mx-auto">
            We treasure your honest thoughts. Tell us how the saree felt, the compliments you received, and your memorable moments.
          </p>
        </div>

        {/* Order Details Card (if verified order available) */}
        {orderDetails && (
          <div className="bg-white dark:bg-[#18101C] rounded-2xl p-4 sm:p-5 border border-[#E8E2DC] dark:border-[#2C1F32] shadow-xs flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {orderDetails.items?.[0]?.image ? (
                <img
                  src={orderDetails.items[0].image}
                  alt={orderDetails.items[0].name}
                  className="w-14 h-16 rounded-xl object-cover border border-gray-200 dark:border-gray-800 shrink-0"
                />
              ) : (
                <div className="w-14 h-16 rounded-xl bg-[#8B1E3F]/10 text-[#8B1E3F] flex items-center justify-center shrink-0">
                  <Package size={22} />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800">
                    Order #{orderDetails.orderRef}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 font-medium">
                    <ShieldCheck size={11} /> Verified Order
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-semibold text-gray-900 dark:text-white truncate mt-1">
                  {orderDetails.items?.[0]?.name || "Handcrafted Drape"}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  Status: <span className="text-emerald-600 font-medium">{orderDetails.orderStatus}</span>
                </p>
              </div>
            </div>

            <div className="hidden sm:block text-right">
              <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-900">
                ⭐ +100 Privilege Points
              </span>
            </div>
          </div>
        )}

        {/* Feedback Form Card */}
        <div className="bg-white dark:bg-[#18101C] rounded-3xl p-6 sm:p-8 border border-[#E8E2DC] dark:border-[#2C1F32] shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* 1. Star Rating Selector */}
            <div className="text-center pb-4 border-b border-gray-100 dark:border-[#2C1F32]">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
                Overall Drape &amp; Quality Rating *
              </label>

              <div className="flex items-center justify-center gap-2 sm:gap-3 my-2">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = (hoverRating || rating) >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(star)}
                      className="p-1 sm:p-2 rounded-xl transition hover:scale-110 active:scale-95 focus:outline-none"
                    >
                      <Star
                        size={32}
                        className={`transition-colors duration-200 ${
                          active
                            ? "fill-[#D4AF37] text-[#D4AF37] drop-shadow-xs"
                            : "text-gray-300 dark:text-gray-700"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <p className="text-xs font-medium text-[#8B1E3F] dark:text-[#E5C583] mt-1 h-4">
                {RATING_DESCRIPTIONS[hoverRating || rating]}
              </p>
            </div>

            {/* 2. Customer Name & Location */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Your Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Radhika Sen"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-gray-50/50 dark:bg-[#201426] text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B1E3F]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  City / Location
                </label>
                <input
                  type="text"
                  placeholder="e.g. Mumbai, Maharashtra"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-gray-50/50 dark:bg-[#201426] text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B1E3F]"
                />
              </div>
            </div>

            {/* 3. Occasion / Drape Type */}
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
                Occasion / Where Did You Drape It?
              </label>
              <div className="flex flex-wrap gap-2">
                {OCCASIONS.map((occ) => (
                  <button
                    key={occ}
                    type="button"
                    onClick={() => setOccasion(occ)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                      occasion === occ
                        ? "bg-[#6D1830] dark:bg-[#E5C583] text-white dark:text-black shadow-xs"
                        : "bg-gray-100 dark:bg-[#201426] text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-[#2C1F32]"
                    }`}
                  >
                    {occ}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Highlight Headline */}
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                One-Line Highlight / Headline *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Minimal, royal, and breathtakingly soft all day long."
                value={short}
                onChange={(e) => setShort(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-gray-50/50 dark:bg-[#201426] text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B1E3F]"
              />
              <p className="text-[11px] text-gray-400 mt-1">
                This will be highlighted in quotes on our website story slider.
              </p>
            </div>

            {/* 5. Detailed Review */}
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Full Experience &amp; Craftsmanship Feedback
              </label>
              <textarea
                rows={4}
                placeholder="Share your experience: How did the fabric feel? How was the pallu fall and drape? Any compliments from friends and family?"
                value={full}
                onChange={(e) => setFull(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-gray-50/50 dark:bg-[#201426] text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#8B1E3F]"
              />
            </div>

            {/* Privilege Notice */}
            <div className="p-3.5 rounded-2xl bg-[#8B1E3F]/5 dark:bg-[#E5C583]/10 border border-[#8B1E3F]/15 dark:border-[#E5C583]/20 flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-gray-700 dark:text-gray-300 font-medium">
                <Crown size={16} className="text-amber-500 shrink-0" />
                Submit review to earn +100 Privilege Points
              </span>
              <span className="text-[10px] text-gray-500 font-mono">
                Admin Moderated
              </span>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 rounded-xl bg-[#6D1830] hover:bg-[#571225] text-white font-semibold text-xs sm:text-sm uppercase tracking-wider transition shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>Submitting Review...</>
              ) : (
                <>
                  <Send size={15} />
                  <span>Submit Drape Feedback</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

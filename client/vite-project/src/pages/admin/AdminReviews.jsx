import React, { useState, useEffect } from "react";
import {
  MessageSquare,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  Star,
  Search,
  RefreshCw,
  MapPin,
  Sparkles,
  Eye,
  EyeOff,
  ShoppingBag,
  ShieldCheck,
  Phone,
  Clock,
  Filter,
} from "lucide-react";
import { API_BASE } from "../../services/apiConfig";
import toast from "react-hot-toast";

function AdminReviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("all"); // "all", "customer", "active", "hidden"
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // New Review Form
  const [formData, setFormData] = useState({
    name: "",
    location: "Varanasi, UP",
    occasion: "Bridal Trousseau",
    rating: 5,
    short: "",
    full: "",
    featured: true,
  });

  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/reviews/admin`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("adminToken") || localStorage.getItem("token")}`,
        },
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.reviews)) {
        setReviews(data.reviews);
      } else {
        const pubRes = await fetch(`${API_BASE}/reviews`);
        const pubData = await pubRes.json();
        if (pubData.success) setReviews(pubData.reviews);
      }
    } catch (err) {
      console.error("Fetch reviews error:", err);
      toast.error("Failed to load reviews");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateReview = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.short) {
      toast.error("Customer name and short testimonial are required");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/reviews`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("adminToken") || localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          ...formData,
          rating: Number(formData.rating) || 5,
          full: formData.full || formData.short,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success("Customer review added successfully!");
        setShowModal(false);
        setFormData({
          name: "",
          location: "Varanasi, UP",
          occasion: "Bridal Trousseau",
          rating: 5,
          short: "",
          full: "",
          featured: true,
        });
        fetchReviews();
      } else {
        toast.error(data.message || "Failed to add review");
      }
    } catch (err) {
      console.error("Create review error:", err);
      toast.error("Network error while adding review");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (id, currentStatus) => {
    try {
      const res = await fetch(`${API_BASE}/reviews/${id}/toggle`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("adminToken") || localStorage.getItem("token")}`,
        },
      });
      const data = await res.json();
      if (data.success) {
        if (!currentStatus) {
          toast.success("Review is now LIVE on homepage slider! ✨");
        } else {
          toast.success("Review hidden from homepage.");
        }
        setReviews((prev) =>
          prev.map((r) => (r._id === id ? { ...r, isActive: !r.isActive } : r))
        );
      } else {
        toast.error(data.message || "Failed to update review");
      }
    } catch (err) {
      toast.error("Error toggling review");
    }
  };

  const handleToggleFeature = async (id) => {
    try {
      const res = await fetch(`${API_BASE}/reviews/${id}/feature`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("adminToken") || localStorage.getItem("token")}`,
        },
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Featured status updated");
        setReviews((prev) =>
          prev.map((r) => (r._id === id ? { ...r, featured: !r.featured } : r))
        );
      }
    } catch (err) {
      toast.error("Failed to update featured flag");
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete review from "${name}"?`)) return;
    try {
      const res = await fetch(`${API_BASE}/reviews/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("adminToken") || localStorage.getItem("token")}`,
        },
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Review deleted");
        setReviews((prev) => prev.filter((r) => r._id !== id));
      } else {
        toast.error(data.message || "Failed to delete review");
      }
    } catch (err) {
      toast.error("Error deleting review");
    }
  };

  // Metrics
  const totalCount = reviews.length;
  const customerFeedbackCount = reviews.filter((r) => r.isCustomerFeedback).length;
  const activeCount = reviews.filter((r) => r.isActive).length;
  const hiddenCount = reviews.filter((r) => !r.isActive).length;

  const filteredReviews = reviews.filter((r) => {
    // Tab filter
    if (activeTab === "customer" && !r.isCustomerFeedback) return false;
    if (activeTab === "active" && !r.isActive) return false;
    if (activeTab === "hidden" && r.isActive) return false;

    // Search filter
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      r.name?.toLowerCase().includes(q) ||
      r.location?.toLowerCase().includes(q) ||
      r.occasion?.toLowerCase().includes(q) ||
      r.short?.toLowerCase().includes(q) ||
      r.orderRef?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#18101C] rounded-3xl p-6 sm:p-8 shadow-sm border border-[#E8E2DC]/80 dark:border-[#2C1F32] transition-colors">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-2 rounded-xl bg-[#8B1E3F]/10 text-[#8B1E3F] dark:text-[#E5C583]">
              <MessageSquare size={20} />
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#6D1830] dark:text-[#E5C583]">
              Customer Reviews &amp; Post-Delivery Feedback
            </h1>
          </div>
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Review customer feedback from delivered orders and moderate which stories appear live on the homepage review slider.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2.5 bg-[#6D1830] hover:bg-[#571225] text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer shrink-0"
        >
          <Plus size={16} />
          Add Store Testimonial
        </button>
      </div>

      {/* Quick Stats Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setActiveTab("all")}
          className={`p-4 rounded-2xl border transition cursor-pointer ${
            activeTab === "all"
              ? "bg-[#6D1830]/5 dark:bg-[#E5C583]/10 border-[#8B1E3F] dark:border-[#E5C583]"
              : "bg-white dark:bg-[#18101C] border-gray-200 dark:border-[#2C1F32] hover:border-gray-300"
          }`}
        >
          <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Total Reviews</span>
          <p className="text-2xl font-serif font-bold text-gray-900 dark:text-white mt-1">
            {totalCount}
          </p>
        </div>

        <div
          onClick={() => setActiveTab("customer")}
          className={`p-4 rounded-2xl border transition cursor-pointer ${
            activeTab === "customer"
              ? "bg-purple-50 dark:bg-purple-950/30 border-purple-500"
              : "bg-white dark:bg-[#18101C] border-gray-200 dark:border-[#2C1F32] hover:border-gray-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Customer Submissions</span>
            <span className="text-[10px] bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 px-2 py-0.5 rounded-full font-bold">
              Orders
            </span>
          </div>
          <p className="text-2xl font-serif font-bold text-purple-700 dark:text-purple-400 mt-1">
            {customerFeedbackCount}
          </p>
        </div>

        <div
          onClick={() => setActiveTab("active")}
          className={`p-4 rounded-2xl border transition cursor-pointer ${
            activeTab === "active"
              ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500"
              : "bg-white dark:bg-[#18101C] border-gray-200 dark:border-[#2C1F32] hover:border-gray-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Live on Homepage</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          </div>
          <p className="text-2xl font-serif font-bold text-emerald-700 dark:text-emerald-400 mt-1">
            {activeCount}
          </p>
        </div>

        <div
          onClick={() => setActiveTab("hidden")}
          className={`p-4 rounded-2xl border transition cursor-pointer ${
            activeTab === "hidden"
              ? "bg-amber-50 dark:bg-amber-950/30 border-amber-500"
              : "bg-white dark:bg-[#18101C] border-gray-200 dark:border-[#2C1F32] hover:border-gray-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Pending Moderation</span>
            <span className="text-[10px] bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 px-2 py-0.5 rounded-full font-bold">
              Hidden
            </span>
          </div>
          <p className="text-2xl font-serif font-bold text-amber-700 dark:text-amber-400 mt-1">
            {hiddenCount}
          </p>
        </div>
      </div>

      {/* Controls Bar & Filter Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-gray-100 dark:bg-[#1E1423] rounded-2xl">
          <button
            onClick={() => setActiveTab("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              activeTab === "all"
                ? "bg-white dark:bg-[#2A1D30] text-gray-900 dark:text-white shadow-xs"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
            }`}
          >
            All ({totalCount})
          </button>
          <button
            onClick={() => setActiveTab("customer")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === "customer"
                ? "bg-white dark:bg-[#2A1D30] text-purple-700 dark:text-purple-300 shadow-xs"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
            }`}
          >
            <ShoppingBag size={13} />
            Customer Feedback ({customerFeedbackCount})
          </button>
          <button
            onClick={() => setActiveTab("active")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === "active"
                ? "bg-white dark:bg-[#2A1D30] text-emerald-700 dark:text-emerald-300 shadow-xs"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
            }`}
          >
            <Eye size={13} />
            Live on Homepage ({activeCount})
          </button>
          <button
            onClick={() => setActiveTab("hidden")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
              activeTab === "hidden"
                ? "bg-white dark:bg-[#2A1D30] text-amber-700 dark:text-amber-300 shadow-xs"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
            }`}
          >
            <EyeOff size={13} />
            Hidden / Pending ({hiddenCount})
          </button>
        </div>

        {/* Search & Refresh */}
        <div className="flex items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name, city, order ref..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white dark:bg-[#18101C] border border-gray-200 dark:border-[#2C1F32] rounded-xl text-xs sm:text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#8B1E3F]"
            />
          </div>

          <button
            onClick={fetchReviews}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-[#2C1F32] bg-white dark:bg-[#18101C] text-xs text-gray-600 dark:text-gray-300 hover:bg-gray-50 transition cursor-pointer shrink-0"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {/* Reviews Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <div className="col-span-full py-16 text-center text-gray-400">
            Loading reviews...
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="col-span-full py-16 text-center text-gray-400 bg-white dark:bg-[#18101C] rounded-3xl border border-gray-200 dark:border-[#2C1F32]">
            <MessageSquare size={32} className="mx-auto text-gray-300 dark:text-gray-600 mb-2" />
            <p className="text-sm font-medium">No reviews found matching your filter.</p>
            {activeTab === "customer" && (
              <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                Customer feedback submitted via post-delivery WhatsApp links will appear here for your moderation.
              </p>
            )}
          </div>
        ) : (
          filteredReviews.map((r) => (
            <div
              key={r._id}
              className={`bg-white dark:bg-[#18101C] rounded-2xl p-5 shadow-sm flex flex-col justify-between transition border ${
                r.isActive
                  ? "border-emerald-200 dark:border-emerald-900/60 shadow-emerald-500/5"
                  : "border-amber-200 dark:border-amber-900/60 bg-amber-50/20 dark:bg-amber-950/10"
              }`}
            >
              <div>
                {/* Top Row: Stars + Badges */}
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <div className="flex items-center gap-1 text-amber-500">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        size={14}
                        fill={i < (r.rating || 5) ? "currentColor" : "none"}
                        className={i < (r.rating || 5) ? "text-amber-500" : "text-gray-300 dark:text-gray-700"}
                      />
                    ))}
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-300 ml-1">
                      {r.rating || 5}.0
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {r.isCustomerFeedback && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 font-semibold border border-purple-200 dark:border-purple-800">
                        <ShoppingBag size={10} />
                        Order #{r.orderRef || "Delivered"}
                      </span>
                    )}

                    <button
                      onClick={() => handleToggleFeature(r._id)}
                      title="Toggle Featured on Slider"
                      className={`p-1 rounded-lg transition ${
                        r.featured
                          ? "text-amber-500 hover:text-amber-600 bg-amber-50 dark:bg-amber-950/30"
                          : "text-gray-300 hover:text-gray-500"
                      }`}
                    >
                      <Sparkles size={13} />
                    </button>
                  </div>
                </div>

                {/* Customer Details */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-serif font-bold text-gray-900 dark:text-[#FAF5EF] text-base flex items-center gap-1.5">
                      <span>{r.name}</span>
                      <ShieldCheck size={14} className="text-emerald-500 shrink-0" title="Verified Patron" />
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mt-0.5 mb-2.5 flex-wrap">
                      <span className="flex items-center gap-1">
                        <MapPin size={11} /> {r.location || "India"}
                      </span>
                      <span>&bull;</span>
                      <span className="text-[#8B1E3F] dark:text-[#E5C583] font-medium">
                        {r.occasion || "Festive Drape"}
                      </span>
                      {r.customerPhone && (
                        <>
                          <span>&bull;</span>
                          <span className="flex items-center gap-1">
                            <Phone size={10} /> +91 {r.customerPhone.slice(-10)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Highlight Quote */}
                <div className="mb-2">
                  <p className="text-xs sm:text-sm font-semibold text-gray-800 dark:text-gray-100 leading-snug">
                    “{r.short}”
                  </p>
                </div>

                {/* Full Review Text */}
                {r.full && r.full !== r.short && (
                  <p className="text-xs text-gray-600 dark:text-gray-300 italic line-clamp-3 mb-4 leading-relaxed bg-gray-50 dark:bg-[#201426] p-2.5 rounded-xl border border-gray-100 dark:border-[#2C1F32]">
                    "{r.full}"
                  </p>
                )}
              </div>

              {/* Bottom Actions Row: Moderate / Toggle Visibility */}
              <div className="pt-3 border-t border-gray-100 dark:border-[#2C1F32] flex items-center justify-between gap-2">
                <span className="text-[11px] text-gray-400 font-mono">
                  {new Date(r.createdAt || Date.now()).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>

                <div className="flex items-center gap-2">
                  {/* Visibility Toggle Button */}
                  <button
                    onClick={() => handleToggle(r._id, r.isActive)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer shadow-2xs ${
                      r.isActive
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                        : "bg-[#6D1830] hover:bg-[#571225] text-white"
                    }`}
                    title={r.isActive ? "Currently live on homepage slider. Click to hide." : "Currently hidden. Click to publish on homepage slider."}
                  >
                    {r.isActive ? (
                      <>
                        <Eye size={13} />
                        <span>Visible on Homepage</span>
                      </>
                    ) : (
                      <>
                        <EyeOff size={13} />
                        <span>Approve &amp; Show</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => handleDelete(r._id, r.name)}
                    title="Delete review"
                    className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* ADD REVIEW MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#18101C] border border-gray-200 dark:border-[#2C1F32] rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in-95">
            <div className="p-6 border-b border-gray-100 dark:border-[#2C1F32] flex justify-between items-center">
              <h2 className="text-xl font-serif font-bold text-gray-900 dark:text-[#FAF5EF] flex items-center gap-2">
                <MessageSquare size={18} className="text-[#8B1E3F]" />
                Add Store Testimonial
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-2xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 leading-none"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateReview} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ananya Roy"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    City / Location
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Kolkata, WB"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    className="w-full border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Occasion / Saree Type
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Wedding Reception"
                    value={formData.occasion}
                    onChange={(e) => setFormData({ ...formData, occasion: e.target.value })}
                    className="w-full border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Star Rating (1 - 5)
                  </label>
                  <select
                    value={formData.rating}
                    onChange={(e) => setFormData({ ...formData, rating: Number(e.target.value) })}
                    className="w-full border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    <option value={5}>5 Stars ★★★★★</option>
                    <option value={4}>4 Stars ★★★★☆</option>
                    <option value={3}>3 Stars ★★★☆☆</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Highlight Quote / Short Review *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. The drape felt like heirloom poetry. Pure zari weave was breathtaking."
                  value={formData.short}
                  onChange={(e) => setFormData({ ...formData, short: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Full Testimonial Details (Optional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Detailed customer experience or feedback..."
                  value={formData.full}
                  onChange={(e) => setFormData({ ...formData, full: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="featuredReview"
                  checked={formData.featured}
                  onChange={(e) => setFormData({ ...formData, featured: e.target.checked })}
                  className="rounded text-[#8B1E3F] focus:ring-[#8B1E3F]"
                />
                <label htmlFor="featuredReview" className="text-xs font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
                  Feature prominently on homepage slider
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-[#2C1F32]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#6D1830] hover:bg-[#571225] text-white transition disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? "Adding..." : "Publish Review"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminReviews;

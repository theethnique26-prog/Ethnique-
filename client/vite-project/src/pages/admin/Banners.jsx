import { useState, useEffect } from "react";
import {
  Image,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Save,
  Loader2,
  CheckCircle2,
  XCircle,
  Upload,
  Edit3,
  Home,
  ShoppingBag,
  Sparkles,
  ExternalLink,
  Layers,
  ArrowRight,
  Filter,
} from "lucide-react";
import bannerApi from "../../services/bannerApi";
import adminApi from "../../services/adminApi";
import toast from "react-hot-toast";

function Banners() {
  const initialForm = {
    title: "",
    subtitle: "",
    badgeText: "✦ FESTIVE ATELIER OFFER ✦",
    imageUrl: "",
    buttonText: "Explore Collection",
    buttonLink: "/products",
    position: "Top",
    showOnHomepage: true,
    showOnProductsPage: true,
    active: true,
  };

  const [banner, setBanner] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [activeTab, setActiveTab] = useState("all"); // "all", "active", "homepage", "products", "hidden"

  useEffect(() => {
    fetchBanners();
  }, []);

  const fetchBanners = async () => {
    try {
      setLoading(true);
      const res = await bannerApi.getAll();
      if (Array.isArray(res)) {
        setBanners(res);
      } else if (res && res.banners) {
        setBanners(res.banners);
      }
    } catch (err) {
      console.error("Failed to load banners:", err);
      toast.error("Failed to load banners");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, checked, type } = e.target;
    setBanner({
      ...banner,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const handleBannerImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingImage(true);
      const fd = new FormData();
      fd.append("image", file);
      const res = await adminApi.uploadFile("/upload/image", fd);
      if (res?.imageUrl || res?.url) {
        setBanner((prev) => ({
          ...prev,
          imageUrl: res.imageUrl || res.url,
        }));
        toast.success("Banner photo uploaded to Cloudinary CDN!");
      } else {
        toast.error("Failed to upload image: " + (res?.message || "Unknown error"));
      }
    } catch (err) {
      console.error("Banner upload error:", err);
      toast.error("Upload error: " + err.message);
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleSaveBanner = async (e) => {
    if (e) e.preventDefault();

    if (!banner.title || !banner.imageUrl) {
      toast.error("Please provide at least a title and a banner image");
      return;
    }

    try {
      setSubmitting(true);
      if (editingId) {
        await bannerApi.update(editingId, banner);
        toast.success("Banner updated successfully!");
        setEditingId(null);
      } else {
        await bannerApi.create(banner);
        toast.success("New banner created and saved to live website!");
      }

      setBanner(initialForm);
      await fetchBanners();
    } catch (err) {
      console.error("Failed to save banner:", err);
      toast.error(err.message || "Failed to save banner");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (b) => {
    setEditingId(b._id);
    setBanner({
      title: b.title || "",
      subtitle: b.subtitle || "",
      badgeText: b.badgeText || "✦ FESTIVE ATELIER OFFER ✦",
      imageUrl: b.imageUrl || "",
      buttonText: b.buttonText || "Explore Collection",
      buttonLink: b.buttonLink || "/products",
      position: b.position || "Top",
      showOnHomepage: b.showOnHomepage !== false,
      showOnProductsPage: b.showOnProductsPage !== false,
      active: b.active !== false,
    });
    window.scrollTo({ top: 120, behavior: "smooth" });
    toast("Editing banner details above", { icon: "✏️" });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setBanner(initialForm);
  };

  const handleDeleteBanner = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete the banner "${title || 'Untitled'}"?`)) return;

    try {
      await bannerApi.remove(id);
      toast.success("Banner deleted permanently");
      setBanners((prev) => prev.filter((b) => b._id !== id));
      if (editingId === id) {
        handleCancelEdit();
      }
    } catch (err) {
      console.error("Failed to delete banner:", err);
      toast.error("Failed to delete banner");
    }
  };

  // Quick live toggles
  const handleToggleActive = async (id, currentStatus) => {
    try {
      await bannerApi.toggle(id);
      toast.success(!currentStatus ? "Banner is now LIVE on website! ✨" : "Banner hidden from website.");
      setBanners((prev) =>
        prev.map((b) => (b._id === id ? { ...b, active: !b.active } : b))
      );
    } catch (err) {
      toast.error("Failed to toggle banner status");
    }
  };

  const handleToggleHomepage = async (id, currentStatus) => {
    try {
      await bannerApi.toggleHomepage(id);
      toast.success(!currentStatus ? "Banner will display on Homepage" : "Banner removed from Homepage");
      setBanners((prev) =>
        prev.map((b) => (b._id === id ? { ...b, showOnHomepage: !b.showOnHomepage } : b))
      );
    } catch (err) {
      toast.error("Failed to update homepage visibility");
    }
  };

  const handleToggleProducts = async (id, currentStatus) => {
    try {
      await bannerApi.toggleProducts(id);
      toast.success(!currentStatus ? "Banner will display on Products page" : "Banner removed from Products page");
      setBanners((prev) =>
        prev.map((b) => (b._id === id ? { ...b, showOnProductsPage: !b.showOnProductsPage } : b))
      );
    } catch (err) {
      toast.error("Failed to update products page visibility");
    }
  };

  // Filter tabs
  const filteredBanners = banners.filter((b) => {
    if (activeTab === "active" && !b.active) return false;
    if (activeTab === "hidden" && b.active) return false;
    if (activeTab === "homepage" && (!b.showOnHomepage || !b.active)) return false;
    if (activeTab === "products" && (!b.showOnProductsPage || !b.active)) return false;
    return true;
  });

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#18101C] rounded-3xl p-6 sm:p-8 shadow-sm border border-[#E8E2DC]/80 dark:border-[#2C1F32] transition-colors">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs uppercase tracking-widest text-[#B8860B] font-bold">
              Marketing & Visual Merchandising
            </span>
          </div>
          <h1 className="text-3xl font-serif font-bold text-[#6D1830] dark:text-[#E5C583]">
            Banner Management
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Create, edit, and control promotional hero ribbons shown across the live Homepage and All Products collection.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {editingId && (
            <button
              onClick={handleCancelEdit}
              className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 text-xs font-semibold transition"
            >
              Cancel Edit
            </button>
          )}
          <button
            onClick={handleSaveBanner}
            disabled={submitting}
            className="bg-[#6D1830] hover:bg-[#521123] text-white px-6 py-3 rounded-xl flex items-center gap-2 text-sm font-semibold transition shadow-md cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 size={18} className="animate-spin" />
            ) : editingId ? (
              <Save size={18} />
            ) : (
              <Plus size={18} />
            )}
            <span>{editingId ? "Update Banner" : "Publish Banner"}</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#18101C] p-5 rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-2xs">
          <p className="text-xs text-gray-500 dark:text-gray-400 font-medium uppercase tracking-wider">Total Banners</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{banners.length}</p>
        </div>
        <div className="bg-white dark:bg-[#18101C] p-5 rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-2xs">
          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium uppercase tracking-wider">Live & Active</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {banners.filter((b) => b.active).length}
          </p>
        </div>
        <div className="bg-white dark:bg-[#18101C] p-5 rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-2xs">
          <p className="text-xs text-[#B8860B] font-medium uppercase tracking-wider">On Homepage</p>
          <p className="text-2xl font-bold text-[#B8860B] mt-1">
            {banners.filter((b) => b.active && b.showOnHomepage).length}
          </p>
        </div>
        <div className="bg-white dark:bg-[#18101C] p-5 rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-2xs">
          <p className="text-xs text-purple-600 dark:text-purple-400 font-medium uppercase tracking-wider">On Products Page</p>
          <p className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">
            {banners.filter((b) => b.active && b.showOnProductsPage).length}
          </p>
        </div>
      </div>

      {/* Editor & Live Preview Grid */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* LEFT: Form (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-[#18101C] rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 dark:border-[#2C1F32] space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-gray-800">
            <h2 className="text-xl font-bold flex items-center gap-2 text-gray-900 dark:text-white">
              {editingId ? <Edit3 size={20} className="text-[#B8860B]" /> : <Plus size={20} className="text-[#6D1830]" />}
              <span>{editingId ? "Edit Banner Details" : "Create New Promotional Banner"}</span>
            </h2>
            {editingId && (
              <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold border border-amber-200 dark:border-amber-800">
                Editing Mode
              </span>
            )}
          </div>

          <div className="space-y-4">
            {/* Badge Text */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                Badge / Tagline (Golden Royal Ribbon)
              </label>
              <input
                name="badgeText"
                value={banner.badgeText}
                onChange={handleChange}
                placeholder="e.g. ✦ FESTIVE ATELIER OFFER • IN-MAHARASHTRA EXPRESS DISPATCH ✦"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-[#120A15] text-sm focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
              />
            </div>

            {/* Title */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                Banner Headline <span className="text-rose-500">*</span>
              </label>
              <input
                name="title"
                value={banner.title}
                onChange={handleChange}
                placeholder="e.g. Pure Zari Paithani & Banarasi Silk Extravaganza"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-[#120A15] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
              />
            </div>

            {/* Subtitle */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                Subtitle Description
              </label>
              <textarea
                rows={2}
                name="subtitle"
                value={banner.subtitle}
                onChange={handleChange}
                placeholder="e.g. Handcrafted wedding heirlooms delivered securely across Maharashtra via Delhivery Express."
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-[#120A15] text-sm focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
              />
            </div>

            {/* Image Upload / URL */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                  Banner Background / Poster Image <span className="text-rose-500">*</span>
                </label>
                <label className="cursor-pointer text-xs font-semibold text-[#6D1830] dark:text-[#E5C583] hover:underline flex items-center gap-1.5 bg-[#6D1830]/10 dark:bg-[#E5C583]/10 px-3 py-1 rounded-lg transition border border-[#6D1830]/20">
                  <Upload size={13} />
                  <span>{uploadingImage ? "Uploading..." : "Upload from Computer"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleBannerImageUpload}
                    disabled={uploadingImage}
                    className="hidden"
                  />
                </label>
              </div>

              <input
                name="imageUrl"
                value={banner.imageUrl}
                onChange={handleChange}
                placeholder="Paste high-res image URL or click 'Upload from Computer'"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-[#120A15] text-sm focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
              />

              {uploadingImage && (
                <div className="mt-2 flex items-center gap-2 text-xs text-[#6D1830] dark:text-[#E5C583] font-medium animate-pulse">
                  <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  <span>Uploading image to Cloudinary CDN...</span>
                </div>
              )}
            </div>

            {/* Button Text & Target Link */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                  Button Text
                </label>
                <input
                  name="buttonText"
                  value={banner.buttonText}
                  onChange={handleChange}
                  placeholder="e.g. Shop Festive Silks"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-[#120A15] text-sm focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300 mb-1.5">
                  Button Link / URL
                </label>
                <input
                  name="buttonLink"
                  value={banner.buttonLink}
                  onChange={handleChange}
                  placeholder="e.g. /products?search=paithani"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-[#120A15] text-sm focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
                />
              </div>
            </div>

            {/* Display Placement & Options (similar to review show on homepage) */}
            <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-[#1F1322] border border-amber-200/60 dark:border-amber-900/40 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#6D1830] dark:text-[#E5C583] flex items-center gap-1.5">
                <Sparkles size={14} />
                <span>Where should this banner be displayed?</span>
              </h4>

              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <label className="flex items-center gap-2.5 text-xs text-gray-800 dark:text-gray-200 cursor-pointer">
                  <input
                    type="checkbox"
                    name="showOnHomepage"
                    checked={banner.showOnHomepage}
                    onChange={handleChange}
                    className="w-4 h-4 text-[#6D1830] rounded focus:ring-[#6D1830]"
                  />
                  <span className="font-semibold">Show on Homepage</span>
                </label>

                <label className="flex items-center gap-2.5 text-xs text-gray-800 dark:text-gray-200 cursor-pointer">
                  <input
                    type="checkbox"
                    name="showOnProductsPage"
                    checked={banner.showOnProductsPage}
                    onChange={handleChange}
                    className="w-4 h-4 text-[#6D1830] rounded focus:ring-[#6D1830]"
                  />
                  <span className="font-semibold">Show on All Products Page</span>
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-amber-200/40 dark:border-amber-900/30">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Position Placement
                  </label>
                  <select
                    name="position"
                    value={banner.position}
                    onChange={handleChange}
                    className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#120A15] text-xs font-medium"
                  >
                    <option value="Top">Top (Above Featured Sarees)</option>
                    <option value="Middle">Middle (Between Atelier Sections)</option>
                    <option value="Bottom">Bottom (Above Footer)</option>
                  </select>
                </div>

                <div className="flex items-center pt-4">
                  <label className="flex items-center gap-2 text-xs text-gray-800 dark:text-gray-200 cursor-pointer">
                    <input
                      type="checkbox"
                      name="active"
                      checked={banner.active}
                      onChange={handleChange}
                      className="w-4 h-4 text-[#6D1830] rounded focus:ring-[#6D1830]"
                    />
                    <span className="font-semibold">Status: Active & Live</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleSaveBanner}
                disabled={submitting}
                className="flex-1 bg-[#6D1830] hover:bg-[#521123] text-white py-3 rounded-xl font-semibold text-sm transition shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Save size={16} />
                )}
                <span>{editingId ? "Update Banner Now" : "Save & Publish Banner"}</span>
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="px-5 py-3 rounded-xl border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Live Preview (5 cols) */}
        <div className="lg:col-span-5 space-y-4 sticky top-6">
          <div className="bg-white dark:bg-[#18101C] rounded-3xl p-6 shadow-sm border border-gray-100 dark:border-[#2C1F32]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-sm uppercase tracking-wider text-gray-600 dark:text-gray-300 flex items-center gap-1.5">
                <Eye size={16} className="text-[#B8860B]" />
                <span>Live Storefront Preview</span>
              </h3>
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                banner.active ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300" : "bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-400"
              }`}>
                {banner.active ? "Status: Live" : "Status: Draft"}
              </span>
            </div>

            {/* Preview Banner Card */}
            <div className="relative rounded-2xl overflow-hidden shadow-lg border border-[#D4B483]/30 min-h-[260px] flex flex-col justify-end p-6 bg-[#2B111A]">
              {banner.imageUrl ? (
                <img
                  src={banner.imageUrl}
                  alt={banner.title || "Preview"}
                  className="absolute inset-0 w-full h-full object-cover opacity-60 mix-blend-overlay transition transform duration-700 hover:scale-105"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-r from-[#4A0E1F] via-[#6D1830] to-[#2B0912]" />
              )}

              {/* Gradient Scrim */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />

              <div className="relative z-10 space-y-2">
                {banner.badgeText && (
                  <span className="inline-block px-3 py-0.5 rounded-full bg-[#B8860B]/90 text-white text-[10px] font-bold tracking-[2px] uppercase backdrop-blur-sm shadow-xs">
                    {banner.badgeText}
                  </span>
                )}

                <h4 className="text-xl sm:text-2xl font-serif font-bold text-white leading-tight">
                  {banner.title || "Your Banner Headline"}
                </h4>

                <p className="text-xs text-gray-200 line-clamp-2 font-light">
                  {banner.subtitle || "Your promotional subtitle and description will be displayed here for all visitors."}
                </p>

                <div className="pt-2 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-white text-[#6D1830] font-semibold text-xs shadow-md">
                    <span>{banner.buttonText || "Explore"}</span>
                    <ArrowRight size={13} />
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800 text-[11px] text-gray-500 space-y-1">
              <div className="flex justify-between">
                <span>Homepage:</span>
                <strong className={banner.showOnHomepage ? "text-emerald-600" : "text-gray-400"}>
                  {banner.showOnHomepage ? "Enabled" : "Disabled"}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Products Page:</span>
                <strong className={banner.showOnProductsPage ? "text-emerald-600" : "text-gray-400"}>
                  {banner.showOnProductsPage ? "Enabled" : "Disabled"}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Position:</span>
                <strong>{banner.position}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Existing Banners Management Section (Table / Cards) */}
      <div className="bg-white dark:bg-[#18101C] rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 dark:border-[#2C1F32]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100 dark:border-gray-800">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Layers size={20} className="text-[#6D1830] dark:text-[#E5C583]" />
              <span>Existing Website Banners ({banners.length})</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Click edit to modify content, or toggle visibility on Homepage and All Products directly with one click.
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-[#120A15]">
            {[
              { id: "all", label: "All" },
              { id: "active", label: "Live Only" },
              { id: "homepage", label: "Homepage" },
              { id: "products", label: "Products" },
              { id: "hidden", label: "Hidden" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-white dark:bg-[#2C182A] text-[#6D1830] dark:text-[#E5C583] shadow-xs"
                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-gray-400">
            <Loader2 size={32} className="animate-spin mx-auto mb-2 text-[#6D1830]" />
            <p className="text-xs">Loading website banners...</p>
          </div>
        ) : filteredBanners.length === 0 ? (
          <div className="py-16 text-center text-gray-400">
            <Image size={40} className="mx-auto mb-2 opacity-40" />
            <p className="text-sm font-medium">No banners found under this filter</p>
            <p className="text-xs text-gray-400 mt-1">Create your first promotional banner using the form above.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6 mt-6">
            {filteredBanners.map((b) => (
              <div
                key={b._id}
                className={`rounded-2xl border transition overflow-hidden bg-white dark:bg-[#120A15] shadow-xs ${
                  editingId === b._id
                    ? "border-[#B8860B] ring-2 ring-[#B8860B]/20"
                    : "border-gray-200 dark:border-gray-800 hover:border-gray-300"
                }`}
              >
                {/* Image Header with Badge */}
                <div className="relative h-44 w-full bg-gray-900 overflow-hidden">
                  <img
                    src={b.imageUrl}
                    alt={b.title}
                    className="w-full h-full object-cover transition duration-500 hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                  {b.badgeText && (
                    <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-[#B8860B] text-white text-[10px] font-bold tracking-wider uppercase shadow-xs">
                      {b.badgeText}
                    </span>
                  )}

                  <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-mono font-medium backdrop-blur-xs">
                    Position: {b.position || "Top"}
                  </span>

                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <h3 className="font-bold text-base line-clamp-1">{b.title}</h3>
                    {b.subtitle && <p className="text-xs text-gray-200 line-clamp-1 font-light">{b.subtitle}</p>}
                  </div>
                </div>

                {/* Body & Toggles (similar to Reviews management) */}
                <div className="p-4 space-y-3.5">
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>Target Link: <strong className="text-gray-800 dark:text-gray-200 font-mono">{b.buttonLink || "/products"}</strong></span>
                    <span>Button: <strong>{b.buttonText || "Explore"}</strong></span>
                  </div>

                  {/* Quick Toggles Row */}
                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-gray-100 dark:border-gray-800 text-xs">
                    {/* Live Status Toggle */}
                    <button
                      onClick={() => handleToggleActive(b._id, b.active)}
                      className={`px-2.5 py-2 rounded-xl font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        b.active
                          ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                          : "bg-gray-100 dark:bg-gray-800 text-gray-500 border border-gray-200 dark:border-gray-700"
                      }`}
                      title="Toggle Live / Hidden"
                    >
                      {b.active ? <Eye size={13} /> : <EyeOff size={13} />}
                      <span>{b.active ? "Live" : "Hidden"}</span>
                    </button>

                    {/* Show on Homepage Toggle */}
                    <button
                      onClick={() => handleToggleHomepage(b._id, b.showOnHomepage)}
                      className={`px-2.5 py-2 rounded-xl font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        b.showOnHomepage
                          ? "bg-amber-50 dark:bg-amber-950/60 text-[#8C2F4D] dark:text-[#E5C583] border border-amber-200 dark:border-amber-800"
                          : "bg-gray-100 dark:bg-gray-800 text-gray-400 border border-gray-200 dark:border-gray-700"
                      }`}
                      title="Toggle display on Homepage"
                    >
                      <Home size={13} />
                      <span>{b.showOnHomepage ? "Home: ON" : "Home: OFF"}</span>
                    </button>

                    {/* Show on Products Toggle */}
                    <button
                      onClick={() => handleToggleProducts(b._id, b.showOnProductsPage)}
                      className={`px-2.5 py-2 rounded-xl font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        b.showOnProductsPage
                          ? "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800"
                          : "bg-gray-100 dark:bg-gray-800 text-gray-400 border border-gray-200 dark:border-gray-700"
                      }`}
                      title="Toggle display on All Products page"
                    >
                      <ShoppingBag size={13} />
                      <span>{b.showOnProductsPage ? "Shop: ON" : "Shop: OFF"}</span>
                    </button>
                  </div>

                  {/* Edit and Delete Actions */}
                  <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
                    <button
                      onClick={() => handleStartEdit(b)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#6D1830] dark:text-[#E5C583] hover:bg-[#6D1830]/10 transition cursor-pointer"
                    >
                      <Edit3 size={13} />
                      <span>Edit Content</span>
                    </button>

                    <button
                      onClick={() => handleDeleteBanner(b._id, b.title)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Banners;
import { useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  Save,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Link2,
  Globe,
  Mail,
  MessageCircle,
  Loader2,
} from "lucide-react";
import toast from "react-hot-toast";
import homepageApi from "../../services/homepageApi";
import {
  DEFAULT_FOOTER_SETTINGS,
  mergeFooterSettings,
} from "../../utils/footerDefaults";

const SOCIAL_PLATFORMS = [
  { value: "facebook", label: "Facebook" },
  { value: "instagram", label: "Instagram" },
  { value: "pinterest", label: "Pinterest" },
  { value: "youtube", label: "YouTube" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "twitter", label: "X / Twitter" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "link", label: "Website / Other" },
];

function LinkListEditor({ title, description, links, onChange, includePlatform = false, placeholderUrl = "/products" }) {
  const updateItem = (index, field, value) => {
    const next = links.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    );
    onChange(next);
  };

  const addItem = () => {
    onChange([
      ...links,
      includePlatform
        ? { platform: "instagram", label: "", url: "https://" }
        : { label: "", url: placeholderUrl },
    ]);
  };

  const removeItem = (index) => {
    onChange(links.filter((_, i) => i !== index));
  };

  const moveItem = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= links.length) return;
    const next = [...links];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  return (
    <div className="bg-white dark:bg-[#18101C] rounded-3xl p-6 border border-[#E8E2DC]/80 dark:border-[#2C1F32] shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-[#2C1F32]">
        <div>
          <h2 className="text-lg font-serif font-bold text-[#6D1830] dark:text-[#E5C583]">
            {title}
          </h2>
          {description && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#6D1830] hover:bg-[#571225] text-white text-xs font-semibold transition cursor-pointer shrink-0"
        >
          <Plus size={14} />
          <span>Add Link</span>
        </button>
      </div>

      {links.length === 0 ? (
        <p className="text-xs text-gray-400 italic py-4 text-center">
          No links added yet. Click &ldquo;Add Link&rdquo; to add one.
        </p>
      ) : (
        <div className="space-y-3">
          {links.map((item, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center p-3 rounded-2xl bg-[#FAF7F2] dark:bg-[#120B15] border border-[#E8E2DC] dark:border-[#2C1F32]"
            >
              {includePlatform && (
                <div className="md:col-span-3">
                  <select
                    value={item.platform || "link"}
                    onChange={(e) => updateItem(idx, "platform", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#1E1423] text-xs text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
                  >
                    {SOCIAL_PLATFORMS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className={includePlatform ? "md:col-span-3" : "md:col-span-4"}>
                <input
                  type="text"
                  value={item.label || ""}
                  onChange={(e) => updateItem(idx, "label", e.target.value)}
                  placeholder="Link label (e.g. Banarasi Sarees)"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#1E1423] text-xs text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
                />
              </div>

              <div className={includePlatform ? "md:col-span-4" : "md:col-span-6"}>
                <input
                  type="text"
                  value={item.url || ""}
                  onChange={(e) => updateItem(idx, "url", e.target.value)}
                  placeholder={placeholderUrl}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#1E1423] text-xs text-gray-800 dark:text-gray-100 font-mono focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
                />
              </div>

              <div className="md:col-span-2 flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => moveItem(idx, -1)}
                  disabled={idx === 0}
                  title="Move up"
                  className="p-2 rounded-lg border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#1E1423] text-gray-600 dark:text-gray-300 hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(idx, 1)}
                  disabled={idx === links.length - 1}
                  title="Move down"
                  className="p-2 rounded-lg border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#1E1423] text-gray-600 dark:text-gray-300 hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  title="Remove link"
                  className="p-2 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 hover:bg-rose-100 cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminFooter() {
  const [settings, setSettings] = useState(DEFAULT_FOOTER_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await homepageApi.getFooterSettings();
        if (res?.success && res.footerSettings) {
          setSettings(mergeFooterSettings(res.footerSettings));
        }
      } catch (err) {
        console.error("Failed to load footer settings:", err);
        toast.error("Could not load saved footer settings; showing defaults.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSave = async () => {
    try {
      setSaving(true);
      const cleaned = {
        ...settings,
        socialLinks: settings.socialLinks.filter((l) => l.label.trim() && l.url.trim()),
        shopLinks: settings.shopLinks.filter((l) => l.label.trim() && l.url.trim()),
        careLinks: settings.careLinks.filter((l) => l.label.trim() && l.url.trim()),
        bottomLinks: settings.bottomLinks.filter((l) => l.label.trim() && l.url.trim()),
      };

      const res = await homepageApi.updateFooterSettings(cleaned);
      if (res?.success) {
        setSettings(mergeFooterSettings(res.footerSettings || cleaned));
        toast.success("Footer links & details updated live!");
      } else {
        toast.error(res?.message || "Failed to save footer settings");
      }
    } catch (err) {
      console.error("Save footer settings error:", err);
      toast.error(err.message || "Error saving footer settings");
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    if (!window.confirm("Reset all footer links and text back to the original defaults? (Click Save afterward to apply live.)")) {
      return;
    }
    setSettings(DEFAULT_FOOTER_SETTINGS);
    toast("Defaults loaded — click Save Changes to publish.");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] text-[#6D1830] dark:text-[#E5C583]">
        <Loader2 size={28} className="animate-spin mr-2" />
        <span className="font-serif text-lg">Loading Footer Manager...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#18101C] rounded-3xl p-6 sm:p-8 shadow-sm border border-[#E8E2DC]/80 dark:border-[#2C1F32]">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest font-semibold text-[#8C2F4D] dark:text-[#E5C583] mb-1">
            <Link2 size={14} />
            <span>Storefront Navigation</span>
          </div>
          <h1 className="text-3xl font-serif font-bold text-[#6D1830] dark:text-[#E5C583]">
            Footer Links Manager
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Add, edit, reorder, or remove social icons, collection links, customer care links, and contact details shown in your website footer.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-300 dark:border-[#38283E] bg-white dark:bg-[#120B15] text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 transition cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D1830] hover:bg-[#571225] text-white text-xs font-semibold uppercase tracking-wider shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>{saving ? "Saving..." : "Save Footer Live"}</span>
          </button>
        </div>
      </div>

      {/* Brand Tagline & Social Icons */}
      <div className="bg-white dark:bg-[#18101C] rounded-3xl p-6 border border-[#E8E2DC]/80 dark:border-[#2C1F32] shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-gray-100 dark:border-[#2C1F32]">
          <Globe size={18} className="text-[#6D1830] dark:text-[#E5C583]" />
          <h2 className="text-lg font-serif font-bold text-[#6D1830] dark:text-[#E5C583]">
            Brand Description
          </h2>
        </div>
        <textarea
          rows={2}
          value={settings.brandDescription}
          onChange={(e) =>
            setSettings((prev) => ({ ...prev, brandDescription: e.target.value }))
          }
          placeholder="Short brand story shown under THE ETHNIQUE logo in the footer"
          className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-[#38283E] bg-[#FAF7F2] dark:bg-[#120B15] text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
        />
      </div>

      <LinkListEditor
        title="Social Media Icon Links"
        description="Use full https:// URLs (e.g. https://www.instagram.com/ethniquebyjayant)."
        links={settings.socialLinks}
        onChange={(socialLinks) => setSettings((prev) => ({ ...prev, socialLinks }))}
        includePlatform
        placeholderUrl="https://www.instagram.com/ethniquebyjayant"
      />

      {/* Column 1: Shop Collections */}
      <div className="space-y-2">
        <div className="bg-white dark:bg-[#18101C] rounded-2xl px-6 py-3 border border-[#E8E2DC]/80 dark:border-[#2C1F32] flex flex-col sm:flex-row sm:items-center gap-2">
          <label className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 shrink-0">
            Column 1 Heading:
          </label>
          <input
            type="text"
            value={settings.shopHeading}
            onChange={(e) =>
              setSettings((prev) => ({ ...prev, shopHeading: e.target.value }))
            }
            className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-[#38283E] bg-[#FAF7F2] dark:bg-[#120B15] text-xs text-gray-800 dark:text-gray-100 sm:w-64 focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
          />
        </div>
        <LinkListEditor
          title="Shop Collections Links"
          description="Internal paths like /products?cat=silk or full external https:// links both work."
          links={settings.shopLinks}
          onChange={(shopLinks) => setSettings((prev) => ({ ...prev, shopLinks }))}
          placeholderUrl="/products?cat=banarasi"
        />
      </div>

      {/* Column 2: Customer Care */}
      <div className="space-y-2">
        <div className="bg-white dark:bg-[#18101C] rounded-2xl px-6 py-3 border border-[#E8E2DC]/80 dark:border-[#2C1F32] flex flex-col sm:flex-row sm:items-center gap-2">
          <label className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 shrink-0">
            Column 2 Heading:
          </label>
          <input
            type="text"
            value={settings.careHeading}
            onChange={(e) =>
              setSettings((prev) => ({ ...prev, careHeading: e.target.value }))
            }
            className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-[#38283E] bg-[#FAF7F2] dark:bg-[#120B15] text-xs text-gray-800 dark:text-gray-100 sm:w-64 focus:outline-none focus:ring-2 focus:ring-[#6D1830]"
          />
        </div>
        <LinkListEditor
          title="Customer Care Links"
          description="Add policy pages, FAQs, WhatsApp links, or store pages."
          links={settings.careLinks}
          onChange={(careLinks) => setSettings((prev) => ({ ...prev, careLinks }))}
          placeholderUrl="/returns"
        />
      </div>

      {/* Column 3: Atelier Contact Info */}
      <div className="bg-white dark:bg-[#18101C] rounded-3xl p-6 border border-[#E8E2DC]/80 dark:border-[#2C1F32] shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-gray-100 dark:border-[#2C1F32]">
          <Mail size={18} className="text-[#6D1830] dark:text-[#E5C583]" />
          <h2 className="text-lg font-serif font-bold text-[#6D1830] dark:text-[#E5C583]">
            Atelier &amp; Contact Details
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
              Column Heading
            </label>
            <input
              type="text"
              value={settings.atelierHeading}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, atelierHeading: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-[#FAF7F2] dark:bg-[#120B15] text-xs text-gray-800 dark:text-gray-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
              Subheading
            </label>
            <input
              type="text"
              value={settings.atelierSubheading}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, atelierSubheading: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-[#FAF7F2] dark:bg-[#120B15] text-xs text-gray-800 dark:text-gray-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
              Support Email
            </label>
            <input
              type="email"
              value={settings.supportEmail}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, supportEmail: e.target.value }))
              }
              placeholder="support@theethnique.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-[#FAF7F2] dark:bg-[#120B15] text-xs text-gray-800 dark:text-gray-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
              Phone Display Text
            </label>
            <input
              type="text"
              value={settings.phoneDisplay}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, phoneDisplay: e.target.value }))
              }
              placeholder="+91 73870 20612 (WhatsApp Concierge)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-[#FAF7F2] dark:bg-[#120B15] text-xs text-gray-800 dark:text-gray-100"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1 flex items-center gap-1.5">
              <MessageCircle size={13} className="text-emerald-600" />
              WhatsApp Link URL
            </label>
            <input
              type="text"
              value={settings.whatsappUrl}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, whatsappUrl: e.target.value }))
              }
              placeholder="https://wa.me/917387020612"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-[#FAF7F2] dark:bg-[#120B15] text-xs font-mono text-gray-800 dark:text-gray-100"
            />
          </div>
        </div>
      </div>

      {/* Bottom Copyright Bar Links */}
      <LinkListEditor
        title="Bottom Policy Bar Links"
        description="Shown at the very bottom right next to the copyright notice."
        links={settings.bottomLinks}
        onChange={(bottomLinks) => setSettings((prev) => ({ ...prev, bottomLinks }))}
        placeholderUrl="/shipping"
      />

      {/* Sticky Bottom Save Button */}
      <div className="flex justify-end pb-8">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#6D1830] hover:bg-[#571225] text-white text-sm font-semibold shadow-md transition cursor-pointer disabled:opacity-50"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          <span>{saving ? "Publishing..." : "Save Footer Changes Live"}</span>
        </button>
      </div>
    </div>
  );
}

import { useEffect, useState, useRef } from "react";
import adminApi from "../../services/adminApi";
import * as XLSX from "xlsx";
import {
  Upload,
  Video,
  Image as ImageIcon,
  Trash2,
  Sparkles,
  CheckCircle2,
  Film,
  Plus,
  Play,
  Eye,
  ExternalLink,
  FileSpreadsheet,
  Download,
  FileUp,
  FileDown,
  RefreshCw,
  AlertCircle,
  Tag,
} from "lucide-react";
import toast from "react-hot-toast";

const REEL_CATEGORIES = [
  "Drape & Styling",
  "Festive & Bridal",
  "Heritage Weaves",
  "Atelier Stories",
  "Client Diaries",
];

function AdminReels() {
  const [reels, setReels] = useState([]);
  const [loading, setLoading] = useState(true);

  // Single Reel Form State
  const [title, setTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [thumbnail, setThumbnail] = useState("");
  const [category, setCategory] = useState("Drape & Styling");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("0:45");
  const [sareeName, setSareeName] = useState("");
  const [sareePrice, setSareePrice] = useState("");

  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [excelImporting, setExcelImporting] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchReels();
  }, []);

  const fetchReels = async () => {
    try {
      setLoading(true);
      const data = await adminApi.get("/reels");
      setReels(data.reels || []);
    } catch (error) {
      console.error("Fetch reels error:", error);
      toast.error("Failed to load reels");
    } finally {
      setLoading(false);
    }
  };

  // ========================================================
  // EXCEL IMPORT & EXPORT HANDLERS
  // ========================================================
  const handleDownloadTemplate = () => {
    const templateData = [
      {
        Title: "Pure Cotton Saree Draping Masterclass",
        Video_URL: "https://res.cloudinary.com/djs5fhvwd/video/upload/v1788963902/reel6mp4_ilymwe.mp4",
        Thumbnail_URL: "https://res.cloudinary.com/djs5fhvwd/video/upload/so_1/reel6mp4_ilymwe.jpg",
        Category: "Drape & Styling",
        Description: "Step-by-step pleated draping with clean pallu tucks for everyday royal poise.",
        Duration: "0:22",
        Saree_Name: "Grey Cotton Saree",
        Saree_Price: 2499,
      },
      {
        Title: "Crimson Bridal Zari Unveiling",
        Video_URL: "https://res.cloudinary.com/djs5fhvwd/video/upload/v1788963723/reel2_rir5qt.mp4",
        Thumbnail_URL: "https://res.cloudinary.com/djs5fhvwd/video/upload/so_1/reel2_rir5qt.jpg",
        Category: "Festive & Bridal",
        Description: "Grand bridal border reveal tailored for weddings, receptions, and regal entryways.",
        Duration: "0:49",
        Saree_Name: "Red Bridal Silk Saree",
        Saree_Price: 3499,
      },
      {
        Title: "Chanderi Mustard Festive Drape",
        Video_URL: "https://res.cloudinary.com/djs5fhvwd/video/upload/v1788963570/reel3_r62mcr.mp4",
        Thumbnail_URL: "",
        Category: "Festive & Bridal",
        Description: "Intimate studio lookbook showcasing subtle sheen and light-reflecting drape appeal.",
        Duration: "0:52",
        Saree_Name: "Mustard Yellow Chanderi Saree",
        Saree_Price: 2499,
      },
      {
        Title: "The Regal Olive Garden Drape",
        Video_URL: "https://res.cloudinary.com/djs5fhvwd/video/upload/v1783240227/Video3_dnuwun.mp4",
        Thumbnail_URL: "",
        Category: "Drape & Styling",
        Description: "Authentic handcrafted drape from Jayant Saree Center.",
        Duration: "0:16",
        Saree_Name: "Olive Green Designer Saree",
        Saree_Price: 2499,
      },
    ];

    const instructionsData = [
      {
        Column: "Title (Required)",
        Guideline: "The title of the video reel (e.g. 'Paithani Saree Pleating Tutorial').",
      },
      {
        Column: "Video_URL (Required)",
        Guideline: "Direct video link or Cloudinary MP4 URL.",
      },
      {
        Column: "Thumbnail_URL (Optional)",
        Guideline: "Cover image URL. If left empty for Cloudinary videos, cover thumbnail is auto-generated!",
      },
      {
        Column: "Category (Optional)",
        Guideline: "Options: 'Drape & Styling', 'Festive & Bridal', 'Heritage Weaves', 'Atelier Stories', 'Client Diaries'.",
      },
      {
        Column: "Description (Optional)",
        Guideline: "Short styling tip or drape details for the viewer.",
      },
      {
        Column: "Duration (Optional)",
        Guideline: "Duration in MM:SS format (e.g., '0:45').",
      },
      {
        Column: "Saree_Name & Saree_Price",
        Guideline: "Featured drape shown in the reel with price in INR (e.g., 'Pure Paithani', '2499').",
      },
      {
        Column: "Duplicate Prevention",
        Guideline: "Re-importing with the same Video_URL automatically updates the reel without creating duplicates.",
      },
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    const wsGuide = XLSX.utils.json_to_sheet(instructionsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Reels_Template");
    XLSX.utils.book_append_sheet(wb, wsGuide, "Instructions_Guide");
    XLSX.writeFile(wb, "Ethnique_Reels_Import_Template.xlsx");
    toast.success("Excel Reels template downloaded with Instructions!");
  };

  const handleExportReelsToExcel = () => {
    if (!reels.length) {
      toast.error("No reels available to export");
      return;
    }

    const exportData = reels.map((r, idx) => ({
      ID: r._id,
      Title: r.title,
      Video_URL: r.videoUrl,
      Thumbnail_URL: r.thumbnail,
      Category: r.category || "Drape & Styling",
      Description: r.description || "",
      Duration: r.duration || "0:45",
      Views: r.views || "—",
      Likes: r.likes || 0,
      Saree_Name: r.sareeName || "",
      Saree_Price: r.sareePrice || 0,
      Active: r.active !== false ? "Yes" : "No",
      Published_At: r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "—",
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Reels_Catalog");
    XLSX.writeFile(wb, `Ethnique_Reels_Catalog_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success("Reels catalog exported to Excel successfully!");
  };

  const handleExcelFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setExcelImporting(true);
    const reader = new FileReader();

    reader.onload = async (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const firstSheetName = wb.SheetNames[0];
        const ws = wb.Sheets[firstSheetName];
        const rawRows = XLSX.utils.sheet_to_json(ws);

        if (!rawRows || rawRows.length === 0) {
          toast.error("The selected Excel sheet has no rows or is empty.");
          setExcelImporting(false);
          return;
        }

        const formattedReels = rawRows
          .map((row, idx) => {
            const title =
              row.Title ||
              row.title ||
              row["Reel Title"] ||
              row["Reel_Title"] ||
              row.Name ||
              row.name ||
              `Lookbook Reel ${idx + 1}`;

            let videoUrl =
              row.Video_URL ||
              row.Video_Url ||
              row["Video URL"] ||
              row["Video_URL"] ||
              row.videoUrl ||
              row.video_url ||
              row.Video ||
              row.video ||
              "";

            let thumbnail =
              row.Thumbnail_URL ||
              row.Thumbnail_Url ||
              row["Thumbnail URL"] ||
              row.thumbnail ||
              row.Thumbnail ||
              row.Cover ||
              row.cover ||
              row.Image ||
              row.image ||
              "";

            if (typeof videoUrl === "string") videoUrl = videoUrl.trim();
            if (typeof thumbnail === "string") thumbnail = thumbnail.trim();

            if (!videoUrl) return null;

            // Auto-generate Cloudinary start offset thumbnail if thumbnail is empty
            if (!thumbnail && videoUrl.includes("cloudinary.com")) {
              thumbnail = videoUrl
                .replace(/\.[a-zA-Z0-9]+$/, ".jpg")
                .replace("/video/upload/", "/video/upload/so_1/");
            }

            if (!thumbnail) {
              thumbnail = "https://res.cloudinary.com/djs5fhvwd/image/upload/v1783224920/poroduct10.1_rnqfuz.png";
            }

            return {
              title,
              videoUrl,
              thumbnail,
              category: row.Category || row.category || "Drape & Styling",
              description: row.Description || row.description || "",
              duration: row.Duration || row.duration || "0:45",
              sareeName: row.Saree_Name || row["Saree Name"] || row.sareeName || "",
              sareePrice: Number(row.Saree_Price || row["Saree Price"] || row.sareePrice || row.Price || 0),
              active: true,
            };
          })
          .filter(Boolean);

        if (formattedReels.length === 0) {
          toast.error("No valid reel rows found. Please ensure each row has a Video URL.");
          setExcelImporting(false);
          return;
        }

        toast.loading(`Importing ${formattedReels.length} reels from Excel...`, { id: "bulk-reels" });

        const data = await adminApi.post("/reels/bulk", { reels: formattedReels });

        if (data.success) {
          toast.success(
            `Success! Imported ${data.count || formattedReels.length} lookbook reels from Excel.`,
            { id: "bulk-reels", icon: "📊", duration: 5000 }
          );
          await fetchReels();
        } else {
          toast.error(data.message || "Failed to import reels", { id: "bulk-reels" });
        }
      } catch (err) {
        console.error("Excel import error:", err);
        toast.error("Failed to parse Excel file: " + (err.message || "Invalid format"), { id: "bulk-reels" });
      } finally {
        setExcelImporting(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    };

    reader.readAsBinaryString(file);
  };

  // ========================================================
  // SINGLE REEL HANDLERS
  // ========================================================
  const handleVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingVideo(true);
      const fd = new FormData();
      fd.append("video", file);

      toast.loading("Uploading video reel to Cloudinary...", { id: "upload-vid" });
      const data = await adminApi.uploadFile("/upload/video", fd);

      if (data?.videoUrl || data?.url) {
        const url = data.videoUrl || data.url;
        setVideoUrl(url);

        // Auto-generate Cloudinary start offset thumbnail if thumbnail is empty
        if (!thumbnail && url.includes("cloudinary.com")) {
          const autoThumb = url
            .replace(/\.[a-zA-Z0-9]+$/, ".jpg")
            .replace("/video/upload/", "/video/upload/so_1/");
          setThumbnail(autoThumb);
        }

        toast.success("Video uploaded successfully!", { id: "upload-vid" });
      } else {
        toast.error(data?.message || "Failed to upload video", { id: "upload-vid" });
      }
    } catch (err) {
      console.error("Video upload error:", err);
      toast.error("Upload error: " + err.message, { id: "upload-vid" });
    } finally {
      setUploadingVideo(false);
      e.target.value = "";
    }
  };

  const handleThumbnailUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingThumbnail(true);
      const fd = new FormData();
      fd.append("image", file);

      toast.loading("Uploading thumbnail to Cloudinary...", { id: "upload-thumb" });
      const data = await adminApi.uploadFile("/upload/image", fd);

      if (data?.imageUrl || data?.url) {
        setThumbnail(data.imageUrl || data.url);
        toast.success("Thumbnail uploaded successfully!", { id: "upload-thumb" });
      } else {
        toast.error(data?.message || "Failed to upload thumbnail", { id: "upload-thumb" });
      }
    } catch (err) {
      console.error("Thumbnail upload error:", err);
      toast.error("Upload error: " + err.message, { id: "upload-thumb" });
    } finally {
      setUploadingThumbnail(false);
      e.target.value = "";
    }
  };

  const addReel = async (e) => {
    e?.preventDefault();
    if (!title.trim() || !videoUrl.trim() || !thumbnail.trim()) {
      toast.error("Please provide Title, Video URL, and Thumbnail.");
      return;
    }

    try {
      setIsSubmitting(true);
      const data = await adminApi.post("/reels", {
        title: title.trim(),
        videoUrl: videoUrl.trim(),
        thumbnail: thumbnail.trim(),
        category,
        description: description.trim(),
        duration: duration.trim() || "0:45",
        sareeName: sareeName.trim(),
        sareePrice: Number(sareePrice) || 0,
      });

      if (data.success) {
        toast.success("Reel published to Lookbook successfully!");
        setTitle("");
        setVideoUrl("");
        setThumbnail("");
        setDescription("");
        setSareeName("");
        setSareePrice("");
        await fetchReels();
      } else {
        toast.error(data.message || "Failed to create reel");
      }
    } catch (error) {
      console.error("Add reel error:", error);
      toast.error("Error creating reel: " + (error.message || "Network issue"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteReel = async (id, reelTitle) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete "${reelTitle || "this reel"}"?`
    );
    if (!confirmDelete) return;

    try {
      await adminApi.delete(`/reels/${id}`);
      toast.success("Reel deleted successfully");
      fetchReels();
    } catch (error) {
      console.error("Delete reel error:", error);
      toast.error("Failed to delete reel");
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#18101C] rounded-3xl p-6 sm:p-8 shadow-sm border border-[#E8E2DC]/80 dark:border-[#2C1F32] transition-colors">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#8C2F4D] dark:text-[#E5C583] uppercase tracking-wider mb-1">
            <Film size={15} />
            <span>Ethnique Living Lookbook &amp; Reels</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#6D1830] dark:text-[#E5C583]">
            Reels Management
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Manage live lookbook reels, videos, and bulk Excel imports.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchReels}
            disabled={loading}
            className="p-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#201426] transition cursor-pointer"
            title="Refresh reels list"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>

          <a
            href="/reels"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4B483] dark:border-[#584126] bg-white dark:bg-[#120B15] text-[#6D1830] dark:text-[#E5C583] font-semibold text-xs uppercase tracking-wider hover:bg-[#FAF8F5] dark:hover:bg-[#1E1122] shadow-xs transition"
          >
            <Eye size={15} />
            <span>View Live Lookbook</span>
            <ExternalLink size={13} className="text-gray-400 dark:text-gray-500" />
          </a>
        </div>
      </div>

      {/* 2. Bulk Excel Operations Card */}
      <div className="bg-gradient-to-br from-[#FAF5EF] via-white to-[#FDFBF7] dark:from-[#211424] dark:via-[#1B1120] dark:to-[#170E1A] rounded-3xl p-6 sm:p-8 shadow-sm border border-[#D4B483]/50 dark:border-[#523B25]/60 transition-all">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#8C2F4D]/10 dark:bg-[#E8C58D]/15 text-[#8C2F4D] dark:text-[#E8C58D] text-xs font-semibold uppercase tracking-wider">
              <FileSpreadsheet size={13} />
              <span>Bulk Excel Management</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#6D1830] dark:text-[#E8C58D]">
              Import &amp; Export Reels in Bulk
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
              Add tens of lookbook reels in one click using Excel (<code className="bg-white/60 dark:bg-black/40 px-1 py-0.5 rounded text-[11px] font-mono">.xlsx</code>, <code className="bg-white/60 dark:bg-black/40 px-1 py-0.5 rounded text-[11px] font-mono">.csv</code>). Cover thumbnails auto-generate for Cloudinary videos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* 1. Download Template */}
            <button
              onClick={handleDownloadTemplate}
              type="button"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4B483] dark:border-[#584126] bg-white dark:bg-[#120B15] text-[#6D1830] dark:text-[#E5C583] hover:bg-[#FAF8F5] dark:hover:bg-[#201426] text-xs font-semibold uppercase tracking-wider transition shadow-xs cursor-pointer"
            >
              <Download size={14} className="text-[#B8860B]" />
              <span>Download Template</span>
            </button>

            {/* 2. Upload / Import Excel */}
            <label className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6D1830] to-[#8C2F4D] hover:brightness-110 text-white text-xs font-semibold uppercase tracking-wider shadow-md transition cursor-pointer ${excelImporting ? "opacity-60 pointer-events-none" : ""}`}>
              <FileUp size={15} />
              <span>{excelImporting ? "Importing Reels..." : "Import Reels (.xlsx)"}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={handleExcelFileUpload}
                disabled={excelImporting}
                className="hidden"
              />
            </label>

            {/* 3. Export Catalog */}
            <button
              onClick={handleExportReelsToExcel}
              type="button"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#18101C] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#201426] text-xs font-semibold uppercase tracking-wider transition shadow-xs cursor-pointer"
            >
              <FileDown size={14} className="text-emerald-600" />
              <span>Export All ({reels.length})</span>
            </button>
          </div>
        </div>

        {/* Pro-Tips Strip */}
        <div className="mt-5 pt-4 border-t border-[#D4B483]/20 dark:border-[#523B25]/40 flex flex-wrap items-center gap-4 text-[11px] text-gray-500 dark:text-gray-400">
          <span className="flex items-center gap-1.5 font-medium text-[#6D1830] dark:text-[#E8C58D]">
            <Sparkles size={13} />
            Smart Auto-Thumbnail:
          </span>
          <span>Leave <code className="font-mono bg-white/70 dark:bg-black/30 px-1 py-0.2 rounded text-[10px]">Thumbnail_URL</code> blank for Cloudinary videos to auto-generate 1st-second covers.</span>
          <span>•</span>
          <span>Re-importing existing video links updates titles and metadata without duplicates.</span>
        </div>
      </div>

      {/* 3. Add Single Reel Form */}
      <div className="bg-white dark:bg-[#18101C] rounded-3xl shadow-sm border border-[#E8E2DC] dark:border-[#2C1F32] p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100 dark:border-[#2C1F32]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#6D1830]/10 text-[#6D1830] dark:text-[#E5C583] flex items-center justify-center">
              <Plus size={18} />
            </div>
            <h2 className="text-lg font-serif font-semibold text-gray-900 dark:text-[#FAF5EF]">
              Publish Individual Lookbook Reel
            </h2>
          </div>
          <span className="text-xs text-gray-400">
            Manual upload or direct Cloudinary link
          </span>
        </div>

        <form onSubmit={addReel} className="grid gap-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Reel Title */}
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Reel Title *
              </label>
              <input
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 text-sm focus:outline-none focus:border-[#6D1830]"
                placeholder="e.g. Pure Paithani Saree Pleating Masterclass"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            {/* Category Dropdown */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 text-sm focus:outline-none focus:border-[#6D1830]"
              >
                {REEL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Video File / URL Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Reel Video (MP4) *
                </label>
                <label className="cursor-pointer text-xs font-semibold text-[#6D1830] dark:text-[#E8C58D] hover:opacity-80 flex items-center gap-1.5 bg-[#6D1830]/10 dark:bg-[#E8C58D]/15 px-3 py-1.5 rounded-lg transition border border-[#6D1830]/20 dark:border-[#E8C58D]/30">
                  <Upload size={13} />
                  <span>{uploadingVideo ? "Uploading..." : "Upload Video File"}</span>
                  <input
                    type="file"
                    accept="video/*"
                    onChange={handleVideoUpload}
                    disabled={uploadingVideo}
                    className="hidden"
                  />
                </label>
              </div>

              <input
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 text-xs focus:outline-none focus:border-[#6D1830]"
                placeholder="Paste video URL or click 'Upload Video File'"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                required
              />

              {uploadingVideo && (
                <div className="flex items-center gap-2 text-xs text-[#6D1830] dark:text-[#E8C58D] animate-pulse">
                  <div className="w-3.5 h-3.5 border-2 border-[#6D1830] border-t-transparent rounded-full animate-spin" />
                  <span>Uploading video to Cloudinary CDN...</span>
                </div>
              )}

              {videoUrl && (
                <div className="mt-2 rounded-2xl overflow-hidden border border-gray-200 bg-black aspect-[9/14] max-h-56 flex items-center justify-center">
                  <video src={videoUrl} controls className="w-full h-full object-contain" />
                </div>
              )}
            </div>

            {/* Thumbnail Image / URL Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Cover Thumbnail (JPG / PNG) *
                </label>
                <label className="cursor-pointer text-xs font-semibold text-[#6D1830] dark:text-[#E8C58D] hover:opacity-80 flex items-center gap-1.5 bg-[#6D1830]/10 dark:bg-[#E8C58D]/15 px-3 py-1.5 rounded-lg transition border border-[#6D1830]/20 dark:border-[#E8C58D]/30">
                  <Upload size={13} />
                  <span>{uploadingThumbnail ? "Uploading..." : "Upload Thumbnail"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleThumbnailUpload}
                    disabled={uploadingThumbnail}
                    className="hidden"
                  />
                </label>
              </div>

              <input
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 text-xs focus:outline-none focus:border-[#6D1830]"
                placeholder="Paste thumbnail URL or upload from computer"
                value={thumbnail}
                onChange={(e) => setThumbnail(e.target.value)}
                required
              />

              {uploadingThumbnail && (
                <div className="flex items-center gap-2 text-xs text-[#6D1830] dark:text-[#E8C58D] animate-pulse">
                  <div className="w-3.5 h-3.5 border-2 border-[#6D1830] border-t-transparent rounded-full animate-spin" />
                  <span>Uploading thumbnail to Cloudinary CDN...</span>
                </div>
              )}

              {thumbnail && (
                <div className="mt-2 rounded-2xl overflow-hidden border border-gray-200 bg-gray-50 aspect-[9/14] max-h-56 flex items-center justify-center">
                  <img src={thumbnail} alt="Cover Preview" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>

          {/* Optional Featured Saree & Description */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 border-t border-gray-100 dark:border-[#2C1F32]">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Featured Saree Name (Optional)
              </label>
              <input
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 text-xs focus:outline-none focus:border-[#6D1830]"
                placeholder="e.g. Royal Blue Pure Paithani"
                value={sareeName}
                onChange={(e) => setSareeName(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Saree Price in INR (Optional)
              </label>
              <input
                type="number"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 text-xs focus:outline-none focus:border-[#6D1830]"
                placeholder="2499"
                value={sareePrice}
                onChange={(e) => setSareePrice(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Reel Duration
              </label>
              <input
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 text-xs focus:outline-none focus:border-[#6D1830]"
                placeholder="0:45"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                Styling Notes / Description (Optional)
              </label>
              <textarea
                rows={2}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#38283E] bg-white dark:bg-[#201426] text-gray-900 dark:text-gray-200 text-xs focus:outline-none focus:border-[#6D1830]"
                placeholder="Brief description about the drape, weave, or pleating styling tips..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting || uploadingVideo || uploadingThumbnail}
              className="bg-gradient-to-r from-[#6D1830] to-[#8C2F4D] hover:brightness-110 text-white px-8 py-3.5 rounded-xl font-medium transition shadow-md flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Plus size={16} />
              <span>{isSubmitting ? "Publishing Reel..." : "Publish Reel"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* 4. Active Reels Gallery Grid */}
      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-serif font-bold text-gray-900 dark:text-[#FAF5EF]">
            Active Lookbook Reels ({reels.length})
          </h2>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Live on Storefront &amp; Video Lookbook
          </span>
        </div>

        {loading ? (
          <div className="bg-white dark:bg-[#18101C] rounded-3xl p-16 text-center shadow-xs border border-[#E8E2DC] dark:border-[#2C1F32]">
            <div className="w-10 h-10 border-4 border-[#6D1830] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-gray-600 dark:text-gray-400 font-serif">Loading lookbook catalog...</p>
          </div>
        ) : reels.length === 0 ? (
          <div className="bg-white dark:bg-[#18101C] rounded-3xl p-16 text-center shadow-xs border border-[#E8E2DC] dark:border-[#2C1F32]">
            <Film size={36} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
            <h3 className="font-serif text-lg font-semibold text-gray-800 dark:text-gray-200">No Reels Yet</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-sm mx-auto">
              Add your first video reel above or import from Excel to populate the Living Lookbook page.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {reels.map((reel) => (
              <div
                key={reel._id}
                className="bg-white dark:bg-[#18101C] rounded-3xl overflow-hidden shadow-sm border border-[#E8E2DC] dark:border-[#2C1F32] hover:shadow-md transition flex flex-col justify-between group"
              >
                {/* Thumbnail Card */}
                <div className="relative aspect-[9/13] overflow-hidden bg-black">
                  <img
                    src={reel.thumbnail}
                    alt={reel.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />

                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-[10px] font-semibold text-[#E8C58D] border border-white/20">
                      {reel.category || "Drape & Styling"}
                    </span>
                  </div>

                  {reel.sareeName && (
                    <div className="absolute bottom-3 left-3 right-3">
                      <div className="bg-black/75 backdrop-blur-md border border-white/20 rounded-xl p-2 text-white text-[11px] flex items-center justify-between">
                        <span className="truncate font-medium">{reel.sareeName}</span>
                        {reel.sareePrice > 0 && (
                          <span className="text-[#E8C58D] font-bold shrink-0 ml-1">
                            ₹{reel.sareePrice}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="p-4 flex flex-col justify-between flex-grow">
                  <div>
                    <h3 className="text-sm font-serif font-semibold text-gray-900 dark:text-[#FAF5EF] line-clamp-2 mb-2 leading-snug">
                      {reel.title}
                    </h3>
                    {reel.description && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mb-2">
                        {reel.description}
                      </p>
                    )}
                  </div>

                  {/* Video player preview */}
                  <div className="mt-2 pt-3 border-t border-gray-100 dark:border-[#2C1F32] space-y-3">
                    <video
                      src={reel.videoUrl}
                      controls
                      className="w-full rounded-xl max-h-36 bg-black"
                    />

                    <button
                      onClick={() => deleteReel(reel._id, reel.title)}
                      className="w-full bg-red-50 hover:bg-red-100 dark:bg-red-950/30 dark:hover:bg-red-950/50 text-red-600 dark:text-red-400 py-2 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 border border-red-200 dark:border-red-900/40 cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>Delete Reel</span>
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

export default AdminReels;
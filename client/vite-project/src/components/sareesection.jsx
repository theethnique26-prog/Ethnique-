import React, { useEffect, useState, useContext, useRef } from "react";
import { Heart, ShoppingCart, Sparkles, ArrowRight, Eye, Check } from "lucide-react";
import { Link } from "react-router-dom";
import { WishlistContext } from "../context/Wishlistcontext";
import { CartContext } from "../context/CartContext";
import { CountryContext } from "../context/CoutryContext";
import { API_BASE } from "../services/apiConfig.js";
import QuickViewModal from "./QuickViewModal";
import {
  getCachedProducts,
  saveCachedProducts,
  getCachedHomepage,
  saveCachedHomepage,
} from "../services/catalogCache";

const DEFAULT_COLLECTION_VIDEO_URL =
  "https://res.cloudinary.com/djs5fhvwd/video/upload/v1788963902/reel6mp4_ilymwe.mp4";
const DEFAULT_COLLECTION_POSTER_URL =
  "https://res.cloudinary.com/djs5fhvwd/video/upload/so_1/reel6mp4_ilymwe.jpg";

function SareeSection() {
  const { formatPrice } = useContext(CountryContext);
  // Instant render from cache: 0.00ms load time
  const [products, setProducts] = useState(() => getCachedProducts());
  const [activeCategory, setActiveCategory] = useState("all");
  const { addToWishlist, wishlist } = useContext(WishlistContext);
  const { addToCart } = useContext(CartContext);
  const [featuredSection, setFeaturedSection] = useState(() => getCachedHomepage());
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [addedAnimId, setAddedAnimId] = useState(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef(null);

  const activeVideoUrl =
    (featuredSection?.videoUrl && featuredSection.videoUrl.trim()) ||
    DEFAULT_COLLECTION_VIDEO_URL;
  const activePosterUrl = activeVideoUrl.includes("cloudinary.com")
    ? activeVideoUrl
        .replace(/\.[a-zA-Z0-9]+(\?.*)?$/, ".jpg")
        .replace("/video/upload/", "/video/upload/so_1/")
    : DEFAULT_COLLECTION_POSTER_URL;

  useEffect(() => {
    setVideoFailed(false);
    const el = videoRef.current;
    if (el) {
      el.muted = true;
      el.load();
      el.play().catch(() => {});
    }
  }, [activeVideoUrl]);

  useEffect(() => {
    fetchProducts();
    fetchFeaturedSection();
  }, []);

  const fetchFeaturedSection = async () => {
    try {
      const response = await fetch(`${API_BASE}/homepage`);
      if (response.ok) {
        const data = await response.json();
        setFeaturedSection(data);
        saveCachedHomepage(data);
      }
    } catch (error) {
      console.log("HOMEPAGE ERROR:", error);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await fetch(`${API_BASE}/products`);
      if (response.ok) {
        const data = await response.json();
        if (data.success && Array.isArray(data.products) && data.products.length > 0) {
          setProducts(data.products);
          saveCachedProducts(data.products);
        }
      }
    } catch (error) {
      console.log("FETCH ERROR:", error);
    }
  };

  const isProductInWishlist = (productId) => {
    return Array.isArray(wishlist) && wishlist.some((item) => (item._id || item.id) === productId);
  };

  const handleAddToCart = (e, product) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.inStock === false || (product.stock !== undefined && Number(product.stock) <= 0)) {
      return;
    }
    addToCart(product);
    setAddedAnimId(product._id);
    setTimeout(() => setAddedAnimId(null), 1500);
  };

  const handleWishlistToggle = (e, product) => {
    e.preventDefault();
    e.stopPropagation();
    addToWishlist(product);
  };

  // Sarees explicitly selected by admin for Homepage Display (max 6)
  const homepageSelected = products.filter((p) => p.showOnHomepage);
  const sareePool = homepageSelected.length > 0 ? homepageSelected : products;

  const filteredProducts = sareePool.filter((p) => {
    if (activeCategory === "all") return true;
    const name = (p.name || "").toLowerCase();
    const category = (p.category || "").toLowerCase();
    if (activeCategory === "cotton") return name.includes("cotton") || category.includes("cotton");
    if (activeCategory === "silk") return name.includes("silk") || category.includes("silk");
    if (activeCategory === "festive") return name.includes("festive") || name.includes("zari") || category.includes("festive");
    return true;
  });

  return (
    <section id="featured-sarees" className="py-16 sm:py-24 transition-colors duration-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 border-b border-[#E8DFD3]/80 dark:border-[#2C1F32] pb-8">
          <div>
            <div className="flex items-center gap-2 text-[#8C2F4D] dark:text-[#E5C583] text-xs font-semibold tracking-[3px] uppercase mb-2">
              <Sparkles size={14} className="text-[#C8A261]" />
              <span>{featuredSection?.sareesSectionBadge || "Curated Atelier"}</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif text-[#2B2523] dark:text-[#F7F2EC]">
              {featuredSection?.sareesSectionTitle || "New Arrivals"}
            </h2>

            <p className="text-gray-600 dark:text-gray-400 mt-2 text-sm sm:text-base font-light max-w-xl">
              {featuredSection?.sareesSectionSubtitle ||
                "Handpicked elegance crafted for everyday comfort and sacred celebratory moments."}
            </p>
          </div>

          {/* Explore Full Gallery Link */}
          <div>
            <Link
              to="/products"
              className="
                inline-flex items-center gap-2 px-5 py-2.5 rounded-full
                text-xs sm:text-sm font-semibold tracking-widest uppercase
                text-[#6D1830] dark:text-[#E5C583] bg-[#6D1830]/5 dark:bg-[#E5C583]/10
                border border-[#6D1830]/20 dark:border-[#E5C583]/30
                hover:bg-[#6D1830] hover:text-white dark:hover:bg-[#E5C583] dark:hover:text-black
                transition-all duration-300 shadow-2xs group
              "
            >
              <span>{featuredSection?.viewAllButtonText || "View Full Gallery"}</span>
              <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>

        {/* Products Grid with Cinematic Hero Card */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8 items-start">

          {/* Cinematic Hero Feature Card with Arch Top */}
          <div
            className="
              sm:col-span-2
              relative
              rounded-t-[44px] rounded-b-[26px]
              overflow-hidden
              min-h-[480px] sm:min-h-[520px] lg:min-h-[580px]
              border-2 border-[#D4B483]/60 dark:border-[#E5C583]/40
              shadow-[0_20px_50px_rgba(109,24,48,0.15)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.8)]
              group
            "
          >
            {/* Background Video or Fallback Gradient */}
            {!videoFailed ? (
              <video
                ref={videoRef}
                key={activeVideoUrl}
                src={activeVideoUrl}
                poster={activePosterUrl}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                onCanPlay={(e) => e.currentTarget.play().catch(() => {})}
                onError={() => setVideoFailed(true)}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#4A1020] via-[#2F0B15] to-[#120408]" />
            )}

            {/* Editorial Vignette Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/25 group-hover:from-black/90 transition-colors duration-500" />

            {/* Inner Content */}
            <div className="absolute inset-0 flex flex-col justify-between p-6 sm:p-10 text-white z-10">
              <div className="flex justify-between items-start">
                <span className="inline-flex items-center gap-1.5 bg-black/50 backdrop-blur-md border border-[#D4B483] text-[#FAF6F0] text-[10px] tracking-[2.5px] uppercase px-3.5 py-1.5 rounded-full font-semibold">
                  <Sparkles size={11} className="text-[#D4B483]" />
                  ETHNIQUE ATELIER
                </span>
                <span className="text-[11px] tracking-widest text-[#E5C583] uppercase font-serif">
                  Curated Series
                </span>
              </div>

              <div>
                <h3 className="text-3xl sm:text-4xl lg:text-5xl font-serif leading-tight text-white drop-shadow-md">
                  {featuredSection?.title || "Pure Cotton Collection"}
                </h3>

                <p className="mt-3 text-sm sm:text-base text-gray-200 font-light max-w-md leading-relaxed line-clamp-3">
                  {featuredSection?.subtitle || "Timeless drapes styled with breathable yarns, celebrating Jayant Saree Center's trusted ethnic legacy."}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <Link
                    to={featuredSection?.buttonLink || "/products"}
                    className="
                      inline-flex items-center gap-2
                      bg-[#FAF6F0] text-[#2B2523]
                      hover:bg-[#E5C583] hover:text-black
                      border border-[#D4B483]
                      px-6 py-3 rounded-full
                      text-xs font-semibold tracking-wider uppercase
                      shadow-lg transition-all duration-300
                      hover:scale-105 active:scale-95
                    "
                  >
                    <span>{featuredSection?.buttonText || "Discover Collection"}</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Saree Product Cards with Arched Tops */}
          {(filteredProducts.length > 0 ? filteredProducts : sareePool).slice(0, 6).map((product) => {
            const inWishlist = isProductInWishlist(product._id);
            const isAdded = addedAnimId === product._id;
            const isOutOfStock = product.inStock === false || (product.stock !== undefined && Number(product.stock) <= 0);

            return (
              <div
                key={product._id}
                className={`
                  group relative
                  bg-white dark:bg-[#18101C]
                  rounded-t-[38px] rounded-b-[22px]
                  overflow-hidden
                  border ${isOutOfStock ? "border-red-200 dark:border-red-950/60 opacity-90" : "border-[#E8DFD3] dark:border-[#2C1F32]"}
                  hover:border-[#D4B483] dark:hover:border-[#E5C583]
                  shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.5)]
                  hover:shadow-[0_20px_45px_rgba(109,24,48,0.14)] dark:hover:shadow-[0_20px_45px_rgba(0,0,0,0.8)]
                  hover:-translate-y-2
                  transition-all duration-500 flex flex-col justify-between
                `}
              >
                <Link to={`/products/${product._id}`} className="block">
                  {/* Image Container with Arched Top */}
                  <div className="relative h-[380px] sm:h-[400px] overflow-hidden bg-[#FAF6F0] dark:bg-[#1D1322] rounded-t-[36px]">
                    {/* Primary Image */}
                    <img
                      src={product.images?.[0]}
                      alt={product.name}
                      className={`
                        absolute inset-0 w-full h-full object-cover
                        transition-all duration-700
                        group-hover:opacity-0 group-hover:scale-105
                        ${isOutOfStock ? "grayscale-[35%]" : ""}
                      `}
                    />

                    {/* Secondary Image on Hover */}
                    <img
                      src={product.images?.[1] || product.images?.[0]}
                      alt={`${product.name} alternate view`}
                      className={`
                        absolute inset-0 w-full h-full object-cover
                        opacity-0 transition-all duration-700
                        group-hover:opacity-100 group-hover:scale-105
                        ${isOutOfStock ? "grayscale-[35%]" : ""}
                      `}
                    />

                    {/* Craft / Sold Out Tag Badge */}
                    <div className="absolute top-4 left-4 z-10 flex flex-col gap-1.5">
                      {isOutOfStock ? (
                        <span className="bg-red-600 text-white text-[10px] font-bold tracking-wider uppercase px-3 py-1 rounded-full shadow-md flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          Sold Out
                        </span>
                      ) : (
                        <span className="bg-white/95 dark:bg-[#18101C]/95 backdrop-blur-md border border-[#D4B483]/60 dark:border-[#E5C583]/50 text-[#6D1830] dark:text-[#E5C583] text-[10px] font-semibold tracking-wider uppercase px-3 py-1 rounded-full shadow-sm">
                          Designer
                        </span>
                      )}
                    </div>

                    {/* Wishlist Button */}
                    <button
                      onClick={(e) => handleWishlistToggle(e, product)}
                      aria-label="Add to Wishlist"
                      className={`
                        absolute top-4 right-4 z-10
                        p-2.5 rounded-full backdrop-blur-md transition-all duration-300 shadow-md
                        ${
                          inWishlist
                            ? "bg-[#8C2F4D] text-white scale-110"
                            : "bg-white/85 dark:bg-[#18101C]/85 text-gray-700 dark:text-gray-200 hover:bg-white hover:text-[#8C2F4D] dark:hover:text-[#E5C583] hover:scale-110"
                        }
                      `}
                    >
                      <Heart size={16} className={inWishlist ? "fill-white" : ""} />
                    </button>

                    {/* Quick View Hover Button */}
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setQuickViewProduct(product);
                      }}
                      className="
                        absolute bottom-4 left-1/2 -translate-x-1/2
                        bg-white/95 dark:bg-[#1A111E]/95 backdrop-blur-md
                        text-[#2B2523] dark:text-[#F7F2EC]
                        border border-[#D4B483]
                        px-4 py-2 rounded-full text-xs font-medium tracking-wider uppercase
                        shadow-xl opacity-0 group-hover:opacity-100
                        transition-all duration-300 hover:scale-105 flex items-center gap-1.5
                      "
                    >
                      <Eye size={13} />
                      <span>Quick View</span>
                    </button>
                  </div>

                  {/* Card Information */}
                  <div className="p-5 flex flex-col flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium tracking-[2px] uppercase text-[#8C2F4D] dark:text-[#E5C583]">
                        Designer Edit
                      </span>
                      {isOutOfStock && (
                        <span className="text-[10px] font-bold text-red-600 dark:text-red-400 uppercase tracking-wider">
                          Out of Stock
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif text-lg text-[#2B2523] dark:text-[#F7F2EC] mt-1 font-semibold group-hover:text-[#8C2F4D] dark:group-hover:text-[#E5C583] transition-colors truncate">
                      {product.name}
                    </h3>

                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-1 font-light">
                      {product.highlight || "Pure breathable drape with elegant motifs."}
                    </p>

                    <div className="flex justify-between items-center mt-4 pt-3 border-t border-[#F0EAE1] dark:border-[#261D2B]">
                      <span className="font-serif text-xl font-bold text-[#2B2523] dark:text-[#F7F2EC]">
                        {formatPrice ? formatPrice(product.priceINR) : `₹${product.priceINR}`}
                      </span>

                      {isOutOfStock ? (
                        <button
                          type="button"
                          disabled
                          className="px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide bg-gray-100 dark:bg-[#201525] text-gray-400 dark:text-gray-500 border border-gray-200 dark:border-[#38283E] cursor-not-allowed"
                        >
                          Sold Out
                        </button>
                      ) : (
                        <button
                          onClick={(e) => handleAddToCart(e, product)}
                          aria-label="Add to cart"
                          className={`
                            px-3.5 py-2 rounded-full text-xs font-medium tracking-wide
                            transition-all duration-300 flex items-center gap-1.5 shadow-sm
                            ${
                              isAdded
                                ? "bg-emerald-600 text-white"
                                : "bg-[#FAF6F0] dark:bg-[#241729] text-[#6D1830] dark:text-[#E5C583] hover:bg-[#6D1830] hover:text-white dark:hover:bg-[#E5C583] dark:hover:text-black border border-[#E8DFD3] dark:border-[#38283E]"
                            }
                          `}
                        >
                          {isAdded ? (
                            <>
                              <Check size={13} />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <ShoppingCart size={13} />
                              <span>Add</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </Link>
              </div>
            );
          })}

        </div>

      </div>

      {/* Quick View Modal with Multi-Image Gallery & Creative Zoom */}
      {quickViewProduct && (
        <QuickViewModal
          product={quickViewProduct}
          onClose={() => setQuickViewProduct(null)}
        />
      )}
    </section>
  );
}

export default SareeSection;
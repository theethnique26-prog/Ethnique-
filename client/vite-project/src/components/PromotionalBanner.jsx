import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles, ChevronLeft, ChevronRight } from "lucide-react";
import bannerApi from "../services/bannerApi";

const PromotionalBanner = ({ page = "homepage", position = "all", className = "" }) => {
  const [banners, setBanners] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const loadBanners = async () => {
      try {
        const data = await bannerApi.getActive(page);
        if (isMounted && Array.isArray(data)) {
          let filtered = data.filter((b) => b.active !== false);
          if (page === "homepage") {
            filtered = filtered.filter((b) => b.showOnHomepage !== false);
          } else if (page === "products") {
            filtered = filtered.filter((b) => b.showOnProductsPage !== false);
          }
          if (position !== "all") {
            filtered = filtered.filter((b) => (b.position || "Top") === position);
          }
          setBanners(filtered);
        }
      } catch (err) {
        console.warn("Failed to load promotional banners:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadBanners();
    return () => {
      isMounted = false;
    };
  }, [page, position]);

  // Auto-slide if multiple banners
  useEffect(() => {
    if (banners.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % banners.length);
    }, 5500);
    return () => clearInterval(interval);
  }, [banners.length]);

  if (loading || banners.length === 0) {
    return null;
  }

  const current = banners[currentIndex] || banners[0];

  return (
    <section className={`relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-8 sm:my-12 ${className}`}>
      <div className="relative rounded-3xl overflow-hidden shadow-2xl border border-[#D4B483]/40 bg-[#240A12] min-h-[220px] sm:min-h-[260px] md:min-h-[300px] flex items-center">
        {/* Banner Background Image */}
        {current.imageUrl && (
          <img
            src={current.imageUrl}
            alt={current.title || "Promotional Banner"}
            className="absolute inset-0 w-full h-full object-cover opacity-50 mix-blend-overlay transition-all duration-1000 scale-100 hover:scale-105"
          />
        )}

        {/* Ambient Royal Velvet & Golden Gradients */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#2B0912]/95 via-[#4A0E1F]/80 to-[#1A050B]/90" />
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#D4B483]/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#8B1E3F]/30 blur-3xl pointer-events-none" />

        {/* Content Container */}
        <div className="relative z-10 w-full p-6 sm:p-10 md:p-14 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            {/* Royal Badge */}
            {current.badgeText && (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#B8860B]/25 border border-[#D4B483]/60 text-[#F5DEB3] text-[10px] sm:text-[11px] font-bold tracking-[2px] uppercase backdrop-blur-md shadow-xs">
                <Sparkles size={11} className="text-[#E5C583]" />
                <span>{current.badgeText}</span>
              </div>
            )}

            {/* Headline */}
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-white tracking-tight leading-[1.2]">
              {current.title}
            </h2>

            {/* Subtitle */}
            {current.subtitle && (
              <p className="text-xs sm:text-sm text-gray-200/90 font-light leading-relaxed max-w-xl">
                {current.subtitle}
              </p>
            )}
          </div>

          {/* Action Button */}
          {current.buttonLink && (
            <div className="flex-shrink-0 pt-2 md:pt-0">
              <Link
                to={current.buttonLink}
                className="inline-flex items-center gap-2 px-6 sm:px-8 py-3.5 rounded-2xl bg-gradient-to-r from-[#E5C583] via-[#D4B483] to-[#B8860B] text-[#3B0A16] font-bold text-xs sm:text-sm tracking-wide uppercase shadow-[0_4px_20px_rgba(212,180,131,0.35)] hover:shadow-[0_6px_25px_rgba(212,180,131,0.55)] transition-all transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
              >
                <span>{current.buttonText || "Shop Collection"}</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          )}
        </div>

        {/* Carousel Navigation Controls (Only if > 1 banner) */}
        {banners.length > 1 && (
          <>
            <button
              onClick={() => setCurrentIndex((prev) => (prev - 1 + banners.length) % banners.length)}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-xs transition cursor-pointer border border-white/20"
              aria-label="Previous Banner"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setCurrentIndex((prev) => (prev + 1) % banners.length)}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-xs transition cursor-pointer border border-white/20"
              aria-label="Next Banner"
            >
              <ChevronRight size={16} />
            </button>

            {/* Dots */}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
              {banners.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    currentIndex === idx ? "w-6 bg-[#E5C583]" : "w-1.5 bg-white/40 hover:bg-white/70"
                  }`}
                  aria-label={`Go to slide ${idx + 1}`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default PromotionalBanner;

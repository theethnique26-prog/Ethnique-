import React, { useState, useEffect } from "react";
import { Star, Quote, CheckCircle2, Sparkles } from "lucide-react";
import { API_BASE } from "../services/apiConfig";

const DEFAULT_REVIEWS = [
  {
    name: "Priya Sharma",
    location: "Bangalore",
    occasion: "Festive Drape",
    short: "Soft and breathable all day long.",
    full: "The cotton is incredibly soft and breathable. It feels light in tropical weather and still looks regal even after long hours.",
    rating: 5,
  },
  {
    name: "Ananya Deshmukh",
    location: "Mumbai",
    occasion: "Daily Festive",
    short: "Minimal, classy & comfortable.",
    full: "Minimal, classy, and perfect for everyday elegance. I’ve already ordered another saree because the fabric quality is unmatched.",
    rating: 5,
  },
  {
    name: "Meera Iyer",
    location: "Chennai",
    occasion: "Temple Celebration",
    short: "Craftsmanship in every thread.",
    full: "You can really feel the exquisite craftsmanship in every thread. The saree drapes like a dream and earned me countless compliments.",
    rating: 5,
  },
  {
    name: "Radhika Sen",
    location: "Kolkata",
    occasion: "Festive Connoisseur",
    short: "Authentic Jayant Saree Center quality.",
    full: "Finding genuine pure cotton with rich borders online used to be rare. Ethnique by Jayant Saree Center has become my trusted boutique for authentic drapes.",
    rating: 5,
  },
];

const ReviewsSlider = () => {
  const [reviewsList, setReviewsList] = useState(DEFAULT_REVIEWS);
  const [homepageSettings, setHomepageSettings] = useState(null);

  useEffect(() => {
    const fetchReviews = async () => {
      try {
        const res = await fetch(`${API_BASE}/reviews`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.reviews) && data.reviews.length > 0) {
            setReviewsList(data.reviews);
          }
        }
      } catch (err) {
        console.log("Using default reviews fallback:", err);
      }
    };

    const fetchHomepage = async () => {
      try {
        const res = await fetch(`${API_BASE}/homepage`);
        if (res.ok) {
          const data = await res.json();
          setHomepageSettings(data);
        }
      } catch (err) {
        console.log("Homepage settings fetch fallback:", err);
      }
    };

    fetchReviews();
    fetchHomepage();
  }, []);

  return (
    <section className="py-10 sm:py-14 bg-gradient-to-b from-transparent via-[#F4EFEA]/60 to-transparent dark:via-[#140F18]/70 overflow-hidden transition-colors duration-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-7 text-center">
        <div className="inline-flex items-center gap-1.5 text-[#8C2F4D] dark:text-[#E5C583] text-[10px] sm:text-xs font-semibold tracking-[2.5px] uppercase mb-1.5">
          <Sparkles size={12} className="text-[#C8A261]" />
          <span>{homepageSettings?.reviewsSectionBadge || "Voices of Patrons"}</span>
          <Sparkles size={12} className="text-[#C8A261]" />
        </div>

        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif text-[#2B2B2B] dark:text-[#FAF5EF]">
          {homepageSettings?.reviewsSectionTitle || "What Our Customers Say"}
        </h2>

        <p className="mt-1.5 text-xs sm:text-sm text-gray-600 dark:text-gray-400 font-light max-w-md mx-auto">
          {homepageSettings?.reviewsSectionSubtitle ||
            "Cherished memories styled into every drape, shared by discerning women across the globe."}
        </p>
      </div>

      {/* Infinite Scrolling Marquee */}
      <div className="overflow-hidden relative py-2">
        {/* Left and Right Fade Gradients */}
        <div className="absolute left-0 top-0 bottom-0 w-12 sm:w-24 bg-gradient-to-r from-[#FAF7F2] dark:from-[#0E0B0F] to-transparent z-10 pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-12 sm:w-24 bg-gradient-to-l from-[#FAF7F2] dark:from-[#0E0B0F] to-transparent z-10 pointer-events-none" />

        <div className="flex gap-4 sm:gap-5 animate-scroll hover:[animation-play-state:paused] w-max">
          {[...reviewsList, ...reviewsList, ...reviewsList].map((review, index) => (
            <div
              key={index}
              className="
                w-[240px] sm:w-[270px]
                p-4 sm:p-5
                bg-white dark:bg-[#1A141E]
                rounded-2xl
                border border-[#E8E2DC] dark:border-[#2C2030]
                hover:border-[#D4B483] dark:hover:border-[#E5C583]/50
                shadow-[0_4px_20px_rgba(0,0,0,0.03)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.4)]
                hover:shadow-[0_12px_24px_rgba(109,24,48,0.08)] dark:hover:shadow-[0_12px_24px_rgba(0,0,0,0.7)]
                hover:-translate-y-1
                transition-all duration-300 flex flex-col justify-between
              "
            >
              <div>
                {/* Top Row: Stars and Quote Icon */}
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-0.5 text-[#D4AF37]">
                    {[...Array(review.rating)].map((_, i) => (
                      <Star key={i} size={13} className="fill-[#D4AF37]" />
                    ))}
                  </div>
                  <Quote size={16} className="text-[#D4B483]/40 dark:text-[#E5C583]/30" />
                </div>

                {/* Short Highlight */}
                <h4 className="font-serif text-sm font-semibold text-[#2B2B2B] dark:text-[#FAF5EF] line-clamp-1 leading-snug">
                  “{review.short}”
                </h4>

                {/* Full Review Text */}
                <p className="mt-2 text-xs text-gray-600 dark:text-gray-300 leading-relaxed font-light line-clamp-3 min-h-[3.3rem]">
                  {review.full}
                </p>
              </div>

              {/* Bottom Row: Customer Details */}
              <div className="mt-3.5 pt-2.5 border-t border-[#F0EAE1] dark:border-[#261D2A] flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 shrink-0 rounded-full bg-[#6D1830] dark:bg-[#2A1D30] text-[#E5C583] font-serif font-bold text-xs flex items-center justify-center border border-[#D4B483]/40">
                    {review.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <p className="text-xs font-semibold text-[#2B2B2B] dark:text-[#FAF5EF] truncate">
                        {review.name}
                      </p>
                      <CheckCircle2 size={11} className="text-emerald-500 fill-emerald-500/20 shrink-0" />
                    </div>
                    <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                      {review.location} &bull; <span className="text-[#8C2F4D] dark:text-[#E5C583]">{review.occasion}</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ReviewsSlider;
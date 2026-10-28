import React, { useState, useEffect } from "react";
import {
  FaInstagram,
  FaFacebookF,
  FaPinterestP,
  FaYoutube,
} from "react-icons/fa";
import {
  Truck,
  ShieldCheck,
  RotateCcw,
  Award,
  Sparkles,
  ArrowRight,
  Mail,
  Heart,
} from "lucide-react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { SITE_CONFIG } from "../services/siteConfig";
import { API_BASE } from "../services/apiConfig";

const defaultTimeline = [
  { year: "1964", title: "The Cycle Journey", description: "It started on cycle selling bedsheets and sarees from village to village." },
  { year: "1974", title: "300 Sq. Ft. Shop", description: "Commenced its journey in a modest 300 square feet shop 1974." },
  { year: "2000", title: "4,000 Sq. Ft. Growth", description: "Saw growth, extending its space to encompass 4000 square feet." },
  { year: "2004", title: "Clothing Departments", description: "We ventured into multiple clothing departments. 2004." },
  { year: "2014", title: "Retail Expansion", description: "Expanding modern multistory flagship retail presence." },
  { year: "2023", title: "Grand Showroom", description: "Architectural grandeur & modern bridal destination showroom." },
  { year: "2024", title: "50 Golden Years", description: "Celebrating its 50th year with a legacy of goodwill and satisfied customers." },
  { year: "2026", title: "Ethnique Online", description: "Taking Jayant Saree Center's treasured collections digital across India." },
];

const Footer = () => {
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [timeline, setTimeline] = useState(defaultTimeline);

  useEffect(() => {
    const fetchTimeline = async () => {
      try {
        const res = await fetch(`${API_BASE}/homepage`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.journeyTimeline) && data.journeyTimeline.length > 0) {
            setTimeline(data.journeyTimeline);
          }
        }
      } catch (err) {
        // Fallback to default timeline
      }
    };
    fetchTimeline();
  }, []);

  const handleFooterNav = () => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  };

  const handleNewsletterSubmit = (e) => {
    e.preventDefault();
    if (!newsletterEmail || !newsletterEmail.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }
    toast.success("Welcome to the Ethnique Connoisseur Circle!");
    setNewsletterEmail("");
  };

  return (
    <footer className="mt-16 bg-[#FAF7F2] dark:bg-[#0E0B0F] border-t border-[#E8E2DC] dark:border-[#261D2B] transition-colors duration-400">
      {/* --- Section 1: Our Journey Timeline (Dynamic & Editable in Admin) --- */}
      <section className="py-20 bg-[#F4EFEA]/70 dark:bg-[#130E17]/80 border-b border-[#E8E2DC] dark:border-[#261D2B]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 text-[#8C2F4D] dark:text-[#E5C583] text-xs font-semibold tracking-[3px] uppercase mb-3">
              <Sparkles size={14} className="text-[#C8A261]" />
              <span>Living Heritage</span>
              <Sparkles size={14} className="text-[#C8A261]" />
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif text-[#2B2B2B] dark:text-[#FAF5EF]">
              Our Journey
            </h2>

            <p className="mt-3 text-sm sm:text-base text-gray-600 dark:text-gray-400 font-light max-w-lg mx-auto">
              The journey of Jayant Saree Center bringing curated ethnic wear & designer sarees to your wardrobe.
            </p>
          </div>

          {/* Dynamic Timeline Grid */}
          <div className="relative">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10 relative">
              {timeline.map((step, idx) => (
                <div key={idx} className="text-center group transition-all duration-400">
                  <div className="relative w-14 h-14 mx-auto rounded-full bg-gradient-to-tr from-[#6D1830] to-[#8C2F4D] dark:from-[#2A1C2E] dark:to-[#45274A] border-4 border-white dark:border-[#130E17] shadow-lg flex items-center justify-center text-[#E5C583] font-serif font-bold text-base mb-5 group-hover:scale-110 transition-transform duration-300">
                    <span className="relative z-10">{step.year}</span>
                  </div>
                  <div className="p-5 rounded-2xl bg-white/70 dark:bg-[#1A141F]/70 border border-[#E8E2DC]/80 dark:border-[#2C2030] shadow-sm group-hover:shadow-md group-hover:border-[#D4B483] transition-all min-h-[140px] flex flex-col justify-center">
                    <h3 className="font-serif text-lg font-bold text-[#2B2B2B] dark:text-[#FAF5EF]">
                      {step.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-2 font-light leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* --- Section 2: Trust & Heritage Pillars --- */}
      <section className="py-12 border-b border-[#E8E2DC] dark:border-[#261D2B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/60 dark:bg-[#18121D]/60 border border-[#E8E2DC]/70 dark:border-[#281D2D]">
              <div className="p-3 rounded-full bg-[#6D1830]/10 dark:bg-[#E5C583]/15 text-[#6D1830] dark:text-[#E5C583]">
                <Truck size={22} />
              </div>
              <div>
                <h4 className="font-serif font-bold text-sm text-[#2B2B2B] dark:text-[#FAF5EF]">
                  Standard Delivery
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 font-light">
                  Insured Pan-India Dispatch
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/60 dark:bg-[#18121D]/60 border border-[#E8E2DC]/70 dark:border-[#281D2D]">
              <div className="p-3 rounded-full bg-[#6D1830]/10 dark:bg-[#E5C583]/15 text-[#6D1830] dark:text-[#E5C583]">
                <Award size={22} />
              </div>
              <div>
                <h4 className="font-serif font-bold text-sm text-[#2B2B2B] dark:text-[#FAF5EF]">
                  Curated Ethnic Wear
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 font-light">
                  Jayant Saree Center Legacy
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/60 dark:bg-[#18121D]/60 border border-[#E8E2DC]/70 dark:border-[#281D2D]">
              <div className="p-3 rounded-full bg-[#6D1830]/10 dark:bg-[#E5C583]/15 text-[#6D1830] dark:text-[#E5C583]">
                <Sparkles size={22} />
              </div>
              <div>
                <h4 className="font-serif font-bold text-sm text-[#2B2B2B] dark:text-[#FAF5EF]">
                  Authentic Handloom
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 font-light">
                  100% Genuine Quality Fabrics
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/60 dark:bg-[#18121D]/60 border border-[#E8E2DC]/70 dark:border-[#281D2D]">
              <div className="p-3 rounded-full bg-[#6D1830]/10 dark:bg-[#E5C583]/15 text-[#6D1830] dark:text-[#E5C583]">
                <ShieldCheck size={22} />
              </div>
              <div>
                <h4 className="font-serif font-bold text-sm text-[#2B2B2B] dark:text-[#FAF5EF]">
                  Secure Checkout
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 font-light">
                  Razorpay & COD Protected
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --- Section 3: Main Navigation & Atelier Links --- */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-4">
            <div className="inline-block">
              <span className="font-serif text-2xl font-bold tracking-[3px] text-[#6D1830] dark:text-[#E5C583] uppercase block">
                The Ethnique
              </span>
              <span className="text-[10px] tracking-[4px] text-gray-500 dark:text-gray-400 uppercase block font-medium">
                By Jayant Saree Center
              </span>
            </div>

            <p className="text-xs text-gray-600 dark:text-gray-400 max-w-sm leading-relaxed font-light">
              Crafting sacred bridal heirlooms, traditional Banarasi treasures, and breathable everyday handlooms since 1964.
            </p>

            <div className="flex gap-4 mt-6 text-gray-600 dark:text-gray-400">
              <a
                href="https://www.facebook.com/ethniquebyjayant"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow Ethnique on Facebook"
                title="Facebook"
                className="p-2.5 rounded-full bg-white dark:bg-[#1A141F] border border-[#E8E2DC] dark:border-[#2C2132] hover:text-[#1877F2] dark:hover:text-[#1877F2] hover:scale-110 transition shadow-xs"
              >
                <FaFacebookF size={16} />
              </a>
              <a
                href="https://www.pinterest.com/ethniquebyjayant"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Discover Ethnique Sarees on Pinterest"
                title="Pinterest"
                className="p-2.5 rounded-full bg-white dark:bg-[#1A141F] border border-[#E8E2DC] dark:border-[#2C2132] hover:text-[#BD081C] dark:hover:text-[#BD081C] hover:scale-110 transition shadow-xs"
              >
                <FaPinterestP size={16} />
              </a>
              <a
                href="https://www.instagram.com/ethniquebyjayant"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Follow Ethnique on Instagram"
                title="Instagram"
                className="p-2.5 rounded-full bg-white dark:bg-[#1A141F] border border-[#E8E2DC] dark:border-[#2C2132] hover:text-[#E4405F] dark:hover:text-[#E4405F] hover:scale-110 transition shadow-xs"
              >
                <FaInstagram size={16} />
              </a>
              <a
                href="https://www.youtube.com/@ethniquebyjayant"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Watch Ethnique Sarees on YouTube"
                title="YouTube"
                className="p-2.5 rounded-full bg-white dark:bg-[#1A141F] border border-[#E8E2DC] dark:border-[#2C2132] hover:text-[#CD201F] dark:hover:text-[#CD201F] hover:scale-110 transition shadow-xs"
              >
                <FaYoutube size={16} />
              </a>
            </div>
          </div>

          {/* Shop Links */}
          <div>
            <h3 className="uppercase tracking-[2.5px] text-xs font-bold mb-4 text-[#2B2B2B] dark:text-[#FAF5EF]">
              Shop Collections
            </h3>
            <ul className="space-y-2.5 text-xs text-gray-600 dark:text-gray-400">
              <li><Link to="/products" onClick={handleFooterNav} className="hover:text-[#6D1830] dark:hover:text-[#E5C583] transition">All Collections</Link></li>
              <li><Link to="/products?cat=cotton" onClick={handleFooterNav} className="hover:text-[#6D1830] dark:hover:text-[#E5C583] transition">Pure Cotton Sarees</Link></li>
              <li><Link to="/products?cat=art" onClick={handleFooterNav} className="hover:text-[#6D1830] dark:hover:text-[#E5C583] transition">Art Sarees</Link></li>
              <li><Link to="/products?cat=silk" onClick={handleFooterNav} className="hover:text-[#6D1830] dark:hover:text-[#E5C583] transition">Designer Silk Edit</Link></li>
              <li><Link to="/products?cat=maheshwari" onClick={handleFooterNav} className="hover:text-[#6D1830] dark:hover:text-[#E5C583] transition">Maheshwari Drapes</Link></li>
              <li><Link to="/reels" onClick={handleFooterNav} className="hover:text-[#6D1830] dark:hover:text-[#E5C583] transition">Video Lookbook</Link></li>
            </ul>
          </div>

          {/* Customer Care */}
          <div>
            <h3 className="uppercase tracking-[2.5px] text-xs font-bold mb-4 text-[#2B2B2B] dark:text-[#FAF5EF]">
              Customer Care
            </h3>
            <ul className="space-y-2.5 text-xs text-gray-600 dark:text-gray-400">
              <li><Link to="/about" onClick={handleFooterNav} className="hover:text-[#6D1830] dark:hover:text-[#E5C583] transition">Heritage Story</Link></li>
              <li><Link to="/contact" onClick={handleFooterNav} className="hover:text-[#6D1830] dark:hover:text-[#E5C583] transition">Contact & Concierge</Link></li>
              <li><Link to="/shipping" onClick={handleFooterNav} className="hover:text-[#6D1830] dark:hover:text-[#E5C583] transition">Insured Shipping & Store Policy</Link></li>
              <li><Link to="/loyalty" onClick={handleFooterNav} className="hover:text-[#6D1830] dark:hover:text-[#E5C583] transition">Privilege Rewards Club</Link></li>
            </ul>
          </div>

          {/* Atelier Contact Info */}
          <div>
            <h3 className="uppercase tracking-[2.5px] text-xs font-bold mb-4 text-[#2B2B2B] dark:text-[#FAF5EF]">
              Atelier
            </h3>
            <div className="space-y-2 text-xs text-gray-600 dark:text-gray-400 leading-relaxed font-light">
              <p className="font-semibold text-gray-800 dark:text-gray-200">Boutique Inquiries</p>
              <a href={`mailto:${SITE_CONFIG.supportEmail}`} className="hover:underline block text-[#6D1830] dark:text-[#E5C583]">
                {SITE_CONFIG.supportEmail}
              </a>
              <a href={SITE_CONFIG.whatsappUrl} target="_blank" rel="noreferrer" className="hover:underline block text-[#6D1830] dark:text-[#E5C583] font-medium">
                {SITE_CONFIG.phone} (WhatsApp Concierge)
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* --- Section 4: Bottom Copyright Bar --- */}
      <div className="border-t border-[#E8E2DC] dark:border-[#261D2B] py-6 px-4 text-center text-xs text-gray-500 dark:text-gray-400 font-light">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© {new Date().getFullYear()} Ethnique By Jayant. All Rights Reserved.</p>
          <div className="flex items-center gap-4 text-xs">
            <Link to="/shipping" onClick={handleFooterNav} className="hover:underline">Shipping</Link>
            <span>&bull;</span>
            <Link to="/returns" onClick={handleFooterNav} className="hover:underline">Returns</Link>
            <span>&bull;</span>
            <Link to="/contact" onClick={handleFooterNav} className="hover:underline">Privacy & Terms</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
const resolveApiBase = () => {
  let envBase = import.meta.env.VITE_API_BASE;
  if (envBase && typeof envBase === "string") {
    envBase = envBase.trim().replace(/\/+$/, "");
    return envBase.endsWith("/api") ? envBase : `${envBase}/api`;
  }
  if (
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
  ) {
    return "http://localhost:5000/api";
  }
  return "https://ethnique-api.onrender.com/api";
};

export const API_BASE = resolveApiBase();

export const PRODUCTION_SITE_URL = "https://www.theethnique.com";

export const resolveSiteUrl = () => {
  let envSite = import.meta.env.VITE_SITE_URL;
  if (envSite && typeof envSite === "string") {
    return envSite.trim().replace(/\/+$/, "");
  }
  if (typeof window !== "undefined" && window.location.origin) {
    return window.location.origin;
  }
  return PRODUCTION_SITE_URL;
};

export const SITE_URL = resolveSiteUrl();

export const getShareableUrl = (path = "") => {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  // If in browser, use current origin so local testing works on localhost,
  // and production works on https://www.theethnique.com
  const base = typeof window !== "undefined" && window.location.origin
    ? window.location.origin
    : PRODUCTION_SITE_URL;
  return `${base}${cleanPath}`;
};

export const getProductionShareableUrl = (path = "") => {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  let envSite = import.meta.env.VITE_SITE_URL;
  if (
    envSite &&
    typeof envSite === "string" &&
    !/localhost|127\.0\.0\.1/i.test(envSite)
  ) {
    return `${envSite.trim().replace(/\/+$/, "")}${cleanPath}`;
  }
  return `${PRODUCTION_SITE_URL}${cleanPath}`;
};
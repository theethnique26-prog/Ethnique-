import adminApi from "./adminApi";
import { API_BASE } from "./apiConfig";

const bannerApi = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return adminApi.get(`/banners${query ? `?${query}` : ""}`);
  },

  getActive: async (page = "") => {
    try {
      const url = `${API_BASE}/banners?active=true${page ? `&page=${page}` : ""}`;
      const res = await fetch(url);
      if (res.ok) {
        return await res.json();
      }
      return [];
    } catch (err) {
      console.warn("Fetch active banners error:", err);
      return [];
    }
  },

  getById: (id) => adminApi.get(`/banners/${id}`),

  create: (data) => adminApi.post("/banners", data),

  update: (id, data) => adminApi.put(`/banners/${id}`, data),

  toggle: (id) => adminApi.patch(`/banners/${id}/toggle`),

  toggleHomepage: (id) => adminApi.patch(`/banners/${id}/toggle-homepage`),

  toggleProducts: (id) => adminApi.patch(`/banners/${id}/toggle-products`),

  remove: (id) => adminApi.delete(`/banners/${id}`),
};

export default bannerApi;
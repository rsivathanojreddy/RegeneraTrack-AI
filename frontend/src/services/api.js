import axios from "axios";

export const getBaseUrl = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL;
  }
  const customUrl = typeof window !== "undefined" ? localStorage.getItem("regenera_custom_api_url") : null;
  if (customUrl) {
    return customUrl.endsWith("/api") ? customUrl : `${customUrl.replace(/\/$/, "")}/api`;
  }

  if (typeof window !== "undefined") {
    if (window.location.port === "8000") {
      return "/api";
    }
    const host = window.location.hostname;
    if (host && host !== "localhost" && host !== "127.0.0.1" && host !== "10.0.2.2") {
      return `http://${host}:8000/api`;
    }
    // Capacitor / Android APK native app check
    if (
      window.Capacitor ||
      window.location.protocol === "capacitor:" ||
      (window.location.hostname === "localhost" && window.location.port !== "5173" && window.location.port !== "8000")
    ) {
      return "http://10.0.2.2:8000/api";
    }
  }
  return "http://localhost:8000/api";
};

const api = axios.create({
  baseURL: getBaseUrl(),
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    config.baseURL = getBaseUrl();
    const token = localStorage.getItem("regenera_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem("regenera_token");
      localStorage.removeItem("regenera_user");
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;

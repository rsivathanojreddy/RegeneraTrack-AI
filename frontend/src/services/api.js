import axios from "axios";
import { Capacitor } from "@capacitor/core";

const BACKEND_URL_STORAGE_KEY = "regeneratrack_backend_url";
const BACKEND_TOKEN_STORAGE_KEY = "regeneratrack_api_token";

function sanitizeUrl(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

/**
 * Resolve runtime FastAPI backend URL across Desktop Web, GitHub Pages,
 * Android Emulator (10.0.2.2), and physical Android devices (custom LAN/HTTPS URL).
 */
export function getBackendBaseUrl() {
  try {
    const saved = sanitizeUrl(localStorage.getItem(BACKEND_URL_STORAGE_KEY));
    if (saved) return saved;
  } catch {
    // Ignore storage read errors
  }

  const envUrl = sanitizeUrl(import.meta.env.VITE_API_URL);
  if (envUrl) return envUrl;

  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
    return "http://10.0.2.2:8000";
  }

  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return `http://${host}:8000`;
    }
    if (window.location.origin && !window.location.origin.startsWith("capacitor://")) {
      return window.location.origin;
    }
  }

  return "http://127.0.0.1:8000";
}

export function setBackendBaseUrl(url) {
  const cleaned = sanitizeUrl(url);
  try {
    if (!cleaned) {
      localStorage.removeItem(BACKEND_URL_STORAGE_KEY);
    } else {
      localStorage.setItem(BACKEND_URL_STORAGE_KEY, cleaned);
    }
  } catch {
    // Ignore storage write errors
  }
  return getBackendBaseUrl();
}

export function resetBackendBaseUrl() {
  return setBackendBaseUrl("");
}

export function getApiAuthToken() {
  try {
    return localStorage.getItem(BACKEND_TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export const apiClient = axios.create({
  timeout: 12000,
});

apiClient.interceptors.request.use((config) => {
  config.baseURL = getBackendBaseUrl();
  const token = getApiAuthToken();
  if (token && !config.headers?.Authorization) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Probe FastAPI /api/health endpoint to verify Android/Web connectivity and DB readiness.
 */
export async function checkBackendHealth(customUrl = "") {
  const target = sanitizeUrl(customUrl) || getBackendBaseUrl();
  const startedAt = performance.now();
  try {
    const res = await axios.get(`${target}/api/health`, { timeout: 5000 });
    return {
      ok: res.status >= 200 && res.status < 300,
      latencyMs: Math.round(performance.now() - startedAt),
      url: target,
      payload: res.data,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - startedAt),
      url: target,
      payload: null,
      error: err?.message || "Connection unreachable",
    };
  }
}

/**
 * Fetch protected Excel export binary from FastAPI backend when authenticated.
 */
export async function fetchAnalyticsExcelBlob() {
  const res = await apiClient.get("/api/analytics/export/excel", {
    responseType: "blob",
    timeout: 15000,
  });
  return res.data;
}

export { BACKEND_URL_STORAGE_KEY, BACKEND_TOKEN_STORAGE_KEY };

import axios from "axios";

// ==========================================
// AXIOS CONFIGURATION
// ==========================================

const axiosConfig = {
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
};

// Main Axios instance
const api = axios.create(axiosConfig);

// Separate instance for token renewal
const refreshApi = axios.create(axiosConfig);

// Shared refresh request
let refreshPromise = null;

// ==========================================
// SESSION EXPIRATION EVENT
// ==========================================

const notifySessionExpired = () => {
  window.dispatchEvent(new Event("session-expired"));
};

// ==========================================
// REFRESH SESSION
// ==========================================

export const refreshSession = () => {
  // Reuse an ongoing refresh request
  if (!refreshPromise) {
    refreshPromise = refreshApi.post("/auth/refresh").finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
};

// ==========================================
// RESPONSE INTERCEPTOR
// ==========================================

api.interceptors.response.use(
  // Successful response
  (response) => response,

  // Failed response
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const code = error.response?.data?.code;

    if (!originalRequest || status !== 401) {
      return Promise.reject(error);
    }

    // Do not refresh authentication endpoints
    const excludedRoutes = [
      "/auth/login",
      "/auth/register",
      "/auth/refresh",
      "/auth/logout",
    ];

    const requestPath = (originalRequest.url || "")
      .split("?")[0]
      .replace(/\/$/, "");

    const isExcludedRoute = excludedRoutes.some((route) =>
      requestPath.endsWith(route),
    );

    if (isExcludedRoute) {
      return Promise.reject(error);
    }

    // Invalid token or deleted user
    if (code === "INVALID_TOKEN" || code === "SESSION_EXPIRED") {
      notifySessionExpired();

      return Promise.reject(error);
    }

    // Only refresh expired or missing access tokens
    if (code !== "ACCESS_TOKEN_EXPIRED") {
      return Promise.reject(error);
    }

    // Prevent infinite retry loops
    if (originalRequest._retry) {
      notifySessionExpired();

      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      // Renew access and refresh tokens
      await refreshSession();
    } catch (refreshError) {
      // Only clear authentication for genuine session expiry
      if (refreshError.response?.status === 401) {
        notifySessionExpired();
      }

      return Promise.reject(refreshError);
    }

    // Retry the original failed request
    return api(originalRequest);
  },
);

export default api;

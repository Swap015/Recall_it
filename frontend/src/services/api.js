import axios from "axios";

const options = {
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
};

const api = axios.create(options);
const refreshApi = axios.create(options);

const excluded = [
  "/auth/login",
  "/auth/register",
  "/auth/logout",
  "/auth/refresh",
];

let refreshPromise = null;
let generation = 0;
let renewal = 0;

// Ignore late failures from an earlier login or logout.
export function sessionChanged() {
  generation += 1;
}

function expireSession() {
  sessionChanged();

  window.dispatchEvent(new Event("session-expired"));
}

api.interceptors.request.use(
  (config) => {
    config._session = generation;
    config._renewal = renewal;

    return config;
  },
  undefined,
  { synchronous: true },
);

// Finish any cookie rotation already in flight before signing in.
export async function waitForPendingRefresh() {
  if (refreshPromise) {
    await refreshPromise.catch(() => {});
  }
}

export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = refreshApi
      .post(
        "/auth/refresh",
        {},
        {
          timeout: 15000,
        },
      )
      .then((response) => {
        renewal += 1;
        return response;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const request = error.config;

    if (!request || error.response?.status !== 401) {
      throw error;
    }

    const stale = () =>
      request.signal?.aborted || request._session !== generation;

    const path = (request.url || "").split("?")[0].replace(/\/$/, "");

    if (stale() || excluded.some((route) => path.endsWith(route))) {
      throw error;
    }

    const code = error.response.data?.code;

    if (code === "INVALID_TOKEN" || code === "SESSION_EXPIRED") {
      expireSession();
      throw error;
    }

    if (code !== "ACCESS_TOKEN_EXPIRED") {
      throw error;
    }

    if (request._retry) {
      expireSession();
      throw error;
    }

    request._retry = true;

    // Another request may have renewed the cookies
    // before this 401 arrived.
    if (request._renewal === renewal) {
      try {
        await refreshSession();
      } catch (failure) {
        if (!stale() && failure.response?.status === 401) {
          expireSession();
        }

        throw failure;
      }
    }

    if (stale()) {
      throw new axios.CanceledError("Session changed or request canceled");
    }

    return api(request);
  },
);

export default api;

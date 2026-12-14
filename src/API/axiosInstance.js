import axios from "axios";

const api = axios.create({
  baseURL: "https://tongaatbackend-mybackend.up.railway.app/api",
  withCredentials: true,
});

let accessToken = null;
let refreshPromise = null;

export const setAccessToken = (token) => {
  accessToken = token;
};

export const getAccessToken = () => accessToken;

// Only these answers mean the session is really over.
// Network errors and 500s are temporary and must not log the user out.
export const isSessionOver = (error) =>
  [401, 403].includes(error.response?.status);

const requestRefresh = async () => {
  const { data } = await api.post("/auth/refresh", null, { timeout: 15000 });

  if (!data.token) throw new Error("Invalid refresh response");

  setAccessToken(data.token);
  window.dispatchEvent(
    new CustomEvent("auth:refreshed", {
      detail: { token: data.token, user: data.user },
    })
  );

  return data;
};

// The one place that refreshes. Calls in this tab share a promise,
// and the browser lock makes other tabs wait their turn.
export const refreshSession = () => {
  if (!refreshPromise) {
    const run = navigator.locks
      ? navigator.locks.request("auth-refresh", requestRefresh)
      : requestRefresh();

    refreshPromise = run.finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
};

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      originalRequest.url?.includes("/auth/")
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const { token } = await refreshSession();
      originalRequest.headers.Authorization = `Bearer ${token}`;
      return api(originalRequest);
    } catch (refreshError) {
      if (isSessionOver(refreshError)) {
        setAccessToken(null);
        window.dispatchEvent(new Event("auth:expired"));
      }
      return Promise.reject(refreshError);
    }
  }
);

export default api;
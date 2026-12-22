import axios, { type AxiosRequestConfig } from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export interface AdminApiError extends Error {
  status?: number;
  code?: string;
}

interface RefreshPayload<TUser = unknown> {
  accessToken: string | null;
  user: TUser | null;
}

let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<RefreshPayload> | null = null;

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function requestSessionRefresh<TUser = unknown>(): Promise<RefreshPayload<TUser>> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${baseURL}/auth/refresh`, {}, { withCredentials: true })
      .then((res) => {
        const accessToken = res.data?.data?.accessToken || null;
        const user = res.data?.data?.user || null;
        setAccessToken(accessToken);
        return { accessToken, user };
      })
      .catch(() => {
        setAccessToken(null);
        return { accessToken: null, user: null };
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise as Promise<RefreshPayload<TUser>>;
}

export const adminClient = axios.create({
  baseURL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

adminClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

adminClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };
    if (
      error?.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !String(originalRequest.url || '').includes('/auth/login') &&
      !String(originalRequest.url || '').includes('/auth/refresh')
    ) {
      originalRequest._retry = true;
      try {
        const refreshed = await requestSessionRefresh();
        if (refreshed.accessToken) {
          originalRequest.headers = {
            ...(originalRequest.headers || {}),
            Authorization: `Bearer ${refreshed.accessToken}`,
          };
          return adminClient(originalRequest);
        }
      } catch {
        setAccessToken(null);
      }
    }

    const message =
      error?.response?.data?.message ||
      error?.message ||
      'Request failed. Please try again.';
    const apiErr = new Error(message) as AdminApiError;
    apiErr.status = error?.response?.status;
    apiErr.code = error?.response?.data?.meta?.code;
    return Promise.reject(apiErr);
  }
);

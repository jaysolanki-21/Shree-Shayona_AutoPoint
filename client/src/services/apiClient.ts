import axios from 'axios';
import { getAccessToken } from './adminClient';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export interface PublicApiError extends Error {
  status?: number;
  code?: string;
}

export const apiClient = axios.create({
  baseURL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error?.response?.data?.message ||
      error?.message ||
      'Unable to reach server. Please try again.';
    const apiErr = new Error(message) as PublicApiError;
    apiErr.status = error?.response?.status;
    apiErr.code = error?.response?.data?.meta?.code;
    return Promise.reject(apiErr);
  }
);

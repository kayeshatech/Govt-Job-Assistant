import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

const normalizeApiBaseUrl = (rawUrl: string): string => {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return trimmed;
  if (trimmed.endsWith('/api/v1')) return trimmed;
  return `${trimmed}/api/v1`;
};

const getBaseUrl = (): string => {
  if (import.meta.env.VITE_API_BASE_URL) return normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
  if (import.meta.env.VITE_API_URL) return normalizeApiBaseUrl(import.meta.env.VITE_API_URL);
  if (import.meta.env.PROD || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1')) {
    return 'https://govt-job-assistant.onrender.com/api/v1';
  }
  return 'http://localhost:8000/api/v1';
};

let accessToken: string | undefined;

export function setAccessToken(token: string | undefined) {
  accessToken = token;
}

const BASE_URL = getBaseUrl();

export const apiClient = axios.create({
  baseURL: BASE_URL,
  // Allow enough time for Render free-tier cold starts (~25-45s)
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Request Interceptor: Attach Auth Token when available
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Normalized handling
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      // In production, dispatch auth logout or refresh token
      console.warn('[Govexa API] 401 Unauthorized encountered.');
    }
    return Promise.reject(error);
  }
);

export default apiClient;

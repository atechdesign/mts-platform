import axios, {
  AxiosResponse,
  AxiosError,
  InternalAxiosRequestConfig,
} from "axios";
import { ApiResponse, ApiError } from "@/shared/types";
import { store } from "@/shared/store/index";
import { setGlobalLoading } from "@/shared/store/slices/uiSlice";
import {
  refreshAccessToken,
  clearAuthAndRedirect,
  isAuthEndpoint,
} from "@/shared/services/tokenRefresh";

// Interface for retry configuration and metadata
interface RetryAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

interface AxiosRequestConfigWithMetadata extends InternalAxiosRequestConfig {
  metadata?: {
    startTime?: Date;
  };
}

interface ApiErrorResponse {
  message?: string;
  errors?: Record<string, string[]>;
}

// Track active requests for global loading state
let activeRequests = 0;

const handleApiError = (error: AxiosError): ApiError => {
  const status = error.response?.status || 500;
  const errorData = error.response?.data as ApiErrorResponse;
  const message =
    errorData?.message || error.message || "An unexpected error occurred";
  const errors = errorData?.errors || {};

  // Log error in development
  if (process.env.NEXT_PUBLIC_NODE_ENV === "development") {
    console.error(
      `❌ ${error.config?.method?.toUpperCase()} ${error.config?.url} - ${status}:`,
      message,
    );
  }

  return {
    status,
    data: {
      message,
      errors,
    },
  };
};

const apiInstance = axios.create({
  // Default to empty (same-origin) — callers prefix with /api/* themselves,
  // and the Next.js catch-all at src/app/api/[...path]/route.ts proxies
  // through to MTS_API_URL. The previous "/api" fallback caused
  // /api/api/v1/... double-prefix 404s.
  baseURL: process.env.NEXT_PUBLIC_API_URL || "",
  timeout: 300000, // 5 minutes
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

// Request interceptor - Add authentication token
apiInstance.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Increment active requests and show loading
    activeRequests++;
    if (activeRequests === 1) {
      store.dispatch(setGlobalLoading(true));
    }

    // Get token from localStorage (client-side only)
    let token = null;
    if (typeof globalThis !== "undefined") {
      token = localStorage.getItem("auth_token");
    }

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Add request timestamp for logging
    (config as AxiosRequestConfigWithMetadata).metadata = {
      startTime: new Date(),
    };

    return config;
  },
  (error: AxiosError) => {
    // Decrement active requests on error
    activeRequests--;
    if (activeRequests === 0) {
      store.dispatch(setGlobalLoading(false));
    }
    console.error("Request interceptor error:", error);
    throw new Error(handleApiError(error).data.message);
  },
);

// Response interceptor - Handle token refresh and errors
apiInstance.interceptors.response.use(
  (response: AxiosResponse) => {
    // Decrement active requests and hide loading if no more requests
    activeRequests--;
    if (activeRequests === 0) {
      store.dispatch(setGlobalLoading(false));
    }
    return response;
  },
  async (error: AxiosError) => {
    // Decrement active requests on error
    activeRequests--;
    if (activeRequests === 0) {
      store.dispatch(setGlobalLoading(false));
    }

    const originalRequest = error.config as RetryAxiosRequestConfig;

    // Handle 401 Unauthorized — single-flight token refresh + one retry.
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint(originalRequest.url)
    ) {
      originalRequest._retry = true;
      const newToken = await refreshAccessToken();
      if (newToken && originalRequest.headers) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiInstance(originalRequest);
      }
      // Refresh token is gone/expired/revoked — end the session cleanly
      // (clears only auth keys, never the whole localStorage).
      clearAuthAndRedirect();
    }

    // Handle other errors
    throw new Error(handleApiError(error).data.message);
  },
);

export const get = async <T>(
  url: string,
  params?: Record<string, any>,
): Promise<T> => {
  try {
    const response = await apiInstance.get<ApiResponse<T>>(url, { params });
    return response.data.data;
  } catch (error) {
    console.error(`GET ${url} failed:`, error);
    throw error;
  }
};

export const post = async <T>(url: string, data?: any): Promise<T> => {
  try {
    const response = await apiInstance.post<ApiResponse<T>>(url, data);
    return response.data.data;
  } catch (error) {
    console.error(`POST ${url} failed:`, error);
    throw error;
  }
};

export const patch = async <T>(url: string, data?: any): Promise<T> => {
  try {
    const response = await apiInstance.patch<ApiResponse<T>>(url, data);
    return response.data.data;
  } catch (error) {
    console.error(`PATCH ${url} failed:`, error);
    throw error;
  }
};

export const put = async <T>(url: string, data?: any): Promise<T> => {
  try {
    const response = await apiInstance.put<ApiResponse<T>>(url, data);
    return response.data.data;
  } catch (error) {
    console.error(`PUT ${url} failed:`, error);
    throw error;
  }
};

const _delete = async <T>(url: string): Promise<T> => {
  try {
    const response = await apiInstance.delete<ApiResponse<T>>(url);
    return response.data.data;
  } catch (error) {
    console.error(`DELETE ${url} failed:`, error);
    throw error;
  }
};

export const uploadFile = async <T>(
  url: string,
  file: File,
  onProgress?: (progress: number) => void,
): Promise<T> => {
  const formData = new FormData();
  formData.append("file", file);

  try {
    const response = await apiInstance.post<ApiResponse<T>>(url, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round(
            (progressEvent.loaded / progressEvent.total) * 100,
          );
          onProgress(progress);
        }
      },
    });
    return response.data.data;
  } catch (error) {
    console.error(`File upload to ${url} failed:`, error);
    throw error;
  }
};

export const downloadFile = async (
  url: string,
  filename?: string,
): Promise<void> => {
  try {
    const response = await apiInstance.get(url, {
      responseType: "blob",
    });

    const blob = new Blob([response.data]);
    const downloadUrl = globalThis.URL.createObjectURL(blob);
    const link = globalThis.document.createElement("a");
    link.href = downloadUrl;
    link.download = filename || `download_${Date.now()}`;
    globalThis.document.body.appendChild(link);
    link.click();
    link.remove();
    globalThis.URL.revokeObjectURL(downloadUrl);
  } catch (error) {
    console.error(`File download from ${url} failed:`, error);
    throw error;
  }
};

// Export delete as delete
export { _delete as delete };

const ApiClient = {
  get,
  post,
  patch,
  put,
  delete: _delete,
  uploadFile,
  downloadFile,
};

export default ApiClient;

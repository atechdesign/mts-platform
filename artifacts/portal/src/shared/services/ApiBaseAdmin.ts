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

const instance = axios.create({
  // Default to empty (same-origin) — callers prefix with /api/* themselves,
  // and the Next.js catch-all at src/app/api/[...path]/route.ts proxies
  // through to MTS_API_URL. The previous "/api" fallback caused
  // /api/api/v1/... double-prefix 404s for landing-page calls.
  baseURL: process.env.NEXT_PUBLIC_ADMIN_URL || "",
  timeout: 300000, // 5 minutes
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

const handleApiError = (error: AxiosError): ApiError => {
  const status = error.response?.status || 500;
  const errorData = error.response?.data as ApiErrorResponse;
  const message =
    errorData?.message || error.message || "An unexpected error occurred";
  const errors = errorData?.errors || {};

  // Log error in development
  if (process.env.NODE_ENV === "development") {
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

// Request interceptor - Add authentication token
instance.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Increment active requests and show loading
    activeRequests++;
    if (activeRequests === 1) {
      store.dispatch(setGlobalLoading(true));
    }

    // Get token from localStorage (client-side only)
    let token;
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
instance.interceptors.response.use(
  (response: AxiosResponse) => {
    // Decrement active requests and hide loading if no more requests
    activeRequests--;
    if (activeRequests === 0) {
      store.dispatch(setGlobalLoading(false));
    }

    // Log successful requests in development
    if (process.env.NODE_ENV === "development") {
      const metadata = (response.config as AxiosRequestConfigWithMetadata)
        .metadata;
      const duration = Date.now() - (metadata?.startTime?.getTime() || 0);
      console.log(
        `✅ ${response.config.method?.toUpperCase()} ${response.config.url} - ${response.status} (${duration}ms)`,
      );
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
        return instance(originalRequest);
      }
      // Refresh token is gone/expired/revoked — end the session cleanly.
      clearAuthAndRedirect();
    }

    // Handle other errors
    throw new Error(handleApiError(error).data.message);
  },
);

// Generic HTTP methods
export const get = async <T>(
  url: string,
  params?: Record<string, any>,
): Promise<T> => {
  try {
    const response = await instance.get<ApiResponse<T>>(url, { params });
    return response.data.data;
  } catch (error) {
    console.error(`GET ${url} failed:`, error);
    throw error;
  }
};

export const post = async <T>(url: string, data?: any): Promise<T> => {
  try {
    const response = await instance.post<ApiResponse<T>>(url, data);
    return response.data.data;
  } catch (error) {
    console.error(`POST ${url} failed:`, error);
    throw error;
  }
};

export const postFormData = async <T>(
  url: string,
  data: FormData,
): Promise<T> => {
  try {
    const response = await instance.post<ApiResponse<T>>(url, data, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data.data;
  } catch (error) {
    console.error(`POST FormData ${url} failed:`, error);
    throw error;
  }
};

export const patch = async <T>(url: string, data?: any): Promise<T> => {
  try {
    const response = await instance.patch<ApiResponse<T>>(url, data);
    return response.data.data;
  } catch (error) {
    console.error(`PATCH ${url} failed:`, error);
    throw error;
  }
};

export const put = async <T>(url: string, data?: any): Promise<T> => {
  try {
    const response = await instance.put<ApiResponse<T>>(url, data);
    return response.data.data;
  } catch (error) {
    console.error(`PUT ${url} failed:`, error);
    throw error;
  }
};

// Renamed to remove (delete is a reserved word) or keep as delete if it was static method
// Since it was ApiBaseAdmin.delete, and delete is an operator, we can export it as `del` or `remove` or just `delete` as an alias?
// Actually `export const delete` is invalid syntax.
// I should check how it was used. If it was `ApiBaseAdmin.delete`, I should probably name it `remove` or `del` and maybe alias it if possible, but `export const delete` is not possible.
// Let's name it `remove` and see if I can export it as `delete`? No.
// Let's name it `del`.
export const del = async <T>(url: string): Promise<T> => {
  try {
    const response = await instance.delete<ApiResponse<T>>(url);
    return response.data.data;
  } catch (error) {
    console.error(`DELETE ${url} failed:`, error);
    throw error;
  }
};

// File upload with progress
export const uploadFile = async <T>(
  url: string,
  file: File,
  onProgress?: (progress: number) => void,
): Promise<T> => {
  const formData = new FormData();
  formData.append("file", file);

  try {
    const response = await instance.post<ApiResponse<T>>(url, formData, {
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

// Download file
export const downloadFile = async (
  url: string,
  filename?: string,
): Promise<void> => {
  try {
    const response = await instance.get(url, {
      responseType: "blob",
    });

    const blob = new Blob([response.data]);
    const downloadUrl = globalThis.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = filename || `download_${Date.now()}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    globalThis.URL.revokeObjectURL(downloadUrl);
  } catch (error) {
    console.error(`File download from ${url} failed:`, error);
    throw error;
  }
};

const ApiBaseAdmin = {
  get,
  post,
  postFormData,
  patch,
  put,
  delete: del,
  uploadFile,
  downloadFile,
};

export default ApiBaseAdmin;

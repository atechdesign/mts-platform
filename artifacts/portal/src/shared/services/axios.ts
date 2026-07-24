import axios, {
  AxiosError,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";
import {
  refreshAccessToken,
  clearAuthAndRedirect,
  isAuthEndpoint,
} from "@/shared/services/tokenRefresh";

// สร้าง axios instance
// Default baseURL is empty so requests are same-origin (hits /api/* on the
// Next.js dev server, which routes to the mock handlers in src/app/api).
// Override via NEXT_PUBLIC_API_URL to hit a real backend.
const axiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "",
  timeout: 600000, //10 minutes
});

interface RetryAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

// Request interceptor - ใส่ token ใน header
axiosInstance.interceptors.request.use(
  (config) => {
    // ดึง access token ที่ login/refresh เขียนไว้ — key คือ "auth_token".
    // (เดิมอ่าน "token" ซึ่งไม่มีใครเขียน ทำให้ไม่เคยแนบ Bearer เลย — auth
    // อาศัย cookie อย่างเดียว แล้วพอ cookie หมดอายุก็ได้ data ว่าง)
    const token =
      typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Response interceptor - จัดการ 401 ด้วย single-flight refresh + retry หนึ่งครั้ง
// (refresh logic อยู่รวมที่ shared/services/tokenRefresh.ts เพื่อไม่ให้หลาย
// client ยิง /api/auth/refresh พร้อมกันแล้ว revoke token ของกันเอง)
axiosInstance.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryAxiosRequestConfig | undefined;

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
        return axiosInstance(originalRequest);
      }
      // Refresh token หมด/ถูก revoke → ออกจากระบบอย่างสะอาด (ล้างเฉพาะ auth keys)
      clearAuthAndRedirect();
    }

    return Promise.reject(error);
  },
);

export default axiosInstance;

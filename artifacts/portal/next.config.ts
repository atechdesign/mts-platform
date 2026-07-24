import path from "path";
import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const apiTarget = (process.env.MTS_API_URL || "http://localhost:5001").replace(
  /\/$/,
  "",
);

const nextConfig: NextConfig = {
  // ปิด SSR ทำให้เป็น SPA (Single Page Application)
  distDir: process.env.NEXT_DIST_DIR || (isDev ? ".next-dev" : ".next"),
  trailingSlash: true,
  // Keep trailingSlash link generation, but DON'T emit a 308 redirect for
  // URLs that arrive without the slash. Otherwise every API call through the
  // /api/[...path] proxy (e.g. /api/v1/admin/news?publish=true) costs an extra
  // 308 round-trip before hitting the backend. Both slash forms now serve 200.
  skipTrailingSlashRedirect: true,

  // ปิด Image Optimization สำหรับ static export
  images: {
    unoptimized: true,
  },

  experimental: {
    serverActions: {
      allowedOrigins: [],
    },
  },

  // /login was removed — signing in happens inline on the landing page.
  // Redirecting here (instead of a redirect() page stub) keeps old links
  // working without the NEXT_REDIRECT error the stub throws in dev.
  async redirects() {
    return [
      {
        source: "/login",
        destination: "/",
        permanent: false,
      },
    ];
  },

  async rewrites() {
    return [
      {
        source: "/uploads/:path*",
        destination: `${apiTarget}/uploads/:path*`,
      },
    ];
  },

  // Conservative, non-breaking security response headers applied to all routes.
  // Intentionally NO Content-Security-Policy here — a CSP would risk breaking
  // the MUI / Ant Design / inline-style heavy admin SPA. Add one only after a
  // dedicated report-only rollout.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          { key: "X-DNS-Prefetch-Control", value: "on" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
      },
    ];
  },

  reactStrictMode: false,
  typescript: { ignoreBuildErrors: true },
  eslint: {
    ignoreDuringBuilds: true,
  },

  // Allow loading large client-side admin bundle without bailing
  transpilePackages: ["wouter", "lucide-react"],

  webpack: (config) => {
    config.resolve = config.resolve || {};
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      "~": path.resolve(__dirname, "src"),
      "@": path.resolve(__dirname, "src"),
      "@admin": path.resolve(__dirname, "admin-app/src"),
    };
    // Some admin libs (leaflet, jspdf, tesseract.js) reference Node-only APIs.
    // Mark them as client-only so SSR doesn't try to evaluate them.
    config.resolve.fallback = {
      ...(config.resolve.fallback || {}),
      fs: false,
      path: false,
      crypto: false,
    };
    return config;
  },
};

export default nextConfig;

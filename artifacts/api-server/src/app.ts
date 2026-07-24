import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import compression from "compression";
import pinoHttp from "pino-http";
import path from "path";
import { logger } from "./lib/logger";
import router from "./routes";
import aiChatRouter, { publicAiChatRouter } from "./routes/ai-chat";
import aiKnowledgeRouter from "./routes/ai-knowledge";
import aiOcrExtractRouter from "./routes/ai-ocr-extract";
import ocrScreenshotRouter from "./routes/ocr-screenshot";
import { createSwaggerRouter } from "./lib/swagger";
import authRouter from "./routes/auth";
import walletRouter from "./routes/wallet";
import quickLoginRouter from "./routes/quick-login";
import publicVerifyRouter from "./routes/public-verify";
import publicTaxrisPaymentsRouter from "./routes/public-taxris-payments";
import portalRegisterRouter from "./routes/portal-register";
import publicConfigRouter from "./routes/public-config";
import publicLandingStatsRouter from "./routes/public-landing-stats";
import annualPlanPaymentCallbacksRouter from "./routes/annual-plan-payment-callbacks";

const app: Express = express();

// Behind a reverse proxy (nginx / load balancer) in production so req.ip and
// the rate limiters resolve the real client IP from X-Forwarded-For. Opt out
// with TRUST_PROXY=false if deployed without a fronting proxy.
if (process.env.TRUST_PROXY !== "false" && process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// Request logger: emits one line per request to console (pretty in dev, NDJSON
// in prod) and mirrors error-level events into logs/errors.YYYY-MM-DD.json.
// Mounted first so every downstream handler is captured. `customLogLevel` is
// required — pino-http v11 defaults every event to `info`, so without this
// the error-file transport (filtered at `error`) would never receive 5xx
// responses or thrown handler errors.
app.use(
  pinoHttp({
    logger,
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      if (res.statusCode >= 300) return "silent";
      return "info";
    },
    // Skip noisy health-check probes from LB / uptime monitors so the log
    // doesn't drown out real signal.
    autoLogging: {
      ignore: (req) =>
        req.url === "/api/healthz" || req.url?.startsWith("/api/health/") === true,
    },
  }),
);

// CORS: prefer an explicit allow-list in production (set CORS_ORIGINS in .env
// as comma-separated origins, e.g. "https://portal.mts.la,https://admin.mts.la").
// In development we fall back to `origin: true` (reflect request origin) so
// localhost ports and ngrok/preview URLs Just Work. The credentials flag must
// stay on because cookie auth (`mts_jwt`) depends on it.
const allowedOrigins = process.env.CORS_ORIGINS?.split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin:
      allowedOrigins?.length
        ? allowedOrigins
        : true,
    credentials: true,
  }),
);

// Baseline security headers (safe defaults; no CSP so Swagger UI and
// cross-origin asset loads keep working). Applied to every response.
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

app.use(compression({ threshold: 1024 }));
app.use(cookieParser());

// Legacy portal code calls /api/v1/<x>; rewrite to /api/<x> so every
// downstream router (auth, companies, etc.) keeps its canonical path.
// This must be BEFORE all routers so the rewrite takes effect for every handler.
app.use((req, _res, next) => {
  if (req.url.startsWith("/api/v1/")) {
    req.url = "/api/" + req.url.slice("/api/v1/".length);
  }
  next();
});
app.use(
  "/api/integrations/annual-plan/payment-callback",
  express.raw({ type: ["application/json", "application/*+json"], limit: "2mb" }),
  annualPlanPaymentCallbacksRouter,
);
app.use(express.json({ limit: "30mb" }));
app.use(express.urlencoded({ extended: true, limit: "30mb" }));
app.use(
  "/uploads",
  express.static(path.join(process.cwd(), "public", "uploads")),
);
// Also serve under /api/uploads so portal's getImage() helper works.
// getImage() builds /api/v1/uploads/<file> which the portal's Next.js proxy
// strips to /api/uploads/<file> before forwarding here.
app.use(
  "/api/uploads",
  express.static(path.join(process.cwd(), "public", "uploads")),
);

app.use(createSwaggerRouter());

app.use("/api/auth", authRouter);
app.use("/api/wallet", walletRouter);
// Quick Login: GET endpoints must be reachable from the unauthenticated
// /login page, so mount BEFORE the main router whose chain (via
// usersRouter at routes/index.ts) applies router-level requireAuth and
// would 401 anonymous callers. Per-route requireAuth in quick-login.ts
// still gates the mutation endpoints.
app.use("/api", quickLoginRouter);
// Public document verification — anonymous (QR scan / number lookup). Mounted
// before the auth-gated main router so it stays reachable without a token.
app.use("/api", publicVerifyRouter);
// Public TaxRIS QR payment confirmation — anonymous bearer token carried by QR.
// Mounted with public verify so phone-camera scans do not need an admin login.
app.use("/api", publicTaxrisPaymentsRouter);
// Public self-registration (portal onboarding §1) — OTP, business-detail and
// regis-request submit must be reachable by anonymous prospects who have no
// account yet. Mounted BEFORE the main router whose chain (quotasRouter /
// usersRouter) applies router-level requireAuth that would otherwise 401 these
// public calls. The one authenticated GET inside portal-register.ts keeps its
// own per-route requireAuth.
app.use("/api", portalRegisterRouter);
// Public, read-only system-config (allowlisted keys only — see public-config.ts).
// Mounted BEFORE the main router so the anonymous /login page can read branding
// (logo via useDynamicLogo). Non-allowlisted keys fall through to the auth-gated
// GET /system-config/:key in routes/config.ts.
app.use("/api", publicConfigRouter);
// Public landing stats — anonymous aggregate feed (state revenue total +
// active company count) for the unauthenticated MTS landing page's
// LandingStatsBar. Mounted BEFORE the auth-gated main router so it stays
// reachable without a token. Exposes only two scalar totals — no rows.
app.use("/api", publicLandingStatsRouter);
// Public AI assistant (landing-page floating widget) — anonymous, no tools,
// knowledge retrieval restricted to targetRole='all' entries. Mounted BEFORE
// the auth-gated main router for the same reason as the routers above.
app.use("/api", publicAiChatRouter);
app.use("/api", router);
app.use("/api", aiChatRouter);
app.use("/api", aiKnowledgeRouter);
app.use("/api", aiOcrExtractRouter);
app.use("/api", ocrScreenshotRouter);

export default app;

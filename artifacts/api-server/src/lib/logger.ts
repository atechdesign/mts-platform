import pino from "pino";
import path from "node:path";

const isProd = process.env.NODE_ENV === "production";

// Errors-only NDJSON file, rotated daily into mts-api-v3/logs/.
// Filename pattern: errors.YYYY-MM-DD.N.json (e.g. errors.2026-05-19.1.json).
// The .N counter increments on rotation within the same day (e.g. process
// restarts or size-based rolls).
//
// Note: pino-roll v4 ignores the standalone `extension` option (it passes
// `file` to sanitizeFile() without the extension arg), so we inline `.json`
// into the file path and let pino-roll strip it back off and use it as the
// extension itself.
const errorFileTarget = {
  target: "pino-roll",
  level: "error" as const,
  options: {
    file: path.join(process.cwd(), "logs", "errors.json"),
    frequency: "daily" as const,
    dateFormat: "yyyy-MM-dd",
    mkdir: true,
    // Keep last 30 rotated files (about a month at one-rotation-per-day).
    // Older files are removed automatically when a new rotation happens.
    limit: { count: 30 },
  },
};

// Console: pretty in dev, raw NDJSON in prod (so log aggregators can parse it).
const consoleTarget = isProd
  ? {
      target: "pino/file",
      level: "info" as const,
      options: { destination: 1 }, // stdout
    }
  : {
      target: "pino-pretty",
      level: "info" as const,
      options: {
        colorize: true,
        translateTime: "HH:MM:ss.l",
        ignore: "pid,hostname",
      },
    };

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  timestamp: pino.stdTimeFunctions.isoTime,
  // Mask token/credential-bearing fields before they hit any transport.
  // Without this, every request log would contain the full JWT (cookie +
  // Bearer header) so a leaked log file = leaked auth.
  redact: {
    paths: [
      'req.headers.cookie',
      'req.headers.authorization',
      'req.headers["x-api-key"]',
      'res.headers["set-cookie"]',
    ],
    censor: "[REDACTED]",
  },
  transport: {
    targets: [consoleTarget, errorFileTarget],
  },
});

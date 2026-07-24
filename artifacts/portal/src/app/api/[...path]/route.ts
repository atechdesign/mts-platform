import { NextRequest, NextResponse } from "next/server";

/**
 * Reverse proxy: portal /api/* → mts-api-v3 (backend).
 *
 * - Strips a leading "v1/" segment from the incoming path because legacy
 *   portal code calls /api/v1/<x>, while the real backend mounts everything
 *   under /api/<x>.
 * - Forwards method, body, headers (incl. cookies + Authorization).
 * - Streams the response straight back so multipart uploads and large
 *   payloads work without buffering.
 *
 * Configure target via MTS_API_URL (server-side env, no NEXT_PUBLIC_ prefix
 * so it never leaks to the browser bundle). Defaults to http://localhost:5001.
 */

const TARGET = (process.env.MTS_API_URL || "http://localhost:5001").replace(
  /\/$/,
  "",
);

const HOP_BY_HOP = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "content-length",
]);

// Response headers we must strip because we re-stream the upstream body —
// Next/undici may auto-decode (or not) and any encoding mismatch surfaces
// as ERR_CONTENT_DECODING_FAILED in the browser. Same for content-length
// since the body length can change.
const STRIP_RESPONSE_HEADERS = new Set([
  "content-encoding",
  "content-length",
  "transfer-encoding",
]);

async function proxy(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;

  const segments = Array.isArray(path) ? [...path] : [];
  if (segments[0] === "v1") segments.shift();

  const search = req.nextUrl.search || "";
  const url = `${TARGET}/api/${segments.join("/")}${search}`;

  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (!HOP_BY_HOP.has(key.toLowerCase())) headers.set(key, value);
  });
  // Disable upstream compression so we don't have to deal with re-encoding
  // when piping the body back. Costs a few KB on the wire to dev only.
  headers.set("accept-encoding", "identity");

  const hasBody = !["GET", "HEAD"].includes(req.method);

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: req.method,
      headers,
      body: hasBody ? req.body : undefined,
      // @ts-expect-error - duplex is a valid fetch init field for streamed bodies
      duplex: hasBody ? "half" : undefined,
      redirect: "manual",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Bad Gateway",
        detail: err instanceof Error ? err.message : "Upstream fetch failed",
        target: url,
      },
      { status: 502 },
    );
  }

  const respHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const k = key.toLowerCase();
    if (!HOP_BY_HOP.has(k) && !STRIP_RESPONSE_HEADERS.has(k)) {
      respHeaders.set(key, value);
    }
  });

  return new NextResponse(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: respHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const HEAD = proxy;
export const OPTIONS = proxy;

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

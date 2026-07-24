import { logTaxRisApi } from "./taxris-logging";

/**
 * Client for the REAL TaxRIS mediation gateway (HASH_KEY auth).
 *
 *   POST http://202.123.182.165:8080/mediate/TaxRIS/<endpoint>
 *
 * This is a separate system from:
 *   - taxris-demo.ts     (/api/taxris/*)         — pure local mock
 *   - taxris-sandbox.ts  (/api/taxris-sandbox/*) — Bearer-token sandbox
 *
 * ⚠️ Two known blockers (as of 2026-06): the per-payload `HASH_KEY` algorithm
 * has NOT been provided by TaxRIS, and the caller IP must be whitelisted
 * (error `904` = caller auth). Until the algorithm arrives, callers must pass a
 * known-good static HASH_KEY (see PING_FIXTURES) — dynamic generation is stubbed
 * in `resolveHashKey()`.
 */

export const TAXRIS_GATEWAY_BASE_URL =
  process.env["TAXRIS_GATEWAY_BASE_URL"]?.trim() ||
  "http://202.123.182.165:8080/mediate/TaxRIS";

export const TAXRIS_GATEWAY_ENV = "gateway";

/** Endpoint paths (relative to base URL). */
export const GATEWAY_PATHS = {
  inquireTin: "inquireTinTaxInfo2/ReqTinInfo",
  inquireBarcd: "inquireMiningBarcdInfo/ReqTaxBill",
  createBarcode: "createNaturalResourceBarCode/ReqTaxBill",
  createEInvoice: "createTaxEInvoiceDtl/SndCrs",
} as const;

export type GatewayPathKey = keyof typeof GATEWAY_PATHS;

/** Standard `Result` envelope returned by every gateway endpoint. */
export interface TaxRisResult {
  CD: string; // "000" = success; "904" = caller auth / IP whitelist
  MSG: string;
  CNT?: string;
}

export interface GatewayResponse {
  /** true only when HTTP is ok AND Result.CD === "000". */
  ok: boolean;
  httpStatus: number | null;
  result: TaxRisResult | null;
  /** Full parsed response body. */
  raw: unknown;
  errorMessage: string | null;
  durationMs: number;
}

function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

function maskBody(body: Record<string, unknown>): Record<string, unknown> {
  if (body && typeof body === "object" && "HASH_KEY" in body) {
    return { ...body, HASH_KEY: "***" };
  }
  return body;
}

function extractResult(raw: unknown): TaxRisResult | null {
  if (raw && typeof raw === "object" && "Result" in raw) {
    const r = (raw as Record<string, unknown>)["Result"];
    if (r && typeof r === "object") {
      const obj = r as Record<string, unknown>;
      const cd = obj["CD"];
      const msg = obj["MSG"];
      const cnt = obj["CNT"];
      return {
        CD: typeof cd === "string" ? cd : String(cd ?? ""),
        MSG: typeof msg === "string" ? msg : String(msg ?? ""),
        CNT: cnt == null ? undefined : String(cnt),
      };
    }
  }
  return null;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    // TaxRIS returns malformed JSON on some not-found responses
    // (e.g. `"TinInfo":[{,"TIN":null}]`). Repair the stray `{,` and retry so
    // callers still get a readable `Result.CD` (503 etc.) instead of an opaque blob.
    try {
      return JSON.parse(text.replace(/\{\s*,/g, "{")) as unknown;
    } catch {
      return { raw: text };
    }
  }
}

/** Per-endpoint credential env var names. */
export const ENDPOINT_HASH_ENV: Record<GatewayPathKey, string> = {
  inquireTin: "TAXRIS_GATEWAY_HASH_INQUIRE_TIN",
  inquireBarcd: "TAXRIS_GATEWAY_HASH_INQUIRE_BARCD",
  createBarcode: "TAXRIS_GATEWAY_HASH_CREATE_BARCODE",
  createEInvoice: "TAXRIS_GATEWAY_HASH_CREATE_EINVOICE",
};

/**
 * Resolve the HASH_KEY for an endpoint.
 *
 * Empirically (2026-06-15) `HASH_KEY` is a REUSABLE per-endpoint caller
 * credential — one hash authenticates many different request bodies on the same
 * endpoint; a wrong hash returns `CD 904`. It is NOT a per-payload signature, so
 * we just read the endpoint's credential from env (issued by TaxRIS). If TaxRIS
 * ever switches to per-payload signing, this is the single seam to change.
 */
export function resolveHashKey(endpoint: GatewayPathKey): string | null {
  const value = process.env[ENDPOINT_HASH_ENV[endpoint]]?.trim();
  return value || null;
}

function missingHashResponse(endpoint: GatewayPathKey): GatewayResponse {
  return {
    ok: false,
    httpStatus: null,
    result: null,
    raw: null,
    errorMessage: `No HASH_KEY configured for ${endpoint} (set ${ENDPOINT_HASH_ENV[endpoint]})`,
    durationMs: 0,
  };
}

/** Low-level POST to a gateway endpoint. Logs the call (HASH_KEY masked). */
export async function callGateway(
  path: string,
  body: Record<string, unknown>,
  correlationId?: string | null,
): Promise<GatewayResponse> {
  const url = joinUrl(TAXRIS_GATEWAY_BASE_URL, path);
  const startedAt = Date.now();
  let httpStatus: number | null = null;
  let raw: unknown = null;
  let result: TaxRisResult | null = null;
  let errorMessage: string | null = null;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    httpStatus = response.status;
    raw = await readJson(response);
    result = extractResult(raw);
    const ok = response.ok && result?.CD === "000";
    if (!ok) {
      errorMessage = result
        ? `TaxRIS ${result.CD}: ${result.MSG}`
        : `TaxRIS returned HTTP ${response.status}`;
    }

    await logTaxRisApi({
      environment: TAXRIS_GATEWAY_ENV,
      direction: "outbound",
      method: "POST",
      endpoint: path,
      requestHeaders: { "Content-Type": "application/json" },
      requestBody: maskBody(body),
      responseStatus: httpStatus,
      responseBody: raw,
      errorMessage,
      correlationId: correlationId ?? null,
    });

    return {
      ok,
      httpStatus,
      result,
      raw,
      errorMessage,
      durationMs: Date.now() - startedAt,
    };
  } catch (err: unknown) {
    errorMessage =
      err instanceof Error ? err.message : "Unknown TaxRIS gateway error";
    await logTaxRisApi({
      environment: TAXRIS_GATEWAY_ENV,
      direction: "outbound",
      method: "POST",
      endpoint: path,
      requestHeaders: { "Content-Type": "application/json" },
      requestBody: maskBody(body),
      responseStatus: httpStatus,
      responseBody: raw,
      errorMessage,
      correlationId: correlationId ?? null,
    });
    return {
      ok: false,
      httpStatus,
      result,
      raw,
      errorMessage,
      durationMs: Date.now() - startedAt,
    };
  }
}

// ── Typed endpoint wrappers ────────────────────────────────────────────────
// Each takes an explicit hashKey (caller supplies a known-good static hash
// until resolveHashKey() is implemented).

export function inquireTinTaxInfo(
  tin: string,
  hashKey?: string,
): Promise<GatewayResponse> {
  const hash = hashKey ?? resolveHashKey("inquireTin");
  if (!hash) return Promise.resolve(missingHashResponse("inquireTin"));
  return callGateway(GATEWAY_PATHS.inquireTin, { HASH_KEY: hash, TIN: tin }, tin);
}

export function inquireMiningBarcdInfo(
  barcd: string,
  hashKey?: string,
): Promise<GatewayResponse> {
  const hash = hashKey ?? resolveHashKey("inquireBarcd");
  if (!hash) return Promise.resolve(missingHashResponse("inquireBarcd"));
  return callGateway(
    GATEWAY_PATHS.inquireBarcd,
    { HASH_KEY: hash, BARCD: barcd },
    barcd,
  );
}

export function createNaturalResourceBarCode(
  payload: Record<string, unknown>,
  correlationId?: string | null,
): Promise<GatewayResponse> {
  const provided =
    typeof payload["HASH_KEY"] === "string" && payload["HASH_KEY"].trim()
      ? (payload["HASH_KEY"] as string)
      : null;
  const hash = provided ?? resolveHashKey("createBarcode");
  if (!hash) return Promise.resolve(missingHashResponse("createBarcode"));
  return callGateway(
    GATEWAY_PATHS.createBarcode,
    // HASH_KEY MUST lead the body. TaxRIS's create endpoint is order-sensitive:
    // the same hash+body returns 000 with HASH_KEY first but an opaque 999 with
    // it last (lookups above already put it first). BarcodePayload's field order
    // matches the partner's canonical order, so prepending reproduces it exactly.
    // Verified 2026-06-16 (barcode N261090000320 created once HASH_KEY led).
    { HASH_KEY: hash, ...payload },
    correlationId,
  );
}

export function createTaxEInvoiceDtl(
  payload: Record<string, unknown>,
  correlationId?: string | null,
): Promise<GatewayResponse> {
  const provided =
    typeof payload["HASH_KEY"] === "string" && payload["HASH_KEY"].trim()
      ? (payload["HASH_KEY"] as string)
      : null;
  const hash = provided ?? resolveHashKey("createEInvoice");
  if (!hash) return Promise.resolve(missingHashResponse("createEInvoice"));
  return callGateway(
    GATEWAY_PATHS.createEInvoice,
    // HASH_KEY first — order-sensitive, see createNaturalResourceBarCode note.
    { HASH_KEY: hash, ...payload },
    correlationId,
  );
}

// ── Connectivity fixtures ──────────────────────────────────────────────────
// Known-good (HASH_KEY, body) pairs lifted verbatim from the partner Postman
// collection. Each hash matches THIS exact body. Used to test connectivity +
// IP-whitelist status until dynamic hashing is available.
// `barcd` has a REAL captured Jetty 200/CD:000 response → best default ping.

export interface PingFixture {
  label: string;
  path: string;
  body: Record<string, unknown>;
}

export const PING_FIXTURES: Record<string, PingFixture> = {
  barcd: {
    label: "inquireMiningBarcdInfo — BARCD N261090000241 (real captured 000)",
    path: GATEWAY_PATHS.inquireBarcd,
    body: {
      HASH_KEY: "8bzSdRc24Pnd6cYABEJbU6khcVI2TctMKjTqZctYeDNgk2Dgh/i5mmO7OdEQGQ3/",
      BARCD: "N261090000241",
    },
  },
  tin: {
    label: "inquireTinTaxInfo2 — TIN 220375239000",
    path: GATEWAY_PATHS.inquireTin,
    body: {
      HASH_KEY: "CX6N1203xi/ZKcG1eORY9d1k9binXsqdgEnmRx/hjt5TfCSYexAmjBzd8Y/mfhZ/",
      TIN: "220375239000",
    },
  },
};

/** Fire a known static fixture against the live gateway (connectivity test). */
export function pingGateway(
  fixtureKey: keyof typeof PING_FIXTURES = "barcd",
): Promise<GatewayResponse> {
  const fixture = PING_FIXTURES[fixtureKey] ?? PING_FIXTURES["barcd"]!;
  return callGateway(fixture.path, fixture.body, `ping:${fixtureKey}`);
}

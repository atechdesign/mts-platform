import crypto from "node:crypto";
// NOTE: the `telbiz` SDK is loaded lazily inside getTelbiz() (dynamic import)
// so app boot never depends on it resolving — the default provider is "stub"
// and most environments never configure Telbiz. A static top-level import
// would crash the whole server at load time if the package is missing or
// fails to resolve, defeating the stub fallback below.

// Pluggable SMS sender — mirrors email.service.ts. Default in dev is "stub"
// (logs only). Switch via SMS_PROVIDER:
//   - stub   → log only (default) — no gateway needed
//   - telbiz → Telbiz (https://api.telbiz.la) — SMS for Lao mobile numbers via
//              TELBIZ_API_KEY (ClientID) + TELBIZ_API_SECRET (Secret). OTP
//              messages use the dedicated "OTP" sender header. Numbers are
//              normalized to Telbiz's required 20/30 prefix form.
//   - http   → POST to SMS_GATEWAY_URL { to, message, from } with optional
//              Bearer SMS_GATEWAY_TOKEN (generic HTTP APIs; swap body per provider)
// Failures must NOT throw — the caller is the post-commit registration approval
// / OTP request, so a delivery hiccup must not roll anything back. Returns a
// result the caller can record.

export type SmsKind = "otp" | "registration_credentials";

export interface SmsSendArgs {
  to: string; // destination phone (the number used at registration)
  kind: SmsKind;
  message: string; // pre-rendered plain text
}

export interface SmsSendResult {
  messageId: string;
  deliveredAt: string;
  provider: "stub" | "http" | "telbiz";
  to: string;
  kind: SmsKind;
  ok: boolean;
  error?: string;
}

const PROVIDER = (process.env.SMS_PROVIDER ?? "stub").toLowerCase() as
  | "stub"
  | "http"
  | "telbiz";

function syntheticId(): string {
  return `sms-${Date.now().toString(36)}-${crypto
    .randomBytes(4)
    .toString("hex")}`;
}

async function sendStub(args: SmsSendArgs): Promise<SmsSendResult> {
  const messageId = syntheticId();
  console.log(
    `[sms] STUB kind=${args.kind} to=${args.to} msg="${args.message}" id=${messageId}`,
  );
  return {
    messageId,
    deliveredAt: new Date().toISOString(),
    provider: "stub",
    to: args.to,
    kind: args.kind,
    ok: true,
  };
}

async function sendHttp(args: SmsSendArgs): Promise<SmsSendResult> {
  const url = process.env.SMS_GATEWAY_URL;
  if (!url) return sendStub(args); // not configured → fall back to stub
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (process.env.SMS_GATEWAY_TOKEN) {
      headers["Authorization"] = `Bearer ${process.env.SMS_GATEWAY_TOKEN}`;
    }
    const r = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        to: args.to,
        message: args.message,
        from: process.env.SMS_FROM ?? "MTS",
      }),
    });
    const ok = r.ok;
    return {
      messageId: syntheticId(),
      deliveredAt: new Date().toISOString(),
      provider: "http",
      to: args.to,
      kind: args.kind,
      ok,
      error: ok ? undefined : `HTTP ${r.status}`,
    };
  } catch (err: any) {
    console.warn(
      `[sms] HTTP send failed kind=${args.kind} to=${args.to}: ${err?.message ?? err}`,
    );
    return {
      messageId: syntheticId(),
      deliveredAt: new Date().toISOString(),
      provider: "http",
      to: args.to,
      kind: args.kind,
      ok: false,
      error: err?.message ?? String(err),
    };
  }
}

// ─── Telbiz (Lao SMS) ────────────────────────────────────────────────────────
// Lazy singleton so app boot never fails when creds are absent OR when the
// `telbiz` package itself can't be resolved — the SDK is dynamically imported
// only on first real use (SMS_PROVIDER=telbiz + creds present).
let telbizClient: any = null;
async function getTelbiz(): Promise<any | null> {
  if (telbizClient) return telbizClient;
  const id = process.env.TELBIZ_API_KEY;
  const secret = process.env.TELBIZ_API_SECRET;
  if (!id || !secret) return null;
  try {
    const mod: any = await import("telbiz");
    const TelbizCtor = mod?.default ?? mod;
    telbizClient = new TelbizCtor(id, secret);
    return telbizClient;
  } catch (err: any) {
    console.warn(
      `[sms] Telbiz SDK unavailable — falling back to stub: ${err?.message ?? err}`,
    );
    return null;
  }
}

// Normalize any Lao number to Telbiz's expected form: digits only, no country
// code, no leading zero — it must resolve to a 20/30-prefixed number (the SDK
// rejects anything else). e.g. "+856 20 5551234" / "020 5551234" → "205551234".
function toLaoMsisdn(raw: string): string {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.startsWith("856")) d = d.slice(3);
  d = d.replace(/^0+/, "");
  return d;
}

async function sendTelbiz(args: SmsSendArgs): Promise<SmsSendResult> {
  const client = await getTelbiz();
  if (!client) return sendStub(args); // creds missing → don't lose the message
  const phone = toLaoMsisdn(args.to);
  // OTP uses the dedicated OTP sender header; other kinds use the configured
  // header (falling back to "Default").
  const configured = process.env.TELBIZ_SMS_HEADER;
  const header =
    args.kind === "otp"
      ? client.SMSHeader.OTP
      : (configured &&
          client.SMSHeader[configured as keyof typeof client.SMSHeader]) ||
        client.SMSHeader.Default;
  try {
    const rs = (await client.SendSMSAsync(header, phone, args.message)) as any;
    return {
      messageId:
        rs?.transactionId || rs?.id || rs?.data?.transactionId || syntheticId(),
      deliveredAt: new Date().toISOString(),
      provider: "telbiz",
      to: args.to,
      kind: args.kind,
      ok: true,
    };
  } catch (err: any) {
    const detail =
      err?.message ||
      err?.statusText ||
      (typeof err === "string" ? err : JSON.stringify(err));
    console.warn(
      `[sms] Telbiz send failed kind=${args.kind} to=${phone}: ${detail}`,
    );
    return {
      messageId: syntheticId(),
      deliveredAt: new Date().toISOString(),
      provider: "telbiz",
      to: args.to,
      kind: args.kind,
      ok: false,
      error: detail,
    };
  }
}

export async function sendSms(args: SmsSendArgs): Promise<SmsSendResult> {
  if (PROVIDER === "telbiz") return sendTelbiz(args);
  if (PROVIDER === "http") return sendHttp(args);
  return sendStub(args);
}

export const smsService = { send: sendSms };

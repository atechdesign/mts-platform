// OneSignal push client (REST API).
//
// Best-effort by design: every function is a NO-OP when ONESIGNAL_APP_ID /
// ONESIGNAL_REST_API_KEY are unset, and nothing here throws into the caller —
// a failed push must never break an approval/transaction.
//
// Targeting model: the mobile app calls OneSignal.login(<mts user id>) so each
// device is bound to an external_user_id equal to the MTS user id. The backend
// therefore targets users by id via include_external_user_ids — no device/token
// table is needed.

const APP_ID = process.env.ONESIGNAL_APP_ID || "";
const REST_KEY = process.env.ONESIGNAL_REST_API_KEY || "";
const API_URL = "https://onesignal.com/api/v1/notifications";

export function isOneSignalConfigured(): boolean {
  return Boolean(APP_ID && REST_KEY);
}

export interface OneSignalPush {
  titleEn: string;
  titleLo?: string;
  messageEn: string;
  messageLo?: string;
  /** Arbitrary data delivered to the device (used by the app to deep-link / localize). */
  data?: Record<string, unknown>;
  /** Optional deep link / launch URL. */
  url?: string;
}

/**
 * Push to a set of users identified by their MTS user id (OneSignal
 * external_user_id). Deduped; empty list / unconfigured → no-op.
 */
export async function pushToExternalIds(
  externalIds: Array<string | number>,
  push: OneSignalPush,
): Promise<void> {
  if (!isOneSignalConfigured()) return;
  const ids = Array.from(
    new Set((externalIds || []).map((x) => String(x).trim()).filter(Boolean)),
  );
  if (ids.length === 0) return;

  // OneSignal requires an "en" entry; the Lao text travels in `data` so the
  // app can render its own localized copy.
  const body = {
    app_id: APP_ID,
    include_external_user_ids: ids,
    channel_for_external_user_ids: "push",
    headings: { en: push.titleEn || push.titleLo || "MTS" },
    contents: { en: push.messageEn || push.messageLo || "" },
    data: {
      ...(push.data ?? {}),
      titleLo: push.titleLo ?? null,
      titleEn: push.titleEn ?? null,
      messageLo: push.messageLo ?? null,
      messageEn: push.messageEn ?? null,
    },
    ...(push.url ? { url: push.url } : {}),
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${REST_KEY}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      console.warn("[onesignal] push failed", res.status, txt.slice(0, 300));
    }
  } catch (e) {
    console.warn("[onesignal] push error:", (e as Error).message);
  }
}

const API_BASE =
  process.env["LAOFIDA_API_BASE"] || "http://202.137.155.37:38182/aidc/laofida";

let cachedToken: string | null = null;
let tokenExpiry: number = 0;

export async function getToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry - 3_600_000) {
    return cachedToken;
  }

  const username = process.env["LAOFIDA_USERNAME"] || "";
  const password = process.env["LAOFIDA_PASSWORD"] || "";

  const res = await fetch(`${API_BASE}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) throw new Error(`LaoFida login failed: HTTP ${res.status}`);

  const json = (await res.json()) as {
    success: boolean;
    data?: { token: string };
    message?: string;
  };

  if (!json.success || !json.data?.token) {
    throw new Error(`LaoFida login failed: ${json.message ?? "Unknown error"}`);
  }

  cachedToken = json.data.token;
  tokenExpiry = Date.now() + 24 * 60 * 60 * 1_000;
  console.log("[TokenManager] Token refreshed");
  return cachedToken;
}

export function invalidateToken(): void {
  cachedToken = null;
  tokenExpiry = 0;
}

export async function apiCall(
  endpoint: string,
  body: object,
): Promise<unknown> {
  let token = await getToken();

  const doFetch = (tok: string) =>
    fetch(`${API_BASE}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tok}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });

  let response = await doFetch(token);

  if (response.status === 401) {
    invalidateToken();
    token = await getToken();
    response = await doFetch(token);
  }

  if (!response.ok) {
    throw new Error(
      `API ${endpoint} returned ${response.status}: ${response.statusText}`,
    );
  }

  return response.json();
}

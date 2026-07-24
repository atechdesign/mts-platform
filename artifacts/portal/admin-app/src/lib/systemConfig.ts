export async function fetchSystemConfig<T>(key: string): Promise<T | null> {
  try {
    const response = await fetch(`/api/system-config/${encodeURIComponent(key)}`, {
      credentials: "include",
    });
    if ([401, 403, 404].includes(response.status)) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`Failed to fetch system config: ${key}`);
    }
    return (await response.json()) as T;
  } catch (error) {
    console.warn(`[systemConfig] Failed to fetch ${key}`, error);
    return null;
  }
}

export async function saveSystemConfig<T>(
  key: string,
  data: T,
): Promise<void> {
  const response = await fetch(`/api/system-config/${encodeURIComponent(key)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    throw new Error(`Failed to save system config: ${key}`);
  }
}

const CONFIG_EVENT_PREFIX = "mts:system-config:";

export function emitSystemConfigChange(key: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(`${CONFIG_EVENT_PREFIX}${key}`));
}

export function subscribeSystemConfigChange(
  key: string,
  listener: () => void,
) {
  if (typeof window === "undefined") {
    return () => {};
  }
  const eventName = `${CONFIG_EVENT_PREFIX}${key}`;
  window.addEventListener(eventName, listener);
  return () => window.removeEventListener(eventName, listener);
}

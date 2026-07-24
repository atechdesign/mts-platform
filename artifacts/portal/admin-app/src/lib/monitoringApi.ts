import { apiRequest } from "@admin/lib/queryClient";

export type MonitoringFreshnessStatus =
  | "live"
  | "stale"
  | "unavailable"
  | "not_configured";

export type MonitoringProjection = {
  status?: MonitoringFreshnessStatus | string | null;
  generatedAt?: string | null;
  sources?: Array<Record<string, unknown>>;
  openIncidents?: Array<Record<string, unknown>>;
  recentPassages?: Array<Record<string, unknown>>;
};

export type MonitoringIncidentsPayload =
  | Array<Record<string, unknown>>
  | {
      incidents?: Array<Record<string, unknown>>;
      openIncidents?: Array<Record<string, unknown>>;
      data?: Array<Record<string, unknown>>;
    };

export type CompanyTripMonitoringRow = {
  id: "trip-monitoring";
  status: MonitoringFreshnessStatus | string;
  generatedAt: string | null;
  sourceCount: number;
  incidentCount: number;
  incidents: Array<Record<string, unknown>>;
};

export type CompanyMonitoringSourceRow = {
  id: string;
  dimension: "mine-area" | "checkpoint";
  sourceType: string;
  deviceId: string | null;
  location: string | null;
  freshness: MonitoringFreshnessStatus | string;
  lastObservedAt: string | null;
  liveFeedState: MonitoringFreshnessStatus | string;
  recentPassageCount: number;
  incidentCount: number;
  generatedAt: string | null;
};

async function readJson<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => null);
  return (json?.data ?? json) as T;
}

export async function fetchCompanyInTransitMonitoring(): Promise<MonitoringProjection> {
  const res = await apiRequest("GET", "/api/monitoring/in-transit");
  return readJson<MonitoringProjection>(res);
}

export async function fetchCompanyMineAreaMonitoring(): Promise<MonitoringProjection> {
  const res = await apiRequest("GET", "/api/monitoring/mine-area");
  return readJson<MonitoringProjection>(res);
}

export async function fetchCompanyCheckpointMonitoring(): Promise<MonitoringProjection> {
  const res = await apiRequest("GET", "/api/monitoring/checkpoint");
  return readJson<MonitoringProjection>(res);
}

export async function fetchCompanyMonitoringIncidents(): Promise<MonitoringIncidentsPayload> {
  const res = await apiRequest("GET", "/api/monitoring/incidents");
  return readJson<MonitoringIncidentsPayload>(res);
}

export function monitoringIncidentRows(
  payload: MonitoringIncidentsPayload | MonitoringProjection | null | undefined,
): Array<Record<string, unknown>> {
  if (Array.isArray(payload)) return payload;
  const record = (payload ?? {}) as {
    incidents?: Array<Record<string, unknown>>;
    openIncidents?: Array<Record<string, unknown>>;
    data?: Array<Record<string, unknown>>;
  };
  if (Array.isArray(record.incidents)) return record.incidents;
  if (Array.isArray(record.openIncidents)) return record.openIncidents;
  if (Array.isArray(record.data)) return record.data;
  return [];
}

export function toCompanyTripMonitoringRows(
  inTransit: MonitoringProjection,
  incidents: MonitoringIncidentsPayload,
): CompanyTripMonitoringRow[] {
  const incidentRows = monitoringIncidentRows(incidents);
  return [
    {
      id: "trip-monitoring",
      status: inTransit.status ?? "not_configured",
      generatedAt: inTransit.generatedAt ?? null,
      sourceCount: Array.isArray(inTransit.sources) ? inTransit.sources.length : 0,
      incidentCount: incidentRows.length,
      incidents: incidentRows,
    },
  ];
}

function textOrNull(value: unknown): string | null {
  if (value == null) return null;
  const text = String(value).trim();
  return text ? text : null;
}

function sourceFreshness(source: Record<string, unknown>): MonitoringFreshnessStatus | string {
  return textOrNull(source.freshness) ?? textOrNull(source.status) ?? "not_configured";
}

function sourceLiveFeedState(
  source: Record<string, unknown>,
): MonitoringFreshnessStatus | string {
  const sourceType = String(source.sourceType ?? source.source_type ?? "").toLowerCase();
  if (sourceType.includes("cctv") || sourceType.includes("drone")) {
    return sourceFreshness(source);
  }
  return "not_configured";
}

export function toCompanyMonitoringSourceRows(
  projection: MonitoringProjection,
  dimension: "mine-area" | "checkpoint",
): CompanyMonitoringSourceRow[] {
  const sources = Array.isArray(projection.sources) ? projection.sources : [];
  const incidentCount = monitoringIncidentRows(projection).length;
  const recentPassageCount = Array.isArray(projection.recentPassages)
    ? projection.recentPassages.length
    : 0;

  if (sources.length === 0) {
    return [
      {
        id: `${dimension}-not-configured`,
        dimension,
        sourceType: "not_configured",
        deviceId: null,
        location: null,
        freshness: "not_configured",
        lastObservedAt: null,
        liveFeedState: "not_configured",
        recentPassageCount,
        incidentCount,
        generatedAt: projection.generatedAt ?? null,
      },
    ];
  }

  return sources.map((source, index) => ({
    id: textOrNull(source.id) ?? `${dimension}-${index}`,
    dimension,
    sourceType: textOrNull(source.sourceType ?? source.source_type) ?? "unknown",
    deviceId: textOrNull(source.deviceId ?? source.device_id),
    location: textOrNull(source.location),
    freshness: sourceFreshness(source),
    lastObservedAt: textOrNull(source.lastObservedAt ?? source.last_observed_at),
    liveFeedState: sourceLiveFeedState(source),
    recentPassageCount,
    incidentCount,
    generatedAt: projection.generatedAt ?? null,
  }));
}

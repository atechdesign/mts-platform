import AsyncStorage from "@react-native-async-storage/async-storage";

// ⚠️ TODO(backend): This module stores service requests in AsyncStorage only,
// so citizens and operators on different devices NEVER see each other's data.
// Cross-device sync requires a backend endpoint (e.g. /api/service-requests).
// Confirmed missing in mts-api-v3 as of 2026-05-19 — grep "service.request"
// and "waste" in src/routes/ returns no hits.
//
// Until then: callers MUST surface this limitation in the UI. A common pattern:
//
//   if (__DEV__) console.warn("[service-requests] LOCAL-ONLY mode — see lib/service-requests.ts");
//   // and render a banner:
//   //   "ໂໝດທົດລອງ — ຂໍ້ມູນເກັບໃນ device ນີ້ເທົ່ານັ້ນ"
//   //   "(Test mode — data stored on this device only)"
//
// Emit a one-time warning when the module loads so the limitation is impossible
// to miss in dev. Production builds drop the warning via __DEV__.
if (typeof __DEV__ !== "undefined" && __DEV__) {
  // eslint-disable-next-line no-console
  console.warn(
    "[service-requests] LOCAL-ONLY mode: AsyncStorage per-device. " +
    "Cross-device sync not implemented (no /api/service-requests backend). " +
    "ໂໝດທົດລອງ — ຂໍ້ມູນເກັບໃນ device ນີ້ເທົ່ານັ້ນ."
  );
}

const SERVICE_REQUESTS_KEY = "public_work_service_requests";

export type ServiceRequestStatus = "pending" | "accepted" | "collecting" | "completed" | "rejected";

/** True when this module is operating in device-only mode (no backend sync). */
export const SERVICE_REQUESTS_LOCAL_ONLY = true;

/** Lao + English warning string for UI banners. */
export const SERVICE_REQUESTS_LOCAL_ONLY_WARNING = {
  lo: "ໂໝດທົດລອງ — ຂໍ້ມູນເກັບໃນ device ນີ້ເທົ່ານັ້ນ",
  en: "Test mode — data stored on this device only",
};

export interface ServiceRequest {
  id: string;
  citizenPhone: string;
  citizenName: string;
  citizenAddress: string;
  serviceType: "waste_special";
  wasteType: string;
  wasteTypeLabel: { lo: string; en: string };
  pickupDay: string;
  pickupDayLabel: { lo: string; en: string };
  fee: string;
  note: string;
  image: string | null;
  status: ServiceRequestStatus;
  createdAt: string;
  acceptedAt: string | null;
  completedAt: string | null;
  operatorPhone: string | null;
  operatorName: string | null;
}

export async function getServiceRequests(): Promise<ServiceRequest[]> {
  try {
    const stored = await AsyncStorage.getItem(SERVICE_REQUESTS_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

export async function saveServiceRequests(requests: ServiceRequest[]): Promise<void> {
  await AsyncStorage.setItem(SERVICE_REQUESTS_KEY, JSON.stringify(requests));
}

export async function addServiceRequest(request: Omit<ServiceRequest, "id" | "createdAt" | "acceptedAt" | "completedAt" | "operatorPhone" | "operatorName">): Promise<ServiceRequest> {
  const requests = await getServiceRequests();
  const newRequest: ServiceRequest = {
    ...request,
    id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
    createdAt: new Date().toISOString(),
    acceptedAt: null,
    completedAt: null,
    operatorPhone: null,
    operatorName: null,
  };
  requests.unshift(newRequest);
  await saveServiceRequests(requests);
  return newRequest;
}

export async function updateRequestStatus(
  requestId: string,
  status: ServiceRequestStatus,
  operatorInfo?: { phone: string; name: string }
): Promise<ServiceRequest | null> {
  const requests = await getServiceRequests();
  const idx = requests.findIndex(r => r.id === requestId);
  if (idx === -1) return null;

  requests[idx].status = status;
  if (status === "accepted" && operatorInfo) {
    requests[idx].acceptedAt = new Date().toISOString();
    requests[idx].operatorPhone = operatorInfo.phone;
    requests[idx].operatorName = operatorInfo.name;
  }
  if (status === "collecting" && operatorInfo) {
    requests[idx].operatorPhone = operatorInfo.phone;
    requests[idx].operatorName = operatorInfo.name;
  }
  if (status === "completed") {
    requests[idx].completedAt = new Date().toISOString();
  }

  await saveServiceRequests(requests);
  return requests[idx];
}

export async function getRequestsForCitizen(citizenPhone: string): Promise<ServiceRequest[]> {
  const all = await getServiceRequests();
  return all.filter(r => r.citizenPhone === citizenPhone);
}

export async function getWasteRequestsForOperator(): Promise<ServiceRequest[]> {
  const all = await getServiceRequests();
  return all.filter(r => r.serviceType === "waste_special");
}

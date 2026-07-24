import {
  emitSystemConfigChange,
  fetchSystemConfig,
  saveSystemConfig,
} from "./systemConfig";

export const RESOURCE_PAYMENT_STORE_KEY = "business.resource_payments";

export interface ResourcePaymentRecord {
  id: string;
  calcId: string;
  company: string;
  mineral: string;
  year: string;
  calculatedValue: number;
  paidValue: number;
  paymentDate: string;
  status: "pending" | "paid" | "overdue";
  createdAt: string;
}

let cache: ResourcePaymentRecord[] = [];
let hydrated = false;

async function persist(records: ResourcePaymentRecord[]) {
  cache = records;
  hydrated = true;
  await saveSystemConfig(RESOURCE_PAYMENT_STORE_KEY, records);
  emitSystemConfigChange(RESOURCE_PAYMENT_STORE_KEY);
}

export async function hydrateResourcePayments(): Promise<ResourcePaymentRecord[]> {
  if (hydrated) {
    return cache;
  }
  const records =
    (await fetchSystemConfig<ResourcePaymentRecord[]>(RESOURCE_PAYMENT_STORE_KEY)) ?? [];
  cache = records;
  hydrated = true;
  emitSystemConfigChange(RESOURCE_PAYMENT_STORE_KEY);
  return cache;
}

export function getResourcePayments(): ResourcePaymentRecord[] {
  return cache;
}

export function addResourcePayment(
  record: Omit<ResourcePaymentRecord, "id" | "createdAt">,
): ResourcePaymentRecord {
  const duplicate = cache.find((entry) => entry.calcId === record.calcId);
  if (duplicate) {
    return duplicate;
  }
  const nextRecord: ResourcePaymentRecord = {
    ...record,
    id: `rp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  void persist([nextRecord, ...cache]);
  return nextRecord;
}

export function updateResourcePaymentStatus(
  id: string,
  status: ResourcePaymentRecord["status"],
  paidValue?: number,
  paymentDate?: string,
): void {
  void persist(
    cache.map((record) =>
      record.id === id
        ? {
            ...record,
            status,
            ...(paidValue !== undefined ? { paidValue } : {}),
            ...(paymentDate ? { paymentDate } : {}),
          }
        : record,
    ),
  );
}

export function clearResourcePayments(): void {
  void persist([]);
}

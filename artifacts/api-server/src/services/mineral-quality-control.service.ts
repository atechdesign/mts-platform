import { db } from "../db";
import {
  mqcRequestsTable,
  mqcAttachmentsTable,
  mqcPaymentsTable,
} from "../db/schema";
import { and, desc, eq } from "drizzle-orm";
import { enqueueResourceCalculationForMqc } from "./resource-calculation-trigger.service";

/**
 * Module `mineral-quality-control` (ກວດຄຸນນະພາບແຮ່ທາດ) — AI-265 service layer.
 * Business logic + Drizzle access for the 5-step `wf_mqc` workflow. Throws
 * typed ServiceError so the controller can map { status, code, message }.
 */

export interface Actor {
  id: number | null;
  role: string;
  companyId: number | null;
}

class ServiceError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Government / department roles allowed to act on Steps 2, 3 and 5. Company
// users may only file (Step 1) and read their own requests.
//
// wf_mqc names "ພະນັກງານກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່" (role `geology_director`) as
// the approver for Steps 2/3/5, so the department director roles must be in
// this set — otherwise the real workflow actor is 403'd (MQC_FORBIDDEN) and the
// flow only runs for generic admin/officer/super_admin accounts. Kept aligned
// with GOVERNMENT_ROLES in lib/resolve-company.ts.
const GOV_ROLES = new Set([
  "superadmin",
  "super_admin",
  "admin",
  "officer",
  "dgm_officer",
  "government",
  "gov",
  // Ministry / department domain actors (see GOVERNMENT_ROLES).
  "minister",
  "vice_minister",
  "director_general",
  "deputy_director",
  "section_head",
  "tax_director",
  "asset_director",
  "geology_director",
  "customs_director",
  "transport_director",
  "wim_officer",
  "checkpoint_officer",
]);

function isGov(role: string): boolean {
  return GOV_ROLES.has(String(role || "").toLowerCase());
}

function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

/**
 * Combine the modal's `appointmentDate` (YYYY-MM-DD) + `appointmentTime`
 * (HH:mm) into a Date. Accepts a pre-combined ISO string too.
 */
function toAppointment(date: unknown, time: unknown): Date | null {
  const d = str(date);
  if (!d) return null;
  const t = str(time);
  const iso = t ? `${d}T${t.length === 5 ? `${t}:00` : t}` : d;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

// ── Step 1: create request ──────────────────────────────────────────────────
export async function createRequest(actor: Actor, body: Record<string, unknown>) {
  const period = str(body.period);
  const route = str(body.route);
  const vehicle = str(body.vehicle);
  const borderGate = str(body.borderGate ?? body.border_gate);
  const destinationCountry = str(body.destinationCountry ?? body.destination_country);
  const buyer = str(body.buyer);
  const pitPrice = num(body.pitPrice ?? body.pit_price);
  const appointmentAt = toAppointment(
    body.appointmentDate ?? body.appointment_date ?? body.appointmentAt,
    body.appointmentTime ?? body.appointment_time,
  );

  // Required fields mirror RequestQualityInspectionModal.canSubmit.
  const missing: string[] = [];
  if (!period) missing.push("period");
  if (!route) missing.push("route");
  if (!vehicle) missing.push("vehicle");
  if (!borderGate) missing.push("borderGate");
  if (!destinationCountry) missing.push("destinationCountry");
  if (!buyer) missing.push("buyer");
  if (pitPrice == null) missing.push("pitPrice");
  if (!appointmentAt) missing.push("appointmentAt");
  if (missing.length) {
    throw new ServiceError(422, "MQC_VALIDATION", `Missing/invalid: ${missing.join(", ")}`);
  }

  // Company scoping: company users always file under their own company.
  const companyId = actor.companyId ?? num(body.companyId ?? body.company_id);
  if (companyId == null) {
    throw new ServiceError(400, "MQC_COMPANY_REQUIRED", "companyId could not be resolved");
  }

  const contractFileUrls: string[] = Array.isArray(body.contractFileUrls)
    ? (body.contractFileUrls as unknown[]).map((u) => String(u)).filter(Boolean)
    : Array.isArray(body.contract_file_urls)
      ? (body.contract_file_urls as unknown[]).map((u) => String(u)).filter(Boolean)
      : [];

  const [row] = await db
    .insert(mqcRequestsTable)
    .values({
      companyId,
      companyName: str(body.company ?? body.companyName),
      salesPlanId: num(body.salesPlanId ?? body.sales_plan_id),
      year: num(body.year),
      period,
      route,
      vehicle,
      borderGate,
      transitCountry: str(body.transitCountry ?? body.transit_country),
      destinationCountry,
      buyer,
      pitPrice: pitPrice != null ? String(pitPrice) : null,
      currency: str(body.currency) ?? "USD",
      appointmentAt,
      workflowCode: "wf_mqc",
      currentStep: 1,
      status: "pending",
      submittedByUserId: actor.id,
    })
    .returning();

  if (contractFileUrls.length) {
    await db.insert(mqcAttachmentsTable).values(
      contractFileUrls.map((url) => ({
        requestId: row.id,
        fileUrl: url,
        fileName: url.split("/").pop() ?? null,
      })),
    );
  }

  return getDetail(actor, row.id);
}

// ── List ────────────────────────────────────────────────────────────────────
export async function listRequests(actor: Actor, opts: { scope?: string } = {}) {
  // Government inbox sees everything; company users see only their own rows.
  const rows = isGov(actor.role) && opts.scope !== "me"
    ? await db.select().from(mqcRequestsTable).orderBy(desc(mqcRequestsTable.createdAt))
    : await db
        .select()
        .from(mqcRequestsTable)
        .where(eq(mqcRequestsTable.companyId, actor.companyId ?? -1))
        .orderBy(desc(mqcRequestsTable.createdAt));
  return rows;
}

async function loadOr404(id: number) {
  const [row] = await db.select().from(mqcRequestsTable).where(eq(mqcRequestsTable.id, id));
  if (!row) throw new ServiceError(404, "MQC_NOT_FOUND", "Request not found");
  return row;
}

function assertVisible(actor: Actor, row: { companyId: number | null }) {
  if (isGov(actor.role)) return;
  if (row.companyId != null && row.companyId === actor.companyId) return;
  throw new ServiceError(403, "MQC_FORBIDDEN", "Not authorized for this request");
}

export async function getDetail(actor: Actor, id: number) {
  const row = await loadOr404(id);
  assertVisible(actor, row);
  const attachments = await db
    .select()
    .from(mqcAttachmentsTable)
    .where(eq(mqcAttachmentsTable.requestId, id));
  const payments = await db
    .select()
    .from(mqcPaymentsTable)
    .where(eq(mqcPaymentsTable.requestId, id))
    .orderBy(desc(mqcPaymentsTable.createdAt));
  return { ...row, attachments, payment: payments[0] ?? null, payments };
}

// ── Step 2: department confirms / rejects the appointment ────────────────────
export async function confirmAppointment(
  actor: Actor,
  id: number,
  body: Record<string, unknown>,
) {
  if (!isGov(actor.role)) throw new ServiceError(403, "MQC_FORBIDDEN", "Government role required");
  const row = await loadOr404(id);
  if (row.status !== "pending") {
    throw new ServiceError(409, "MQC_BAD_STATE", `Cannot confirm from status '${row.status}'`);
  }
  const decision = String(body.decision ?? "confirm").toLowerCase();
  if (decision !== "confirm" && decision !== "reject") {
    throw new ServiceError(422, "MQC_VALIDATION", "decision must be 'confirm' or 'reject'");
  }
  if (decision === "reject") {
    const reason = str(body.reason);
    if (!reason) throw new ServiceError(422, "MQC_VALIDATION", "reason is required to reject");
    await db
      .update(mqcRequestsTable)
      .set({ status: "rejected", currentStep: 2, rejectionReason: reason, updatedAt: new Date() })
      .where(eq(mqcRequestsTable.id, id));
    return getDetail(actor, id);
  }
  const appointmentAt =
    toAppointment(body.appointmentDate, body.appointmentTime) ??
    (body.appointmentAt ? new Date(String(body.appointmentAt)) : row.appointmentAt);
  await db
    .update(mqcRequestsTable)
    .set({
      status: "confirmed",
      currentStep: 2,
      appointmentAt: appointmentAt ?? row.appointmentAt,
      updatedAt: new Date(),
    })
    .where(eq(mqcRequestsTable.id, id));
  return getDetail(actor, id);
}

// ── Step 3: quality report + generate a QR payment ───────────────────────────
const DEFAULT_INSPECTION_FEE = Number(process.env.MQC_INSPECTION_FEE ?? 0);

function buildQrPayload(ref: string, amount: number, currency: string): string {
  // Placeholder scannable payload. Real BCEL One / LAPNet EMVCo QR generation
  // is a DevOps/secret-gated integration (see contract note). The frontend can
  // render this string into a QR today and swap the payload when the gateway
  // is wired.
  return `MQC|ref=${ref}|amt=${amount.toFixed(2)}|cur=${currency}`;
}

export async function reportQuality(
  actor: Actor,
  id: number,
  body: Record<string, unknown>,
) {
  if (!isGov(actor.role)) throw new ServiceError(403, "MQC_FORBIDDEN", "Government role required");
  const row = await loadOr404(id);
  if (row.status !== "confirmed") {
    throw new ServiceError(409, "MQC_BAD_STATE", "Appointment must be confirmed first");
  }
  const qualityGrade = str(body.qualityGrade ?? body.quality_grade);
  const mineralSize = str(body.mineralSize ?? body.mineral_size);
  const moisture = num(body.moisture);
  if (!qualityGrade && !mineralSize && moisture == null) {
    throw new ServiceError(422, "MQC_VALIDATION", "Provide at least one quality field");
  }

  await db
    .update(mqcRequestsTable)
    .set({
      qualityGrade,
      mineralSize,
      moisture: moisture != null ? String(moisture) : null,
      qualityReportedAt: new Date(),
      qualityReportedByUserId: actor.id,
      currentStep: 3,
      updatedAt: new Date(),
    })
    .where(eq(mqcRequestsTable.id, id));

  const amount = num(body.feeAmount ?? body.amount) ?? DEFAULT_INSPECTION_FEE;
  const currency = str(body.currency) ?? row.currency ?? "USD";
  const reference = `MQC-${id}-${Date.now()}`;
  const [payment] = await db
    .insert(mqcPaymentsTable)
    .values({
      requestId: id,
      amount: String(amount),
      currency,
      reference,
      qrPayload: buildQrPayload(reference, amount, currency),
      provider: "dev",
      status: "pending",
    })
    .returning();

  return { ...(await getDetail(actor, id)), payment };
}

/**
 * MOCKUP "simulate pay" (จำลองการຈ່າຍເງิน) — the company scans the QR and this
 * marks the latest pending payment as paid, standing in for the real gateway's
 * async callback. DEV/TEST ONLY (the route guards NODE_ENV=production out); the
 * production path is the signed `payment-callback` webhook. Ownership-scoped so
 * a company can only simulate paying its own request.
 */
export async function simulatePayment(actor: Actor, id: number) {
  const row = await loadOr404(id);
  assertVisible(actor, row);
  const [payment] = await db
    .select()
    .from(mqcPaymentsTable)
    .where(eq(mqcPaymentsTable.requestId, id))
    .orderBy(desc(mqcPaymentsTable.createdAt));
  if (!payment) throw new ServiceError(404, "MQC_PAYMENT_NOT_FOUND", "No payment to pay for this request");
  return settlePayment({ reference: payment.reference, status: "paid", amount: payment.amount });
}

export async function getPayment(actor: Actor, id: number) {
  const row = await loadOr404(id);
  assertVisible(actor, row);
  const [payment] = await db
    .select()
    .from(mqcPaymentsTable)
    .where(eq(mqcPaymentsTable.requestId, id))
    .orderBy(desc(mqcPaymentsTable.createdAt));
  if (!payment) throw new ServiceError(404, "MQC_PAYMENT_NOT_FOUND", "No payment for this request");
  return payment;
}

// ── Step 4: settle the payment (gateway callback / dev confirm) ──────────────
export async function settlePayment(body: Record<string, unknown>) {
  const reference = str(body.reference);
  if (!reference) throw new ServiceError(422, "MQC_VALIDATION", "reference is required");
  const [payment] = await db
    .select()
    .from(mqcPaymentsTable)
    .where(eq(mqcPaymentsTable.reference, reference));
  if (!payment) throw new ServiceError(404, "MQC_PAYMENT_NOT_FOUND", "Unknown payment reference");

  const outcome = String(body.status ?? "paid").toLowerCase();
  const paid = outcome === "paid" || outcome === "success" || outcome === "completed";
  if (payment.status === "paid") {
    // Idempotent: replaying a settled callback is a no-op success.
    return { requestId: payment.requestId, payment };
  }
  await db
    .update(mqcPaymentsTable)
    .set({ status: paid ? "paid" : "failed", paidAt: paid ? new Date() : null })
    .where(eq(mqcPaymentsTable.id, payment.id));

  if (paid) {
    await db
      .update(mqcRequestsTable)
      .set({ currentStep: 4, updatedAt: new Date() })
      .where(eq(mqcRequestsTable.id, payment.requestId));
  }
  const [updated] = await db
    .select()
    .from(mqcPaymentsTable)
    .where(eq(mqcPaymentsTable.id, payment.id));
  return { requestId: payment.requestId, payment: updated };
}

// ── Step 5: issue ໜັງສືແຈ້ງຈຳໜ່າຍ + auto-signature ──────────────────────────
export async function issueDocument(
  actor: Actor,
  id: number,
  body: Record<string, unknown>,
) {
  if (!isGov(actor.role)) throw new ServiceError(403, "MQC_FORBIDDEN", "Government role required");
  const row = await loadOr404(id);
  if (row.status !== "confirmed") {
    throw new ServiceError(409, "MQC_BAD_STATE", "Request is not in an issuable state");
  }
  // The fee must be settled before the letter is issued.
  const [payment] = await db
    .select()
    .from(mqcPaymentsTable)
    .where(eq(mqcPaymentsTable.requestId, id))
    .orderBy(desc(mqcPaymentsTable.createdAt));
  if (!payment || payment.status !== "paid") {
    throw new ServiceError(409, "MQC_PAYMENT_REQUIRED", "Inspection fee must be paid first");
  }
  if (row.declarationLetterNo) {
    // Idempotent: already issued.
    return getDetail(actor, id);
  }

  const year = row.year ?? new Date().getFullYear();
  const letterNo =
    str(body.declarationLetterNo) ?? `MQC-SD-${year}-${String(id).padStart(5, "0")}`;
  // Signed-document reference — the frontend renders the letter body with
  // SalesDeclarationLetter.tsx at /mineral-quality-control/:id; this URL points
  // at that view (or a hosted PDF once the render service exists).
  const signedUrl = str(body.signedDocumentUrl) ?? `/mineral-quality-control/${id}`;
  const signerName = str(body.signerName) ?? "ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່";

  await db
    .update(mqcRequestsTable)
    .set({
      declarationLetterNo: letterNo,
      signedDocumentUrl: signedUrl,
      signerName,
      signedAt: new Date(),
      currentStep: 5,
      updatedAt: new Date(),
    })
    .where(eq(mqcRequestsTable.id, id));

  // AI-267 trigger: issuing ໜັງສືແຈ້ງຈຳໜ່າຍ hands off to the resource-calculation
  // movement flow — a durable, idempotent outbox job creates the calc record in
  // `awaiting_calculation` (ລໍຖ້າຄິດໄລ່). Best-effort: a hiccup enqueuing the side
  // effect must never fail the (already-committed) document issuance.
  try {
    await enqueueResourceCalculationForMqc(id);
  } catch (err) {
    console.error("[mqc] failed to enqueue resource-calculation trigger", err);
  }

  return getDetail(actor, id);
}

// ── Step 6: reference data ───────────────────────────────────────────────────
export interface RefOption {
  value: string;
  lo: string;
  en: string;
}

// Representative master data — identical shape + values to the modal defaults
// so the frontend can flip from its built-in defaults to this endpoint with no
// mapping. Sourced from real master-data tables once those are curated.
const REFERENCE_DATA: Record<string, RefOption[]> = {
  routes: [
    { value: "r-boten", lo: "ເສັ້ນທາງ ຫຼວງພະບາງ → ດ່ານບໍ່ເຕັນ", en: "Route: Luang Prabang → Boten" },
    { value: "r-thanaleng", lo: "ເສັ້ນທາງ ວຽງຈັນ → ດ່ານທ່ານາແລ້ງ", en: "Route: Vientiane → Thanaleng" },
    { value: "r-dansavanh", lo: "ເສັ້ນທາງ ສະຫວັນນະເຂດ → ດ່ານແດນສະຫວັນ", en: "Route: Savannakhet → Dansavanh" },
    { value: "r-vangtao", lo: "ເສັ້ນທາງ ຈຳປາສັກ → ດ່ານວັງເຕົ່າ", en: "Route: Champasak → Vangtao" },
  ],
  vehicles: [
    { value: "v-truck-10", lo: "ລົດບັນທຸກ 10 ລໍ້", en: "Truck (10-wheel)" },
    { value: "v-truck-12", lo: "ລົດບັນທຸກ 12 ລໍ້", en: "Truck (12-wheel)" },
    { value: "v-trailer", lo: "ລົດພ່ວງ (ເທຣເລີ)", en: "Trailer" },
    { value: "v-dump", lo: "ລົດເທດິນ (Dump Truck)", en: "Dump Truck" },
  ],
  borderGates: [
    { value: "g-boten", lo: "ດ່ານສາກົນ ບໍ່ເຕັນ (ຫຼວງນ້ຳທາ)", en: "Boten Int'l Checkpoint (Luang Namtha)" },
    { value: "g-thanaleng", lo: "ດ່ານສາກົນ ທ່ານາແລ້ງ (ວຽງຈັນ)", en: "Thanaleng Int'l Checkpoint (Vientiane)" },
    { value: "g-dansavanh", lo: "ດ່ານສາກົນ ແດນສະຫວັນ (ສະຫວັນນະເຂດ)", en: "Dansavanh Int'l Checkpoint (Savannakhet)" },
    { value: "g-vangtao", lo: "ດ່ານສາກົນ ວັງເຕົ່າ (ຈຳປາສັກ)", en: "Vangtao Int'l Checkpoint (Champasak)" },
    { value: "g-namphao", lo: "ດ່ານສາກົນ ນ້ຳເພົາ (ບໍລິຄຳໄຊ)", en: "Namphao Int'l Checkpoint (Bolikhamxay)" },
  ],
  countries: [
    { value: "c-cn", lo: "ຈີນ", en: "China" },
    { value: "c-vn", lo: "ຫວຽດນາມ", en: "Vietnam" },
    { value: "c-th", lo: "ໄທ", en: "Thailand" },
    { value: "c-kh", lo: "ກຳປູເຈຍ", en: "Cambodia" },
    { value: "c-mm", lo: "ມຽນມາ", en: "Myanmar" },
  ],
  buyers: [
    { value: "b-1", lo: "ບໍລິສັດ ຮັບຊື້ແຮ່ທາດ ສາກົນ ຈຳກັດ", en: "Global Mineral Trading Co., Ltd" },
    { value: "b-2", lo: "ບໍລິສັດ ອາຊີ ຣີໂຊດ ຈຳກັດ", en: "Asia Resources Co., Ltd" },
    { value: "b-3", lo: "ບໍລິສັດ ນຳເຂົ້າ-ສົ່ງອອກ ແຮ່ທາດ ຈຳກັດ", en: "Mineral Import-Export Co., Ltd" },
  ],
};

export function getReferenceData(): {
  routes: RefOption[];
  vehicles: RefOption[];
  borderGates: RefOption[];
  transitCountries: RefOption[];
  destinationCountries: RefOption[];
  buyers: RefOption[];
} {
  return {
    routes: REFERENCE_DATA.routes,
    vehicles: REFERENCE_DATA.vehicles,
    borderGates: REFERENCE_DATA.borderGates,
    transitCountries: REFERENCE_DATA.countries,
    destinationCountries: REFERENCE_DATA.countries,
    buyers: REFERENCE_DATA.buyers,
  };
}

import { Router, type Request, type Response } from "express";
import { pool } from "../db";
import {
  OfficialDocumentTemplateKey,
  formatOfficialDocumentNumber,
  extractDocumentSequence,
  normalizeOfficialDocumentNumber,
} from "../lib/documentNumber";
import { requireAuth } from "../middlewares/require-auth";
import { APPROVER_ROLES, canonicalRoleId } from "../middlewares/require-role";
import { GOVERNMENT_ROLES, resolveCompanyForUser } from "../lib/resolve-company";

const router = Router();

// All notification endpoints require authentication. Per-route guards
// below add ownership checks so users can only mutate notifications
// addressed to them (by email or role).
router.use(requireAuth);

type BillingNoticeType = "concession" | "fund";
type BillingNoticePaymentStatus = "pending" | "paid" | "overdue";
type BillingNoticeWorkflowStatus =
  | "issued"
  | "sent_to_taxris"
  | "paid_pending_approval"
  | "approved";
type BillingNoticeWorkflowStepKey =
  | "issue_notice"
  | "send_taxris"
  | "confirm_payment"
  | "approve_certificate";

interface BillingNoticeWorkflowStep {
  key: BillingNoticeWorkflowStepKey;
  titleLo: string;
  titleEn: string;
  statusType: "completed" | "pending" | "waiting";
  completedAt?: string | null;
  comment?: string | null;
}

interface BillingNoticeFundRow {
  key: string;
  lo: string;
  en: string;
  lak: number;
}

interface BillingNoticeSnapshotBase {
  companyId: number;
  companyName: string;
  concessionName: string;
  area: string;
  minerals: string;
  province: string;
  district?: string;
  village?: string;
  tin: string;
  issueDate: string;
  dueDate: string;
  paymentWindowDays: number;
  previewDocumentNumber?: string;
  previewIssueDate?: string;
  baseAmountLAK: number;
  penaltyLAK: number;
  amountLAK: number;
}

interface BillingNoticeConcessionSnapshot {
  areaHa: number;
  ratePerHaUSD: number;
  years: number;
  customRateUSD?: number | null;
}

interface BillingNoticeFundSnapshot {
  rows: BillingNoticeFundRow[];
}

interface BillingNoticeFormSnapshot extends BillingNoticeSnapshotBase {
  concession?: BillingNoticeConcessionSnapshot | null;
  fund?: BillingNoticeFundSnapshot | null;
}

export interface BillingNoticeRecord {
  id?: string;
  companyId: number;
  companyName: string;
  tin: string;
  email: string;
  phone: string;
  type: BillingNoticeType;
  issueDate: string;
  dueDate: string;
  amountLAK: number;
  status: BillingNoticePaymentStatus;
  demandDate: string | null;
  workflowStatus: BillingNoticeWorkflowStatus;
  workflowSteps: BillingNoticeWorkflowStep[];
  currentStepIndex: number;
  formSnapshot: BillingNoticeFormSnapshot;
  taxrisTrackingNumber?: string | null;
  taxrisStatus?: "pending" | "paid" | null;
  taxrisPaidAt?: string | null;
  taxrisPaymentRef?: string | null;
  approvalComment?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  certificateNumber?: string | null;
  certificateDate?: string | null;
}

export interface NotificationLog {
  id: string;
  noticeId: string;
  companyId: number;
  companyName: string;
  channel: "email" | "sms";
  recipient: string;
  status: "sent" | "failed";
  triggeredBy: "auto" | "manual" | "system";
  sentAt: string;
  message: string;
}

const DEFAULT_APPROVER = "ທ. ວິນລະນຸກ ສຸລິໄຊ";
const NOTIFICATION_QUERY_SCAN_LIMIT = 1000;
const NOTIFICATION_RESPONSE_LIMIT = 100;

function nowIso() {
  return new Date().toISOString();
}

function makeLogId() {
  return `NL-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function normalizeEmail(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function roleMatchesRecipient(
  recipientRole: unknown,
  userRole: string | undefined,
): boolean {
  const wantedRaw = String(recipientRole ?? "").trim();
  const userRaw = String(userRole ?? "").trim();
  if (!wantedRaw || !userRaw) return false;
  const wanted = canonicalRoleId(wantedRaw);
  const user = canonicalRoleId(userRaw);
  if (wanted === "approver") return APPROVER_ROLES.has(user);
  return wanted === user;
}

function canAccessNotificationRow(row: any, req: Request): boolean {
  const recipientEmail = normalizeEmail(row.recipient_email);
  const recipientRole = String(row.recipient_role ?? "").trim();
  const hasEmailTarget = recipientEmail.length > 0;
  const hasRoleTarget = recipientRole.length > 0;

  if (!hasEmailTarget && !hasRoleTarget) return !isCompanyScopedActor(req);
  if (hasEmailTarget && recipientEmail !== normalizeEmail(req.user?.email)) {
    return false;
  }
  if (hasRoleTarget && !roleMatchesRecipient(recipientRole, req.user?.role)) {
    return false;
  }
  return true;
}

async function getVisibleNotificationRows(
  req: Request,
  options: { unreadOnly?: boolean; limit?: number } = {},
): Promise<any[]> {
  const params: any[] = [normalizeEmail(req.user?.email)];
  let sql = `
    SELECT *
      FROM notifications
     WHERE (recipient_email IS NULL
        OR LOWER(recipient_email) = $1
        OR recipient_role IS NOT NULL)
  `;
  if (options.unreadOnly) {
    sql += ` AND is_read = false`;
  }
  sql += ` ORDER BY created_at DESC NULLS LAST, id DESC LIMIT ${NOTIFICATION_QUERY_SCAN_LIMIT}`;
  const { rows } = await pool.query(sql, params);
  return rows
    .filter((row) => canAccessNotificationRow(row, req))
    .slice(0, options.limit ?? NOTIFICATION_RESPONSE_LIMIT);
}

function isCompanyScopedActor(req: Request): boolean {
  const role = canonicalRoleId(req.user?.role);
  return !(
    GOVERNMENT_ROLES.has(role) ||
    role === "gov" ||
    role.startsWith("custom_")
  );
}

async function resolveRequestCompanyId(req: Request): Promise<number | null> {
  if (req.user?.companyId != null) return req.user.companyId;
  if (!req.user?.id) return null;
  const company = await resolveCompanyForUser(req.user.id);
  if (company?.id != null) {
    req.user.companyId = company.id;
    return company.id;
  }
  return null;
}

async function resolveBillingCompanyScope(
  req: Request,
  res: Response,
): Promise<number | null | undefined> {
  if (!isCompanyScopedActor(req)) return null;
  const companyId = await resolveRequestCompanyId(req);
  if (companyId == null) {
    res.status(403).json({
      error: "No company context — this account is not linked to a company",
    });
    return undefined;
  }
  return companyId;
}

function requireInternalNotificationAccess(req: Request, res: Response): boolean {
  if (!isCompanyScopedActor(req)) return true;
  res.status(403).json({ error: "Forbidden — company users cannot manage notifications" });
  return false;
}

function toIsoDate(
  value: unknown,
  fallback: string = "",
): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return fallback;
}

function toIsoTimestamp(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  return null;
}

function toNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseJsonValue<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  if (typeof value === "object") {
    return value as T;
  }
  return fallback;
}

function clampNoticeType(value: unknown): BillingNoticeType {
  return value === "fund" ? "fund" : "concession";
}

function clampPaymentStatus(value: unknown): BillingNoticePaymentStatus {
  if (value === "paid" || value === "overdue") return value;
  return "pending";
}

function clampWorkflowStatus(
  value: unknown,
): BillingNoticeWorkflowStatus | undefined {
  if (
    value === "issued" ||
    value === "sent_to_taxris" ||
    value === "paid_pending_approval" ||
    value === "approved"
  ) {
    return value;
  }
  return undefined;
}

function cloneWorkflowSteps(
  steps: BillingNoticeWorkflowStep[] | undefined,
): BillingNoticeWorkflowStep[] {
  return (steps || []).map((step) => ({ ...step }));
}

function normalizeWorkflowSteps(
  steps: unknown,
): BillingNoticeWorkflowStep[] {
  const parsed = parseJsonValue<Array<Partial<BillingNoticeWorkflowStep>>>(
    steps,
    [],
  );
  return parsed
    .filter((step) => typeof step?.key === "string")
    .map((step) => ({
      key: step.key as BillingNoticeWorkflowStepKey,
      titleLo: step.titleLo || "",
      titleEn: step.titleEn || "",
      statusType:
        step.statusType === "completed" ||
        step.statusType === "pending" ||
        step.statusType === "waiting"
          ? step.statusType
          : "waiting",
      completedAt: toIsoTimestamp(step.completedAt) || null,
      comment: step.comment || null,
    }));
}

function inferPaymentWindowDays(issueDate: string, dueDate: string): number {
  const issue = new Date(issueDate);
  const due = new Date(dueDate);
  if (Number.isNaN(issue.getTime()) || Number.isNaN(due.getTime())) {
    return 15;
  }
  const diff = Math.max(
    0,
    Math.round((due.getTime() - issue.getTime()) / 86400000),
  );
  return diff || 15;
}

function simulateSend(
  channel: "email" | "sms",
  recipient: string,
  _message: string,
): "sent" | "failed" {
  if (!recipient || recipient === "-" || recipient.length < 4) return "failed";
  return "sent";
}

async function addLog(
  log: Omit<NotificationLog, "id" | "sentAt">,
): Promise<NotificationLog> {
  const entry: NotificationLog = { ...log, id: makeLogId(), sentAt: nowIso() };
  await pool.query(
    `INSERT INTO notification_logs
      (id, notice_id, company_id, company_name, channel, recipient, status, triggered_by, sent_at, message)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (id) DO NOTHING`,
    [
      entry.id,
      entry.noticeId,
      entry.companyId,
      entry.companyName,
      entry.channel,
      entry.recipient,
      entry.status,
      entry.triggeredBy,
      entry.sentAt,
      entry.message,
    ],
  );
  return entry;
}

function getBillingNoticeTemplateKey(
  type: BillingNoticeType,
): OfficialDocumentTemplateKey {
  return type === "fund" ? "other_obligation_notice" : "concession_notice";
}

function getBillingCertificateTemplateKey(
  type: BillingNoticeType,
): OfficialDocumentTemplateKey {
  return type === "fund"
    ? "other_obligation_certificate"
    : "concession_certificate";
}

async function generateNextBillingDocumentNumber(params: {
  templateKey: OfficialDocumentTemplateKey;
  issueDate: string;
  idColumn: "id" | "certificate_number";
  dateColumn: "issue_date" | "certificate_date";
}): Promise<string> {
  const targetYearFragment = String(new Date(params.issueDate).getFullYear()).slice(
    -2,
  );
  const { rows } = await pool.query(
    `SELECT ${params.idColumn} AS document_number, ${params.dateColumn} AS document_date
     FROM billing_notices
     WHERE ${params.idColumn} IS NOT NULL`,
  );

  let maxSequence = 0;
  for (const row of rows) {
    const normalized = normalizeOfficialDocumentNumber(
      row.document_number,
      row.document_date || params.issueDate,
      params.templateKey,
    );
    const sequence = extractDocumentSequence(normalized);
    const match = normalized.match(/^(\d{5})\/(\d{2})-MTS-SPD\/(NOT|CER)$/i);
    if (!sequence || !match || match[2] !== targetYearFragment) {
      continue;
    }
    maxSequence = Math.max(maxSequence, sequence);
  }

  return formatOfficialDocumentNumber(
    maxSequence + 1,
    params.issueDate,
    params.templateKey,
  );
}

async function generateNextBillingNoticeId(
  type: BillingNoticeType,
  issueDate: string,
): Promise<string> {
  return generateNextBillingDocumentNumber({
    templateKey: getBillingNoticeTemplateKey(type),
    issueDate,
    idColumn: "id",
    dateColumn: "issue_date",
  });
}

async function generateNextBillingCertificateId(
  type: BillingNoticeType,
  certificateDate: string,
): Promise<string> {
  return generateNextBillingDocumentNumber({
    templateKey: getBillingCertificateTemplateKey(type),
    issueDate: certificateDate,
    idColumn: "certificate_number",
    dateColumn: "certificate_date",
  });
}

function createBillingNoticeWorkflow(
  completedAt: string = nowIso(),
): {
  workflowStatus: BillingNoticeWorkflowStatus;
  workflowSteps: BillingNoticeWorkflowStep[];
  currentStepIndex: number;
} {
  return {
    workflowStatus: "issued",
    currentStepIndex: 1,
    workflowSteps: [
      {
        key: "issue_notice",
        titleLo: "ອອກໃບແຈ້ງ",
        titleEn: "Issue Notice",
        statusType: "completed",
        completedAt,
      },
      {
        key: "send_taxris",
        titleLo: "ສົ່ງໄປ TaxRIS",
        titleEn: "Send to TaxRIS",
        statusType: "pending",
      },
      {
        key: "confirm_payment",
        titleLo: "ຢືນຢັນການຊຳລະ",
        titleEn: "Confirm Payment",
        statusType: "waiting",
      },
      {
        key: "approve_certificate",
        titleLo: "ອະນຸມັດ & ອອກໃບຢັ້ງຢືນ",
        titleEn: "Approve & Issue Certificate",
        statusType: "waiting",
      },
    ],
  };
}

function normalizeBillingNoticeWorkflow(
  input: Partial<BillingNoticeRecord>,
): {
  workflowStatus: BillingNoticeWorkflowStatus;
  workflowSteps: BillingNoticeWorkflowStep[];
  currentStepIndex: number;
} {
  const initial = createBillingNoticeWorkflow();
  const workflowSteps =
    cloneWorkflowSteps(input.workflowSteps) || cloneWorkflowSteps(initial.workflowSteps);

  if (workflowSteps.length === 0) {
    return initial;
  }

  const derivedStatus =
    clampWorkflowStatus(input.workflowStatus) ||
    (input.certificateNumber
      ? "approved"
      : input.status === "paid"
        ? "paid_pending_approval"
        : input.taxrisTrackingNumber
          ? "sent_to_taxris"
          : "issued");

  const setStep = (
    index: number,
    statusType: BillingNoticeWorkflowStep["statusType"],
    completedAt?: string | null,
    comment?: string | null,
  ) => {
    if (!workflowSteps[index]) return;
    workflowSteps[index] = {
      ...workflowSteps[index],
      statusType,
      completedAt:
        statusType === "completed"
          ? completedAt || workflowSteps[index].completedAt || null
          : null,
      comment:
        statusType === "completed"
          ? comment || workflowSteps[index].comment || null
          : null,
    };
  };

  setStep(0, "completed", workflowSteps[0]?.completedAt || nowIso());
  setStep(1, "waiting");
  setStep(2, "waiting");
  setStep(3, "waiting");

  if (derivedStatus === "issued") {
    setStep(1, "pending");
    return { workflowStatus: "issued", workflowSteps, currentStepIndex: 1 };
  }

  setStep(1, "completed", workflowSteps[1]?.completedAt || null);

  if (derivedStatus === "sent_to_taxris") {
    setStep(2, "pending");
    return {
      workflowStatus: "sent_to_taxris",
      workflowSteps,
      currentStepIndex: 2,
    };
  }

  setStep(2, "completed", workflowSteps[2]?.completedAt || null);

  if (derivedStatus === "paid_pending_approval") {
    setStep(3, "pending");
    return {
      workflowStatus: "paid_pending_approval",
      workflowSteps,
      currentStepIndex: 3,
    };
  }

  setStep(
    3,
    "completed",
    workflowSteps[3]?.completedAt || input.approvedAt || null,
    input.approvalComment || null,
  );
  return { workflowStatus: "approved", workflowSteps, currentStepIndex: 3 };
}

function getDefaultFormSnapshot(
  notice: Pick<
    BillingNoticeRecord,
    | "companyId"
    | "companyName"
    | "tin"
    | "type"
    | "issueDate"
    | "dueDate"
    | "amountLAK"
  > & {
    formSnapshot?: Partial<BillingNoticeFormSnapshot> | null;
  },
): BillingNoticeFormSnapshot {
  const partial = notice.formSnapshot || {};
  const issueDate = toIsoDate(partial.issueDate, notice.issueDate);
  const dueDate = toIsoDate(partial.dueDate, notice.dueDate);
  return {
    companyId: toNumber(partial.companyId, notice.companyId),
    companyName: String(partial.companyName || notice.companyName || ""),
    concessionName: String(
      partial.concessionName || notice.companyName || "",
    ),
    area: String(partial.area || ""),
    minerals: String(partial.minerals || ""),
    province: String(partial.province || ""),
    district: partial.district ? String(partial.district) : "",
    village: partial.village ? String(partial.village) : "",
    tin: String(partial.tin || notice.tin || ""),
    issueDate,
    dueDate,
    paymentWindowDays: toNumber(
      partial.paymentWindowDays,
      inferPaymentWindowDays(issueDate, dueDate),
    ),
    previewDocumentNumber: partial.previewDocumentNumber
      ? String(partial.previewDocumentNumber)
      : undefined,
    previewIssueDate: partial.previewIssueDate
      ? String(partial.previewIssueDate)
      : issueDate,
    baseAmountLAK: toNumber(partial.baseAmountLAK, notice.amountLAK),
    penaltyLAK: toNumber(partial.penaltyLAK, 0),
    amountLAK: toNumber(partial.amountLAK, notice.amountLAK),
    concession: partial.concession
      ? {
          areaHa: toNumber(partial.concession.areaHa, 0),
          ratePerHaUSD: toNumber(partial.concession.ratePerHaUSD, 0),
          years: toNumber(partial.concession.years, 1),
          customRateUSD:
            partial.concession.customRateUSD == null
              ? null
              : toNumber(partial.concession.customRateUSD, 0),
        }
      : null,
    fund: partial.fund
      ? {
          rows: Array.isArray(partial.fund.rows)
            ? partial.fund.rows.map((row) => ({
                key: String(row.key || ""),
                lo: String(row.lo || ""),
                en: String(row.en || ""),
                lak: toNumber(row.lak, 0),
              }))
            : [],
        }
      : notice.type === "fund"
        ? { rows: [] }
        : null,
  };
}

function mergeFormSnapshot(
  current: BillingNoticeFormSnapshot,
  patch?: Partial<BillingNoticeFormSnapshot> | null,
): BillingNoticeFormSnapshot {
  if (!patch) return current;
  return {
    ...current,
    ...patch,
    concession:
      patch.concession === undefined
        ? current.concession || null
        : patch.concession
          ? {
              ...(current.concession || {
                areaHa: 0,
                ratePerHaUSD: 0,
                years: 1,
                customRateUSD: null,
              }),
              ...patch.concession,
            }
          : null,
    fund:
      patch.fund === undefined
        ? current.fund || null
        : patch.fund
          ? {
              rows: Array.isArray(patch.fund.rows)
                ? patch.fund.rows.map((row) => ({
                    key: String(row.key || ""),
                    lo: String(row.lo || ""),
                    en: String(row.en || ""),
                    lak: toNumber(row.lak, 0),
                  }))
                : current.fund?.rows || [],
            }
          : null,
  };
}

async function ensureBillingNoticeSchema() {
  await pool.query(`
    ALTER TABLE billing_notices
      ADD COLUMN IF NOT EXISTS workflow_status text,
      ADD COLUMN IF NOT EXISTS workflow_steps jsonb,
      ADD COLUMN IF NOT EXISTS current_step_index integer,
      ADD COLUMN IF NOT EXISTS form_snapshot jsonb,
      ADD COLUMN IF NOT EXISTS taxris_tracking_number text,
      ADD COLUMN IF NOT EXISTS taxris_status text,
      ADD COLUMN IF NOT EXISTS taxris_paid_at timestamp with time zone,
      ADD COLUMN IF NOT EXISTS taxris_payment_ref text,
      ADD COLUMN IF NOT EXISTS approval_comment text,
      ADD COLUMN IF NOT EXISTS approved_by text,
      ADD COLUMN IF NOT EXISTS approved_at timestamp with time zone,
      ADD COLUMN IF NOT EXISTS certificate_number text,
      ADD COLUMN IF NOT EXISTS certificate_date date
  `);
}

let _billingNoticeSchemaOk = false;
async function ensureBillingNoticeReady() {
  if (_billingNoticeSchemaOk) return;
  try {
    await ensureBillingNoticeSchema();
    _billingNoticeSchemaOk = true;
  } catch (error) {
    console.error("[notifications] Failed to ensure billing_notices schema:", error);
    // Do not throw — DB may be temporarily unavailable (e.g. tunnel dropped).
    // The next request will retry automatically.
  }
}

function mapNotifRow(row: any) {
  // is_read is now a real boolean in Postgres (post migration). Defend
  // against legacy text values ('true'/'false') by coercing to boolean
  // so the JSON consumer always sees a real boolean field.
  const isReadRaw = row.is_read;
  const isRead =
    typeof isReadRaw === "boolean"
      ? isReadRaw
      : typeof isReadRaw === "string"
        ? isReadRaw.toLowerCase() === "true"
        : Boolean(isReadRaw);
  return {
    id: Number(row.id),
    type: row.type,
    titleLo: row.title_lo,
    titleEn: row.title_en,
    messageLo: row.message_lo,
    messageEn: row.message_en,
    recipientEmail: row.recipient_email,
    recipientRole: row.recipient_role,
    link: row.link,
    actorName: row.actor_name,
    entityId: row.entity_id,
    isRead,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : nowIso(),
  };
}

function mapBillingRow(row: any): BillingNoticeRecord {
  const type = clampNoticeType(row.type);
  const issueDate = toIsoDate(row.issue_date);
  const dueDate = toIsoDate(row.due_date, issueDate);
  const normalizedId = normalizeOfficialDocumentNumber(
    row.id,
    issueDate || row.created_at || nowIso(),
    getBillingNoticeTemplateKey(type),
  );
  const taxrisPaidAt = toIsoTimestamp(row.taxris_paid_at);
  const approvedAt = toIsoTimestamp(row.approved_at);
  const approvalComment = row.approval_comment || null;
  const baseNotice: BillingNoticeRecord = {
    id: normalizedId,
    companyId: toNumber(row.company_id),
    companyName: row.company_name || "",
    tin: row.tin || "",
    email: row.email || "",
    phone: row.phone || "",
    type,
    issueDate,
    dueDate,
    amountLAK: toNumber(row.amount_lak),
    status: clampPaymentStatus(row.status),
    demandDate: toIsoDate(row.demand_date) || null,
    workflowStatus: "issued",
    workflowSteps: [],
    currentStepIndex: 1,
    formSnapshot: getDefaultFormSnapshot({
      companyId: toNumber(row.company_id),
      companyName: row.company_name || "",
      tin: row.tin || "",
      type,
      issueDate,
      dueDate,
      amountLAK: toNumber(row.amount_lak),
      formSnapshot: parseJsonValue<Partial<BillingNoticeFormSnapshot> | null>(
        row.form_snapshot,
        null,
      ),
    }),
    taxrisTrackingNumber: row.taxris_tracking_number || null,
    taxrisStatus:
      row.taxris_status === "paid" || row.taxris_status === "pending"
        ? row.taxris_status
        : null,
    taxrisPaidAt,
    taxrisPaymentRef: row.taxris_payment_ref || null,
    approvalComment,
    approvedBy: row.approved_by || null,
    approvedAt,
    certificateNumber: row.certificate_number
      ? normalizeOfficialDocumentNumber(
          row.certificate_number,
          row.certificate_date || approvedAt || issueDate,
          getBillingCertificateTemplateKey(type),
        )
      : null,
    certificateDate: toIsoDate(row.certificate_date) || null,
  };
  const workflow = normalizeBillingNoticeWorkflow({
    workflowStatus: clampWorkflowStatus(row.workflow_status),
    workflowSteps: normalizeWorkflowSteps(row.workflow_steps),
    currentStepIndex: toNumber(row.current_step_index, 1),
    status: baseNotice.status,
    taxrisTrackingNumber: baseNotice.taxrisTrackingNumber,
    certificateNumber: baseNotice.certificateNumber,
    approvedAt: baseNotice.approvedAt,
    approvalComment: baseNotice.approvalComment,
  });

  return {
    ...baseNotice,
    workflowStatus: workflow.workflowStatus,
    workflowSteps: workflow.workflowSteps,
    currentStepIndex: Number.isInteger(Number(row.current_step_index))
      ? Number(row.current_step_index)
      : workflow.currentStepIndex,
    formSnapshot: {
      ...baseNotice.formSnapshot,
      previewDocumentNumber:
        baseNotice.formSnapshot.previewDocumentNumber || normalizedId,
      previewIssueDate:
        baseNotice.formSnapshot.previewIssueDate || baseNotice.issueDate,
      issueDate: baseNotice.issueDate,
      dueDate: baseNotice.dueDate,
      amountLAK: baseNotice.amountLAK,
    },
  };
}

function mapLogRow(row: any): NotificationLog {
  return {
    id: row.id,
    noticeId: row.notice_id,
    companyId: row.company_id,
    companyName: row.company_name,
    channel: row.channel,
    recipient: row.recipient,
    status: row.status,
    triggeredBy: row.triggered_by,
    sentAt: row.sent_at ? new Date(row.sent_at).toISOString() : nowIso(),
    message: row.message,
  };
}

async function writeBillingNotice(notice: BillingNoticeRecord) {
  await pool.query(
    `UPDATE billing_notices
     SET company_id = $2,
         company_name = $3,
         tin = $4,
         email = $5,
         phone = $6,
         type = $7,
         issue_date = $8,
         due_date = $9,
         amount_lak = $10,
         status = $11,
         demand_date = $12,
         workflow_status = $13,
         workflow_steps = $14::jsonb,
         current_step_index = $15,
         form_snapshot = $16::jsonb,
         taxris_tracking_number = $17,
         taxris_status = $18,
         taxris_paid_at = $19,
         taxris_payment_ref = $20,
         approval_comment = $21,
         approved_by = $22,
         approved_at = $23,
         certificate_number = $24,
         certificate_date = $25
     WHERE id = $1`,
    [
      notice.id,
      notice.companyId,
      notice.companyName,
      notice.tin,
      notice.email,
      notice.phone,
      notice.type,
      notice.issueDate,
      notice.dueDate,
      Math.round(notice.amountLAK),
      notice.status,
      notice.demandDate,
      notice.workflowStatus,
      JSON.stringify(notice.workflowSteps || []),
      notice.currentStepIndex,
      JSON.stringify(notice.formSnapshot || {}),
      notice.taxrisTrackingNumber || null,
      notice.taxrisStatus || null,
      notice.taxrisPaidAt || null,
      notice.taxrisPaymentRef || null,
      notice.approvalComment || null,
      notice.approvedBy || null,
      notice.approvedAt || null,
      notice.certificateNumber || null,
      notice.certificateDate || null,
    ],
  );
}

async function getBillingNoticeById(
  id: string,
): Promise<BillingNoticeRecord | null> {
  const { rows } = await pool.query(
    `SELECT * FROM billing_notices WHERE id = $1 LIMIT 1`,
    [id],
  );
  return rows[0] ? mapBillingRow(rows[0]) : null;
}

// ── Generic App Notifications ────────────────────────────────────────────────

router.get("/notifications", async (req, res) => {
  try {
    const { unread } = req.query as Record<string, string>;
    const rows = await getVisibleNotificationRows(req, {
      unreadOnly: unread === "true",
      limit: NOTIFICATION_RESPONSE_LIMIT,
    });
    res.json(rows.map(mapNotifRow));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/notifications", async (req, res) => {
  try {
    const body = req.body;
    const recipientEmail = normalizeEmail(body.recipientEmail) || null;
    let recipientRole = String(body.recipientRole ?? "").trim() || null;
    if (!body.type || !body.titleLo || !body.titleEn) {
      res.status(400).json({ error: "type, titleLo and titleEn required" });
      return;
    }
    if (isCompanyScopedActor(req)) {
      if (recipientEmail) {
        res.status(403).json({
          error: "Forbidden — company users cannot target user inboxes directly",
        });
        return;
      }
      if (!recipientRole && body.type === "calculation_created") {
        recipientRole = "approver";
      }
      if (canonicalRoleId(recipientRole) !== "approver") {
        res.status(403).json({
          error: "Forbidden — company users can only notify approvers",
        });
        return;
      }
    }
    if (!recipientEmail && !recipientRole) {
      res.status(400).json({
        error: "recipientEmail or recipientRole required",
      });
      return;
    }
    // Let Postgres assign the id via the sequence — never compute it from
    // MAX(id)+1 (that races and silently loses notifications under load).
    // RETURNING id gives us the assigned id for the follow-up SELECT.
    const inserted = await pool.query(
      `INSERT INTO notifications
        (type, title_lo, title_en, message_lo, message_en,
         recipient_email, recipient_role, link, actor_name, entity_id, is_read, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, false, NOW())
       RETURNING id`,
      [
        body.type,
        body.titleLo,
        body.titleEn,
        body.messageLo,
        body.messageEn,
        recipientEmail,
        recipientRole,
        body.link || null,
        body.actorName || req.user?.email || null,
        body.entityId || null,
      ],
    );
    const newId = inserted.rows[0].id;
    const { rows } = await pool.query(`SELECT * FROM notifications WHERE id = $1`, [
      newId,
    ]);
    res.status(201).json(mapNotifRow(rows[0]));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.patch("/notifications/:id/read", async (req, res) => {
  try {
    // Ownership check: notification must be addressed to this user's
    // email or role. The schema has no recipient_user_id; we use the
    // existing recipient_email / recipient_role fields. Rows with
    // both NULL are broadcast-style and editable by any authed user.
    const { rows } = await pool.query(
      `SELECT recipient_email, recipient_role FROM notifications WHERE id = $1 LIMIT 1`,
      [req.params.id],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: "Notification not found" });
      return;
    }
    const row = rows[0];
    if (!canAccessNotificationRow(row, req)) {
      res.status(403).json({ error: "Forbidden — not your notification" });
      return;
    }
    await pool.query(`UPDATE notifications SET is_read = true WHERE id = $1`, [
      req.params.id,
    ]);
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/notifications/read-all", async (req, res) => {
  try {
    const rows = await getVisibleNotificationRows(req, {
      unreadOnly: true,
      limit: NOTIFICATION_QUERY_SCAN_LIMIT,
    });
    const ids = rows.map((row) => Number(row.id)).filter(Number.isFinite);
    if (ids.length > 0) {
      await pool.query(
        `UPDATE notifications SET is_read = true WHERE id = ANY($1::int[])`,
        [ids],
      );
    }
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/notifications/:id", async (req, res) => {
  try {
    // Ownership check — same rule as PATCH /:id/read above.
    const { rows } = await pool.query(
      `SELECT recipient_email, recipient_role FROM notifications WHERE id = $1 LIMIT 1`,
      [req.params.id],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: "Notification not found" });
      return;
    }
    const row = rows[0];
    if (!canAccessNotificationRow(row, req)) {
      res.status(403).json({ error: "Forbidden — not your notification" });
      return;
    }
    const result = await pool.query(`DELETE FROM notifications WHERE id = $1`, [
      req.params.id,
    ]);
    res.json({ success: true, deleted: result.rowCount });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Notification Logs ─────────────────────────────────────────────────────────

router.get("/notifications/logs", async (req, res) => {
  try {
    const companyScope = await resolveBillingCompanyScope(req, res);
    if (companyScope === undefined) return;
    const { companyId, channel, from, to, triggeredBy, limit } = req.query as Record<
      string,
      string
    >;
    let sql = `SELECT * FROM notification_logs WHERE 1=1`;
    const params: any[] = [];
    let i = 1;
    if (companyScope != null) {
      sql += ` AND company_id = $${i++}`;
      params.push(companyScope);
    } else if (companyId) {
      sql += ` AND company_id = $${i++}`;
      params.push(Number(companyId));
    }
    if (channel && channel !== "all") {
      sql += ` AND channel = $${i++}`;
      params.push(channel);
    }
    if (triggeredBy && triggeredBy !== "all") {
      sql += ` AND triggered_by = $${i++}`;
      params.push(triggeredBy);
    }
    if (from) {
      sql += ` AND sent_at >= $${i++}`;
      params.push(from);
    }
    if (to) {
      sql += ` AND sent_at <= $${i++}`;
      params.push(`${to}T23:59:59`);
    }
    const take = Math.min(parseInt(limit || "200", 10), 500);
    sql += ` ORDER BY sent_at DESC LIMIT ${take}`;
    const { rows } = await pool.query(sql, params);
    res.json(rows.map(mapLogRow));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Billing Notices ───────────────────────────────────────────────────────────

router.get("/notifications/billing-notices", async (req, res) => {
  try {
    await ensureBillingNoticeReady();
    const companyScope = await resolveBillingCompanyScope(req, res);
    if (companyScope === undefined) return;
    const { companyId } = req.query as Record<string, string>;
    let sql = `SELECT * FROM billing_notices ORDER BY created_at DESC NULLS LAST, id DESC`;
    const params: any[] = [];
    if (companyScope != null) {
      sql = `SELECT * FROM billing_notices WHERE company_id = $1 ORDER BY created_at DESC NULLS LAST, id DESC`;
      params.push(companyScope);
    } else if (companyId) {
      sql = `SELECT * FROM billing_notices WHERE company_id = $1 ORDER BY created_at DESC NULLS LAST, id DESC`;
      params.push(Number(companyId));
    }
    const { rows } = await pool.query(sql, params);
    res.json(rows.map(mapBillingRow));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/notifications/billing-notices", async (req, res) => {
  try {
    await ensureBillingNoticeReady();
    if (!requireInternalNotificationAccess(req, res)) return;
    const body = (req.body || {}) as Partial<BillingNoticeRecord>;
    if (!body.companyId) {
      res.status(400).json({ error: "companyId required" });
      return;
    }

    const type = clampNoticeType(body.type);
    const issueDate = toIsoDate(body.issueDate, nowIso().slice(0, 10));
    const dueDate = toIsoDate(body.dueDate, issueDate);
    const status = clampPaymentStatus(body.status);
    const tentativeId = body.id
      ? normalizeOfficialDocumentNumber(
          body.id,
          issueDate,
          getBillingNoticeTemplateKey(type),
        )
      : await generateNextBillingNoticeId(type, issueDate);
    const existing = await getBillingNoticeById(tentativeId);
    const noticeId = existing
      ? await generateNextBillingNoticeId(type, issueDate)
      : tentativeId;
    const workflow = normalizeBillingNoticeWorkflow({
      workflowStatus: body.workflowStatus,
      workflowSteps: normalizeWorkflowSteps(body.workflowSteps),
      currentStepIndex: toNumber(body.currentStepIndex, 1),
      status,
      taxrisTrackingNumber: body.taxrisTrackingNumber || null,
      certificateNumber: body.certificateNumber || null,
      approvedAt: body.approvedAt || null,
      approvalComment: body.approvalComment || null,
    });
    const formSnapshot = mergeFormSnapshot(
      getDefaultFormSnapshot({
        companyId: Number(body.companyId),
        companyName: body.companyName || "",
        tin: body.tin || "",
        type,
        issueDate,
        dueDate,
        amountLAK: toNumber(body.amountLAK),
        formSnapshot: body.formSnapshot || null,
      }),
      body.formSnapshot || null,
    );

    const notice: BillingNoticeRecord = {
      id: noticeId,
      companyId: Number(body.companyId),
      companyName: body.companyName || "",
      tin: body.tin || "",
      email: body.email || "",
      phone: body.phone || "",
      type,
      issueDate,
      dueDate,
      amountLAK: Math.round(toNumber(body.amountLAK)),
      status,
      demandDate: toIsoDate(body.demandDate) || null,
      workflowStatus: workflow.workflowStatus,
      workflowSteps: workflow.workflowSteps,
      currentStepIndex: workflow.currentStepIndex,
      formSnapshot: {
        ...formSnapshot,
        previewDocumentNumber: noticeId,
        previewIssueDate: issueDate,
        issueDate,
        dueDate,
        amountLAK: Math.round(toNumber(body.amountLAK)),
      },
      taxrisTrackingNumber: body.taxrisTrackingNumber || null,
      taxrisStatus:
        body.taxrisStatus === "paid" || body.taxrisStatus === "pending"
          ? body.taxrisStatus
          : null,
      taxrisPaidAt: toIsoTimestamp(body.taxrisPaidAt) || null,
      taxrisPaymentRef: body.taxrisPaymentRef || null,
      approvalComment: body.approvalComment || null,
      approvedBy: body.approvedBy || null,
      approvedAt: toIsoTimestamp(body.approvedAt) || null,
      certificateNumber: body.certificateNumber || null,
      certificateDate: toIsoDate(body.certificateDate) || null,
    };

    await pool.query(
      `INSERT INTO billing_notices
        (id, company_id, company_name, tin, email, phone, type, issue_date, due_date,
         amount_lak, status, demand_date, workflow_status, workflow_steps, current_step_index,
         form_snapshot, taxris_tracking_number, taxris_status, taxris_paid_at, taxris_payment_ref,
         approval_comment, approved_by, approved_at, certificate_number, certificate_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15,$16::jsonb,$17,$18,$19,$20,$21,$22,$23,$24,$25)`,
      [
        notice.id,
        notice.companyId,
        notice.companyName,
        notice.tin,
        notice.email,
        notice.phone,
        notice.type,
        notice.issueDate,
        notice.dueDate,
        notice.amountLAK,
        notice.status,
        notice.demandDate,
        notice.workflowStatus,
        JSON.stringify(notice.workflowSteps || []),
        notice.currentStepIndex,
        JSON.stringify(notice.formSnapshot || {}),
        notice.taxrisTrackingNumber || null,
        notice.taxrisStatus || null,
        notice.taxrisPaidAt || null,
        notice.taxrisPaymentRef || null,
        notice.approvalComment || null,
        notice.approvedBy || null,
        notice.approvedAt || null,
        notice.certificateNumber || null,
        notice.certificateDate || null,
      ],
    );

    const emailMsg = `[MTS] ໃບແຈ້ງ ${notice.id} — ຈຳນວນ ${(notice.amountLAK / 1e9).toFixed(3)} ຕື້₭ — ກຳນົດຊຳລະ: ${notice.dueDate}`;
    const emailStatus = simulateSend("email", notice.email, emailMsg);
    const logEntry = await addLog({
      noticeId: notice.id!,
      companyId: notice.companyId,
      companyName: notice.companyName,
      channel: "email",
      recipient: notice.email || "-",
      status: emailStatus,
      triggeredBy: "system",
      message: emailMsg,
    });
    res.status(201).json({ notice, emailStatus, log: logEntry });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.patch("/notifications/billing-notices/:id", async (req, res) => {
  try {
    await ensureBillingNoticeReady();
    if (!requireInternalNotificationAccess(req, res)) return;
    const current = await getBillingNoticeById(req.params.id);
    if (!current || !current.id) {
      res.status(404).json({ error: "Notice not found" });
      return;
    }

    const body = (req.body || {}) as Partial<BillingNoticeRecord>;
    const type = body.type ? clampNoticeType(body.type) : current.type;
    const issueDate = toIsoDate(body.issueDate, current.issueDate);
    const dueDate = toIsoDate(body.dueDate, current.dueDate);
    const status =
      body.status === undefined ? current.status : clampPaymentStatus(body.status);
    const formSnapshot = mergeFormSnapshot(
      current.formSnapshot,
      body.formSnapshot || null,
    );
    const taxrisTrackingNumber =
      body.taxrisTrackingNumber === undefined
        ? current.taxrisTrackingNumber || null
        : body.taxrisTrackingNumber || null;
    const taxrisStatus =
      body.taxrisStatus === undefined
        ? current.taxrisStatus || null
        : body.taxrisStatus === "paid" || body.taxrisStatus === "pending"
          ? body.taxrisStatus
          : null;
    const approvedAt =
      toIsoTimestamp(body.approvedAt) ||
      (body.workflowStatus === "approved" && !current.approvedAt
        ? nowIso()
        : current.approvedAt || null);
    const approvalComment =
      body.approvalComment === undefined
        ? current.approvalComment || null
        : body.approvalComment || null;
    const workflow = normalizeBillingNoticeWorkflow({
      workflowStatus: body.workflowStatus || current.workflowStatus,
      workflowSteps:
        body.workflowSteps !== undefined
          ? normalizeWorkflowSteps(body.workflowSteps)
          : current.workflowSteps,
      currentStepIndex:
        body.currentStepIndex === undefined
          ? current.currentStepIndex
          : toNumber(body.currentStepIndex, current.currentStepIndex),
      status,
      taxrisTrackingNumber,
      certificateNumber:
        body.certificateNumber === undefined
          ? current.certificateNumber || null
          : body.certificateNumber || null,
      approvedAt,
      approvalComment,
    });

    let certificateDate =
      body.certificateDate === undefined
        ? current.certificateDate || null
        : toIsoDate(body.certificateDate) || null;
    let certificateNumber =
      body.certificateNumber === undefined
        ? current.certificateNumber || null
        : body.certificateNumber || null;

    if (workflow.workflowStatus === "approved") {
      certificateDate = certificateDate || toIsoDate(approvedAt, issueDate);
      certificateNumber =
        certificateNumber ||
        (await generateNextBillingCertificateId(type, certificateDate));
    }

    const next: BillingNoticeRecord = {
      ...current,
      companyId:
        body.companyId === undefined ? current.companyId : Number(body.companyId),
      companyName:
        body.companyName === undefined ? current.companyName : body.companyName || "",
      tin: body.tin === undefined ? current.tin : body.tin || "",
      email: body.email === undefined ? current.email : body.email || "",
      phone: body.phone === undefined ? current.phone : body.phone || "",
      type,
      issueDate,
      dueDate,
      amountLAK:
        body.amountLAK === undefined
          ? current.amountLAK
          : Math.round(toNumber(body.amountLAK)),
      status,
      demandDate:
        body.demandDate === undefined
          ? current.demandDate
          : toIsoDate(body.demandDate) || null,
      workflowStatus: workflow.workflowStatus,
      workflowSteps: workflow.workflowSteps,
      currentStepIndex: workflow.currentStepIndex,
      formSnapshot: {
        ...formSnapshot,
        companyId:
          body.companyId === undefined ? current.companyId : Number(body.companyId),
        companyName:
          body.companyName === undefined ? current.companyName : body.companyName || "",
        tin: body.tin === undefined ? current.tin : body.tin || "",
        issueDate,
        dueDate,
        amountLAK:
          body.amountLAK === undefined
            ? current.amountLAK
            : Math.round(toNumber(body.amountLAK)),
        previewDocumentNumber: current.id,
        previewIssueDate: issueDate,
      },
      taxrisTrackingNumber,
      taxrisStatus,
      taxrisPaidAt:
        body.taxrisPaidAt === undefined
          ? current.taxrisPaidAt || null
          : toIsoTimestamp(body.taxrisPaidAt) || null,
      taxrisPaymentRef:
        body.taxrisPaymentRef === undefined
          ? current.taxrisPaymentRef || null
          : body.taxrisPaymentRef || null,
      approvalComment,
      approvedBy:
        body.approvedBy === undefined
          ? current.approvedBy || (workflow.workflowStatus === "approved" ? DEFAULT_APPROVER : null)
          : body.approvedBy || null,
      approvedAt,
      certificateNumber,
      certificateDate,
    };

    await writeBillingNotice(next);
    res.json({ notice: next });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/notifications/resend", async (req, res) => {
  try {
    await ensureBillingNoticeReady();
    if (!requireInternalNotificationAccess(req, res)) return;
    const { noticeId, channel, staffName } = req.body as {
      noticeId: string;
      channel: "email" | "sms" | "both";
      staffName?: string;
    };
    if (!noticeId) {
      res.status(400).json({ error: "noticeId required" });
      return;
    }

    const notice = await getBillingNoticeById(noticeId);
    if (!notice || !notice.id) {
      res.status(404).json({ error: "Notice not found" });
      return;
    }

    const results: NotificationLog[] = [];
    const msg = `[MTS REMINDER] ໃບແຈ້ງ ${notice.id} ຄົບກຳນົດ ${notice.dueDate} — ${(notice.amountLAK / 1e9).toFixed(3)} ຕື້₭ — ກະລຸນາຊຳລະ`;

    if (channel === "email" || channel === "both") {
      const status = simulateSend("email", notice.email, msg);
      results.push(
        await addLog({
          noticeId,
          companyId: notice.companyId,
          companyName: notice.companyName,
          channel: "email",
          recipient: notice.email || "-",
          status,
          triggeredBy: staffName ? "manual" : "manual",
          message: msg,
        }),
      );
    }
    if (channel === "sms" || channel === "both") {
      const status = simulateSend("sms", notice.phone, msg);
      results.push(
        await addLog({
          noticeId,
          companyId: notice.companyId,
          companyName: notice.companyName,
          channel: "sms",
          recipient: notice.phone || "-",
          status,
          triggeredBy: "manual",
          message: msg,
        }),
      );
    }
    res.json({ sent: results.length, logs: results });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.post("/notifications/run-check", async (req, res) => {
  try {
    if (!requireInternalNotificationAccess(req, res)) return;
    const result = await runDueDateCheck();
    res.json(result);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.get("/notifications/stats", async (req, res) => {
  try {
    await ensureBillingNoticeReady();
    if (!requireInternalNotificationAccess(req, res)) return;
    const [logsRes, noticesRes] = await Promise.all([
      pool.query(
        `SELECT channel, status, COUNT(*) as cnt FROM notification_logs GROUP BY channel, status`,
      ),
      pool.query(`SELECT status, COUNT(*) as cnt FROM billing_notices GROUP BY status`),
    ]);
    let emailSent = 0;
    let smsSent = 0;
    let failed = 0;
    let total = 0;
    for (const r of logsRes.rows) {
      total += Number(r.cnt);
      if (r.channel === "email" && r.status === "sent") emailSent += Number(r.cnt);
      if (r.channel === "sms" && r.status === "sent") smsSent += Number(r.cnt);
      if (r.status === "failed") failed += Number(r.cnt);
    }
    let pending = 0;
    for (const r of noticesRes.rows) {
      if (r.status === "pending") pending += Number(r.cnt);
    }
    res.json({ total, emailSent, smsSent, failed, pendingNotices: pending });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ── Core: Due-date checker ────────────────────────────────────────────────────

export async function runDueDateCheck(): Promise<{
  checked: number;
  smsTriggered: number;
  logs: NotificationLog[];
}> {
  await ensureBillingNoticeReady();
  const { rows } = await pool.query(
    `SELECT * FROM billing_notices WHERE status = 'pending'`,
  );
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const triggered: NotificationLog[] = [];

  for (const row of rows) {
    const notice = mapBillingRow(row);
    if (!notice.id) {
      continue;
    }
    const due = new Date(notice.dueDate);
    due.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((due.getTime() - today.getTime()) / 86400000);
    if (diffDays <= 3 && diffDays >= 0) {
      const msg = `[MTS SMS] ໃບແຈ້ງ ${notice.id} ຈະຄົບກຳນົດໃນ ${diffDays} ວັນ (${notice.dueDate}) — ${(notice.amountLAK / 1e9).toFixed(3)} ຕື້₭`;
      const status = simulateSend("sms", notice.phone, msg);
      triggered.push(
        await addLog({
          noticeId: notice.id,
          companyId: notice.companyId,
          companyName: notice.companyName,
          channel: "sms",
          recipient: notice.phone || "-",
          status,
          triggeredBy: "auto",
          message: msg,
        }),
      );
    }
  }
  return { checked: rows.length, smsTriggered: triggered.length, logs: triggered };
}

export default router;

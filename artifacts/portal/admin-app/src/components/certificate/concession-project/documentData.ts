import type { BillingNoticeRecord } from "@admin/lib/billingNoticeStore";
import {
  getBillingNoticeDocumentNumber,
  getSpdCertificateDocumentNumber,
} from "@admin/lib/documentNumber";

type NoticeLike = Partial<BillingNoticeRecord> & {
  notice?: Partial<BillingNoticeRecord> | null;
  formSnapshot?: BillingNoticeRecord["formSnapshot"] | null;
  noticeNumber?: string | null;
  noticeDate?: string | null;
  certificateNumber?: string | null;
  certificateDate?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  taxrisTrackingNumber?: string | null;
  taxrisPaymentRef?: string | null;
  companyName?: string | null;
  nameLao?: string | null;
  concessionName?: string | null;
  province?: string | null;
  district?: string | null;
  village?: string | null;
  minerals?: string | string[] | null;
  area?: string | null;
};

function toNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeString(value: unknown, fallback = "—"): string {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  return fallback;
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toISOString().slice(0, 10);
}

function formatLak(value: number): string {
  return `${Math.round(value).toLocaleString("en-US")} ₭`;
}

function formatMillionLak(value: number): string {
  return `${(value / 1_000_000).toFixed(3)} ລ້ານ₭`;
}

function formatBillionLak(value: number): string {
  return `${(value / 1_000_000_000).toFixed(3)} ຕື້₭`;
}

function formatUsd(value: number): string {
  return `${(value / 21_000).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })} USD`;
}

function formatMinerals(value: unknown): string {
  if (Array.isArray(value)) {
    return value.filter(Boolean).join(", ") || "—";
  }
  return normalizeString(value);
}

export function getNoticeDocumentData(project?: NoticeLike | null) {
  const notice = (project?.notice || project || {}) as NoticeLike;
  const type = notice.type === "fund" ? "fund" : "concession";
  const snapshot =
    notice.formSnapshot ||
    project?.formSnapshot ||
    ({
      companyId: toNumber(notice.companyId, 0),
      companyName: notice.companyName || notice.nameLao || "",
      concessionName: notice.concessionName || notice.companyName || notice.nameLao || "",
      area: notice.area || "",
      minerals: formatMinerals(notice.minerals),
      province: notice.province || "",
      district: notice.district || "",
      village: notice.village || "",
      tin: notice.tin || "",
      issueDate: notice.issueDate || project?.noticeDate || "",
      dueDate: notice.dueDate || "",
      paymentWindowDays: 15,
      previewDocumentNumber: notice.id || project?.noticeNumber || "",
      previewIssueDate: notice.issueDate || project?.noticeDate || "",
      baseAmountLAK: toNumber(notice.amountLAK, 0),
      penaltyLAK: 0,
      amountLAK: toNumber(notice.amountLAK, 0),
      concession: null,
      fund: type === "fund" ? { rows: [] } : null,
    } satisfies BillingNoticeRecord["formSnapshot"]);
  const noticeDate = notice.issueDate || project?.noticeDate || snapshot.issueDate;
  const noticeNumber = getBillingNoticeDocumentNumber({
    id: notice.id || project?.noticeNumber || snapshot.previewDocumentNumber,
    issueDate: noticeDate,
    type,
  });
  const certificateDate =
    notice.certificateDate ||
    project?.certificateDate ||
    notice.approvedAt ||
    project?.approvedAt ||
    noticeDate;
  const certificateNumber = getSpdCertificateDocumentNumber({
    certificateNumber:
      notice.certificateNumber || project?.certificateNumber || undefined,
    certificateDate,
    noticeNumber,
    noticeDate,
    type,
  });
  const areaHa =
    snapshot.concession?.areaHa || toNumber(snapshot.area?.replace(/,/g, ""), 0);
  const fundRows = (snapshot.fund?.rows || []).filter((row) => row.lak > 0);

  return {
    type,
    companyName: normalizeString(snapshot.companyName || notice.companyName || notice.nameLao),
    concessionName: normalizeString(snapshot.concessionName || notice.concessionName || notice.companyName || notice.nameLao),
    province: normalizeString(snapshot.province || notice.province),
    district: normalizeString(snapshot.district || notice.district),
    village: normalizeString(snapshot.village || notice.village),
    minerals: formatMinerals(snapshot.minerals || notice.minerals),
    tin: normalizeString(snapshot.tin || notice.tin),
    issueDate: formatDate(noticeDate),
    dueDate: formatDate(snapshot.dueDate || notice.dueDate),
    certificateDate: formatDate(certificateDate),
    noticeNumber: noticeNumber || "—",
    certificateNumber: certificateNumber || "—",
    paymentWindowDays: toNumber(snapshot.paymentWindowDays, 15),
    amountLAK: toNumber(snapshot.amountLAK, toNumber(notice.amountLAK, 0)),
    baseAmountLAK: toNumber(snapshot.baseAmountLAK, toNumber(notice.amountLAK, 0)),
    penaltyLAK: toNumber(snapshot.penaltyLAK, 0),
    areaText: normalizeString(snapshot.area),
    areaHa,
    ratePerHaUSD: toNumber(snapshot.concession?.ratePerHaUSD, 0),
    years: toNumber(snapshot.concession?.years, 1),
    customRateUSD: snapshot.concession?.customRateUSD ?? null,
    fundRows,
    taxrisTrackingNumber:
      notice.taxrisTrackingNumber || project?.taxrisTrackingNumber || "—",
    taxrisPaymentRef:
      notice.taxrisPaymentRef || project?.taxrisPaymentRef || "—",
    approvedBy: normalizeString(
      notice.approvedBy || project?.approvedBy,
      "—",
    ),
    approvedAt: formatDate(notice.approvedAt || project?.approvedAt || null),
    approvalComment: normalizeString(
      notice.approvalComment || project?.approvalComment,
      "—",
    ),
    formatLak,
    formatMillionLak,
    formatBillionLak,
    formatUsd,
  };
}

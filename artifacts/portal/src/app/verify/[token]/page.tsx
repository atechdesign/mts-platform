import type { Metadata } from "next";
import BackButton from "./BackButton";

/**
 * PUBLIC document verification page (no login).
 *
 * Reached by scanning a document QR (URL embeds an HMAC-signed token) or by
 * redirect from the landing-page number search. Server-rendered: fetches the
 * public verify endpoint in mts-api-v3 and renders the document portal-native
 * (mobile-first) with an official government masthead + authenticity seal so a
 * citizen can trust it is a genuine, live-verified MTS document. Read only.
 */

export const metadata: Metadata = {
  title: "ກວດສອບເອກະສານ · MTS",
  robots: { index: false, follow: false },
};

const API_BASE = process.env.MTS_API_URL || "http://localhost:5001";

const LAO_FONT =
  "'Noto Sans Lao','Phetsarath OT','Saysettha OT',system-ui,sans-serif";

// Brand — matches the MTS mark (mts-logo.png) + portal landing palette.
const BRAND = "#2C277F"; // deep indigo — primary
const BRAND_SOFT = "#eef1fb";

type VerifyResult = {
  ok: true;
  docType: "cal" | "sales" | "taxris" | "cer" | "mov" | "manifest";
  kind: "calculation" | "permit" | "transport_manifest";
  title: string;
  code: string | null;
  token: string;
  document: Record<string, unknown>;
};

// Distinguish the API's failure modes so the UI can explain each honestly
// instead of collapsing 429 / 404 / 500 into one misleading "not found".
type FetchOutcome =
  | { status: "ok"; result: VerifyResult }
  | { status: "notfound" }
  | { status: "ratelimited" }
  | { status: "error" };

async function getVerification(token: string): Promise<FetchOutcome> {
  try {
    const res = await fetch(
      `${API_BASE}/api/public/verify/${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
    if (res.status === 429) return { status: "ratelimited" };
    if (res.status === 404) return { status: "notfound" };
    if (!res.ok) return { status: "error" };
    const data = await res.json();
    return data?.ok
      ? { status: "ok", result: data as VerifyResult }
      : { status: "notfound" };
  } catch {
    return { status: "error" };
  }
}

// Timestamp of this verification (each scan re-checks live), Vientiane time.
function verifiedAtLabel(): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Vientiane",
    }).format(new Date());
  } catch {
    return "";
  }
}

// A short, human-shareable reference derived from the signed token.
function verifyRef(token: string): string {
  const core = token.split(".")[0] || token;
  return core.replace(/[^A-Za-z0-9]/g, "").slice(0, 10).toUpperCase() || "—";
}

// ── formatting helpers ──────────────────────────────────────────────────────
function num(v: unknown): number {
  const n = Number(String(v ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}
function money(v: unknown): string {
  return `$${num(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function int(v: unknown): string {
  return num(v).toLocaleString("en-US");
}
function str(v: unknown): string {
  const s = String(v ?? "").trim();
  return s || "—";
}

// Lao labels for raw status enums (movement permits + calculations) so the
// public page never shows internal codes like "in_transit".
const STATUS_LABELS: Record<string, string> = {
  // movement permit
  pending_review: "ລໍຖ້າກວດສອບ",
  pending_permit: "ລໍຖ້າອອກໃບອະນຸຍາດ",
  in_transit: "ກຳລັງເຄື່ອນຍ້າຍ",
  at_wim: "ກຳລັງຊັ່ງນ້ຳໜັກ",
  arrived: "ຮອດດ່ານກວດ",
  arrived_checkpoint: "ຮອດດ່ານກວດ",
  checkpoint: "ຢູ່ດ່ານກວດ",
  closed: "ປິດ Manifest ແລ້ວ",
  completed: "ສຳເລັດ",
  exported: "ສົ່ງອອກແລ້ວ",
  hold: "ພັກລໍຖ້າກວດສອບ",
  failed: "ກວດບໍ່ຜ່ານ",
  // calculation
  draft: "ຮ່າງ",
  pending: "ລໍຖ້າກວດສອບ",
  pending_director: "ລໍຖ້າຫົວໜ້າອະນຸມັດ",
  pending_payment: "ລໍຖ້າຊຳລະ",
  pending_commitment_approval: "ລໍຖ້າອະນຸມັດພັນທະ",
  approved: "ອະນຸມັດແລ້ວ",
  // shared
  rejected: "ປະຕິເສດ",
  cancelled: "ຍົກເລີກ",
};

// Status pill tone (background / text / dot) grouped by meaning.
function statusTone(status: string): { bg: string; text: string; dot: string } {
  if (["approved", "completed", "exported", "closed"].includes(status))
    return { bg: "#ecfdf5", text: "#047857", dot: "#10b981" }; // done — green
  if (["in_transit", "arrived", "arrived_checkpoint", "checkpoint", "at_wim", "pending_permit"].includes(status))
    return { bg: "#eff6ff", text: "#1d4ed8", dot: "#3b82f6" }; // in progress — blue
  if (["rejected", "cancelled", "failed"].includes(status))
    return { bg: "#fef2f2", text: "#b91c1c", dot: "#ef4444" }; // stopped — red
  return { bg: "#fffbeb", text: "#b45309", dot: "#f59e0b" }; // waiting — amber
}

// ── page ────────────────────────────────────────────────────────────────────
export default async function VerifyPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const outcome = await getVerification(token);

  return (
    <main
      style={{ fontFamily: LAO_FONT }}
      className="min-h-screen bg-[#f5f6fb] pb-14 text-[#0f172a]"
    >
      <OfficialMasthead />

      <div className="mx-auto w-full max-w-2xl px-4 sm:px-5">
        <div className="mt-4 mb-3">
          <BackButton />
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#e6e8f2] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06),0_10px_30px_-12px_rgba(44,39,127,0.18)]">
          {outcome.status === "ok" ? (
            <ValidDocument result={outcome.result} token={token} />
          ) : (
            <ErrorState reason={outcome.status} />
          )}
        </div>

        <OfficialFooter />
      </div>
    </main>
  );
}

// ── official government masthead ─────────────────────────────────────────────
function OfficialMasthead() {
  return (
    <header className="border-b border-[#e6e8f2] bg-white">
      {/* national-tone accent bar */}
      <div className="h-1 w-full bg-gradient-to-r from-[#2C277F] via-[#4338ca] to-[#F59E0B]" />
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/lao-emblem.webp"
            alt="ຕາປະທັບ ສປປ ລາວ"
            className="h-11 w-11 shrink-0 object-contain"
          />
          <div className="leading-tight">
            <p className="text-[10px] font-medium tracking-wide text-[#64748b]">
              ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
            </p>
            <p className="text-sm font-bold" style={{ color: BRAND }}>
              ກະຊວງການເງິນ
            </p>
            <p className="text-[10px] text-[#94a3b8]">Ministry of Finance</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/mts-logo.png"
            alt="MTS"
            className="h-9 w-9 shrink-0"
          />
          <div className="hidden leading-tight sm:block">
            <p className="text-sm font-bold" style={{ color: BRAND }}>
              MTS
            </p>
            <p className="text-[10px] text-[#94a3b8]">ລະບົບຕິດຕາມແຮ່ທາດ</p>
          </div>
        </div>
      </div>
    </header>
  );
}

// ── verified seal (official-looking authenticity mark) ───────────────────────
function VerifiedSeal() {
  return (
    <span className="relative flex size-20 items-center justify-center">
      {/* double ring — evokes an official stamp */}
      <span className="absolute inset-0 rounded-full border-2 border-[#a7f3d0]" />
      <span className="absolute inset-[6px] rounded-full border border-dashed border-[#6ee7b7]" />
      <span className="flex size-12 items-center justify-center rounded-full bg-[#10b981] shadow-[0_6px_16px_-4px_rgba(16,185,129,0.6)]">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="size-7"
          aria-hidden
        >
          <path
            d="M12 2.5l7 3v5.2c0 4.3-2.9 7.6-7 8.8-4.1-1.2-7-4.5-7-8.8V5.5l7-3z"
            fill="#fff"
            fillOpacity="0.18"
            stroke="#fff"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 12.2l2.4 2.4 4.6-5"
            stroke="#fff"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </span>
  );
}

// ── valid document ──────────────────────────────────────────────────────────
function ValidDocument({
  result,
  token,
}: {
  result: VerifyResult;
  token: string;
}) {
  const { title, code, docType, document: doc } = result;
  const statusLabel =
    STATUS_LABELS[String(doc.status ?? "")] ?? str(doc.statusLabel ?? doc.status);
  const tone = statusTone(String(doc.status ?? ""));
  const verifiedAt = verifiedAtLabel();

  return (
    <div>
      {/* Authenticity hero */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#f0fdf7] to-white px-6 pt-8 pb-6 text-center">
        {/* faint watermark seal */}
        <svg
          viewBox="0 0 24 24"
          aria-hidden
          className="pointer-events-none absolute -right-6 -top-6 size-40 text-[#10b981] opacity-[0.05]"
          fill="currentColor"
        >
          <path d="M12 2l8 3.5v6c0 5-3.4 8.7-8 10-4.6-1.3-8-5-8-10v-6L12 2z" />
        </svg>
        <div className="flex flex-col items-center">
          <VerifiedSeal />
          <h1 className="mt-4 text-xl font-bold text-[#047857]">
            ເອກະສານນີ້ຖືກຕ້ອງ
          </h1>
          <p className="mt-1 text-sm font-medium text-[#059669]">
            Verified authentic · ອອກໂດຍລະບົບ MTS
          </p>
          {verifiedAt ? (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[11px] font-medium text-[#0f766e] ring-1 ring-[#a7f3d0]">
              <span
                className="size-1.5 animate-pulse rounded-full bg-[#10b981]"
                aria-hidden
              />
              ກວດສອບກັບຖານຂໍ້ມູນໂດຍກົງ · {verifiedAt} (ວຽງຈັນ)
            </p>
          ) : null}
        </div>
      </div>

      {/* Title + code */}
      <div className="border-y border-[#eef2f6] bg-[#fafbff] px-6 py-6 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
          ປະເພດເອກະສານ
        </p>
        <h2 className="mt-1.5 text-xl font-bold leading-snug text-[#0f172a]">
          {title}
        </h2>
        <div className="mt-4 flex flex-col items-center gap-2.5">
          <span
            className="rounded-lg px-3 py-1.5 font-mono text-sm font-semibold"
            style={{ backgroundColor: BRAND_SOFT, color: BRAND }}
          >
            {str(code)}
          </span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
            style={{ backgroundColor: tone.bg, color: tone.text }}
          >
            <span
              className="size-1.5 rounded-full"
              style={{ backgroundColor: tone.dot }}
            />
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="px-6">
        {/* Company block (shared) */}
        <Section label="ຂໍ້ມູນຜູ້ປະກອບການ">
          <Row k="ບໍລິສັດ" v={str(doc.company)} />
          <Row k="ເລກປະຈຳຕົວເສຍອາກອນ (TIN)" v={str(doc.companyTin)} mono />
          {docType !== "mov" && docType !== "manifest" ? (
            <Row k="ທີ່ຢູ່" v={str(doc.companyAddress)} />
          ) : null}
        </Section>

        {/* Document-specific body */}
        {docType === "manifest" ? (
          <ManifestBody doc={doc} />
        ) : docType === "mov" ? (
          <MovementBody doc={doc} />
        ) : docType === "cal" ? (
          <CalculationBody doc={doc} />
        ) : docType === "cer" ? (
          <CertificateBody doc={doc} />
        ) : (
          <UploadedBody doc={doc} title={title} />
        )}
      </div>

      {/* Verification metadata strip */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#eef2f6] bg-[#fafbff] px-6 py-4 text-[11px] text-[#94a3b8]">
        <span>
          ລະຫັດອ້າງອີງການກວດສອບ ·{" "}
          <span className="font-mono font-medium text-[#64748b]">
            {verifyRef(token)}
          </span>
        </span>
        <span className="inline-flex items-center gap-1">
          <LockIcon /> ເຊັນຢືນຢັນດ້ວຍ HMAC
        </span>
      </div>
    </div>
  );
}

// ── shared layout atoms ─────────────────────────────────────────────────────
function Section({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-b border-[#eef2f6] py-5 last:border-b-0">
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]">
        {label}
      </p>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

function Row({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
      <span className="shrink-0 text-sm text-[#64748b]">{k}</span>
      <span
        className={`text-sm font-medium text-[#0f172a] sm:text-right ${mono ? "font-mono text-xs" : ""}`}
      >
        {v}
      </span>
    </div>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-3.5" fill="none">
      <rect
        x="5"
        y="10.5"
        width="14"
        height="9"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M8 10.5V8a4 4 0 118 0v2.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

// ── doc-specific bodies ─────────────────────────────────────────────────────
function CalculationBody({ doc }: { doc: Record<string, unknown> }) {
  const items = Array.isArray(doc.items) ? (doc.items as Record<string, unknown>[]) : [];
  return (
    <>
      <Section label="ໄລຍະ ແລະ ມູນຄ່າ">
        <Row k="ແຮ່ທາດ" v={str(doc.mineral)} />
        <Row k="ປະຈຳປີ / ຄັ້ງທີ" v={`${str(doc.calculationYear)} / ${str(doc.quarter)}`} />
        <Row k="ກຳນົດຊຳລະ" v={str(doc.dueDate)} />
        <Row k="ຄ່າຊັບພະຍາກອນລວມ" v={money(doc.grandTotalNumeric)} />
      </Section>
      {items.length > 0 ? (
        <Section label="ຕາຕະລາງຄິດໄລ່">
          <div className="-mx-1 overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="text-left text-[#64748b]">
                  <th className="px-1 py-1 font-semibold">ແຮ່</th>
                  <th className="px-1 py-1 text-right font-semibold">ຈຳນວນ (ໂຕນ)</th>
                  <th className="px-1 py-1 text-right font-semibold">ລາຄາ ($/ໂຕນ)</th>
                  <th className="px-1 py-1 text-right font-semibold">ມູນຄ່າຈຳໜ່າຍ</th>
                  <th className="px-1 py-1 text-right font-semibold">ອັດຕາ</th>
                  <th className="px-1 py-1 text-right font-semibold">ຄ່າຊັບພະຍາກອນ</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, i) => (
                  <tr key={i} className="border-t border-[#f1f5f9]">
                    <td className="px-1 py-1.5">{str(it.mineralLabel ?? it.mineralType)}</td>
                    <td className="px-1 py-1.5 text-right">{int(it.quantity)}</td>
                    <td className="px-1 py-1.5 text-right">{int(it.unitPrice ?? it.marketPrice)}</td>
                    <td className="px-1 py-1.5 text-right">{money(it.salesValue)}</td>
                    <td className="px-1 py-1.5 text-right">{str(it.rate)}%</td>
                    <td className="px-1 py-1.5 text-right font-semibold">{money(it.totalValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      ) : null}
    </>
  );
}

function CertificateBody({ doc }: { doc: Record<string, unknown> }) {
  return (
    <Section label="ລາຍລະອຽດການມອບພັນທະ">
      <Row k="ແຮ່ທາດ" v={str(doc.mineral)} />
      <Row k="ຄ່າຊັບພະຍາກອນທີ່ມອບ" v={money(doc.grandTotalNumeric)} />
      <Row k="ສະຖານະ TaxRIS" v={doc.taxrisStatus === "paid" ? "ຊຳລະແລ້ວ" : str(doc.taxrisStatus)} />
      <Row k="ເລກອ້າງອີງການຊຳລະ" v={str(doc.taxrisPaymentRef)} mono />
      <Row k="ວັນທີຊຳລະ" v={str(doc.taxrisPaidAt).slice(0, 10)} />
    </Section>
  );
}

function MovementBody({ doc }: { doc: Record<string, unknown> }) {
  return (
    <>
      <Section label="ການເຄື່ອນຍ້າຍ">
        <Row k="ແຮ່ທາດ" v={str(doc.mineral)} />
        <Row k="ປະລິມານ" v={`${int(doc.qty)} ${str(doc.qtyUnit)}`} />
        <Row k="ຕົ້ນທາງ → ປາຍທາງ" v={`${str(doc.origin)} → ${str(doc.destination)}`} />
        <Row k="ສຳປະທານ / ໂຄຕ້າ" v={str(doc.quotaRef ?? doc.concession)} />
      </Section>
      <Section label="ການອອກໃບ">
        <Row k="ວັນທີຮ້ອງຂໍ" v={str(doc.requestDate)} />
        <Row k="ວັນທີອອກໃບ" v={str(doc.permitDate)} />
        <Row k="ອະນຸມັດໂດຍ" v={str(doc.approvedBy)} />
      </Section>
    </>
  );
}

function weightLabel(value: unknown): string {
  const text = str(value);
  if (text === "—") return text;
  const n = num(text);
  return n > 0 ? `${int(n)} ໂຕນ` : text;
}

function ManifestBody({ doc }: { doc: Record<string, unknown> }) {
  return (
    <>
      <Section label="ຂໍ້ມູນ Manifest">
        <Row k="ເລກ Manifest" v={str(doc.id)} mono />
        <Row k="ສະຖານະອະນຸມັດ" v={STATUS_LABELS[String(doc.approvalStatus ?? "")] ?? str(doc.approvalStatus)} />
        <Row k="ແຮ່ທາດ / ສິນຄ້າ" v={str(doc.mineral)} />
      </Section>
      <Section label="ລົດ ແລະ ຄົນຂັບ">
        <Row k="ທະບຽນລົດ" v={str(doc.plate)} mono />
        <Row k="ຄົນຂັບ" v={str(doc.driver)} />
        <Row k="ນ້ຳໜັກທີ່ແຈ້ງ" v={weightLabel(doc.declaredWeight)} />
        <Row k="ນ້ຳໜັກຊັ່ງຈິງ" v={weightLabel(doc.actualWeight)} />
      </Section>
      <Section label="ເສັ້ນທາງຂົນສົ່ງ">
        <Row k="ຕົ້ນທາງ" v={str(doc.origin)} />
        <Row k="ປາຍທາງ" v={str(doc.destination)} />
        <Row k="ດ່ານກວດ" v={str(doc.checkpointId)} mono />
        <div className="rounded-xl border border-[#dbeafe] bg-[#eff6ff] px-3 py-3 text-sm leading-relaxed text-[#1d4ed8]">
          ເຈົ້າໜ້າທີ່ດ່ານຄວນເປີດແອັບ MTS ແລະໃຊ້ເມນູ Checkpoint Scan
          ເພື່ອໂຫຼດເອກະສານຄົບຊຸດ ແລະ ກອກ checklist ການກວດ.
        </div>
      </Section>
    </>
  );
}

function UploadedBody({
  doc,
  title,
}: {
  doc: Record<string, unknown>;
  title: string;
}) {
  const files = Array.isArray(doc.uploadedFiles)
    ? (doc.uploadedFiles as string[])
    : [];
  const fileUrl = files[0]
    ? `${API_BASE}${files[0].startsWith("/") ? "" : "/"}${files[0]}`
    : null;
  return (
    <Section label="ເອກະສານແນບ">
      <Row k="ແຮ່ທາດ" v={str(doc.mineral)} />
      <p className="pt-1 text-sm leading-relaxed text-[#475569]">
        {title} ເປັນເອກະສານທີ່ອັບໂຫຼດເຂົ້າລະບົບ.
      </p>
      {fileUrl ? (
        <a
          href={fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-white"
          style={{ backgroundColor: BRAND }}
        >
          ເປີດເບິ່ງເອກະສານແນບ ↗
        </a>
      ) : null}
    </Section>
  );
}

// ── error states (distinct per failure mode) ─────────────────────────────────
function ErrorState({
  reason,
}: {
  reason: "notfound" | "ratelimited" | "error";
}) {
  const cfg = {
    notfound: {
      ring: "#fecaca",
      bg: "#fef2f2",
      fg: "#dc2626",
      icon: "✕",
      titleLo: "ບໍ່ພົບເອກະສານ ຫຼື ລະຫັດບໍ່ຖືກຕ້ອງ",
      titleEn: "Document not found or verification code is invalid",
      bodyLo:
        "ລະຫັດ QR ຫຼື ເລກເອກະສານທີ່ທ່ານສະແກນ/ປ້ອນ ບໍ່ກົງກັບເອກະສານໃດໃນລະບົບ. ກະລຸນາກວດສອບອີກຄັ້ງ ຫຼື ຕິດຕໍ່ໜ່ວຍງານທີ່ອອກເອກະສານ.",
    },
    ratelimited: {
      ring: "#fde68a",
      bg: "#fffbeb",
      fg: "#b45309",
      icon: "⏳",
      titleLo: "ມີການກວດສອບຫຼາຍເກີນໄປ",
      titleEn: "Too many verification attempts",
      bodyLo:
        "ລະບົບກວດພົບການຮ້ອງຂໍຫຼາຍຄັ້ງໃນເວລາສັ້ນໆ. ກະລຸນາລໍຖ້າປະມານ 1 ນາທີ ແລ້ວລອງໃໝ່ອີກຄັ້ງ.",
    },
    error: {
      ring: "#e2e8f0",
      bg: "#f1f5f9",
      fg: "#475569",
      icon: "!",
      titleLo: "ລະບົບຂັດຂ້ອງຊົ່ວຄາວ",
      titleEn: "Verification service temporarily unavailable",
      bodyLo:
        "ບໍ່ສາມາດເຊື່ອມຕໍ່ຫາລະບົບກວດສອບໄດ້ໃນຂະນະນີ້. ກະລຸນາລອງໃໝ່ໃນອີກຄາວໜຶ່ງ.",
    },
  }[reason];

  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span
        className="flex size-16 items-center justify-center rounded-full text-2xl ring-1"
        style={{ backgroundColor: cfg.bg, color: cfg.fg, borderColor: cfg.ring }}
      >
        {cfg.icon}
      </span>
      <h1 className="mt-4 text-xl font-bold" style={{ color: cfg.fg }}>
        {cfg.titleLo}
      </h1>
      <p className="mt-1 text-sm" style={{ color: cfg.fg, opacity: 0.85 }}>
        {cfg.titleEn}
      </p>
      <p className="mt-5 max-w-md text-sm leading-relaxed text-[#64748b]">
        {cfg.bodyLo}
      </p>
    </div>
  );
}

// ── official footer ───────────────────────────────────────────────────────────
function OfficialFooter() {
  return (
    <div className="mt-6 text-center">
      <p className="text-xs font-medium text-[#64748b]">
        ອອກ ແລະ ກວດສອບໂດຍ ລະບົບຕິດຕາມແຮ່ທາດ (MTS)
      </p>
      <p className="mt-0.5 text-[11px] leading-relaxed text-[#94a3b8]">
        ກົມສ່ວຍສາອາກອນ · ກະຊວງການເງິນ ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
      </p>
    </div>
  );
}

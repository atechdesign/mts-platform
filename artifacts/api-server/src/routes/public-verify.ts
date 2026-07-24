import { Router, type Request } from "express";
import { pool } from "../db";
import {
  parseVerifyToken,
  makeVerifyToken,
  type VerifyDocType,
} from "../lib/verify-token";
import { buildPublicManifestDocument } from "../lib/checkpoint-inspection";
import { mapCalculationRow } from "./calculations";
import { mapPermitRow } from "./permits";

/**
 * PUBLIC (unauthenticated) document verification.
 *
 * Mounted before the auth-gated main router (see app.ts) so a citizen who scans
 * a document QR — or types its number on the portal landing page — can confirm
 * the document and view it without logging in.
 *   GET /api/public/verify/:token          ← QR path (signed, unguessable)
 *   GET /api/public/verify-lookup?code=...  ← typed-number path (enumerable)
 * The typed path is rate-limited because document numbers are sequential.
 */
const router = Router();

// ── Blunt per-IP rate limit (in-memory, fail-open). ──────────────────────────
const WINDOW_MS = 60_000;
const MAX_HITS = 40;
const ipHits = new Map<string, { count: number; resetAt: number }>();
function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (ipHits.size > 5000) ipHits.clear();
  const e = ipHits.get(ip);
  if (!e || now >= e.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  e.count += 1;
  return e.count > MAX_HITS;
}
function clientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  const first = Array.isArray(fwd) ? fwd[0] : fwd?.split(",")[0];
  return first?.trim() || req.socket.remoteAddress || "unknown";
}

const TITLES: Record<VerifyDocType, string> = {
  cal: "ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
  sales: "ໜັງສືແຈ້ງຈຳໜ່າຍ",
  taxris: "ໃບແຈ້ງມອບ TaxRIS",
  cer: "ໃບຢັ້ງຢືນການມອບພັນທະຄ່າຊັບພະຍາກອນ",
  mov: "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ",
  manifest: "ໃບກຳກັບການຂົນສົ່ງແຮ່ທາດ",
};

async function fetchCalcRow(id: string) {
  const alt = id.startsWith("#") ? id.slice(1) : `#${id}`;
  const { rows } = await pool.query(
    `SELECT * FROM calculations WHERE id = $1 OR id = $2 LIMIT 1`,
    [id, alt],
  );
  return rows[0] || null;
}
async function fetchPermitRow(id: string) {
  const { rows } = await pool.query(
    `SELECT * FROM permit_requests WHERE id = $1 LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}
async function fetchManifestRow(id: string) {
  const { rows } = await pool.query(
    `SELECT tm.*, c.tin AS company_tin
       FROM transport_manifests tm
       LEFT JOIN companies c ON c.id = tm.company_id
      WHERE tm.id = $1
      LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

interface SignedBy {
  approverName: string;
  approverRole?: string;
  signedAt: string;
  otpChannel?: string;
}

const isCommitmentAction = (a: string) =>
  a.includes("ມອບພັນທະ") || a.includes("ໃບຢັ້ງຢືນການມອບ");

/**
 * Summarize who e-signed the calc-side document behind this QR. `cer` resolves
 * to the OBL commitment-approval step; `cal` to the calculation-letter approval
 * step. Returns name + timestamp only — never the signature image.
 */
function extractCalcSignedBy(
  steps: any[] | undefined,
  docType: VerifyDocType,
): SignedBy | null {
  if (!Array.isArray(steps)) return null;
  const match = steps.find((s) => {
    if (!s?.eSignature?.signatureImage) return false;
    const commit = isCommitmentAction(s.action || "");
    return docType === "cer" ? commit : !commit;
  });
  const es = match?.eSignature;
  if (!es) return null;
  return {
    approverName: es.approverName,
    approverRole: es.approverRole,
    signedAt: es.signedAt,
    otpChannel: es.otpChannel,
  };
}

/**
 * Remove the raw base64 signature/stamp images from a document's workflow steps
 * before it goes out on the PUBLIC (unauthenticated) endpoint. The metadata
 * (who signed, when, via which channel) stays so a scan still proves
 * authenticity — but the signature image itself is never harvestable by anyone
 * who scans the QR.
 */
function stripSignatureImages(document: any): any {
  if (!document || !Array.isArray(document.workflowSteps)) return document;
  return {
    ...document,
    workflowSteps: document.workflowSteps.map((s: any) => {
      if (!s?.eSignature) return s;
      const { signatureImage, stampImage, ...meta } = s.eSignature;
      return { ...s, eSignature: meta };
    }),
  };
}

/** Build the public payload for a resolved (docType, entityId), or null. */
async function resolveDocument(docType: VerifyDocType, entityId: string) {
  if (docType === "manifest") {
    const row = await fetchManifestRow(entityId);
    if (!row) return null;
    return {
      docType,
      kind: "transport_manifest" as const,
      title: TITLES[docType],
      code: String(row.id),
      token: makeVerifyToken(docType, entityId),
      document: buildPublicManifestDocument(row),
    };
  }
  if (docType === "mov") {
    const row = await fetchPermitRow(entityId);
    if (!row) return null;
    const permit = mapPermitRow(row);
    const es = row.e_signature
      ? typeof row.e_signature === "string"
        ? JSON.parse(row.e_signature)
        : row.e_signature
      : null;
    const signedBy: SignedBy | null = es?.signatureImage
      ? {
          approverName: es.approverName,
          approverRole: es.approverRole,
          signedAt: es.signedAt,
          otpChannel: es.otpChannel,
        }
      : null;
    return {
      docType,
      kind: "permit" as const,
      title: TITLES[docType],
      code: permit.verify?.mov?.code || permit.movementCertNumber || null,
      token: makeVerifyToken(docType, entityId),
      document: permit,
      signedBy,
    };
  }
  const row = await fetchCalcRow(entityId);
  if (!row) return null;
  const calc = mapCalculationRow(row);
  const signedBy = extractCalcSignedBy(calc.workflowSteps, docType);
  return {
    docType,
    kind: "calculation" as const,
    title: TITLES[docType],
    code: calc.verify?.[docType]?.code || null,
    token: makeVerifyToken(docType, entityId),
    document: stripSignatureImages(calc),
    signedBy,
  };
}

// QR path — resolve a signed token to its document.
router.get("/public/verify/:token", async (req, res) => {
  if (isRateLimited(clientIp(req))) {
    res.status(429).json({ ok: false, error: "Too many requests" });
    return;
  }
  const parsed = parseVerifyToken(req.params.token);
  if (!parsed) {
    res
      .status(404)
      .json({ ok: false, error: "Invalid or unknown verification code" });
    return;
  }
  try {
    const doc = await resolveDocument(parsed.docType, parsed.entityId);
    if (!doc) {
      res.status(404).json({ ok: false, error: "Document not found" });
      return;
    }
    res.json({ ok: true, ...doc });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Typed-number path — find which document carries this human-readable number.
router.get("/public/verify-lookup", async (req, res) => {
  if (isRateLimited(clientIp(req))) {
    res.status(429).json({ ok: false, error: "Too many requests" });
    return;
  }
  const code = String(req.query.code || "").trim();
  if (!code) {
    res.status(400).json({ ok: false, error: "Missing code" });
    return;
  }
  try {
    const calcQ = await pool.query(
      `SELECT id,
              CASE WHEN document_number = $1 THEN 'cal'
                   WHEN cert_doc_number = $1 THEN 'cer'
                   WHEN letter_doc_number = $1 THEN 'sales'
                   WHEN taxris_tracking_number = $1 THEN 'taxris'
              END AS matched_type
         FROM calculations
        WHERE document_number = $1
           OR cert_doc_number = $1
           OR letter_doc_number = $1
           OR taxris_tracking_number = $1
        LIMIT 1`,
      [code],
    );
    if (calcQ.rows[0]?.matched_type) {
      const doc = await resolveDocument(
        calcQ.rows[0].matched_type as VerifyDocType,
        String(calcQ.rows[0].id),
      );
      if (doc) {
        res.json({ ok: true, ...doc });
        return;
      }
    }
    const permQ = await pool.query(
      `SELECT id FROM permit_requests WHERE movement_cert_number = $1 LIMIT 1`,
      [code],
    );
    if (permQ.rows[0]) {
      const doc = await resolveDocument("mov", String(permQ.rows[0].id));
      if (doc) {
        res.json({ ok: true, ...doc });
        return;
      }
    }
    const manifestQ = await pool.query(
      `SELECT id FROM transport_manifests WHERE id = $1 OR qr_code = $1 LIMIT 1`,
      [code],
    );
    if (manifestQ.rows[0]) {
      const doc = await resolveDocument("manifest", String(manifestQ.rows[0].id));
      if (doc) {
        res.json({ ok: true, ...doc });
        return;
      }
    }
    // MOV numbers are frequently derived (movement_cert_number NULL until fully
    // issued), but the printed sequence maps 1:1 to the permit id — reconstruct.
    const movMatch = code.match(/^0*(\d+)\/(\d{2})-MTS-SPD\/MOV$/i);
    if (movMatch) {
      const candidate = `MM-20${movMatch[2]}-${movMatch[1].padStart(3, "0")}`;
      const doc = await resolveDocument("mov", candidate);
      if (doc) {
        res.json({ ok: true, ...doc });
        return;
      }
    }
    res.status(404).json({ ok: false, error: "ບໍ່ພົບເອກະສານຕາມເລກທີ່ລະບຸ" });
  } catch (e: any) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

export default router;

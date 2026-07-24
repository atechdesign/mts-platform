import { Router } from "express";
import { pool } from "../db";
import {
  resolveCompanyForUser,
  shouldForceOwnCompany,
} from "../lib/resolve-company";

import { writeAuditLog } from "./audit-logs";
import { requireAuth } from "../middlewares/require-auth";
import { requireApprover } from "../middlewares/require-role";
import { normalizeMineralLabel } from "./calculations";
import { notifyApprovers, createNotification } from "../lib/notify";

const router = Router();

type MovementRequestStatus =
  | "draft"
  | "pending_payment_verify"
  | "approved"
  | "issued"
  | "rejected"
  | "cancelled";

export interface MovementRequest {
  id: string;
  certId: string;
  certNumber: string;
  company: string;
  companyEn?: string;
  mineral: string;
  mineralEn?: string;
  maxQuotaTons: number;
  requestedTons: number;
  origin: string;
  destination: string;
  plate: string;
  driver: string;
  driverLicense?: string;
  remark: string;
  status: MovementRequestStatus;
  createdDate: string;
  concession: string;
  calcRefId?: string;
  issuedDate?: string;
  createdAt?: string;
}

const ALLOWED_STATUSES: MovementRequestStatus[] = [
  "draft",
  "pending_payment_verify",
  "approved",
  "issued",
  "rejected",
  "cancelled",
];

let movementRequestSchemaReady: Promise<void> | null = null;

async function ensureMovementRequestColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE movement_requests
      ADD COLUMN IF NOT EXISTS cert_id TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS cert_number TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS company TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS company_en TEXT,
      ADD COLUMN IF NOT EXISTS mineral TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS mineral_en TEXT,
      ADD COLUMN IF NOT EXISTS max_quota_tons NUMERIC NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS requested_tons NUMERIC NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS destination TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS plate TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS driver TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS driver_license TEXT,
      ADD COLUMN IF NOT EXISTS remark TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft',
      ADD COLUMN IF NOT EXISTS created_date DATE NOT NULL DEFAULT CURRENT_DATE,
      ADD COLUMN IF NOT EXISTS issued_date DATE,
      ADD COLUMN IF NOT EXISTS concession TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS calc_ref_id TEXT,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  `);
}

function normalizeText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeOptionalText(value: unknown): string | null {
  const normalized = normalizeText(value);
  return normalized.length > 0 ? normalized : null;
}

function normalizeNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function normalizeDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

function mapRow(row: any): MovementRequest {
  return {
    id: row.id,
    certId: row.cert_id,
    certNumber: row.cert_number,
    company: row.company,
    companyEn: row.company_en || undefined,
    mineral: row.mineral,
    mineralEn: row.mineral_en || undefined,
    maxQuotaTons: Number(row.max_quota_tons || 0),
    requestedTons: Number(row.requested_tons || 0),
    origin: row.origin || "",
    destination: row.destination || "",
    plate: row.plate || "",
    driver: row.driver || "",
    driverLicense: row.driver_license || undefined,
    remark: row.remark || "",
    status: row.status,
    createdDate: row.created_date
      ? new Date(row.created_date).toISOString().slice(0, 10)
      : new Date(row.created_at || Date.now()).toISOString().slice(0, 10),
    concession: row.concession || "",
    calcRefId: row.calc_ref_id || undefined,
    createdAt: row.created_at
      ? new Date(row.created_at).toISOString()
      : undefined,
    issuedDate: row.issued_date
      ? new Date(row.issued_date).toISOString().slice(0, 10)
      : undefined,
  };
}

async function ensureMovementRequestSchema(): Promise<void> {
  if (!movementRequestSchemaReady) {
    movementRequestSchemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS movement_requests (
          id text PRIMARY KEY,
          cert_id text NOT NULL,
          cert_number text NOT NULL,
          company text NOT NULL,
          company_en text,
          mineral text NOT NULL,
          mineral_en text,
          max_quota_tons numeric NOT NULL DEFAULT 0,
          requested_tons numeric NOT NULL DEFAULT 0,
          origin text NOT NULL DEFAULT '',
          destination text NOT NULL DEFAULT '',
          plate text NOT NULL DEFAULT '',
          driver text NOT NULL DEFAULT '',
          driver_license text,
          remark text NOT NULL DEFAULT '',
          status text NOT NULL DEFAULT 'draft',
          created_date date NOT NULL DEFAULT CURRENT_DATE,
          issued_date date,
          concession text NOT NULL DEFAULT '',
          calc_ref_id text,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `);
      await ensureMovementRequestColumns();
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_movement_requests_status
        ON movement_requests(status)
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_movement_requests_calc_ref
        ON movement_requests(calc_ref_id)
      `);
    })().catch((error) => {
      movementRequestSchemaReady = null;
      throw error;
    });
  }

  await movementRequestSchemaReady;
}

async function generateMovementRequestId(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `MR-${year}-`;
  // Numeric MAX over well-formed ids only — never a lexicographic
  // `ORDER BY id DESC` + parseInt(split[2]): a stray non-numeric id such as
  // "MR-2026-FOO" would sort above the digits, feed parseInt() a non-number,
  // and regenerate a poisoned "MR-2026-NaN" that collides on the primary key
  // on every call (see the same fix in routes/permits.ts generatePermitId).
  const { rows } = await pool.query(
    `SELECT COALESCE(MAX(split_part(id, '-', 3)::int), 0) AS max_seq
       FROM movement_requests
      WHERE id ~ $1`,
    [`^MR-${year}-[0-9]+$`],
  );
  const next = Number(rows[0]?.max_seq ?? 0) + 1;
  return `${prefix}${String(next).padStart(3, "0")}`;
}

router.get("/movement-requests", requireAuth, async (req, res) => {
  try {
    await ensureMovementRequestSchema();
    // Company-portal callers only see their own company's movement requests.
    let scopedName: string | null = null;
    if (req.user && shouldForceOwnCompany(req.user.role)) {
      const own = await resolveCompanyForUser(req.user.id);
      scopedName = own?.nameLao ?? "__none__";
    }
    const { rows } = scopedName
      ? await pool.query(
          `SELECT *
             FROM movement_requests
            WHERE company = $1
            ORDER BY created_at DESC, id DESC`,
          [scopedName],
        )
      : await pool.query(
          `SELECT *
             FROM movement_requests
            ORDER BY created_at DESC, id DESC`,
        );
    res.json(rows.map(mapRow));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.get(
  "/movement-requests/:id",
  requireAuth,
  async (req, res): Promise<void> => {
    try {
      await ensureMovementRequestSchema();
      const { rows } = await pool.query(
        `SELECT * FROM movement_requests WHERE id = $1 LIMIT 1`,
        [req.params.id],
      );
      if (rows.length === 0) {
        res.status(404).json({ error: "Movement request not found" });
        return;
      }
      // A company caller may only read its own company's request — treat a
      // cross-company id as not-found (don't leak existence).
      if (req.user && shouldForceOwnCompany(req.user.role)) {
        const own = await resolveCompanyForUser(req.user.id);
        if (!own || String(rows[0].company) !== own.nameLao) {
          res.status(404).json({ error: "Movement request not found" });
          return;
        }
      }
      res.json(mapRow(rows[0]));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  },
);

router.post("/movement-requests", async (req, res): Promise<void> => {
  try {
    await ensureMovementRequestSchema();
    const data = req.body as Partial<MovementRequest>;
    const calcRefId = normalizeText(data.calcRefId || data.certId);

    if (
      !normalizeText(data.certId) ||
      !normalizeText(data.certNumber) ||
      !normalizeText(data.company) ||
      !normalizeText(data.mineral)
    ) {
      res.status(400).json({
        error: "certId, certNumber, company, and mineral are required",
      });
      return;
    }

    if (calcRefId) {
      const { rows: existingRows } = await pool.query(
        `SELECT *
           FROM movement_requests
          WHERE calc_ref_id = $1
            AND status <> ALL($2::text[])
          ORDER BY created_at DESC
          LIMIT 1`,
        [calcRefId, ["rejected", "cancelled"]],
      );
      if (existingRows.length > 0) {
        res.json(mapRow(existingRows[0]));
        return;
      }
    }

    const id = await generateMovementRequestId();
    const createdDate = new Date().toISOString().slice(0, 10);

    const { rows } = await pool.query(
      `INSERT INTO movement_requests
        (id, cert_id, cert_number, company, company_en, mineral, mineral_en,
         max_quota_tons, requested_tons, origin, destination, plate, driver,
         driver_license, remark, status, created_date, concession, calc_ref_id)
       VALUES
        ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'draft',$16,$17,$18)
       RETURNING *`,
      [
        id,
        normalizeText(data.certId),
        normalizeText(data.certNumber),
        normalizeText(data.company),
        normalizeOptionalText(data.companyEn),
        // mineral_type goes through Lao am-vowel + subscript-lo normalization
        // on top of the generic text trim so the DB stays canonical.
        normalizeMineralLabel(data.mineral),
        normalizeOptionalText(data.mineralEn),
        normalizeNumber(data.maxQuotaTons),
        normalizeNumber(data.requestedTons),
        normalizeText(data.origin),
        normalizeText(data.destination),
        normalizeText(data.plate),
        normalizeText(data.driver),
        normalizeOptionalText(data.driverLicense),
        normalizeText(data.remark),
        createdDate,
        normalizeText(data.concession),
        normalizeOptionalText(calcRefId),
      ],
    );

    writeAuditLog(
      {
        userId: "system",
        userName: "System",
        action: "create_movement_request",
        moduleName: "MovementRequests",
        moduleLabel: "Movement Requests",
        recordId: id,
        fieldName: "status",
        oldValue: "-",
        newValue: "draft",
      },
      req.socket?.remoteAddress || "0.0.0.0",
    );

    // Notify approvers that a new mineral-movement request needs review.
    void notifyApprovers({
      type: "movement_request_submitted",
      titleLo: "ມີຄຳຂໍເຄື່ອນຍ້າຍແຮ່ໃໝ່ລໍຖ້າອະນຸມັດ",
      titleEn: "New mineral movement request awaiting approval",
      messageLo: `${rows[0]?.company ?? ""} • ${rows[0]?.mineral ?? ""} ${rows[0]?.requested_tons ?? ""}`,
      messageEn: `${rows[0]?.company ?? ""} • ${rows[0]?.mineral ?? ""} ${rows[0]?.requested_tons ?? ""}`,
      link: `/movement-requests/${id}`,
      entityId: id,
    });

    res.json(mapRow(rows[0]));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.patch("/movement-requests/:id", requireAuth, requireApprover(), async (req, res): Promise<void> => {
  try {
    await ensureMovementRequestSchema();
    const id = String(req.params.id ?? "");
    const { status, issuedDate } = req.body as {
      status?: MovementRequestStatus;
      issuedDate?: string;
    };

    const { rows: existingRows } = await pool.query(
      `SELECT * FROM movement_requests WHERE id = $1 LIMIT 1`,
      [id],
    );
    if (existingRows.length === 0) {
      res.status(404).json({ error: "Movement request not found" });
      return;
    }

    const fields: string[] = [];
    const values: unknown[] = [];
    let index = 1;

    if (status !== undefined) {
      if (!ALLOWED_STATUSES.includes(status)) {
        res.status(400).json({
          error: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(", ")}`,
        });
        return;
      }
      fields.push(`status = $${index++}`);
      values.push(status);
    }

    if (issuedDate !== undefined) {
      const normalizedIssuedDate = normalizeDate(issuedDate);
      if (!normalizedIssuedDate) {
        res.status(400).json({ error: "issuedDate must be in YYYY-MM-DD format" });
        return;
      }
      fields.push(`issued_date = $${index++}`);
      values.push(normalizedIssuedDate);
    }

    if (fields.length === 0) {
      res.status(400).json({ error: "No movement request fields to update" });
      return;
    }

    fields.push(`updated_at = now()`);
    values.push(id);

    const { rows } = await pool.query(
      `UPDATE movement_requests
          SET ${fields.join(", ")}
        WHERE id = $${index}
        RETURNING *`,
      values,
    );

    writeAuditLog(
      {
        userId: "system",
        userName: "System",
        action: "update_movement_request",
        moduleName: "MovementRequests",
        moduleLabel: "Movement Requests",
        recordId: id,
        fieldName: status !== undefined ? "status" : "issuedDate",
        oldValue:
          status !== undefined
            ? existingRows[0].status
            : existingRows[0].issued_date || "-",
        newValue:
          status !== undefined
            ? status
            : normalizeDate(issuedDate) || existingRows[0].issued_date || "-",
      },
      req.socket?.remoteAddress || "0.0.0.0",
    );

    // Tell the requesting company when their movement request is decided.
    const newStatus = rows[0]?.status;
    if (newStatus === "approved" || newStatus === "rejected" || newStatus === "issued") {
      void createNotification({
        type: `movement_request_${newStatus}`,
        titleLo: newStatus === "rejected" ? "ຄຳຂໍເຄື່ອນຍ້າຍຖືກປະຕິເສດ" : "ຄຳຂໍເຄື່ອນຍ້າຍຖືກອະນຸມັດ",
        titleEn: newStatus === "rejected" ? "Movement request rejected" : "Movement request approved",
        messageLo: `${rows[0]?.company ?? ""} • ${rows[0]?.mineral ?? ""}`,
        messageEn: `${rows[0]?.company ?? ""} • ${rows[0]?.mineral ?? ""}`,
        recipientCompanyName: rows[0]?.company ?? undefined,
        link: `/movement-requests/${id}`,
        entityId: id,
        actorName: req.user?.email,
      });
    }

    res.json(mapRow(rows[0]));
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;

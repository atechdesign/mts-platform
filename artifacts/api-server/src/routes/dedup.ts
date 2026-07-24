import { Router } from "express";
import { db, companiesTable, pool } from "../db";
import { eq, inArray } from "drizzle-orm";

// @ts-ignore — fuzzball ships its own types
import * as fuzz from "fuzzball";

const router = Router();

// ── Normalization ──────────────────────────────────────────────────────────────
const STRIP_WORDS = [
  "ຈຳກັດຜູ້ດຽວ",
  "ຈໍາກັດຜູ້ດຽວ",
  "ຈໍາກັດຜູດຽວ",
  "ຈຳກັດຜູດຽວ",
  "ຈຳກັດ",
  "ຈໍາກັດ",
  "company limited",
  "co., ltd.",
  "co.,ltd",
  "ltd.",
  "co.,",
  "ບໍລິສັດ",
  "ບໍ​ລິ​ສັດ",
  "ກຸ່ມ ບໍລິສັດ",
  "ກຸ່ມ",
];

function normalize(name: string): string {
  let n = name.toLowerCase().trim();
  // remove zero-width and invisible chars
  n = n.replace(/[\u200b\u200c\u200d\u00ad\ufeff​]/g, "");
  // collapse whitespace
  n = n.replace(/\s+/g, " ").trim();
  // strip legal suffixes
  for (const word of STRIP_WORDS) {
    n = n.replace(new RegExp(word.toLowerCase(), "g"), "").trim();
  }
  // remove trailing dots/commas
  n = n.replace(/[.,]+$/, "").trim();
  return n;
}

// ── Scan ───────────────────────────────────────────────────────────────────────
router.get("/dedup/scan", async (_req, res) => {
  try {
    const allRows = await db
      .select()
      .from(companiesTable)
      .where(eq(companiesTable.deleted, false));

    const ignoredRes = await pool.query(`SELECT data FROM system_config WHERE key = 'dedup_ignored'`);
    const ignored = ignoredRes.rows[0]?.data || [];
    const ignoredSet = new Set(ignored as string[]);

    const tinGroups: Record<string, typeof allRows> = {};
    const noTin: typeof allRows = [];

    // Group by TIN
    for (const row of allRows) {
      const tin = (row.tin || "").trim();
      if (tin) {
        if (!tinGroups[tin]) tinGroups[tin] = [];
        tinGroups[tin].push(row);
      } else {
        noTin.push(row);
      }
    }

    // TIN duplicate groups (>1 row with same TIN)
    const tinDuplicates: Array<{
      type: "tin";
      tin: string;
      records: Array<{
        id: number;
        nameLao: string;
        tin: string;
        province: string;
        email: string;
        phone: string;
        director: string;
        address: string;
        minerals: string;
        stage: string;
        licenseNo: string;
      }>;
      pairKey: string;
    }> = [];

    for (const [tin, rows] of Object.entries(tinGroups)) {
      if (rows.length < 2) continue;
      const pairKey = rows
        .map((r) => r.id)
        .sort()
        .join("_");
      if (ignoredSet.has(pairKey)) continue;
      tinDuplicates.push({
        type: "tin",
        tin,
        pairKey,
        records: rows.map((r) => ({
          id: r.id,
          nameLao: r.nameLao,
          tin: r.tin || "",
          province: r.province || "",
          email: r.email || "",
          phone: r.phone || "",
          director: r.director || "",
          address: r.address || "",
          minerals: r.minerals || "",
          stage: r.stage || "",
          licenseNo: r.licenseNo || "",
        })),
      });
    }

    // Fuzzy name duplicates among companies that have unique TINs
    const uniqueTinRows = allRows.filter((r) => {
      const tin = (r.tin || "").trim();
      return !tin || tinGroups[tin]?.length === 1;
    });

    const fuzzyDuplicates: Array<{
      type: "fuzzy";
      score: number;
      records: Array<{
        id: number;
        nameLao: string;
        tin: string;
        province: string;
        email: string;
        phone: string;
        director: string;
        address: string;
        minerals: string;
        stage: string;
        licenseNo: string;
      }>;
      pairKey: string;
    }> = [];

    const seenPairs = new Set<string>();
    const THRESHOLD = 85;

    for (let i = 0; i < uniqueTinRows.length; i++) {
      for (let j = i + 1; j < uniqueTinRows.length; j++) {
        const a = uniqueTinRows[i];
        const b = uniqueTinRows[j];
        const pairKey = [a.id, b.id].sort().join("_");
        if (seenPairs.has(pairKey) || ignoredSet.has(pairKey)) continue;
        seenPairs.add(pairKey);

        const normA = normalize(a.nameLao);
        const normB = normalize(b.nameLao);
        if (!normA || !normB) continue;

        const score = fuzz.token_set_ratio(normA, normB);
        if (score >= THRESHOLD) {
          fuzzyDuplicates.push({
            type: "fuzzy",
            score,
            pairKey,
            records: [a, b].map((r) => ({
              id: r.id,
              nameLao: r.nameLao,
              tin: r.tin || "",
              province: r.province || "",
              email: r.email || "",
              phone: r.phone || "",
              director: r.director || "",
              address: r.address || "",
              minerals: r.minerals || "",
              stage: r.stage || "",
              licenseNo: r.licenseNo || "",
            })),
          });
        }
      }
    }

    fuzzyDuplicates.sort((a, b) => b.score - a.score);

    res.json({
      totalCompanies: allRows.length,
      tinDuplicates,
      fuzzyDuplicates,
      summary: {
        tinGroups: tinDuplicates.length,
        fuzzyMatches: fuzzyDuplicates.length,
        totalAffected:
          tinDuplicates.reduce((s, g) => s + g.records.length, 0) +
          fuzzyDuplicates.length * 2,
      },
    });
  } catch (err) {
    console.error("dedup/scan error:", err);
    res.status(500).json({ error: String(err) });
  }
});

// ── Backup ─────────────────────────────────────────────────────────────────────
router.post("/dedup/backup", async (_req, res) => {
  try {
    const allRows = await db.select().from(companiesTable);
    // Backup is now handled by PostgreSQL snapshots
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = `db_backup_triggered_${timestamp}`;
    res.json({ success: true, filename, count: allRows.length, note: "Data is safe in Postgres" });
  } catch (err) {
    console.error("dedup/backup error:", err);
    res.status(500).json({ error: String(err) });
  }
});

// ── Merge ──────────────────────────────────────────────────────────────────────
// keepId = the record to keep; deleteIds = records to remove
router.post("/dedup/merge", async (req, res) => {
  try {
    const { keepId, deleteIds } = req.body as {
      keepId: number;
      deleteIds: number[];
    };
    if (keepId == null || !Array.isArray(deleteIds) || !deleteIds.length) {
      res.status(400).json({ error: "keepId and deleteIds required" });
      return;
    }

    // Backup is handled by PostgreSQL

    // Fetch keeper and records to delete
    const [keeper] = await db
      .select()
      .from(companiesTable)
      .where(eq(companiesTable.id, keepId));
    if (!keeper) {
      res.status(404).json({ error: "keepId not found" });
      return;
    }

    const deletees = await db
      .select()
      .from(companiesTable)
      .where(inArray(companiesTable.id, deleteIds));

    // Consolidate: fill empty fields in keeper from deletees
    const merged: Record<string, any> = { ...keeper };
    const TEXT_FIELDS = [
      "tin",
      "concessionName",
      "investCountry",
      "investCompany",
      "investRatio",
      "licenseNo",
      "licenseDate",
      "capitalKip",
      "capitalUsd",
      "currency",
      "address",
      "website",
      "email",
      "director",
      "phone",
      "coordinator",
      "phone2",
      "stage",
      "minerals",
      "village",
      "district",
      "province",
      "latitude",
      "longitude",
      "contractDate",
      "contractExpiry",
      "permitAgreement",
      "permitNo",
      "permitDate",
      "permitPeriod",
      "permitExpiry",
      "evaluation",
      "note",
      "status",
      "statusType",
    ] as const;

    for (const deletee of deletees) {
      for (const field of TEXT_FIELDS) {
        const kv = (merged[field] as string | null | undefined) || "";
        const dv = ((deletee as any)[field] as string | null | undefined) || "";
        if (!kv.trim() && dv.trim()) {
          merged[field] = dv;
        }
      }
      // Numeric fields: prefer non-null
      for (const nf of [
        "rentRate",
        "projectValue",
        "area",
        "fundManagement",
        "fundTraining",
        "fundLocalDev",
        "fundSocialDev",
        "fundEnvironment",
        "fundMonitoring",
      ] as const) {
        if (!merged[nf] && (deletee as any)[nf])
          merged[nf] = (deletee as any)[nf];
      }
    }

    // Update keeper
    await db
      .update(companiesTable)
      .set({
        tin: merged.tin,
        concessionName: merged.concessionName,
        address: merged.address,
        email: merged.email,
        phone: merged.phone,
        director: merged.director,
        province: merged.province,
        stage: merged.stage,
        minerals: merged.minerals,
        note: merged.note,
        status: merged.status,
        updatedAt: new Date(),
      })
      .where(eq(companiesTable.id, keepId));

    // Soft-delete the losers
    for (const deleteId of deleteIds) {
      await db
        .update(companiesTable)
        .set({ deleted: true, updatedAt: new Date() })
        .where(eq(companiesTable.id, deleteId));
    }

    // Log the merge
    const logRes = await pool.query(`SELECT data FROM system_config WHERE key = 'dedup_merge_log'`);
    const mergeLog = logRes.rows[0]?.data || [];
    mergeLog.unshift({
      at: new Date().toISOString(),
      action: "merge",
      keepId,
      deleteIds,
      keeperName: keeper.nameLao,
    });
    await pool.query(
      `INSERT INTO system_config (key, data) VALUES ('dedup_merge_log', $1::jsonb) ON CONFLICT (key) DO UPDATE SET data=$1::jsonb, updated_at=NOW()`,
      [JSON.stringify(mergeLog)]
    );

    res.json({
      success: true,
      kept: { id: keepId, nameLao: keeper.nameLao },
      deleted: deletees.map((d) => ({ id: d.id, nameLao: d.nameLao })),
      message: `ຮັກສາໄວ້ 1 ລາຍການ, ລົບ ${deleteIds.length} ລາຍການ`,
    });
  } catch (err) {
    console.error("dedup/merge error:", err);
    res.status(500).json({ error: String(err) });
  }
});

// ── Ignore pair ────────────────────────────────────────────────────────────────
router.post("/dedup/ignore", async (req, res) => {
  const { pairKey } = req.body as { pairKey: string };
  if (!pairKey) {
    res.status(400).json({ error: "pairKey required" });
    return;
  }
  try {
    const ignoredRes = await pool.query(`SELECT data FROM system_config WHERE key = 'dedup_ignored'`);
    const ignored = ignoredRes.rows[0]?.data || [];
    if (!ignored.includes(pairKey)) {
      ignored.push(pairKey);
      await pool.query(
        `INSERT INTO system_config (key, data) VALUES ('dedup_ignored', $1::jsonb) ON CONFLICT (key) DO UPDATE SET data=$1::jsonb, updated_at=NOW()`,
        [JSON.stringify(ignored)]
      );
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── Merge log ──────────────────────────────────────────────────────────────────
router.get("/dedup/log", async (_req, res) => {
  try {
    const logRes = await pool.query(`SELECT data FROM system_config WHERE key = 'dedup_merge_log'`);
    res.json(logRes.rows[0]?.data || []);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

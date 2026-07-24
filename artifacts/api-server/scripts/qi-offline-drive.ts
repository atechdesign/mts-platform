/**
 * Live drive for Flow 02 OFFLINE REPLAY + SESSION LEASE (Task 3.3-tail).
 * Prod-guarded; runs against the local dev DB.
 *   node --import tsx --env-file=.env scripts/qi-offline-drive.ts
 *
 * Proves, over the real start → result-draft → complete chain:
 *  - the online path (no lease coordinates) still works byte-for-byte;
 *  - a draft replay is idempotent and an OUT-OF-ORDER (older-timestamp) replay
 *    cannot clobber a newer answer;
 *  - an expired lease → 409 QI_SESSION_EXPIRED; a stale lease (wrong sessionId /
 *    baseServerVersion / owner) → 409 QI_SESSION_STALE, enforced BEFORE the
 *    inspector-ownership check;
 *  - complete is idempotent for a dropped-response retry of the SAME inspection,
 *    but a retry bound to a DIFFERENT inspection still conflicts.
 */
import assert from "node:assert/strict";

const DB = process.env.DATABASE_URL ?? "";
if (/mts_prod_db|:5555/.test(DB)) {
  console.error("REFUSING to run against production DB:", DB);
  process.exit(2);
}

async function main() {
  const { pool } = await import("../src/db");
  const { ensureQualityInspectionSchema } = await import("../src/lib/quality-inspection-schema");
  const { ensureWorkflowRuntimeSchema } = await import("../src/lib/workflow-runtime-schema");
  const { startInspection, saveResultDraft, completeInspection, getResult } = await import(
    "../src/services/quality-inspection-results.service"
  );

  await ensureWorkflowRuntimeSchema();
  await ensureQualityInspectionSchema();

  const officer = { id: 999201, role: "officer", companyId: null } as const;
  const other = { id: 999202, role: "officer", companyId: null } as const;
  const reqIds: string[] = [];
  const GROUPS = { quality: { au: "90" }, size: { mm: "5" }, concentration: { pct: "88" } };
  // Uses the dev DB's real published template. Answer its required items to pass;
  // `visual_purity` is the required+blocking key used for the out-of-order test.
  const OOO_KEY = "visual_purity";
  const REQUIRED_PASS = ["visual_purity", "moisture_ok", "packaging_intact", "docs_complete"].map(
    (key) => ({ key, result: "pass" as const, clientUpdatedAt: "2026-07-12T09:00:00Z" }),
  );

  async function expectCode(fn: () => Promise<unknown>, code: string, label: string): Promise<void> {
    await assert.rejects(fn, (e: unknown) => {
      const got = (e as { code?: string }).code;
      assert.equal(got, code, `${label}: expected ${code}, got ${got} (${(e as Error).message})`);
      return true;
    });
  }

  /** Seed a waiting_inspection request + confirmed appointment for `officer`, then start it. */
  async function startFresh(): Promise<{ reqId: string; sessionId: string; baseServerVersion: number; inspectionId: string }> {
    const reqId = (
      await pool.query(
        `INSERT INTO quality_inspection_requests
           (company_id, request_status, lot_number, mineral_normalized, unit, requested_quantity,
            result_outcome, issuance_status, submitted_by_user_id, current_revision_no, lock_version)
         VALUES (1,'waiting_inspection','QI-OFF-'||floor(random()*1e9)::text,'gold','ton',100,'pending','not_ready',$1,1,0)
         RETURNING id`,
        [officer.id],
      )
    ).rows[0].id as string;
    reqIds.push(reqId);
    await pool.query(
      `INSERT INTO quality_inspection_appointments (request_id, assigned_officer_user_id, status, scheduled_start, scheduled_end)
       VALUES ($1,$2,'confirmed', now() + interval '1 hour', now() + interval '2 hour')`,
      [reqId, officer.id],
    );
    const view = await startInspection(officer, reqId);
    assert.ok(view.session, "start should expose the live lease coordinates");
    assert.ok(view.inspection, "start should expose the inspection");
    return {
      reqId,
      sessionId: view.session!.id,
      baseServerVersion: view.session!.baseServerVersion!,
      inspectionId: view.inspection!.id,
    };
  }

  const itemResult = async (reqId: string, key: string): Promise<string | null> => {
    const v = await getResult(officer, reqId);
    return v.items.find((i) => i.key === key)?.result ?? null;
  };

  try {
    // ── A) ONLINE path (no lease coordinates) is unchanged ──────────────────
    {
      const s = await startFresh();
      await saveResultDraft(officer, s.reqId, REQUIRED_PASS, GROUPS);
      const done = await completeInspection(officer, s.reqId);
      assert.equal(done.requestStatus, "completed");
      assert.equal(done.resultOutcome, "passed");
      assert.equal(done.session, null, "session closed on completion → no live lease echoed");
      console.log("✓ A: online path (no coords) start→draft→complete still works");
    }

    // ── B) draft replay idempotent + out-of-order older replay ignored ──────
    {
      const s = await startFresh();
      const lease = { sessionId: s.sessionId, baseServerVersion: s.baseServerVersion, inspectionId: s.inspectionId };
      const T1 = "2026-07-12T08:00:00.000Z";
      const T2 = "2026-07-12T09:00:00.000Z";
      const T3 = "2026-07-12T10:00:00.000Z";
      // apply pass @T2
      await saveResultDraft(officer, s.reqId, [{ key: OOO_KEY, result: "pass", clientUpdatedAt: T2 }], undefined, lease);
      assert.equal(await itemResult(s.reqId, OOO_KEY), "pass");
      // exact replay @T2 → idempotent (still pass)
      await saveResultDraft(officer, s.reqId, [{ key: OOO_KEY, result: "pass", clientUpdatedAt: T2 }], undefined, lease);
      assert.equal(await itemResult(s.reqId, OOO_KEY), "pass");
      // OUT-OF-ORDER older @T1 (fail) → ignored, newer value survives
      await saveResultDraft(officer, s.reqId, [{ key: OOO_KEY, result: "fail", clientUpdatedAt: T1 }], undefined, lease);
      assert.equal(await itemResult(s.reqId, OOO_KEY), "pass", "older replay must not clobber newer answer");
      // strictly newer @T3 (na) → applies
      await saveResultDraft(officer, s.reqId, [{ key: OOO_KEY, result: "na", clientUpdatedAt: T3 }], undefined, lease);
      assert.equal(await itemResult(s.reqId, OOO_KEY), "na");
      console.log("✓ B: draft replay idempotent; out-of-order older replay ignored; newer applies");
    }

    // ── C) expired lease → 409 QI_SESSION_EXPIRED ───────────────────────────
    {
      const s = await startFresh();
      await pool.query(`UPDATE quality_inspection_sessions SET expires_at = now() - interval '1 minute' WHERE id=$1`, [s.sessionId]);
      await expectCode(
        () => saveResultDraft(officer, s.reqId, [{ key: "purity", result: "pass", clientUpdatedAt: "2026-07-12T09:00:00Z" }], undefined, { sessionId: s.sessionId, baseServerVersion: s.baseServerVersion }),
        "QI_SESSION_EXPIRED",
        "expired lease draft",
      );
      console.log("✓ C: expired lease → 409 QI_SESSION_EXPIRED");
    }

    // ── D) stale lease (wrong sessionId / baseServerVersion / owner) → STALE ─
    {
      const s = await startFresh();
      await expectCode(
        () => saveResultDraft(officer, s.reqId, [{ key: "purity", result: "pass" }], undefined, { sessionId: "00000000-0000-0000-0000-000000000000", baseServerVersion: s.baseServerVersion }),
        "QI_SESSION_STALE",
        "wrong sessionId",
      );
      await expectCode(
        () => saveResultDraft(officer, s.reqId, [{ key: "purity", result: "pass" }], undefined, { sessionId: s.sessionId, baseServerVersion: s.baseServerVersion + 999 }),
        "QI_SESSION_STALE",
        "wrong baseServerVersion",
      );
      // wrong owner: the lease guard fires FIRST (STALE), before the inspector-ownership check (which would be FORBIDDEN)
      await expectCode(
        () => saveResultDraft(other, s.reqId, [{ key: "purity", result: "pass" }], undefined, { sessionId: s.sessionId, baseServerVersion: s.baseServerVersion }),
        "QI_SESSION_STALE",
        "wrong owner (lease-first)",
      );
      console.log("✓ D: stale lease (wrong sessionId / baseServerVersion / owner) → 409 QI_SESSION_STALE, lease-first");
    }

    // ── E) complete idempotent for a dropped-response retry of the SAME inspection ─
    {
      const s = await startFresh();
      const lease = { sessionId: s.sessionId, baseServerVersion: s.baseServerVersion, inspectionId: s.inspectionId };
      await saveResultDraft(officer, s.reqId, REQUIRED_PASS, GROUPS, lease);
      const first = await completeInspection(officer, s.reqId, lease);
      assert.equal(first.requestStatus, "completed");
      assert.equal(first.resultOutcome, "passed");
      // retry the SAME completion (dropped 200) → returns the completed result, not a 409
      const retry = await completeInspection(officer, s.reqId, lease);
      assert.equal(retry.requestStatus, "completed");
      assert.equal(retry.resultOutcome, "passed");
      assert.equal(retry.inspection?.id, first.inspection?.id, "idempotent retry resolves the same inspection");
      // events must NOT double-fire (guard-idempotent + resolve-idempotent)
      const evCount = (
        await pool.query(
          `SELECT count(*)::int AS n FROM workflow_events WHERE aggregate_id=$1 AND event_type IN ('inspection_passed','inspection_failed')`,
          [s.reqId],
        )
      ).rows[0].n as number;
      assert.equal(evCount, 1, "exactly one passed/failed event after an idempotent complete retry");
      console.log("✓ E: complete idempotent on retry (same inspection) — no duplicate completion event");

      // ── F) a retry bound to a DIFFERENT inspection still conflicts ────────
      await expectCode(
        () => completeInspection(officer, s.reqId, { ...lease, inspectionId: "11111111-1111-1111-1111-111111111111" }),
        "CONFLICT",
        "complete retry bound to a different inspection",
      );
      console.log("✓ F: complete retry bound to a different inspection → 409 CONFLICT (not swallowed)");
    }

    // ── G) assay measurement-groups are ALSO out-of-order-replay-safe (review #1) ─
    {
      const s = await startFresh();
      const lease = { sessionId: s.sessionId, baseServerVersion: s.baseServerVersion, inspectionId: s.inspectionId };
      const T2 = "2026-07-12T09:00:00.000Z";
      const T1 = "2026-07-12T08:00:00.000Z";
      const T3 = "2026-07-12T10:00:00.000Z";
      const groupsAt = async () => (await getResult(officer, s.reqId)).inspection?.measurementGroups as Record<string, { grade?: string }> | null;
      // grade 65 @T2
      await saveResultDraft(officer, s.reqId, [], { quality: { grade: "65" } }, lease, T2);
      assert.equal((await groupsAt())?.quality?.grade, "65");
      // OUT-OF-ORDER older grade 60 @T1 → ignored (must NOT revert a certificate-bound value)
      await saveResultDraft(officer, s.reqId, [], { quality: { grade: "60" } }, lease, T1);
      assert.equal((await groupsAt())?.quality?.grade, "65", "older assay replay must not clobber newer grade");
      // strictly newer grade 70 @T3 → applies
      await saveResultDraft(officer, s.reqId, [], { quality: { grade: "70" } }, lease, T3);
      assert.equal((await groupsAt())?.quality?.grade, "70");
      console.log("✓ G: assay measurement-groups out-of-order replay ignored; newer applies");
    }

    // ── H) session lease is echoed ONLY to the assignee, not the company (review #2) ─
    {
      const s = await startFresh();
      const asOfficer = await getResult(officer, s.reqId);
      assert.ok(asOfficer.session && asOfficer.session.id === s.sessionId, "assignee officer sees the live lease");
      const companyUser = { id: 800001, role: "company", companyId: 1 } as const; // request company_id=1
      const asCompany = await getResult(companyUser, s.reqId);
      assert.equal(asCompany.session, null, "the inspected company must NOT receive the officer's lease coordinates");
      console.log("✓ H: lease echoed to the assignee only (company reader gets session=null)");
    }

    // ── I) epoch-millis-NUMBER timestamps parse + still order correctly (review #3) ─
    {
      const s = await startFresh();
      const lease = { sessionId: s.sessionId, baseServerVersion: s.baseServerVersion, inspectionId: s.inspectionId };
      const older = 1_752_300_000_000; // ms epoch
      const newer = 1_752_386_400_000; // ms epoch, +1 day
      const K = "visual_purity";
      const itemAt = async () => (await getResult(officer, s.reqId)).items.find((i) => i.key === K)?.result ?? null;
      // pass @newer (as a NUMBER, the shape a JS Date.now() client sends)
      await saveResultDraft(officer, s.reqId, [{ key: K, result: "pass", clientUpdatedAt: newer as unknown as string }], undefined, lease);
      assert.equal(await itemAt(), "pass");
      // OUT-OF-ORDER older epoch NUMBER → must be recognised as older and ignored
      await saveResultDraft(officer, s.reqId, [{ key: K, result: "fail", clientUpdatedAt: older as unknown as string }], undefined, lease);
      assert.equal(await itemAt(), "pass", "epoch-number timestamps must not silently disable ordering");
      console.log("✓ I: epoch-millis-number timestamps parse and order correctly");
    }

    console.log("\nqi-offline-drive: ALL PASSED");
  } finally {
    for (const id of reqIds) {
      await pool.query(`DELETE FROM quality_inspection_requests WHERE id=$1`, [id]).catch(() => {});
    }
    await pool.end();
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error("qi-offline-drive FAILED:", e);
    process.exit(1);
  },
);

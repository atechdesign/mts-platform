import { randomUUID } from "crypto";
import { pool } from "../db";
import { logger } from "./logger";
import {
  TaxApprovalStatus,
  TaxPaymentStatus,
  ManifestApprovalStatus,
  ManifestStatus,
  LedgerReferenceType,
  LedgerStatus,
  StockpileReferenceType,
  StockpileAction,
} from "./workflow-status";
import {
  decideStockyardMovement,
  defaultManifestRoute,
} from "./workflow-routing";
import { createNotification } from "./notify";

/**
 * Workflow side-effect orchestrator (ADR 0005, Phases 7–9).
 *
 * Each helper is idempotent and best-effort: it checks its idempotency key
 * (the partial unique indexes added in Phase 1 + deterministic ids) before
 * inserting, returns the existing row's id on a repeat, and never throws —
 * a downstream hiccup must not roll back the upstream business action.
 *
 * Raw `pool`/`pg` is used throughout because the backing tables span both
 * Drizzle-managed (`tax_declarations`, `transport_manifests`,
 * `stockpile_transactions`) and raw-SQL (`calculations`, `permit_requests`,
 * `mineral_ledger_transactions`) styles; raw SQL keeps the cross-table
 * transactions (FOR UPDATE locks) straightforward.
 *
 * The matching SD→calculation helper lives in routes/calculations.ts
 * (ensureCalculationForSalesDeclaration) because it needs the calc-local
 * column template and helpers.
 */

// ─── Phase 7: permit issue → pending tax declaration ─────────────────────
/**
 * Create the PENDING tax declaration for an issued permit. Idempotent via
 * the deterministic id `TAX-<permitId>` + ON CONFLICT, and a pre-check on
 * permit_id. `permit` is the issued permit_requests row (snake_case).
 */
export async function ensureTaxDeclarationForPermit(
  permit: any,
): Promise<string | null> {
  if (!permit?.id) return null;
  try {
    const permitId = String(permit.id);
    const existing = await pool.query(
      `SELECT id FROM tax_declarations WHERE permit_id = $1 LIMIT 1`,
      [permitId],
    );
    if (existing.rows[0]) return existing.rows[0].id as string;

    // Enrich amounts from the backing calculation where available; otherwise
    // leave 0 for the tax reviewer to finalise.
    let calc: any = null;
    if (permit.calculation_id) {
      const calcRes = await pool.query(
        `SELECT id, taxris_pay_amount, concession_project_id, sales_declaration_id
           FROM calculations WHERE id = $1 LIMIT 1`,
        [String(permit.calculation_id)],
      );
      calc = calcRes.rows[0] ?? null;
    }
    const qty = Number(permit.qty ?? 0) || 0;
    const taxAmount = Number(calc?.taxris_pay_amount ?? 0) || 0;
    const unitTaxRate = qty > 0 && taxAmount > 0 ? taxAmount / qty : 0;
    const id = `TAX-${permitId}`;

    const inserted = await pool.query(
      `INSERT INTO tax_declarations
         (id, created_at, permit_id, company, company_en, mineral,
          declared_qty, taxed_qty, unit_tax_rate, tax_amount,
          payment_status, approval_status,
          calculation_id, sales_declaration_id, concession_project_id, company_id,
          updated_at)
       VALUES ($1, now(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, now())
       ON CONFLICT (id) DO NOTHING
       RETURNING id`,
      [
        id,
        permitId,
        String(permit.company ?? ""),
        permit.company_en ?? null,
        String(permit.mineral ?? ""),
        String(qty),
        String(qty),
        String(unitTaxRate),
        String(taxAmount),
        TaxPaymentStatus.PENDING,
        TaxApprovalStatus.PENDING_REVIEW,
        permit.calculation_id ?? null,
        calc?.sales_declaration_id ?? permit.sales_declaration_id ?? null,
        calc?.concession_project_id ?? permit.concession_project_id ?? null,
        permit.company_id ?? null,
      ],
    );
    return (inserted.rows[0]?.id as string) ?? id;
  } catch (err) {
    logger.warn({ err }, "[orchestrator] ensureTaxDeclarationForPermit failed");
    return null;
  }
}

// ─── Per-truck tax (final-workflow §6) ───────────────────────────────────
/**
 * Create the PENDING tax declaration for ONE transport manifest (= one truck).
 * This is the per-truck replacement for ensureTaxDeclarationForPermit: when an
 * approved ໃບກຳກັບຂົນສົ່ງ carries N trucks (N manifest rows), each truck gets
 * its own tax row so qty/tax_amount are attributed per vehicle (Single Window).
 *
 * Idempotent on `manifest_id` (id = `TAX-<manifestId>`). The truck's share of
 * tax = (permit total TaxRIS amount / permit qty) × this truck's declared
 * weight. Created `approval_status='approved'` so the only remaining gate is
 * payment (Simulate → paid → ledger). `manifest` is the transport_manifests row.
 */
export async function ensureTaxDeclarationForManifest(
  manifest: any,
): Promise<string | null> {
  if (!manifest?.id) return null;
  try {
    const manifestId = String(manifest.id);
    const existing = await pool.query(
      `SELECT id FROM tax_declarations WHERE manifest_id = $1 LIMIT 1`,
      [manifestId],
    );
    if (existing.rows[0]) return existing.rows[0].id as string;

    // Resolve the backing permit (for total qty) + calc (for total tax) so the
    // truck's share can be distributed by weight.
    const permitId = manifest.permit_id ? String(manifest.permit_id) : null;
    let permit: any = null;
    if (permitId) {
      const pRes = await pool.query(
        `SELECT id, qty, calculation_id, company, mineral, company_id
           FROM permit_requests WHERE id = $1 LIMIT 1`,
        [permitId],
      );
      permit = pRes.rows[0] ?? null;
    }

    // Reconcile legacy per-permit tax (final-workflow §6 migration). The old
    // flow created one TAX-<permitId> at e-permit issue. Now this permit moves
    // to per-truck tax, so an UNPAID legacy per-permit row (manifest_id NULL)
    // would double-count — delete it. A PAID legacy row is a real fiscal record
    // (and may back a ledger entry), so it is intentionally left untouched.
    //
    // P2#12 (KNOWN, currently LATENT): if a PAID legacy TAX-<permitId> already
    // posted a qty_out for the WHOLE permit, the per-truck rows below post an
    // ADDITIONAL qty_out for the same goods → the permit's tonnage is counted
    // twice in the mineral ledger. This is latent on the current cutover (0
    // legacy tax rows exist), so we do NOT auto-reverse here. If real paid
    // per-permit data is ever migrated, run a one-time ledger reconcile to void
    // the legacy permit-level qty_out before enabling per-truck on those permits.
    if (permitId) {
      await pool.query(
        `DELETE FROM tax_declarations
          WHERE permit_id = $1 AND manifest_id IS NULL
            AND payment_status <> 'paid'`,
        [permitId],
      );
    }

    const calcId = manifest.calculation_id ?? permit?.calculation_id ?? null;
    let calc: any = null;
    if (calcId) {
      const cRes = await pool.query(
        `SELECT id, taxris_pay_amount, grand_total_numeric,
                concession_project_id, sales_declaration_id
           FROM calculations WHERE id = $1 LIMIT 1`,
        [String(calcId)],
      );
      calc = cRes.rows[0] ?? null;
    }

    // P1#9: a manifest with no backing permit AND no resolvable calc has no
    // basis for a tax assessment — skip rather than mint an orphan ₭0 row with
    // permit_id='' that would later post a zero-tax qty_out to the ledger.
    if (!permitId && !calc) {
      console.warn(
        `[tax] manifest ${manifestId} has no permit/calc — skipping per-truck tax declaration`,
      );
      return null;
    }

    // Both quantities are tonnes (ໂຕນ): manifest weight is officer-entered in
    // tonnes, and permit.qty is stored on a tonnes scale. IMPORTANT: do NOT
    // unit-convert permit.qty by permit.qty_unit — that column is dirty in real
    // data (gram/oz labels sit on tonnes-scale values, e.g. qty=0.16 "gram"),
    // so converting corrupts every non-"ton" permit. Treat qty as tonnes.
    const truckQty = Number(manifest.declared_weight ?? 0) || 0;
    const permitQty = Number(permit?.qty ?? 0) || 0;
    // Tax owed = the TaxRIS-quoted KIP amount ONLY (taxris_pay_amount, currency
    // LAK). P1#11: do NOT fall back to grand_total_numeric — that column is the
    // export VALUE in USD, not a tax, so using it as kip tax corrupted both the
    // company tax notice and the legal mineral ledger. When TaxRIS hasn't quoted
    // a kip amount yet, the per-truck amount is 0 and the row is parked at
    // PENDING_REVIEW (below) so it can never be paid/ledgered at ₭0.
    const totalTax = Number(calc?.taxris_pay_amount ?? 0) || 0;
    // EDGE (P3, latent): a calc-only manifest (no backing permit → permitQty=0)
    // has no per-truck denominator, so unitTaxRate stays 0 and the row is parked
    // at PENDING_REVIEW (below). No fiscal damage — it can't be paid/ledgered
    // until assessed — but the amount is left for the officer to set. The real
    // flow always carries a permit, so this only affects manual calc-only rows.
    const unitTaxRate = permitQty > 0 && totalTax > 0 ? totalTax / permitQty : 0;
    const taxAmount = unitTaxRate * truckQty;
    // Only a row with a real kip assessment is auto-approved (payable). With no
    // TaxRIS basis the row stays PENDING_REVIEW → awaiting assessment, never a
    // fake "approved, pay ₭0" notice that would draw down stock for free.
    const taxApproval =
      taxAmount > 0
        ? TaxApprovalStatus.APPROVED
        : TaxApprovalStatus.PENDING_REVIEW;
    const id = `TAX-${manifestId}`;

    // P3#28: stamp approved_at when the row is auto-approved (has a real
    // assessment) so the audit trail isn't blank.
    const approvedAt =
      taxApproval === TaxApprovalStatus.APPROVED ? new Date() : null;
    const inserted = await pool.query(
      `INSERT INTO tax_declarations
         (id, created_at, permit_id, manifest_id, plate, company, company_en, mineral,
          declared_qty, taxed_qty, unit_tax_rate, tax_amount,
          payment_status, approval_status,
          calculation_id, sales_declaration_id, concession_project_id, company_id,
          approved_at, updated_at)
       VALUES ($1, now(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, now())
       ON CONFLICT (id) DO NOTHING
       RETURNING id`,
      [
        id,
        permitId ?? "",
        manifestId,
        manifest.plate ?? null,
        String(manifest.company ?? permit?.company ?? ""),
        manifest.company_en ?? null,
        String(manifest.mineral ?? permit?.mineral ?? ""),
        String(truckQty),
        String(truckQty),
        String(unitTaxRate),
        String(taxAmount),
        TaxPaymentStatus.PENDING,
        taxApproval,
        calc?.id ?? calcId ?? null,
        manifest.sales_declaration_id ?? calc?.sales_declaration_id ?? null,
        manifest.concession_project_id ?? calc?.concession_project_id ?? null,
        manifest.company_id ?? permit?.company_id ?? null,
        approvedAt,
      ],
    );
    // Notify the company that a per-truck tax notice is now awaiting payment.
    if (inserted.rows[0]?.id) {
      void createNotification({
        type: "tax_notice_created",
        titleLo: "ມີໃບແຈ້ງພາສີໃໝ່ (ລໍຖ້າຊຳລະ)",
        titleEn: "New tax notice (pending payment)",
        messageLo: `ລົດ ${manifest.plate ?? ""} • ${manifest.mineral ?? permit?.mineral ?? ""} • ₭${Math.round(taxAmount).toLocaleString()}`,
        messageEn: `Truck ${manifest.plate ?? ""} • ${manifest.mineral ?? permit?.mineral ?? ""} • ₭${Math.round(taxAmount).toLocaleString()}`,
        recipientCompanyId: manifest.company_id ?? permit?.company_id ?? undefined,
        recipientCompanyName: String(manifest.company ?? permit?.company ?? "") || undefined,
        link: `/wallet-pending`,
        entityId: id,
      });
    }
    return (inserted.rows[0]?.id as string) ?? id;
  } catch (err) {
    logger.warn(
      { err },
      "[orchestrator] ensureTaxDeclarationForManifest failed",
    );
    return null;
  }
}

// ─── Phase 7: permit issue → pending transport manifest ──────────────────
/**
 * Create the PENDING transport manifest for an issued permit. Idempotent via
 * the deterministic id `MNF-<permitId>` + ON CONFLICT (and the
 * uniq_manifest_permit partial unique index as a backstop). `permit` is the
 * issued permit_requests row (snake_case).
 */
export async function ensureTransportManifestForPermit(
  permit: any,
): Promise<string | null> {
  if (!permit?.id) return null;
  try {
    const permitId = String(permit.id);
    const existing = await pool.query(
      `SELECT id FROM transport_manifests WHERE permit_id = $1 LIMIT 1`,
      [permitId],
    );
    if (existing.rows[0]) return existing.rows[0].id as string;

    // Seed an explicit default route so the manifest is never blank: minerals
    // originate at the mine/concession, and the dominant movement in this
    // export-tracking system is mine→export direct, which posts NO stockyard
    // movement (ADR 0005 / D3, Open Decision #4). If the upstream permit/SD
    // carries real routing (destination = a company stockyard), it threads
    // through here and the arrived/closed hook will post stock automatically.
    // Otherwise the officer overrides origin/destination type in admin before
    // marking arrived/closed when a yard is genuinely involved.
    const { originType, destinationType } = defaultManifestRoute(
      permit.origin_type,
      permit.destination_type,
    );
    const id = `MNF-${permitId}`;
    const inserted = await pool.query(
      `INSERT INTO transport_manifests
         (id, company, mineral, plate, driver, e_permit_ref, permit_id,
          calculation_id, sales_declaration_id, concession_project_id, company_id,
          origin, destination, origin_type, destination_type, stockyard_id, zone_id,
          declared_weight, status, approval_status, notes,
          created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21, now(), now())
       ON CONFLICT (id) DO NOTHING
       RETURNING id`,
      [
        id,
        permit.company ?? null,
        permit.mineral ?? null,
        permit.plate ?? null,
        permit.driver ?? null,
        permitId,
        permitId,
        permit.calculation_id ?? null,
        permit.sales_declaration_id ?? null,
        permit.concession_project_id ?? null,
        permit.company_id ?? null,
        permit.origin ?? null,
        permit.destination ?? null,
        originType,
        destinationType,
        permit.stockyard_id ?? null,
        permit.zone_id ?? null,
        permit.qty != null ? String(permit.qty) : null,
        ManifestStatus.PENDING_REVIEW,
        ManifestApprovalStatus.PENDING_REVIEW,
        `Auto-created on e-permit issue (cert ${permit.movement_cert_number ?? ""})`,
      ],
    );
    return (inserted.rows[0]?.id as string) ?? id;
  } catch (err) {
    logger.warn(
      { err },
      "[orchestrator] ensureTransportManifestForPermit failed",
    );
    return null;
  }
}

// ─── Phase 8: tax approved + paid → mineral ledger qty_out ───────────────
/**
 * Write the single legal/fiscal qty_out ledger entry for a tax declaration
 * that is both approved AND paid (ADR 0005 / D2). Idempotent on three levels:
 * the tax row's `ledger_transaction_id` backlink (checked under FOR UPDATE),
 * the uniq_mlt_tax_ref partial unique index, and an ON CONFLICT clause.
 * Transport manifests never touch the ledger — only stockyard (D3).
 */
export async function ensureLedgerTransactionForTaxDeclaration(
  taxId: string,
): Promise<string | null> {
  if (!taxId) return null;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const taxRes = await client.query(
      `SELECT * FROM tax_declarations WHERE id = $1 FOR UPDATE`,
      [taxId],
    );
    const tax = taxRes.rows[0];
    if (!tax) {
      await client.query("ROLLBACK");
      return null;
    }
    if (tax.ledger_transaction_id) {
      await client.query("COMMIT");
      return tax.ledger_transaction_id as string;
    }
    // Gate: post once PAID and the assessment isn't rejected. Per the §6 demo
    // flow (user decision 2026-06-28), a paid pending_review/₭0 per-truck tax
    // posts the truck's WEIGHT (qty_out) to the ledger at ₭0 tax — the kip
    // amount fills in when a real TaxRIS assessment exists. Only a REJECTED tax
    // never posts (its goods aren't moving).
    if (
      tax.payment_status !== TaxPaymentStatus.PAID ||
      tax.approval_status === TaxApprovalStatus.REJECTED
    ) {
      await client.query("ROLLBACK");
      return null;
    }

    // P0#2: never post a ledger qty_out for a truck whose backing manifest was
    // cancelled/rejected. The /review reject path already deletes unpaid tax and
    // blocks rejecting a paid one, but make the ledger gate authoritative too so
    // no path can draw down stock for cancelled transport.
    if (tax.manifest_id) {
      const mRes = await client.query(
        `SELECT status, approval_status FROM transport_manifests WHERE id = $1`,
        [tax.manifest_id],
      );
      const m = mRes.rows[0];
      const dead = ["cancelled", "rejected"];
      if (
        m &&
        (dead.includes(String(m.status ?? "").toLowerCase()) ||
          dead.includes(String(m.approval_status ?? "").toLowerCase()))
      ) {
        await client.query("ROLLBACK");
        return null;
      }
    }

    // The ledger requires a NOT NULL company_id. Resolve from the tax row,
    // falling back to a name match; skip (don't fabricate) if unresolved.
    let companyId = Number(tax.company_id) || null;
    if (!companyId && tax.company) {
      const c = await client.query(
        `SELECT id FROM companies
          WHERE lower(name_lao) = lower($1)
             OR lower(coalesce(concession_name, '')) = lower($1)
          LIMIT 1`,
        [String(tax.company)],
      );
      companyId = c.rows[0]?.id ?? null;
    }
    if (!companyId) {
      await client.query("ROLLBACK");
      logger.warn(
        { taxId },
        "[orchestrator] ledger skip: unresolved company_id for tax declaration",
      );
      return null;
    }

    const qtyOut = Number(tax.taxed_qty) || 0;
    const txId = randomUUID();
    await client.query(
      `INSERT INTO mineral_ledger_transactions
         (transaction_id, company_id, project_id, mineral_type, unit,
          qty_in, qty_out, net_balance, reference_type, reference_doc_id,
          status, created_by, tax_amount, truck_plate, occurred_at, created_at)
       VALUES ($1,$2,$3,$4,$5,0,$6,$7,$8,$9,$10,$11,$12,$13, now(), now())
       ON CONFLICT (reference_doc_id) WHERE reference_type = 'tax_declaration' DO NOTHING`,
      [
        txId,
        companyId,
        tax.concession_project_id ?? null,
        String(tax.mineral ?? ""),
        "ໂຕນ",
        qtyOut,
        -qtyOut,
        LedgerReferenceType.TAX_DECLARATION,
        String(taxId),
        LedgerStatus.VERIFIED,
        "system",
        // Per-truck attribution (final-workflow §6): which truck paid how much.
        Number(tax.tax_amount) || 0,
        tax.plate ?? null,
      ],
    );
    // Resolve the real ledger row (handles the ON CONFLICT-skipped case).
    const ledgerRow = await client.query(
      `SELECT transaction_id FROM mineral_ledger_transactions
        WHERE reference_type = 'tax_declaration' AND reference_doc_id = $1
        LIMIT 1`,
      [String(taxId)],
    );
    const ledgerTxId = (ledgerRow.rows[0]?.transaction_id as string) ?? txId;
    await client.query(
      `UPDATE tax_declarations SET ledger_transaction_id = $1, updated_at = now() WHERE id = $2`,
      [ledgerTxId, taxId],
    );
    await client.query("COMMIT");
    return ledgerTxId;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* ignore */
    }
    logger.warn(
      { err },
      "[orchestrator] ensureLedgerTransactionForTaxDeclaration failed",
    );
    return null;
  } finally {
    client.release();
  }
}

// ─── Phase 9: manifest arrived/closed → stockyard movement ───────────────
/**
 * Post the physical stockyard movement for a manifest that has arrived/closed
 * (ADR 0005 / D3). Movement rules:
 *   destination = stockyard  → IN to that yard/zone
 *   origin      = stockyard  → OUT from that yard/zone
 *   both        = stockyard  → OUT (origin) + IN (destination)
 *   neither stockyard        → nothing posted (e.g. mine→export direct)
 *   yard involved but zone unresolved → manifest held pending_stockyard_assignment
 * Idempotent via uniq_stockpile_ref (reference_type, reference_doc_id, action).
 */
export async function ensureStockyardTransactionForManifest(
  manifestId: string,
): Promise<{ posted: boolean; reason?: string } | null> {
  if (!manifestId) return null;
  try {
    const mRes = await pool.query(
      `SELECT * FROM transport_manifests WHERE id = $1 LIMIT 1`,
      [manifestId],
    );
    const m = mRes.rows[0];
    if (!m) return null;

    const move = decideStockyardMovement(m.origin_type, m.destination_type);
    if (!move.posts) {
      // mine→export direct, or routing not yet specified — nothing to post.
      return { posted: false, reason: move.reason };
    }
    const qty = Number(m.declared_weight) || 0;
    if (qty <= 0) return { posted: false, reason: "no_quantity" };

    let lastTxId: number | null = null;
    if (move.postOut) {
      lastTxId = (await postStockpileMovement(m, StockpileAction.OUT)) ?? lastTxId;
    }
    if (move.postIn) {
      lastTxId = (await postStockpileMovement(m, StockpileAction.IN)) ?? lastTxId;
    }

    if (lastTxId == null) {
      // A yard is involved but no zone could be resolved — hold for assignment.
      await pool.query(
        `UPDATE transport_manifests
            SET status = $1, updated_at = now()
          WHERE id = $2 AND status NOT IN ($3, $4)`,
        [
          ManifestStatus.PENDING_STOCKYARD_ASSIGNMENT,
          manifestId,
          ManifestStatus.CLOSED,
          ManifestStatus.CANCELLED,
        ],
      );
      return { posted: false, reason: "pending_stockyard_assignment" };
    }

    await pool.query(
      `UPDATE transport_manifests SET stockyard_transaction_id = $1, updated_at = now() WHERE id = $2`,
      [lastTxId, manifestId],
    );
    return { posted: true };
  } catch (err) {
    logger.warn(
      { err },
      "[orchestrator] ensureStockyardTransactionForManifest failed",
    );
    return null;
  }
}

/**
 * Post one stockpile movement (IN or OUT) for a manifest, with the same
 * row-locking + zone-balance update the manual endpoint uses, plus an
 * idempotent ON CONFLICT against uniq_stockpile_ref. Returns the
 * stockpile_transactions.id, or null when no zone can be resolved.
 */
async function postStockpileMovement(
  m: any,
  action: string,
): Promise<number | null> {
  const stockyardId = Number(m.stockyard_id) || null;
  if (!stockyardId) return null;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Resolve the zone: explicit zone_id, else by (stockyard, mineral).
    let zoneId = Number(m.zone_id) || null;
    if (!zoneId) {
      const z = await client.query(
        `SELECT id FROM stockpile_zones
          WHERE stockpile_id = $1 AND mineral_type = $2 LIMIT 1`,
        [stockyardId, String(m.mineral ?? "")],
      );
      zoneId = z.rows[0]?.id ?? null;
    }
    if (!zoneId) {
      await client.query("ROLLBACK");
      return null;
    }

    const zoneRes = await client.query(
      `SELECT id, current_amount, capacity FROM stockpile_zones WHERE id = $1 FOR UPDATE`,
      [zoneId],
    );
    if (zoneRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return null;
    }
    const z = zoneRes.rows[0];
    const qty = Number(m.declared_weight) || 0;
    const sign = action === StockpileAction.IN ? 1 : -1;
    const current = Number(z.current_amount ?? 0);
    const capacity = Number(z.capacity ?? 0);
    const next = current + sign * qty;

    // Idempotent insert keyed on (reference_type, reference_doc_id, action).
    const ins = await client.query(
      `INSERT INTO stockpile_transactions
         (stockpile_id, zone_id, action, quantity,
          reference_type, reference_doc_id, manifest_id, permit_id, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (reference_type, reference_doc_id, action)
         WHERE reference_type IS NOT NULL AND reference_doc_id IS NOT NULL
         DO NOTHING
       RETURNING id`,
      [
        stockyardId,
        zoneId,
        action,
        qty,
        StockpileReferenceType.TRANSPORT_MANIFEST,
        String(m.id),
        String(m.id),
        m.permit_id ?? null,
        `Auto-posted from manifest ${m.id}`,
      ],
    );
    if (ins.rowCount === 0) {
      // Already posted for this (manifest, action) — idempotent no-op, don't
      // move stock again. Return the existing transaction id.
      await client.query("ROLLBACK");
      const ex = await pool.query(
        `SELECT id FROM stockpile_transactions
          WHERE reference_type = $1 AND reference_doc_id = $2 AND action = $3 LIMIT 1`,
        [StockpileReferenceType.TRANSPORT_MANIFEST, String(m.id), action],
      );
      return ex.rows[0]?.id ?? null;
    }

    // Update the zone balance. Auto-postings reflect a physical movement that
    // already happened, so we record it and clamp the displayed amount at 0
    // rather than rejecting (unlike the manual endpoint).
    const clampedNext = next < 0 ? 0 : next;
    const nextStatus =
      capacity > 0 && clampedNext / capacity >= 0.95
        ? "ເຕັມ"
        : capacity > 0 && clampedNext / capacity < 0.15
          ? "ຕ່ຳ"
          : "ປົກກະຕິ";
    await client.query(
      `UPDATE stockpile_zones SET current_amount = $1, status = $2, updated_at = now() WHERE id = $3`,
      [clampedNext, nextStatus, zoneId],
    );
    await client.query(`UPDATE stockpiles SET updated_at = now() WHERE id = $1`, [
      stockyardId,
    ]);
    await client.query("COMMIT");
    return ins.rows[0].id as number;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      /* ignore */
    }
    logger.warn({ err }, "[orchestrator] postStockpileMovement failed");
    return null;
  } finally {
    client.release();
  }
}

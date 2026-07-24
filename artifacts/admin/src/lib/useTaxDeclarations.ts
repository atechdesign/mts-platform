/**
 * useTaxDeclarations — API-backed storage layer for ການແຈ້ງພາສີ.
 *
 * Step 2 in the movement workflow: after the E-Permit (movement
 * certificate) is issued, the operator records the export-tax
 * declaration here before the Transport Manifest can be issued.
 *
 * Backed by /api/tax-declarations (PostgreSQL via Drizzle). TanStack
 * Query caches the list for 30 s and invalidates on every mutation.
 */
import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export type TaxDeclarationStatus = "pending" | "paid" | "cancelled";

export interface TaxDeclaration {
  id: string;
  createdAt: string;
  /** Source E-Permit / movement certificate this declaration covers. */
  permitId: string;
  /** Per-truck transport manifest this tax declaration belongs to, when available. */
  manifestId?: string;
  /** Snapshot of the permit at create time. */
  company: string;
  companyEn?: string;
  mineral: string;
  /** Tons declared on the movement certificate. */
  declaredQty: number;
  /** Tons the operator actually paid tax on. */
  taxedQty: number;
  /** Unit price in LAK / ton used to compute taxAmount. */
  unitTaxRate: number;
  /** Computed = taxedQty * unitTaxRate. */
  taxAmount: number;
  paymentStatus: TaxDeclarationStatus;
  /** Timestamp the operator marked the declaration paid. */
  paidAt?: string;
  /** Free-form note — e.g. reference to a TaxRIS receipt or branch. */
  remark?: string;
  /** Review gate (separate from paymentStatus): draft|pending_review|approved|rejected. */
  approvalStatus?: string;
  /** Backlink to the mineral-ledger qty_out posted on approved+paid. */
  ledgerTransactionId?: string;
}

const QK = ["/api/tax-declarations"];

function taxDeclarationPath(id: string, suffix = "") {
  return `/api/tax-declarations/${encodeURIComponent(id)}${suffix}`;
}

function rowToDeclaration(r: any): TaxDeclaration {
  return {
    id: r.id,
    createdAt: r.createdAt,
    permitId: r.permitId,
    manifestId: r.manifestId ?? undefined,
    company: r.company,
    companyEn: r.companyEn ?? undefined,
    mineral: r.mineral,
    declaredQty: Number(r.declaredQty),
    taxedQty: Number(r.taxedQty),
    unitTaxRate: Number(r.unitTaxRate),
    taxAmount: Number(r.taxAmount),
    paymentStatus: r.paymentStatus,
    paidAt: r.paidAt ?? undefined,
    remark: r.remark ?? undefined,
    approvalStatus: r.approvalStatus ?? undefined,
    ledgerTransactionId: r.ledgerTransactionId ?? undefined,
  };
}

/** Read once outside React (used by /transport-manifest's paid-tax gate). */
export async function readTaxDeclarations(): Promise<TaxDeclaration[]> {
  const res = await fetch("/api/tax-declarations", { credentials: "include" });
  if (!res.ok) return [];
  const json = await res.json();
  return (json.data ?? []).map(rowToDeclaration);
}

/**
 * Return the latest declaration for a given permit ID, or undefined
 * when none exists. Used by /transport-manifest to block manifest
 * creation until the tax is paid.
 */
export async function findTaxDeclarationByPermit(
  permitId: string,
): Promise<TaxDeclaration | undefined> {
  if (!permitId) return undefined;
  const list = await readTaxDeclarations();
  return list.find((d) => d.permitId === permitId);
}

export function useTaxDeclarations(): {
  list: TaxDeclaration[];
  add: (
    input: Omit<TaxDeclaration, "id" | "createdAt" | "taxAmount"> & {
      taxAmount?: number;
    },
  ) => Promise<TaxDeclaration>;
  update: (id: string, patch: Partial<TaxDeclaration>) => Promise<void>;
  markPaid: (id: string) => Promise<void>;
  review: (
    id: string,
    decision: "approve" | "reject",
    comment?: string,
  ) => Promise<void>;
  verifyPayment: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  removeMany: (ids: ReadonlyArray<string>) => Promise<void>;
} {
  const qc = useQueryClient();

  const { data: list = [] } = useQuery<TaxDeclaration[]>({
    queryKey: QK,
    queryFn: readTaxDeclarations,
    staleTime: 30_000,
  });

  const hit = (path: string, body: unknown, method = "POST") =>
    fetch(path, {
      method,
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => {
      if (!r.ok) throw new Error(`${r.status}`);
      return r.json();
    });

  const add = async (
    input: Omit<TaxDeclaration, "id" | "createdAt" | "taxAmount"> & {
      taxAmount?: number;
    },
  ) => {
    const { data } = await hit("/api/tax-declarations", input);
    qc.invalidateQueries({ queryKey: QK });
    return rowToDeclaration(data);
  };

  const update = async (id: string, patch: Partial<TaxDeclaration>) => {
    await hit(taxDeclarationPath(id), patch, "PATCH");
    qc.invalidateQueries({ queryKey: QK });
  };

  const markPaid = (id: string) => update(id, { paymentStatus: "paid" });

  // Government approval workflow (ADR 0005 / Phase 8). `review` approves or
  // rejects; `verifyPayment` marks the declaration paid. The server posts the
  // single qty_out mineral-ledger entry once it is both approved AND paid.
  const review = async (
    id: string,
    decision: "approve" | "reject",
    comment?: string,
  ) => {
    await hit(taxDeclarationPath(id, "/review"), { decision, comment });
    qc.invalidateQueries({ queryKey: QK });
  };

  const verifyPayment = async (id: string) => {
    await hit(taxDeclarationPath(id, "/verify-payment"), {});
    qc.invalidateQueries({ queryKey: QK });
  };

  const remove = async (id: string) => {
    await fetch(taxDeclarationPath(id), {
      method: "DELETE",
      credentials: "include",
    });
    qc.invalidateQueries({ queryKey: QK });
  };

  const removeMany = async (ids: ReadonlyArray<string>) => {
    await Promise.all(
      ids.map((id) =>
        fetch(taxDeclarationPath(id), {
          method: "DELETE",
          credentials: "include",
        }),
      ),
    );
    qc.invalidateQueries({ queryKey: QK });
  };

  return useMemo(
    () => ({
      list,
      add,
      update,
      markPaid,
      review,
      verifyPayment,
      remove,
      removeMany,
    }),
    [list],
  );
}

// One-time cleanup of legacy localStorage key. No-op after first run.
if (typeof window !== "undefined") {
  try {
    localStorage.removeItem("mts_tax_declarations_v1"); // allowed: one-time legacy cleanup
  } catch {
    /* ignore */
  }
}

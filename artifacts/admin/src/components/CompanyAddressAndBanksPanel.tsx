import { useMemo, useState } from "react";
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  PencilIcon,
  Trash2Icon,
  PlusIcon,
  XIcon,
  MapPinIcon,
  BuildingIcon,
  LandmarkIcon,
  ShieldIcon,
  CheckCircle2Icon,
  ClockIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

/**
 * CompanyAddressAndBanksPanel — renders the 2 lower sections of the
 * company-detail tab=company page:
 *
 *   1. ຂໍ້ມູນທີ່ຢູ່ບໍລິສັດ
 *      - Head office card (read-only summary of the parent company's
 *        registered address + map placeholder).
 *      - Local branch offices list ("ຂໍ້ມູນຫ້ອງການສຳນັກງານທ້ອງຖິ່ນ") with
 *        add / edit / delete cards. Persisted to /api/companies/:id/
 *        branch-offices.
 *
 *   2. ຂໍ້ມູນບັນຊີທະນາຄານ
 *      - "ບັນຊີສຳລັບການນຳເຂົ້າ ແລະ ສົ່ງອອກ" (account_type = "transaction")
 *      - "ບັນຊີສຳລັບເງິນຄ້ຳປະກັນ" (account_type = "guarantee")
 *      Both tables share the same add / edit / delete modal, driven by
 *      /api/companies/:id/bank-accounts.
 *
 * Section 1 of tab=company (the existing "ຂໍ້ມູນບໍລິສັດ" enterprise + owner
 * cards) is rendered by the parent CompanyDetailPage above this panel.
 */

interface Branch {
  id: number;
  company_id: number;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  latitude: string | number | null;
  longitude: string | number | null;
  note: string | null;
  created_at?: string;
  updated_at?: string;
}

interface BankAccount {
  id: number;
  company_id: number;
  account_type: "transaction" | "guarantee" | string;
  bank_name: string;
  bank_logo_url: string | null;
  account_holder_name: string | null;
  account_number: string | null;
  currency: string | null;
  status: string;
  note: string | null;
}

interface Props {
  companyId: number;
  // Read-only data from the parent company record — fed into the
  // head-office card so we don't refetch /companies/:id here.
  company: {
    address?: string | null;
    village?: string | null;
    district?: string | null;
    province?: string | null;
    phone?: string | null;
    email?: string | null;
    website?: string | null;
    latitude?: string | number | null;
    longitude?: string | number | null;
  };
}

export function CompanyAddressAndBanksPanel({ companyId, company }: Props) {
  const qc = useQueryClient();
  const { toast } = useToast();

  // ── Branch offices ──
  const { data: branchesResp } = useQuery<{ data: Branch[] }>({
    queryKey: ["/api/companies", companyId, "branch-offices"],
    queryFn: async () => {
      const res = await fetch(
        `/api/companies/${companyId}/branch-offices`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error(`${res.status}`);
      return await res.json();
    },
    enabled: !!companyId,
  });
  const branches: Branch[] = branchesResp?.data ?? [];

  const [branchModal, setBranchModal] = useState<
    | { mode: "create" }
    | { mode: "edit"; row: Branch }
    | null
  >(null);

  const upsertBranchMutation = useMutation({
    mutationFn: async (vars: {
      mode: "create" | "edit";
      id?: number;
      body: Partial<Branch>;
    }) => {
      const url =
        vars.mode === "create"
          ? `/api/companies/${companyId}/branch-offices`
          : `/api/companies/${companyId}/branch-offices/${vars.id}`;
      const res = await fetch(url, {
        method: vars.mode === "create" ? "POST" : "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(vars.body),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        try {
          const j = JSON.parse(txt);
          throw new Error(j.error || j.detail || txt);
        } catch {
          throw new Error(txt || `${res.status}`);
        }
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["/api/companies", companyId, "branch-offices"],
      });
      setBranchModal(null);
      toast({ variant: "success", title: "ບັນທຶກສຳເລັດ" });
    },
    onError: (e: any) =>
      toast({
        variant: "destructive",
        title: "ບັນທຶກບໍ່ສຳເລັດ",
        description: e?.message || String(e),
      }),
  });

  const deleteBranchMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(
        `/api/companies/${companyId}/branch-offices/${id}`,
        { method: "DELETE", credentials: "include" },
      );
      if (!res.ok) throw new Error(`${res.status}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["/api/companies", companyId, "branch-offices"],
      });
      toast({ variant: "success", title: "ລຶບສຳເລັດ" });
    },
    onError: (e: any) =>
      toast({
        variant: "destructive",
        title: "ລຶບບໍ່ສຳເລັດ",
        description: e?.message || String(e),
      }),
  });

  // ── Bank accounts ──
  const { data: banksResp } = useQuery<{ data: BankAccount[] }>({
    queryKey: ["/api/companies", companyId, "bank-accounts"],
    queryFn: async () => {
      const res = await fetch(
        `/api/companies/${companyId}/bank-accounts`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error(`${res.status}`);
      return await res.json();
    },
    enabled: !!companyId,
  });
  const bankAccounts: BankAccount[] = banksResp?.data ?? [];
  const txAccounts = useMemo(
    () => bankAccounts.filter((b) => b.account_type === "transaction"),
    [bankAccounts],
  );
  const guaranteeAccounts = useMemo(
    () => bankAccounts.filter((b) => b.account_type === "guarantee"),
    [bankAccounts],
  );

  const [bankModal, setBankModal] = useState<
    | { mode: "create"; accountType: "transaction" | "guarantee" }
    | { mode: "edit"; row: BankAccount }
    | null
  >(null);

  const upsertBankMutation = useMutation({
    mutationFn: async (vars: {
      mode: "create" | "edit";
      id?: number;
      body: Partial<BankAccount>;
    }) => {
      const url =
        vars.mode === "create"
          ? `/api/companies/${companyId}/bank-accounts`
          : `/api/companies/${companyId}/bank-accounts/${vars.id}`;
      const res = await fetch(url, {
        method: vars.mode === "create" ? "POST" : "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(vars.body),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        try {
          const j = JSON.parse(txt);
          throw new Error(j.error || j.detail || txt);
        } catch {
          throw new Error(txt || `${res.status}`);
        }
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["/api/companies", companyId, "bank-accounts"],
      });
      setBankModal(null);
      toast({ variant: "success", title: "ບັນທຶກສຳເລັດ" });
    },
    onError: (e: any) =>
      toast({
        variant: "destructive",
        title: "ບັນທຶກບໍ່ສຳເລັດ",
        description: e?.message || String(e),
      }),
  });

  const deleteBankMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(
        `/api/companies/${companyId}/bank-accounts/${id}`,
        { method: "DELETE", credentials: "include" },
      );
      if (!res.ok) throw new Error(`${res.status}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["/api/companies", companyId, "bank-accounts"],
      });
      toast({ variant: "success", title: "ລຶບສຳເລັດ" });
    },
    onError: (e: any) =>
      toast({
        variant: "destructive",
        title: "ລຶບບໍ່ສຳເລັດ",
        description: e?.message || String(e),
      }),
  });

  const headOfficeAddress =
    company.address ||
    [company.village, company.district, company.province]
      .filter(Boolean)
      .join(", ") ||
    "—";

  return (
    <div className="space-y-5">
      {/* ─────────── Section 3: ຂໍ້ມູນທີ່ຢູ່ບໍລິສັດ ───────────
          Outer panel style matches sections 1 + 2 above on the page
          (indigo border, faint indigo tint background). Inner white
          cards (head office + each branch) sit inside. */}
      <section
        className="rounded-2xl border border-[#c7d2fe] dark:border-[#312e5f] bg-white dark:bg-[#1a1d2e] p-4 sm:p-5"
        data-testid="section-company-address"
      >
        <h2 className="font-bold text-[#1e293b] dark:text-white text-lg mb-4">
          ຂໍ້ມູນທີ່ຢູ່ບໍລິສັດ
        </h2>

        {/* Head office card */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5 sm:p-6 mb-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
            <h3 className="font-bold text-[#202020] text-base">
              ທີ່ຢູ່ສຳນັກງານໃຫຍ່
            </h3>
            {/* Editing the head-office address routes back to the main
                edit modal (handled by the parent page's existing
                ແກ້ໄຂ button at the top of tab=company), so we don't
                duplicate that affordance here. */}
          </div>
          {/* Head-office card now shows only the address — website, contact
              phone, and email live on the company info panel (section 1) so
              this card stays focused on location. */}
          <div>
            <p className="text-[12px] text-[#64748b] mb-1 flex items-center gap-1.5">
              <MapPinIcon className="size-3.5" />
              ທີ່ຢູ່ສຳນັກງານໃຫຍ່
            </p>
            <p className="text-[13px] text-[#202020] font-semibold">
              {headOfficeAddress}
            </p>
          </div>
          {/* Map placeholder — keeps layout parity with the design but
              avoids loading react-leaflet here; the parent CompanyDetailPage
              already renders a full GIS map elsewhere. */}
          <div className="mt-4 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] h-56 flex flex-col items-center justify-center text-[#94a3b8]">
            <MapPinIcon className="size-8 mb-2" />
            <p className="text-[12px]">ແຜນທີ່</p>
            {company.latitude && company.longitude ? (
              <p className="text-[11px] font-mono mt-1">
                {String(company.latitude)}, {String(company.longitude)}
              </p>
            ) : (
              <p className="text-[11px]">ຍັງບໍ່ມີຈຸດພິກັດ</p>
            )}
          </div>
        </div>

        {/* Local branch offices */}
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-[#202020] text-base">
            ຂໍ້ມູນຫ້ອງການສຳນັກງານທ້ອງຖິ່ນ
          </h3>
          <Button
            onClick={() => setBranchModal({ mode: "create" })}
            variant="outline"
            className="h-9 rounded-lg border-[#4f46e5] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-xs font-semibold"
            data-testid="btn-add-branch"
          >
            <PlusIcon className="size-4 mr-1" />
            ເພີ່ມຫ້ອງການທ້ອງຖິ່ນ
          </Button>
        </div>
        <div className="space-y-3">
          {branches.length === 0 ? (
            <div className="bg-white dark:bg-[#1a1d2e] border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-8 text-center text-sm text-[#94a3b8]">
              ຍັງບໍ່ມີຫ້ອງການທ້ອງຖິ່ນ — ກົດ "ເພີ່ມຫ້ອງການທ້ອງຖິ່ນ"
            </div>
          ) : (
            branches.map((b, i) => (
              <div
                key={b.id}
                className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5"
                data-testid={`branch-row-${b.id}`}
              >
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-bold text-[#202020] text-sm">
                    ຫ້ອງການທ້ອງຖິ່ນ #{i + 1}
                  </h4>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => setBranchModal({ mode: "edit", row: b })}
                      variant="outline"
                      className="h-8 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-xs"
                    >
                      <PencilIcon className="size-3 mr-1" />
                      ແກ້ໄຂ
                    </Button>
                    <Button
                      onClick={() => {
                        if (
                          window.confirm(
                            `ລຶບຫ້ອງການ "${b.name}" ອອກຫຼື?`,
                          )
                        ) {
                          deleteBranchMutation.mutate(b.id);
                        }
                      }}
                      variant="outline"
                      className="h-8 px-3 rounded-lg border-red-200 text-red-600 hover:bg-red-50 text-xs"
                    >
                      <Trash2Icon className="size-3 mr-1" />
                      ລຶບ
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                  <div>
                    <p className="text-[11px] text-[#64748b] mb-0.5">
                      ຊື່ຫ້ອງການສຳນັກງານທ້ອງຖິ່ນ
                    </p>
                    <p className="text-[13px] text-[#202020] font-semibold">
                      {b.name}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748b] mb-0.5">
                      ທີ່ຢູ່ຫ້ອງການ
                    </p>
                    <p className="text-[13px] text-[#202020]">
                      {b.address || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748b] mb-0.5">
                      ເບີຕິດຕໍ່ (ບໍລິສັດ/ສ່ວນຕົວ) ຫຼື WhatsApp
                    </p>
                    <p className="text-[13px] text-[#202020]">
                      {b.phone || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#64748b] mb-0.5">ອີເມວ</p>
                    <p className="text-[13px] text-[#202020]">
                      {b.email || "—"}
                    </p>
                  </div>
                </div>
                {(b.latitude || b.longitude) && (
                  <div className="mt-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] h-40 flex flex-col items-center justify-center text-[#94a3b8]">
                    <MapPinIcon className="size-6 mb-1" />
                    <p className="text-[10px] font-mono">
                      {String(b.latitude)}, {String(b.longitude)}
                    </p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* ─────────── Section 4: ຂໍ້ມູນບັນຊີທະນາຄານ ───────────
          Same outer panel treatment as sections 1–3 so the four
          top-level groups read consistently. */}
      <section
        className="rounded-2xl border border-[#c7d2fe] dark:border-[#312e5f] bg-white dark:bg-[#1a1d2e] p-4 sm:p-5"
        data-testid="section-bank-accounts"
      >
        <h2 className="font-bold text-[#1e293b] dark:text-white text-lg mb-4">
          ຂໍ້ມູນບັນຊີທະນາຄານ
        </h2>

        {/* Transaction accounts */}
        <BankAccountsCard
          titleLo="ບັນຊີສຳລັບການນຳເຂົ້າ ແລະ ສົ່ງອອກ"
          icon={LandmarkIcon}
          accounts={txAccounts}
          onAdd={() =>
            setBankModal({ mode: "create", accountType: "transaction" })
          }
          onEdit={(row) => setBankModal({ mode: "edit", row })}
          onDelete={(id, label) => {
            if (window.confirm(`ລຶບບັນຊີ "${label}" ອອກຫຼື?`)) {
              deleteBankMutation.mutate(id);
            }
          }}
          dataTestPrefix="tx"
        />

        {/* Guarantee accounts */}
        <div className="mt-5">
          <BankAccountsCard
            titleLo="ບັນຊີສຳລັບເງິນຄ້ຳປະກັນ"
            icon={ShieldIcon}
            accounts={guaranteeAccounts}
            onAdd={() =>
              setBankModal({ mode: "create", accountType: "guarantee" })
            }
            onEdit={(row) => setBankModal({ mode: "edit", row })}
            onDelete={(id, label) => {
              if (window.confirm(`ລຶບບັນຊີ "${label}" ອອກຫຼື?`)) {
                deleteBankMutation.mutate(id);
              }
            }}
            dataTestPrefix="grt"
          />
        </div>
      </section>

      {/* ──── Modals ──── */}
      {branchModal && (
        <BranchModal
          mode={branchModal.mode}
          initial={
            branchModal.mode === "edit" ? branchModal.row : undefined
          }
          submitting={upsertBranchMutation.isPending}
          onCancel={() => setBranchModal(null)}
          onSubmit={(body) =>
            upsertBranchMutation.mutate({
              mode: branchModal.mode,
              id:
                branchModal.mode === "edit"
                  ? branchModal.row.id
                  : undefined,
              body,
            })
          }
        />
      )}
      {bankModal && (
        <BankAccountModal
          mode={bankModal.mode}
          initial={bankModal.mode === "edit" ? bankModal.row : undefined}
          forcedType={
            bankModal.mode === "create" ? bankModal.accountType : undefined
          }
          submitting={upsertBankMutation.isPending}
          onCancel={() => setBankModal(null)}
          onSubmit={(body) =>
            upsertBankMutation.mutate({
              mode: bankModal.mode,
              id:
                bankModal.mode === "edit" ? bankModal.row.id : undefined,
              body,
            })
          }
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────

function BankAccountsCard({
  titleLo,
  icon: Icon,
  accounts,
  onAdd,
  onEdit,
  onDelete,
  dataTestPrefix,
}: {
  titleLo: string;
  icon: any;
  accounts: BankAccount[];
  onAdd: () => void;
  onEdit: (row: BankAccount) => void;
  onDelete: (id: number, label: string) => void;
  dataTestPrefix: string;
}) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5 sm:p-6">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <h3 className="font-bold text-[#202020] text-base flex items-center gap-2">
          <Icon className="size-4 text-[#4f46e5]" />
          {titleLo}
        </h3>
        <Button
          onClick={onAdd}
          variant="outline"
          className="h-9 rounded-lg border-[#4f46e5] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-xs font-semibold"
          data-testid={`btn-add-bank-${dataTestPrefix}`}
        >
          <PlusIcon className="size-4 mr-1" />
          ເພີ່ມບັນຊີທະນາຄານ
        </Button>
      </div>
      <div className="overflow-x-auto rounded-lg border border-[#e2e8f0] dark:border-[#2d3348]">
        <table className="w-full text-sm">
          <thead className="bg-[#f8fafc] dark:bg-[#0f111a]">
            <tr className="text-[#475569] text-xs">
              {/* ລ/ດ stays on one line — without whitespace-nowrap the
                  3-character header was wrapping into three vertical
                  rows on narrow widths. */}
              <th className="text-left px-4 py-2.5 font-semibold whitespace-nowrap w-16">
                ລ/ດ
              </th>
              <th className="text-left px-4 py-2.5 font-semibold whitespace-nowrap">
                ຊື່ທະນາຄານ
              </th>
              <th className="text-left px-4 py-2.5 font-semibold whitespace-nowrap">
                ຊື່ບັນຊີ
              </th>
              <th className="text-left px-4 py-2.5 font-semibold whitespace-nowrap">
                ເລກບັນຊີ
              </th>
              <th className="text-left px-4 py-2.5 font-semibold whitespace-nowrap">
                ສະຖານະ
              </th>
              <th className="text-left px-4 py-2.5 font-semibold whitespace-nowrap w-[160px]">
                ຈັດການ
              </th>
            </tr>
          </thead>
          <tbody>
            {accounts.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-8 text-center text-sm text-[#94a3b8]"
                >
                  ຍັງບໍ່ມີບັນຊີ — ກົດ "ເພີ່ມບັນຊີທະນາຄານ"
                </td>
              </tr>
            ) : (
              accounts.map((a, i) => (
                <tr
                  key={a.id}
                  className="border-t border-[#f1f5f9] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                >
                  <td className="px-4 py-2.5 text-[#64748b] text-xs">
                    {i + 1}.
                  </td>
                  <td className="px-4 py-2.5 text-[13px] text-[#202020]">
                    <div className="flex items-center gap-2">
                      <div className="size-6 rounded-full bg-[#eef2ff] flex items-center justify-center shrink-0">
                        {a.bank_logo_url ? (
                          // eslint-disable-next-line jsx-a11y/alt-text
                          <img
                            src={a.bank_logo_url}
                            className="size-6 rounded-full object-cover"
                          />
                        ) : (
                          <BuildingIcon className="size-3.5 text-[#4f46e5]" />
                        )}
                      </div>
                      <span>{a.bank_name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-[13px] text-[#202020]">
                    {a.account_holder_name || "—"}
                  </td>
                  <td className="px-4 py-2.5 text-[12px] text-[#475569] font-mono">
                    {a.currency && (
                      <span className="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded bg-[#eef2ff] text-[#4f46e5] font-bold mr-2 font-sans">
                        {a.currency}
                      </span>
                    )}
                    {a.account_number || "—"}
                  </td>
                  <td className="px-4 py-2.5">
                    {a.status === "approved" ? (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                        <CheckCircle2Icon className="size-3" />
                        ຢືນຢັນຂໍ້ມູນແລ້ວ
                      </span>
                    ) : a.status === "rejected" ? (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                        ຖືກປະຕິເສດ
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                        <ClockIcon className="size-3" />
                        ລໍຖ້າຢືນຢັນຂໍ້ມູນ
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onEdit(a)}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] text-[#4f46e5] text-[11px] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                      >
                        <PencilIcon className="size-3" />
                        ແກ້ໄຂ
                      </button>
                      <button
                        onClick={() => onDelete(a.id, a.bank_name)}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-red-200 text-red-600 text-[11px] hover:bg-red-50"
                      >
                        <Trash2Icon className="size-3" />
                        ລຶບ
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BranchModal({
  mode,
  initial,
  submitting,
  onCancel,
  onSubmit,
}: {
  mode: "create" | "edit";
  initial?: Branch;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (body: Partial<Branch>) => void;
}) {
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    address: initial?.address ?? "",
    phone: initial?.phone ?? "",
    email: initial?.email ?? "",
    latitude:
      initial?.latitude != null ? String(initial.latitude) : "",
    longitude:
      initial?.longitude != null ? String(initial.longitude) : "",
  });
  const set = (k: keyof typeof form, v: string) =>
    setForm((p) => ({ ...p, [k]: v }));

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-lg shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
          <h3 className="font-bold text-base text-[#0f172a] dark:text-white">
            {mode === "create" ? "ເພີ່ມຫ້ອງການທ້ອງຖິ່ນ" : "ແກ້ໄຂຫ້ອງການທ້ອງຖິ່ນ"}
          </h3>
          <button
            onClick={onCancel}
            disabled={submitting}
            className="p-1.5 rounded hover:bg-[#f1f5f9]"
          >
            <XIcon className="size-5 text-[#64748b]" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <Field
            label="ຊື່ຫ້ອງການສຳນັກງານທ້ອງຖິ່ນ *"
            value={form.name}
            onChange={(v) => set("name", v)}
          />
          <Field
            label="ທີ່ຢູ່ຫ້ອງການ"
            value={form.address}
            onChange={(v) => set("address", v)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="ເບີຕິດຕໍ່ / WhatsApp"
              value={form.phone}
              onChange={(v) => set("phone", v)}
            />
            <Field
              label="ອີເມວ"
              value={form.email}
              onChange={(v) => set("email", v)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="ລະຕິຈູດ"
              value={form.latitude}
              onChange={(v) => set("latitude", v)}
              placeholder="17.96"
            />
            <Field
              label="ລົງຈິຈູດ"
              value={form.longitude}
              onChange={(v) => set("longitude", v)}
              placeholder="102.61"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 p-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
          <Button
            variant="outline"
            onClick={onCancel}
            disabled={submitting}
            className="h-9 rounded-lg"
          >
            ຍົກເລີກ
          </Button>
          <Button
            onClick={() => onSubmit(form)}
            disabled={submitting || !form.name.trim()}
            className="h-9 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white"
          >
            {submitting
              ? "ກຳລັງບັນທຶກ..."
              : mode === "create"
                ? "ເພີ່ມ"
                : "ບັນທຶກ"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function BankAccountModal({
  mode,
  initial,
  forcedType,
  submitting,
  onCancel,
  onSubmit,
}: {
  mode: "create" | "edit";
  initial?: BankAccount;
  forcedType?: "transaction" | "guarantee";
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (body: Partial<BankAccount>) => void;
}) {
  const [form, setForm] = useState({
    accountType: initial?.account_type || forcedType || "transaction",
    bankName: initial?.bank_name ?? "",
    accountHolderName: initial?.account_holder_name ?? "",
    accountNumber: initial?.account_number ?? "",
    currency: initial?.currency ?? "LAK",
    status: initial?.status ?? "pending",
    note: initial?.note ?? "",
  });
  const set = (k: keyof typeof form, v: string) =>
    setForm((p) => ({ ...p, [k]: v }));

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-lg shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
          <h3 className="font-bold text-base text-[#0f172a] dark:text-white">
            {mode === "create" ? "ເພີ່ມບັນຊີທະນາຄານ" : "ແກ້ໄຂບັນຊີທະນາຄານ"}
          </h3>
          <button
            onClick={onCancel}
            disabled={submitting}
            className="p-1.5 rounded hover:bg-[#f1f5f9]"
          >
            <XIcon className="size-5 text-[#64748b]" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <div>
            <label className="text-xs font-medium text-[#475569] mb-1 block">
              ປະເພດບັນຊີ
            </label>
            <select
              value={form.accountType}
              onChange={(e) => set("accountType", e.target.value)}
              disabled={!!forcedType}
              className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:border-[#4f46e5] outline-none disabled:bg-[#f8fafc] dark:bg-[#0f111a]"
            >
              <option value="transaction">ການນຳເຂົ້າ ແລະ ສົ່ງອອກ</option>
              <option value="guarantee">ເງິນຄ້ຳປະກັນ</option>
            </select>
          </div>
          <Field
            label="ຊື່ທະນາຄານ *"
            value={form.bankName}
            onChange={(v) => set("bankName", v)}
            placeholder="ເຊັ່ນ: BCEL, Lao Development Bank"
          />
          <Field
            label="ຊື່ບັນຊີ"
            value={form.accountHolderName}
            onChange={(v) => set("accountHolderName", v)}
          />
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-1">
              <label className="text-xs font-medium text-[#475569] mb-1 block">
                ສະກຸນເງິນ
              </label>
              <select
                value={form.currency}
                onChange={(e) => set("currency", e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:border-[#4f46e5] outline-none"
              >
                <option value="LAK">LAK</option>
                <option value="USD">USD</option>
                <option value="THB">THB</option>
                <option value="CNY">CNY</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
            <div className="col-span-2">
              <Field
                label="ເລກບັນຊີ"
                value={form.accountNumber}
                onChange={(v) => set("accountNumber", v)}
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-[#475569] mb-1 block">
              ສະຖານະ
            </label>
            <select
              value={form.status}
              onChange={(e) => set("status", e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:border-[#4f46e5] outline-none"
            >
              <option value="pending">ລໍຖ້າຢືນຢັນຂໍ້ມູນ</option>
              <option value="approved">ຢືນຢັນຂໍ້ມູນແລ້ວ</option>
              <option value="rejected">ຖືກປະຕິເສດ</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 p-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
          <Button
            variant="outline"
            onClick={onCancel}
            disabled={submitting}
            className="h-9 rounded-lg"
          >
            ຍົກເລີກ
          </Button>
          <Button
            onClick={() => onSubmit(form)}
            disabled={submitting || !form.bankName.trim()}
            className="h-9 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white"
          >
            {submitting
              ? "ກຳລັງບັນທຶກ..."
              : mode === "create"
                ? "ເພີ່ມ"
                : "ບັນທຶກ"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-[#475569] mb-1 block">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:border-[#4f46e5] outline-none"
      />
    </div>
  );
}

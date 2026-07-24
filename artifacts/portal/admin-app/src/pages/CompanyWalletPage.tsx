// CompanyWalletPage — real company wallet backed by /api/wallet/* (NOT the
// localStorage walletStore the 360 tab still uses). All endpoints are scoped
// server-side by req.user.id (Tier-1 safe: a user can only ever see/move money
// in their own wallet), so no companyId is sent from the client.
//
//   GET  /api/wallet/balance        → { balance, currency, status }
//   GET  /api/wallet/transactions   → [{ kind, amount, balanceAfter, note, status, createdAt, counterpartyName }]
//   GET  /api/wallet/pending        → [{ id, title, titleEn, amount, currency, dueDate, status }]
//   POST /api/wallet/topup          → { amount }
//   POST /api/wallet/pending/:id/pay

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  WalletIcon,
  PlusIcon,
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ReceiptIcon,
  Loader2Icon,
  CheckCircle2Icon,
} from "lucide-react";
import { Card, CardContent } from "@admin/components/ui/card";
import { Button } from "@admin/components/ui/button";
import { Badge } from "@admin/components/ui/badge";
import { Input } from "@admin/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@admin/components/ui/dialog";
import { Skeleton } from "@admin/components/ui/skeleton";
import { useLanguage } from "@admin/lib/useLanguage";
import { useToast } from "@admin/hooks/use-toast";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";

interface WalletBalance {
  balance: number;
  currency: string;
  status?: string;
}
interface WalletTx {
  id: number;
  kind: string;
  amount: number;
  balanceAfter: number | null;
  counterpartyName: string | null;
  note: string | null;
  status: string;
  createdAt: string;
}
interface PendingBill {
  id: number;
  title: string;
  titleEn: string | null;
  amount: number;
  currency: string;
  dueDate: string | null;
  status: string;
}

const fmt = (n: number | string | null | undefined) => {
  const x = Number(String(n).replace(/,/g, ""));
  return Number.isFinite(x)
    ? x.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : "—";
};
const fmtDate = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB");
};

// Money in (credit) vs out (debit) by transaction kind.
const CREDIT_KINDS = new Set(["topup", "transfer_in", "credit", "refund"]);
function isCredit(kind: string) {
  return CREDIT_KINDS.has(kind) || kind.endsWith("_in");
}

export function CompanyWalletPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { toast } = useToast();
  const qc = useQueryClient();
  const { companyName } = useMyCompany();
  const [topupOpen, setTopupOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState("");

  const balanceQ = useQuery<WalletBalance>({
    queryKey: ["/api/wallet/balance"],
  });
  const txQ = useQuery<WalletTx[]>({
    queryKey: ["/api/wallet/transactions"],
  });
  const pendingQ = useQuery<PendingBill[]>({
    queryKey: ["/api/wallet/pending"],
  });

  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: ["/api/wallet/balance"] });
    qc.invalidateQueries({ queryKey: ["/api/wallet/transactions"] });
    qc.invalidateQueries({ queryKey: ["/api/wallet/pending"] });
  };

  const topup = useMutation({
    mutationFn: async (amount: number) => {
      const res = await fetch("/api/wallet/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount }),
      });
      if (!res.ok)
        throw new Error((await res.json())?.error || `HTTP ${res.status}`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: isLo ? "ເຕີມເງິນສຳເລັດ" : "Top-up successful" });
      setTopupOpen(false);
      setTopupAmount("");
      refreshAll();
    },
    onError: (e: Error) =>
      toast({
        title: isLo ? "ເຕີມເງິນບໍ່ສຳເລັດ" : "Top-up failed",
        description: e.message,
        variant: "destructive",
      }),
  });

  const pay = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/wallet/pending/${id}/pay`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok)
        throw new Error((await res.json())?.error || `HTTP ${res.status}`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: isLo ? "ຊຳລະສຳເລັດ" : "Paid successfully" });
      refreshAll();
    },
    onError: (e: Error) =>
      toast({
        title: isLo ? "ຊຳລະບໍ່ສຳເລັດ" : "Payment failed",
        description: e.message,
        variant: "destructive",
      }),
  });

  const currency = balanceQ.data?.currency || "LAK";
  const pending = pendingQ.data?.filter((b) => b.status === "pending") ?? [];
  const totalPending = pending.reduce((s, b) => s + b.amount, 0);

  return (
    <div className="flex-1 min-h-screen bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8faff]/90 dark:bg-[#0f111a]/90 px-4 sm:px-6 pt-[18px] pb-3 w-full">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
              <span>{isLo ? "ໜ້າຫຼັກ" : "Home"}</span>
              <span className="text-[#374151] dark:text-[#9ca3af] mx-1 select-none">
                &gt;
              </span>
              <span className="font-semibold text-[#1e293b] dark:text-white">
                {isLo ? "ກະເປົາເງິນ" : "Wallet"}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
              <WalletIcon className="size-5 text-[#4f46e5]" />
              {isLo ? "ກະເປົາເງິນບໍລິສັດ" : "Company Wallet"}
            </h1>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              {companyName ||
                (isLo
                  ? "ສະຖານະການເງິນ ແລະ ການເຄື່ອນໄຫວ"
                  : "Balance & transactions")}
            </p>
          </div>
          <Button onClick={() => setTopupOpen(true)} className="gap-1.5">
            <PlusIcon className="size-4" />
            {isLo ? "ເຕີມເງິນ" : "Top up"}
          </Button>
        </div>
      </div>

      <main className="px-4 sm:px-6 py-5 pb-10 space-y-5">
        {/* Balance hero + KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="md:col-span-1 border-0 bg-gradient-to-br from-[#312e81] via-[#4338ca] to-[#4f46e5] text-white shadow-lg">
            <CardContent className="p-5">
              <p className="text-[13px] text-white/70">
                {isLo ? "ຍອດເງິນຄົງເຫຼືອ" : "Available balance"}
              </p>
              {balanceQ.isLoading ? (
                <Skeleton className="h-9 w-40 mt-2 bg-white/20" />
              ) : (
                <p className="text-3xl font-bold mt-1 tabular-nums">
                  {fmt(balanceQ.data?.balance ?? 0)}
                  <span className="text-base font-medium text-white/70 ml-1.5">
                    {currency}
                  </span>
                </p>
              )}
              <div className="mt-4 inline-flex items-center gap-1.5 text-[12px] text-white/80 bg-white/10 rounded-full px-2.5 py-1">
                <CheckCircle2Icon className="size-3.5" />
                {balanceQ.data?.status || "active"}
              </div>
            </CardContent>
          </Card>

          <Card className="border border-[#e2e8f0] dark:border-[#2d3348]">
            <CardContent className="p-5">
              <p className="text-[13px] text-[#64748b]">
                {isLo ? "ພັນທະຄ້າງຊຳລະ" : "Pending obligations"}
              </p>
              <p className="text-2xl font-bold mt-1 text-[#dc2626] tabular-nums">
                {fmt(totalPending)}
              </p>
              <p className="text-[12px] text-[#94a3b8] mt-1">
                {pending.length} {isLo ? "ລາຍການ" : "items"}
              </p>
            </CardContent>
          </Card>

          <Card className="border border-[#e2e8f0] dark:border-[#2d3348]">
            <CardContent className="p-5">
              <p className="text-[13px] text-[#64748b]">
                {isLo ? "ທຸລະກຳທັງໝົດ" : "Total transactions"}
              </p>
              <p className="text-2xl font-bold mt-1 text-[#1e293b] dark:text-white tabular-nums">
                {txQ.data?.length ?? 0}
              </p>
              <p className="text-[12px] text-[#94a3b8] mt-1">
                {isLo ? "ລ່າສຸດ 50 ລາຍການ" : "latest 50"}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Pending obligations */}
        {pending.length > 0 && (
          <Card className="border border-[#e2e8f0] dark:border-[#2d3348]">
            <CardContent className="p-4 sm:p-5">
              <h2 className="text-[15px] font-semibold text-[#1e293b] dark:text-white mb-3 flex items-center gap-2">
                <ReceiptIcon className="size-4 text-[#dc2626]" />
                {isLo ? "ພັນທະຄ້າງຊຳລະ" : "Pending obligations"}
              </h2>
              <div className="space-y-2">
                {pending.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#fee2e2] dark:border-[#3a2a2a] bg-[#fef2f2] dark:bg-[#1f1414] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1e293b] dark:text-white truncate">
                        {isLo ? b.title : b.titleEn || b.title}
                      </p>
                      <p className="text-[12px] text-[#94a3b8]">
                        {isLo ? "ກຳນົດ" : "Due"} {fmtDate(b.dueDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-bold text-[#dc2626] tabular-nums">
                        {fmt(b.amount)} {b.currency}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pay.isPending}
                        onClick={() => pay.mutate(b.id)}
                      >
                        {pay.isPending ? (
                          <Loader2Icon className="size-3.5 animate-spin" />
                        ) : isLo ? (
                          "ຊຳລະ"
                        ) : (
                          "Pay"
                        )}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Transactions */}
        <Card className="border border-[#e2e8f0] dark:border-[#2d3348]">
          <CardContent className="p-4 sm:p-5">
            <h2 className="text-[15px] font-semibold text-[#1e293b] dark:text-white mb-3">
              {isLo ? "ປະຫວັດທຸລະກຳ" : "Transaction history"}
            </h2>
            {txQ.isLoading ? (
              <div className="space-y-2">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (txQ.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-[#94a3b8] text-center py-8">
                {isLo ? "ຍັງບໍ່ມີທຸລະກຳ" : "No transactions yet"}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[12px] text-[#94a3b8] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                      <th className="py-2 pr-3 font-medium">
                        {isLo ? "ປະເພດ" : "Type"}
                      </th>
                      <th className="py-2 px-3 font-medium">
                        {isLo ? "ລາຍລະອຽດ" : "Detail"}
                      </th>
                      <th className="py-2 px-3 font-medium text-right">
                        {isLo ? "ຈຳນວນ" : "Amount"}
                      </th>
                      <th className="py-2 px-3 font-medium text-right">
                        {isLo ? "ຄົງເຫຼືອ" : "Balance"}
                      </th>
                      <th className="py-2 pl-3 font-medium text-right">
                        {isLo ? "ວັນທີ" : "Date"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {txQ.data!.map((t) => {
                      const credit = isCredit(t.kind);
                      return (
                        <tr
                          key={t.id}
                          className="border-b border-[#f1f5f9] dark:border-[#23293a] last:border-0"
                        >
                          <td className="py-2.5 pr-3">
                            <span className="inline-flex items-center gap-1.5">
                              {credit ? (
                                <ArrowDownLeftIcon className="size-3.5 text-emerald-600" />
                              ) : (
                                <ArrowUpRightIcon className="size-3.5 text-rose-500" />
                              )}
                              <Badge
                                variant="outline"
                                className="text-[11px] font-normal"
                              >
                                {t.kind}
                              </Badge>
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[#475569] dark:text-[#cbd5e1] max-w-[260px] truncate">
                            {t.note || t.counterpartyName || "—"}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-semibold tabular-nums ${credit ? "text-emerald-600" : "text-rose-500"}`}
                          >
                            {credit ? "+" : "−"}
                            {fmt(Math.abs(t.amount))}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-[#64748b]">
                            {t.balanceAfter != null ? fmt(t.balanceAfter) : "—"}
                          </td>
                          <td className="py-2.5 pl-3 text-right text-[#94a3b8] text-[12px] whitespace-nowrap">
                            {fmtDate(t.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top-up dialog */}
        <Dialog open={topupOpen} onOpenChange={setTopupOpen}>
          <DialogContent className="sm:max-w-[400px]">
            <DialogHeader>
              <DialogTitle>
                {isLo ? "ເຕີມເງິນເຂົ້າກະເປົາ" : "Top up wallet"}
              </DialogTitle>
            </DialogHeader>
            <div className="py-2">
              <label className="text-[13px] text-[#64748b]">
                {isLo ? "ຈຳນວນເງິນ" : "Amount"} ({currency})
              </label>
              <Input
                type="number"
                inputMode="decimal"
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                placeholder="0"
                className="mt-1.5"
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setTopupOpen(false)}>
                {isLo ? "ຍົກເລີກ" : "Cancel"}
              </Button>
              <Button
                disabled={topup.isPending || !(Number(topupAmount) > 0)}
                onClick={() => topup.mutate(Number(topupAmount))}
              >
                {topup.isPending ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : isLo ? (
                  "ຢືນຢັນ"
                ) : (
                  "Confirm"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}

export default CompanyWalletPage;

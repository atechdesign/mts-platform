import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "./query-client";
import { useAuth } from "./auth-context";

export interface WalletAccount {
  id: number;
  userId: number;
  balance: number;
  currency: string;
  status: string;
}

export interface WalletTransaction {
  id: number;
  kind: "topup" | "transfer_in" | "transfer_out" | "payment" | "refund" | "fee" | string;
  amount: number;
  balanceAfter: number | null;
  counterpartyUserId: number | null;
  counterpartyName: string;
  ref: string;
  note: string;
  status: "success" | "pending" | "failed" | string;
  createdAt: string;
}

export interface WalletPendingBill {
  id: number;
  kind: string;
  refId: string;
  title: string;
  titleEn: string;
  amount: number;
  currency: string;
  dueDate: string | null;
  status: "pending" | "paid" | "overdue" | "cancelled" | string;
  createdAt: string;
}

export function useWalletBalance() {
  const { user } = useAuth();
  return useQuery<WalletAccount>({
    queryKey: ["/api/wallet/balance"],
    refetchInterval: 30_000,
    enabled: !!user,
  });
}

export function useWalletTransactions(limit: number = 50) {
  const { user } = useAuth();
  return useQuery<WalletTransaction[]>({
    queryKey: ["/api/wallet/transactions", `?limit=${limit}`],
    refetchInterval: 30_000,
    enabled: !!user,
  });
}

export function useWalletPendingBills() {
  const { user } = useAuth();
  return useQuery<WalletPendingBill[]>({
    queryKey: ["/api/wallet/pending"],
    refetchInterval: 30_000,
    enabled: !!user,
  });
}

function invalidateWalletQueries(qc: ReturnType<typeof useQueryClient>, includePending = false) {
  qc.invalidateQueries({ queryKey: ["/api/wallet/balance"] });
  qc.invalidateQueries({ queryKey: ["/api/wallet/transactions"] });
  if (includePending) qc.invalidateQueries({ queryKey: ["/api/wallet/pending"] });
}

export function useWalletTopupMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { amount: number; source?: string; note?: string }) => {
      const res = await apiRequest("POST", "/api/wallet/topup", input);
      return res.json() as Promise<{ success: boolean; balance: number; transaction: WalletTransaction }>;
    },
    onSuccess: () => invalidateWalletQueries(qc),
    onError: () => invalidateWalletQueries(qc),
  });
}

export function useWalletTransferMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { toUserId: number; amount: number; note?: string }) => {
      const res = await apiRequest("POST", "/api/wallet/transfer", input);
      return res.json() as Promise<{ success: boolean; balance: number; transaction: WalletTransaction }>;
    },
    onSuccess: () => invalidateWalletQueries(qc),
    onError: () => invalidateWalletQueries(qc),
  });
}

export function useWalletPayBillMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { billId: number }) => {
      const res = await apiRequest("POST", `/api/wallet/pending/${input.billId}/pay`, {});
      return res.json() as Promise<{ success: boolean; balance: number; transaction: WalletTransaction; bill: WalletPendingBill }>;
    },
    onSuccess: () => invalidateWalletQueries(qc, true),
    onError: () => invalidateWalletQueries(qc, true),
  });
}

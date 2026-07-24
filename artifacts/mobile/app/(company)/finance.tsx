import React, { useState, useMemo } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import Svg, { Rect, Line, Text as SvgText, G } from "react-native-svg";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { BcelRateWidget } from "@/components/BcelRateWidget";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useNotifications } from "@/lib/notification-context";
import { useAuth } from "@/lib/auth-context";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;
const H_PAD = 16;

// ─── Live wallet and revenue data ────────────────────────────────────────

interface MonthBucket { lo: string; en: string; income: number; expense: number; }

interface Liability {
  id: string;
  type: "royalty" | "transport_tax" | "service_fee" | "social_fund" | "permit" | "customs" | "fine" | "other";
  refLo: string;
  refEn: string;
  amount: number;
  dueIso: string;
  status: "pending" | "overdue";
  isReal?: boolean;
  currency?: "kip";
}

interface Txn {
  id: string;
  kind: "in" | "out";
  category: "topup" | "royalty" | "transport_tax" | "service_fee" | "sale" | "transfer";
  refLo: string;
  refEn: string;
  amount: number;
  date: string;
  status: "success" | "paid" | "pending" | "failed";
}

// RECENT transactions are sourced live from /api/wallet/transactions — see the
// useMemo in the screen body. The wallet-history screen maps the same shape.

// ─── Helpers ─────────────────────────────────────────────────────────────

const fmtKip = (n: number) =>
  `₭ ${Math.max(0, n).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
const fmtKipPositive = (n: number) => `+${fmtKip(n)}`;
const fmtKipNegative = (n: number) => `-${fmtKip(n)}`;

const TXN_ICON: Record<Txn["category"], { icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  topup:         { icon: "card",                color: "#10b981" },
  royalty:       { icon: "diamond",             color: "#f59e0b" },
  transport_tax: { icon: "car",                 color: "#0891b2" },
  service_fee:   { icon: "receipt",             color: "#0f766e" },
  sale:          { icon: "trending-up",         color: "#10b981" },
  transfer:      { icon: "swap-horizontal",     color: "#1a5ae8" },
};

const LIABILITY_LABELS: Record<Liability["type"], { lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  royalty:       { lo: "ຄ່າພາກຫຼວງ",      en: "Royalty",       icon: "diamond",       color: "#f59e0b" },
  transport_tax: { lo: "ພາສີຂົນສົ່ງ",     en: "Transport Tax", icon: "car",           color: "#0891b2" },
  service_fee:   { lo: "ຄ່າທຳນຽມ",        en: "Service Fee",   icon: "receipt",       color: "#0f766e" },
  social_fund:   { lo: "ກອງທຶນສັງຄົມ",   en: "Social Fund",   icon: "people",        color: "#10b981" },
  permit:        { lo: "ຄ່າໃບອະນຸຍາດ",    en: "Permit Fee",    icon: "document-text", color: "#3b82f6" },
  customs:       { lo: "ພາສີດ່ານ",        en: "Customs Duty",  icon: "boat",          color: "#2563eb" },
  fine:          { lo: "ຄ່າປັບໃໝ",        en: "Fine",          icon: "warning",       color: "#dc2626" },
  other:         { lo: "ອື່ນໆ",           en: "Other",         icon: "ellipsis-horizontal", color: "#64748b" },
};

const haptic = (style?: Haptics.ImpactFeedbackStyle) => {
  if (Platform.OS !== "web") Haptics.impactAsync(style || Haptics.ImpactFeedbackStyle.Light);
};

// ─── Screen ──────────────────────────────────────────────────────────────

export default function CompanyFinance() {
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { unreadCount } = useNotifications();
  const { user } = useAuth();
  const lo = language === "lo";
  const { width } = useWindowDimensions();
  const compactHeader = width < 560;

  // Live monthly trend — /api/financial-dashboard/monthly returns the full
  // 12-month system-wide fee breakdown. We last-6 it for the income chart;
  // expense remains a fraction of income until per-company endpoints ship.
  const { data: monthlyRows } = useQuery<{ month: string; monthNum: number; concession: number; central: number; count: number }[]>({
    queryKey: ["/api/financial-dashboard/monthly"],
  });
  const MONTHLY: MonthBucket[] = useMemo(() => {
    const rows = monthlyRows ?? [];
    if (rows.length === 0) return [];
    return rows.slice(-6).map((m) => ({
      lo: m.month,
      en: m.month,
      income: Math.round((m.concession + m.central) / 1e6),
      expense: Math.round(m.central / 1e6),
    }));
  }, [monthlyRows]);

  // Wallet balance — live from /api/wallet/balance (kip-denominated `balance`
  // field on the account). Income / tax derived from last month's live MONTHLY row.
  const { data: walletBalance } = useQuery<{ balance: number }>({
    queryKey: ["/api/wallet/balance"],
    enabled: !!user,
  });
  const balance = walletBalance?.balance ?? 0;
  const lastMonth = MONTHLY[MONTHLY.length - 1];
  const monthIncome = useMemo(() => (lastMonth ? lastMonth.income * 1000 : 0), [lastMonth]);
  const monthTaxPaid = useMemo(() => (lastMonth ? lastMonth.expense * 1000 : 0), [lastMonth]);

  // Real pending obligations from /api/wallet/pending — the same per-truck tax
  // notices / royalty / fee bills the dedicated Pending Bills screen pays via
  // POST /api/wallet/pending/:id/pay. We surface them here and deep-link to that
  // screen to pay (it owns the balance-check + atomic-debit + success flow).
  const { data: pendingRaw } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/wallet/pending"],
    enabled: !!user,
    refetchInterval: 30_000,
  });
  const realLiabilities: Liability[] = useMemo(() => {
    const rows = Array.isArray(pendingRaw) ? pendingRaw : ((pendingRaw as any)?.data ?? []);
    // Real DB `kind` enum (wallet_pending_bills.kind): royalty | permit |
    // customs | service_fee | fine | other. Aliases (tax/transport/fees/fines)
    // are tolerated for legacy/imported rows. Unknown → "other" (never mislabel
    // as social_fund).
    const KIND_TO_TYPE: Record<string, Liability["type"]> = {
      royalty: "royalty",
      permit: "permit",
      customs: "customs",
      service_fee: "service_fee",
      fine: "fine",
      other: "other",
      tax: "transport_tax",
      transport: "transport_tax",
      fees: "service_fee",
      fines: "fine",
      social_fund: "social_fund",
    };
    return rows
      .filter((b: any) => (b.status ?? "pending") !== "paid")
      .map((b: any): Liability => {
        const dueStr = b.dueDate || b.due_date || "";
        const due = dueStr ? new Date(dueStr) : null;
        const overdue = !!due && !Number.isNaN(due.getTime()) && due.getTime() < Date.now();
        const title = b.title || b.type || (lo ? "ໃບແຈ້ງຊຳລະ" : "Billing Notice");
        return {
          id: String(b.id),
          type: KIND_TO_TYPE[String(b.kind || b.type || "").toLowerCase()] || "other",
          refLo: title,
          refEn: b.titleEn || title,
          amount: Number(b.amount ?? b.amount_lak ?? 0),
          dueIso: dueStr ? String(dueStr).slice(0, 10) : "",
          status: overdue ? "overdue" : "pending",
          isReal: true,
          currency: "kip",
        };
      });
  }, [pendingRaw, lo]);
  // Real pending obligations only — empty list renders an explicit empty-state.
  const LIABS: Liability[] = realLiabilities;

  // Recent transactions — live from /api/wallet/transactions (publicTx shape:
  // kind, amount, ref, status, created_at; KIP-denominated). The dedicated
  // wallet-history screen maps the same shape; we mirror it here for the last
  // few rows. Empty list renders the explicit empty-state below.
  const { data: txRaw } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/wallet/transactions", "?limit=20"],
    enabled: !!user,
    refetchInterval: 30_000,
  });
  const RECENT: Txn[] = useMemo(() => {
    const rows = Array.isArray(txRaw) ? txRaw : ((txRaw as any)?.data ?? []);
    const KIND_TO_CAT: Record<string, Txn["category"]> = {
      topup: "topup",
      transfer_in: "transfer",
      transfer_out: "transfer",
      payment: "service_fee",
      refund: "topup",
    };
    return rows.slice(0, 6).map((r: any): Txn => {
      const kind = String(r.kind ?? r.type ?? "payment");
      const isIn = kind === "topup" || kind === "transfer_in" || kind === "refund";
      const d = new Date(r.createdAt ?? r.created_at ?? Date.now());
      const date = Number.isNaN(d.getTime())
        ? ""
        : `${String(d.getDate()).padStart(2, "0")} ${
            ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]
          }`;
      const label = r.counterpartyName || r.note || r.ref || "";
      // Real DB `status` enum (wallet_transactions.status): success | pending |
      // failed. A failed tx must NOT render green as success/paid.
      const rawStatus = String(r.status ?? "");
      const status: Txn["status"] =
        rawStatus === "failed" ? "failed" :
        rawStatus === "pending" ? "pending" :
        isIn ? "success" : "paid";
      return {
        id: String(r.id ?? r.ref ?? Math.random()),
        kind: isIn ? "in" : "out",
        category: KIND_TO_CAT[kind] ?? "service_fee",
        refLo: label || (lo ? "ທຸລະກຳ" : "Transaction"),
        refEn: label || "Transaction",
        amount: Number(r.amount ?? 0),
        date,
        status,
      };
    });
  }, [txRaw, lo]);

  const openPay = (li: Liability) => {
    haptic();
    router.push("/wallet-pending");
  };

  const fmtLiability = (li: Liability) => fmtKip(li.amount);

  return (
    <GradientBackground>
      {/* Page header — title + BCEL pill + bell, matches the rest of the
          company tabs (Overview / Requests). */}
      <View style={[st.header, { paddingTop: insets.top + webTop + 16 }]}>
        <View style={st.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[st.headerTitle, { color: colors.text }]}>
              {lo ? "ການເງິນ" : "Finance"}
            </Text>
          </View>

          <View style={st.headerActions}>
            {!compactHeader && <BcelRateWidget compact accentColor={PRIMARY} />}
            <Pressable
              onPress={() => { haptic(); router.push("/notifications"); }}
              hitSlop={6}
              style={({ pressed }) => [
                st.notifBtn,
                {
                  backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)",
                  borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.12)",
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Ionicons name="notifications-outline" size={22} color={colors.text} />
              {unreadCount > 0 && (
                <View style={[st.notifBadge, { borderColor: isDark ? "#0b0e1a" : "#ffffff" }]}>
                  <Text style={st.notifBadgeText}>{unreadCount > 99 ? "99+" : unreadCount}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>
        {compactHeader && (
          <View style={st.mobileRateRow}>
            <BcelRateWidget compact accentColor={PRIMARY} />
          </View>
        )}
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: 120, paddingTop: 12 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Section 1: Wallet hero card ─────────────────────────────── */}
        <LinearGradient
          colors={["#0035BD", "#1a5ae8", "#0f766e"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={st.walletCard}
        >
          <View style={st.walletTopRow}>
            <View style={st.walletBadge}>
              <Ionicons name="wallet" size={14} color="#ffffff" />
              <Text style={st.walletBadgeText}>
                {lo ? "ກະເປົ໋າເງິນບໍລິສັດ" : "Company Wallet"}
              </Text>
            </View>
            <View style={st.walletStatusPill}>
              <View style={st.walletStatusDot} />
              <Text style={st.walletStatusText}>{lo ? "ເປີດໃຊ້ງານ" : "Active"}</Text>
            </View>
          </View>

          <Text style={st.walletLabel}>
            {lo ? "ຍອດເງິນຄົງເຫຼືອ" : "Available Balance"}
          </Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={st.walletAmount}>
            {fmtKip(balance)}
          </Text>
          <Text style={st.walletAmountSub}>LAK · {lo ? "ສຳຮອງສຳລັບຈ່າຍພາສີ" : "Reserved for tax obligations"}</Text>

          <View style={st.walletActionRow}>
            {([
              { icon: "add-circle" as const, lo: "ເຕີມເງິນ",  en: "Top Up",     onPress: () => router.push("/wallet-topup") },
              { icon: "arrow-up-circle" as const, lo: "ໂອນ",   en: "Transfer",  onPress: () => router.push("/wallet-transfer") },
              { icon: "document-text" as const,   lo: "ໃບລາຍການ", en: "Statement", onPress: () => router.push("/wallet-history") },
            ]).map((act, i) => (
              <Pressable
                key={i}
                onPress={() => { haptic(); act.onPress(); }}
                style={({ pressed }) => [st.walletActionBtn, pressed && { opacity: 0.7 }]}
              >
                <View style={st.walletActionIcon}>
                  <Ionicons name={act.icon} size={20} color="#ffffff" />
                </View>
                <Text style={st.walletActionLabel}>{lo ? act.lo : act.en}</Text>
              </Pressable>
            ))}
          </View>
        </LinearGradient>

        {/* ── Section 2: Quick stat cards ─────────────────────────────── */}
        <View style={st.statsRow}>
          <GlassCard style={st.statCard}>
            <View style={[st.statIconBox, { backgroundColor: "#10b98118" }]}>
              <Ionicons name="trending-up" size={18} color="#10b981" />
            </View>
            <Text style={[st.statLabel, { color: colors.textMuted }]}>
              {lo ? "ລາຍຮັບເດືອນນີ້" : "Income (Month)"}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={[st.statValue, { color: colors.text }]}>
              {fmtKipPositive(monthIncome)}
            </Text>
            <Text style={[st.statSub, { color: "#10b981" }]}>↑ +12.4%</Text>
          </GlassCard>

          <GlassCard style={st.statCard}>
            <View style={[st.statIconBox, { backgroundColor: "#f59e0b18" }]}>
              <Ionicons name="cash-outline" size={18} color="#f59e0b" />
            </View>
            <Text style={[st.statLabel, { color: colors.textMuted }]}>
              {lo ? "ພາສີຈ່າຍ" : "Tax Paid"}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={[st.statValue, { color: colors.text }]}>
              {fmtKipNegative(monthTaxPaid)}
            </Text>
            <Text style={[st.statSub, { color: "#f59e0b" }]}>↓ -3.1%</Text>
          </GlassCard>
        </View>

        {/* ── Section 3: Income vs Expense bar chart ──────────────────── */}
        <GlassCard style={{ marginTop: 12 }}>
          <View style={st.cardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[st.cardTitle, { color: colors.text }]}>
                {lo ? "ລາຍຮັບ ທຽບ ລາຍຈ່າຍ" : "Income vs Expense"}
              </Text>
              <Text style={[st.cardSub, { color: colors.textMuted }]}>
                {lo ? "6 ເດືອນຫຼ້າສຸດ (ພັນ LAK)" : "Last 6 months (k LAK)"}
              </Text>
            </View>
            <View style={st.legendRow}>
              <View style={st.legendItem}>
                <View style={[st.legendDot, { backgroundColor: "#10b981" }]} />
                <Text style={[st.legendText, { color: colors.textMuted }]}>
                  {lo ? "ລາຍຮັບ" : "Income"}
                </Text>
              </View>
              <View style={st.legendItem}>
                <View style={[st.legendDot, { backgroundColor: "#f59e0b" }]} />
                <Text style={[st.legendText, { color: colors.textMuted }]}>
                  {lo ? "ລາຍຈ່າຍ" : "Expense"}
                </Text>
              </View>
            </View>
          </View>

          <IncomeExpenseChart isDark={isDark} lo={lo} data={MONTHLY} />
        </GlassCard>

        {/* ── Section 4: Pending tax liabilities ─────────────────────── */}
        <View style={st.sectionHeader}>
          <Text style={[st.sectionTitle, { color: colors.text }]}>
            {lo ? "ພັນທະທີ່ຄ້າງຊຳລະ" : "Pending Obligations"}
          </Text>
          <View style={[st.countBadge, { backgroundColor: "#ef444418" }]}>
            <Text style={[st.countText, { color: "#ef4444" }]}>{LIABS.length}</Text>
          </View>
          <Pressable onPress={() => { haptic(); router.push("/wallet-pending"); }} hitSlop={6}>
            <Text style={[st.linkText, { color: PRIMARY }]}>
              {lo ? "ເບິ່ງທັງໝົດ" : "See all"}
            </Text>
          </Pressable>
        </View>

        <GlassCard style={{ padding: 0, overflow: "hidden" }}>
          {LIABS.length === 0 && (
            <View style={{ paddingVertical: 28, alignItems: "center", justifyContent: "center", gap: 6 }}>
              <Ionicons name="checkmark-circle-outline" size={28} color={colors.textMuted} />
              <Text style={[st.liabRef, { color: colors.textMuted }]}>
                {lo ? "ບໍ່ມີພັນທະທີ່ຄ້າງຊຳລະ" : "No pending obligations"}
              </Text>
            </View>
          )}
          {LIABS.map((li, i) => {
            const cfg = LIABILITY_LABELS[li.type] ?? LIABILITY_LABELS.other;
            const isOverdue = li.status === "overdue";
            return (
              <View
                key={li.id}
                style={[
                  st.liabRow,
                  i < LIABS.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: colors.divider,
                  },
                ]}
              >
                <View style={[st.liabIcon, { backgroundColor: cfg.color + "18" }]}>
                  <Ionicons name={cfg.icon} size={18} color={cfg.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[st.liabType, { color: colors.text }]} numberOfLines={1}>
                    {lo ? cfg.lo : cfg.en}
                  </Text>
                  <Text style={[st.liabRef, { color: colors.textMuted }]} numberOfLines={1}>
                    {lo ? li.refLo : li.refEn}
                  </Text>
                  <View style={st.liabMeta}>
                    <Text style={[st.liabAmount, { color: colors.text }]}>
                      {fmtLiability(li)}
                    </Text>
                    <View
                      style={[
                        st.liabStatusPill,
                        {
                          backgroundColor: isOverdue ? "#ef444418" : "#f59e0b18",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          st.liabStatusText,
                          { color: isOverdue ? "#ef4444" : "#f59e0b" },
                        ]}
                      >
                        {isOverdue
                          ? lo ? "ເກີນກຳນົດ" : "Overdue"
                          : lo ? `ຮອດ ${li.dueIso.slice(5)}` : `Due ${li.dueIso.slice(5)}`}
                      </Text>
                    </View>
                  </View>
                </View>
                <Pressable
                  onPress={() => openPay(li)}
                  style={({ pressed }) => [
                    st.payBtn,
                    {
                      backgroundColor: isOverdue ? "#ef4444" : PRIMARY,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Text style={st.payBtnText}>{lo ? "ຊຳລະ" : "Pay"}</Text>
                </Pressable>
              </View>
            );
          })}
        </GlassCard>

        {/* ── Section 5: Recent transactions ─────────────────────────── */}
        <View style={st.sectionHeader}>
          <Text style={[st.sectionTitle, { color: colors.text }]}>
            {lo ? "ລາຍການລ່າສຸດ" : "Recent Transactions"}
          </Text>
          <Pressable onPress={() => { haptic(); router.push("/wallet-history"); }}>
            <Text style={[st.linkText, { color: PRIMARY }]}>
              {lo ? "ເບິ່ງທັງໝົດ" : "See all"}
            </Text>
          </Pressable>
        </View>

        <GlassCard style={{ padding: 0, overflow: "hidden" }}>
          {RECENT.length === 0 && (
            <View style={{ paddingVertical: 28, alignItems: "center", justifyContent: "center", gap: 6 }}>
              <Ionicons name="receipt-outline" size={28} color={colors.textMuted} />
              <Text style={[st.txnDate, { color: colors.textMuted }]}>
                {lo ? "ບໍ່ມີລາຍການ" : "No transactions"}
              </Text>
            </View>
          )}
          {RECENT.map((tx, i) => {
            const cfg = TXN_ICON[tx.category] ?? TXN_ICON.service_fee;
            const isIn = tx.kind === "in";
            return (
              <View
                key={tx.id}
                style={[
                  st.txnRow,
                  i < RECENT.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: colors.divider,
                  },
                ]}
              >
                <View style={[st.txnIcon, { backgroundColor: cfg.color + "18" }]}>
                  <Ionicons name={cfg.icon} size={18} color={cfg.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[st.txnRef, { color: colors.text }]} numberOfLines={1}>
                    {lo ? tx.refLo : tx.refEn}
                  </Text>
                  <Text style={[st.txnDate, { color: colors.textMuted }]}>{tx.date}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text
                    style={[
                      st.txnAmount,
                      { color: isIn ? "#10b981" : colors.text },
                    ]}
                  >
                    {isIn ? "+" : "-"}₭ {tx.amount.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                  </Text>
                  <Text
                    style={[
                      st.txnStatus,
                      {
                        color:
                          tx.status === "failed"  ? "#ef4444" :
                          tx.status === "pending" ? "#f59e0b" :
                          tx.status === "paid"    ? "#10b981" :
                          tx.status === "success" ? "#10b981" :
                                                    colors.textMuted,
                      },
                    ]}
                  >
                    {tx.status === "success" ? (lo ? "ສຳເລັດ" : "Success") :
                     tx.status === "paid"    ? (lo ? "ຊຳລະແລ້ວ" : "Paid") :
                     tx.status === "failed"  ? (lo ? "ລົ້ມເຫຼວ" : "Failed") :
                                               (lo ? "ລໍຖ້າ" : "Pending")}
                  </Text>
                </View>
              </View>
            );
          })}
        </GlassCard>
      </ScrollView>

    </GradientBackground>
  );
}

// ─── Income vs Expense Chart (SVG) ───────────────────────────────────────

function IncomeExpenseChart({ isDark, lo, data }: { isDark: boolean; lo: boolean; data: MonthBucket[] }) {
  const W = 320;
  const H = 160;
  const pad = { top: 12, right: 8, bottom: 22, left: 28 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  if (data.length === 0) {
    const labelColor = isDark ? "#94a3b8" : "#64748b";
    return (
      <View style={{ height: H, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: labelColor, fontSize: 12 }}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
      </View>
    );
  }

  const max = Math.max(...data.map((m) => Math.max(m.income, m.expense))) || 1;
  const groupW = innerW / data.length;
  const barW = (groupW - 8) / 2;
  const tickColor = isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)";
  const labelColor = isDark ? "#94a3b8" : "#64748b";
  const ticks = [0, max * 0.5, max];

  return (
    <View style={{ alignItems: "center", marginTop: 8 }}>
      <Svg width={W} height={H}>
        {ticks.map((v, i) => {
          const y = pad.top + innerH - (v / max) * innerH;
          return (
            <G key={i}>
              <Line x1={pad.left} y1={y} x2={W - pad.right} y2={y} stroke={tickColor} strokeWidth={1} />
              <SvgText x={pad.left - 4} y={y + 3} textAnchor="end" fontSize={9} fill={labelColor}>
                {Math.round(v)}
              </SvgText>
            </G>
          );
        })}
        {data.map((m, i) => {
          const gx = pad.left + i * groupW + 4;
          const hi = (m.income / max) * innerH;
          const he = (m.expense / max) * innerH;
          return (
            <G key={i}>
              <Rect x={gx}            y={pad.top + innerH - hi} width={barW} height={hi} rx={3} fill="#10b981" />
              <Rect x={gx + barW + 4} y={pad.top + innerH - he} width={barW} height={he} rx={3} fill="#f59e0b" />
              <SvgText
                x={gx + barW + 2}
                y={H - 6}
                textAnchor="middle"
                fontSize={9}
                fill={labelColor}
              >
                {lo ? m.lo : m.en}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────

const st = StyleSheet.create({
  // Header
  header: { paddingHorizontal: H_PAD, paddingBottom: 8 },
  headerRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  headerTitle: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  headerSubtitle: { fontSize: 11, marginTop: 4, lineHeight: 14, maxWidth: "92%" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  mobileRateRow: { flexDirection: "row", marginTop: 8, alignSelf: "flex-start" },
  notifBtn: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  notifBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#ef4444",
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  notifBadgeText: { color: "#ffffff", fontSize: 10, fontWeight: "800" },

  // ── Wallet hero card ──
  walletCard: {
    borderRadius: 24,
    padding: 18,
    overflow: "hidden",
  },
  walletTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18 },
  walletBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  walletBadgeText: { color: "#ffffff", fontSize: 11, fontWeight: "700" },
  walletStatusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "rgba(16,185,129,0.25)",
  },
  walletStatusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#86efac" },
  walletStatusText: { color: "#86efac", fontSize: 10, fontWeight: "700" },

  walletLabel: { color: "rgba(255,255,255,0.75)", fontSize: 12, fontWeight: "500", marginBottom: 4 },
  walletAmount: { color: "#ffffff", fontSize: 36, fontWeight: "800", letterSpacing: -1 },
  walletAmountSub: { color: "rgba(255,255,255,0.7)", fontSize: 11, marginTop: 4 },

  walletActionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.18)",
  },
  walletActionBtn: { flex: 1, alignItems: "center", gap: 6 },
  walletActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  walletActionLabel: { color: "#ffffff", fontSize: 11, fontWeight: "700" },

  // ── Quick stat cards ──
  statsRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  statCard: { flex: 1, padding: 14, gap: 6 },
  statIconBox: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  statLabel: { fontSize: 11, fontWeight: "500", marginTop: 4 },
  statValue: { fontSize: 18, fontWeight: "800", letterSpacing: -0.4 },
  statSub: { fontSize: 10, fontWeight: "700" },

  // ── Card chrome ──
  cardHeader: { flexDirection: "row", alignItems: "flex-start", marginBottom: 6 },
  cardTitle: { fontSize: 14, fontWeight: "700" },
  cardSub: { fontSize: 11, marginTop: 2 },
  legendRow: { flexDirection: "row", gap: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 10, fontWeight: "600" },

  // ── Section header ──
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 18,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  sectionTitle: { fontSize: 14, fontWeight: "800", flex: 1 },
  countBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, minWidth: 22, alignItems: "center" },
  countText: { fontSize: 11, fontWeight: "800" },
  linkText: { fontSize: 12, fontWeight: "700" },

  // ── Liabilities ──
  liabRow: { flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  liabIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  liabType: { fontSize: 13, fontWeight: "700" },
  liabRef: { fontSize: 11, marginTop: 2 },
  liabMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  liabAmount: { fontSize: 13, fontWeight: "800" },
  liabStatusPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  liabStatusText: { fontSize: 10, fontWeight: "700" },
  payBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  payBtnText: { color: "#ffffff", fontSize: 12, fontWeight: "800" },

  // ── Transactions ──
  txnRow: { flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  txnIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  txnRef: { fontSize: 13, fontWeight: "600" },
  txnDate: { fontSize: 11, marginTop: 2 },
  txnAmount: { fontSize: 13, fontWeight: "800" },
  txnStatus: { fontSize: 10, fontWeight: "600", marginTop: 2 },

  // ── Pay modal ──
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.4)" },
  modalCenter: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 20,
    padding: 22,
    alignItems: "center",
  },
  modalIconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "rgba(0,53,189,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: "800", marginBottom: 6 },
  modalSub: { fontSize: 12, textAlign: "center", marginBottom: 14, lineHeight: 18 },
  modalRow: { flexDirection: "row", justifyContent: "space-between", width: "100%", paddingVertical: 8 },
  modalRowDivider: { borderTopWidth: 1, borderTopColor: "rgba(127,127,127,0.18)", marginTop: 4, paddingTop: 12 },
  modalRowLabel: { fontSize: 12, fontWeight: "500" },
  modalRowValue: { fontSize: 13, fontWeight: "700" },
  modalBtnRow: { flexDirection: "row", gap: 10, marginTop: 16, width: "100%" },
  modalBtnGhost: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBtnGhostText: { fontSize: 13, fontWeight: "700" },
  modalBtnPrimary: {
    flex: 1.4,
    height: 44,
    borderRadius: 12,
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBtnPrimaryText: { color: "#ffffff", fontSize: 13, fontWeight: "800" },
});

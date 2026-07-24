import React, { useState, useMemo } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Image,
  Dimensions,
  RefreshControl,
  Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import Svg, { Rect, Path, Line, Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { useNotifications } from "@/lib/notification-context";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { BcelRateWidget } from "@/components/BcelRateWidget";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;
const ACCENT = "#0f766e";
const SCREEN_WIDTH = Dimensions.get("window").width;
const H_PAD = 16;

const fmtNum = (n: number) => n.toLocaleString("en-US");
const haptic = (s?: Haptics.ImpactFeedbackStyle) => {
  if (Platform.OS !== "web") Haptics.impactAsync(s || Haptics.ImpactFeedbackStyle.Light);
};

interface VehicleRow {
  id: string;
  plate: string;
  checkpointLo: string;
  checkpointEn: string;
  status: "passed" | "approaching" | "delayed";
  time: string;
}

const VEHICLE_STATUS_CFG = {
  passed:      { lo: "ຜ່ານ",    en: "Passed",     color: "#059669", bg: "rgba(5,150,105,0.12)" },
  approaching: { lo: "ໃກ້",     en: "Near",       color: "#d97706", bg: "rgba(217,119,6,0.12)" },
  delayed:     { lo: "ຊ້າ",     en: "Delayed",    color: "#dc2626", bg: "rgba(220,38,38,0.12)" },
};

const fmtKip = (n: number) => `₭ ${Math.max(0, n).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

function firstText(...values: unknown[]) {
  for (const value of values) {
    const text = String(value ?? "").trim();
    if (text) return text;
  }
  return "";
}

function formatTime(value: unknown) {
  const d = new Date(String(value ?? ""));
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function mapManifestStatus(status: unknown, approvalStatus: unknown): VehicleRow["status"] {
  const s = String(status ?? "").toLowerCase();
  const approval = String(approvalStatus ?? "").toLowerCase();
  if (["closed", "completed", "delivered", "cleared", "arrived", "exported"].includes(s)) return "passed";
  if (["rejected", "cancelled", "held", "blocked", "flagged"].includes(s) || approval === "rejected") return "delayed";
  return "approaching";
}

// Operational alert row — the mapped shape rendered in the alerts list and
// opened in the detail bottom-sheet. Carries every meaningful field off the
// raw /api/alerts record so the sheet can render them.
interface AlertRow {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  title: string;
  severity: string;
  type: string;
  message: string;
  status: string;
  reference: string;
  timestamp: string;
}

// 6-month production/sales series derived from /api/financial-dashboard/monthly.
type MonthSeriesRow = { lo: string; en: string; production: number; sold: number };

interface QuotaTableRow {
  mineralId: string;
  mineralLo: string;
  mineralEn: string;
  totalQuota: number;
  declared: number;
  remaining: number;
  unit: "ກິໂລ" | "ໂຕນ";
  unitEn: "kg" | "tons";
  pct: number;
  color: string;
}

// ─── Screen ──────────────────────────────────────────────────────────────

export default function CompanyOverview() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { language } = useLanguage();
  const { colors, isDark } = useTheme();
  const { unreadCount } = useNotifications();
  const lo = language === "lo";
  const [refreshing, setRefreshing] = useState(false);
  // Operational-alert detail bottom-sheet — null = closed.
  const [detailItem, setDetailItem] = useState<AlertRow | null>(null);

  const companyName = `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || (lo ? "ບໍລິສັດຂອງທ່ານ" : "Your Company");
  const userAny = user as any;
  const companyNameEn =
    userAny?.companyNameEn ||
    userAny?.company_name_en ||
    userAny?.companyName ||
    userAny?.company_name ||
    companyName;

  // Live monthly series — /api/financial-dashboard/monthly returns 12-month
  // breakdown of concession + central fees with row counts. We use the last
  // 6 months for the 6-month chart, mapping concession amount → production
  // proxy and (concession + central) → sold proxy.
  const { data: monthlyRows } = useQuery<{ month: string; monthNum: number; concession: number; central: number; count: number }[]>({
    queryKey: ["/api/financial-dashboard/monthly"],
  });
  const MONTHLY_SERIES: MonthSeriesRow[] = useMemo(() => {
    const rows = monthlyRows ?? [];
    if (rows.length === 0) return [];
    const last6 = rows.slice(-6);
    return last6.map((m) => ({
      lo: m.month,
      en: m.month,
      production: Math.round(m.concession / 1e6),
      sold: Math.round((m.concession + m.central) / 1e6),
    }));
  }, [monthlyRows]);
  const ROYALTY_SERIES = useMemo(() => {
    const rows = monthlyRows ?? [];
    if (rows.length === 0) return [];
    return rows.slice(-6).map((m) => Math.max(0.1, m.concession / 1e9));
  }, [monthlyRows]);

  // Live quota-sales — /api/quota-sales returns { status, data, pagination }.
  // The endpoint auto-scopes to the caller's company for non-government roles,
  // so no companyId is needed on the client. Each row is a quota_sales record:
  // mineralType, qtyTotal (plan/allocation), qtyExport + qtyDomestic (declared),
  // unit. We map plan=qtyTotal, declared=export+domestic, remaining=plan-declared
  // and group by mineral for the KPI minibars + annual quota table.
  const { data: quotaSalesRaw } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/quota-sales", "?pageSize=100"],
  });
  const quotaRows: QuotaTableRow[] = useMemo(() => {
    const raw: any = quotaSalesRaw;
    const rows: any[] = Array.isArray(raw) ? raw : (raw?.data ?? []);
    const byMineral = new Map<string, { plan: number; declared: number; unit: string }>();
    for (const r of rows) {
      const mineral = String(r.mineralType ?? r.mineral_type ?? "").trim();
      if (!mineral) continue;
      const plan = Number(r.qtyTotal ?? r.qty_total ?? 0) || 0;
      const declared =
        (Number(r.qtyExport ?? r.qty_export ?? 0) || 0) +
        (Number(r.qtyDomestic ?? r.qty_domestic ?? 0) || 0);
      const unit = String(r.unit ?? "");
      const prev = byMineral.get(mineral) ?? { plan: 0, declared: 0, unit };
      byMineral.set(mineral, {
        plan: prev.plan + plan,
        declared: prev.declared + declared,
        unit: prev.unit || unit,
      });
    }
    const palette = ["#d97706", "#ea580c", "#475569", "#0891b2", "#0f766e", "#059669"];
    return Array.from(byMineral.entries()).map(([mineral, agg], i): QuotaTableRow => {
      const remaining = Math.max(0, agg.plan - agg.declared);
      const pct = agg.plan > 0 ? (agg.declared / agg.plan) * 100 : 0;
      return {
        mineralId: mineral,
        mineralLo: mineral,
        mineralEn: mineral,
        totalQuota: agg.plan,
        declared: agg.declared,
        remaining,
        unit: (agg.unit || "ໂຕນ") as QuotaTableRow["unit"],
        unitEn: (agg.unit || "tons") as QuotaTableRow["unitEn"],
        pct: Math.round(pct),
        color: palette[i % palette.length],
      };
    });
  }, [quotaSalesRaw]);

  // Live operational alerts — /api/alerts returns a raw array of alert rows
  // (type, severity, title, message, status). We render unresolved alerts here,
  // styled by severity. Empty list renders an explicit empty-state.
  const { data: alertsRaw } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/alerts", "?status=new"],
  });
  const ALERT_SEVERITY_CFG: Record<string, { icon: keyof typeof Ionicons.glyphMap; color: string }> = {
    critical: { icon: "alert-circle", color: "#dc2626" },
    warning: { icon: "warning", color: "#d97706" },
    info: { icon: "information-circle", color: "#0891b2" },
  };
  const alertRows: AlertRow[] = useMemo(() => {
    const raw: any = alertsRaw;
    const rows: any[] = Array.isArray(raw) ? raw : (raw?.data ?? []);
    return rows.slice(0, 6).map((a: any): AlertRow => {
      const sev = String(a.severity ?? "info").toLowerCase();
      const cfg = ALERT_SEVERITY_CFG[sev] ?? ALERT_SEVERITY_CFG.info;
      return {
        id: String(a.id ?? a.title ?? Math.random()),
        icon: cfg.icon,
        color: cfg.color,
        title: String(a.title ?? ""),
        severity: sev,
        type: firstText(a.type, a.alert_type, a.alertType),
        message: firstText(a.message, a.description, a.detail),
        status: firstText(a.status),
        reference: firstText(a.reference, a.ref, a.related_ref, a.relatedRef, a.entity_id, a.entityId),
        timestamp: firstText(a.created_at, a.createdAt, a.timestamp, a.updated_at, a.updatedAt),
      };
    });
  }, [alertsRaw]);

  // Live finance summary — wallet balance + unpaid bills from mts-api.
  const { data: walletRaw } = useQuery<any>({
    queryKey: ["/api/wallet/balance"],
    enabled: !!user,
  });
  const walletBalance = Number(walletRaw?.balance ?? walletRaw?.data?.balance ?? 0) || 0;

  const { data: pendingBillsRaw } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/wallet/pending"],
    enabled: !!user,
    refetchInterval: 30_000,
  });
  const pendingBills = useMemo(() => {
    const rows = Array.isArray(pendingBillsRaw) ? pendingBillsRaw : (pendingBillsRaw?.data ?? []);
    return rows.filter((b: any) => String(b.status ?? "pending").toLowerCase() !== "paid");
  }, [pendingBillsRaw]);
  const totalPendingLak = pendingBills.reduce(
    (sum: number, b: any) => sum + (Number(b.amount ?? b.amount_lak ?? 0) || 0),
    0,
  );
  const financeProgress = walletBalance + totalPendingLak > 0
    ? Math.min(100, (totalPendingLak / (walletBalance + totalPendingLak)) * 100)
    : 0;
  const nextDue = useMemo(() => {
    const dates = pendingBills
      .map((b: any) => new Date(String(b.dueDate ?? b.due_date ?? "")))
      .filter((d: Date) => !Number.isNaN(d.getTime()))
      .sort((a: Date, b: Date) => a.getTime() - b.getTime());
    return dates[0] ?? null;
  }, [pendingBills]);
  const nextDueLabel = nextDue
    ? `${String(nextDue.getDate()).padStart(2, "0")}/${String(nextDue.getMonth() + 1).padStart(2, "0")}/${nextDue.getFullYear()}`
    : (lo ? "ບໍ່ມີກຳນົດຊຳລະ" : "No due date");

  // Live transport list — company users are scoped server-side by
  // /api/transport-manifests.
  const { data: manifestsRaw } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/transport-manifests"],
    enabled: !!user,
    refetchInterval: 30_000,
  });
  const liveVehicles: VehicleRow[] = useMemo(() => {
    const rows = Array.isArray(manifestsRaw) ? manifestsRaw : (manifestsRaw?.data ?? []);
    return rows.slice(0, 5).map((m: any): VehicleRow => {
      const checkpoint = firstText(m.checkpoint_name, m.checkpointName, m.destination, m.origin, m.checkpoint_id);
      return {
        id: String(m.id ?? m.manifestId ?? Math.random()),
        plate: firstText(m.plate, m.vehicle_plate, m.vehiclePlate, m.truck_plate) || "—",
        checkpointLo: checkpoint || "—",
        checkpointEn: checkpoint || "—",
        status: mapManifestStatus(m.status, m.approval_status ?? m.approvalStatus),
        time: formatTime(m.updated_at ?? m.updatedAt ?? m.created_at ?? m.createdAt),
      };
    });
  }, [manifestsRaw]);

  // Aggregated quota — sum across all minerals (from live quota-sales rows).
  const quotaAgg = useMemo(() => {
    const totalQuota = quotaRows.reduce((s, q) => s + q.totalQuota, 0);
    const declared = quotaRows.reduce((s, q) => s + q.declared, 0);
    const pct = totalQuota > 0 ? (declared / totalQuota) * 100 : 0;
    return { totalQuota, declared, pct };
  }, [quotaRows]);

  const onRefresh = async () => {
    setRefreshing(true);
    haptic();
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["/api/financial-dashboard/monthly"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/quota-sales"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/alerts"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/wallet/balance"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/wallet/pending"] }),
      queryClient.invalidateQueries({ queryKey: ["/api/transport-manifests"] }),
    ]);
    setRefreshing(false);
  };

  const cardBg = isDark ? "rgba(255,255,255,0.05)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

  return (
    <GradientBackground>
      {/* ===== FIXED HERO PROFILE HEADER ===== */}
      {/* Mirrors the officer/(government) hero card so identity is read the
          same way across roles: avatar + entity name + role chip on the
          left, notification bell on the right. The role chip swaps from
          "department" (officer) to "ບໍລິສັດ" (company). */}
      <View style={[styles.fixedHeroHeader, { paddingTop: insets.top + webTopInset + 8 }]}>
        <GlassCard style={styles.heroCard}>
          <View style={styles.heroProfileRow}>
            <View style={styles.heroAvatarWrap}>
              {user?.profileImage ? (
                <Image
                  source={{ uri: user.profileImage }}
                  style={[styles.heroAvatar, { borderColor: PRIMARY + "80" }]}
                  resizeMode="cover"
                />
              ) : (
                <View style={[styles.heroAvatar, { backgroundColor: PRIMARY + "18", borderColor: PRIMARY + "50" }]}>
                  <Ionicons name="business" size={26} color={PRIMARY} />
                </View>
              )}
              <View style={[styles.heroOnlineDot, { borderColor: isDark ? colors.card : "#fff" }]} />
            </View>

            <View style={styles.heroInfo}>
              <Text style={[styles.heroName, { color: colors.text }]} numberOfLines={1}>
                {companyName}
              </Text>
              <View style={[styles.heroDeptBadge, { backgroundColor: PRIMARY + "12" }]}>
                <View style={[styles.heroDeptDot, { backgroundColor: PRIMARY }]} />
                <Text style={[styles.heroDeptBadgeText, { color: PRIMARY }]}>
                  {lo ? "ບໍລິສັດ" : "Company"}
                </Text>
              </View>
            </View>

            <Pressable
              style={[
                styles.heroNotifBtn,
                {
                  borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,53,189,0.12)",
                  backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)",
                },
              ]}
              onPress={() => { haptic(); router.push("/notifications"); }}
            >
              <Ionicons name="notifications-outline" size={22} color={colors.text} />
              {unreadCount > 0 && (
                <View style={[styles.heroNotifBadge, { borderColor: isDark ? colors.card : "#fff" }]}>
                  <Text style={styles.heroNotifBadgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </GlassCard>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
      >
        {/* BCEL exchange rate — live widget (self-fetches /api/exchange-rate/bcel) */}
        <BcelRateWidget marginBottom={12} />

        {/* ─── KPI: Quota Status ──────────────────────────────────────── */}
        <KpiCard
          colors={colors}
          isDark={isDark}
          icon="cube"
          iconBg="rgba(5,150,105,0.12)"
          iconColor="#059669"
          titleLo="ສະຖານະໂຄຕ້າ"
          titleEn="Quota Status"
          rightChip="2026"
        >
          <View style={styles.kpiHeadlineRow}>
            <Text style={[styles.kpiHeadline, { color: colors.text }]}>{quotaAgg.pct.toFixed(1)}%</Text>
          </View>
          <Text style={[styles.kpiSub, { color: colors.textMuted }]}>
            {lo ? "ໃຊ້ໄປ" : "Used"} {fmtNum(quotaAgg.declared)} / {fmtNum(quotaAgg.totalQuota)} {lo ? "ໂຕນ" : "tons"}
          </Text>
          <View style={{ marginTop: 10, gap: 8 }}>
            {quotaRows.length === 0 && (
              <Text style={[styles.kpiSub, { color: colors.textMuted }]}>
                {lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
              </Text>
            )}
            {quotaRows.map((q) => {
              const pct = q.totalQuota > 0 ? (q.declared / q.totalQuota) * 100 : 0;
              return (
                <View key={q.mineralId} style={{ gap: 4 }}>
                  <View style={styles.miniBarHeader}>
                    <Text style={[styles.miniBarLabel, { color: colors.text }]}>{lo ? q.mineralLo : q.mineralEn}</Text>
                    <Text style={[styles.miniBarRight, { color: colors.textMuted }]}>
                      {lo ? "ເຫຼືອ" : "Left"} {fmtNum(q.remaining)} {lo ? q.unit : q.unitEn}
                    </Text>
                  </View>
                  <View style={[styles.miniBarTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)" }]}>
                    <View style={[styles.miniBarFill, { width: `${Math.min(100, pct)}%`, backgroundColor: q.color }]} />
                  </View>
                </View>
              );
            })}
          </View>
        </KpiCard>

        {/* ─── KPI: Financial Summary ─────────────────────────────────── */}
        <KpiCard
          colors={colors}
          isDark={isDark}
          icon="wallet"
          iconBg="rgba(5,150,105,0.12)"
          iconColor="#059669"
          titleLo="ສະຫຼຸບການເງິນ"
          titleEn="Financial Summary"
          rightChip={pendingBills.length > 0 ? String(pendingBills.length) : undefined}
          rightChipColor="#059669"
        >
          <View style={styles.kpiHeadlineRow}>
            <Text style={[styles.kpiHeadline, { color: colors.text }]}>{fmtKip(walletBalance)}</Text>
          </View>
          <Text style={[styles.kpiSub, { color: colors.textMuted }]}>
            {lo ? "ຍອດເງິນໃນ Wallet" : "Wallet balance"}
          </Text>

          <View style={[styles.outstandingBox, { backgroundColor: isDark ? "rgba(220,38,38,0.06)" : "rgba(220,38,38,0.04)", borderColor: "rgba(220,38,38,0.2)" }]}>
            <View style={styles.outstandingRow}>
              <Text style={[styles.outstandingLabel, { color: colors.textMuted }]}>
                {lo ? "ຍອດຄ້າງຊຳລະ" : "Outstanding"}
              </Text>
              <Text style={[styles.outstandingAmount, { color: "#dc2626" }]}>{fmtKip(totalPendingLak)}</Text>
            </View>
            <View style={[styles.miniBarTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)", marginTop: 4 }]}>
              <View style={[styles.miniBarFill, { width: `${financeProgress}%`, backgroundColor: "#dc2626" }]} />
            </View>
            <View style={styles.outstandingMetaRow}>
              <Text style={[styles.outstandingMeta, { color: "#dc2626" }]}>
                {pendingBills.length > 0
                  ? (lo ? `ກຳນົດຊຳລະໃກ້ສຸດ ${nextDueLabel}` : `Next due ${nextDueLabel}`)
                  : (lo ? "ບໍ່ມີໃບແຈ້ງຊຳລະຄ້າງ" : "No unpaid bills")}
              </Text>
              <Text style={[styles.outstandingPct, { color: "#dc2626" }]}>{financeProgress.toFixed(0)}%</Text>
            </View>
          </View>

          <Pressable
            onPress={() => { haptic(); router.push("/(company)/finance"); }}
            style={({ pressed }) => [
              styles.payBtn,
              { backgroundColor: PRIMARY, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Ionicons name="card-outline" size={14} color="#ffffff" />
            <Text style={styles.payBtnText}>{lo ? "ຊຳລະພັນທະ" : "Pay Obligation"}</Text>
          </Pressable>
        </KpiCard>

        {/* ─── KPI: Operational Alerts ────────────────────────────────── */}
        <KpiCard
          colors={colors}
          isDark={isDark}
          icon="warning"
          iconBg="rgba(217,119,6,0.12)"
          iconColor="#d97706"
          titleLo="ການແຈ້ງເຕືອນ"
          titleEn="Operational Alerts"
          rightChip={alertRows.length > 0 ? "!" : undefined}
          rightChipColor="#dc2626"
        >
          <View style={styles.kpiHeadlineRow}>
            <Text style={[styles.kpiHeadline, { color: colors.text }]}>{alertRows.length}</Text>
          </View>
          <Text style={[styles.kpiSub, { color: colors.textMuted }]}>
            {lo ? "ຄຳຮ້ອງທີ່ຕ້ອງໃສ່ໃຈ" : "Items needing attention"}
          </Text>
          <View style={{ marginTop: 10, gap: 6 }}>
            {alertRows.length === 0 && (
              <Text style={[styles.kpiSub, { color: colors.textMuted }]}>
                {lo ? "ບໍ່ມີການແຈ້ງເຕືອນ" : "No alerts"}
              </Text>
            )}
            {alertRows.map((a) => (
              <Pressable
                key={a.id}
                onPress={() => { haptic(); setDetailItem(a); }}
                style={({ pressed }) => [
                  styles.alertRow,
                  { backgroundColor: pressed ? (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)") : "transparent" },
                ]}
              >
                <View style={[styles.alertIcon, { backgroundColor: a.color + "15" }]}>
                  <Ionicons name={a.icon} size={12} color={a.color} />
                </View>
                <Text style={[styles.alertLabel, { color: colors.text }]} numberOfLines={1}>{a.title}</Text>
              </Pressable>
            ))}
          </View>
        </KpiCard>

        {/* ─── KPI: Live Transport ────────────────────────────────────── */}
        <KpiCard
          colors={colors}
          isDark={isDark}
          icon="navigate"
          iconBg="rgba(15,118,110,0.12)"
          iconColor={ACCENT}
          titleLo="ການຂົນສົ່ງສົດ"
          titleEn="Live Transport"
          rightChip={lo ? "● LIVE" : "● LIVE"}
          rightChipColor="#059669"
        >
          <View style={styles.kpiHeadlineRow}>
            <Text style={[styles.kpiHeadline, { color: colors.text }]}>{liveVehicles.length}</Text>
          </View>
          <Text style={[styles.kpiSub, { color: colors.textMuted }]}>
            {lo ? "ລົດກຳລັງເດີນທາງ" : "Vehicles in transit"}
          </Text>
          <View style={{ marginTop: 10, gap: 6 }}>
            {liveVehicles.length === 0 && (
              <Text style={[styles.kpiSub, { color: colors.textMuted }]}>
                {lo ? "ບໍ່ມີການຂົນສົ່ງທີ່ກຳລັງເຄື່ອນໄຫວ" : "No active transport"}
              </Text>
            )}
            {liveVehicles.map((v) => {
              const cfg = VEHICLE_STATUS_CFG[v.status] ?? VEHICLE_STATUS_CFG.approaching;
              return (
                <Pressable
                  key={v.id}
                  onPress={() => { haptic(); router.push("/gis-map"); }}
                  style={({ pressed }) => [
                    styles.vehicleRow,
                    { backgroundColor: pressed ? (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)") : "transparent" },
                  ]}
                >
                  <View style={[styles.vehiclePlate, { backgroundColor: ACCENT + "12" }]}>
                    <Ionicons name="car-sport" size={11} color={ACCENT} />
                    <Text style={[styles.vehiclePlateText, { color: ACCENT }]}>{v.plate}</Text>
                  </View>
                  <Text style={[styles.vehicleCp, { color: colors.text }]} numberOfLines={1}>
                    {lo ? v.checkpointLo : v.checkpointEn}
                  </Text>
                  <View style={[styles.vehicleStatus, { backgroundColor: cfg.bg }]}>
                    <Text style={[styles.vehicleStatusText, { color: cfg.color }]}>{lo ? cfg.lo : cfg.en}</Text>
                  </View>
                  <Text style={[styles.vehicleTime, { color: colors.textMuted }]}>{v.time}</Text>
                </Pressable>
              );
            })}
          </View>
        </KpiCard>

        {/* ─── Production vs Sales Bar Chart ──────────────────────────── */}
        <ChartCard
          colors={colors}
          isDark={isDark}
          icon="bar-chart"
          iconColor={PRIMARY}
          iconBg="rgba(0,53,189,0.12)"
          titleLo="ຍອດຜະລິດ vs ຍອດແຈ້ງຈຳໜ່າຍ"
          titleEn="Production vs Declared Sales"
          rightChip="6 ເດືອນ"
          rightChipColor={colors.textMuted as string}
        >
          <Text style={[styles.chartLegendNote, { color: colors.textMuted }]}>
            {lo ? "ປຽບທຽບລາຍເດືອນ — ສ່ວນຕ່າງ = ຍອດຄົງເຫຼືອ (Carryover)" : "Monthly comparison — gap = carryover"}
          </Text>
          <ProductionSalesChart series={MONTHLY_SERIES} lo={lo} colors={colors} isDark={isDark} />
          <View style={styles.chartLegendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: PRIMARY }]} />
              <Text style={[styles.legendText, { color: colors.text }]}>
                {lo ? "ຍອດຜະລິດ" : "Production"}
              </Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: "#10b981" }]} />
              <Text style={[styles.legendText, { color: colors.text }]}>
                {lo ? "ຍອດແຈ້ງຈຳໜ່າຍ" : "Declared"}
              </Text>
            </View>
          </View>
        </ChartCard>

        {/* ─── Royalty Payment Trend (Line Chart) ─────────────────────── */}
        <ChartCard
          colors={colors}
          isDark={isDark}
          icon="cash"
          iconColor="#059669"
          iconBg="rgba(5,150,105,0.12)"
          titleLo="ສະຖິຕິການຈ່າຍຄ່າພາກຫຼວງ"
          titleEn="Royalty Payment Trend"
          rightChip="↗ +18.5%"
          rightChipColor="#059669"
        >
          <Text style={[styles.chartLegendNote, { color: colors.textMuted }]}>
            {lo ? "ລວມ 14.70M USD — ອັດຕາແລກປ່ຽນ BCEL" : "Total 14.70M USD — BCEL rate"}
          </Text>
          <RoyaltyLineChart series={ROYALTY_SERIES} months={MONTHLY_SERIES} lo={lo} colors={colors} isDark={isDark} />
        </ChartCard>

        {/* ─── Annual Quota Table ─────────────────────────────────────── */}
        <View style={[styles.tableCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={styles.tableHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.tableTitle, { color: colors.text }]}>
                {lo ? "ການບໍລິຫານໂຄຕ້າປະຈຳປີ" : "Annual Quota Management"}
              </Text>
              <View style={[styles.yearChip, { backgroundColor: PRIMARY + "12", marginTop: 4 }]}>
                <Text style={[styles.yearChipText, { color: PRIMARY }]}>2026</Text>
              </View>
            </View>
            <Pressable
              onPress={() => { haptic(); router.push("/quota-sales"); }}
              style={({ pressed }) => [
                styles.tableViewAllBtn,
                { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)", opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="open-outline" size={12} color={PRIMARY} />
              <Text style={[styles.tableViewAllText, { color: PRIMARY }]}>
                {lo ? "ເບິ່ງລາຍລະອຽດ" : "View all"}
              </Text>
            </Pressable>
          </View>

          <View style={[styles.companyRow, { borderColor: cardBorder, backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)" }]}>
            <Ionicons name="business" size={14} color={PRIMARY} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.companyRowName, { color: colors.text }]} numberOfLines={1}>
                {companyNameEn}
              </Text>
              <Text style={[styles.companyRowSub, { color: colors.textMuted }]}>
                {lo ? "ປີໂຄຕ້າ 2026" : "Quota Year 2026"}
              </Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[styles.companyRowPct, { color: PRIMARY }]}>{quotaAgg.pct.toFixed(1)}%</Text>
              <Text style={[styles.companyRowMeta, { color: colors.textMuted }]}>
                {fmtNum(quotaAgg.declared)} / {fmtNum(quotaAgg.totalQuota)}
              </Text>
            </View>
          </View>

          {quotaRows.length === 0 && (
            <View style={{ paddingVertical: 20, alignItems: "center" }}>
              <Text style={[styles.companyRowSub, { color: colors.textMuted }]}>
                {lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
              </Text>
            </View>
          )}
          {quotaRows.map((row, idx) => {
            const pct = row.totalQuota > 0 ? (row.declared / row.totalQuota) * 100 : 0;
            return (
              <Pressable
                key={row.mineralId}
                onPress={() => { haptic(); router.push("/quota-sales"); }}
                style={({ pressed }) => [
                  styles.tableRow,
                  {
                    borderTopWidth: idx === 0 ? 0 : StyleSheet.hairlineWidth,
                    borderTopColor: cardBorder,
                    backgroundColor: pressed ? (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)") : "transparent",
                  },
                ]}
              >
                <View style={[styles.tableMineralIcon, { backgroundColor: row.color + "15" }]}>
                  <Ionicons name="diamond" size={11} color={row.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.tableMineralName, { color: colors.text }]}>
                    {lo ? row.mineralLo : row.mineralEn}
                  </Text>
                  <Text style={[styles.tableMineralUnit, { color: colors.textMuted }]}>
                    {lo ? row.unit : row.unitEn}
                  </Text>
                </View>
                <View style={styles.tableMetricCol}>
                  <Text style={[styles.tableMetricLabel, { color: colors.textMuted }]}>
                    {lo ? "ໂຄຕ້າທັງໝົດ" : "Quota"}
                  </Text>
                  <Text style={[styles.tableMetricValue, { color: colors.text }]}>{fmtNum(row.totalQuota)}</Text>
                </View>
                <View style={styles.tableMetricCol}>
                  <Text style={[styles.tableMetricLabel, { color: colors.textMuted }]}>
                    {lo ? "ຄົງເຫຼືອ" : "Left"}
                  </Text>
                  <Text style={[styles.tableMetricValue, { color: row.color }]}>{fmtNum(row.remaining)}</Text>
                </View>
                <View style={styles.tableProgressCol}>
                  <Text style={[styles.tablePctText, { color: row.color }]}>{pct.toFixed(0)}%</Text>
                  <View style={[styles.tableProgressTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)" }]}>
                    <View style={[styles.tableProgressFill, { width: `${Math.min(100, pct)}%`, backgroundColor: row.color }]} />
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* ===== OPERATIONAL ALERT DETAIL BOTTOM-SHEET ===== */}
      <Modal
        transparent
        animationType="slide"
        visible={!!detailItem}
        onRequestClose={() => setDetailItem(null)}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setDetailItem(null)}>
          <View style={styles.sheetScrim} />
        </Pressable>
        <View
          style={[
            styles.sheetCard,
            {
              backgroundColor: isDark ? "#1a1b2e" : "#ffffff",
              paddingBottom: insets.bottom + 20,
            },
          ]}
        >
          <View style={[styles.sheetGrabber, { backgroundColor: isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.14)" }]} />

          {detailItem && (
            <>
              <View style={styles.sheetTitleRow}>
                <View style={[styles.alertIcon, { backgroundColor: detailItem.color + "15", width: 30, height: 30, borderRadius: 8 }]}>
                  <Ionicons name={detailItem.icon} size={16} color={detailItem.color} />
                </View>
                <Text style={[styles.sheetTitle, { color: colors.text, flex: 1 }]} numberOfLines={2}>
                  {detailItem.title || (lo ? "ການແຈ້ງເຕືອນ" : "Alert")}
                </Text>
                <View style={[styles.sheetSeverityPill, { backgroundColor: detailItem.color + "15" }]}>
                  <Text style={[styles.sheetSeverityText, { color: detailItem.color }]}>
                    {detailItem.severity
                      ? detailItem.severity.charAt(0).toUpperCase() + detailItem.severity.slice(1)
                      : "-"}
                  </Text>
                </View>
              </View>

              <ScrollView
                style={{ maxHeight: 360 }}
                contentContainerStyle={{ paddingTop: 6 }}
                showsVerticalScrollIndicator={false}
              >
                <InfoRow
                  label={lo ? "ຄວາມຮ້າຍແຮງ" : "Severity"}
                  value={detailItem.severity
                    ? detailItem.severity.charAt(0).toUpperCase() + detailItem.severity.slice(1)
                    : "—"}
                  colors={colors}
                />
                <InfoRow
                  label={lo ? "ປະເພດ" : "Type"}
                  value={detailItem.type || "—"}
                  colors={colors}
                />
                <InfoRow
                  label={lo ? "ສະຖານະ" : "Status"}
                  value={detailItem.status || "—"}
                  colors={colors}
                />
                <InfoRow
                  label={lo ? "ເລກອ້າງອີງ" : "Reference"}
                  value={detailItem.reference || "—"}
                  colors={colors}
                />
                <InfoRow
                  label={lo ? "ເວລາ" : "Timestamp"}
                  value={detailItem.timestamp || "—"}
                  colors={colors}
                />
                {!!detailItem.message && (
                  <View style={styles.sheetMessageBox}>
                    <Text style={[styles.sheetMessageLabel, { color: colors.textMuted }]}>
                      {lo ? "ລາຍລະອຽດ" : "Description"}
                    </Text>
                    <Text style={[styles.sheetMessageText, { color: colors.text }]}>
                      {detailItem.message}
                    </Text>
                  </View>
                )}
              </ScrollView>

              <Pressable
                onPress={() => { haptic(); setDetailItem(null); }}
                style={({ pressed }) => [
                  styles.sheetCloseBtn,
                  { backgroundColor: PRIMARY, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Text style={styles.sheetCloseBtnText}>{lo ? "ປິດ" : "Close"}</Text>
              </Pressable>
            </>
          )}
        </View>
      </Modal>
    </GradientBackground>
  );
}

// Detail-sheet labeled row — muted label left, value right.
function InfoRow({ label, value, colors }: { label: string; value: string; colors: any }) {
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────

function KpiCard({
  colors, isDark, icon, iconBg, iconColor,
  titleLo, titleEn, rightChip, rightChipColor, children,
}: {
  colors: any; isDark: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string; iconColor: string;
  titleLo: string; titleEn: string;
  rightChip?: string; rightChipColor?: string;
  children: React.ReactNode;
}) {
  return (
    <View
      style={[
        styles.kpiCard,
        {
          backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff",
          borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
        },
      ]}
    >
      <View style={styles.kpiHeader}>
        <View style={[styles.kpiIcon, { backgroundColor: iconBg }]}>
          <Ionicons name={icon} size={14} color={iconColor} />
        </View>
        <Text style={[styles.kpiTitle, { color: colors.text, flex: 1 }]}>
          {/* Use whichever label fits; both languages handled by parent */}
          {titleLo === titleEn ? titleLo : titleLo}
        </Text>
        {rightChip && (
          <View
            style={[
              styles.kpiChip,
              { backgroundColor: (rightChipColor || "#64748b") + "15" },
            ]}
          >
            <Text style={[styles.kpiChipText, { color: rightChipColor || "#64748b" }]}>{rightChip}</Text>
          </View>
        )}
      </View>
      {children}
    </View>
  );
}

function ChartCard({
  colors, isDark, icon, iconColor, iconBg,
  titleLo, titleEn, rightChip, rightChipColor, children,
}: {
  colors: any; isDark: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string; iconBg: string;
  titleLo: string; titleEn: string;
  rightChip?: string; rightChipColor?: string;
  children: React.ReactNode;
}) {
  return (
    <View
      style={[
        styles.kpiCard,
        {
          backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff",
          borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
        },
      ]}
    >
      <View style={styles.kpiHeader}>
        <View style={[styles.kpiIcon, { backgroundColor: iconBg }]}>
          <Ionicons name={icon} size={14} color={iconColor} />
        </View>
        <Text style={[styles.kpiTitle, { color: colors.text, flex: 1 }]}>{titleLo}</Text>
        {rightChip && (
          <View style={[styles.kpiChip, { backgroundColor: (rightChipColor || "#64748b") + "15" }]}>
            <Text style={[styles.kpiChipText, { color: rightChipColor || "#64748b" }]}>{rightChip}</Text>
          </View>
        )}
      </View>
      {children}
    </View>
  );
}

// Bar chart — production vs declared sales, paired bars per month.
function ProductionSalesChart({
  series, lo, colors, isDark,
}: {
  series: MonthSeriesRow[];
  lo: boolean; colors: any; isDark: boolean;
}) {
  const chartW = SCREEN_WIDTH - H_PAD * 2 - 32; // card padding
  const chartH = 140;
  const padL = 22;
  const padR = 4;
  const padT = 8;
  const padB = 22;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  if (series.length === 0) {
    return (
      <View style={{ height: chartH, alignItems: "center", justifyContent: "center" }}>
        <Text style={[styles.xAxisLabel, { color: colors.textMuted }]}>
          {lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
        </Text>
      </View>
    );
  }

  const max = Math.max(...series.flatMap((s) => [s.production, s.sold]), 1);
  const groupW = innerW / series.length;
  const barW = (groupW - 6) / 2;

  return (
    <View style={{ marginTop: 8 }}>
      <Svg width={chartW} height={chartH}>
        {/* Y axis grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
          const y = padT + innerH * (1 - t);
          return (
            <React.Fragment key={i}>
              <Line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke={isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"} strokeWidth={1} />
            </React.Fragment>
          );
        })}
        {series.map((m, i) => {
          const groupX = padL + groupW * i + 3;
          const pH = (m.production / max) * innerH;
          const sH = (m.sold / max) * innerH;
          return (
            <React.Fragment key={i}>
              <Rect x={groupX} y={padT + innerH - pH} width={barW} height={pH} rx={3} fill={PRIMARY} />
              <Rect x={groupX + barW + 2} y={padT + innerH - sH} width={barW} height={sH} rx={3} fill="#10b981" />
            </React.Fragment>
          );
        })}
      </Svg>
      <View style={styles.xAxisRow}>
        {series.map((m, i) => (
          <Text key={i} style={[styles.xAxisLabel, { color: colors.textMuted }]}>{lo ? m.lo : m.en}</Text>
        ))}
      </View>
    </View>
  );
}

// Line chart — royalty payment trend.
function RoyaltyLineChart({
  series, months, lo, colors, isDark,
}: {
  series: number[];
  months: MonthSeriesRow[];
  lo: boolean; colors: any; isDark: boolean;
}) {
  const chartW = SCREEN_WIDTH - H_PAD * 2 - 32;
  const chartH = 140;
  const padL = 22;
  const padR = 4;
  const padT = 10;
  const padB = 22;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  if (series.length === 0) {
    return (
      <View style={{ height: chartH, alignItems: "center", justifyContent: "center" }}>
        <Text style={[styles.xAxisLabel, { color: colors.textMuted }]}>
          {lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
        </Text>
      </View>
    );
  }

  const max = (Math.max(...series) || 1) * 1.15;
  const min = 0;
  const stepX = series.length > 1 ? innerW / (series.length - 1) : innerW;

  const pts = series.map((v, i) => ({
    x: padL + i * stepX,
    y: padT + innerH * (1 - (v - min) / (max - min)),
  }));
  const linePath = pts.map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`)).join(" ");
  const areaPath = `${linePath} L${pts[pts.length - 1].x},${padT + innerH} L${pts[0].x},${padT + innerH} Z`;

  return (
    <View style={{ marginTop: 8 }}>
      <Svg width={chartW} height={chartH}>
        <Defs>
          <SvgLinearGradient id="royFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#10b981" stopOpacity="0.25" />
            <Stop offset="1" stopColor="#10b981" stopOpacity="0" />
          </SvgLinearGradient>
        </Defs>
        {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
          const y = padT + innerH * (1 - t);
          return (
            <Line key={i} x1={padL} y1={y} x2={chartW - padR} y2={y} stroke={isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"} strokeWidth={1} />
          );
        })}
        <Path d={areaPath} fill="url(#royFill)" />
        <Path d={linePath} stroke="#10b981" strokeWidth={2.5} fill="none" />
        {pts.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={3.5} fill="#10b981" />
        ))}
      </Svg>
      <View style={styles.xAxisRow}>
        {months.map((m, i) => (
          <Text key={i} style={[styles.xAxisLabel, { color: colors.textMuted }]}>{lo ? m.lo : m.en}</Text>
        ))}
      </View>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Hero profile header — same shape as officer/(government) overview so
  // identity reads consistently across roles. Sizing is identical; only
  // the role chip (department → "ບໍລິສັດ") differs.
  fixedHeroHeader: { paddingHorizontal: 16, paddingBottom: 8 },
  heroCard: { padding: 0 },
  heroProfileRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  heroAvatarWrap: { position: "relative" },
  heroAvatar: { width: 50, height: 50, borderRadius: 25, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  heroOnlineDot: { position: "absolute", bottom: 0, right: 0, width: 13, height: 13, borderRadius: 7, backgroundColor: "#10b981", borderWidth: 2 },
  heroInfo: { flex: 1, gap: 4 },
  heroName: { fontSize: 15, fontWeight: "700" as const },
  heroDeptBadge: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, gap: 5 },
  heroDeptDot: { width: 6, height: 6, borderRadius: 3 },
  heroDeptBadgeText: { fontSize: 10, fontWeight: "600" as const },
  heroNotifBtn: { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  heroNotifBadge: { position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: "#ef4444", borderWidth: 2, alignItems: "center", justifyContent: "center" },
  heroNotifBadgeText: { fontSize: 8, fontWeight: "700" as const, color: "#fff" },

  // BCEL widget
  bcelCard: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, marginBottom: 12 },
  bcelIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  bcelTitle: { fontSize: 12, fontWeight: "800" as const },
  bcelTime: { fontSize: 10, marginTop: 2 },
  bcelRates: { flexDirection: "row", alignItems: "center", gap: 8 },
  bcelRateCol: { gap: 2, alignItems: "flex-end" },
  bcelRateLabel: { fontSize: 9, fontWeight: "600" as const },
  bcelRateValue: { fontSize: 13, fontWeight: "800" as const },
  bcelDivider: { width: StyleSheet.hairlineWidth, height: 22 },

  // KPI card shell
  kpiCard: { padding: 14, borderRadius: 16, borderWidth: 1, marginBottom: 12 },
  kpiHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  kpiIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  kpiTitle: { fontSize: 13, fontWeight: "700" as const },
  kpiChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  kpiChipText: { fontSize: 10, fontWeight: "800" as const },

  kpiHeadlineRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  kpiHeadline: { fontSize: 32, fontWeight: "800" as const, letterSpacing: -0.6 },
  kpiSub: { fontSize: 11, marginTop: 2 },

  // Mini bars (quota mineral breakdown)
  miniBarHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  miniBarLabel: { fontSize: 11, fontWeight: "700" as const },
  miniBarRight: { fontSize: 10, fontWeight: "600" as const },
  miniBarTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  miniBarFill: { height: "100%", borderRadius: 3 },

  // Outstanding box
  outstandingBox: { padding: 10, borderRadius: 10, borderWidth: 1, marginTop: 10 },
  outstandingRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  outstandingLabel: { fontSize: 11, fontWeight: "600" as const },
  outstandingAmount: { fontSize: 14, fontWeight: "800" as const },
  outstandingMetaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 },
  outstandingMeta: { fontSize: 10, fontWeight: "700" as const },
  outstandingPct: { fontSize: 10, fontWeight: "800" as const },

  payBtn: { marginTop: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11, borderRadius: 10 },
  payBtnText: { color: "#ffffff", fontSize: 12, fontWeight: "800" as const },

  // Alert rows
  alertRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 8 },
  alertIcon: { width: 22, height: 22, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  alertLabel: { flex: 1, fontSize: 12, fontWeight: "600" as const },
  alertCount: { fontSize: 14, fontWeight: "800" as const },

  // Vehicle rows
  vehicleRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8 },
  vehiclePlate: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  vehiclePlateText: { fontSize: 10, fontWeight: "800" as const },
  vehicleCp: { flex: 1, fontSize: 11, fontWeight: "600" as const },
  vehicleStatus: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  vehicleStatusText: { fontSize: 9, fontWeight: "800" as const },
  vehicleTime: { fontSize: 10, fontWeight: "600" as const },

  // Charts
  chartLegendNote: { fontSize: 10, marginBottom: 4, fontWeight: "600" as const },
  chartLegendRow: { flexDirection: "row", justifyContent: "center", gap: 16, marginTop: 8 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 11, fontWeight: "600" as const },
  xAxisRow: { flexDirection: "row", justifyContent: "space-around", paddingHorizontal: 16, marginTop: -16 },
  xAxisLabel: { fontSize: 10, fontWeight: "600" as const },

  // Annual quota table
  tableCard: { padding: 14, borderRadius: 16, borderWidth: 1, marginBottom: 12 },
  tableHeader: { flexDirection: "row", alignItems: "flex-start", marginBottom: 12 },
  tableTitle: { fontSize: 13, fontWeight: "800" as const },
  yearChip: { alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  yearChipText: { fontSize: 10, fontWeight: "800" as const },
  tableViewAllBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  tableViewAllText: { fontSize: 11, fontWeight: "800" as const },

  companyRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
  companyRowName: { fontSize: 12, fontWeight: "800" as const },
  companyRowSub: { fontSize: 10, marginTop: 2 },
  companyRowPct: { fontSize: 14, fontWeight: "800" as const },
  companyRowMeta: { fontSize: 10, marginTop: 2 },

  tableRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 4 },
  tableMineralIcon: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  tableMineralName: { fontSize: 12, fontWeight: "700" as const },
  tableMineralUnit: { fontSize: 9, marginTop: 1, fontWeight: "500" as const },
  tableMetricCol: { alignItems: "center", minWidth: 56 },
  tableMetricLabel: { fontSize: 8, fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 0.3 },
  tableMetricValue: { fontSize: 11, fontWeight: "700" as const, marginTop: 2 },
  tableProgressCol: { width: 60, alignItems: "flex-end", gap: 3 },
  tablePctText: { fontSize: 11, fontWeight: "800" as const },
  tableProgressTrack: { height: 4, borderRadius: 2, overflow: "hidden", width: 50 },
  tableProgressFill: { height: "100%", borderRadius: 2 },

  // Alert detail bottom-sheet
  sheetScrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  sheetCard: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  sheetGrabber: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 14 },
  sheetTitleRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 },
  sheetTitle: { fontSize: 15, fontWeight: "800" as const },
  sheetSeverityPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  sheetSeverityText: { fontSize: 10, fontWeight: "800" as const },
  sheetMessageBox: { marginTop: 8, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(128,128,128,0.25)" },
  sheetMessageLabel: { fontSize: 11, fontWeight: "700" as const, marginBottom: 4 },
  sheetMessageText: { fontSize: 13, lineHeight: 19, fontWeight: "500" as const },
  sheetCloseBtn: { marginTop: 14, alignItems: "center", justifyContent: "center", paddingVertical: 13, borderRadius: 12 },
  sheetCloseBtnText: { color: "#ffffff", fontSize: 13, fontWeight: "800" as const },

  // InfoRow (detail sheet)
  infoRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(128,128,128,0.15)" },
  infoLabel: { fontSize: 12, fontWeight: "600" as const },
  infoValue: { flex: 1, textAlign: "right", fontSize: 13, fontWeight: "700" as const },
});

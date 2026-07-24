import React, { useMemo, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  TextInput,
  FlatList,
  Modal,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { apiRequest } from "@/lib/query-client";
import { useFeedback } from "@/lib/feedback-context";
import { shareCsv, CsvColumn } from "@/lib/exportCsv";
import AssignTaskModal from "@/components/AssignTaskModal";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const H_PAD = 16;

// ─── Types ─────────────────────────────────────────────────────────────────

type CalcStatus =
  | "pending_approval"   // ລໍຖ້າອະນຸມັດ
  | "letter_issued"      // ອອກໜັງສືຄິດໄລ່ແລ້ວ
  | "pending_payment"    // ລໍຖ້າຈ່າຍເງິນ
  | "cert_issued"        // ອອກໃບຢັ້ງຢືນແລ້ວ / ສຳເລັດ
  | "pending_letter"     // ລໍຖ້າອອກໃບມອບພັນທະ
  | "rejected";          // ປະຕິເສດ

interface CalcItem {
  id: string;
  index: number;
  ref: string;             // #MTS-XXXXX
  certCode: string;        // 00020/26-MTS-TAX/CAL
  companyLo: string;
  companyEn: string;
  ownerLo: string;
  ownerEn: string;
  mineralLo: string;
  mineralEn: string;
  volume: number;
  unit: "oz" | "ton";
  rate: number;            // percent
  fee: number;             // USD
  updatedAt: string;       // YYYY-MM-DD
  status: CalcStatus;
  step: number;            // workflow step
  totalSteps: number;
}

const STATUS_CFG: Record<CalcStatus, { lo: string; en: string; color: string; bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  pending_approval: { lo: "ລໍຖ້າອະນຸມັດ",         en: "Pending Approval",   color: "#d97706", bg: "rgba(217,119,6,0.12)",  icon: "time-outline" },
  letter_issued:    { lo: "ອອກໜັງສືຄິດໄລ່",       en: "Calc Letter Issued", color: "#0284c7", bg: "rgba(2,132,199,0.12)",  icon: "document-text-outline" },
  pending_payment:  { lo: "ລໍຖ້າຈ່າຍເງິນ",         en: "Pending Payment",    color: "#0f766e", bg: "rgba(15,118,110,0.12)", icon: "cash-outline" },
  cert_issued:      { lo: "ສຳເລັດ",                  en: "Completed",          color: "#059669", bg: "rgba(5,150,105,0.12)",  icon: "checkmark-circle" },
  pending_letter:   { lo: "ລໍຖ້າອອກໃບມອບພັນທະ",   en: "Pending Obligation", color: "#d97706", bg: "rgba(217,119,6,0.12)",  icon: "mail-outline" },
  rejected:         { lo: "ປະຕິເສດ",                  en: "Rejected",           color: "#dc2626", bg: "rgba(220,38,38,0.12)",  icon: "close-circle" },
};

// The calculations table stores raw DB statuses (draft, approved, cancelled,
// pending_permit, confirmed, …) that don't map 1:1 to the six UI buckets.
// Collapse them here so STATUS_CFG[status] is ALWAYS defined — otherwise an
// unknown status makes STATUS_CFG[status] undefined and the card crashes on
// `st.color`, which is exactly what threw the ErrorBoundary.
function normalizeCalcStatus(raw: unknown): CalcStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s === "letter_issued") return "letter_issued";
  if (s === "pending_payment") return "pending_payment";
  if (s === "pending_letter") return "pending_letter";
  if (s === "cert_issued") return "cert_issued";
  if (s.includes("reject") || s.includes("cancel")) return "rejected";
  if (s === "confirmed" || s === "completed" || s === "done" || s === "paid") return "cert_issued";
  if (s === "approved") return "letter_issued";
  if (s.includes("permit")) return "pending_letter";
  if (s.includes("pay")) return "pending_payment";
  if (s.includes("letter")) return "letter_issued";
  // draft | pending_approval | pending_review | submitted | unknown
  return "pending_approval";
}

// Quantities can arrive as formatted strings ("1,000 ton"); strip to a number.
const toNum = (v: unknown): number => {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const n = Number(String(v ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

// Mineral names arrive as raw DB free-text. Lao ຄຳ has two byte encodings
// (ຄຳ = U+0EB3 vs ຄໍາ = U+0ECD U+0EB2), so a strict === against a hardcoded
// literal matches almost nothing on real data. NFKC-normalize + lowercase so
// the mineral filter chip compares like-for-like.
const normMineral = (v: unknown): string =>
  String(v ?? "").normalize("NFKC").toLowerCase().trim();

// KPI cards — same six categories as the desktop summary row.
type KpiKey = "all" | CalcStatus;
const KPI: Array<{ id: KpiKey; lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string; bg: string }> = [
  { id: "all",              lo: "ການຄິດໄລ່ທັງໝົດ",      en: "Total",            icon: "albums-outline",       color: "#0035bd", bg: "rgba(0,53,189,0.10)" },
  { id: "pending_approval", lo: "ລໍຖ້າອະນຸມັດ",          en: "Pending Approval", icon: "time-outline",          color: "#d97706", bg: "rgba(217,119,6,0.12)" },
  { id: "letter_issued",    lo: "ອອກໜັງສືຄິດໄລ່",        en: "Letter Issued",    icon: "document-text-outline", color: "#0284c7", bg: "rgba(2,132,199,0.12)" },
  { id: "pending_payment",  lo: "ລໍຖ້າຈ່າຍເງິນ",          en: "Pending Payment",  icon: "cash-outline",          color: "#0f766e", bg: "rgba(15,118,110,0.12)" },
  { id: "cert_issued",      lo: "ອອກໃບຢັ້ງຢືນແລ້ວ",      en: "Cert Issued",      icon: "ribbon-outline",        color: "#059669", bg: "rgba(5,150,105,0.12)" },
  { id: "rejected",         lo: "ປະຕິເສດ",                en: "Rejected",         icon: "close-circle-outline",  color: "#dc2626", bg: "rgba(220,38,38,0.12)" },
];

// Date-range presets — no calendar library, just coarse buckets applied to the
// row's updatedAt field.
type DatePreset = "all" | "month" | "quarter" | "year" | "30d";
const DATE_PRESETS: Array<{ id: DatePreset; lo: string; en: string }> = [
  { id: "all",     lo: "ທັງໝົດ",         en: "All time" },
  { id: "30d",     lo: "30 ວັນຜ່ານມາ",   en: "Last 30 days" },
  { id: "month",   lo: "ເດືອນນີ້",        en: "This month" },
  { id: "quarter", lo: "ໄຕມາສນີ້",       en: "This quarter" },
  { id: "year",    lo: "ປີນີ້",           en: "This year" },
];

// Parse a date field safely: accepts ISO ("YYYY-MM-DD") or day-first
// ("DD/MM/YYYY"); returns null on null/empty/invalid so callers never crash.
function parseRowDate(v: unknown): Date | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  if (s.includes("/")) {
    const parts = s.split("/");
    if (parts.length !== 3) return null;
    const day = Number(parts[0]);
    const month = Number(parts[1]);
    const year = Number(parts[2]);
    if (!Number.isFinite(day) || !Number.isFinite(month) || !Number.isFinite(year)) return null;
    const d = new Date(year, month - 1, day);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

// True when `date` falls inside the given preset window (measured from now).
function matchDatePreset(date: Date | null, preset: DatePreset): boolean {
  if (preset === "all") return true;
  if (!date) return false;
  const now = new Date();
  if (preset === "30d") {
    const cutoff = new Date(now);
    cutoff.setDate(cutoff.getDate() - 30);
    return date >= cutoff;
  }
  if (preset === "month") {
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }
  if (preset === "quarter") {
    if (date.getFullYear() !== now.getFullYear()) return false;
    return Math.floor(date.getMonth() / 3) === Math.floor(now.getMonth() / 3);
  }
  if (preset === "year") {
    return date.getFullYear() === now.getFullYear();
  }
  return true;
}

const fmtUsd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtNum = (n: number) => n.toLocaleString("en-US");

const haptic = (s?: Haptics.ImpactFeedbackStyle) => {
  if (Platform.OS !== "web") Haptics.impactAsync(s || Haptics.ImpactFeedbackStyle.Light);
};

// CSV export columns for the calculation list — shared by the header
// download button (full filtered list) and the per-row kebab "Export".
const CALC_CSV_COLUMNS: CsvColumn<CalcItem>[] = [
  { label: "ID", value: (r) => r.id },
  { label: "Company", value: (r) => r.companyEn || r.companyLo },
  { label: "Mineral", value: (r) => r.mineralEn || r.mineralLo },
  { label: "Quantity", value: (r) => r.volume },
  { label: "TotalValue", value: (r) => r.fee },
  { label: "Status", value: (r) => r.status },
];

// ─── Screen ──────────────────────────────────────────────────────────────

export default function RoyaltyCalcScreen() {
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";

  const [activeKpi, setActiveKpi] = useState<KpiKey>("all");
  const [search, setSearch] = useState("");
  const [filterMineral, setFilterMineral] = useState<"all" | string>("all");
  const [filterDate, setFilterDate] = useState<DatePreset>("all");
  const [sortDir, setSortDir] = useState<"latest" | "oldest">("latest");
  const [actionsOpen, setActionsOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  // Which filter picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "mineral" | "date">(null);

  const qc = useQueryClient();

  // /api/calculations — generic CRUD. Real data only; empty DB → empty list.
  const { data: calcsRaw, refetch } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/calculations"],
  });
  const ITEMS: CalcItem[] = useMemo(() => {
    const rows = Array.isArray(calcsRaw) ? calcsRaw : (calcsRaw?.data ?? []);
    // /api/calculations (mapCalculationRow) returns camelCase fields:
    //   company, companyNameEn, companyTin, mineral, quantity,
    //   grandTotalNumeric, status, currentStepIndex, workflowSteps[],
    //   documentNumber, createdAt.
    return rows.map((r: any, i: number): CalcItem => {
      const idStr = String(r.id ?? `MTS-${i}`);
      const totalSteps = Array.isArray(r.workflowSteps) && r.workflowSteps.length > 0
        ? r.workflowSteps.length
        : 6;
      const step = Math.min(Number(r.currentStepIndex ?? 0) + 1, totalSteps);
      const firstItem = Array.isArray(r.items) && r.items.length > 0 ? r.items[0] : null;
      const rate = toNum(firstItem?.rate ?? firstItem?.royaltyRate ?? firstItem?.rate_percent ?? r.rate);
      return {
        id: idStr,
        index: i + 1,
        ref: idStr.startsWith("#") ? idStr : `#${idStr}`,
        certCode: r.documentNumber || r.certDocNumber || "—",
        companyLo: r.company ?? "",
        companyEn: r.companyNameEn || r.company || "",
        ownerLo: r.companyTin ? `TIN ${r.companyTin}` : "—",
        ownerEn: r.companyTin ? `TIN ${r.companyTin}` : "—",
        mineralLo: r.mineral ?? "",
        mineralEn: r.mineral ?? "",
        volume: toNum(r.quantity),
        unit: "ton",
        rate,
        fee: toNum(r.grandTotalNumeric ?? r.totalValue),
        updatedAt: typeof r.createdAt === "string" ? r.createdAt.slice(0, 10) : "",
        status: normalizeCalcStatus(r.status),
        step,
        totalSteps,
      };
    });
  }, [calcsRaw]);

  // KPI counts derived from the dataset so the cards stay consistent with the list.
  const counts = useMemo(() => {
    const base = { all: ITEMS.length } as Record<KpiKey, number>;
    (Object.keys(STATUS_CFG) as CalcStatus[]).forEach((k) => {
      base[k] = ITEMS.filter((x) => x.status === k).length;
    });
    return base;
  }, [ITEMS]);

  // Total revenue (sum of fees) — bonus headline metric.
  const totalRevenue = useMemo(() => ITEMS.reduce((s, x) => s + x.fee, 0), [ITEMS]);

  // Distinct minerals present in the data — feeds the mineral picker so the
  // options match what's actually on screen (deduped by NFKC-normalized key so
  // the two ຄຳ encodings collapse to one row). Sorted for stable display.
  const mineralOptions = useMemo(() => {
    const byKey = new Map<string, string>();
    ITEMS.forEach((x) => {
      const label = x.mineralLo.trim();
      if (!label) return;
      const key = normMineral(label);
      if (!byKey.has(key)) byKey.set(key, label);
    });
    return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b, "lo"));
  }, [ITEMS]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = ITEMS.filter((x) => {
      const matchSearch =
        !q ||
        x.companyLo.toLowerCase().includes(q) ||
        x.companyEn.toLowerCase().includes(q) ||
        x.ref.toLowerCase().includes(q) ||
        x.certCode.toLowerCase().includes(q);
      const matchKpi = activeKpi === "all" || x.status === activeKpi;
      const matchMineral =
        filterMineral === "all" ||
        normMineral(x.mineralLo) === normMineral(filterMineral);
      const matchDate = matchDatePreset(parseRowDate(x.updatedAt), filterDate);
      return matchSearch && matchKpi && matchMineral && matchDate;
    });
    // Sort by date; rows without a parseable date sink to the bottom.
    const dir = sortDir === "latest" ? -1 : 1;
    return list.slice().sort((a, b) => {
      const da = parseRowDate(a.updatedAt);
      const db = parseRowDate(b.updatedAt);
      const ta = da ? da.getTime() : (sortDir === "latest" ? -Infinity : Infinity);
      const tb = db ? db.getTime() : (sortDir === "latest" ? -Infinity : Infinity);
      if (ta === tb) return 0;
      return ta < tb ? -dir : dir;
    });
  }, [ITEMS, search, activeKpi, filterMineral, filterDate, sortDir]);

  // Export the currently-filtered rows to CSV via the native Share sheet.
  const handleExportAll = () => {
    haptic();
    void shareCsv(lo ? "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນ" : "Royalty Calculations", CALC_CSV_COLUMNS, filtered);
  };

  // Per-row kebab → action menu (View / Share / Export / Cancel).
  const openRowMenu = (item: CalcItem) => {
    haptic();
    Alert.alert(
      lo ? "ການກະທຳ" : "Actions",
      item.ref,
      [
        {
          text: lo ? "ເບິ່ງລາຍລະອຽດ" : "View",
          onPress: () => { haptic(); router.push(`/calc-detail?id=${item.id}` as any); },
        },
        {
          text: lo ? "ແບ່ງປັນ" : "Share",
          onPress: () => {
            haptic();
            void shareCsv(item.ref, CALC_CSV_COLUMNS, [item]);
          },
        },
        {
          text: lo ? "ສົ່ງອອກ CSV" : "Export",
          onPress: () => {
            haptic();
            void shareCsv(item.ref, CALC_CSV_COLUMNS, [item]);
          },
        },
        { text: lo ? "ຍົກເລີກ" : "Cancel", style: "cancel" },
      ],
      { cancelable: true },
    );
  };

  const renderItem = ({ item }: { item: CalcItem }) => {
    const st = STATUS_CFG[item.status] ?? STATUS_CFG.pending_approval;
    const stepPct = item.totalSteps > 0 ? (item.step / item.totalSteps) * 100 : 0;

    return (
      <Pressable
        onPress={() => { haptic(); router.push(`/calc-detail?id=${item.id}` as any); }}
        style={({ pressed }) => [
          styles.itemCard,
          {
            backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff",
            borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
            opacity: pressed ? 0.95 : 1,
          },
        ]}
      >
        {/* Header row — index, ref code, status pill */}
        <View style={styles.itemTopRow}>
          <View style={[styles.itemIndex, { backgroundColor: PRIMARY + "15" }]}>
            <Text style={[styles.itemIndexText, { color: PRIMARY }]}>{item.index}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.refRow}>
              <Text style={[styles.refText, { color: PRIMARY }]} numberOfLines={1}>{item.ref}</Text>
              {item.certCode !== "—" && (
                <View style={[styles.calBadge, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]}>
                  <Text style={[styles.calBadgeLabel, { color: PRIMARY }]}>CAL</Text>
                  <Text style={[styles.calBadgeText, { color: colors.textMuted }]} numberOfLines={1}>{item.certCode}</Text>
                </View>
              )}
            </View>
          </View>
          <Pressable hitSlop={8} onPress={() => openRowMenu(item)}>
            <Ionicons name="ellipsis-vertical" size={18} color={colors.textMuted} />
          </Pressable>
        </View>

        {/* Company + mineral chip */}
        <View style={styles.companyBlock}>
          <View style={[styles.companyIcon, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,53,189,0.06)" }]}>
            <Ionicons name="business-outline" size={14} color={PRIMARY} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.companyName, { color: colors.text }]} numberOfLines={1}>
              {lo ? item.companyLo : item.companyEn}
            </Text>
            <View style={styles.companyMetaRow}>
              <View style={[styles.mineralChip, { backgroundColor: PRIMARY + "10" }]}>
                <Ionicons name="diamond" size={9} color={PRIMARY} />
                <Text style={[styles.mineralChipText, { color: PRIMARY }]}>
                  {lo ? item.mineralLo : item.mineralEn}
                </Text>
              </View>
              <Text style={[styles.metaDot, { color: colors.textMuted }]}>·</Text>
              <Text style={[styles.metaText, { color: colors.textMuted }]} numberOfLines={1}>
                {lo ? item.ownerLo : item.ownerEn}
              </Text>
            </View>
          </View>
        </View>

        {/* Metrics — volume, rate, fee */}
        <View style={styles.metricsRow}>
          <View style={styles.metricCol}>
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
              {lo ? "ປະລິມານ" : "Volume"}
            </Text>
            <Text style={[styles.metricValue, { color: colors.text }]} numberOfLines={1}>
              {fmtNum(item.volume)} <Text style={[styles.metricUnitInline, { color: colors.textMuted }]}>{item.unit}</Text>
            </Text>
          </View>
          <View style={[styles.metricDivider, { backgroundColor: colors.divider }]} />
          <View style={styles.metricCol}>
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
              {lo ? "ອັດຕາ" : "Rate"}
            </Text>
            <View style={styles.rateChip}>
              <Text style={styles.rateChipText}>{item.rate}%</Text>
            </View>
          </View>
          <View style={[styles.metricDivider, { backgroundColor: colors.divider }]} />
          <View style={[styles.metricCol, { alignItems: "flex-end" }]}>
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
              {lo ? "ຄ່າທຳນຽມ" : "Royalty"}
            </Text>
            <Text style={[styles.metricValue, { color: "#059669", fontWeight: "800" }]} numberOfLines={1}>
              {fmtUsd(item.fee)}
            </Text>
          </View>
        </View>

        {/* Workflow progress — step n / total */}
        <View style={styles.progressBlock}>
          <View style={styles.progressLabelRow}>
            <Text style={[styles.progressLabel, { color: colors.textMuted }]}>
              {lo ? "ຂັ້ນຕອນ" : "Workflow"}
            </Text>
            <Text style={[styles.progressLabel, { color: st.color, fontWeight: "700" }]}>
              {item.step} / {item.totalSteps}
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)" }]}>
            <View style={[styles.progressFill, { width: `${stepPct}%`, backgroundColor: st.color }]} />
          </View>
        </View>

        {/* Footer — status pill, date, view button */}
        <View style={styles.itemFooter}>
          <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
            <Ionicons name={st.icon} size={12} color={st.color} />
            <Text style={[styles.statusPillText, { color: st.color }]}>
              {lo ? st.lo : st.en}
            </Text>
          </View>
          <View style={styles.footerRight}>
            <View style={styles.dateChip}>
              <Ionicons name="calendar-outline" size={11} color={colors.textMuted} />
              <Text style={[styles.dateChipText, { color: colors.textMuted }]}>{item.updatedAt}</Text>
            </View>
            <Pressable
              onPress={() => { haptic(); router.push(`/calc-detail?id=${item.id}` as any); }}
              style={({ pressed }) => [
                styles.viewBtn,
                {
                  backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)",
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
              hitSlop={4}
            >
              <Ionicons name="eye-outline" size={13} color={PRIMARY} />
              <Text style={[styles.viewBtnText, { color: PRIMARY }]}>
                {lo ? "ເບິ່ງ" : "View"}
              </Text>
            </Pressable>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <GradientBackground>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + webTop + 4 }]}>
        <Pressable
          onPress={() => { haptic(); router.back(); }}
          style={[styles.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)" }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {lo ? "ຄ່າຊັບພະຍາກອນ" : "Royalty Calculation"}
          </Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
            {lo ? "ການຄິດໄລ່ ແລະ ຕິດຕາມຄ່າຊັບພະຍາກອນແຮ່ທາດ" : "Mineral royalty calculation & tracking"}
          </Text>
        </View>
        <Pressable
          onPress={handleExportAll}
          style={[styles.iconBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)" }]}
          hitSlop={8}
        >
          <Ionicons name="download-outline" size={18} color={colors.text} />
        </Pressable>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(x) => x.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: 140 }}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListHeaderComponent={
          <View>
            {/* Headline revenue band */}
            <View style={[styles.heroCard, { backgroundColor: PRIMARY }]}>
              <View style={styles.heroLeft}>
                <Text style={styles.heroLabel}>
                  {lo ? "ຄ່າທຳນຽມລວມ (ຄາດຄະເນ)" : "Total Royalty (estimate)"}
                </Text>
                <Text style={styles.heroValue}>{fmtUsd(totalRevenue)}</Text>
                <Text style={styles.heroMeta}>
                  {lo
                    ? `${counts.cert_issued} ສຳເລັດ · ${counts.pending_approval + counts.pending_letter + counts.pending_payment} ກຳລັງດຳເນີນການ`
                    : `${counts.cert_issued} completed · ${counts.pending_approval + counts.pending_letter + counts.pending_payment} in progress`}
                </Text>
              </View>
              <View style={styles.heroIcon}>
                <Ionicons name="calculator" size={28} color="#ffffff" />
              </View>
            </View>

            {/* KPI grid — 3 columns × 2 rows, total 6 cards */}
            <View style={styles.kpiGrid}>
              {KPI.map((k) => {
                const active = k.id === activeKpi;
                const count = counts[k.id];
                return (
                  <Pressable
                    key={k.id}
                    onPress={() => { haptic(); setActiveKpi(k.id); }}
                    style={({ pressed }) => [
                      styles.kpiCard,
                      {
                        backgroundColor: active ? k.color : (isDark ? "rgba(255,255,255,0.05)" : "#ffffff"),
                        borderColor: active ? k.color : (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)"),
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.kpiIcon,
                        { backgroundColor: active ? "rgba(255,255,255,0.18)" : k.bg },
                      ]}
                    >
                      <Ionicons name={k.icon} size={14} color={active ? "#ffffff" : k.color} />
                    </View>
                    <Text
                      style={[
                        styles.kpiCount,
                        { color: active ? "#ffffff" : colors.text },
                      ]}
                    >
                      {formatNumber(count)}
                    </Text>
                    <Text
                      style={[
                        styles.kpiLabel,
                        { color: active ? "rgba(255,255,255,0.92)" : colors.textMuted },
                      ]}
                      numberOfLines={2}
                    >
                      {lo ? k.lo : k.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Search + filter chips */}
            <View
              style={[
                styles.searchBar,
                {
                  backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#ffffff",
                  borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                },
              ]}
            >
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={lo ? "ຄົ້ນຫາລະຫັດ, ບໍລິສັດ..." : "Search code, company..."}
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
                returnKeyType="search"
              />
              {!!search && (
                <Pressable onPress={() => setSearch("")} hitSlop={6}>
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                </Pressable>
              )}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.chipRow, { flexDirection: "row" }]}
            >
              <Chip
                lo={lo}
                colors={colors}
                isDark={isDark}
                icon="diamond-outline"
                labelLo="ປະເພດແຮ່"
                labelEn="Mineral"
                value={filterMineral === "all" ? null : filterMineral}
                onPress={() => { haptic(); setFilterSheet("mineral"); }}
              />
              <Chip
                lo={lo}
                colors={colors}
                isDark={isDark}
                icon="calendar-outline"
                labelLo="ຊ່ວງວັນທີ"
                labelEn="Date range"
                value={
                  filterDate === "all"
                    ? null
                    : (() => {
                        const p = DATE_PRESETS.find((d) => d.id === filterDate);
                        return p ? (lo ? p.lo : p.en) : null;
                      })()
                }
                onPress={() => { haptic(); setFilterSheet("date"); }}
              />
              <Chip
                lo={lo}
                colors={colors}
                isDark={isDark}
                icon="sparkles-outline"
                labelLo="AI ກວດສອບ"
                labelEn="AI Audit"
                accent="#0f766e"
                onPress={() => { haptic(); setActionsOpen(true); }}
              />
            </ScrollView>

            {/* Section title for the list below */}
            <View style={styles.listHeaderRow}>
              <Text style={[styles.listHeaderTitle, { color: colors.text }]}>
                {lo ? "ລາຍການຄິດໄລ່" : "Calculations"}
                <Text style={[styles.listHeaderCount, { color: colors.textMuted }]}>
                  {"  "}({filtered.length})
                </Text>
              </Text>
              <Pressable
                onPress={() => { haptic(); setSortDir((d) => (d === "latest" ? "oldest" : "latest")); }}
                hitSlop={6}
                style={styles.sortBtn}
              >
                <Ionicons name="swap-vertical" size={14} color={colors.textMuted} />
                <Text style={[styles.sortBtnText, { color: colors.textMuted }]}>
                  {sortDir === "latest" ? (lo ? "ຫຼ້າສຸດ" : "Latest") : (lo ? "ເກົ່າສຸດ" : "Oldest")}
                </Text>
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={[styles.emptyIcon, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,53,189,0.06)" }]}>
              <Ionicons name="calculator-outline" size={28} color={colors.textMuted} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {lo ? "ບໍ່ພົບຂໍ້ມູນ" : "No results"}
            </Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              {lo ? "ປ່ຽນຄຳຄົ້ນຫາ ຫຼື ຕົວກັ່ນຕອງ" : "Try a different search or filter"}
            </Text>
          </View>
        }
      />

      {/* FAB — create new calculation. Positioned to match the quota-sales
          screen so the action button is in the same spot across all three
          mineral-ops detail pages. */}
      <Pressable
        onPress={() => { haptic(Haptics.ImpactFeedbackStyle.Medium); setCreateOpen(true); }}
        style={({ pressed }) => [
          styles.fab,
          {
            bottom: insets.bottom + 24,
            backgroundColor: PRIMARY,
            opacity: pressed ? 0.9 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
        ]}
      >
        <Ionicons name="add" size={20} color="#ffffff" />
        <Text style={styles.fabText}>
          {lo ? "ສ້າງຄິດໄລ່ໃໝ່" : "New Calculation"}
        </Text>
      </Pressable>

      {/* Actions sheet — AI Audit / Workflow / Track */}
      <ActionsSheet
        visible={actionsOpen}
        lo={lo}
        colors={colors}
        isDark={isDark}
        insets={insets}
        onClose={() => setActionsOpen(false)}
        onAction={(kind) => {
          if (kind === "workflow") router.push("/approvals" as any);
          else if (kind === "ai") router.push({ pathname: "/chatbot", params: { seed: lo ? "ຊ່ວຍກວດສອບການຄິດໄລ່ຄ່າພາກຫຼວງ (royalty) ໃນລະບົບ ວ່າມີຄວາມຜິດປົກກະຕິ, ອັດຕາ ຫຼື ປະລິມານທີ່ບໍ່ຖືກຕ້ອງບໍ່?" : "Please audit the royalty (resource fee) calculations for anomalies — unusual rates, volumes, or values." } } as any);
          else setAssignOpen(true);
        }}
      />

      <AssignTaskModal
        visible={assignOpen}
        onClose={() => setAssignOpen(false)}
        sourceModule="royalty-calc"
        defaultTitle={lo ? "ກວດສອບການຄິດໄລ່ຄ່າພາກຫຼວງ" : "Review royalty calculations"}
      />

      {/* Create — picks the mineral type to start a new calculation */}
      <CreateSheet
        visible={createOpen}
        lo={lo}
        colors={colors}
        isDark={isDark}
        insets={insets}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          // Refresh the list after a successful POST /api/calculations.
          if (refetch) void refetch();
          else void qc.invalidateQueries({ queryKey: ["/api/calculations"] });
        }}
      />

      {/* Filter picker sheet — Mineral / Date range */}
      <Modal
        visible={filterSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheet(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setFilterSheet(null)} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: isDark ? "#0f1224" : "#ffffff", paddingBottom: insets.bottom + 16 },
          ]}
        >
          <View style={styles.sheetHandle} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>
            {filterSheet === "mineral"
              ? (lo ? "ເລືອກປະເພດແຮ່" : "Select Mineral")
              : (lo ? "ເລືອກຊ່ວງວັນທີ" : "Select Date Range")}
          </Text>
          <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
            {(() => {
              const isMineral = filterSheet === "mineral";
              const current: string = isMineral ? filterMineral : filterDate;
              const options: { value: string; label: string }[] = isMineral
                ? [
                    { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                    ...mineralOptions.map((m) => ({ value: m, label: m })),
                  ]
                : DATE_PRESETS.map((d) => ({ value: d.id, label: lo ? d.lo : d.en }));
              return options.map((opt) => {
                const selected = isMineral
                  ? (current === "all"
                      ? opt.value === "all"
                      : opt.value !== "all" && normMineral(current) === normMineral(opt.value))
                  : current === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptic();
                      if (isMineral) setFilterMineral(opt.value);
                      else setFilterDate(opt.value as DatePreset);
                      setFilterSheet(null);
                    }}
                    style={({ pressed }) => [
                      styles.filterOptionRow,
                      {
                        backgroundColor: selected
                          ? PRIMARY + "12"
                          : pressed
                            ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)")
                            : "transparent",
                      },
                    ]}
                  >
                    <Text style={[styles.filterOptionText, { color: selected ? PRIMARY : colors.text }]}>
                      {opt.label}
                    </Text>
                    {selected && <Ionicons name="checkmark" size={18} color={PRIMARY} />}
                  </Pressable>
                );
              });
            })()}
          </ScrollView>
        </View>
      </Modal>
    </GradientBackground>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────

function Chip({
  lo, colors, isDark, icon, labelLo, labelEn, value, badge, accent, onPress,
}: {
  lo: boolean; colors: any; isDark: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  labelLo: string; labelEn: string;
  value?: string | null;
  badge?: number;
  accent?: string;
  onPress: () => void;
}) {
  const tint = accent || PRIMARY;
  const active = !!value;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.filterChip,
        {
          backgroundColor: active
            ? tint + "12"
            : (isDark ? "rgba(255,255,255,0.04)" : "#ffffff"),
          borderColor: active
            ? tint + "55"
            : (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)"),
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Ionicons name={icon} size={13} color={active ? tint : colors.textMuted} />
      <Text style={[styles.filterChipText, { color: active ? tint : colors.text }]}>
        {value ? value : (lo ? labelLo : labelEn)}
      </Text>
      {badge !== undefined && badge > 0 && (
        <View style={[styles.chipBadge, { backgroundColor: tint }]}>
          <Text style={styles.chipBadgeText}>{badge}</Text>
        </View>
      )}
      <Ionicons name="chevron-down" size={11} color={colors.textMuted} />
    </Pressable>
  );
}

function ActionsSheet({
  visible, lo, colors, isDark, insets, onClose, onAction,
}: { visible: boolean; lo: boolean; colors: any; isDark: boolean; insets: any; onClose: () => void; onAction: (kind: "ai" | "workflow" | "assign") => void }) {
  const items: Array<{ kind: "ai" | "workflow" | "assign"; icon: keyof typeof Ionicons.glyphMap; titleLo: string; titleEn: string; subLo: string; subEn: string; color: string; badge?: number }> = [
    { kind: "ai", icon: "sparkles", titleLo: "AI ກວດສອບການຄິດໄລ່", titleEn: "AI Audit Calculation", subLo: "ກວດສອບອັດຕາ ແລະ ປະລິມານ", subEn: "Verify rate & volume", color: "#0f766e" },
    { kind: "workflow", icon: "git-branch", titleLo: "Workflow", titleEn: "Workflow", subLo: "ຂັ້ນຕອນອະນຸມັດ ແລະ ມອບໝາຍ", subEn: "Approval & assignment steps", color: "#0284c7" },
    { kind: "assign", icon: "people", titleLo: "ຕິດຕາມ & ມອບໝາຍ", titleEn: "Track & Assign", subLo: "ມອບໝາຍຜູ້ຮັບຜິດຊອບ", subEn: "Assign reviewer", color: "#059669" },
  ];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: isDark ? "#0f1224" : "#ffffff",
            paddingBottom: insets.bottom + 16,
          },
        ]}
      >
        <View style={styles.sheetHandle} />
        <Text style={[styles.sheetTitle, { color: colors.text }]}>
          {lo ? "ການກະທຳ" : "Actions"}
        </Text>
        {items.map((it) => (
          <Pressable
            key={it.titleEn}
            onPress={() => { haptic(); onClose(); onAction(it.kind); }}
            style={({ pressed }) => [
              styles.sheetRow,
              { backgroundColor: pressed ? (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)") : "transparent" },
            ]}
          >
            <View style={[styles.sheetIcon, { backgroundColor: it.color + "15" }]}>
              <Ionicons name={it.icon} size={18} color={it.color} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={[styles.sheetRowTitle, { color: colors.text }]}>
                  {lo ? it.titleLo : it.titleEn}
                </Text>
                {it.badge !== undefined && (
                  <View style={[styles.sheetBadge, { backgroundColor: it.color }]}>
                    <Text style={styles.sheetBadgeText}>{it.badge}</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.sheetRowSub, { color: colors.textMuted }]}>
                {lo ? it.subLo : it.subEn}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}

function CreateSheet({
  visible, lo, colors, isDark, insets, onClose, onCreated,
}: { visible: boolean; lo: boolean; colors: any; isDark: boolean; insets: any; onClose: () => void; onCreated: () => void }) {
  const minerals: Array<{ id: string; lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string }> = [
    { id: "gold",  lo: "ຄຳ",       en: "Gold",       icon: "diamond",          color: "#d97706" },
    { id: "iron",  lo: "ແຮ່ເຫຼັກ", en: "Iron Ore",   icon: "magnet",           color: "#0f766e" },
    { id: "tin",   lo: "ດີບຸກ",     en: "Tin",        icon: "cube",             color: "#0284c7" },
    { id: "zinc",  lo: "ສັງກະສີ",   en: "Zinc",       icon: "layers",           color: "#059669" },
    { id: "soil",  lo: "ດິນແດງ",   en: "Red Soil",   icon: "leaf",             color: "#dc2626" },
    { id: "other", lo: "ອື່ນໆ",     en: "Other",      icon: "ellipsis-horizontal", color: "#64748b" },
  ];

  const { toast } = useFeedback();

  // Which mineral tile was tapped → opens the create form prefilled with it.
  const [picked, setPicked] = useState<{ lo: string; en: string } | null>(null);
  const [company, setCompany] = useState("");
  const [quantity, setQuantity] = useState("");
  const [totalValue, setTotalValue] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [quarter, setQuarter] = useState("1");
  const [submitting, setSubmitting] = useState(false);

  // Validity gate — mirrors the guard inside submit() so the button can be
  // disabled + a hint shown, instead of relying on an Alert that never renders
  // on Expo web. company, quantity (>0), total value, and year must all parse.
  const isValid = useMemo(() => {
    const qty = Number(quantity.replace(/,/g, ""));
    const total = Number(totalValue.replace(/,/g, ""));
    const yr = Number(year);
    return (
      !!picked &&
      company.trim().length > 0 &&
      Number.isFinite(qty) &&
      qty > 0 &&
      Number.isFinite(total) &&
      Number.isFinite(yr)
    );
  }, [picked, company, quantity, totalValue, year]);

  const resetForm = () => {
    setPicked(null);
    setCompany("");
    setQuantity("");
    setTotalValue("");
    setYear(String(new Date().getFullYear()));
    setQuarter("1");
    setSubmitting(false);
  };

  const closeAll = () => {
    resetForm();
    onClose();
  };

  const submit = async () => {
    if (submitting || !picked) return;
    const trimmedCompany = company.trim();
    const qty = Number(quantity.replace(/,/g, ""));
    const total = Number(totalValue.replace(/,/g, ""));
    const yr = Number(year);
    const qtr = Number(quarter);
    if (!trimmedCompany || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(total) || !Number.isFinite(yr)) {
      toast(
        lo ? "ກະລຸນາປ້ອນ ບໍລິສັດ, ປະລິມານ ແລະ ມູນຄ່າ" : "Please enter company, quantity and value.",
        "warning",
      );
      return;
    }
    // Mint a deterministic id from the form fields (no Date.now available).
    const slug = trimmedCompany.replace(/\s/g, "").slice(0, 6).toUpperCase() || "CALC";
    const id = `CALC-${yr}-${slug}`;
    setSubmitting(true);
    try {
      const res = await apiRequest("POST", "/api/calculations", {
        id,
        company: trimmedCompany,
        mineral: lo ? picked.lo : picked.en,
        quantity: qty,
        totalValue: total,
        calculationYear: yr,
        quarter: Number.isFinite(qtr) ? qtr : 1,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "error");
      haptic(Haptics.ImpactFeedbackStyle.Medium);
      onCreated();
      closeAll();
      toast(
        lo ? "ສ້າງການຄິດໄລ່ໃໝ່ແລ້ວ" : "New calculation created.",
        "success",
      );
    } catch (e: any) {
      // Same shape as the old Alert(title, message): prefer the server message,
      // fall back to bilingual copy. Title added for context in a single toast.
      const detail = e?.message || (lo ? "ບໍ່ສາມາດສ້າງໄດ້" : "Could not create.");
      toast(`${lo ? "ຜິດພາດ" : "Error"}: ${detail}`, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = [
    styles.formInput,
    {
      color: colors.text,
      backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#f8fafc",
      borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)",
    },
  ];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={closeAll}>
      <Pressable style={styles.backdrop} onPress={closeAll} />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: isDark ? "#0f1224" : "#ffffff",
            paddingBottom: insets.bottom + 16,
          },
        ]}
      >
        <View style={styles.sheetHandle} />
        {!picked ? (
          <>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>
              {lo ? "ສ້າງການຄິດໄລ່ໃໝ່" : "New Calculation"}
            </Text>
            <Text style={[styles.sheetSubtitle, { color: colors.textMuted }]}>
              {lo ? "ເລືອກປະເພດແຮ່ທາດ ເພື່ອເລີ່ມຕົ້ນ" : "Pick a mineral type to start"}
            </Text>
            <View style={styles.mineralGrid}>
              {minerals.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => { haptic(); setPicked({ lo: m.lo, en: m.en }); }}
                  style={({ pressed }) => [
                    styles.mineralTile,
                    {
                      backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#f8fafc",
                      borderColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)",
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <View style={[styles.mineralTileIcon, { backgroundColor: m.color + "15" }]}>
                    <Ionicons name={m.icon} size={18} color={m.color} />
                  </View>
                  <Text style={[styles.mineralTileText, { color: colors.text }]}>
                    {lo ? m.lo : m.en}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <>
            <View style={styles.formHeaderRow}>
              <Pressable hitSlop={8} onPress={() => { haptic(); setPicked(null); }}>
                <Ionicons name="chevron-back" size={20} color={colors.text} />
              </Pressable>
              <Text style={[styles.sheetTitle, { color: colors.text, marginBottom: 0, flex: 1 }]}>
                {lo ? "ການຄິດໄລ່ໃໝ່" : "New Calculation"}
              </Text>
              <View style={[styles.mineralChip, { backgroundColor: PRIMARY + "12" }]}>
                <Ionicons name="diamond" size={9} color={PRIMARY} />
                <Text style={[styles.mineralChipText, { color: PRIMARY }]}>
                  {lo ? picked.lo : picked.en}
                </Text>
              </View>
            </View>
            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={[styles.formLabel, { color: colors.textMuted }]}>{lo ? "ບໍລິສັດ" : "Company"}</Text>
              <TextInput
                value={company}
                onChangeText={setCompany}
                placeholder={lo ? "ຊື່ບໍລິສັດ" : "Company name"}
                placeholderTextColor={colors.textMuted}
                style={inputStyle}
              />
              <Text style={[styles.formLabel, { color: colors.textMuted }]}>{lo ? "ປະລິມານ (ໂຕນ)" : "Quantity (ton)"}</Text>
              <TextInput
                value={quantity}
                onChangeText={setQuantity}
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                style={inputStyle}
              />
              <Text style={[styles.formLabel, { color: colors.textMuted }]}>{lo ? "ມູນຄ່າລວມ (USD)" : "Total value (USD)"}</Text>
              <TextInput
                value={totalValue}
                onChangeText={setTotalValue}
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                style={inputStyle}
              />
              <View style={styles.formRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.formLabel, { color: colors.textMuted }]}>{lo ? "ປີ" : "Year"}</Text>
                  <TextInput
                    value={year}
                    onChangeText={setYear}
                    placeholder="2026"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="numeric"
                    style={inputStyle}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.formLabel, { color: colors.textMuted }]}>{lo ? "ໄຕມາສ" : "Quarter"}</Text>
                  <View style={styles.quarterRow}>
                    {["1", "2", "3", "4"].map((q) => {
                      const on = quarter === q;
                      return (
                        <Pressable
                          key={q}
                          onPress={() => { haptic(); setQuarter(q); }}
                          style={[
                            styles.quarterBtn,
                            {
                              backgroundColor: on ? PRIMARY : (isDark ? "rgba(255,255,255,0.05)" : "#f8fafc"),
                              borderColor: on ? PRIMARY : (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)"),
                            },
                          ]}
                        >
                          <Text style={[styles.quarterBtnText, { color: on ? "#ffffff" : colors.text }]}>Q{q}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>
            </ScrollView>
            {!isValid && !submitting ? (
              <View style={styles.submitHint}>
                <Ionicons name="alert-circle" size={16} color="#d97706" />
                <Text style={styles.submitHintText}>
                  {lo
                    ? "ກະລຸນາປ້ອນ ບໍລິສັດ, ປະລິມານ (>0), ມູນຄ່າ ແລະ ປີ ໃຫ້ຄົບ"
                    : "Enter company, quantity (>0), value and year to continue."}
                </Text>
              </View>
            ) : null}
            <Pressable
              onPress={submit}
              disabled={!isValid || submitting}
              style={({ pressed }) => [
                styles.submitBtn,
                { backgroundColor: PRIMARY, opacity: !isValid || submitting ? 0.5 : pressed ? 0.9 : 1 },
              ]}
            >
              <Ionicons name={submitting ? "hourglass-outline" : "checkmark-circle"} size={18} color="#ffffff" />
              <Text style={styles.submitBtnText}>
                {submitting ? (lo ? "ກຳລັງບັນທຶກ..." : "Saving...") : (lo ? "ສ້າງການຄິດໄລ່" : "Create Calculation")}
              </Text>
            </Pressable>
          </>
        )}
      </View>
    </Modal>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Header
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: H_PAD, paddingBottom: 12, gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 18, fontWeight: "800" as const, letterSpacing: -0.2 },
  headerSub: { fontSize: 11, marginTop: 2 },
  iconBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },

  // Hero
  heroCard: { flexDirection: "row", alignItems: "center", padding: 16, borderRadius: 18, marginTop: 4 },
  heroLeft: { flex: 1 },
  heroLabel: { color: "rgba(255,255,255,0.85)", fontSize: 11, fontWeight: "600" as const },
  heroValue: { color: "#ffffff", fontSize: 24, fontWeight: "800" as const, marginTop: 4, letterSpacing: -0.4 },
  heroMeta: { color: "rgba(255,255,255,0.85)", fontSize: 11, marginTop: 6 },
  heroIcon: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.15)" },

  // KPI grid
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginTop: 12, rowGap: 8, columnGap: 8 },
  kpiCard: {
    width: "31.5%",
    minHeight: 90,
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    justifyContent: "space-between",
  },
  kpiIcon: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  kpiCount: { fontSize: 22, fontWeight: "800" as const, marginTop: 6, letterSpacing: -0.3 },
  kpiLabel: { fontSize: 10, fontWeight: "600" as const, marginTop: 2 },

  // Search + chips
  searchBar: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 12, paddingVertical: Platform.OS === "ios" ? 10 : 6,
    borderRadius: 12, borderWidth: 1, marginTop: 14,
  },
  searchInput: { flex: 1, fontSize: 13 },
  chipRow: { gap: 8, paddingTop: 10, paddingBottom: 4, paddingRight: 4 },
  filterChip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingLeft: 10, paddingRight: 8, paddingVertical: 7,
    borderRadius: 999, borderWidth: 1,
  },
  filterChipText: { fontSize: 11, fontWeight: "600" as const },
  chipBadge: {
    minWidth: 16, height: 16, borderRadius: 8,
    paddingHorizontal: 4, alignItems: "center", justifyContent: "center", marginLeft: 2,
  },
  chipBadgeText: { color: "#ffffff", fontSize: 9, fontWeight: "800" as const },

  // List header
  listHeaderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 16, marginBottom: 8, paddingHorizontal: 2 },
  listHeaderTitle: { fontSize: 14, fontWeight: "700" as const },
  listHeaderCount: { fontSize: 12, fontWeight: "500" as const },
  sortBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  sortBtnText: { fontSize: 11, fontWeight: "600" as const },

  // Item card
  itemCard: { borderRadius: 16, borderWidth: 1, padding: 12, gap: 10 },
  itemTopRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  itemIndex: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  itemIndexText: { fontSize: 12, fontWeight: "800" as const },

  refRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  refText: { fontSize: 13, fontWeight: "800" as const },
  calBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  calBadgeLabel: { fontSize: 9, fontWeight: "800" as const, letterSpacing: 0.3 },
  calBadgeText: { fontSize: 10, fontWeight: "600" as const },

  companyBlock: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  companyIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  companyName: { fontSize: 13, fontWeight: "700" as const },
  companyMetaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  mineralChip: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 },
  mineralChipText: { fontSize: 10, fontWeight: "700" as const },
  metaDot: { fontSize: 10 },
  metaText: { fontSize: 10, fontWeight: "500" as const, flexShrink: 1 },

  // Metrics
  metricsRow: { flexDirection: "row", alignItems: "stretch", gap: 8 },
  metricCol: { flex: 1, gap: 4 },
  metricLabel: { fontSize: 9, fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 0.3 },
  metricValue: { fontSize: 14, fontWeight: "700" as const },
  metricUnitInline: { fontSize: 10, fontWeight: "500" as const },
  metricDivider: { width: StyleSheet.hairlineWidth },
  rateChip: { alignSelf: "flex-start", backgroundColor: "rgba(2,132,199,0.12)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  rateChipText: { color: "#0284c7", fontSize: 12, fontWeight: "800" as const },

  // Progress
  progressBlock: { gap: 4 },
  progressLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  progressLabel: { fontSize: 10, fontWeight: "600" as const },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },

  // Footer
  itemFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 7, paddingRight: 9, paddingVertical: 4, borderRadius: 999 },
  statusPillText: { fontSize: 10, fontWeight: "700" as const },
  footerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  dateChip: { flexDirection: "row", alignItems: "center", gap: 3 },
  dateChipText: { fontSize: 10, fontWeight: "600" as const },
  viewBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 8, paddingRight: 10, paddingVertical: 5, borderRadius: 8 },
  viewBtnText: { fontSize: 11, fontWeight: "700" as const },

  // Empty
  emptyState: { alignItems: "center", paddingVertical: 40, gap: 8 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 14, fontWeight: "700" as const },
  emptySub: { fontSize: 12 },

  // FAB — geometry mirrors quota-sales.tsx so the button lands in the same
  // place across all mineral-ops detail screens.
  fab: {
    position: "absolute",
    right: 16,
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 16, height: 48,
    borderRadius: 24,
    shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.18, shadowRadius: 10, elevation: 6,
  },
  fabText: { color: "#ffffff", fontSize: 13, fontWeight: "800" as const },

  // Sheets
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingHorizontal: 16, paddingTop: 12,
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "rgba(0,0,0,0.15)", alignSelf: "center", marginBottom: 12 },
  sheetTitle: { fontSize: 16, fontWeight: "800" as const, marginBottom: 6 },
  sheetSubtitle: { fontSize: 12, marginBottom: 14 },

  // Filter picker option rows (mineral / date sheet)
  filterOptionRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 14, paddingHorizontal: 12, borderRadius: 12, marginBottom: 2,
  },
  filterOptionText: { fontSize: 14, fontWeight: "600" as const },

  sheetRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 8, borderRadius: 12 },
  sheetIcon: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  sheetRowTitle: { fontSize: 14, fontWeight: "700" as const },
  sheetRowSub: { fontSize: 11, marginTop: 2 },
  sheetBadge: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, alignItems: "center", justifyContent: "center" },
  sheetBadgeText: { color: "#ffffff", fontSize: 10, fontWeight: "800" as const },

  // Mineral grid (create sheet)
  mineralGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10, columnGap: 10 },
  mineralTile: {
    width: "31.5%",
    paddingVertical: 14, paddingHorizontal: 10,
    borderRadius: 14, borderWidth: 1,
    alignItems: "center", gap: 8,
  },
  mineralTileIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  mineralTileText: { fontSize: 11, fontWeight: "700" as const },

  // Create form
  formHeaderRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  formLabel: { fontSize: 11, fontWeight: "600" as const, marginBottom: 6, marginTop: 10 },
  formInput: {
    borderWidth: 1, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: Platform.OS === "ios" ? 12 : 8,
    fontSize: 14,
  },
  formRow: { flexDirection: "row", gap: 12 },
  quarterRow: { flexDirection: "row", gap: 6, marginTop: 6 },
  quarterBtn: {
    flex: 1, borderWidth: 1, borderRadius: 10,
    paddingVertical: Platform.OS === "ios" ? 11 : 8,
    alignItems: "center", justifyContent: "center",
  },
  quarterBtnText: { fontSize: 12, fontWeight: "700" as const },
  submitHint: { flexDirection: "row", alignItems: "flex-start", gap: 6, paddingVertical: 2, marginTop: 12 },
  submitHintText: { flex: 1, color: "#d97706", fontSize: 12, fontWeight: "700", lineHeight: 17 },
  submitBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    height: 50, borderRadius: 14, marginTop: 16,
  },
  submitBtnText: { color: "#ffffff", fontSize: 14, fontWeight: "800" as const },
});

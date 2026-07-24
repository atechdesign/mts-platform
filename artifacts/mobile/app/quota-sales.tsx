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
  ActivityIndicator,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import AssignTaskModal from "@/components/AssignTaskModal";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useFeedback } from "@/lib/feedback-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/query-client";
import { shareCsv, CsvColumn } from "@/lib/exportCsv";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;
const H_PAD = 16;

// ─── Live quota-sales data ───────────────────────────────────────────────

type TabId = "annual" | "sales" | "notice";

const TABS: Array<{ id: TabId; lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string }> = [
  { id: "annual", lo: "ແຜນໂຄຕ້າປະຈຳປີ",  en: "Annual Quota",  icon: "stats-chart",      color: "#0035BD" },
  { id: "sales",  lo: "ແຜນຈຳໜ່າຍ",       en: "Sales Plan",    icon: "trending-up", color: "#0f766e" },
  { id: "notice", lo: "ການແຈ້ງຈຳໜ່າຍ",   en: "Sales Notice",  icon: "megaphone",        color: "#0891b2" },
];

type ItemStatus = "approved" | "pending" | "rejected";

// One shared card shape, produced by each tab's own mapper. `primary` /
// `secondary` are the two headline numbers; `progressDen === 0` hides the bar
// (the notice tab has no plan/target to measure against).
interface QuotaItem {
  id: string;
  index: number;
  companyLo: string;
  companyEn: string;
  mineralLo: string;
  mineralEn: string;
  concessionLo: string;
  concessionEn: string;
  primary: number;
  primaryUnitLo: string;
  primaryUnitEn: string;
  secondary: number;
  subLo: string;
  subEn: string;
  progressNum: number;
  progressDen: number;
  status: ItemStatus;
}

interface KpiCard {
  label: string;
  value: string;
  unit: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}

interface TabConfig {
  queryKey: readonly string[];
  mapRow: (row: any, index: number) => QuotaItem;
  buildKpi: (items: QuotaItem[], lo: boolean) => KpiCard[];
  labels: {
    primaryLo: string; primaryEn: string;
    secondaryLo: string; secondaryEn: string;
    progressLo: string; progressEn: string;
  };
  listLo: string;
  listEn: string;
}

// Normalise the various approval/status strings the three endpoints return
// into the three pills the card renders.
function normStatus(raw: unknown): ItemStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s.includes("reject")) return "rejected";
  if (
    s.includes("pending") || s.includes("draft") ||
    s.includes("review") || s.includes("revision") || s.includes("submit")
  ) return "pending";
  return "approved";
}

const sum = (items: QuotaItem[], pick: (x: QuotaItem) => number) =>
  items.reduce((s, x) => s + pick(x), 0);

// Each tab is a genuinely different, company-scoped data source — not a
// re-label of one query:
//   • annual → /api/quota-plans           (annual extraction quota)
//   • sales  → /api/quota-sales           (sales plan derived from a quota)
//   • notice → /api/sales-declarations/rows (actual sales declarations)
const CONFIG: Record<TabId, TabConfig> = {
  annual: {
    queryKey: ["/api/quota-plans"],
    mapRow: (row, i) => {
      const plan = Number(row.planAmount ?? 0);
      const consumed = Number(row.quantityConsumed ?? 0);
      const remaining =
        row.quantityRemaining != null
          ? Number(row.quantityRemaining)
          : Math.max(0, plan - consumed);
      const unit = row.unit || "ກຼາມ";
      return {
        id: String(row.id ?? i),
        index: i + 1,
        companyLo: row.companyName || "", companyEn: row.companyName || "",
        mineralLo: row.mineralType || "", mineralEn: row.mineralType || "",
        concessionLo: row.concessionArea || "—", concessionEn: row.concessionArea || "—",
        primary: plan, primaryUnitLo: unit, primaryUnitEn: unit,
        secondary: remaining,
        subLo: `ໃຊ້ໄປ ${fmtNum(consumed)}`,
        subEn: `Used ${fmtNum(consumed)}`,
        progressNum: consumed, progressDen: plan,
        status: normStatus(row.approvalStatus ?? row.status),
      };
    },
    buildKpi: (items, lo) => {
      const totalPlan = sum(items, (x) => x.primary);
      const used = sum(items, (x) => x.progressNum);
      const remaining = sum(items, (x) => x.secondary);
      const approved = items.filter((x) => x.status === "approved").length;
      return [
        { label: lo ? "ໂຄຕ້າລວມ" : "Total Quota", value: fmtNum(totalPlan), unit: lo ? "ຕາມແຜນ" : "planned", icon: "cube", color: "#0035BD" },
        { label: lo ? "ໃຊ້ໄປແລ້ວ" : "Used", value: fmtNum(used), unit: totalPlan > 0 ? `${((used / totalPlan) * 100).toFixed(1)}%` : "0.0%", icon: "stats-chart", color: "#0f766e" },
        { label: lo ? "ຄົງເຫຼືອ" : "Remaining", value: fmtNum(remaining), unit: lo ? "ຍັງເຫຼືອ" : "left", icon: "layers", color: "#059669" },
        { label: lo ? "ອະນຸມັດ" : "Approved", value: `${approved}/${items.length}`, unit: lo ? "ແຜນ" : "plans", icon: "checkmark-circle", color: "#d97706" },
      ];
    },
    labels: { primaryLo: "ແຜນໂຄຕ້າປະຈຳປີ", primaryEn: "Annual Quota", secondaryLo: "ຄົງເຫຼືອ", secondaryEn: "Remaining", progressLo: "ໃຊ້ໄປ", progressEn: "Used" },
    listLo: "ລາຍການແຜນໂຄຕ້າປະຈຳປີ", listEn: "Annual Quota Plans",
  },
  sales: {
    queryKey: ["/api/quota-sales"],
    mapRow: (row, i) => {
      const total = Number(row.qtyTotal ?? 0);
      const exp = Number(row.qtyExport ?? 0);
      const dom = Number(row.qtyDomestic ?? 0);
      const declared = exp + dom;
      const unit = row.unit || "ໂຕນ";
      return {
        id: String(row.id ?? i),
        index: i + 1,
        companyLo: row.companyName || "", companyEn: row.companyName || "",
        mineralLo: row.mineralType || "", mineralEn: row.mineralType || "",
        concessionLo: row.concessionArea || "—", concessionEn: row.concessionArea || "—",
        primary: total, primaryUnitLo: unit, primaryUnitEn: unit,
        secondary: declared,
        subLo: `ສົ່ງອອກ ${fmtNum(exp)} · ພາຍໃນ ${fmtNum(dom)}`,
        subEn: `Export ${fmtNum(exp)} · Local ${fmtNum(dom)}`,
        progressNum: declared, progressDen: total,
        status: normStatus(row.approvalStatus ?? row.status),
      };
    },
    buildKpi: (items, lo) => {
      const totalPlan = sum(items, (x) => x.primary);
      const sold = sum(items, (x) => x.secondary);
      const remaining = Math.max(0, totalPlan - sold);
      const approved = items.filter((x) => x.status === "approved").length;
      return [
        { label: lo ? "ແຜນລວມ" : "Total Plan", value: fmtNum(totalPlan), unit: lo ? "ໂຕນ" : "tons", icon: "cube", color: "#0035BD" },
        { label: lo ? "ຈຳໜ່າຍແລ້ວ" : "Sold", value: fmtNum(sold), unit: totalPlan > 0 ? `${((sold / totalPlan) * 100).toFixed(1)}%` : "0.0%", icon: "stats-chart", color: "#0f766e" },
        { label: lo ? "ຄົງເຫຼືອ" : "Remaining", value: fmtNum(remaining), unit: lo ? "ໂຕນ" : "tons", icon: "layers", color: "#059669" },
        { label: lo ? "ອະນຸມັດ" : "Approved", value: `${approved}/${items.length}`, unit: lo ? "ແຜນ" : "plans", icon: "checkmark-circle", color: "#d97706" },
      ];
    },
    labels: { primaryLo: "ແຜນຈຳໜ່າຍ", primaryEn: "Sales Plan", secondaryLo: "ຈຳໜ່າຍແລ້ວ", secondaryEn: "Sold", progressLo: "ຄວາມຄືບໜ້າ", progressEn: "Progress" },
    listLo: "ລາຍການແຜນຈຳໜ່າຍ", listEn: "Sales Plans",
  },
  notice: {
    queryKey: ["/api/sales-declarations/rows"],
    mapRow: (row, i) => {
      const volume = Number(row.volume ?? 0);
      const totalValue = Number(row.totalValue ?? 0);
      const unit = row.unit || "ໂຕນ";
      const buyer = row.buyerName || row.buyerType || "";
      const sub = [buyer, row.saleDate].filter(Boolean).join(" · ") || "—";
      return {
        id: String(row.id ?? i),
        index: i + 1,
        companyLo: row.companyName || "", companyEn: row.companyNameEn || row.companyName || "",
        mineralLo: row.mineralType || "", mineralEn: row.mineralEn || row.mineralType || "",
        concessionLo: row.shipmentId || "—", concessionEn: row.shipmentId || "—",
        primary: volume, primaryUnitLo: unit, primaryUnitEn: unit,
        secondary: totalValue,
        subLo: sub, subEn: sub,
        progressNum: 0, progressDen: 0,
        status: normStatus(row.approvalStatus ?? row.status),
      };
    },
    buildKpi: (items, lo) => {
      const totalVol = sum(items, (x) => x.primary);
      const totalValue = sum(items, (x) => x.secondary);
      const approved = items.filter((x) => x.status === "approved").length;
      const pending = items.filter((x) => x.status === "pending").length;
      return [
        { label: lo ? "ຈຳນວນລາຍການ" : "Records", value: fmtNum(items.length), unit: lo ? "ລາຍການ" : "items", icon: "document-text", color: "#0891b2" },
        { label: lo ? "ປະລິມານລວມ" : "Total Volume", value: fmtNum(totalVol), unit: lo ? "ໂຕນ" : "tons", icon: "cube", color: "#0035BD" },
        { label: lo ? "ມູນຄ່າລວມ" : "Total Value", value: fmtNum(totalValue), unit: "$", icon: "cash", color: "#059669" },
        { label: lo ? "ອະນຸມັດ" : "Approved", value: `${approved}/${items.length}`, unit: lo ? `ລໍຖ້າ ${pending}` : `${pending} pending`, icon: "checkmark-circle", color: "#d97706" },
      ];
    },
    labels: { primaryLo: "ປະລິມານແຈ້ງ", primaryEn: "Declared Vol", secondaryLo: "ມູນຄ່າ ($)", secondaryEn: "Value ($)", progressLo: "", progressEn: "" },
    listLo: "ລາຍການແຈ້ງຈຳໜ່າຍ", listEn: "Sales Declarations",
  },
};

const STATUS_CFG: Record<ItemStatus, { lo: string; en: string; color: string; bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  approved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved", color: "#059669", bg: "rgba(5,150,105,0.12)",  icon: "checkmark-circle" },
  pending:  { lo: "ລໍຖ້າອະນຸມັດ", en: "Pending",  color: "#d97706", bg: "rgba(217,119,6,0.12)",  icon: "time" },
  rejected: { lo: "ຖືກປະຕິເສດ",   en: "Rejected", color: "#dc2626", bg: "rgba(220,38,38,0.12)",  icon: "close-circle" },
};

const fmtNum = (n: number) => n.toLocaleString("en-US");

const haptic = (s?: Haptics.ImpactFeedbackStyle) => {
  if (Platform.OS !== "web") Haptics.impactAsync(s || Haptics.ImpactFeedbackStyle.Light);
};

// ─── Screen ──────────────────────────────────────────────────────────────

export default function QuotaSalesScreen() {
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { toast } = useFeedback();
  const lo = language === "lo";

  const [activeTab, setActiveTab] = useState<TabId>("annual");
  const [search, setSearch] = useState("");
  const [filterMineral, setFilterMineral] = useState<"all" | string>("all");
  const [filterStatus, setFilterStatus] = useState<"all" | QuotaItem["status"]>("all");
  const [actionsOpen, setActionsOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  // Which filter picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "mineral" | "status">(null);
  // Detail bottom-sheet: the row tapped via the card's "View" button (null = closed).
  const [detailItem, setDetailItem] = useState<QuotaItem | null>(null);
  // Create-plan form sheet + its fields (POST /api/quota-requests).
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formConcessionId, setFormConcessionId] = useState("");
  const [formMineral, setFormMineral] = useState("");
  const [formYear, setFormYear] = useState(String(new Date().getFullYear()));
  const [formPlanAmount, setFormPlanAmount] = useState("");
  const [formNote, setFormNote] = useState("");

  const qc = useQueryClient();
  const activeCfg = CONFIG[activeTab];

  // Validity gate for the create-plan form — mirrors handleCreate's guards
  // (concession project id, mineral type, plan amount). Drives the disabled
  // state + inline hint on the submit button.
  const createConcessionId = Number(formConcessionId);
  const createPlanAmount = Number(formPlanAmount);
  const isValid = useMemo(
    () =>
      formConcessionId.trim().length > 0 &&
      Number.isFinite(createConcessionId) &&
      createConcessionId > 0 &&
      formMineral.trim().length > 0 &&
      Number.isFinite(createPlanAmount) &&
      createPlanAmount > 0,
    [formConcessionId, createConcessionId, formMineral, createPlanAmount],
  );

  // Each tab is a distinct, company-scoped endpoint. Switching tabs swaps the
  // queryKey so React Query fetches the right source instead of re-showing the
  // same rows. All three endpoints return {status:"ok", data:[...]}.
  const { data: raw, isFetching } = useQuery<any>({
    queryKey: activeCfg.queryKey,
  });
  const ITEMS: QuotaItem[] = useMemo(() => {
    const rows = Array.isArray(raw) ? raw : (raw?.data ?? []);
    return rows.map((r: any, i: number) => activeCfg.mapRow(r, i));
  }, [raw, activeCfg]);

  // Per-tab aggregated KPI cards, already localized.
  const kpiCards = useMemo(
    () => activeCfg.buildKpi(ITEMS, lo),
    [ITEMS, activeCfg, lo],
  );

  // Distinct minerals present in the current tab's data — feeds the mineral
  // filter picker so options match what's actually on screen.
  const mineralOptions = useMemo(
    () => Array.from(new Set(ITEMS.map((x) => x.mineralLo).filter(Boolean))).sort(),
    [ITEMS],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ITEMS.filter((x) => {
      const matchSearch =
        !q ||
        x.companyLo.toLowerCase().includes(q) ||
        x.companyEn.toLowerCase().includes(q) ||
        x.mineralLo.toLowerCase().includes(q) ||
        x.mineralEn.toLowerCase().includes(q);
      const matchStatus = filterStatus === "all" || x.status === filterStatus;
      const matchMineral = filterMineral === "all" || x.mineralLo === filterMineral;
      return matchSearch && matchStatus && matchMineral;
    });
  }, [ITEMS, search, filterStatus, filterMineral]);

  // Export the CURRENT filtered rows as CSV via the native Share sheet.
  const handleExport = async () => {
    haptic();
    const columns: CsvColumn<QuotaItem>[] = [
      { label: lo ? "ລຳດັບ" : "Ref", value: (r) => r.id },
      { label: lo ? "ບໍລິສັດ" : "Company", value: (r) => (lo ? r.companyLo : r.companyEn) },
      { label: lo ? "ແຮ່ທາດ" : "Mineral", value: (r) => (lo ? r.mineralLo : r.mineralEn) },
      { label: lo ? activeCfg.labels.primaryLo : activeCfg.labels.primaryEn, value: (r) => r.primary },
      { label: lo ? activeCfg.labels.secondaryLo : activeCfg.labels.secondaryEn, value: (r) => r.secondary },
      { label: lo ? "ສະຖານະ" : "Status", value: (r) => (lo ? STATUS_CFG[r.status].lo : STATUS_CFG[r.status].en) },
    ];
    await shareCsv(lo ? activeCfg.listLo : activeCfg.listEn, columns, filtered);
  };

  // Kebab action menu on each card: View / Share / Export / Cancel.
  const openKebab = (item: QuotaItem) => {
    haptic();
    Alert.alert(
      lo ? item.companyLo : item.companyEn,
      lo ? item.mineralLo : item.mineralEn,
      [
        { text: lo ? "ເບິ່ງ" : "View", onPress: () => { haptic(); setDetailItem(item); } },
        {
          text: lo ? "ແບ່ງປັນ" : "Share",
          onPress: async () => {
            const columns: CsvColumn<QuotaItem>[] = [
              { label: lo ? "ລຳດັບ" : "Ref", value: (r) => r.id },
              { label: lo ? "ບໍລິສັດ" : "Company", value: (r) => (lo ? r.companyLo : r.companyEn) },
              { label: lo ? "ແຮ່ທາດ" : "Mineral", value: (r) => (lo ? r.mineralLo : r.mineralEn) },
              { label: lo ? activeCfg.labels.primaryLo : activeCfg.labels.primaryEn, value: (r) => r.primary },
              { label: lo ? activeCfg.labels.secondaryLo : activeCfg.labels.secondaryEn, value: (r) => r.secondary },
              { label: lo ? "ສະຖານະ" : "Status", value: (r) => (lo ? STATUS_CFG[r.status].lo : STATUS_CFG[r.status].en) },
            ];
            await shareCsv(lo ? item.companyLo : item.companyEn, columns, [item]);
          },
        },
        { text: lo ? "ສົ່ງອອກ (CSV)" : "Export (CSV)", onPress: handleExport },
        { text: lo ? "ຍົກເລີກ" : "Cancel", style: "cancel" },
      ],
    );
  };

  // Create a new annual-quota plan → POST /api/quota-requests.
  const handleCreate = async () => {
    const concessionProjectId = Number(formConcessionId);
    const planAmount = Number(formPlanAmount);
    const year = Number(formYear);
    if (!formConcessionId.trim() || !Number.isFinite(concessionProjectId) || concessionProjectId <= 0) {
      toast(lo ? "ຂໍ້ມູນບໍ່ຄົບ: ກະລຸນາປ້ອນລະຫັດໂຄງການສຳປະທານ" : "Missing info: Please enter a valid concession project ID", "warning");
      return;
    }
    if (!formMineral.trim()) {
      toast(lo ? "ຂໍ້ມູນບໍ່ຄົບ: ກະລຸນາປ້ອນປະເພດແຮ່" : "Missing info: Please enter a mineral type", "warning");
      return;
    }
    if (!Number.isFinite(planAmount) || planAmount <= 0) {
      toast(lo ? "ຂໍ້ມູນບໍ່ຄົບ: ກະລຸນາປ້ອນຈຳນວນແຜນ" : "Missing info: Please enter a valid plan amount", "warning");
      return;
    }
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    setSubmitting(true);
    try {
      const res = await apiRequest("POST", "/api/quota-requests", {
        concessionProjectId,
        mineralType: formMineral.trim(),
        year,
        planAmount,
        planAmountUnit: "ton",
        note: formNote.trim() || undefined,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || "error");
      await qc.invalidateQueries({ queryKey: ["/api/quota-plans"] });
      setCreateOpen(false);
      setFormConcessionId("");
      setFormMineral("");
      setFormYear(String(new Date().getFullYear()));
      setFormPlanAmount("");
      setFormNote("");
      toast(lo ? "ສ້າງແຜນໂຄຕ້າໃໝ່ສຳເລັດແລ້ວ" : "Quota plan created successfully", "success");
    } catch (e: any) {
      toast(e?.message || (lo ? "ບໍ່ສາມາດສ້າງແຜນໄດ້" : "Failed to create plan"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const renderItem = ({ item }: { item: QuotaItem }) => {
    const st = STATUS_CFG[item.status];
    const pct = item.progressDen > 0 ? Math.min(100, (item.progressNum / item.progressDen) * 100) : 0;

    return (
      <View
        style={[
          styles.itemCard,
          {
            backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff",
            borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
          },
        ]}
      >
        {/* Top row: index + company + new badge + menu */}
        <View style={styles.itemTopRow}>
          <View style={[styles.itemIndex, { backgroundColor: PRIMARY + "15" }]}>
            <Text style={[styles.itemIndexText, { color: PRIMARY }]}>{item.index}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.itemTitleRow}>
              <Text style={[styles.itemCompany, { color: colors.text }]} numberOfLines={1}>
                {lo ? item.companyLo : item.companyEn}
              </Text>
            </View>
            <View style={styles.itemSubRow}>
              <View style={[styles.mineralChip, { backgroundColor: PRIMARY + "10" }]}>
                <Ionicons name="diamond" size={10} color={PRIMARY} />
                <Text style={[styles.mineralChipText, { color: PRIMARY }]}>
                  {lo ? item.mineralLo : item.mineralEn}
                </Text>
              </View>
              <Text style={[styles.itemConcession, { color: colors.textMuted }]} numberOfLines={1}>
                · {lo ? item.concessionLo : item.concessionEn}
              </Text>
            </View>
          </View>
          <Pressable hitSlop={8} onPress={() => openKebab(item)}>
            <Ionicons name="ellipsis-vertical" size={18} color={colors.textMuted} />
          </Pressable>
        </View>

        {/* Metrics row — primary + secondary side by side (per active tab) */}
        <View style={styles.metricsRow}>
          <View style={styles.metricCol}>
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
              {lo ? activeCfg.labels.primaryLo : activeCfg.labels.primaryEn}
            </Text>
            <Text style={[styles.metricValue, { color: colors.text }]}>{fmtNum(item.primary)}</Text>
            <Text style={[styles.metricUnit, { color: colors.textMuted }]}>
              {lo ? item.primaryUnitLo : item.primaryUnitEn}
            </Text>
          </View>
          <View style={[styles.metricDivider, { backgroundColor: colors.divider }]} />
          <View style={styles.metricCol}>
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
              {lo ? activeCfg.labels.secondaryLo : activeCfg.labels.secondaryEn}
            </Text>
            <Text style={[styles.metricValue, { color: "#0f766e" }]}>{fmtNum(item.secondary)}</Text>
            <Text style={[styles.metricUnit, { color: colors.textMuted }]} numberOfLines={1}>
              {lo ? item.subLo : item.subEn}
            </Text>
          </View>
        </View>

        {/* Progress: only when the tab measures against a plan/target */}
        {item.progressDen > 0 && (
          <View style={styles.progressBlock}>
            <View style={styles.progressLabelRow}>
              <Text style={[styles.progressLabel, { color: colors.textMuted }]}>
                {lo ? activeCfg.labels.progressLo : activeCfg.labels.progressEn}
              </Text>
              <Text style={[styles.progressLabel, { color: pct >= 100 ? "#dc2626" : "#059669", fontWeight: "700" }]}>
                {fmtNum(item.progressNum)} / {fmtNum(item.progressDen)} ({pct.toFixed(1)}%)
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)" }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(100, pct)}%`,
                    backgroundColor: pct >= 100 ? "#dc2626" : "#059669",
                  },
                ]}
              />
            </View>
          </View>
        )}

        {/* Footer: status + actions */}
        <View style={styles.itemFooter}>
          <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
            <Ionicons name={st.icon} size={12} color={st.color} />
            <Text style={[styles.statusPillText, { color: st.color }]}>
              {lo ? st.lo : st.en}
            </Text>
          </View>
          <Pressable
            onPress={() => { haptic(); setDetailItem(item); }}
            style={({ pressed }) => [
              styles.viewBtn,
              {
                backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)",
                opacity: pressed ? 0.7 : 1,
              },
            ]}
            hitSlop={4}
          >
            <Ionicons name="eye-outline" size={14} color={PRIMARY} />
            <Text style={[styles.viewBtnText, { color: PRIMARY }]}>
              {lo ? "ເບິ່ງ" : "View"}
            </Text>
          </Pressable>
        </View>
      </View>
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
            {lo ? "ໂຄຕ້າ ແລະ ການຈຳໜ່າຍ" : "Quota & Sales"}
          </Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
            {lo ? "ຈັດການໂຄຕ້າ ແລະ ຕິດຕາມການແຈ້ງຈຳໜ່າຍ" : "Quota management & sales tracking"}
          </Text>
        </View>
        <Pressable
          onPress={handleExport}
          style={[styles.iconBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)" }]}
          hitSlop={8}
        >
          <Ionicons name="download-outline" size={18} color={colors.text} />
        </Pressable>
      </View>

      {/* Sticky tabs */}
      <View style={styles.tabsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.tabsRow, { flexDirection: "row" }]}
        >
          {TABS.map((t) => {
            const active = t.id === activeTab;
            return (
              <Pressable
                key={t.id}
                onPress={() => { haptic(); setActiveTab(t.id); setFilterMineral("all"); }}
                style={({ pressed }) => [
                  styles.tabPill,
                  active
                    ? { backgroundColor: t.color, borderColor: t.color }
                    : {
                        backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
                        borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)",
                      },
                  pressed && !active && { opacity: 0.7 },
                ]}
              >
                <Ionicons
                  name={t.icon}
                  size={14}
                  color={active ? "#ffffff" : colors.textMuted}
                />
                <Text
                  style={[
                    styles.tabPillText,
                    { color: active ? "#ffffff" : colors.text, fontWeight: active ? "700" : "500" },
                  ]}
                >
                  {lo ? t.lo : t.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            {/* KPI grid 2x2 — per active tab */}
            <View style={styles.kpiGrid}>
              {kpiCards.map((k, i) => (
                <View
                  key={i}
                  style={[
                    styles.kpiCard,
                    {
                      backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
                      borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                    },
                  ]}
                >
                  <View style={[styles.kpiIcon, { backgroundColor: k.color + "18" }]}>
                    <Ionicons name={k.icon} size={16} color={k.color} />
                  </View>
                  <Text style={[styles.kpiLabel, { color: colors.textMuted }]} numberOfLines={1}>
                    {k.label}
                  </Text>
                  <Text style={[styles.kpiValue, { color: colors.text }]} numberOfLines={1}>
                    {k.value}
                  </Text>
                  <Text style={[styles.kpiUnit, { color: colors.textMuted }]} numberOfLines={1}>
                    {k.unit}
                  </Text>
                </View>
              ))}
            </View>

            {/* Search + filter chips */}
            <View
              style={[
                styles.searchBox,
                {
                  backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff",
                  borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                },
              ]}
            >
              <Ionicons name="search" size={15} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={lo ? "ຄົ້ນຫາບໍລິສັດ, ແຮ່, ສຳປະທານ..." : "Search company, mineral..."}
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
              />
              {search.length > 0 && (
                <Pressable onPress={() => setSearch("")} hitSlop={8}>
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                </Pressable>
              )}
            </View>

            <View style={styles.filterRow}>
              <Pressable
                onPress={() => { haptic(); setFilterSheet("mineral"); }}
                style={({ pressed }) => [
                  styles.filterChip,
                  filterMineral !== "all"
                    ? { backgroundColor: PRIMARY + "15", borderColor: PRIMARY }
                    : {
                        backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff",
                        borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                      },
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Ionicons name="diamond-outline" size={12} color={filterMineral !== "all" ? PRIMARY : colors.textMuted} />
                <Text
                  style={[styles.filterChipText, { color: filterMineral !== "all" ? PRIMARY : colors.text }]}
                  numberOfLines={1}
                >
                  {filterMineral === "all" ? (lo ? "ແຮ່ທາດ" : "Mineral") : filterMineral}
                </Text>
                <Ionicons name="chevron-down" size={11} color={filterMineral !== "all" ? PRIMARY : colors.textMuted} />
              </Pressable>
              <Pressable
                onPress={() => { haptic(); setFilterSheet("status"); }}
                style={({ pressed }) => [
                  styles.filterChip,
                  filterStatus !== "all"
                    ? { backgroundColor: PRIMARY + "15", borderColor: PRIMARY }
                    : {
                        backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff",
                        borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                      },
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Ionicons name="shield-checkmark-outline" size={12} color={filterStatus !== "all" ? PRIMARY : colors.textMuted} />
                <Text
                  style={[styles.filterChipText, { color: filterStatus !== "all" ? PRIMARY : colors.text }]}
                  numberOfLines={1}
                >
                  {filterStatus === "all"
                    ? (lo ? "ສະຖານະ" : "Status")
                    : (lo ? STATUS_CFG[filterStatus].lo : STATUS_CFG[filterStatus].en)}
                </Text>
                <Ionicons name="chevron-down" size={11} color={filterStatus !== "all" ? PRIMARY : colors.textMuted} />
              </Pressable>
              <Pressable
                onPress={() => { haptic(); setActionsOpen(true); }}
                style={({ pressed }) => [
                  styles.filterChip,
                  {
                    backgroundColor: PRIMARY,
                    borderColor: PRIMARY,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Ionicons name="apps" size={12} color="#ffffff" />
                <Text style={[styles.filterChipText, { color: "#ffffff", fontWeight: "700" }]}>
                  {lo ? "ການກະທຳ" : "Actions"}
                </Text>
              </Pressable>
            </View>

            {/* List section header */}
            <View style={styles.listHeader}>
              <Text style={[styles.listHeaderTitle, { color: colors.text }]}>
                {lo ? activeCfg.listLo : activeCfg.listEn}
              </Text>
              <Text style={[styles.listHeaderCount, { color: colors.textMuted }]}>
                {filtered.length} {lo ? "ລາຍການ" : "items"}
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          isFetching ? (
            <View style={styles.empty}>
              <ActivityIndicator size="small" color={PRIMARY} />
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                {lo ? "ກຳລັງໂຫຼດ..." : "Loading..."}
              </Text>
            </View>
          ) : (
            <View style={styles.empty}>
              <Ionicons name="document-text-outline" size={42} color={colors.textMuted} />
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                {lo ? "ບໍ່ມີລາຍການທີ່ກົງກັບການຄົ້ນຫາ" : "No matching items"}
              </Text>
            </View>
          )
        }
      />

      {/* FAB — Create new */}
      <Pressable
        onPress={() => { haptic(Haptics.ImpactFeedbackStyle.Medium); setCreateOpen(true); }}
        style={({ pressed }) => [
          styles.fab,
          {
            bottom: insets.bottom + 24,
            backgroundColor: PRIMARY,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
        hitSlop={8}
      >
        <Ionicons name="add" size={22} color="#ffffff" />
        <Text style={styles.fabText}>
          {lo ? "ສ້າງແຜນໃໝ່" : "Create"}
        </Text>
      </Pressable>

      {/* Detail sheet — all fields of the tapped row */}
      <Modal
        visible={detailItem !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailItem(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setDetailItem(null)} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: isDark ? "#0f172a" : "#ffffff", paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }]} />
          {detailItem && (() => {
            const st = STATUS_CFG[detailItem.status];
            return (
              <>
                <View style={styles.detailHeader}>
                  <Text style={[styles.sheetTitle, { color: colors.text, marginBottom: 0, flex: 1 }]} numberOfLines={2}>
                    {lo ? detailItem.companyLo : detailItem.companyEn}
                  </Text>
                  <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
                    <Ionicons name={st.icon} size={12} color={st.color} />
                    <Text style={[styles.statusPillText, { color: st.color }]}>
                      {lo ? st.lo : st.en}
                    </Text>
                  </View>
                </View>
                <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                  <InfoRow icon="pricetag-outline" label={lo ? "ລຳດັບ" : "Ref"} value={detailItem.id} colors={colors} />
                  <InfoRow icon="diamond-outline" label={lo ? "ແຮ່ທາດ" : "Mineral"} value={lo ? detailItem.mineralLo : detailItem.mineralEn} colors={colors} />
                  <InfoRow icon="map-outline" label={lo ? "ພື້ນທີ່ສຳປະທານ" : "Concession"} value={lo ? detailItem.concessionLo : detailItem.concessionEn} colors={colors} />
                  <InfoRow
                    icon="cube-outline"
                    label={lo ? activeCfg.labels.primaryLo : activeCfg.labels.primaryEn}
                    value={`${fmtNum(detailItem.primary)} ${lo ? detailItem.primaryUnitLo : detailItem.primaryUnitEn}`}
                    colors={colors}
                  />
                  <InfoRow
                    icon="layers-outline"
                    label={lo ? activeCfg.labels.secondaryLo : activeCfg.labels.secondaryEn}
                    value={fmtNum(detailItem.secondary)}
                    colors={colors}
                  />
                  <InfoRow icon="information-circle-outline" label={lo ? "ລາຍລະອຽດ" : "Detail"} value={lo ? detailItem.subLo : detailItem.subEn} colors={colors} />
                  {detailItem.progressDen > 0 && (
                    <InfoRow
                      icon="stats-chart-outline"
                      label={lo ? activeCfg.labels.progressLo : activeCfg.labels.progressEn}
                      value={`${fmtNum(detailItem.progressNum)} / ${fmtNum(detailItem.progressDen)} (${((detailItem.progressNum / detailItem.progressDen) * 100).toFixed(1)}%)`}
                      colors={colors}
                    />
                  )}
                  <InfoRow icon="shield-checkmark-outline" label={lo ? "ສະຖານະ" : "Status"} value={lo ? st.lo : st.en} colors={colors} />
                </ScrollView>
              </>
            );
          })()}
        </View>
      </Modal>

      {/* Create-plan form sheet → POST /api/quota-requests */}
      <Modal
        visible={createOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateOpen(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => { if (!submitting) setCreateOpen(false); }} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: isDark ? "#0f172a" : "#ffffff", paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }]} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>
            {lo ? "ສ້າງແຜນໂຄຕ້າໃໝ່" : "Create Quota Plan"}
          </Text>
          <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={[styles.formLabel, { color: colors.textMuted }]}>
              {lo ? "ລະຫັດໂຄງການສຳປະທານ *" : "Concession Project ID *"}
            </Text>
            <TextInput
              value={formConcessionId}
              onChangeText={setFormConcessionId}
              keyboardType="number-pad"
              placeholder={lo ? "ເຊັ່ນ 12" : "e.g. 12"}
              placeholderTextColor={colors.textMuted}
              style={[styles.formInput, { color: colors.text, backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#f8fafc", borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)" }]}
            />
            <Text style={[styles.formLabel, { color: colors.textMuted }]}>
              {lo ? "ປະເພດແຮ່ *" : "Mineral Type *"}
            </Text>
            <TextInput
              value={formMineral}
              onChangeText={setFormMineral}
              placeholder={lo ? "ເຊັ່ນ ຄຳ, ທອງແດງ" : "e.g. Gold, Copper"}
              placeholderTextColor={colors.textMuted}
              style={[styles.formInput, { color: colors.text, backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#f8fafc", borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)" }]}
            />
            <Text style={[styles.formLabel, { color: colors.textMuted }]}>
              {lo ? "ປີ *" : "Year *"}
            </Text>
            <TextInput
              value={formYear}
              onChangeText={setFormYear}
              keyboardType="number-pad"
              placeholder="2026"
              placeholderTextColor={colors.textMuted}
              style={[styles.formInput, { color: colors.text, backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#f8fafc", borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)" }]}
            />
            <Text style={[styles.formLabel, { color: colors.textMuted }]}>
              {lo ? "ຈຳນວນແຜນ (ໂຕນ) *" : "Plan Amount (ton) *"}
            </Text>
            <TextInput
              value={formPlanAmount}
              onChangeText={setFormPlanAmount}
              keyboardType="numeric"
              placeholder={lo ? "ເຊັ່ນ 1000" : "e.g. 1000"}
              placeholderTextColor={colors.textMuted}
              style={[styles.formInput, { color: colors.text, backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#f8fafc", borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)" }]}
            />
            <Text style={[styles.formLabel, { color: colors.textMuted }]}>
              {lo ? "ໝາຍເຫດ" : "Note"}
            </Text>
            <TextInput
              value={formNote}
              onChangeText={setFormNote}
              placeholder={lo ? "ໝາຍເຫດ (ບໍ່ບັງຄັບ)" : "Optional note"}
              placeholderTextColor={colors.textMuted}
              multiline
              style={[styles.formInput, { color: colors.text, height: 72, textAlignVertical: "top", backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#f8fafc", borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)" }]}
            />
          </ScrollView>
          {!isValid && !submitting ? (
            <View style={styles.submitHint}>
              <Ionicons name="alert-circle" size={16} color="#d97706" />
              <Text style={styles.submitHintText}>
                {lo
                  ? "ກະລຸນາປ້ອນ ລະຫັດໂຄງການສຳປະທານ, ປະເພດແຮ່ ແລະ ຈຳນວນແຜນ ໃຫ້ຄົບ"
                  : "Enter concession project ID, mineral type and plan amount"}
              </Text>
            </View>
          ) : null}
          <Pressable
            onPress={handleCreate}
            disabled={!isValid || submitting}
            style={({ pressed }) => [
              styles.submitBtn,
              { backgroundColor: PRIMARY, opacity: !isValid || submitting ? 0.5 : pressed ? 0.9 : 1 },
            ]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={18} color="#ffffff" />
                <Text style={styles.submitBtnText}>{lo ? "ບັນທຶກ" : "Submit"}</Text>
              </>
            )}
          </Pressable>
        </View>
      </Modal>

      {/* Actions sheet (AI / Workflow / Track & Assign) */}
      <Modal
        visible={actionsOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setActionsOpen(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setActionsOpen(false)} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: isDark ? "#0f172a" : "#ffffff", paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }]} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>
            {lo ? "ການກະທຳ" : "Actions"}
          </Text>
          {([
            { icon: "sparkles" as const,   kind: "ai" as const,       lo: "AI ກວດສອບ",      en: "AI Audit",         color: "#0f766e" },
            { icon: "git-branch" as const, kind: "workflow" as const, lo: "Workflow",        en: "Workflow",         color: "#0891b2" },
            { icon: "people" as const,     kind: "assign" as const,   lo: "ຕິດຕາມ & ມອບໝາຍ", en: "Track & Assign", color: "#059669" },
          ]).map((a, i) => (
            <Pressable
              key={i}
              onPress={() => {
                haptic();
                setActionsOpen(false);
                if (a.kind === "workflow") router.push("/approvals" as any);
                else if (a.kind === "ai") router.push({ pathname: "/chatbot", params: { seed: lo ? "ຊ່ວຍກວດສອບແຜນໂຄຕ້າ ແລະ ການຂາຍແຮ່ ໃນລະບົບ ວ່າມີປະລິມານ ຫຼື ຂໍ້ມູນທີ່ຜິດປົກກະຕິບໍ່?" : "Please audit the quota and sales plans for anomalies — unusual volumes or data." } } as any);
                else setAssignOpen(true);
              }}
              style={({ pressed }) => [
                styles.sheetRow,
                {
                  borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                  backgroundColor: pressed ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)") : "transparent",
                },
              ]}
            >
              <View style={[styles.sheetRowIcon, { backgroundColor: a.color + "18" }]}>
                <Ionicons name={a.icon} size={20} color={a.color} />
              </View>
              <Text style={[styles.sheetRowText, { color: colors.text }]}>
                {lo ? a.lo : a.en}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      </Modal>

      <AssignTaskModal
        visible={assignOpen}
        onClose={() => setAssignOpen(false)}
        sourceModule="quota-sales"
        defaultTitle={lo ? "ກວດສອບແຜນໂຄຕ້າ ແລະ ການຂາຍ" : "Review quota / sales plan"}
      />

      {/* Filter picker sheet — Mineral / Status */}
      <Modal
        visible={filterSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheet(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setFilterSheet(null)} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: isDark ? "#0f172a" : "#ffffff", paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }]} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>
            {filterSheet === "mineral"
              ? (lo ? "ເລືອກແຮ່ທາດ" : "Select Mineral")
              : (lo ? "ເລືອກສະຖານະ" : "Select Status")}
          </Text>
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {(() => {
              const isMineral = filterSheet === "mineral";
              const current: string = isMineral ? filterMineral : filterStatus;
              const options: { value: string; label: string }[] = isMineral
                ? [
                    { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                    ...mineralOptions.map((m) => ({ value: m, label: m })),
                  ]
                : [
                    { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                    { value: "approved", label: lo ? STATUS_CFG.approved.lo : STATUS_CFG.approved.en },
                    { value: "pending", label: lo ? STATUS_CFG.pending.lo : STATUS_CFG.pending.en },
                    { value: "rejected", label: lo ? STATUS_CFG.rejected.lo : STATUS_CFG.rejected.en },
                  ];
              return options.map((opt) => {
                const selected = current === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptic();
                      if (isMineral) setFilterMineral(opt.value);
                      else setFilterStatus(opt.value as "all" | ItemStatus);
                      setFilterSheet(null);
                    }}
                    style={({ pressed }) => [
                      styles.sheetRow,
                      {
                        borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                        backgroundColor: selected
                          ? PRIMARY + "12"
                          : pressed
                            ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)")
                            : "transparent",
                      },
                    ]}
                  >
                    <Text style={[styles.sheetRowText, { color: selected ? PRIMARY : colors.text }]}>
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

// A labeled row inside the detail bottom-sheet (same visual language as the
// sibling requests.tsx DetailSheet InfoRow).
function InfoRow({ icon, label, value, colors }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; colors: any }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={14} color={colors.textMuted} />
      <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: H_PAD,
    paddingBottom: 12,
    gap: 10,
  },
  backBtn: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  iconBtn:  { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "800" },
  headerSub: { fontSize: 11, marginTop: 2 },

  // Tabs
  tabsWrap: { paddingBottom: 12 },
  tabsRow: { paddingHorizontal: H_PAD, gap: 8, alignItems: "center" },
  tabPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  tabPillText: { fontSize: 12 },
  tabBadge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 8, minWidth: 22, alignItems: "center" },
  tabBadgeText: { color: "#ffffff", fontSize: 9, fontWeight: "800" },

  // KPI grid
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  kpiCard: {
    width: "48%",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  kpiIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  kpiLabel: { fontSize: 10, fontWeight: "500" },
  kpiValue: { fontSize: 17, fontWeight: "800", letterSpacing: -0.4 },
  kpiUnit:  { fontSize: 10 },

  // Search & filters
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 12, padding: 0 },
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
  },
  filterChipText: { fontSize: 11, fontWeight: "700" },
  actionsBadge: { backgroundColor: "rgba(255,255,255,0.25)", borderRadius: 8, paddingHorizontal: 5, minWidth: 16, alignItems: "center" },
  actionsBadgeText: { color: "#ffffff", fontSize: 9, fontWeight: "800" },

  // List section header
  listHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  listHeaderTitle: { fontSize: 13, fontWeight: "800", flex: 1 },
  listHeaderCount: { fontSize: 11, fontWeight: "600" },

  // Item card
  itemCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
    gap: 12,
  },
  itemTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  itemIndex: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  itemIndexText: { fontSize: 11, fontWeight: "800" },
  itemTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  itemCompany: { fontSize: 13, fontWeight: "700", flex: 1 },
  newBadge: { backgroundColor: "rgba(16,185,129,0.15)", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  newBadgeText: { color: "#10b981", fontSize: 9, fontWeight: "800" },
  itemSubRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  mineralChip: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  mineralChipText: { fontSize: 10, fontWeight: "700" },
  itemConcession: { fontSize: 10, flex: 1 },

  // Metrics
  metricsRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  metricCol: { flex: 1, gap: 2 },
  metricLabel: { fontSize: 10, fontWeight: "500" },
  metricValue: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  metricUnit: { fontSize: 9 },
  metricDivider: { width: 1, height: 36 },

  // Progress
  progressBlock: { gap: 6 },
  progressLabelRow: { flexDirection: "row", justifyContent: "space-between" },
  progressLabel: { fontSize: 10 },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },

  // Footer
  itemFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusPillText: { fontSize: 10, fontWeight: "700" },
  viewBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  viewBtnText: { fontSize: 11, fontWeight: "700" },

  // Empty
  empty: { alignItems: "center", paddingVertical: 40, gap: 8 },
  emptyText: { fontSize: 12 },

  // FAB
  fab: {
    position: "absolute",
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    height: 48,
    borderRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 6,
  },
  fabText: { color: "#ffffff", fontSize: 13, fontWeight: "800" },

  // Actions sheet
  sheetBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  sheetTitle: { fontSize: 16, fontWeight: "800", marginBottom: 12 },
  sheetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  sheetRowIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  sheetRowText: { fontSize: 14, fontWeight: "700", flex: 1 },
  sheetRowBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, minWidth: 22, alignItems: "center" },
  sheetRowBadgeText: { color: "#ffffff", fontSize: 10, fontWeight: "800" },

  // Detail sheet
  detailHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(127,127,127,0.15)" },
  infoLabel: { fontSize: 12, width: 110 },
  infoValue: { fontSize: 13, fontWeight: "600", flex: 1, textAlign: "right" },

  // Create form
  formLabel: { fontSize: 11, fontWeight: "600", marginBottom: 6, marginTop: 10 },
  formInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 48,
    borderRadius: 12,
    marginTop: 16,
  },
  submitBtnText: { color: "#ffffff", fontSize: 14, fontWeight: "800" },
  submitHint: { flexDirection: "row", alignItems: "flex-start", gap: 6, paddingVertical: 2 },
  submitHintText: { flex: 1, color: "#d97706", fontSize: 12, fontWeight: "700", lineHeight: 17 },
});

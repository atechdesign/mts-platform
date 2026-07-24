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
  Share,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import AssignTaskModal from "@/components/AssignTaskModal";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useFeedback } from "@/lib/feedback-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { apiRequest } from "@/lib/query-client";
import { shareCsv, CsvColumn } from "@/lib/exportCsv";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const H_PAD = 16;

// ─── Types ─────────────────────────────────────────────────────────────────

type MoveStatus =
  | "draft"             // ແບບຮ່າງ
  | "pending_approval"  // ລໍຖ້າອະນຸມັດການເຄື່ອນຍ້າຍແຮ່ທາດ
  | "pending_cert"      // ລໍຖ້າອອກໃບຢັ້ງຢືນ
  | "cert_issued"       // ອອກໃບຢັ້ງຢືນ
  | "in_transit"        // ກຳລັງເຄື່ອນຍ້າຍ
  | "completed"         // ສົ່ງຮອດປາຍທາງ
  | "rejected"          // ຖືກປະຕິເສດ
  | "cancelled";        // ຍົກເລີກ

interface MoveItem {
  id: string;
  index: number;
  ref: string;             // MM-2026-XXX
  obligationRef: string;   // 00002/26-MTS-TAX/CER
  certRef: string;         // 00001/26-MTS-SPD/MOV
  mtsRef: string;          // #MTS-XXXXX
  companyLo: string;
  companyEn: string;
  mineralLo: string;
  mineralEn: string;
  volume: number;          // tons
  maxQuota: number;        // tons
  isMax: boolean;          // is at max quota
  originLo: string;
  originEn: string;
  destinationLo: string;
  destinationEn: string;
  vehiclePlate: string;
  driverLo: string;
  driverEn: string;
  date: string;
  status: MoveStatus;
  isNew?: boolean;
}

const STATUS_CFG: Record<MoveStatus, { lo: string; en: string; color: string; bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  draft:            { lo: "ແບບຮ່າງ",                               en: "Draft",            color: "#64748b", bg: "rgba(100,116,139,0.12)", icon: "document-outline" },
  pending_approval: { lo: "ລໍຖ້າອະນຸມັດ",                           en: "Pending Approval", color: "#d97706", bg: "rgba(217,119,6,0.12)",   icon: "time-outline" },
  pending_cert:     { lo: "ລໍຖ້າອອກໃບຢັ້ງຢືນ",                      en: "Pending Cert",     color: "#0284c7", bg: "rgba(2,132,199,0.12)",   icon: "document-text-outline" },
  cert_issued:      { lo: "ອອກໃບຢັ້ງຢືນ",                            en: "Cert Issued",      color: "#059669", bg: "rgba(5,150,105,0.12)",   icon: "ribbon" },
  in_transit:       { lo: "ກຳລັງເຄື່ອນຍ້າຍ",                         en: "In Transit",       color: "#0f766e", bg: "rgba(15,118,110,0.12)",  icon: "navigate" },
  completed:        { lo: "ສົ່ງຮອດປາຍທາງ",                          en: "Completed",        color: "#059669", bg: "rgba(5,150,105,0.12)",   icon: "checkmark-circle" },
  rejected:         { lo: "ຖືກປະຕິເສດ",                              en: "Rejected",         color: "#dc2626", bg: "rgba(220,38,38,0.12)",   icon: "close-circle" },
  cancelled:        { lo: "ຍົກເລີກ",                                   en: "Cancelled",        color: "#64748b", bg: "rgba(100,116,139,0.12)", icon: "ban" },
};

// /api/movement-requests statuses are draft | pending_payment_verify | approved
// | issued | rejected | cancelled — most of which are NOT keys above. Collapse
// them to the UI buckets so STATUS_CFG[status] is always defined (an unknown
// key would make the lookup undefined and crash the card on `st.color`).
function normalizeMoveStatus(raw: unknown): MoveStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s === "issued" || s === "cert_issued") return "cert_issued";
  if (s === "approved") return "pending_cert";
  if (s === "pending_cert") return "pending_cert";
  if (s === "in_transit" || s.includes("transit")) return "in_transit";
  if (s === "completed" || s === "done" || s === "delivered") return "completed";
  if (s.includes("reject")) return "rejected";
  if (s.includes("cancel")) return "cancelled";
  if (s.includes("pending") || s.includes("verify") || s === "pending_approval" || s === "submitted") return "pending_approval";
  // draft | unknown
  return "draft";
}

const toNum = (v: unknown): number => {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const n = Number(String(v ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

// KPIs match desktop summary band (5 cards) plus a Total card.
type KpiKey = "all" | "draft" | "pending_approval" | "pending_cert" | "cert_issued";
const KPI: Array<{ id: KpiKey; lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string; bg: string }> = [
  { id: "all",              lo: "ການຮ້ອງທັງໝົດ",         en: "Total",            icon: "albums-outline",        color: "#0035bd", bg: "rgba(0,53,189,0.10)" },
  { id: "draft",            lo: "ແບບຮ່າງ",                en: "Draft",            icon: "document-outline",      color: "#64748b", bg: "rgba(100,116,139,0.12)" },
  { id: "pending_approval", lo: "ລໍຖ້າອະນຸມັດ",           en: "Pending Approval", icon: "time-outline",          color: "#d97706", bg: "rgba(217,119,6,0.12)" },
  { id: "pending_cert",     lo: "ລໍຖ້າອອກໃບຢັ້ງຢືນ",      en: "Pending Cert",     icon: "document-text-outline", color: "#0284c7", bg: "rgba(2,132,199,0.12)" },
  { id: "cert_issued",      lo: "ອອກໃບຢັ້ງຢືນ",            en: "Cert Issued",      icon: "ribbon-outline",        color: "#059669", bg: "rgba(5,150,105,0.12)" },
];

const fmtNum = (n: number) => n.toLocaleString("en-US");

const haptic = (s?: Haptics.ImpactFeedbackStyle) => {
  if (Platform.OS !== "web") Haptics.impactAsync(s || Haptics.ImpactFeedbackStyle.Light);
};

// Date-range presets for the "ຊ່ວງວັນທີ" chip — no calendar library, just
// buckets computed against `new Date()` at filter time.
type DateRangeKey = "all" | "month" | "quarter" | "year" | "last30";
const DATE_RANGE_OPTS: Array<{ value: DateRangeKey; lo: string; en: string }> = [
  { value: "all",     lo: "ທັງໝົດ",        en: "All" },
  { value: "month",   lo: "ເດືອນນີ້",       en: "This month" },
  { value: "quarter", lo: "ໄຕມາດນີ້",       en: "This quarter" },
  { value: "year",    lo: "ປີນີ້",           en: "This year" },
  { value: "last30",  lo: "30 ວັນຜ່ານມາ",   en: "Last 30 days" },
];

// Parse the row's date field. `item.date` is an ISO `YYYY-MM-DD` slice, but be
// defensive: accept day-first `DD/MM/YYYY` too and reject anything unparseable
// (returns null so those rows never pass a date filter unless it's "all").
function parseRowDate(raw: string): Date | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  // day-first DD/MM/YYYY
  const dm = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dm) {
    const day = Number(dm[1]), mon = Number(dm[2]), yr = Number(dm[3]);
    const d = new Date(yr, mon - 1, day);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  // ISO YYYY-MM-DD (optionally with time)
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

// True when `raw` falls inside the selected preset relative to today.
function inDateRange(raw: string, key: DateRangeKey): boolean {
  if (key === "all") return true;
  const d = parseRowDate(raw);
  if (!d) return false;
  const now = new Date();
  if (key === "month") {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }
  if (key === "quarter") {
    const q = Math.floor(now.getMonth() / 3);
    return d.getFullYear() === now.getFullYear() && Math.floor(d.getMonth() / 3) === q;
  }
  if (key === "year") {
    return d.getFullYear() === now.getFullYear();
  }
  if (key === "last30") {
    const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30);
    return d.getTime() >= cutoff.getTime();
  }
  return true;
}

// ─── Screen ──────────────────────────────────────────────────────────────

export default function MineralMovementScreen() {
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { toast } = useFeedback();
  const lo = language === "lo";

  const [activeKpi, setActiveKpi] = useState<KpiKey>("all");
  const [search, setSearch] = useState("");
  const [filterMineral, setFilterMineral] = useState<"all" | string>("all");
  const [filterCompany, setFilterCompany] = useState<"all" | string>("all");
  const [filterDateRange, setFilterDateRange] = useState<DateRangeKey>("all");
  const [sortDesc, setSortDesc] = useState(true); // newest first
  const [actionsOpen, setActionsOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  // Create-form modal (opened from the CreateSheet "Create Draft" row).
  const [createFormOpen, setCreateFormOpen] = useState(false);
  // Row detail bottom-sheet (null = closed).
  const [detailItem, setDetailItem] = useState<MoveItem | null>(null);
  // Which filter picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "mineral" | "company" | "date">(null);

  const queryClient = useQueryClient();

  // /api/movement-requests returns a paginated CRUD envelope. Real data only;
  // an empty table renders the empty-state below.
  const { data: movementRaw, refetch } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/movement-requests"],
  });
  const ITEMS: MoveItem[] = useMemo(() => {
    const rows = Array.isArray(movementRaw) ? movementRaw : (movementRaw?.data ?? []);
    return rows.map((r: any, i: number): MoveItem => ({
      id: String(r.id ?? i),
      index: i + 1,
      // /api/movement-requests (mapMovementRequest) returns camelCase:
      //   certNumber, company, companyEn, mineral, mineralEn, requestedTons,
      //   maxQuotaTons, origin, destination, plate, driver, createdAt, status.
      ref: r.certNumber ?? r.ref ?? `MM-${String(r.id ?? i).slice(-4)}`,
      obligationRef: r.calcRefId ?? r.obligation_ref ?? "—",
      certRef: r.certNumber ?? r.cert_ref ?? "—",
      mtsRef: String(r.id ?? "—"),
      companyLo: r.company ?? r.company_name ?? "",
      companyEn: r.companyEn ?? r.company ?? "",
      mineralLo: r.mineral ?? r.mineral_type ?? "",
      mineralEn: r.mineralEn ?? r.mineral ?? "",
      volume: toNum(r.requestedTons ?? r.qty ?? r.volume),
      maxQuota: toNum(r.maxQuotaTons ?? r.max_quota),
      isMax: false,
      originLo: r.origin ?? "",
      originEn: r.origin ?? "",
      destinationLo: r.destination ?? "",
      destinationEn: r.destination ?? "",
      vehiclePlate: r.plate ?? "—",
      driverLo: r.driver ?? "—",
      driverEn: r.driver ?? "—",
      date: (r.createdAt ?? r.createdDate ?? r.created_at)?.slice(0, 10) ?? "",
      status: normalizeMoveStatus(r.status),
    }));
  }, [movementRaw]);

  // KPI counts derived from dataset.
  const counts = useMemo(() => {
    return {
      all: ITEMS.length,
      draft: ITEMS.filter((x) => x.status === "draft").length,
      pending_approval: ITEMS.filter((x) => x.status === "pending_approval").length,
      pending_cert: ITEMS.filter((x) => x.status === "pending_cert").length,
      cert_issued: ITEMS.filter((x) => x.status === "cert_issued").length,
    } as Record<KpiKey, number>;
  }, [ITEMS]);

  // Headline metric — total tonnage in motion / approved.
  const totalActiveTons = useMemo(
    () => ITEMS.filter((x) => x.status === "in_transit" || x.status === "cert_issued").reduce((s, x) => s + x.volume, 0),
    [ITEMS]
  );
  const inTransitCount = useMemo(
    () => ITEMS.filter((x) => x.status === "in_transit" || x.status === "cert_issued").length,
    [ITEMS]
  );

  // Distinct minerals / companies present in the dataset — feed the picker
  // sheets so options match what's actually on screen (sorted, no blanks).
  const mineralOptions = useMemo(
    () => Array.from(new Set(ITEMS.map((x) => x.mineralLo).filter(Boolean))).sort(),
    [ITEMS]
  );
  const companyOptions = useMemo(
    () => Array.from(new Set(ITEMS.map((x) => x.companyLo).filter(Boolean))).sort(),
    [ITEMS]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = ITEMS.filter((x) => {
      const matchSearch =
        !q ||
        x.companyLo.toLowerCase().includes(q) ||
        x.companyEn.toLowerCase().includes(q) ||
        x.ref.toLowerCase().includes(q) ||
        x.vehiclePlate.toLowerCase().includes(q) ||
        x.mtsRef.toLowerCase().includes(q);
      const matchKpi = activeKpi === "all" || x.status === (activeKpi as MoveStatus);
      const matchMineral = filterMineral === "all" || x.mineralLo === filterMineral;
      const matchCompany = filterCompany === "all" || x.companyLo === filterCompany;
      const matchDate = inDateRange(x.date, filterDateRange);
      return matchSearch && matchKpi && matchMineral && matchCompany && matchDate;
    });
    // Sort by date (newest/oldest first). Rows with an unparseable date sink
    // to the bottom so the toggle stays predictable.
    return rows.sort((a, b) => {
      const da = parseRowDate(a.date)?.getTime() ?? -Infinity;
      const db = parseRowDate(b.date)?.getTime() ?? -Infinity;
      return sortDesc ? db - da : da - db;
    });
  }, [ITEMS, search, activeKpi, filterMineral, filterCompany, filterDateRange, sortDesc]);

  // CSV columns — shared by the header export (all filtered rows) and the
  // kebab "Export" action (a single row). Bilingual header labels.
  const csvColumns: CsvColumn<MoveItem>[] = useMemo(
    () => [
      { label: lo ? "ລະຫັດ" : "Cert/Ref", value: (r) => r.ref },
      { label: lo ? "ບໍລິສັດ" : "Company", value: (r) => (lo ? r.companyLo : r.companyEn) },
      { label: lo ? "ແຮ່ທາດ" : "Mineral", value: (r) => (lo ? r.mineralLo : r.mineralEn) },
      { label: lo ? "ປະລິມານ (ໂຕນ)" : "Requested Tons", value: (r) => r.volume },
      { label: lo ? "ຕົ້ນທາງ" : "Origin", value: (r) => (lo ? r.originLo : r.originEn) },
      { label: lo ? "ປາຍທາງ" : "Destination", value: (r) => (lo ? r.destinationLo : r.destinationEn) },
      { label: lo ? "ສະຖານະ" : "Status", value: (r) => (lo ? STATUS_CFG[r.status].lo : STATUS_CFG[r.status].en) },
    ],
    [lo]
  );

  // Header download → share the currently-filtered rows as CSV.
  const handleExportAll = async () => {
    haptic();
    if (filtered.length === 0) {
      toast(lo ? "ບໍ່ມີລາຍການໃຫ້ສົ່ງອອກ" : "There are no rows to export.", "warning");
      return;
    }
    await shareCsv(lo ? "ການເຄື່ອນຍ້າຍແຮ່ທາດ" : "Mineral Movement", csvColumns, filtered);
  };

  // Kebab / row action menu — View / Share / Export a single row.
  const openRowMenu = (item: MoveItem) => {
    haptic();
    const company = lo ? item.companyLo : item.companyEn;
    const mineral = lo ? item.mineralLo : item.mineralEn;
    Alert.alert(item.ref, `${company} · ${mineral}`, [
      { text: lo ? "ເບິ່ງລາຍລະອຽດ" : "View", onPress: () => setDetailItem(item) },
      {
        text: lo ? "ແຊ" : "Share",
        onPress: () => { Share.share({ message: `${item.ref} · ${mineral} · ${company}` }).catch(() => {}); },
      },
      {
        text: lo ? "ສົ່ງອອກ CSV" : "Export",
        onPress: () => { shareCsv(item.ref, csvColumns, [item]).catch(() => {}); },
      },
      { text: lo ? "ຍົກເລີກ" : "Cancel", style: "cancel" },
    ]);
  };

  const renderItem = ({ item }: { item: MoveItem }) => {
    const st = STATUS_CFG[item.status] ?? STATUS_CFG.draft;
    const usedPct = item.maxQuota > 0 ? Math.min(100, (item.volume / item.maxQuota) * 100) : 0;
    const hasVehicle = item.vehiclePlate !== "—";
    const hasDriver = item.driverLo !== "—";

    return (
      <Pressable
        onPress={() => { haptic(); setDetailItem(item); }}
        style={({ pressed }) => [
          styles.itemCard,
          {
            backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff",
            borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
            opacity: pressed ? 0.95 : 1,
          },
        ]}
      >
        {/* Header row — index, MM ref, NEW badge, menu */}
        <View style={styles.itemTopRow}>
          <View style={[styles.itemIndex, { backgroundColor: PRIMARY + "15" }]}>
            <Text style={[styles.itemIndexText, { color: PRIMARY }]}>{item.index}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.refRow}>
              <Text style={[styles.refText, { color: PRIMARY }]} numberOfLines={1}>{item.ref}</Text>
              {item.isNew && (
                <View style={styles.newBadge}>
                  <Text style={styles.newBadgeText}>NEW</Text>
                </View>
              )}
            </View>
            <Text style={[styles.refSub, { color: colors.textMuted }]} numberOfLines={1}>
              {item.mtsRef !== "—" ? item.mtsRef : (lo ? "ບໍ່ມີ MTS Ref" : "No MTS Ref")}
            </Text>
          </View>
          <Pressable hitSlop={8} onPress={() => openRowMenu(item)}>
            <Ionicons name="ellipsis-vertical" size={18} color={colors.textMuted} />
          </Pressable>
        </View>

        {/* Company + mineral */}
        <View style={styles.companyBlock}>
          <View style={[styles.companyIcon, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,53,189,0.06)" }]}>
            <Ionicons name="business-outline" size={14} color={PRIMARY} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.companyName, { color: colors.text }]} numberOfLines={1}>
              {lo ? item.companyLo : item.companyEn}
            </Text>
            <View style={[styles.mineralChip, { backgroundColor: PRIMARY + "10", marginTop: 4 }]}>
              <Ionicons name="diamond" size={9} color={PRIMARY} />
              <Text style={[styles.mineralChipText, { color: PRIMARY }]}>
                {lo ? item.mineralLo : item.mineralEn}
              </Text>
            </View>
          </View>
        </View>

        {/* Route — origin → destination */}
        <View
          style={[
            styles.routeBox,
            {
              backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "#f8fafc",
              borderColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
            },
          ]}
        >
          <View style={styles.routeCol}>
            <View style={styles.routePinRow}>
              <View style={[styles.routePin, { backgroundColor: "rgba(2,132,199,0.15)" }]}>
                <Ionicons name="location" size={11} color="#0284c7" />
              </View>
              <Text style={[styles.routeLabel, { color: colors.textMuted }]}>
                {lo ? "ຕົ້ນທາງ" : "Origin"}
              </Text>
            </View>
            <Text style={[styles.routeText, { color: colors.text }]} numberOfLines={1}>
              {lo ? item.originLo : item.originEn}
            </Text>
          </View>

          <View style={styles.routeArrow}>
            <View style={[styles.dashLine, { borderColor: colors.divider }]} />
            <View style={[styles.routeArrowIcon, { backgroundColor: PRIMARY }]}>
              <Ionicons name="arrow-forward" size={12} color="#ffffff" />
            </View>
            <View style={[styles.dashLine, { borderColor: colors.divider }]} />
          </View>

          <View style={[styles.routeCol, { alignItems: "flex-end" }]}>
            <View style={styles.routePinRow}>
              <Text style={[styles.routeLabel, { color: colors.textMuted }]}>
                {lo ? "ປາຍທາງ" : "Destination"}
              </Text>
              <View style={[styles.routePin, { backgroundColor: "rgba(220,38,38,0.15)" }]}>
                <Ionicons name="flag" size={10} color="#dc2626" />
              </View>
            </View>
            <Text style={[styles.routeText, { color: colors.text, textAlign: "right" }]} numberOfLines={1}>
              {lo ? item.destinationLo : item.destinationEn}
            </Text>
          </View>
        </View>

        {/* Volume / quota progress */}
        <View style={styles.progressBlock}>
          <View style={styles.progressLabelRow}>
            <Text style={[styles.progressLabel, { color: colors.textMuted }]}>
              {lo ? "ປະລິມານ / Max Quota" : "Volume / Max Quota"}
            </Text>
            <Text style={[styles.progressValue, { color: item.isMax ? "#dc2626" : "#059669" }]}>
              {fmtNum(item.volume)} / {fmtNum(item.maxQuota)} {lo ? "ໂຕນ" : "tons"}
              {item.isMax && (
                <Text style={[styles.maxTag, { color: "#dc2626" }]}>{"  "}MAX</Text>
              )}
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)" }]}>
            <View style={[styles.progressFill, { width: `${usedPct}%`, backgroundColor: item.isMax ? "#dc2626" : "#059669" }]} />
          </View>
        </View>

        {/* Vehicle row */}
        <View style={styles.vehicleRow}>
          <View style={[styles.vehicleChip, { backgroundColor: hasVehicle ? "rgba(15,118,110,0.1)" : (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)") }]}>
            <Ionicons name="car-sport-outline" size={12} color={hasVehicle ? "#0f766e" : colors.textMuted} />
            <Text style={[styles.vehicleChipText, { color: hasVehicle ? "#0f766e" : colors.textMuted }]}>
              {hasVehicle ? item.vehiclePlate : (lo ? "ຍັງບໍ່ມີ" : "Not assigned")}
            </Text>
          </View>
          {hasDriver && (
            <View style={[styles.vehicleChip, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }]}>
              <Ionicons name="person-outline" size={12} color={colors.textMuted} />
              <Text style={[styles.vehicleChipText, { color: colors.text }]} numberOfLines={1}>
                {lo ? item.driverLo : item.driverEn}
              </Text>
            </View>
          )}
        </View>

        {/* Footer — status, date, view */}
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
              <Text style={[styles.dateChipText, { color: colors.textMuted }]}>{item.date}</Text>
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
            {lo ? "ການເຄື່ອນຍ້າຍແຮ່ທາດ" : "Mineral Movement"}
          </Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
            {lo ? "ຄຸ້ມຄອງ ແລະ ຕິດຕາມການຂໍອະນຸຍາດເຄື່ອນຍ້າຍ" : "Manage & track movement permits"}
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
            {/* Hero band — total tons in motion */}
            <View style={[styles.heroCard, { backgroundColor: PRIMARY }]}>
              <View style={styles.heroLeft}>
                <Text style={styles.heroLabel}>
                  {lo ? "ປະລິມານທີ່ກຳລັງເຄື່ອນຍ້າຍ" : "Tonnage In Motion"}
                </Text>
                <View style={styles.heroValueRow}>
                  <Text style={styles.heroValue}>{fmtNum(totalActiveTons)}</Text>
                  <Text style={styles.heroUnit}>{lo ? "ໂຕນ" : "tons"}</Text>
                </View>
                <Text style={styles.heroMeta}>
                  {lo
                    ? `${fmtNum(inTransitCount)} ລາຍການ · ${fmtNum(counts.pending_approval)} ລໍຖ້າອະນຸມັດ`
                    : `${fmtNum(inTransitCount)} active · ${fmtNum(counts.pending_approval)} pending approval`}
                </Text>
              </View>
              <View style={styles.heroIcon}>
                <Ionicons name="navigate" size={28} color="#ffffff" />
              </View>
            </View>

            {/* KPI grid — 5 cards. Use a 3-then-2 layout (3 columns, second
                row shows 2 wider cards) so the most-used filters get more
                tap area on mobile. */}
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
                    <Text style={[styles.kpiCount, { color: active ? "#ffffff" : colors.text }]}>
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

            {/* Search */}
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
                placeholder={lo ? "ຄົ້ນຫາລະຫັດ, ບໍລິສັດ, ທະບຽນລົດ..." : "Search code, company, vehicle..."}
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

            {/* Filter chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.chipRow, { flexDirection: "row" }]}
            >
              <Chip
                lo={lo}
                colors={colors}
                isDark={isDark}
                icon="calendar-outline"
                labelLo="ຊ່ວງວັນທີ"
                labelEn="Date Range"
                value={
                  filterDateRange === "all"
                    ? null
                    : (() => {
                        const opt = DATE_RANGE_OPTS.find((o) => o.value === filterDateRange);
                        return opt ? (lo ? opt.lo : opt.en) : null;
                      })()
                }
                onPress={() => { haptic(); setFilterSheet("date"); }}
              />
              <Chip
                lo={lo}
                colors={colors}
                isDark={isDark}
                icon="business-outline"
                labelLo="ທຸກບໍລິສັດ"
                labelEn="All Companies"
                value={filterCompany === "all" ? null : filterCompany}
                onPress={() => { haptic(); setFilterSheet("company"); }}
              />
              <Chip
                lo={lo}
                colors={colors}
                isDark={isDark}
                icon="diamond-outline"
                labelLo="ທຸກແຮ່ທາດ"
                labelEn="All Minerals"
                value={filterMineral === "all" ? null : filterMineral}
                onPress={() => { haptic(); setFilterSheet("mineral"); }}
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

            {/* List header */}
            <View style={styles.listHeaderRow}>
              <Text style={[styles.listHeaderTitle, { color: colors.text }]}>
                {lo ? "ລາຍການເຄື່ອນຍ້າຍ" : "Movement Requests"}
                <Text style={[styles.listHeaderCount, { color: colors.textMuted }]}>
                  {"  "}({filtered.length})
                </Text>
              </Text>
              <Pressable
                onPress={() => { haptic(); setSortDesc((v) => !v); }}
                hitSlop={6}
                style={styles.sortBtn}
              >
                <Ionicons name="swap-vertical" size={14} color={colors.textMuted} />
                <Text style={[styles.sortBtnText, { color: colors.textMuted }]}>
                  {sortDesc ? (lo ? "ຫຼ້າສຸດ" : "Latest") : (lo ? "ເກົ່າສຸດ" : "Oldest")}
                </Text>
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={[styles.emptyIcon, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,53,189,0.06)" }]}>
              <Ionicons name="navigate-outline" size={28} color={colors.textMuted} />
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

      {/* FAB — create new movement request. Positioned to match the
          quota-sales screen so the action button is in the same spot
          across all three mineral-ops detail pages. */}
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
          {lo ? "ສ້າງເຄື່ອນຍ້າຍ" : "New Movement"}
        </Text>
      </Pressable>

      {/* Actions sheet */}
      <ActionsSheet
        visible={actionsOpen}
        lo={lo}
        colors={colors}
        isDark={isDark}
        insets={insets}
        onClose={() => setActionsOpen(false)}
        onAction={(kind) => {
          if (kind === "workflow") router.push("/approvals" as any);
          else if (kind === "ai") router.push({ pathname: "/chatbot", params: { seed: lo ? "ຊ່ວຍກວດສອບຄຳຮ້ອງເຄື່ອນຍ້າຍແຮ່ (movement) ໃນລະບົບ ວ່າມີເສັ້ນທາງ, ປະລິມານ ຫຼື ຂໍ້ມູນທີ່ຜິດປົກກະຕິບໍ່?" : "Please audit the mineral movement requests for anomalies — unusual routes, volumes, or data." } } as any);
          else setAssignOpen(true);
        }}
      />

      <AssignTaskModal
        visible={assignOpen}
        onClose={() => setAssignOpen(false)}
        sourceModule="mineral-movement"
        defaultTitle={lo ? "ກວດສອບຄຳຮ້ອງເຄື່ອນຍ້າຍແຮ່" : "Review mineral movement request"}
      />

      {/* Create sheet — pick start */}
      <CreateSheet
        visible={createOpen}
        lo={lo}
        colors={colors}
        isDark={isDark}
        insets={insets}
        onClose={() => setCreateOpen(false)}
        onCreateDraft={() => { setCreateOpen(false); setCreateFormOpen(true); }}
      />

      {/* Create form — POST /api/movement-requests */}
      <CreateForm
        visible={createFormOpen}
        lo={lo}
        colors={colors}
        isDark={isDark}
        insets={insets}
        onClose={() => setCreateFormOpen(false)}
        onCreated={() => {
          setCreateFormOpen(false);
          refetch?.();
          queryClient.invalidateQueries({ queryKey: ["/api/movement-requests"] });
        }}
      />

      {/* Row detail bottom-sheet */}
      <DetailSheet
        item={detailItem}
        lo={lo}
        colors={colors}
        isDark={isDark}
        insets={insets}
        onClose={() => setDetailItem(null)}
      />

      {/* Filter picker sheet — Date range / Company / Mineral */}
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
            {filterSheet === "date"
              ? (lo ? "ເລືອກຊ່ວງວັນທີ" : "Select Date Range")
              : filterSheet === "company"
                ? (lo ? "ເລືອກບໍລິສັດ" : "Select Company")
                : (lo ? "ເລືອກແຮ່ທາດ" : "Select Mineral")}
          </Text>
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {(() => {
              let options: { value: string; label: string }[];
              let current: string;
              if (filterSheet === "date") {
                current = filterDateRange;
                options = DATE_RANGE_OPTS.map((o) => ({ value: o.value, label: lo ? o.lo : o.en }));
              } else if (filterSheet === "company") {
                current = filterCompany;
                options = [
                  { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                  ...companyOptions.map((c) => ({ value: c, label: c })),
                ];
              } else {
                current = filterMineral;
                options = [
                  { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                  ...mineralOptions.map((m) => ({ value: m, label: m })),
                ];
              }
              return options.map((opt) => {
                const selected = current === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptic();
                      if (filterSheet === "date") setFilterDateRange(opt.value as DateRangeKey);
                      else if (filterSheet === "company") setFilterCompany(opt.value);
                      else setFilterMineral(opt.value);
                      setFilterSheet(null);
                    }}
                    style={({ pressed }) => [
                      styles.sheetRow,
                      {
                        backgroundColor: selected
                          ? PRIMARY + "12"
                          : pressed
                            ? (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)")
                            : "transparent",
                      },
                    ]}
                  >
                    <Text style={[styles.sheetRowTitle, { color: selected ? PRIMARY : colors.text, flex: 1 }]}>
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
    { kind: "ai", icon: "sparkles", titleLo: "AI ກວດສອບການເຄື່ອນຍ້າຍ", titleEn: "AI Audit Movement", subLo: "ກວດເສັ້ນທາງ ແລະ ປະລິມານ", subEn: "Verify route & volume", color: "#0f766e" },
    { kind: "workflow", icon: "git-branch", titleLo: "Workflow", titleEn: "Workflow", subLo: "ຂັ້ນຕອນອະນຸມັດ ແລະ ມອບໝາຍ", subEn: "Approval & assignment steps", color: "#0284c7" },
    { kind: "assign", icon: "people", titleLo: "ຕິດຕາມ & ມອບໝາຍ", titleEn: "Track & Assign", subLo: "ມອບໝາຍຜູ້ກວດ & ຕິດຕາມ GPS", subEn: "Assign reviewer & GPS track", color: "#059669" },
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
  visible, lo, colors, isDark, insets, onClose, onCreateDraft,
}: { visible: boolean; lo: boolean; colors: any; isDark: boolean; insets: any; onClose: () => void; onCreateDraft: () => void }) {
  // `action` decides what each row does: "draft" opens the real create form
  // (wired to POST /api/movement-requests); the other two are LEFT as-is —
  // "copy" needs a template picker and "scan" needs the camera QR scanner,
  // neither of which has a wired endpoint yet, so they just close.
  const items: Array<{ action: "draft" | "copy" | "scan"; icon: keyof typeof Ionicons.glyphMap; titleLo: string; titleEn: string; subLo: string; subEn: string; color: string }> = [
    { action: "draft", icon: "create-outline", titleLo: "ສ້າງແບບຮ່າງໃໝ່", titleEn: "Create Draft", subLo: "ເລີ່ມຄຳຮ້ອງເປົ່າ", subEn: "Start a blank request", color: "#0035bd" },
    { action: "copy", icon: "duplicate-outline", titleLo: "ຄັດລອກຈາກຄຳຮ້ອງເກົ່າ", titleEn: "Copy from Existing", subLo: "ໃຊ້ MM ເກົ່າເປັນແມ່ແບບ", subEn: "Use a previous MM as template", color: "#0f766e" },
    { action: "scan", icon: "qr-code-outline", titleLo: "ສະແກນ QR ໃບຢັ້ງຢືນ", titleEn: "Scan Cert QR", subLo: "ຍົກຂໍ້ມູນຈາກໃບຢັ້ງຢືນ", subEn: "Pull data from a certificate", color: "#059669" },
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
          {lo ? "ສ້າງເຄື່ອນຍ້າຍແຮ່ທາດ" : "New Movement Request"}
        </Text>
        <Text style={[styles.sheetSubtitle, { color: colors.textMuted }]}>
          {lo ? "ເລືອກວິທີການເລີ່ມຕົ້ນ" : "Pick how to start"}
        </Text>
        {items.map((it) => (
          <Pressable
            key={it.titleEn}
            onPress={() => {
              haptic();
              if (it.action === "draft") { onCreateDraft(); return; }
              // "copy" / "scan" left unwired (see note above).
              onClose();
            }}
            style={({ pressed }) => [
              styles.sheetRow,
              { backgroundColor: pressed ? (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)") : "transparent" },
            ]}
          >
            <View style={[styles.sheetIcon, { backgroundColor: it.color + "15" }]}>
              <Ionicons name={it.icon} size={18} color={it.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sheetRowTitle, { color: colors.text }]}>
                {lo ? it.titleLo : it.titleEn}
              </Text>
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

// ─── Detail bottom-sheet ─────────────────────────────────────────────────
// Read-only view of one movement row — every meaningful field. Mirrors the
// DetailSheet visual language on app/(company)/requests.tsx: dark scrim +
// rounded themed card w/ grabber, title/status pill, scroll of InfoRows.
function DetailSheet({
  item, lo, colors, isDark, insets, onClose,
}: { item: MoveItem | null; lo: boolean; colors: any; isDark: boolean; insets: any; onClose: () => void }) {
  if (!item) return null;
  const st = STATUS_CFG[item.status] ?? STATUS_CFG.draft;
  const dash = "—";
  const vehicle = item.vehiclePlate !== "—" ? item.vehiclePlate : (lo ? "ຍັງບໍ່ມີ" : "Not assigned");
  const driver = item.driverLo !== "—" ? (lo ? item.driverLo : item.driverEn) : dash;

  return (
    <Modal transparent animationType="slide" visible={!!item} onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
        <View style={styles.backdrop} />
      </Pressable>
      <View
        style={[
          styles.sheet,
          { backgroundColor: isDark ? "#0f1224" : "#ffffff", paddingBottom: insets.bottom + 16 },
        ]}
      >
        <View style={styles.sheetHandle} />
        <View style={styles.detailHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sheetTitle, { color: colors.text, marginBottom: 2 }]} numberOfLines={1}>
              {item.ref}
            </Text>
            <Text style={[styles.sheetSubtitle, { color: colors.textMuted, marginBottom: 0 }]} numberOfLines={1}>
              {item.mtsRef !== "—" ? item.mtsRef : (lo ? "ບໍ່ມີ MTS Ref" : "No MTS Ref")}
            </Text>
          </View>
          <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
            <Ionicons name={st.icon} size={12} color={st.color} />
            <Text style={[styles.statusPillText, { color: st.color }]}>
              {lo ? st.lo : st.en}
            </Text>
          </View>
        </View>
        <ScrollView style={{ maxHeight: 420, marginTop: 8 }} showsVerticalScrollIndicator={false}>
          <InfoRow icon="pricetag-outline" label={lo ? "ໃບຢັ້ງຢືນ / ລະຫັດ" : "Cert / Ref"} value={item.ref} colors={colors} />
          <InfoRow icon="business-outline" label={lo ? "ບໍລິສັດ" : "Company"} value={(lo ? item.companyLo : item.companyEn) || dash} colors={colors} />
          <InfoRow icon="diamond-outline" label={lo ? "ແຮ່ທາດ" : "Mineral"} value={(lo ? item.mineralLo : item.mineralEn) || dash} colors={colors} />
          <InfoRow icon="scale-outline" label={lo ? "ປະລິມານທີ່ຮ້ອງ" : "Requested Tons"} value={`${fmtNum(item.volume)} ${lo ? "ໂຕນ" : "tons"}`} colors={colors} />
          <InfoRow icon="speedometer-outline" label={lo ? "Max Quota" : "Quota Tons"} value={`${fmtNum(item.maxQuota)} ${lo ? "ໂຕນ" : "tons"}`} colors={colors} />
          <InfoRow icon="location-outline" label={lo ? "ຕົ້ນທາງ" : "Origin"} value={(lo ? item.originLo : item.originEn) || dash} colors={colors} />
          <InfoRow icon="flag-outline" label={lo ? "ປາຍທາງ" : "Destination"} value={(lo ? item.destinationLo : item.destinationEn) || dash} colors={colors} />
          <InfoRow icon="car-sport-outline" label={lo ? "ທະບຽນລົດ" : "Vehicle Plate"} value={vehicle} colors={colors} />
          <InfoRow icon="person-outline" label={lo ? "ຄົນຂັບ" : "Driver"} value={driver} colors={colors} />
          <InfoRow icon="pulse-outline" label={lo ? "ສະຖານະ" : "Status"} value={lo ? st.lo : st.en} colors={colors} />
          <InfoRow icon="calendar-outline" label={lo ? "ວັນທີ" : "Date"} value={item.date || dash} colors={colors} />
          <InfoRow icon="document-text-outline" label={lo ? "ໝາຍເຫດ" : "Remark"} value={item.obligationRef !== "—" ? item.obligationRef : dash} colors={colors} />
        </ScrollView>
      </View>
    </Modal>
  );
}

// InfoRow — label left (muted), value right. Local copy matching the sibling
// screens' detail-sheet rows.
function InfoRow({ icon, label, value, colors }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; colors: any }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={14} color={colors.textMuted} />
      <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

// ─── Create form ────────────────────────────────────────────────────────
// Blank movement-request form → POST /api/movement-requests. Real submit only:
// success/error surface via web-safe toast; the caller refetches on success.
function CreateForm({
  visible, lo, colors, isDark, insets, onClose, onCreated,
}: { visible: boolean; lo: boolean; colors: any; isDark: boolean; insets: any; onClose: () => void; onCreated: () => void }) {
  const { toast } = useFeedback();
  const [certNumber, setCertNumber] = useState("");
  const [company, setCompany] = useState("");
  const [mineral, setMineral] = useState("");
  const [requestedTons, setRequestedTons] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [plate, setPlate] = useState("");
  const [driver, setDriver] = useState("");
  const [remark, setRemark] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Same required-fields gate the submit handler enforces (cert, company,
  // mineral). Drives the disabled button + inline hint so users get visible
  // feedback on web, where the validation toast would otherwise be the only cue.
  const isValid = useMemo(
    () => !!certNumber.trim() && !!company.trim() && !!mineral.trim(),
    [certNumber, company, mineral],
  );

  const reset = () => {
    setCertNumber(""); setCompany(""); setMineral(""); setRequestedTons("");
    setOrigin(""); setDestination(""); setPlate(""); setDriver(""); setRemark("");
  };

  const handleClose = () => {
    if (submitting) return;
    reset();
    onClose();
  };

  const handleSubmit = async () => {
    haptic();
    // API requires certId, certNumber, company, mineral.
    if (!certNumber.trim() || !company.trim() || !mineral.trim()) {
      toast(
        lo ? "ກະລຸນາປ້ອນ ໃບຢັ້ງຢືນ, ບໍລິສັດ ແລະ ແຮ່ທາດ" : "Please enter certificate, company and mineral.",
        "warning"
      );
      return;
    }
    setSubmitting(true);
    try {
      const body = {
        certId: certNumber.trim(),
        certNumber: certNumber.trim(),
        company: company.trim(),
        mineral: mineral.trim(),
        requestedTons: toNum(requestedTons),
        origin: origin.trim(),
        destination: destination.trim(),
        plate: plate.trim(),
        driver: driver.trim(),
        remark: remark.trim(),
      };
      const res = await apiRequest("POST", "/api/movement-requests", body);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || json?.error || "error");
      reset();
      onCreated();
      toast(
        lo ? "ສ້າງຄຳຮ້ອງເຄື່ອນຍ້າຍແຮ່ທາດແລ້ວ" : "Movement request created.",
        "success"
      );
    } catch (e: any) {
      toast(
        e?.message || (lo ? "ບໍ່ສາມາດສ້າງຄຳຮ້ອງໄດ້" : "Could not create the request."),
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const field = (
    labelLo: string, labelEn: string, value: string, setter: (v: string) => void,
    opts?: { keyboardType?: "default" | "numeric"; required?: boolean },
  ) => (
    <View style={styles.formField}>
      <Text style={[styles.formLabel, { color: colors.textMuted }]}>
        {lo ? labelLo : labelEn}{opts?.required ? " *" : ""}
      </Text>
      <TextInput
        value={value}
        onChangeText={setter}
        keyboardType={opts?.keyboardType === "numeric" ? "numeric" : "default"}
        placeholderTextColor={colors.textMuted}
        editable={!submitting}
        style={[
          styles.formInput,
          {
            color: colors.text,
            backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#f8fafc",
            borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)",
          },
        ]}
      />
    </View>
  );

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={handleClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={handleClose}>
        <View style={styles.backdrop} />
      </Pressable>
      <View
        style={[
          styles.sheet,
          { backgroundColor: isDark ? "#0f1224" : "#ffffff", paddingBottom: insets.bottom + 16 },
        ]}
      >
        <View style={styles.sheetHandle} />
        <Text style={[styles.sheetTitle, { color: colors.text }]}>
          {lo ? "ສ້າງແບບຮ່າງໃໝ່" : "New Movement Draft"}
        </Text>
        <Text style={[styles.sheetSubtitle, { color: colors.textMuted }]}>
          {lo ? "ປ້ອນຂໍ້ມູນການເຄື່ອນຍ້າຍ" : "Enter movement details"}
        </Text>
        <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {field("ໃບຢັ້ງຢືນ / ລະຫັດ", "Certificate / Ref", certNumber, setCertNumber, { required: true })}
          {field("ບໍລິສັດ", "Company", company, setCompany, { required: true })}
          {field("ແຮ່ທາດ", "Mineral", mineral, setMineral, { required: true })}
          {field("ປະລິມານທີ່ຮ້ອງ (ໂຕນ)", "Requested Tons", requestedTons, setRequestedTons, { keyboardType: "numeric" })}
          {field("ຕົ້ນທາງ", "Origin", origin, setOrigin)}
          {field("ປາຍທາງ", "Destination", destination, setDestination)}
          {field("ທະບຽນລົດ", "Vehicle Plate", plate, setPlate)}
          {field("ຄົນຂັບ", "Driver", driver, setDriver)}
          {field("ໝາຍເຫດ", "Remark", remark, setRemark)}
        </ScrollView>
        {!isValid && !submitting ? (
          <View style={styles.submitHint}>
            <Ionicons name="alert-circle" size={16} color="#d97706" />
            <Text style={styles.submitHintText}>
              {lo
                ? "ກະລຸນາປ້ອນ ໃບຢັ້ງຢືນ, ບໍລິສັດ ແລະ ແຮ່ທາດ ກ່ອນ"
                : "Enter certificate, company and mineral first."}
            </Text>
          </View>
        ) : null}
        <Pressable
          onPress={handleSubmit}
          disabled={!isValid || submitting}
          style={({ pressed }) => [
            styles.submitBtn,
            { backgroundColor: PRIMARY, opacity: !isValid || submitting ? 0.5 : pressed ? 0.9 : 1 },
          ]}
        >
          {submitting
            ? <ActivityIndicator size="small" color="#ffffff" />
            : <Ionicons name="checkmark" size={18} color="#ffffff" />}
          <Text style={styles.submitBtnText}>
            {submitting ? (lo ? "ກຳລັງບັນທຶກ..." : "Saving...") : (lo ? "ສ້າງຄຳຮ້ອງ" : "Create Request")}
          </Text>
        </Pressable>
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
  heroValueRow: { flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 4 },
  heroValue: { color: "#ffffff", fontSize: 26, fontWeight: "800" as const, letterSpacing: -0.4 },
  heroUnit: { color: "rgba(255,255,255,0.85)", fontSize: 12, fontWeight: "600" as const },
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
  refRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  refText: { fontSize: 13, fontWeight: "800" as const },
  refSub: { fontSize: 10, marginTop: 2 },
  newBadge: { backgroundColor: "#fb923c", paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 },
  newBadgeText: { color: "#ffffff", fontSize: 9, fontWeight: "800" as const, letterSpacing: 0.3 },

  companyBlock: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  companyIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  companyName: { fontSize: 13, fontWeight: "700" as const },
  mineralChip: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, alignSelf: "flex-start" },
  mineralChipText: { fontSize: 10, fontWeight: "700" as const },

  // Route box
  routeBox: { flexDirection: "row", alignItems: "center", padding: 10, borderRadius: 12, borderWidth: 1, gap: 6 },
  routeCol: { flex: 1, gap: 4 },
  routePinRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  routePin: { width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  routeLabel: { fontSize: 9, fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 0.3 },
  routeText: { fontSize: 12, fontWeight: "700" as const },
  routeArrow: { flexDirection: "row", alignItems: "center", flexShrink: 0, gap: 3, paddingHorizontal: 4 },
  dashLine: { width: 8, borderTopWidth: 1, borderStyle: "dashed" },
  routeArrowIcon: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },

  // Progress
  progressBlock: { gap: 4 },
  progressLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 4 },
  progressLabel: { fontSize: 10, fontWeight: "600" as const },
  progressValue: { fontSize: 11, fontWeight: "700" as const },
  maxTag: { fontSize: 10, fontWeight: "800" as const, letterSpacing: 0.3 },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },

  // Vehicle
  vehicleRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  vehicleChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  vehicleChipText: { fontSize: 11, fontWeight: "700" as const },

  // Footer
  itemFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 7, paddingRight: 9, paddingVertical: 4, borderRadius: 999, flexShrink: 1 },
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

  sheetRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 8, borderRadius: 12 },
  sheetIcon: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  sheetRowTitle: { fontSize: 14, fontWeight: "700" as const },
  sheetRowSub: { fontSize: 11, marginTop: 2 },
  sheetBadge: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, alignItems: "center", justifyContent: "center" },
  sheetBadgeText: { color: "#ffffff", fontSize: 10, fontWeight: "800" as const },

  // Detail sheet
  detailHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  infoRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(128,128,128,0.15)" },
  infoLabel: { fontSize: 12, fontWeight: "600" as const, width: 130 },
  infoValue: { flex: 1, fontSize: 12, fontWeight: "700" as const, textAlign: "right" },

  // Create form
  formField: { marginBottom: 12 },
  formLabel: { fontSize: 11, fontWeight: "600" as const, marginBottom: 6 },
  formInput: { fontSize: 13, paddingHorizontal: 12, paddingVertical: Platform.OS === "ios" ? 10 : 7, borderRadius: 10, borderWidth: 1 },
  submitHint: { flexDirection: "row", alignItems: "flex-start", gap: 6, paddingVertical: 2 },
  submitHintText: { flex: 1, color: "#d97706", fontSize: 12, fontWeight: "700", lineHeight: 17 },
  submitBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 48, borderRadius: 14, marginTop: 12 },
  submitBtnText: { color: "#ffffff", fontSize: 14, fontWeight: "800" as const },
});

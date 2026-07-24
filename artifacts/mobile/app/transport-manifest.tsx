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
  InteractionManager,
  Alert,
  Share,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import AssignTaskModal from "@/components/AssignTaskModal";
import { QRCodeDisplay } from "@/components/QRCodeDisplay";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { shareCsv, CsvColumn } from "@/lib/exportCsv";
import Colors from "@/constants/colors";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const H_PAD = 16;

// ─── Types ─────────────────────────────────────────────────────────────────

type ManifestStatus =
  | "draft"            // ກຳລັງສົ່ງ as a not-yet-issued draft
  | "in_transit"       // ກຳລັງສົ່ງ
  | "at_checkpoint"    // ມາຮອດດ່ານ
  | "needs_review"     // ຕ້ອງກວດສອບ (WIM mismatch etc.)
  | "completed";       // ຂົນສົ່ງສຳເລັດແລ້ວ

// P3#21: the API (per-truck rebuild) returns richer statuses than this screen's
// simplified 5-value union — pending_review / approved / cancelled / arrived /
// closed, etc. Blindly casting them in left STATUS_CFG lookups, the KPI tallies
// and the status filter silently broken. Map every API status onto a known
// union value instead.
function normalizeManifestStatus(raw: unknown): ManifestStatus {
  switch (String(raw ?? "").toLowerCase()) {
    case "draft":
      return "draft";
    case "approved":
    case "in_transit":
    case "active":
      return "in_transit";
    case "arrived":
    case "arrived_checkpoint":
    case "at_checkpoint":
      return "at_checkpoint";
    case "pending_review":
    case "needs_review":
    case "flagged":
    case "cancelled":
    case "rejected":
      return "needs_review";
    case "closed":
    case "completed":
    case "exported":
      return "completed";
    default:
      return "in_transit";
  }
}

interface ManifestItem {
  id: string;
  ref: string;             // QTM-2026-XXX
  date: string;            // YYYY-MM-DD
  companyLo: string;
  companyEn: string;
  shipperLo: string;
  shipperEn: string;
  mineralLo: string;
  mineralEn: string;
  vehiclePlate: string;
  vehicleTypeLo: string;
  vehicleTypeEn: string;
  driverLo: string;
  driverEn: string;
  declaredWeight: number;  // in tons
  weighedWeight: number | null;  // null if not yet weighed
  unit: "T" | "kg";
  checkpointLo: string;
  checkpointEn: string;
  checkpointCode: string;  // CP-SVK
  ePermit: string;         // MM-2026-001
  salesIndex: number;      // Sales: 31
  status: ManifestStatus;
  isNew?: boolean;
}

const STATUS_CFG: Record<ManifestStatus, { lo: string; en: string; color: string; bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  draft:         { lo: "ແບບຮ່າງ",          en: "Draft",          color: "#64748b", bg: "rgba(100,116,139,0.12)", icon: "document-outline" },
  in_transit:    { lo: "ກຳລັງສົ່ງ",         en: "In Transit",     color: "#0f766e", bg: "rgba(15,118,110,0.12)",  icon: "navigate" },
  at_checkpoint: { lo: "ມາຮອດດ່ານ",        en: "At Checkpoint",  color: "#d97706", bg: "rgba(217,119,6,0.12)",   icon: "location" },
  needs_review:  { lo: "ຕ້ອງກວດສອບ",       en: "Needs Review",   color: "#dc2626", bg: "rgba(220,38,38,0.12)",   icon: "alert-circle" },
  completed:     { lo: "ຂົນສົ່ງສຳເລັດແລ້ວ",  en: "Completed",      color: "#059669", bg: "rgba(5,150,105,0.12)",   icon: "checkmark-circle" },
};

// 4 KPIs match the desktop summary band.
type KpiKey = "all" | "in_transit" | "needs_review" | "completed";
const KPI: Array<{ id: KpiKey; lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string; bg: string }> = [
  { id: "all",           lo: "ການຂົນສົ່ງທັງໝົດ", en: "Total",         icon: "albums-outline",       color: "#0035bd", bg: "rgba(0,53,189,0.10)" },
  { id: "in_transit",    lo: "ກຳລັງສົ່ງ",         en: "In Transit",    icon: "navigate-outline",     color: "#0f766e", bg: "rgba(15,118,110,0.12)" },
  { id: "needs_review",  lo: "ຕ້ອງກວດສອບ",      en: "Needs Review",  icon: "alert-circle-outline", color: "#dc2626", bg: "rgba(220,38,38,0.12)" },
  { id: "completed",     lo: "ສຳເລັດແລ້ວ",        en: "Completed",     icon: "checkmark-circle-outline", color: "#059669", bg: "rgba(5,150,105,0.12)" },
];

const fmtNum = (n: number) => n.toLocaleString("en-US");

const haptic = (s?: Haptics.ImpactFeedbackStyle) => {
  if (Platform.OS !== "web") Haptics.impactAsync(s || Haptics.ImpactFeedbackStyle.Light);
};

// ─── Date-range presets ─────────────────────────────────────────────────────
// No calendar library — a handful of relative windows the officer actually
// uses. Value keys are matched inside the `filtered` predicate below.
type DateRangeKey = "all" | "month" | "quarter" | "year" | "d30";
const DATE_RANGES: Array<{ value: DateRangeKey; lo: string; en: string }> = [
  { value: "all",     lo: "ທັງໝົດ",         en: "All" },
  { value: "month",   lo: "ເດືອນນີ້",        en: "This month" },
  { value: "quarter", lo: "ໄຕມາສນີ້",       en: "This quarter" },
  { value: "year",    lo: "ປີນີ້",           en: "This year" },
  { value: "d30",     lo: "30 ວັນຜ່ານມາ",   en: "Last 30 days" },
];

// Parse a manifest date string safely. The mapper writes an ISO "YYYY-MM-DD"
// slice, but guard against null / empty / malformed so a bad row can never
// throw (never .split unguarded). Returns null when unparseable.
function parseManifestDate(raw: string): Date | null {
  if (!raw || typeof raw !== "string") return null;
  const iso = raw.slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isNaN(d.getTime()) ? null : d;
  }
  // Fallback: day-first "DD/MM/YYYY"
  const parts = iso.split("/");
  if (parts.length === 3) {
    const [dd, mm, yyyy] = parts.map((p) => Number(p));
    if (dd && mm && yyyy) {
      const d = new Date(yyyy, mm - 1, dd);
      return isNaN(d.getTime()) ? null : d;
    }
  }
  return null;
}

// Is `d` inside the window named by `key`, relative to today?
function inDateRange(d: Date | null, key: DateRangeKey): boolean {
  if (key === "all") return true;
  if (!d) return false;
  const now = new Date();
  switch (key) {
    case "month":
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    case "quarter": {
      const q = Math.floor(now.getMonth() / 3);
      return d.getFullYear() === now.getFullYear() && Math.floor(d.getMonth() / 3) === q;
    }
    case "year":
      return d.getFullYear() === now.getFullYear();
    case "d30": {
      const cutoff = new Date(now);
      cutoff.setDate(cutoff.getDate() - 30);
      return d.getTime() >= cutoff.getTime() && d.getTime() <= now.getTime();
    }
    default:
      return true;
  }
}

// % delta between declared and weighed; positive = weighed > declared.
const weightDelta = (declared: number, weighed: number | null): number | null => {
  if (weighed == null || declared <= 0) return null;
  return ((weighed - declared) / declared) * 100;
};

// ─── Screen ──────────────────────────────────────────────────────────────

export default function TransportManifestScreen() {
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";

  const [activeKpi, setActiveKpi] = useState<KpiKey>("all");
  const [search, setSearch] = useState("");
  const [actionsOpen, setActionsOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  // Data filters + which picker sheet is open (null = closed).
  const [filterDate, setFilterDate] = useState<DateRangeKey>("all");
  const [filterCheckpoint, setFilterCheckpoint] = useState<"all" | string>("all");
  const [filterSheet, setFilterSheet] = useState<null | "date" | "checkpoint">(null);
  // Sort by manifest date — newest first (default) or oldest first.
  const [sortDesc, setSortDesc] = useState(true);
  // Detail bottom-sheet + Print-QR modal targets (null = closed).
  const [detailItem, setDetailItem] = useState<ManifestItem | null>(null);
  const [qrItem, setQrItem] = useState<ManifestItem | null>(null);

  // Live transport manifests from /api/transport-manifests.
  // Real data only; an empty table renders the empty-state below.
  const { data: manifestRaw } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/transport-manifests"],
    refetchInterval: 30_000,
  });
  const ITEMS: ManifestItem[] = useMemo(() => {
    const rows = Array.isArray(manifestRaw) ? manifestRaw : (manifestRaw?.data ?? []);
    return rows.map((r: any, i: number): ManifestItem => {
      // GET /api/transport-manifests is a raw `SELECT * FROM transport_manifests`
      // (pg pool query) → keys are the table's snake_case columns, NOT the
      // camelCase Drizzle names. Real columns: company, mineral, plate, driver,
      // e_permit_ref, checkpoint_id, declared_weight, actual_weight, status,
      // created_at, sales_declaration_id. There is NO company_name / mineral_type
      // / driver_name / weighed_weight / e_permit / checkpoint(_code) / sales_index
      // / permit_no column — reading those left company/mineral/driver/WIM blank.
      const company = r.company ?? "";
      const mineral = r.mineral ?? "";
      const driver = r.driver ?? "";
      const checkpoint = r.checkpoint_id ?? "—";
      // numeric columns come back as strings from pg.
      const actual = r.actual_weight;
      return {
        id: String(r.id ?? i),
        ref: r.id ?? `QTM-${String(r.id ?? i).slice(-4)}`,
        date: typeof r.created_at === "string" ? r.created_at.slice(0, 10) : "",
        companyLo: company,
        companyEn: company,
        shipperLo: company,
        shipperEn: company,
        mineralLo: mineral,
        mineralEn: mineral,
        vehiclePlate: r.plate ?? "—",
        vehicleTypeLo: "—",
        vehicleTypeEn: "—",
        driverLo: driver || "—",
        driverEn: driver || "—",
        declaredWeight: Number(r.declared_weight ?? 0),
        weighedWeight: actual != null && actual !== "" ? Number(actual) : null,
        unit: "T",
        checkpointLo: checkpoint,
        checkpointEn: checkpoint,
        checkpointCode: checkpoint,
        ePermit: r.e_permit_ref ?? "—",
        salesIndex: Number(r.sales_declaration_id ?? 0),
        status: normalizeManifestStatus(r.status),
      };
    });
  }, [manifestRaw]);

  const counts = useMemo(() => ({
    all: ITEMS.length,
    in_transit: ITEMS.filter((x) => x.status === "in_transit").length,
    needs_review: ITEMS.filter((x) => x.status === "needs_review").length,
    completed: ITEMS.filter((x) => x.status === "completed").length,
  }) as Record<KpiKey, number>, [ITEMS]);

  const totalDelivered = useMemo(
    () => ITEMS.filter((x) => x.status === "completed").reduce((s, x) => s + (x.weighedWeight ?? x.declaredWeight), 0),
    [ITEMS]
  );

  // Distinct checkpoints present in the data — feeds the checkpoint picker so
  // options match what's actually on screen. "—" (no checkpoint) is excluded.
  const checkpointOptions = useMemo(
    () =>
      Array.from(new Set(ITEMS.map((x) => x.checkpointCode).filter((c) => c && c !== "—"))).sort(),
    [ITEMS]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = ITEMS.filter((x) => {
      const matchSearch =
        !q ||
        x.ref.toLowerCase().includes(q) ||
        x.vehiclePlate.toLowerCase().includes(q) ||
        x.companyLo.toLowerCase().includes(q) ||
        x.companyEn.toLowerCase().includes(q) ||
        x.ePermit.toLowerCase().includes(q);
      const matchKpi = activeKpi === "all" || x.status === (activeKpi as ManifestStatus);
      const matchDate = inDateRange(parseManifestDate(x.date), filterDate);
      const matchCheckpoint = filterCheckpoint === "all" || x.checkpointCode === filterCheckpoint;
      return matchSearch && matchKpi && matchDate && matchCheckpoint;
    });
    // Sort by parsed date; rows with no valid date sink to the bottom.
    return rows.slice().sort((a, b) => {
      const ta = parseManifestDate(a.date)?.getTime() ?? -Infinity;
      const tb = parseManifestDate(b.date)?.getTime() ?? -Infinity;
      return sortDesc ? tb - ta : ta - tb;
    });
  }, [ITEMS, search, activeKpi, filterDate, filterCheckpoint, sortDesc]);

  // Export the CURRENT filtered manifest rows via the native share sheet.
  const handleExport = async () => {
    haptic();
    const columns: CsvColumn<ManifestItem>[] = [
      { label: "ID", value: (r) => r.id },
      { label: "Company", value: (r) => r.companyEn },
      { label: "Mineral", value: (r) => r.mineralEn },
      { label: "Plate", value: (r) => r.vehiclePlate },
      { label: "Driver", value: (r) => r.driverEn },
      { label: "Origin", value: (r) => r.checkpointEn },
      { label: "Destination", value: (r) => r.checkpointEn },
      { label: "Declared Weight", value: (r) => r.declaredWeight },
      { label: "Status", value: (r) => STATUS_CFG[r.status]?.en ?? r.status },
    ];
    await shareCsv(lo ? "ໃບກຳກັບການຂົນສົ່ງ" : "Transport Manifests", columns, filtered);
  };

  // Kebab / long-press action menu for a single manifest row.
  const openActionMenu = (item: ManifestItem) => {
    haptic();
    Alert.alert(
      item.ref,
      lo ? item.companyLo : item.companyEn,
      [
        { text: lo ? "ເບິ່ງລາຍລະອຽດ" : "View", onPress: () => setDetailItem(item) },
        {
          text: lo ? "ແຊ" : "Share",
          onPress: () => {
            Share.share({
              message: `${item.ref} · ${lo ? item.mineralLo : item.mineralEn} · ${lo ? item.companyLo : item.companyEn} · ${item.vehiclePlate}`,
            }).catch(() => {});
          },
        },
        { text: lo ? "ສົ່ງອອກ (CSV)" : "Export (CSV)", onPress: () => { handleExport(); } },
        { text: lo ? "ຍົກເລີກ" : "Cancel", style: "cancel" },
      ],
    );
  };

  const renderItem = ({ item }: { item: ManifestItem }) => {
    // Belt-and-suspenders: item.status is already normalized to a union key,
    // but guard the dict lookup so an unexpected value can never crash the row
    // (undefined.color → ErrorBoundary) — fall back to the in_transit bucket.
    const st = STATUS_CFG[item.status] ?? STATUS_CFG.in_transit;
    const delta = weightDelta(item.declaredWeight, item.weighedWeight);
    const deltaSignificant = delta !== null && Math.abs(delta) >= 1; // >=1% = visual flag
    const hasDriver = item.driverLo !== "—";
    const hasCheckpoint = item.checkpointCode !== "—";

    return (
      <Pressable
        onPress={() => { haptic(); setDetailItem(item); }}
        onLongPress={() => openActionMenu(item)}
        style={({ pressed }) => [
          styles.itemCard,
          {
            backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff",
            borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
            opacity: pressed ? 0.95 : 1,
          },
        ]}
      >
        {/* Header — QR thumbnail + ref + status, all on one line */}
        <View style={styles.itemTopRow}>
          <View style={[styles.qrThumb, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#f1f5f9", borderColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }]}>
            <Ionicons name="qr-code" size={28} color={isDark ? "#cbd5e1" : "#1e293b"} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={styles.refRow}>
              <Text style={[styles.refText, { color: PRIMARY }]} numberOfLines={1}>{item.ref}</Text>
              {item.isNew && (
                <View style={styles.newBadge}>
                  <Text style={styles.newBadgeText}>NEW</Text>
                </View>
              )}
            </View>
            <Text style={[styles.refSub, { color: colors.textMuted }]}>{item.date}</Text>
            <View style={[styles.permitChip, { backgroundColor: PRIMARY + "10" }]}>
              <Ionicons name="link-outline" size={10} color={PRIMARY} />
              <Text style={[styles.permitChipText, { color: PRIMARY }]} numberOfLines={1}>
                E-Permit · {item.ePermit}
              </Text>
            </View>
          </View>
          <Pressable hitSlop={8} onPress={() => openActionMenu(item)}>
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
            <View style={styles.companyMetaRow}>
              <View style={[styles.mineralChip, { backgroundColor: PRIMARY + "10" }]}>
                <Ionicons name="diamond" size={9} color={PRIMARY} />
                <Text style={[styles.mineralChipText, { color: PRIMARY }]}>
                  {lo ? item.mineralLo : item.mineralEn}
                </Text>
              </View>
              <Text style={[styles.metaDot, { color: colors.textMuted }]}>·</Text>
              <Text style={[styles.metaText, { color: colors.textMuted }]} numberOfLines={1}>
                Sales: {item.salesIndex}
              </Text>
            </View>
          </View>
        </View>

        {/* Vehicle row — plate + driver */}
        <View style={styles.vehicleRow}>
          <View style={[styles.vehicleChip, { backgroundColor: "rgba(15,118,110,0.1)" }]}>
            <Ionicons name="car-sport-outline" size={12} color="#0f766e" />
            <Text style={[styles.vehicleChipText, { color: "#0f766e" }]}>{item.vehiclePlate}</Text>
            <Text style={[styles.vehicleSubText, { color: "#0f766e99" }]}>· {lo ? item.vehicleTypeLo : item.vehicleTypeEn}</Text>
          </View>
          {hasDriver && (
            <View style={[styles.vehicleChip, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }]}>
              <Ionicons name="person-outline" size={11} color={colors.textMuted} />
              <Text style={[styles.vehicleChipText, { color: colors.text }]}>{lo ? item.driverLo : item.driverEn}</Text>
            </View>
          )}
        </View>

        {/* Weight comparison — declared vs WIM weighed */}
        <View
          style={[
            styles.weightBox,
            {
              backgroundColor: deltaSignificant
                ? "rgba(220,38,38,0.06)"
                : (isDark ? "rgba(255,255,255,0.03)" : "#f8fafc"),
              borderColor: deltaSignificant
                ? "rgba(220,38,38,0.25)"
                : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)"),
            },
          ]}
        >
          <View style={styles.weightCol}>
            <Text style={[styles.weightLabel, { color: colors.textMuted }]}>
              {lo ? "ແຈ້ງ" : "Declared"}
            </Text>
            <Text style={[styles.weightValue, { color: colors.text }]}>
              {fmtNum(item.declaredWeight)}{item.unit}
            </Text>
          </View>

          <View style={styles.weightArrow}>
            <Ionicons name="swap-horizontal" size={14} color={colors.textMuted} />
          </View>

          <View style={styles.weightCol}>
            <View style={styles.weightLabelRow}>
              <Ionicons name="scale-outline" size={10} color={colors.textMuted} />
              <Text style={[styles.weightLabel, { color: colors.textMuted }]}>
                {lo ? "ຊັ່ງ WIM" : "WIM"}
              </Text>
            </View>
            <Text
              style={[
                styles.weightValue,
                { color: item.weighedWeight == null ? colors.textMuted : (deltaSignificant ? "#dc2626" : "#059669") },
              ]}
            >
              {item.weighedWeight == null ? "—" : `${fmtNum(item.weighedWeight)}${item.unit}`}
            </Text>
          </View>

          <View style={[styles.weightCol, { alignItems: "flex-end" }]}>
            <Text style={[styles.weightLabel, { color: colors.textMuted }]}>Δ</Text>
            {delta == null ? (
              <View style={[styles.syncChip, { backgroundColor: PRIMARY + "12" }]}>
                <Ionicons name="sync" size={10} color={PRIMARY} />
                <Text style={[styles.syncChipText, { color: PRIMARY }]}>Sync WIM</Text>
              </View>
            ) : (
              <Text
                style={[
                  styles.deltaValue,
                  { color: deltaSignificant ? "#dc2626" : "#059669" },
                ]}
              >
                {delta > 0 ? "+" : ""}{delta.toFixed(1)}%
              </Text>
            )}
          </View>
        </View>

        {/* Checkpoint */}
        {hasCheckpoint && (
          <View style={styles.checkpointRow}>
            <View style={[styles.checkpointIcon, { backgroundColor: "rgba(2,132,199,0.12)" }]}>
              <Ionicons name="shield-checkmark" size={12} color="#0284c7" />
            </View>
            <Text style={[styles.checkpointName, { color: colors.text }]} numberOfLines={1}>
              {lo ? item.checkpointLo : item.checkpointEn}
            </Text>
            <View style={[styles.checkpointCode, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }]}>
              <Text style={[styles.checkpointCodeText, { color: colors.textMuted }]}>{item.checkpointCode}</Text>
            </View>
          </View>
        )}

        {/* Footer — status, view, print QR */}
        <View style={styles.itemFooter}>
          <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
            <Ionicons name={st.icon} size={12} color={st.color} />
            <Text style={[styles.statusPillText, { color: st.color }]}>
              {lo ? st.lo : st.en}
            </Text>
          </View>
          <View style={styles.footerRight}>
            <Pressable
              onPress={() => { haptic(); setDetailItem(item); }}
              style={({ pressed }) => [
                styles.iconActionBtn,
                {
                  backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)",
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
              hitSlop={4}
            >
              <Ionicons name="eye-outline" size={14} color={PRIMARY} />
            </Pressable>
            <Pressable
              onPress={() => { haptic(Haptics.ImpactFeedbackStyle.Medium); setQrItem(item); }}
              style={({ pressed }) => [
                styles.printBtn,
                {
                  backgroundColor: PRIMARY,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              hitSlop={4}
            >
              <Ionicons name="print-outline" size={13} color="#ffffff" />
              <Text style={styles.printBtnText}>{lo ? "ພິມ QR" : "Print QR"}</Text>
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
            {lo ? "ອອກໃບກຳກັບການຂົນສົ່ງ" : "Transport Manifest"}
          </Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
            {lo ? "ຕິດຕາມລົດ · ຊັ່ງ WIM · ສະແກນດ່ານ · ພິມ QR" : "Track · WIM · Checkpoint · QR"}
          </Text>
        </View>
        <Pressable
          onPress={() => haptic()}
          style={[styles.iconBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)" }]}
          hitSlop={8}
        >
          <Ionicons name="scan-outline" size={18} color={colors.text} />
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
            {/* Hero band — total tonnage delivered */}
            <View style={[styles.heroCard, { backgroundColor: PRIMARY }]}>
              <View style={styles.heroLeft}>
                <Text style={styles.heroLabel}>
                  {lo ? "ປະລິມານທີ່ສົ່ງສຳເລັດ" : "Tonnage Delivered"}
                </Text>
                <View style={styles.heroValueRow}>
                  <Text style={styles.heroValue}>{fmtNum(totalDelivered)}</Text>
                  <Text style={styles.heroUnit}>{lo ? "ໂຕນ" : "tons"}</Text>
                </View>
                <Text style={styles.heroMeta}>
                  {lo
                    ? `${counts.completed} ສຳເລັດ · ${counts.in_transit} ກຳລັງສົ່ງ · ${counts.needs_review} ຕ້ອງກວດ`
                    : `${counts.completed} done · ${counts.in_transit} active · ${counts.needs_review} flagged`}
                </Text>
              </View>
              <View style={styles.heroIcon}>
                <Ionicons name="qr-code" size={28} color="#ffffff" />
              </View>
            </View>

            {/* KPI grid — 2 columns × 2 rows for 4 cards (more vertical space per card) */}
            <View style={styles.kpiGrid}>
              {KPI.map((k) => {
                const active = k.id === activeKpi;
                const count = counts[k.id];
                const isAlert = k.id === "needs_review" && count > 0;
                return (
                  <Pressable
                    key={k.id}
                    onPress={() => { haptic(); setActiveKpi(k.id); }}
                    style={({ pressed }) => [
                      styles.kpiCard,
                      {
                        backgroundColor: active
                          ? k.color
                          : (isAlert ? "rgba(220,38,38,0.06)" : (isDark ? "rgba(255,255,255,0.05)" : "#ffffff")),
                        borderColor: active
                          ? k.color
                          : (isAlert ? "rgba(220,38,38,0.25)" : (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)")),
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <View style={styles.kpiHeaderRow}>
                      <View style={[styles.kpiIcon, { backgroundColor: active ? "rgba(255,255,255,0.18)" : k.bg }]}>
                        <Ionicons name={k.icon} size={14} color={active ? "#ffffff" : k.color} />
                      </View>
                      <Text style={[styles.kpiCount, { color: active ? "#ffffff" : colors.text }]}>
                        {formatNumber(count)}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.kpiLabel,
                        { color: active ? "rgba(255,255,255,0.92)" : colors.textMuted },
                      ]}
                      numberOfLines={1}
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
              <Ionicons name="qr-code-outline" size={18} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={lo ? "ຄົ້ນຫາ Manifest, ປ້າຍລົດ..." : "Search manifest, plate..."}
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
                  filterDate === "all"
                    ? null
                    : (() => {
                        const r = DATE_RANGES.find((d) => d.value === filterDate);
                        return r ? (lo ? r.lo : r.en) : null;
                      })()
                }
                onPress={() => { haptic(); setFilterSheet("date"); }}
              />
              <Chip
                lo={lo}
                colors={colors}
                isDark={isDark}
                icon="shield-checkmark-outline"
                labelLo="ດ່ານ"
                labelEn="Checkpoint"
                value={filterCheckpoint === "all" ? null : filterCheckpoint}
                onPress={() => { haptic(); setFilterSheet("checkpoint"); }}
              />
              <Chip
                lo={lo}
                colors={colors}
                isDark={isDark}
                icon="git-branch-outline"
                labelLo="Workflow"
                labelEn="Workflow"
                onPress={() => { haptic(); setActionsOpen(true); }}
              />
              <Chip
                lo={lo}
                colors={colors}
                isDark={isDark}
                icon="download-outline"
                labelLo="Export"
                labelEn="Export"
                onPress={handleExport}
              />
            </ScrollView>

            {/* List header */}
            <View style={styles.listHeaderRow}>
              <Text style={[styles.listHeaderTitle, { color: colors.text }]}>
                {lo ? "ລາຍການ Manifest" : "Manifests"}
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
              <Ionicons name="qr-code-outline" size={28} color={colors.textMuted} />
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

      {/* FAB — same geometry as the other mineral-ops screens */}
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
          {lo ? "ສ້າງ Manifest" : "New Manifest"}
        </Text>
      </Pressable>

      {/* Sheets */}
      <ActionsSheet
        visible={actionsOpen}
        lo={lo}
        colors={colors}
        isDark={isDark}
        insets={insets}
        onClose={() => setActionsOpen(false)}
        onAction={(kind) => {
          if (kind === "workflow") router.push("/approvals" as any);
          else if (kind === "export") handleExport();
          else setAssignOpen(true);
        }}
      />

      <AssignTaskModal
        visible={assignOpen}
        onClose={() => setAssignOpen(false)}
        sourceModule="transport-manifest"
        defaultTitle={lo ? "ຕິດຕາມໃບກຳກັບການຂົນສົ່ງ" : "Track transport manifest"}
      />
      <CreateSheet
        visible={createOpen}
        lo={lo}
        colors={colors}
        isDark={isDark}
        insets={insets}
        onClose={() => setCreateOpen(false)}
      />

      {/* Filter picker sheet — Date Range / Checkpoint */}
      <Modal
        visible={filterSheet !== null}
        animationType="slide"
        transparent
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
              : (lo ? "ເລືອກດ່ານ" : "Select Checkpoint")}
          </Text>
          <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
            {(() => {
              const isDate = filterSheet === "date";
              const current: string = isDate ? filterDate : filterCheckpoint;
              const options: { value: string; label: string }[] = isDate
                ? DATE_RANGES.map((d) => ({ value: d.value, label: lo ? d.lo : d.en }))
                : [
                    { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                    ...checkpointOptions.map((c) => ({ value: c, label: c })),
                  ];
              return options.map((opt) => {
                const selected = current === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptic();
                      if (isDate) setFilterDate(opt.value as DateRangeKey);
                      else setFilterCheckpoint(opt.value);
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
            {filterSheet === "checkpoint" && checkpointOptions.length === 0 && (
              <Text style={[styles.sheetRowSub, { color: colors.textMuted, paddingHorizontal: 8, paddingVertical: 12 }]}>
                {lo ? "ບໍ່ມີດ່ານໃນຂໍ້ມູນ" : "No checkpoints in data"}
              </Text>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Manifest detail bottom-sheet */}
      <Modal
        visible={detailItem !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailItem(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setDetailItem(null)} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: isDark ? "#0f1224" : "#ffffff", paddingBottom: insets.bottom + 16 },
          ]}
        >
          <View style={styles.sheetHandle} />
          {detailItem && (() => {
            const it = detailItem;
            const st = STATUS_CFG[it.status] ?? STATUS_CFG.in_transit;
            const delta = weightDelta(it.declaredWeight, it.weighedWeight);
            return (
              <>
                <View style={styles.detailTitleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sheetTitle, { color: colors.text, marginBottom: 2 }]} numberOfLines={1}>
                      {it.ref}
                    </Text>
                    <Text style={[styles.sheetRowSub, { color: colors.textMuted }]}>{it.date}</Text>
                  </View>
                  <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
                    <Ionicons name={st.icon} size={12} color={st.color} />
                    <Text style={[styles.statusPillText, { color: st.color }]}>{lo ? st.lo : st.en}</Text>
                  </View>
                </View>
                <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                  <InfoRow icon="business-outline" label={lo ? "ບໍລິສັດ" : "Company"} value={lo ? it.companyLo : it.companyEn} colors={colors} isDark={isDark} />
                  <InfoRow icon="diamond-outline" label={lo ? "ແຮ່ທາດ" : "Mineral"} value={lo ? it.mineralLo : it.mineralEn} colors={colors} isDark={isDark} />
                  <InfoRow icon="link-outline" label="E-Permit" value={it.ePermit} colors={colors} isDark={isDark} />
                  <InfoRow icon="car-sport-outline" label={lo ? "ປ້າຍລົດ" : "Plate"} value={it.vehiclePlate} colors={colors} isDark={isDark} />
                  <InfoRow icon="person-outline" label={lo ? "ຄົນຂັບ" : "Driver"} value={lo ? it.driverLo : it.driverEn} colors={colors} isDark={isDark} />
                  <InfoRow icon="cube-outline" label={lo ? "ນ້ຳໜັກແຈ້ງ" : "Declared"} value={`${fmtNum(it.declaredWeight)}${it.unit}`} colors={colors} isDark={isDark} />
                  <InfoRow icon="scale-outline" label={lo ? "ຊັ່ງ WIM" : "WIM Weighed"} value={it.weighedWeight == null ? "—" : `${fmtNum(it.weighedWeight)}${it.unit}`} colors={colors} isDark={isDark} />
                  <InfoRow icon="swap-horizontal" label="Δ" value={delta == null ? "—" : `${delta > 0 ? "+" : ""}${delta.toFixed(1)}%`} colors={colors} isDark={isDark} />
                  <InfoRow icon="shield-checkmark-outline" label={lo ? "ດ່ານ" : "Checkpoint"} value={lo ? it.checkpointLo : it.checkpointEn} colors={colors} isDark={isDark} />
                  <InfoRow icon="pricetag-outline" label="Sales" value={String(it.salesIndex)} colors={colors} isDark={isDark} />
                </ScrollView>
                <View style={styles.detailActionRow}>
                  <Pressable
                    onPress={() => { haptic(); setQrItem(it); setDetailItem(null); }}
                    style={({ pressed }) => [styles.detailPrimaryBtn, { backgroundColor: PRIMARY, opacity: pressed ? 0.85 : 1 }]}
                  >
                    <Ionicons name="qr-code-outline" size={15} color="#ffffff" />
                    <Text style={styles.detailPrimaryBtnText}>{lo ? "ພິມ QR" : "Print QR"}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => { haptic(); openActionMenu(it); }}
                    style={({ pressed }) => [
                      styles.detailSecondaryBtn,
                      {
                        backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)",
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="ellipsis-horizontal" size={15} color={PRIMARY} />
                    <Text style={[styles.detailSecondaryBtnText, { color: PRIMARY }]}>{lo ? "ເພີ່ມເຕີມ" : "More"}</Text>
                  </Pressable>
                </View>
              </>
            );
          })()}
        </View>
      </Modal>

      {/* Print-QR modal — renders a scannable QR for the manifest id */}
      <Modal
        visible={qrItem !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setQrItem(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setQrItem(null)} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: isDark ? "#0f1224" : "#ffffff", paddingBottom: insets.bottom + 16, alignItems: "center" },
          ]}
        >
          <View style={styles.sheetHandle} />
          {qrItem && (
            <>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>
                {lo ? "QR ໃບກຳກັບ" : "Manifest QR"}
              </Text>
              <Text style={[styles.sheetSubtitle, { color: colors.textMuted }]}>{qrItem.ref}</Text>
              <View style={styles.qrCard}>
                <QRCodeDisplay value={qrItem.ref} size={200} color="#000000" backgroundColor="#ffffff" />
              </View>
              <Text style={[styles.qrHint, { color: colors.textMuted }]}>
                {lo ? "ສະແກນເພື່ອກວດສອບໃບກຳກັບ" : "Scan to verify this manifest"}
              </Text>
              <Pressable
                onPress={() => { haptic(); Share.share({ message: qrItem.ref }).catch(() => {}); }}
                style={({ pressed }) => [styles.detailPrimaryBtn, { backgroundColor: PRIMARY, opacity: pressed ? 0.85 : 1, alignSelf: "stretch", marginTop: 16 }]}
              >
                <Ionicons name="share-outline" size={15} color="#ffffff" />
                <Text style={styles.detailPrimaryBtnText}>{lo ? "ແຊລະຫັດ" : "Share ID"}</Text>
              </Pressable>
            </>
          )}
        </View>
      </Modal>
    </GradientBackground>
  );
}

// A labeled key/value row for the detail sheet — mirrors the sibling screens'
// InfoRow visual language.
function InfoRow({
  icon, label, value, colors, isDark,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  colors: any;
  isDark: boolean;
}) {
  return (
    <View style={[styles.infoRow, { borderBottomColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }]}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={2}>{value}</Text>
    </View>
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
}: { visible: boolean; lo: boolean; colors: any; isDark: boolean; insets: any; onClose: () => void; onAction: (kind: "workflow" | "assign" | "export") => void }) {
  const items: Array<{ kind: "workflow" | "assign" | "export"; icon: keyof typeof Ionicons.glyphMap; titleLo: string; titleEn: string; subLo: string; subEn: string; color: string }> = [
    { kind: "workflow", icon: "git-branch", titleLo: "Workflow", titleEn: "Workflow", subLo: "ຂັ້ນຕອນອອກໃບກຳກັບ", subEn: "Manifest issuance steps", color: "#0284c7" },
    { kind: "assign", icon: "people", titleLo: "ຕິດຕາມ & ມອບໝາຍ", titleEn: "Track & Assign", subLo: "ມອບໝາຍຄົນຂັບ ແລະ ຕິດຕາມ GPS", subEn: "Assign driver & GPS track", color: "#059669" },
    { kind: "export", icon: "download", titleLo: "Export", titleEn: "Export", subLo: "ດາວໂຫຼດ Manifest ເປັນ CSV", subEn: "Download as CSV", color: "#0f766e" },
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

function CreateSheet({
  visible, lo, colors, isDark, insets, onClose,
}: { visible: boolean; lo: boolean; colors: any; isDark: boolean; insets: any; onClose: () => void }) {
  type CreateAction = "scan" | "create" | "copy";
  const items: Array<{ key: CreateAction; icon: keyof typeof Ionicons.glyphMap; titleLo: string; titleEn: string; subLo: string; subEn: string; color: string }> = [
    { key: "scan",   icon: "scan-outline",      titleLo: "ສະແກນ E-Permit",          titleEn: "Scan E-Permit",      subLo: "ສະແກນ QR ຈາກໃບອະນຸຍາດ",          subEn: "Scan QR from permit",      color: "#0035bd" },
    { key: "create", icon: "create-outline",    titleLo: "ສ້າງ Manifest ໃໝ່",       titleEn: "Create Manifest",    subLo: "ປ້ອນຂໍ້ມູນດ້ວຍຕົນເອງ",          subEn: "Enter details manually",   color: "#0f766e" },
    { key: "copy",   icon: "duplicate-outline", titleLo: "ຄັດລອກຈາກ Manifest ເກົ່າ", titleEn: "Copy from Existing", subLo: "ໃຊ້ Manifest ກ່ອນເປັນແມ່ແບບ", subEn: "Reuse a previous manifest", color: "#059669" },
  ];

  const handleSelect = (key: CreateAction) => {
    haptic();
    onClose();
    // Wait for the dismiss animation/interaction to finish before pushing
    // the next route. InteractionManager is the RN-native way to do this —
    // no magic timeouts that drift when animation durations change.
    if (key === "create") {
      InteractionManager.runAfterInteractions(() => router.push("/transport-manifest-create"));
    }
    // "scan" and "copy" are not yet wired — they'll fall back to no-op for
    // now. When implemented, route them similarly here.
  };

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
          {lo ? "ສ້າງ Manifest ໃໝ່" : "New Manifest"}
        </Text>
        <Text style={[styles.sheetSubtitle, { color: colors.textMuted }]}>
          {lo ? "ເລືອກວິທີການເລີ່ມຕົ້ນ" : "Pick how to start"}
        </Text>
        {items.map((it) => (
          <Pressable
            key={it.titleEn}
            onPress={() => handleSelect(it.key)}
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

  // KPI grid (2 × 2)
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", marginTop: 12, rowGap: 8, columnGap: 8 },
  kpiCard: {
    width: "48.5%",
    minHeight: 76,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    justifyContent: "space-between",
  },
  kpiHeaderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  kpiIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  kpiCount: { fontSize: 22, fontWeight: "800" as const, letterSpacing: -0.3 },
  kpiLabel: { fontSize: 11, fontWeight: "600" as const, marginTop: 4 },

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
  itemTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  qrThumb: { width: 56, height: 56, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  refRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  refText: { fontSize: 14, fontWeight: "800" as const },
  refSub: { fontSize: 10 },
  newBadge: { backgroundColor: "#fb923c", paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 },
  newBadgeText: { color: "#ffffff", fontSize: 9, fontWeight: "800" as const, letterSpacing: 0.3 },
  permitChip: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  permitChipText: { fontSize: 10, fontWeight: "700" as const },

  // Company
  companyBlock: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  companyIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  companyName: { fontSize: 13, fontWeight: "700" as const },
  companyMetaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  mineralChip: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, alignSelf: "flex-start" },
  mineralChipText: { fontSize: 10, fontWeight: "700" as const },
  metaDot: { fontSize: 10 },
  metaText: { fontSize: 10, fontWeight: "500" as const, flexShrink: 1 },

  // Vehicle
  vehicleRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  vehicleChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  vehicleChipText: { fontSize: 11, fontWeight: "700" as const },
  vehicleSubText: { fontSize: 10, fontWeight: "500" as const },

  // Weight comparison
  weightBox: { flexDirection: "row", alignItems: "center", padding: 10, borderRadius: 12, borderWidth: 1, gap: 6 },
  weightCol: { flex: 1, gap: 4 },
  weightLabelRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  weightLabel: { fontSize: 9, fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 0.3 },
  weightValue: { fontSize: 14, fontWeight: "800" as const },
  weightArrow: { paddingHorizontal: 2 },
  syncChip: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, alignSelf: "flex-end" },
  syncChipText: { fontSize: 10, fontWeight: "700" as const },
  deltaValue: { fontSize: 13, fontWeight: "800" as const },

  // Checkpoint
  checkpointRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  checkpointIcon: { width: 22, height: 22, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  checkpointName: { flex: 1, fontSize: 12, fontWeight: "600" as const },
  checkpointCode: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  checkpointCodeText: { fontSize: 10, fontWeight: "700" as const },

  // Footer
  itemFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 7, paddingRight: 9, paddingVertical: 4, borderRadius: 999, flexShrink: 1 },
  statusPillText: { fontSize: 10, fontWeight: "700" as const },
  footerRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  iconActionBtn: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  printBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingLeft: 9, paddingRight: 11, paddingVertical: 7, borderRadius: 8 },
  printBtnText: { color: "#ffffff", fontSize: 11, fontWeight: "800" as const },

  // Empty
  emptyState: { alignItems: "center", paddingVertical: 40, gap: 8 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 14, fontWeight: "700" as const },
  emptySub: { fontSize: 12 },

  // FAB — same geometry as quota-sales / royalty-calc / mineral-movement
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

  // Detail sheet
  detailTitleRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 12 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, borderBottomWidth: 1 },
  infoLabel: { fontSize: 12, fontWeight: "600" as const, width: 96 },
  infoValue: { flex: 1, fontSize: 13, fontWeight: "700" as const, textAlign: "right" },
  detailActionRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  detailPrimaryBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 46, borderRadius: 12 },
  detailPrimaryBtnText: { color: "#ffffff", fontSize: 13, fontWeight: "800" as const },
  detailSecondaryBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 46, borderRadius: 12 },
  detailSecondaryBtnText: { fontSize: 13, fontWeight: "800" as const },

  // QR modal
  qrCard: { backgroundColor: "#ffffff", padding: 16, borderRadius: 16, marginTop: 8 },
  qrHint: { fontSize: 12, marginTop: 14, textAlign: "center" },
});

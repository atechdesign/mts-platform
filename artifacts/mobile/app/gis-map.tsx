import React, { useState, useMemo } from "react";
import {
  View,
  StyleSheet,
  Platform,
  Pressable,
  Modal,
  ScrollView,
  TextInput,
  Alert,
} from "react-native";
import { LaoText as Text } from "@/components/LaoText";
import { useSafeAreaInsets, EdgeInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme, ThemeColors } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import Colors from "@/constants/colors";
import { LinearGradient } from "expo-linear-gradient";
import GisMapView from "@/components/GisMapView";
import { Parcel, ParcelStatus, PARCEL_STATUS_COLORS } from "@/lib/gis-types";
import { useQuery } from "@tanstack/react-query";

const PRIMARY = Colors.primary;
const IS_WEB = Platform.OS === "web";

function formatKip(n: number): string {
  if (n === 0) return "—";
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",") + " ₭";
}

function formatDate(d: string | null): string {
  if (!d) return "—";
  const dt = new Date(d);
  return `${dt.getDate().toString().padStart(2, "0")}/${(dt.getMonth() + 1)
    .toString()
    .padStart(2, "0")}/${dt.getFullYear()}`;
}

// Concession sign_date/end_date are day-first text ("DD/MM/YYYY") but some rows
// may carry an ISO string. Parse both safely — never .split() unguarded — and
// return a millisecond timestamp, or null when unparseable.
function parseFlexibleDate(raw: unknown): number | null {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  // Day-first "DD/MM/YYYY" or "DD-MM-YYYY"
  const m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    let year = Number(m[3]);
    if (year < 100) year += 2000;
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const dt = new Date(year, month - 1, day);
    return Number.isNaN(dt.getTime()) ? null : dt.getTime();
  }
  // Fall back to ISO / native parsing.
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
}

// Preset date-range windows ("ຊ່ວງວັນທີ") — no calendar library. Returns the
// inclusive lower bound (ms) for the current preset, or null for "all".
type DateRangeKey = "all" | "month" | "quarter" | "year" | "d30";
function dateRangeLowerBound(key: DateRangeKey): number | null {
  const now = new Date();
  switch (key) {
    case "month":
      return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    case "quarter": {
      const q = Math.floor(now.getMonth() / 3) * 3;
      return new Date(now.getFullYear(), q, 1).getTime();
    }
    case "year":
      return new Date(now.getFullYear(), 0, 1).getTime();
    case "d30":
      return now.getTime() - 30 * 24 * 60 * 60 * 1000;
    default:
      return null;
  }
}
const DATE_RANGE_OPTS: Array<{ value: DateRangeKey; lo: string; en: string }> = [
  { value: "all", lo: "ທັງໝົດ", en: "All" },
  { value: "month", lo: "ເດືອນນີ້", en: "This month" },
  { value: "quarter", lo: "ໄຕມາດນີ້", en: "This quarter" },
  { value: "year", lo: "ປີນີ້", en: "This year" },
  { value: "d30", lo: "30 ວັນຜ່ານມາ", en: "Last 30 days" },
];

// Parcel plus the raw concession fields the map doesn't need but the filters do
// (mineral / company / province / sign date). Kept local so gis-types stays lean.
interface MapParcel extends Parcel {
  minerals: string[]; // distinct mineral names on this concession
  companyName: string;
  signDateMs: number | null;
}

// Convert a real concession project (GeoJSON polygon) into the Parcel shape the
// map renders. GeoJSON rings are [lng, lat]; the map wants {latitude, longitude}.
// Projects with no usable polygon (legacy ones stored only in system_config) are
// skipped here — they have no geometry to draw.
function mapConcessionToParcel(p: any): MapParcel | null {
  const ring = p?.polygon?.coordinates?.[0];
  if (!Array.isArray(ring) || ring.length < 3) return null;
  const coordinates = ring
    .filter((pt: any) => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(Number(pt[0])) && Number.isFinite(Number(pt[1])))
    .map((pt: any) => ({ latitude: Number(pt[1]), longitude: Number(pt[0]) }));
  if (coordinates.length < 3) return null;
  const cLat = coordinates.reduce((s, c) => s + c.latitude, 0) / coordinates.length;
  const cLng = coordinates.reduce((s, c) => s + c.longitude, 0) / coordinates.length;
  // Real DB approval_status values (ConcessionProjectStatus in mts-api):
  // draft | submitted | under_review | approved | rejected | suspended | expired
  // (nullable — legacy rows can be null; column default is 'approved').
  // suspended/expired/rejected are problem states → bucket as "alert" like
  // rejected; the trailing ?? keeps any unexpected future value from mislabeling
  // as a hard state.
  const statusMap: Record<string, ParcelStatus> = {
    approved: "approved",
    submitted: "in_progress",
    draft: "in_progress",
    under_review: "in_progress",
    rejected: "alert",
    suspended: "alert",
    expired: "alert",
  };
  const status = statusMap[String(p.approvalStatus ?? "").toLowerCase()] ?? "in_progress";
  const mineralList: string[] =
    Array.isArray(p.mineralsAllowed) && p.mineralsAllowed.length
      ? p.mineralsAllowed.map((m: any) => String(m).trim()).filter(Boolean)
      : p.mineralType
        ? [String(p.mineralType).trim()]
        : [];
  const minerals = mineralList.length ? mineralList.join(", ") : "—";
  const companyName = p.companyName || `TIN ${p.tin ?? p.id}`;
  return {
    id: `CP-${p.id}`,
    landTitleNo: companyName,
    permitNo: p.tin ? String(p.tin) : null,
    coordinates,
    centroid: { latitude: cLat, longitude: cLng },
    status,
    area: 0,
    landType: minerals,
    village: p.province || "—",
    district: p.province || "—",
    applicant: p.companyName ?? null,
    fee: 0,
    fine: 0,
    progressPercent: null,
    expiryDate: null,
    aiSummary: `ໂຄງການສຳປะທານ ${p.companyName ?? ""} — ${minerals}. ສະຖານະ: ${p.approvalStatus ?? "—"}.`,
    complianceScore: null,
    minerals: mineralList,
    companyName,
    signDateMs: parseFlexibleDate(p.signDate ?? p.sign_date),
  };
}

// "vacant" is intentionally excluded: concession projects never map to that
// bucket, so a vacant chip would always show 0 and blank the map when tapped.
const FILTER_ORDER: Array<ParcelStatus | "all"> = ["all", "approved", "in_progress", "alert"];
const CHIP_LABELS: Record<ParcelStatus | "all", string> = {
  all: "ທັງໝົດ",
  approved: "ອະນຸມັດ",
  in_progress: "ລໍຖ້າ",
  alert: "ຜິດກົດ",
  vacant: "ທີ່ດິນ",
};

export default function GisMapScreen() {
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const insets = useSafeAreaInsets();
  const webTop = IS_WEB ? 0 : 0;
  const webBottom = IS_WEB ? 34 : 0;
  const headerTop = insets.top + webTop;

  const [selected, setSelected] = useState<Parcel | null>(null);
  const [filterStatus, setFilterStatus] = useState<ParcelStatus | "all">("all");
  const [filterMineral, setFilterMineral] = useState<"all" | string>("all");
  const [filterCompany, setFilterCompany] = useState<"all" | string>("all");
  const [filterDateRange, setFilterDateRange] = useState<DateRangeKey>("all");
  // Which filter picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "mineral" | "company" | "dateRange">(null);
  const [showLegend, setShowLegend] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [latDelta, setLatDelta] = useState(0.034);
  const [zoomTo, setZoomTo] = useState<{ latitude: number; longitude: number; ts: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  // Real concession polygons from mts-api. pageSize is bumped because the list
  // endpoint clamps to 100 and there are ~163 concessions. When the API has no
  // polygon-bearing projects the map simply renders no parcels.
  const { data: concRaw } = useQuery<any>({
    queryKey: ["/api/concession-projects", "?pageSize=200"],
  });
  const SOURCE: MapParcel[] = useMemo(() => {
    const rows = Array.isArray(concRaw) ? concRaw : ((concRaw as any)?.data ?? []);
    return rows.map(mapConcessionToParcel).filter(Boolean) as MapParcel[];
  }, [concRaw]);

  // Distinct minerals / companies present in the data — feed the picker sheets
  // so options always match what's actually on the map.
  const mineralOptions = useMemo(
    () => Array.from(new Set(SOURCE.flatMap((p) => p.minerals).filter(Boolean))).sort(),
    [SOURCE]
  );
  const companyOptions = useMemo(
    () => Array.from(new Set(SOURCE.map((p) => p.companyName).filter(Boolean))).sort(),
    [SOURCE]
  );

  const haptic = () => {
    if (!IS_WEB) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleGps = async () => {
    if (IS_WEB) {
      Alert.alert("GPS", "ຟັງຊັ່ນ GPS ຮອງຮັບສະເພາະໃນ iOS/Android.");
      return;
    }
    setGpsLoading(true);
    haptic();
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("ບໍ່ໄດ້ຮັບອະນຸຍາດ", "ກະລຸນາອະນຸຍາດ GPS ໃນການຕັ້ງຄ່າ.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setZoomTo({ latitude: loc.coords.latitude, longitude: loc.coords.longitude, ts: Date.now() });
    } catch {
      Alert.alert("GPS ຜິດພາດ", "ບໍ່ສາມາດດຶງຕຳແໜ່ງໄດ້.");
    } finally {
      setGpsLoading(false);
    }
  };

  const filteredParcels = useMemo(() => {
    const lowerBound = dateRangeLowerBound(filterDateRange);
    let list = filterStatus === "all" ? SOURCE : SOURCE.filter((p) => p.status === filterStatus);
    if (filterMineral !== "all") {
      list = list.filter((p) => p.minerals.includes(filterMineral));
    }
    if (filterCompany !== "all") {
      list = list.filter((p) => p.companyName === filterCompany);
    }
    if (lowerBound !== null) {
      // Rows with an unparseable/missing sign date are excluded from a bounded
      // range (can't prove they fall inside it).
      list = list.filter((p) => p.signDateMs !== null && p.signDateMs >= lowerBound);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (p) =>
          p.landTitleNo.toLowerCase().includes(q) ||
          (p.applicant?.toLowerCase().includes(q) ?? false) ||
          p.village.toLowerCase().includes(q) ||
          p.district.toLowerCase().includes(q)
      );
    }
    return list;
  }, [SOURCE, filterStatus, filterMineral, filterCompany, filterDateRange, searchQuery]);

  const stats = useMemo(
    () => ({
      all: SOURCE.length,
      approved: SOURCE.filter((p) => p.status === "approved").length,
      in_progress: SOURCE.filter((p) => p.status === "in_progress").length,
      alert: SOURCE.filter((p) => p.status === "alert").length,
      vacant: SOURCE.filter((p) => p.status === "vacant").length,
    }),
    [SOURCE]
  );

  const showingParcels = latDelta <= 0.035;

  const headerH = 66;
  const searchH = 44;
  const chipTop = headerTop + headerH + searchH + 8;
  const chipRowH = 34;
  const dataFilterTop = chipTop + chipRowH + 7;

  return (
    <View style={[styles.container, { backgroundColor: "#030912" }]}>
      {/* ── FULL-SCREEN MAP (Leaflet on web, react-native-maps on iOS/Android) ── */}
      <GisMapView
        parcels={filteredParcels}
        selectedId={selected?.id ?? null}
        onSelectParcel={(parcel) => {
          haptic();
          setSelected(parcel as Parcel);
        }}
        onZoomChange={setLatDelta}
        zoomTo={zoomTo}
      />

      {/* ── HEADER GRADIENT OVERLAY ── */}
      <LinearGradient
        colors={["rgba(3,9,18,0.94)", "rgba(3,9,18,0.0)"]}
        style={[styles.headerGradient, { paddingTop: headerTop + 10 }]}
        pointerEvents="box-none"
      >
        <Pressable
          onPress={() => { haptic(); router.back(); }}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={20} color="#f0f4ff" />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>ແຜນທີ່ຕອນດິນ</Text>
          <Text style={styles.headerSub}>ນະຄອນຫຼວງ · Satellite + GeoJSON</Text>
        </View>
        <View style={styles.totalBadge}>
          <Text style={styles.totalNum}>{filteredParcels.length}</Text>
          <Text style={styles.totalLabel}>ຕອນ</Text>
        </View>
      </LinearGradient>

      {/* ── SEARCH BAR ── */}
      <View
        style={[
          styles.searchBar,
          {
            top: headerTop + headerH,
            borderColor: searchFocused ? PRIMARY : "rgba(255,255,255,0.14)",
          },
        ]}
      >
        <Ionicons name="search-outline" size={16} color="rgba(255,255,255,0.5)" />
        <TextInput
          style={styles.searchInput}
          placeholder="ຄົ້ນຫາ ເລກທີ, ຊື່ຈ້ອ, ບ້ານ, ເມືອງ..."
          placeholderTextColor="rgba(255,255,255,0.35)"
          value={searchQuery}
          onChangeText={setSearchQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        {searchQuery.length > 0 && !IS_WEB && (
          <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color="rgba(255,255,255,0.4)" />
          </Pressable>
        )}
      </View>

      {/* ── FILTER CHIPS ── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.filterScroll, { top: chipTop }]}
        contentContainerStyle={[styles.chipRow, { flexDirection: "row" }]}
      >
        {FILTER_ORDER.map((s) => {
          const isActive = filterStatus === s;
          const colorVal = s === "all" ? PRIMARY : PARCEL_STATUS_COLORS[s as ParcelStatus].chipBg;
          return (
            <Pressable
              key={s}
              onPress={() => { haptic(); setFilterStatus(s); }}
              style={[
                styles.filterChip,
                {
                  backgroundColor: isActive ? colorVal : "rgba(10,16,34,0.88)",
                  borderColor: isActive ? colorVal : "rgba(255,255,255,0.14)",
                },
              ]}
            >
              {s !== "all" && (
                <View style={[styles.chipDot, { backgroundColor: isActive ? "#fff" : colorVal }]} />
              )}
              <Text style={[styles.chipText, { color: isActive ? "#fff" : "rgba(255,255,255,0.85)" }]}>
                {CHIP_LABELS[s]}
              </Text>
              <View style={[styles.chipCount, { backgroundColor: isActive ? "rgba(255,255,255,0.22)" : `${colorVal}1A` }]}>
                <Text style={[styles.chipCountText, { color: isActive ? "#fff" : colorVal }]}>
                  {stats[s]}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* ── DATA FILTER CHIPS (mineral / company / date-range) ── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.filterScroll, { top: dataFilterTop }]}
        contentContainerStyle={[styles.chipRow, { flexDirection: "row" }]}
      >
        <DataFilterChip
          icon="diamond-outline"
          active={filterMineral !== "all"}
          label={filterMineral === "all" ? (lo ? "ແຮ່ທາດ" : "Mineral") : filterMineral}
          onPress={() => { haptic(); setFilterSheet("mineral"); }}
        />
        <DataFilterChip
          icon="business-outline"
          active={filterCompany !== "all"}
          label={filterCompany === "all" ? (lo ? "ທຸກບໍລິສັດ" : "All companies") : filterCompany}
          onPress={() => { haptic(); setFilterSheet("company"); }}
        />
        <DataFilterChip
          icon="calendar-outline"
          active={filterDateRange !== "all"}
          label={
            filterDateRange === "all"
              ? (lo ? "ຊ່ວງວັນທີ" : "Date range")
              : (() => {
                  const o = DATE_RANGE_OPTS.find((x) => x.value === filterDateRange)!;
                  return lo ? o.lo : o.en;
                })()
          }
          onPress={() => { haptic(); setFilterSheet("dateRange"); }}
        />
      </ScrollView>

      {/* ── FILTER PICKER SHEET — mineral / company / date-range ── */}
      <Modal
        visible={filterSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheet(null)}
        statusBarTranslucent
      >
        <Pressable style={styles.backdrop} onPress={() => setFilterSheet(null)} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: isDark ? "#0a1020" : "#fff",
              paddingBottom: Math.max(insets.bottom, webBottom) + 20,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.12)" }]} />
          <Text style={[styles.filterSheetTitle, { color: colors.text }]}>
            {filterSheet === "mineral"
              ? (lo ? "ເລືອກແຮ່ທາດ" : "Select Mineral")
              : filterSheet === "company"
                ? (lo ? "ເລືອກບໍລິສັດ" : "Select Company")
                : (lo ? "ເລືອກຊ່ວງວັນທີ" : "Select Date Range")}
          </Text>
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {(() => {
              type Opt = { value: string; label: string };
              let current: string;
              let options: Opt[];
              if (filterSheet === "mineral") {
                current = filterMineral;
                options = [
                  { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                  ...mineralOptions.map((m) => ({ value: m, label: m })),
                ];
              } else if (filterSheet === "company") {
                current = filterCompany;
                options = [
                  { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                  ...companyOptions.map((c) => ({ value: c, label: c })),
                ];
              } else {
                current = filterDateRange;
                options = DATE_RANGE_OPTS.map((o) => ({ value: o.value, label: lo ? o.lo : o.en }));
              }
              return options.map((opt) => {
                const isSel = current === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptic();
                      if (filterSheet === "mineral") setFilterMineral(opt.value);
                      else if (filterSheet === "company") setFilterCompany(opt.value);
                      else setFilterDateRange(opt.value as DateRangeKey);
                      setFilterSheet(null);
                    }}
                    style={({ pressed }) => [
                      styles.filterOptRow,
                      {
                        borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                        backgroundColor: isSel
                          ? `${PRIMARY}14`
                          : pressed
                            ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)")
                            : "transparent",
                      },
                    ]}
                  >
                    <Text
                      style={[styles.filterOptText, { color: isSel ? PRIMARY : colors.text }]}
                      numberOfLines={1}
                    >
                      {opt.label}
                    </Text>
                    {isSel && <Ionicons name="checkmark" size={18} color={PRIMARY} />}
                  </Pressable>
                );
              });
            })()}
          </ScrollView>
        </View>
      </Modal>

      {/* ── GPS BUTTON ── */}
      <Pressable
        onPress={handleGps}
        style={[styles.gpsBtn, { bottom: insets.bottom + webBottom + 28 }]}
      >
        <Ionicons name={gpsLoading ? "sync-outline" : "locate-outline"} size={20} color={PRIMARY} />
      </Pressable>

      {/* ── LEGEND ── */}
      {showLegend ? (
        <View style={[styles.legendBox, { bottom: insets.bottom + webBottom + 28 }]}>
          <View style={styles.legendHeader}>
            <Text style={styles.legendTitle}>ຄຳອະທິບາຍ</Text>
            <Pressable onPress={() => setShowLegend(false)} hitSlop={8}>
              <Ionicons name="close" size={13} color="rgba(255,255,255,0.5)" />
            </Pressable>
          </View>
          {(["approved", "in_progress", "alert", "vacant"] as ParcelStatus[]).map((s) => {
            const sc = PARCEL_STATUS_COLORS[s];
            return (
              <View key={s} style={styles.legendRow}>
                <View style={[styles.legendSwatch, { backgroundColor: sc.fill, borderColor: sc.stroke }]} />
                <Text style={styles.legendLabel}>{sc.label}</Text>
              </View>
            );
          })}
        </View>
      ) : (
        <Pressable
          onPress={() => setShowLegend(true)}
          style={[styles.legendToggle, { bottom: insets.bottom + webBottom + 28 }]}
        >
          <Ionicons name="information-circle-outline" size={20} color={PRIMARY} />
        </Pressable>
      )}

      {/* ── ZOOM STATUS BAR ── */}
      <View
        style={[styles.zoomBar, { bottom: insets.bottom + webBottom }]}
        pointerEvents="none"
      >
        <Ionicons
          name={showingParcels ? "map-outline" : "earth-outline"}
          size={13}
          color={showingParcels ? "#22c55e" : "rgba(255,255,255,0.5)"}
        />
        <Text style={[styles.zoomBarText, { color: showingParcels ? "#22c55e" : "rgba(255,255,255,0.5)" }]}>
          {showingParcels
            ? `ສະແດງ ${filteredParcels.length} ຕອນດິນ — ກົດເລືອກໄດ້ທຸກຕອນ`
            : "ຊູມເຂົ້ານຳໃຊ້ເພື່ອດູ Polygon ຕອນດິນ"}
        </Text>
      </View>

      {/* ── PARCEL DETAIL SHEET ── */}
      <ParcelDetailSheet
        parcel={selected}
        colors={colors}
        isDark={isDark}
        insets={insets}
        webBottom={webBottom}
        onClose={() => setSelected(null)}
      />
    </View>
  );
}

function ParcelDetailSheet({
  parcel, colors, isDark, insets, webBottom, onClose,
}: {
  parcel: Parcel | null;
  colors: ThemeColors;
  isDark: boolean;
  insets: EdgeInsets;
  webBottom: number;
  onClose: () => void;
}) {
  if (!parcel) return null;
  const scheme = PARCEL_STATUS_COLORS[parcel.status];

  const doAction = (action: string) => {
    if (!IS_WEB) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (action === "inspection") {
      onClose();
      router.push("/field-incident");
      return;
    }
    const msgs: Record<string, string> = {
      document: `ກຳລັງເປີດ ນສ.3 ແລະ ແບບຜັງຂອງ ${parcel.landTitleNo}`,
      audit: `ກຳລັງສ້າງລາຍງານ AI ສຳລັບ ${parcel.landTitleNo}`,
    };
    Alert.alert("ກຳລັງດຳເນີນການ", msgs[action] ?? action, [{ text: "ຕົກລົງ" }]);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: isDark ? "#0a1020" : "#fff",
            paddingBottom: Math.max(insets.bottom, webBottom) + 20,
          },
        ]}
      >
        <View style={[styles.handle, { backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.12)" }]} />

        {/* Status + expiry */}
        <View style={styles.sheetTopRow}>
          <View style={[styles.statusPill, { backgroundColor: scheme.chipBg + "1A", borderColor: scheme.chipBg + "50" }]}>
            <View style={[styles.pillDot, { backgroundColor: scheme.chipBg }]} />
            <Text style={[styles.pillText, { color: scheme.chipBg }]}>{scheme.label}</Text>
            {parcel.complianceScore !== null && (
              <Text style={[styles.pillScore, { color: scheme.chipBg }]}> {parcel.complianceScore}%</Text>
            )}
          </View>
          {parcel.expiryDate && (
            <View style={styles.expiryBadge}>
              <Ionicons name="time-outline" size={11} color="#f59e0b" />
              <Text style={styles.expiryText}>{formatDate(parcel.expiryDate)}</Text>
            </View>
          )}
        </View>

        <Text style={[styles.titleText, { color: PRIMARY }]}>{parcel.landTitleNo}</Text>
        <Text style={[styles.locationText, { color: colors.textMuted }]}>
          {parcel.village} · {parcel.district}
        </Text>

        {parcel.permitNo && (
          <View style={styles.permitRow}>
            <Ionicons name="document-text-outline" size={13} color={colors.textMuted} />
            <Text style={[styles.permitNoText, { color: colors.textSecondary }]}>
              ໃບອະນຸຍາດ: <Text style={{ color: PRIMARY, fontWeight: "700" as const }}>{parcel.permitNo}</Text>
            </Text>
          </View>
        )}

        {/* Progress bar */}
        {parcel.progressPercent !== null && (
          <View style={[styles.progressBox, { borderColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)", backgroundColor: isDark ? "rgba(255,255,255,0.03)" : `${PRIMARY}05` }]}>
            <View style={styles.progressHeaderRow}>
              <Text style={[styles.progressLabel, { color: colors.textMuted }]}>ຂັ້ນຕອນການກໍ່ສ້າງ</Text>
              <Text style={[styles.progressPct, { color: PRIMARY }]}>{parcel.progressPercent}%</Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)" }]}>
              <LinearGradient
                colors={["#0035BD", "#0f766e"]}
                style={[styles.progressFill, { width: `${parcel.progressPercent}%` as any }]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              />
            </View>
          </View>
        )}

        {/* Info grid */}
        <View style={[styles.infoBox, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : `${PRIMARY}04`, borderColor: isDark ? "rgba(255,255,255,0.07)" : `${PRIMARY}10` }]}>
          <InfoRow icon="person-outline" label="ຜູ້ຍື່ນ" value={parcel.applicant ?? "ບໍ່ມີ"} colors={colors} />
          <InfoRow icon="layers-outline" label="ປະເພດ" value={parcel.landType} colors={colors} />
          <InfoRow icon="resize-outline" label="ເນື້ອທີ່" value={`${parcel.area.toLocaleString("en-US")} m²`} colors={colors} />
          <InfoRow icon="cash-outline" label="ຄ່າທຳນຽມ" value={formatKip(parcel.fee)} colors={colors} valueColor="#22c55e" />
          {parcel.fine > 0
            ? <InfoRow icon="warning-outline" label="ຄ່າປັບ" value={formatKip(parcel.fine)} colors={colors} valueColor="#ef4444" last />
            : <InfoRow icon="calendar-outline" label="ໝົດອາຍຸ" value={formatDate(parcel.expiryDate)} colors={colors} last />
          }
        </View>

        {/* AI Summary */}
        <View style={[styles.aiBox, { backgroundColor: isDark ? "rgba(251,191,36,0.07)" : "rgba(251,191,36,0.09)", borderColor: isDark ? "rgba(251,191,36,0.22)" : "rgba(251,191,36,0.38)" }]}>
          <View style={styles.aiHeader}>
            <LinearGradient colors={["#0035BD", "#0f766e"]} style={styles.aiIconBox} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              <Ionicons name="sparkles" size={11} color="#fff" />
            </LinearGradient>
            <Text style={[styles.aiTitle, { color: "#b45309" }]}>ສະຫຼຸບ AI Audit</Text>
          </View>
          <Text style={[styles.aiText, { color: isDark ? "#fbbf24" : "#92400e" }]}>{parcel.aiSummary}</Text>
        </View>

        {/* Actions */}
        <View style={styles.actionRow}>
          <Pressable style={({ pressed }) => [styles.actionWrap, { opacity: pressed ? 0.82 : 1 }]} onPress={() => doAction("document")}>
            <LinearGradient colors={["#0035BD", "#1a5ff5"]} style={styles.actionGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              <Ionicons name="document-text-outline" size={15} color="#fff" />
              <Text style={styles.actionText}>ນສ.3 / ແບບຜັງ</Text>
            </LinearGradient>
          </Pressable>
          <Pressable style={({ pressed }) => [styles.actionWrap, { opacity: pressed ? 0.82 : 1 }]} onPress={() => doAction("audit")}>
            <LinearGradient colors={["#0f766e", "#a855f7"]} style={styles.actionGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              <Ionicons name="sparkles-outline" size={15} color="#fff" />
              <Text style={styles.actionText}>AI ກວດສອບ</Text>
            </LinearGradient>
          </Pressable>
        </View>
        <Pressable
          style={({ pressed }) => [styles.inspectionBtn, { borderColor: isDark ? "rgba(255,255,255,0.15)" : `${PRIMARY}30`, backgroundColor: isDark ? "rgba(255,255,255,0.04)" : `${PRIMARY}06`, opacity: pressed ? 0.75 : 1 }]}
          onPress={() => doAction("inspection")}
        >
          <Ionicons name="create-outline" size={16} color={PRIMARY} />
          <Text style={[styles.inspectionText, { color: PRIMARY }]}>ລາຍງານໜ້າງານ (Field Inspection)</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

function InfoRow({ icon, label, value, colors, valueColor, last }: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  colors: ThemeColors;
  valueColor?: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider }]}>
      <Ionicons name={icon} size={14} color={colors.textMuted} style={styles.infoIcon} />
      <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: valueColor ?? colors.text }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

// Data-filter chip (mineral / company / date-range). Styled to match the status
// chips but with a chevron and a PRIMARY active tint that shows the picked value.
function DataFilterChip({
  icon, label, active, onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.filterChip,
        {
          maxWidth: 220,
          backgroundColor: active ? `${PRIMARY}E6` : "rgba(10,16,34,0.88)",
          borderColor: active ? PRIMARY : "rgba(255,255,255,0.14)",
        },
      ]}
    >
      <Ionicons name={icon} size={13} color={active ? "#fff" : "rgba(255,255,255,0.7)"} />
      <Text
        style={[styles.chipText, { color: active ? "#fff" : "rgba(255,255,255,0.85)" }]}
        numberOfLines={1}
      >
        {label}
      </Text>
      <Ionicons name="chevron-down" size={12} color={active ? "#fff" : "rgba(255,255,255,0.55)"} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  headerGradient: {
    position: "absolute",
    top: 0, left: 0, right: 0,
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 10,
    zIndex: 10,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 12,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  headerCenter: { flex: 1, alignItems: "center" },
  headerTitle: { fontSize: 17, fontWeight: "700" as const, color: "#f0f4ff" },
  headerSub: { fontSize: 10, fontWeight: "500" as const, color: "rgba(255,255,255,0.5)", marginTop: 1 },
  totalBadge: {
    flexDirection: "row", alignItems: "baseline", gap: 2,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10,
    backgroundColor: `${PRIMARY}18`, borderWidth: 1, borderColor: `${PRIMARY}30`,
  },
  totalNum: { fontSize: 16, fontWeight: "800" as const, color: PRIMARY },
  totalLabel: { fontSize: 10, fontWeight: "600" as const, color: PRIMARY },

  searchBar: {
    position: "absolute", left: 14, right: 14, height: 44,
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 12, borderRadius: 14, borderWidth: 1,
    backgroundColor: "rgba(10,16,34,0.92)",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2, shadowRadius: 8, elevation: 5,
    zIndex: 10,
  },
  searchInput: { flex: 1, fontSize: 13, color: "#f0f4ff", padding: 0 },

  filterScroll: { position: "absolute", left: 0, right: 0, zIndex: 10 },
  chipRow: { paddingHorizontal: 14, paddingVertical: 0, gap: 7, flexDirection: "row" },
  filterChip: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 11, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2, shadowRadius: 4, elevation: 3,
  },
  chipDot: { width: 7, height: 7, borderRadius: 3.5 },
  chipText: { fontSize: 12, fontWeight: "600" as const },
  chipCount: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 8, minWidth: 18, alignItems: "center" },
  chipCountText: { fontSize: 10, fontWeight: "700" as const },

  gpsBtn: {
    position: "absolute", right: 14,
    width: 44, height: 44, borderRadius: 13,
    backgroundColor: "rgba(10,16,34,0.92)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.14)",
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2, shadowRadius: 6, elevation: 5,
    zIndex: 10,
  },

  legendBox: {
    position: "absolute", left: 14, padding: 12, borderRadius: 14,
    backgroundColor: "rgba(10,16,34,0.92)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.12)",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2, shadowRadius: 6, elevation: 5,
    gap: 6, minWidth: 162, zIndex: 10,
  },
  legendHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  legendTitle: { fontSize: 10, fontWeight: "700" as const, color: "rgba(255,255,255,0.6)", textTransform: "uppercase" as const, letterSpacing: 0.9 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  legendSwatch: { width: 18, height: 10, borderRadius: 3, borderWidth: 2 },
  legendLabel: { fontSize: 11, fontWeight: "500" as const, color: "rgba(255,255,255,0.85)" },
  legendToggle: {
    position: "absolute", left: 14,
    width: 44, height: 44, borderRadius: 13,
    backgroundColor: "rgba(10,16,34,0.92)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.14)",
    alignItems: "center", justifyContent: "center", zIndex: 10,
  },

  zoomBar: {
    position: "absolute", left: 0, right: 0,
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, paddingVertical: 8,
    backgroundColor: "rgba(3,9,18,0.8)",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.08)",
    zIndex: 10,
  },
  zoomBarText: { fontSize: 11, fontWeight: "500" as const },

  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: {
    borderTopLeftRadius: 26, borderTopRightRadius: 26,
    padding: 20,
    shadowColor: "#000", shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.25, shadowRadius: 22, elevation: 30,
  },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },

  // Filter picker sheet
  filterSheetTitle: { fontSize: 16, fontWeight: "800" as const, marginBottom: 12 },
  filterOptRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    gap: 10, paddingHorizontal: 14, paddingVertical: 14,
    borderRadius: 12, borderWidth: 1, marginBottom: 8,
  },
  filterOptText: { fontSize: 14, fontWeight: "600" as const, flex: 1 },

  sheetTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, borderWidth: 1 },
  pillDot: { width: 8, height: 8, borderRadius: 4 },
  pillText: { fontSize: 12, fontWeight: "600" as const },
  pillScore: { fontSize: 12, fontWeight: "700" as const },
  expiryBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: "rgba(245,158,11,0.4)", backgroundColor: "rgba(245,158,11,0.08)" },
  expiryText: { fontSize: 10, fontWeight: "600" as const, color: "#f59e0b" },

  titleText: { fontSize: 18, fontWeight: "800" as const, marginBottom: 2 },
  locationText: { fontSize: 12, marginBottom: 6 },
  permitRow: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 12 },
  permitNoText: { fontSize: 13 },

  progressBox: { borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 12, gap: 8 },
  progressHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  progressLabel: { fontSize: 12, fontWeight: "500" as const },
  progressPct: { fontSize: 13, fontWeight: "700" as const },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 3 },

  infoBox: { borderRadius: 14, borderWidth: 1, marginBottom: 12, overflow: "hidden" },
  infoRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 11, gap: 8 },
  infoIcon: { width: 20 },
  infoLabel: { fontSize: 12, fontWeight: "500" as const, width: 74 },
  infoValue: { flex: 1, fontSize: 13, fontWeight: "600" as const, textAlign: "right" },

  aiBox: { borderRadius: 14, borderWidth: 1, padding: 12, marginBottom: 14, gap: 6 },
  aiHeader: { flexDirection: "row", alignItems: "center", gap: 7 },
  aiIconBox: { width: 22, height: 22, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  aiTitle: { fontSize: 12, fontWeight: "700" as const },
  aiText: { fontSize: 12, lineHeight: 18 },

  actionRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  actionWrap: { flex: 1 },
  actionGrad: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 13, borderRadius: 14 },
  actionText: { color: "#fff", fontSize: 13, fontWeight: "700" as const },
  inspectionBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, paddingVertical: 13, borderRadius: 14, borderWidth: 1.5 },
  inspectionText: { fontSize: 13, fontWeight: "600" as const },
});

import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  ActivityIndicator,
  RefreshControl,
  Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import Colors from "@/constants/colors";
import { useQuery, useQueryClient } from "@tanstack/react-query";

const PRIMARY = Colors.primary;
const H_PAD = 16;
const DAY_MS = 86400000;

const PROJECTS_KEY = ["/api/concession-projects", "?pageSize=200"] as const;
// Use /api/concession-fees/summary — it returns the flat snake_case fields this
// screen reads (total_central_lak / total_provincial_lak / matched_companies).
// The /api/gov-revenue/concession-fees/summary endpoint returns a different
// shape ({ totals:{amount,companies}, byYear, ... }) with none of those keys, so
// pointing at it made every fee value render ₭0 / 0 companies.
const FEES_KEY = ["/api/concession-fees/summary"] as const;

const num = (v: any) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const fmtMoney = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });

// Parse a DD/MM/YYYY (day-first) text date safely. Returns null when any part
// is missing or non-numeric so the row is excluded from buckets rather than
// silently mis-parsed (new Date() flips day/month for day-first strings).
function parseDayFirst(raw: any): Date | null {
  if (!raw || typeof raw !== "string") return null;
  const parts = raw.split("/");
  if (parts.length !== 3) return null;
  const dd = Number(parts[0]);
  const mm = Number(parts[1]);
  const yyyy = Number(parts[2]);
  if (!Number.isFinite(dd) || !Number.isFinite(mm) || !Number.isFinite(yyyy)) return null;
  if (!dd || !mm || !yyyy) return null;
  const d = new Date(yyyy, mm - 1, dd);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

// Colour for the days-left badge based on urgency bucket.
function badgeColor(daysLeft: number): string {
  if (daysLeft < 0) return "#dc2626"; // expired — red
  if (daysLeft <= 30) return "#ea580c"; // ≤30 — orange
  if (daysLeft <= 60) return "#d97706"; // ≤60 — amber
  return "#64748b"; // ≤90 — gray
}

// Which urgency bucket a days-left value falls in — the same edges the KPI
// cards count, reused so tapping a KPI filters the list to exactly its bucket.
type BucketId = "all" | "expired" | "due30" | "due60" | "due90";
function bucketOf(daysLeft: number): Exclude<BucketId, "all"> {
  if (daysLeft < 0) return "expired";
  if (daysLeft <= 30) return "due30";
  if (daysLeft <= 60) return "due60";
  return "due90";
}

// Date-range presets applied to a concession's END date (its expiry). No
// calendar lib — just window edges relative to now. `null` bounds = open-ended.
type RangeId = "all" | "month" | "quarter" | "year" | "d30";
function rangeWindow(id: RangeId): { from: number | null; to: number | null } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (id) {
    case "month":
      return { from: new Date(y, m, 1).getTime(), to: new Date(y, m + 1, 0, 23, 59, 59, 999).getTime() };
    case "quarter": {
      const q = Math.floor(m / 3);
      return { from: new Date(y, q * 3, 1).getTime(), to: new Date(y, q * 3 + 3, 0, 23, 59, 59, 999).getTime() };
    }
    case "year":
      return { from: new Date(y, 0, 1).getTime(), to: new Date(y, 11, 31, 23, 59, 59, 999).getTime() };
    case "d30":
      return { from: Date.now(), to: Date.now() + 30 * DAY_MS };
    default:
      return { from: null, to: null };
  }
}

// Lao ຄຳ/ຄໍາ etc. differ only by Unicode composition — normalise so the same
// mineral doesn't split into two picker options / filter values.
const norm = (s: string) => {
  try {
    return s.normalize("NFKC").trim();
  } catch {
    return s.trim();
  }
};

interface WatchRow {
  id: string;
  companyName: string;
  province: string;
  mineralType: string;
  endText: string;
  daysLeft: number;
  expiryMs: number;
}

export default function ConcessionWatchlistScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const qc = useQueryClient();

  const [refreshing, setRefreshing] = useState(false);
  // Data filters — all applied inside the watchlist useMemo below.
  const [bucket, setBucket] = useState<BucketId>("all");       // urgency bucket (KPI card = tab)
  const [filterCompany, setFilterCompany] = useState<string>("all");   // ທຸກບໍລິສັດ / all-companies
  const [filterMineral, setFilterMineral] = useState<string>("all");   // ແຮ່
  const [filterProvince, setFilterProvince] = useState<string>("all"); // ແຂວງ
  const [filterRange, setFilterRange] = useState<RangeId>("all");      // ຊ່ວງວັນທີ (expiry window)
  // Which picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "company" | "mineral" | "province" | "range">(null);

  const { data: projectsRaw, isLoading: loadingProjects } = useQuery<any>({ queryKey: PROJECTS_KEY });
  const { data: feesRaw, isLoading: loadingFees } = useQuery<any>({ queryKey: FEES_KEY });

  const haptic = useCallback(() => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["/api/concession-projects"] }),
      qc.invalidateQueries({ queryKey: FEES_KEY }),
    ]);
    setRefreshing(false);
  }, [qc]);

  const fees = feesRaw ?? {};

  // Full watchlist (expired OR within 90 days) + per-bucket counts, BEFORE the
  // user's data filters. `buckets` always reflects the whole set so the KPI
  // cards keep meaning even while a filter is active.
  const { buckets, allWatch } = useMemo(() => {
    // /api/concession-projects returns okPaginated -> { status, data:[...], pagination }.
    // Extract defensively so a bare array, an envelope, or a malformed response
    // all yield an array (never a non-iterable that would throw in for...of).
    const rows: any[] = Array.isArray(projectsRaw)
      ? projectsRaw
      : Array.isArray(projectsRaw?.data)
        ? projectsRaw.data
        : [];
    const b = { expired: 0, due30: 0, due60: 0, due90: 0 };
    const list: WatchRow[] = [];
    for (const r of rows) {
      const endText = String(r?.endDate ?? "");
      const expiry = parseDayFirst(endText);
      if (!expiry) continue; // no valid date → excluded from buckets & list
      const daysLeft = Math.round((expiry.getTime() - Date.now()) / DAY_MS);
      if (daysLeft < 0) b.expired += 1;
      else if (daysLeft <= 30) b.due30 += 1;
      else if (daysLeft <= 60) b.due60 += 1;
      else if (daysLeft <= 90) b.due90 += 1;
      // watchlist = expired OR within 90 days
      if (daysLeft <= 90) {
        list.push({
          id: String(r?.id ?? ""),
          companyName: String(r?.companyName ?? (lo ? "ບໍ່ມີຊື່" : "Unnamed")),
          province: String(r?.province ?? ""),
          mineralType: String(r?.mineralType ?? ""),
          endText,
          daysLeft,
          expiryMs: expiry.getTime(),
        });
      }
    }
    list.sort((a, z) => a.daysLeft - z.daysLeft); // soonest (most expired) first
    return { buckets: b, allWatch: list };
  }, [projectsRaw, lo]);

  // Picker option sources — distinct values present in the (unfiltered)
  // watchlist, normalised + sorted, so options always match real rows.
  const companyOptions = useMemo(
    () => Array.from(new Set(allWatch.map((x) => norm(x.companyName)).filter(Boolean))).sort(),
    [allWatch],
  );
  const mineralOptions = useMemo(
    () => Array.from(new Set(allWatch.map((x) => norm(x.mineralType)).filter(Boolean))).sort(),
    [allWatch],
  );
  const provinceOptions = useMemo(
    () => Array.from(new Set(allWatch.map((x) => norm(x.province)).filter(Boolean))).sort(),
    [allWatch],
  );

  // Apply the active data filters to the watchlist.
  const watchlist = useMemo(() => {
    const win = rangeWindow(filterRange);
    return allWatch.filter((x) => {
      const matchBucket = bucket === "all" || bucketOf(x.daysLeft) === bucket;
      const matchCompany = filterCompany === "all" || norm(x.companyName) === filterCompany;
      const matchMineral = filterMineral === "all" || norm(x.mineralType) === filterMineral;
      const matchProvince = filterProvince === "all" || norm(x.province) === filterProvince;
      const matchRange =
        (win.from == null || x.expiryMs >= win.from) &&
        (win.to == null || x.expiryMs <= win.to);
      return matchBucket && matchCompany && matchMineral && matchProvince && matchRange;
    });
  }, [allWatch, bucket, filterCompany, filterMineral, filterProvince, filterRange]);

  const filtersActive =
    bucket !== "all" ||
    filterCompany !== "all" ||
    filterMineral !== "all" ||
    filterProvince !== "all" ||
    filterRange !== "all";

  const clearFilters = useCallback(() => {
    haptic();
    setBucket("all");
    setFilterCompany("all");
    setFilterMineral("all");
    setFilterProvince("all");
    setFilterRange("all");
  }, [haptic]);

  // Labels for the date-range presets.
  const RANGE_LABELS: Record<RangeId, { lo: string; en: string }> = useMemo(
    () => ({
      all: { lo: "ທັງໝົດ", en: "All" },
      month: { lo: "ເດືອນນີ້", en: "This month" },
      quarter: { lo: "ໄຕມາດນີ້", en: "This quarter" },
      year: { lo: "ປີນີ້", en: "This year" },
      d30: { lo: "ໃນ 30 ວັນຂ້າງໜ້າ", en: "Next 30 days" },
    }),
    [],
  );

  const cardBg = isDark ? "rgba(255,255,255,0.05)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

  const kpis = useMemo(
    () => [
      { id: "expired" as const, label: lo ? "ໝົດອາຍຸ" : "Expired", value: buckets.expired, icon: "alert-circle" as const, color: "#dc2626" },
      { id: "due30" as const, label: lo ? "≤30 ວັນ" : "Within 30d", value: buckets.due30, icon: "time" as const, color: "#ea580c" },
      { id: "due60" as const, label: lo ? "≤60 ວັນ" : "Within 60d", value: buckets.due60, icon: "time-outline" as const, color: "#d97706" },
      { id: "due90" as const, label: lo ? "≤90 ວັນ" : "Within 90d", value: buckets.due90, icon: "calendar-outline" as const, color: "#64748b" },
    ],
    [buckets, lo],
  );

  const totalCentral = num(fees.total_central_lak);
  const totalProvincial = num(fees.total_provincial_lak);
  const totalFees = totalCentral + totalProvincial;
  const matchedCompanies = num(fees.matched_companies);

  const loadingFirst = loadingProjects && loadingFees && !projectsRaw && !feesRaw;

  return (
    <GradientBackground>
      <View style={[s.header, { paddingTop: insets.top + 4 }]}>
        <Pressable
          onPress={() => { haptic(); router.back(); }}
          style={[s.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)" }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {lo ? "ສຳປະທານ — ໃກ້ໝົດອາຍຸ & ຄ່າສຳປະທານ" : "Concessions — Expiry & Fees"}
          </Text>
          <Text style={[s.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
            {lo ? "ຕິດຕາມວັນໝົດອາຍຸ ແລະ ຄ່າສຳປະທານ" : "Expiry watchlist & fee summary"}
          </Text>
        </View>
      </View>

      {loadingFirst ? (
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={PRIMARY} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: H_PAD, paddingBottom: insets.bottom + 100, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        >
          {/* Expiry KPIs — each card is a bucket filter (tap to filter the list
              to that urgency bucket; tap again to clear). */}
          <View style={s.kpiGrid}>
            {kpis.map((k) => {
              const active = bucket === k.id;
              return (
                <Pressable
                  key={k.label}
                  onPress={() => { haptic(); setBucket(active ? "all" : k.id); }}
                  style={({ pressed }) => [
                    s.kpiCard,
                    {
                      backgroundColor: active ? k.color + "14" : cardBg,
                      borderColor: active ? k.color : cardBorder,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <View style={[s.kpiIcon, { backgroundColor: k.color + "18" }]}>
                    <Ionicons name={k.icon} size={16} color={k.color} />
                  </View>
                  <Text style={[s.kpiValue, { color: colors.text }]}>{k.value}</Text>
                  <Text style={[s.kpiLabel, { color: active ? k.color : colors.textMuted }]} numberOfLines={1}>{k.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {/* Data filter chips — company / mineral / province / date-range.
              Each opens a picker sheet; active chips tint + show the value. */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.filterRow}
          >
            {([
              { key: "company" as const, icon: "business-outline" as const, value: filterCompany, defaultLo: "ທຸກບໍລິສັດ", defaultEn: "All companies" },
              { key: "mineral" as const, icon: "diamond-outline" as const, value: filterMineral, defaultLo: "ແຮ່ທາດ", defaultEn: "Mineral" },
              { key: "province" as const, icon: "location-outline" as const, value: filterProvince, defaultLo: "ແຂວງ", defaultEn: "Province" },
              { key: "range" as const, icon: "calendar-outline" as const, value: filterRange, defaultLo: "ຊ່ວງວັນທີ", defaultEn: "Date range" },
            ]).map((f) => {
              const activeF = f.value !== "all";
              const shownLabel =
                f.key === "range"
                  ? (lo ? RANGE_LABELS[filterRange].lo : RANGE_LABELS[filterRange].en)
                  : String(f.value);
              return (
                <Pressable
                  key={f.key}
                  onPress={() => { haptic(); setFilterSheet(f.key); }}
                  style={({ pressed }) => [
                    s.filterChip,
                    activeF
                      ? { backgroundColor: PRIMARY + "15", borderColor: PRIMARY }
                      : { backgroundColor: cardBg, borderColor: cardBorder },
                    { opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Ionicons name={f.icon} size={12} color={activeF ? PRIMARY : colors.textMuted} />
                  <Text
                    style={[s.filterChipText, { color: activeF ? PRIMARY : colors.text }]}
                    numberOfLines={1}
                  >
                    {activeF ? shownLabel : (lo ? f.defaultLo : f.defaultEn)}
                  </Text>
                  <Ionicons name="chevron-down" size={11} color={activeF ? PRIMARY : colors.textMuted} />
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Fee summary */}
          <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
            <View style={s.rowBetween}>
              <Text style={[s.sectionTitle, { color: colors.text }]}>
                {lo ? "ຄ່າສຳປະທານ (ລວມ)" : "Concession Fees (Total)"}
              </Text>
              <View style={[s.matchChip, { backgroundColor: PRIMARY + "16" }]}>
                <Ionicons name="business-outline" size={11} color={PRIMARY} />
                <Text style={[s.matchChipText, { color: PRIMARY }]}>
                  {matchedCompanies} {lo ? "ບໍລິສັດ" : "cos"}
                </Text>
              </View>
            </View>
            <View style={[s.divider, { backgroundColor: cardBorder }]} />
            <View style={s.feeRow}>
              <Text style={[s.muted, { color: colors.textMuted }]}>{lo ? "ສ່ວນກາງ" : "Central"}</Text>
              <Text style={[s.val, { color: colors.text }]}>₭ {fmtMoney(totalCentral)}</Text>
            </View>
            <View style={s.feeRow}>
              <Text style={[s.muted, { color: colors.textMuted }]}>{lo ? "ສ່ວນແຂວງ" : "Provincial"}</Text>
              <Text style={[s.val, { color: colors.text }]}>₭ {fmtMoney(totalProvincial)}</Text>
            </View>
            <View style={[s.divider, { backgroundColor: cardBorder }]} />
            <View style={s.feeRow}>
              <Text style={[s.val, { color: colors.text, fontWeight: "700" }]}>{lo ? "ລວມທັງໝົດ" : "Grand Total"}</Text>
              <Text style={[s.totalFee, { color: "#059669" }]}>₭ {fmtMoney(totalFees)}</Text>
            </View>
          </View>

          {/* Watchlist */}
          <View style={s.rowBetween}>
            <Text style={[s.sectionHeader, { color: colors.text }]}>
              {lo ? "ລາຍການເຝົ້າຕິດຕາມ" : "Watchlist"} ({watchlist.length}
              {filtersActive ? `/${allWatch.length}` : ""})
            </Text>
            {filtersActive && (
              <Pressable onPress={clearFilters} hitSlop={8} style={s.clearBtn}>
                <Ionicons name="close-circle" size={13} color={PRIMARY} />
                <Text style={[s.clearBtnText, { color: PRIMARY }]}>
                  {lo ? "ລ້າງ" : "Clear"}
                </Text>
              </Pressable>
            )}
          </View>

          {watchlist.length === 0 ? (
            <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder, alignItems: "center", paddingVertical: 28 }]}>
              <Ionicons name="checkmark-circle-outline" size={40} color={colors.textMuted} />
              <Text style={[s.muted, { color: colors.textMuted, marginTop: 8, textAlign: "center" }]}>
                {filtersActive
                  ? (lo ? "ບໍ່ມີລາຍການທີ່ກົງກັບຕົວກອງ" : "No items match the active filters")
                  : (lo
                    ? "ບໍ່ມີສຳປະທານທີ່ໝົດອາຍຸ ຫຼື ໃກ້ໝົດໃນ 90 ວັນ"
                    : "No concessions expired or due within 90 days")}
              </Text>
            </View>
          ) : (
            watchlist.map((row) => {
              const bc = badgeColor(row.daysLeft);
              const expired = row.daysLeft < 0;
              const badgeText = expired
                ? (lo ? `ໝົດແລ້ວ ${Math.abs(row.daysLeft)} ວັນ` : `${Math.abs(row.daysLeft)}d ago`)
                : (lo ? `${row.daysLeft} ວັນ` : `${row.daysLeft}d`);
              return (
                <View key={row.id} style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder, gap: 8 }]}>
                  <View style={s.rowBetween}>
                    <Text style={[s.company, { color: colors.text }]} numberOfLines={2}>
                      {row.companyName}
                    </Text>
                    <View style={[s.daysBadge, { backgroundColor: bc + "1a" }]}>
                      {expired && <Ionicons name="alert-circle" size={11} color={bc} />}
                      <Text style={[s.daysBadgeText, { color: bc }]}>{badgeText}</Text>
                    </View>
                  </View>
                  <View style={s.metaRow}>
                    {!!row.province && (
                      <View style={s.metaItem}>
                        <Ionicons name="location-outline" size={12} color={colors.textMuted} />
                        <Text style={[s.muted, { color: colors.textMuted }]} numberOfLines={1}>{row.province}</Text>
                      </View>
                    )}
                    <View style={s.metaItem}>
                      <Ionicons name="calendar-clear-outline" size={12} color={colors.textMuted} />
                      <Text style={[s.muted, { color: colors.textMuted }]} numberOfLines={1}>
                        {lo ? "ໝົດອາຍຸ" : "Ends"} {row.endText}
                      </Text>
                    </View>
                  </View>
                  {!!row.mineralType && (
                    <View style={s.chipRow}>
                      <View style={[s.mineralChip, { backgroundColor: PRIMARY + "14" }]}>
                        <Text style={[s.mineralChipText, { color: PRIMARY }]} numberOfLines={1}>{row.mineralType}</Text>
                      </View>
                    </View>
                  )}
                </View>
              );
            })
          )}

          <Text style={[s.footNote, { color: colors.textMuted }]}>
            {lo
              ? "ລາຍລະອຽດໂຄງການສຳປະທານ ແລະ ການຕໍ່ອາຍຸ ເຮັດຢູ່ໜ້າເວັບແອັດມິນ"
              : "Full project detail & renewals are managed on the web admin."}
          </Text>
        </ScrollView>
      )}

      {/* Filter picker sheet — Company / Mineral / Province / Date-range */}
      <Modal
        visible={filterSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheet(null)}
      >
        <Pressable style={s.sheetBackdrop} onPress={() => setFilterSheet(null)} />
        <View
          style={[
            s.sheet,
            { backgroundColor: isDark ? "#0f172a" : "#ffffff", paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={[s.sheetHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }]} />
          <Text style={[s.sheetTitle, { color: colors.text }]}>
            {filterSheet === "company"
              ? (lo ? "ເລືອກບໍລິສັດ" : "Select Company")
              : filterSheet === "mineral"
                ? (lo ? "ເລືອກແຮ່ທາດ" : "Select Mineral")
                : filterSheet === "province"
                  ? (lo ? "ເລືອກແຂວງ" : "Select Province")
                  : (lo ? "ເລືອກຊ່ວງວັນທີ" : "Select Date Range")}
          </Text>
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {(() => {
              const key = filterSheet;
              // Build [{value,label}] per picker; always lead with an "All"
              // option that clears the filter.
              let current: string = "all";
              let options: { value: string; label: string }[] = [];
              if (key === "range") {
                current = filterRange;
                options = (["all", "month", "quarter", "year", "d30"] as RangeId[]).map((r) => ({
                  value: r,
                  label: lo ? RANGE_LABELS[r].lo : RANGE_LABELS[r].en,
                }));
              } else {
                const src =
                  key === "company" ? companyOptions : key === "mineral" ? mineralOptions : provinceOptions;
                current = key === "company" ? filterCompany : key === "mineral" ? filterMineral : filterProvince;
                options = [
                  { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                  ...src.map((v) => ({ value: v, label: v })),
                ];
              }
              return options.map((opt) => {
                const selected = current === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptic();
                      if (key === "company") setFilterCompany(opt.value);
                      else if (key === "mineral") setFilterMineral(opt.value);
                      else if (key === "province") setFilterProvince(opt.value);
                      else if (key === "range") setFilterRange(opt.value as RangeId);
                      setFilterSheet(null);
                    }}
                    style={({ pressed }) => [
                      s.sheetRow,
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
                    <Text style={[s.sheetRowText, { color: selected ? PRIMARY : colors.text }]} numberOfLines={1}>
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

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: H_PAD, paddingBottom: 12, gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 18, fontWeight: "800", letterSpacing: -0.2 },
  headerSub: { fontSize: 11, marginTop: 2 },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8, columnGap: 8 },
  kpiCard: { width: "48.5%", borderRadius: 14, borderWidth: 1, padding: 12, gap: 4 },
  kpiIcon: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  kpiValue: { fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  kpiLabel: { fontSize: 11, fontWeight: "500" },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  sectionTitle: { fontSize: 13, fontWeight: "800", marginBottom: 2 },
  sectionHeader: { fontSize: 14, fontWeight: "800", marginTop: 6, marginBottom: 2, paddingHorizontal: 2 },
  divider: { height: 1 },
  muted: { fontSize: 11 },
  val: { fontSize: 13, fontWeight: "600" },
  company: { flex: 1, fontSize: 15, fontWeight: "700" },
  matchChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  matchChipText: { fontSize: 10, fontWeight: "700" },
  feeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  totalFee: { fontSize: 17, fontWeight: "800" },
  daysBadge: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  daysBadgeText: { fontSize: 11, fontWeight: "800" },
  metaRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  mineralChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, maxWidth: "100%" },
  mineralChipText: { fontSize: 11, fontWeight: "700" },
  footNote: { fontSize: 11, textAlign: "center", paddingHorizontal: 20, lineHeight: 16, marginTop: 4 },

  // Filter chips
  filterRow: { flexDirection: "row", gap: 8, paddingVertical: 2, paddingRight: 4 },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    maxWidth: 220,
  },
  filterChipText: { fontSize: 11, fontWeight: "700", flexShrink: 1 },
  clearBtn: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 2 },
  clearBtnText: { fontSize: 11, fontWeight: "700" },

  // Picker sheet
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
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  sheetRowText: { fontSize: 14, fontWeight: "700", flex: 1 },
});

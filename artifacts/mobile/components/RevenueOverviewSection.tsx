import React, { useState, ReactNode } from "react";
import { View, ScrollView, StyleSheet, Pressable, Dimensions, Platform, Modal } from "react-native";
import Svg, { Path, G, Rect, Text as SvgText, Circle } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { LaoText as Text } from "@/components/LaoText";
import { GlassCard } from "@/components/GlassCard";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { usePeriodFilter } from "@/lib/period-filter-context";
import { useDashboardStats } from "@/lib/use-dashboard-stats";
import * as Haptics from "expo-haptics";

const SCREEN_W = Dimensions.get("window").width;
// Default horizontal padding the section applies inside itself when a
// caller doesn't override `horizontalPadding`. Pages that own their own
// padding (e.g. officer/index.tsx mainContent) should pass `0`.
const DEFAULT_H_PAD = 20;

// Year selector — newest first. The backend summary endpoint is year-scoped
// (/api/dashboard-v2/summary?year=YYYY), so switching the year refetches real
// per-category totals. There is no today/month breakdown in the API, so this
// section only exposes the "year" scope (see PERIOD_OPTS below).
const CURRENT_YEAR = 2026;
const YEAR_OPTS = [2026, 2025, 2024, 2023, 2022];

export type RevPeriod = "today" | "month" | "year";

// Static category metadata (id → revenue key, icon, label, color). The numeric
// values are NOT stored here anymore — they come live from
// useDashboardStats(year).revenue keyed by `revKey`.
interface RevCat {
  id: string;
  revKey: "customs" | "taxes" | "resources" | "fees" | "concessions" | "fines";
  icon: keyof typeof Ionicons.glyphMap;
  lo: string;
  en: string;
  shortLo: string;
  shortEn: string;
  color: string;
  bg: string;
  darkBg: string;
}

const CATS: RevCat[] = [
  {
    id: "customs", revKey: "customs", icon: "boat",
    lo: "ພາສີ", en: "Customs", shortLo: "ພາສີ", shortEn: "Cust.",
    color: "#2563eb", bg: "#eff6ff", darkBg: "rgba(37,99,235,0.15)",
  },
  {
    id: "tax", revKey: "taxes", icon: "receipt",
    lo: "ອາກອນ", en: "Tax", shortLo: "ອາກອນ", shortEn: "Tax",
    color: "#0f766e", bg: "#f0fdfa", darkBg: "rgba(15,118,110,0.15)",
  },
  {
    id: "royalty", revKey: "resources", icon: "diamond",
    lo: "ຄ່າຊັບພະຍາກອນ", en: "Royalty", shortLo: "ຊັບ", shortEn: "Roy.",
    color: "#059669", bg: "#ecfdf5", darkBg: "rgba(5,150,105,0.15)",
  },
  {
    id: "fees", revKey: "fees", icon: "document-text",
    lo: "ຄ່າທຳນຽມ & ບໍລິການ", en: "Fees & Services", shortLo: "ຄ່າທຳ", shortEn: "Fees",
    color: "#d97706", bg: "#fffbeb", darkBg: "rgba(217,119,6,0.15)",
  },
  {
    id: "concession", revKey: "concessions", icon: "clipboard",
    lo: "ຄ່າສຳປະທານ", en: "Concession", shortLo: "ສຳປະ", shortEn: "Conc.",
    color: "#0891b2", bg: "#ecfeff", darkBg: "rgba(8,145,178,0.15)",
  },
  {
    id: "fines", revKey: "fines", icon: "warning",
    lo: "ຄ່າປັບໃໝ & ອື່ນໆ", en: "Fines & Others", shortLo: "ປັບໃໝ", shortEn: "Fines",
    color: "#dc2626", bg: "#fef2f2", darkBg: "rgba(220,38,38,0.15)",
  },
];

// Only "year" is real — the summary endpoint has no today/month split, so we
// don't show pills that would imply data we can't source. The year picker
// (which IS backed by ?year=) remains the primary control.
const PERIOD_OPTS: { key: RevPeriod; lo: string; en: string }[] = [
  { key: "year", lo: "ປີ", en: "Year" },
];

// Live category amounts (LAK) → "M LAK" units used by the charts/labels below.
// The summary returns raw LAK; divide by 1e6 so the bar/donut math stays in the
// same "millions" space the layout was tuned for.
type CatValues = Record<string, number>;

function formatLakShort(n: number): string {
  if (!n || !Number.isFinite(n)) return "₭ 0";
  if (n >= 1e12) return `₭ ${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `₭ ${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `₭ ${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `₭ ${(n / 1e3).toFixed(0)}K`;
  return `₭ ${Math.round(n).toLocaleString()}`;
}

function DonutChart({ values, total, isDark }: { values: CatValues; total: number; isDark: boolean }) {
  const size = 160;
  const cx = size / 2;
  const cy = size / 2;
  const R = 66;
  const r = 42;
  const bg = isDark ? "#0f172a" : "#ffffff";
  const gapColor = isDark ? "rgba(15,23,42,0.8)" : "rgba(255,255,255,0.9)";

  const safeTotal = Math.max(total, 1);
  let startAngle = -Math.PI / 2;
  const slices = CATS.map((cat) => {
    const frac = (values[cat.id] ?? 0) / safeTotal;
    const angle = frac * 2 * Math.PI;
    const endAngle = startAngle + angle;
    const cos0 = Math.cos(startAngle);
    const sin0 = Math.sin(startAngle);
    const cos1 = Math.cos(endAngle);
    const sin1 = Math.sin(endAngle);
    const largeArc = angle > Math.PI ? 1 : 0;
    const path =
      `M ${(cx + R * cos0).toFixed(2)} ${(cy + R * sin0).toFixed(2)} ` +
      `A ${R} ${R} 0 ${largeArc} 1 ${(cx + R * cos1).toFixed(2)} ${(cy + R * sin1).toFixed(2)} ` +
      `L ${(cx + r * cos1).toFixed(2)} ${(cy + r * sin1).toFixed(2)} ` +
      `A ${r} ${r} 0 ${largeArc} 0 ${(cx + r * cos0).toFixed(2)} ${(cy + r * sin0).toFixed(2)} Z`;
    startAngle = endAngle;
    return { path, color: cat.color };
  });

  return (
    <Svg width={size} height={size}>
      {slices.map((s, i) => (
        <Path key={i} d={s.path} fill={s.color} stroke={gapColor} strokeWidth={1.8} />
      ))}
      <Circle cx={cx} cy={cy} r={r - 1} fill={bg} />
    </Svg>
  );
}

function BarChartSVG({
  values,
  isDark,
  outerInset,
  lo,
}: {
  values: CatValues;
  isDark: boolean;
  outerInset: number;
  lo: boolean;
}) {
  const vals = CATS.map((c) => values[c.id] ?? 0);
  const maxVal = Math.max(...vals, 1);
  // Available bar chart width = screen − total inset from screen edge to
  // GlassCard outer (×2) − GlassCard internal padding (16 ×2 = 32).
  const cardInnerW = Math.max(220, SCREEN_W - outerInset * 2 - 32);
  const barW = (cardInnerW - 5 * 8) / 6;
  const chartH = 90;
  const textColor = isDark ? "#64748b" : "#9ca3af";
  const zeroBarColor = isDark ? "rgba(148,163,184,0.18)" : "rgba(148,163,184,0.22)";
  const totalW = 6 * barW + 5 * 8;

  return (
    <Svg width={totalW} height={chartH + 28}>
      {CATS.map((cat, i) => {
        const value = Math.max(0, values[cat.id] ?? 0);
        const hasValue = value > 0;
        const barH = hasValue ? Math.max(6, (value / maxVal) * chartH) : 0;
        const x = i * (barW + 8);
        const label = lo ? cat.shortLo : cat.shortEn;
        return (
          <G key={i}>
            <Rect x={x} y={chartH - 2} width={barW} height={2} rx={1} fill={zeroBarColor} />
            {hasValue ? (
              <Rect
                x={x}
                y={chartH - barH}
                width={barW}
                height={barH}
                rx={5}
                fill={cat.color}
                opacity={0.87}
              />
            ) : null}
            <SvgText
              x={x + barW / 2}
              y={chartH + 16}
              textAnchor="middle"
              fontSize={8.5}
              fontFamily={Platform.OS === "web" ? "'Noto Sans Lao', sans-serif" : "NotoSansLao_600SemiBold"}
              fontWeight="600"
              fill={textColor}
            >
              {label}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

interface Props {
  defaultPeriod?: RevPeriod;
  primaryColor?: string;
  /**
   * Horizontal padding applied INSIDE this section (between screen edge and section content).
   * Pass 0 when the parent already supplies horizontal padding; defaults to 20 for
   * standalone usage where the section sits flush against screen edges.
   */
  horizontalPadding?: number;
  /**
   * Total inset from screen edge to where the section's GlassCard outer edge sits.
   * Used for accurate bar-chart width calculation. Defaults to `horizontalPadding`
   * when not provided (assumes section is at screen edge with no parent padding).
   * When the parent supplies its own padding (e.g. mainContent: 16), pass
   * `parent_padding + horizontalPadding` here.
   */
  outerInset?: number;
  /**
   * When true (default), renders this section's own period pills + year picker.
   * Set to false when the page provides a unified PeriodFilterButton above —
   * prevents duplicate filter controls.
   */
  showControls?: boolean;
  /**
   * Optional element rendered on the right side of the section header
   * (next to the "ພາບລວມລາຍຮັບ" title). Used to inject a page-level
   * filter control (e.g. PeriodFilterButton) into the section header
   * when `showControls` is false. Ignored when `showControls` is true.
   */
  headerRight?: ReactNode;
  /**
   * Optional content rendered in the section flow between the header
   * (title + filter) and the Donut/Bar chart cards. Use this to surface
   * page-specific blocks (e.g. a 6-category grid) directly under the
   * section's primary filter control without restructuring the parent.
   */
  children?: ReactNode;
}

export function RevenueOverviewSection({
  // `defaultPeriod` is kept in Props for backward compatibility but is no
  // longer used directly — period state now comes from PeriodFilterContext.
  // Callers that need a non-default starting period should wrap in
  // <PeriodFilterProvider initial={{ period: "today" }}>.
  primaryColor = "#0035BD",
  horizontalPadding = DEFAULT_H_PAD,
  outerInset,
  showControls = true,
  headerRight,
  children,
}: Props) {
  // Local aliases so existing JSX references compile without churn.
  // `H_PAD` is what this section pads itself by; `TOTAL_INSET` is the
  // full distance from the screen edge to the GlassCard outer edge
  // (used by the bar chart for accurate width math).
  const H_PAD = horizontalPadding;
  const TOTAL_INSET = outerInset ?? horizontalPadding;

  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const lo = language === "lo";

  // Period + year live in the page-level PeriodFilterContext when wrapped.
  // The hook falls back to local state otherwise so admin screens that
  // haven't migrated still work.
  const {
    filter: { period, year: selectedYear },
    setPeriod,
    setYear,
  } = usePeriodFilter();

  const [yearPickerOpen, setYearPickerOpen] = useState(false);

  // Live per-category revenue (LAK) for the selected year. The summary endpoint
  // is year-scoped, so changing the year via the picker refetches real totals.
  const stats = useDashboardStats(selectedYear);
  const rev = stats.revenue;

  // Map each card id → its live amount in "millions of LAK" so the donut/bar
  // geometry (tuned around M-scale numbers) stays consistent. The raw LAK total
  // is kept separately for the human-readable header label.
  const totalLak =
    rev.customs + rev.taxes + rev.resources + rev.fees + rev.concessions + rev.fines;
  const values: CatValues = {
    customs: rev.customs / 1e6,
    tax: rev.taxes / 1e6,
    royalty: rev.resources / 1e6,
    fees: rev.fees / 1e6,
    concession: rev.concessions / 1e6,
    fines: rev.fines / 1e6,
  };
  const total = totalLak / 1e6; // total in M LAK for chart math
  const totalLabel = formatLakShort(totalLak);
  const allZero = totalLak <= 0;

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <View style={{ gap: 12 }}>
      {/* ── Section header — title always shown. When `showControls` is
          true (admin), the section's own pills + year picker render on the
          right. When false (officer), the parent can pass `headerRight`
          to inject a page-level filter control beside the title. ── */}
      <View style={[st.periodRow, { paddingHorizontal: H_PAD }]}>
        <Text style={[st.sectionLabel, { color: colors.text }]}>
          {lo ? "ພາບລວມທັງໝົດ" : "Overview"}
        </Text>
        {!showControls && headerRight ? <View>{headerRight}</View> : null}
        {showControls && (
          <View style={st.controlsGroup}>
            <View style={st.pillGroup}>
              {PERIOD_OPTS.map((p) => {
                // The summary endpoint only exposes a year scope, so the single
                // "year" pill is always the active selection.
                const active = PERIOD_OPTS.length === 1 || period === p.key;
                return (
                  <Pressable
                    key={p.key}
                    onPress={() => { haptic(); setPeriod(p.key); }}
                    style={[
                      st.pill,
                      active
                        ? { backgroundColor: primaryColor }
                        : { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)" },
                    ]}
                  >
                    <Text style={[st.pillTxt, { color: active ? "#fff" : colors.textMuted }]}>
                      {lo ? p.lo : p.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Year picker button — opens bottom sheet. The summary endpoint is
                year-scoped, so this is the live data control. */}
            <Pressable
              onPress={() => { haptic(); setYearPickerOpen(true); }}
              style={[
                st.yearBtn,
                {
                  backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)",
                },
              ]}
            >
              <Text style={[st.yearBtnTxt, { color: colors.text }]}>{selectedYear}</Text>
              <Ionicons name="chevron-down" size={12} color={colors.textMuted} />
            </Pressable>
          </View>
        )}
      </View>

      {/* Slot — page-specific content injected directly under the header
          (e.g. the 6-category card grid in officer/index.tsx). Renders only
          when the parent passes children. */}
      {children}

      {/* ── Charts ── */}
      <View style={{ paddingHorizontal: H_PAD, gap: 12 }}>
        {/* Donut + Legend */}
        <GlassCard>
          <Text style={[st.chartTitle, { color: colors.text }]}>
            {lo ? "ສັດສ່ວນລາຍຮັບ" : "Revenue Share"}
          </Text>
          <Text style={[st.chartSub, { color: colors.textMuted }]}>
            {lo
              ? `% ຈາກລາຍຮັບທັງໝົດ (${totalLabel})`
              : `% of total revenue (${totalLabel})`}
          </Text>
          {allZero ? (
            <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: "center", paddingVertical: 24 }}>
              {lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
            </Text>
          ) : (
            <View style={st.donutRow}>
              <DonutChart values={values} total={total} isDark={isDark} />
              <View style={st.legendCol}>
                {CATS.map((cat) => (
                  <View key={cat.id} style={st.legendItem}>
                    <View style={[st.legendDot, { backgroundColor: cat.color }]} />
                    <Text
                      style={[st.legendName, { color: isDark ? "#94a3b8" : "#6b7280" }]}
                      numberOfLines={1}
                    >
                      {lo ? cat.lo : cat.en}
                    </Text>
                    <Text style={[st.legendPct, { color: cat.color }]}>
                      {((values[cat.id] ?? 0) / Math.max(total, 1) * 100).toFixed(1)}%
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </GlassCard>

        {/* Bar Chart */}
        <GlassCard>
          <Text style={[st.chartTitle, { color: colors.text }]}>
            {lo ? "ລາຍຮັບຕາມປະເພດ (ລ້ານ ₭)" : "Revenue by Category (M LAK)"}
          </Text>
          <Text style={[st.chartSub, { color: colors.textMuted }]}>
            {lo ? `ລາຍຮັບຕົວຈິງ ປີ ${selectedYear}` : `Actual revenue · ${selectedYear}`}
          </Text>
          {allZero ? (
            <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: "center", paddingVertical: 24 }}>
              {lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}
            </Text>
          ) : (
            <View style={{ marginTop: 16 }}>
              <BarChartSVG values={values} isDark={isDark} outerInset={TOTAL_INSET} lo={lo} />
            </View>
          )}
        </GlassCard>
      </View>

      {/* ── Year Picker Bottom Sheet (only when section owns its controls) ── */}
      <Modal
        visible={showControls && yearPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setYearPickerOpen(false)}
      >
        <Pressable
          style={st.sheetBackdrop}
          onPress={() => setYearPickerOpen(false)}
        />
        <View
          style={[
            st.sheetContainer,
            { backgroundColor: isDark ? "#0f172a" : "#ffffff" },
          ]}
        >
          <View
            style={[
              st.sheetHandle,
              { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" },
            ]}
          />
          <Text style={[st.sheetTitle, { color: colors.text }]}>
            {lo ? "ເລືອກປີ" : "Select Year"}
          </Text>
          <View style={{ marginTop: 6 }}>
            {YEAR_OPTS.map((y) => {
              const isSel = y === selectedYear;
              return (
                <Pressable
                  key={y}
                  onPress={() => {
                    haptic();
                    setYear(y);
                    setYearPickerOpen(false);
                  }}
                  style={({ pressed }) => [
                    st.sheetItem,
                    {
                      backgroundColor: pressed
                        ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)")
                        : "transparent",
                    },
                  ]}
                >
                  <Text
                    style={[
                      st.sheetItemTxt,
                      {
                        color: isSel ? primaryColor : colors.text,
                        fontWeight: isSel ? "800" : "500",
                      },
                    ]}
                  >
                    {y}
                    {y === CURRENT_YEAR && (
                      <Text style={{ color: colors.textMuted, fontWeight: "400" }}>
                        {lo ? "  (ປີປະຈຸບັນ)" : "  (current)"}
                      </Text>
                    )}
                  </Text>
                  {isSel && (
                    <Ionicons name="checkmark" size={20} color={primaryColor} />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  sectionLabel: { fontSize: 14, fontWeight: "700" },
  periodRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  controlsGroup: { flexDirection: "row", alignItems: "center", gap: 6 },
  pillGroup: { flexDirection: "row", gap: 5 },
  pill: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 9 },
  pillTxt: { fontSize: 11, fontWeight: "700" },
  yearBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
  },
  yearBtnTxt: { fontSize: 11, fontWeight: "700" },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheetContainer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 32,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 6,
  },
  sheetItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 12,
  },
  sheetItemTxt: { fontSize: 16 },
  kpiCard: {
    width: 148,
    borderRadius: 17,
    borderWidth: 1,
    padding: 13,
    gap: 5,
  },
  kpiTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  kpiIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  pctBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9,
  },
  pctTxt: { fontSize: 11, fontWeight: "800" },
  kpiName: { fontSize: 10.5, fontWeight: "600" },
  kpiAmt: { fontSize: 18, fontWeight: "800", letterSpacing: -0.4 },
  progBg: { height: 4, borderRadius: 2, overflow: "hidden" },
  progFill: { height: 4, borderRadius: 2 },
  growthTxt: { fontSize: 10, fontWeight: "600" },
  chartTitle: { fontSize: 14, fontWeight: "700" },
  chartSub: { fontSize: 11, marginTop: 2 },
  donutRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 14,
  },
  legendCol: { flex: 1, gap: 9 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 7 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendName: { fontSize: 10.5, flex: 1 },
  legendPct: { fontSize: 11, fontWeight: "800" },
});

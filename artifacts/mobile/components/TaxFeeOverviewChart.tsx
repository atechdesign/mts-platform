import React from "react";
import { View, StyleSheet, Dimensions } from "react-native";
import Svg, { Rect, Line } from "react-native-svg";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";

const SCREEN_WIDTH = Dimensions.get("window").width;

interface TaxFeeOverviewChartProps {
  period?: "week" | "month" | "quarter" | "year";
}

const CHART_DATA = {
  week:    { concession: 0.094, resource: 0.304, tax: 0.550 },
  month:   { concession: 0.408, resource: 1.320, tax: 2.380 },
  quarter: { concession: 1.230, resource: 3.950, tax: 7.150 },
  year:    { concession: 4.9,   resource: 15.8,  tax: 28.6  },
};

const CATEGORIES = [
  { keyName: "concession", lo: "ຄ່າສຳປະທານ",  en: "Concession Fee", color: "#0035BD" },
  { keyName: "resource",   lo: "ລຸ້ນພະຍາກອນ", en: "Resource Fee",   color: "#10b981" },
  { keyName: "tax",        lo: "ອາກອນ",         en: "Tax",            color: "#0035BD" },
];

export function TaxFeeOverviewChart({ period = "year" }: TaxFeeOverviewChartProps) {
  const { isDark, colors } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";

  const data = CHART_DATA[period];
  const values = CATEGORIES.map((c) => data[c.keyName as keyof typeof data]);
  const maxVal = Math.max(...values);

  const chartWidth = SCREEN_WIDTH - 80;
  const chartHeight = 130;
  const barWidth = (chartWidth - 32) / CATEGORIES.length;

  const formatT = (v: number) => {
    if (v >= 1) return `${v.toFixed(1)}T`;
    return `${(v * 1000).toFixed(0)}B`;
  };

  const baselineY = chartHeight;

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>
            {lo ? "ພາບລວມອາກອນ ແລະ ຄ່າທຳນຽມ (ກີບ)" : "Tax & Fees Overview (LAK)"}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {lo ? "ປຶ້ມຫຼຸດລາຍຮັບ 3 ປະເພດ" : "3 Revenue Category Summary"}
          </Text>
        </View>
        <View style={[styles.unitBadge, { backgroundColor: isDark ? "rgba(0,53,189,0.2)" : "rgba(0,53,189,0.1)" }]}>
          <Text style={[styles.unitText, { color: "#0035BD" }]}>T ₭</Text>
        </View>
      </View>

      <View style={styles.chartWrapper}>
        <View style={styles.valueLabels}>
          {CATEGORIES.map((cat) => {
            const val = data[cat.keyName as keyof typeof data];
            return (
              <View key={cat.keyName} style={[styles.valueLabelItem, { width: barWidth }]}>
                <Text style={[styles.valueLabelText, { color: cat.color }]}>{formatT(val)}</Text>
              </View>
            );
          })}
        </View>

        <Svg width={chartWidth} height={chartHeight + 4}>
          <Line
            x1={0}
            y1={baselineY}
            x2={chartWidth}
            y2={baselineY}
            stroke={isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)"}
            strokeWidth={1}
          />
          {CATEGORIES.map((cat, i) => {
            const val = data[cat.keyName as keyof typeof data];
            const barH = Math.max((val / maxVal) * (chartHeight - 8), 4);
            const x = i * barWidth + barWidth * 0.2;
            const w = barWidth * 0.6;
            return (
              <Rect
                key={cat.keyName}
                x={x}
                y={baselineY - barH}
                width={w}
                height={barH}
                rx={6}
                fill={cat.color}
                opacity={isDark ? 0.85 : 1}
              />
            );
          })}
        </Svg>

        <View style={styles.catLabels}>
          {CATEGORIES.map((cat) => (
            <View key={cat.keyName} style={[styles.catLabelItem, { width: barWidth }]}>
              <Text style={[styles.catLabelText, { color: colors.textSecondary }]} numberOfLines={2}>
                {lo ? cat.lo : cat.en}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.legendRow, { borderTopColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}>
        {CATEGORIES.map((cat) => (
          <View key={cat.keyName} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: cat.color }]} />
            <Text style={[styles.legendLabel, { color: colors.textMuted }]} numberOfLines={1}>
              {lo ? cat.lo : cat.en}
            </Text>
          </View>
        ))}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14, padding: 16 },
  headerRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 12 },
  title: { fontSize: 14, fontWeight: "700", lineHeight: 20 },
  subtitle: { fontSize: 11, marginTop: 3, fontWeight: "500" },
  unitBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, alignSelf: "flex-start" },
  unitText: { fontSize: 12, fontWeight: "800" },
  chartWrapper: { alignItems: "flex-start", marginBottom: 8 },
  valueLabels: { flexDirection: "row", marginBottom: 2 },
  valueLabelItem: { alignItems: "center" },
  valueLabelText: { fontSize: 10, fontWeight: "800" },
  catLabels: { flexDirection: "row", marginTop: 4 },
  catLabelItem: { alignItems: "center" },
  catLabelText: { fontSize: 9, fontWeight: "600", textAlign: "center", lineHeight: 13 },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 6,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5, flex: 1, justifyContent: "center" },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { fontSize: 9, fontWeight: "600" },
});

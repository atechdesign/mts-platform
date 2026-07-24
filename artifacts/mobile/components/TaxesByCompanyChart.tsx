import React from "react";
import { View, StyleSheet, ScrollView, Pressable, Platform } from "react-native";
import Svg, { Rect } from "react-native-svg";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

interface CompanyTaxData {
  name: string;
  concessionFee: number;
  resourceFee: number;
  otherTaxes: number;
}

const COMPANY_DATA: CompanyTaxData[] = [
  { name: "EDL-Gen",          concessionFee: 12.4, resourceFee: 8.7,  otherTaxes: 3.2 },
  { name: "Phongsali\nMining",concessionFee: 9.8,  resourceFee: 14.2, otherTaxes: 2.1 },
  { name: "Lao\nCement",      concessionFee: 6.5,  resourceFee: 3.9,  otherTaxes: 4.8 },
  { name: "Lane Xang\nMineral",concessionFee: 11.2, resourceFee: 9.6,  otherTaxes: 1.9 },
  { name: "Lao\nAgroforestry",concessionFee: 4.3,  resourceFee: 6.1,  otherTaxes: 2.5 },
  { name: "Bolikhamxay\nPower",concessionFee: 8.9,  resourceFee: 5.4,  otherTaxes: 3.7 },
  { name: "Vientiane\nDev",   concessionFee: 3.6,  resourceFee: 2.8,  otherTaxes: 5.2 },
];

const LEGEND_ITEMS = [
  { keyName: "concessionFee", lo: "ຄ່າສຳປະທານ",  en: "Concession Fee", color: "#0035BD" },
  { keyName: "resourceFee",   lo: "ລຸ້ນພະຍາກອນ", en: "Resource Fee",   color: "#06b6d4" },
  { keyName: "otherTaxes",    lo: "ອາກອນ",         en: "Other Taxes",    color: "#f59e0b" },
];

const COL_WIDTH = 66;
const CHART_HEIGHT = 130;
const BAR_W = 38;

interface TaxesByCompanyChartProps {
  onPressLink?: () => void;
}

export function TaxesByCompanyChart({ onPressLink }: TaxesByCompanyChartProps) {
  const { isDark, colors } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const maxTotal = Math.max(
    ...COMPANY_DATA.map((c) => c.concessionFee + c.resourceFee + c.otherTaxes)
  );

  const formatB = (v: number) => `${v.toFixed(1)}B`;

  const totalChartWidth = COMPANY_DATA.length * COL_WIDTH;

  return (
    <GlassCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>
            {lo ? "ອາກອນ & ຄ່າທຳນຽມ ຕໍ່ບໍລິສັດ" : "Taxes & Fees by Company"}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {lo ? "ໜ່ວຍ: ຕີ້ກີບ (B) — ລາກຊ້າຍຂວາເພື່ອດູທັງໝົດ" : "Unit: Billion LAK (B) — scroll to see all"}
          </Text>
        </View>
        <Pressable
          style={[styles.linkBtn, { backgroundColor: isDark ? "rgba(0,53,189,0.18)" : "rgba(0,53,189,0.1)" }]}
          onPress={() => {
            haptic();
            onPressLink?.();
          }}
        >
          <Ionicons name="open-outline" size={14} color="#0035BD" />
        </Pressable>
      </View>

      <View style={[styles.legendRow, { marginBottom: 14 }]}>
        {LEGEND_ITEMS.map((item) => (
          <View key={item.keyName} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: item.color }]} />
            <Text style={[styles.legendLabel, { color: colors.textMuted }]}>
              {lo ? item.lo : item.en}
            </Text>
          </View>
        ))}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ flexDirection: "row", paddingRight: 8 }}
        scrollEnabled={COMPANY_DATA.length > 4}
      >
        <View style={{ width: totalChartWidth }}>
          <Svg width={totalChartWidth} height={CHART_HEIGHT}>
            {COMPANY_DATA.map((company, idx) => {
              const total = company.concessionFee + company.resourceFee + company.otherTaxes;
              const totalH = (total / maxTotal) * (CHART_HEIGHT - 12);
              const concH = (company.concessionFee / total) * totalH;
              const resH = (company.resourceFee / total) * totalH;
              const othH = (company.otherTaxes / total) * totalH;
              const x = idx * COL_WIDTH + (COL_WIDTH - BAR_W) / 2;
              let yOffset = CHART_HEIGHT - totalH;
              return (
                <React.Fragment key={company.name}>
                  <Rect x={x} y={yOffset} width={BAR_W} height={concH} rx={4} fill="#0035BD" opacity={isDark ? 0.85 : 1} />
                  <Rect x={x} y={yOffset + concH} width={BAR_W} height={resH} rx={0} fill="#06b6d4" opacity={isDark ? 0.85 : 1} />
                  <Rect x={x} y={yOffset + concH + resH} width={BAR_W} height={othH} rx={0} fill="#f59e0b" opacity={isDark ? 0.85 : 1} />
                </React.Fragment>
              );
            })}
          </Svg>

          <View style={styles.companyLabelsRow}>
            {COMPANY_DATA.map((company) => {
              const total = company.concessionFee + company.resourceFee + company.otherTaxes;
              return (
                <View key={company.name} style={[styles.companyLabelCol, { width: COL_WIDTH }]}>
                  <Text style={[styles.companyTotal, { color: "#0035BD" }]}>{formatB(total)}</Text>
                  <Text style={[styles.companyName, { color: colors.textSecondary }]} numberOfLines={2}>
                    {company.name}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 14, padding: 16 },
  headerRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 12 },
  title: { fontSize: 14, fontWeight: "700", lineHeight: 20 },
  subtitle: { fontSize: 10, marginTop: 3, fontWeight: "500" },
  linkBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  legendRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { fontSize: 10, fontWeight: "600" },
  companyLabelsRow: { flexDirection: "row", marginTop: 6 },
  companyLabelCol: { alignItems: "center", gap: 1 },
  companyTotal: { fontSize: 10, fontWeight: "800", textAlign: "center" },
  companyName: { fontSize: 9, fontWeight: "600", textAlign: "center", lineHeight: 13 },
});

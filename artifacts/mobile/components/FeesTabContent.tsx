import React, { useMemo } from "react";
import { View, StyleSheet, Dimensions, ScrollView } from "react-native";
import Svg, { Path, Rect, G, Text as SvgText, Line, Circle } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { LaoText as Text } from "@/components/LaoText";
import { GlassCard } from "@/components/GlassCard";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { useRevenueDetail } from "@/lib/use-revenue-detail";
import { formatNumber } from "@/lib/format";


type PeriodKey = "week" | "month" | "quarter" | "year";

const SW = Dimensions.get("window").width;
const H_PAD = 20;
const CARD_PAD = 14;
const FEES_COLOR = "#0891b2";

const KPI: Record<PeriodKey, {
  total: string; totalUsd: string; totalTx: string;
  records: number; newRecords: number; types: number;
  avgFee: string; avgFeeKip: string;
  filingTypes: number; topType: string;
}> = {
  week: {
    total: "2.61 ຕ.ກ", totalUsd: "= 118,189 ຕ#", totalTx: "1 ປະເພດ$",
    records: 2, newRecords: 0, types: 1,
    avgFee: "1.31 ຕ.ກ", avgFeeKip: "= 59,094 ຕ#",
    filingTypes: 1, topType: "ຄ່າທຳນຽມ",
  },
  month: {
    total: "10.44 ຕ.ກ", totalUsd: "= 472,757 ຕ#", totalTx: "1 ປະເພດ$",
    records: 2, newRecords: 0, types: 1,
    avgFee: "5.22 ຕ.ກ", avgFeeKip: "= 236,379 ຕ#",
    filingTypes: 1, topType: "ຄ່າທຳນຽມ & ຄ່າບໍລິການ",
  },
  quarter: {
    total: "31.32 ຕ.ກ", totalUsd: "= 1,418,271 ຕ#", totalTx: "2 ປະເພດ$",
    records: 6, newRecords: 1, types: 2,
    avgFee: "5.22 ຕ.ກ", avgFeeKip: "= 236,379 ຕ#",
    filingTypes: 2, topType: "ຄ່າທຳນຽມ",
  },
  year: {
    total: "125.28 ຕ.ກ", totalUsd: "= 5,673,084 ຕ#", totalTx: "3 ປະເພດ$",
    records: 24, newRecords: 4, types: 3,
    avgFee: "5.22 ຕ.ກ", avgFeeKip: "= 236,379 ຕ#",
    filingTypes: 3, topType: "ຄ່າທຳນຽມ",
  },
};

const FEES_DONUT = [
  { loLbl: "ຄ່າທຳນຽມ & ຄ່າບໍລິການ", enLbl: "Fees & Services", pct: 86.4, color: "#1d4ed8" },
  { loLbl: "ຕໍ່ອາຍຸໃບອະນຸຍາດ",        enLbl: "License Renewal",  pct: 8.3,  color: "#0891b2" },
  { loLbl: "ກວດກາວິຊາການ",            enLbl: "Tech Inspection",  pct: 3.8,  color: "#10b981" },
  { loLbl: "ທົດສອບ ສ/ລ",              enLbl: "Lab Testing",      pct: 1.5,  color: "#f59e0b" },
];

const FEE_TYPES = [
  { lo: "ຄ່າທຳນຽມວິຊາການ",    en: "Technical Fees",    color: "#1d4ed8", pct: 40.2, amount: "₭ 132.8M" },
  { lo: "ຕໍ່ອາຍຸໃບອະນຸຍາດ",  en: "License Renewal",   color: "#0891b2", pct: 28.6, amount: "₭ 94.5M"  },
  { lo: "ຄ່າກວດກາ ປ.ປີ",     en: "Annual Inspection", color: "#10b981", pct: 16.8, amount: "₭ 55.5M"  },
  { lo: "ຄ່າທົດສອບ ສ/ລ",     en: "Lab Testing",       color: "#0f766e", pct: 8.4,  amount: "₭ 27.7M"  },
  { lo: "ຄ່າຊ/ດ ຂໍ້ມູນ",      en: "Data Services",     color: "#f59e0b", pct: 6.0,  amount: "₭ 19.8M"  },
];

const FEES_COMPANY_PALETTE = [FEES_COLOR, "#0ea5e9", "#38bdf8", "#7dd3fc", "#bae6fd", "#e0f2fe"];

const STATUS_CFG = {
  paid:    { lo: "ຊຳລະ", en: "Paid",    color: "#059669", bg: "rgba(5,150,105,0.12)"  },
  pending: { lo: "ລໍຖ້າ", en: "Pending", color: "#f59e0b", bg: "rgba(245,158,11,0.12)" },
  overdue: { lo: "ເກີນ",  en: "Overdue", color: "#dc2626", bg: "rgba(220,38,38,0.12)"  },
};

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg - 90) * (Math.PI / 180);
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}
function donutArc(cx: number, cy: number, R: number, ri: number, s: number, e: number) {
  const p1 = polar(cx, cy, R, s), p2 = polar(cx, cy, R, e);
  const p3 = polar(cx, cy, ri, e), p4 = polar(cx, cy, ri, s);
  const lg = e - s > 180 ? 1 : 0;
  return [`M${p1.x.toFixed(1)},${p1.y.toFixed(1)}`,
    `A${R},${R},0,${lg},1,${p2.x.toFixed(1)},${p2.y.toFixed(1)}`,
    `L${p3.x.toFixed(1)},${p3.y.toFixed(1)}`,
    `A${ri},${ri},0,${lg},0,${p4.x.toFixed(1)},${p4.y.toFixed(1)}`, `Z`].join(" ");
}

export function FeesTabContent({ period }: { period: PeriodKey }) {
  const { data: detail } = useRevenueDetail({ category: "fees", period });
  const TOP_COMPANIES = useMemo(() => {
    const real = detail?.top_companies ?? [];
    const total = real.reduce((s, c) => s + c.amount_lak, 0) || 1;
    return real.map((c) => ({
      lo: c.company_name,
      en: c.company_name,
      fee: "—",
      feeEn: "—",
      amount: c.amount_short,
      pct: (c.amount_lak / total) * 100,
      status: c.risk === "high" ? "overdue" : c.risk === "medium" ? "pending" : "paid",
    }));
  }, [detail]);
  const MONTHS_DATA = useMemo(() => {
    const real = detail?.monthly ?? [];
    return real.map((m) => ({
      lo: m.month_label,
      en: m.month_label,
      filed: Math.round(m.amount / 1e6),
      recv: Math.round(m.amount / 1e6 * 0.92),
    }));
  }, [detail]);
  const { language } = useLanguage();
  const { colors, isDark } = useTheme();
  const lo = language === "lo";

  // Real total revenue for the fees category. Fee-type breakdown is not exposed
  // by mts-api yet, so category/donut sections render empty when absent.
  const realTotalShort = detail?.amount_short;
  const realGrowth = detail?.growth;
  const realCompanies = detail?.companies_count ?? 0;
  const realRecordCount = (detail?.top_companies ?? []).reduce((sum, c) => sum + c.count, 0);
  const avgFee = realRecordCount > 0 && detail?.amount_lak
    ? `₭ ${Math.round(detail.amount_lak / realRecordCount).toLocaleString("en-US")}`
    : "₭ 0";
  const feeBreakdown: typeof FEES_DONUT = [];
  const feeTypes: typeof FEE_TYPES = [];

  const donutCx = 68, donutCy = 68, donutR = 56, donutRi = 36;
  let startDeg = 0;
  const donutPaths = feeBreakdown.map(seg => {
    const sweep = seg.pct * 3.6;
    const end = startDeg + sweep;
    const path = donutArc(donutCx, donutCy, donutR, donutRi, startDeg, end - 0.3);
    startDeg = end;
    return { ...seg, path };
  });

  const maxVal = Math.max(...MONTHS_DATA.map(m => m.filed), 1);
  const barW = 10, barGap = 3, groupGap = 12;
  const groupW = barW * 2 + barGap;
  const chartH = 100, topPad = 10, botPad = 22, leftPad = 30, rightPad = 6;
  const plotW = MONTHS_DATA.length * (groupW + groupGap) - groupGap;
  const svgW = leftPad + plotW + rightPad;
  const svgH = topPad + chartH + botPad;
  const yLines = [0, 1, 2];

  const kpiCards = [
    {
      titleLo: "ຍອດລວມຂໍ້ຮຸ", titleEn: "Total Revenue",
      value: realTotalShort ?? "₭ 0",
      sub: realGrowth ? `${realGrowth} ${lo ? "ທຽບປີກ່ອນ" : "YoY"}` : "0%",
      chip: `${realCompanies} ${lo ? "ບໍລິສັດ" : "companies"}`,
      icon: "cash" as const,
      darkBg: true,
      color: "#fff",
      bg: isDark ? "#1e3a8a" : "#1d4ed8",
      subColor: "rgba(255,255,255,0.7)",
    },
    {
      titleLo: "ຈຳນວນໃນຂໍ້", titleEn: "Records",
      value: realRecordCount.toString(), sub: lo ? "ລາຍການ" : "records",
      chip: lo ? "ລາຍການ" : "records",
      icon: "document-text" as const,
      darkBg: false,
      color: FEES_COLOR,
      bg: isDark ? "rgba(8,145,178,0.14)" : "#ecfeff",
      subColor: colors.textMuted,
    },
    {
      titleLo: "ສະເດ່ນ", titleEn: "Avg. Fee",
      value: avgFee, sub: realRecordCount > 0 ? (lo ? "ສະເລ່ຍຕໍ່ລາຍການ" : "Avg per record") : "",
      chip: lo ? "ສະເລ່ຍ" : "average",
      icon: "trending-up" as const,
      darkBg: false,
      color: "#059669",
      bg: isDark ? "rgba(5,150,105,0.14)" : "#f0fdf4",
      subColor: colors.textMuted,
    },
    {
      titleLo: "ປະເພດ", titleEn: "Filing Types",
      value: feeBreakdown.length.toString(), sub: lo ? "ປະເພດ" : "types tracked",
      chip: lo ? "ປະເພດ" : "types",
      icon: "checkmark-circle" as const,
      darkBg: false,
      color: "#0f766e",
      bg: isDark ? "rgba(15,118,110,0.14)" : "#f0fdfa",
      subColor: colors.textMuted,
    },
  ];

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {kpiCards.map((card, i) => (
          <View key={i} style={[st.kpiCard, {
            backgroundColor: card.bg,
            borderColor: card.darkBg ? "transparent" : card.color + "30",
          }]}>
            <View style={st.kpiTopRow}>
              <Text style={[st.kpiLabel, { color: card.darkBg ? "rgba(255,255,255,0.75)" : colors.textMuted }]} numberOfLines={1}>
                {lo ? card.titleLo : card.titleEn}
              </Text>
              <View style={[st.kpiIconBox, { backgroundColor: card.darkBg ? "rgba(255,255,255,0.2)" : card.color + "22" }]}>
                <Ionicons name={card.icon} size={14} color={card.darkBg ? "#fff" : card.color} />
              </View>
            </View>
            <Text style={[st.kpiValue, { color: card.darkBg ? "#fff" : colors.text }]} numberOfLines={1}>
              {card.value}
            </Text>
            <Text style={[st.kpiSub, { color: card.darkBg ? "rgba(255,255,255,0.65)" : card.subColor }]} numberOfLines={1}>
              {card.sub}
            </Text>
            <View style={st.kpiChipRow}>
              <Ionicons name="trending-up" size={10} color={card.darkBg ? "rgba(255,255,255,0.8)" : card.color} />
              <Text style={[st.kpiChipTxt, { color: card.darkBg ? "rgba(255,255,255,0.8)" : card.color }]} numberOfLines={1}>
                {card.chip}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <View style={st.chartsRow}>
        <GlassCard style={st.barCard}>
          <Text style={[st.cardTitle, { color: colors.text }]}>
            {lo ? "ລາຍການດ຺ອໃຕ້ເດືອນ (Monthly Filings)" : "Monthly Filings"}
          </Text>
          <Text style={[st.cardSub, { color: colors.textMuted }]}>
            {lo ? "ຈຳນວນລາຍການ ແລະ ຍອດຮັບ (ໂດຍ/ສ/ກ#ກ) ລາຍເດືອນ" : "Filed vs. received per month"}
          </Text>
          <View style={st.barLegend}>
            <View style={st.barLegItem}>
              <View style={[st.barLegSq, { backgroundColor: "#1d4ed8" }]} />
              <Text style={[st.barLegTxt, { color: colors.textMuted }]}>{lo ? "ລາຍການ" : "Filed"}</Text>
            </View>
            <View style={st.barLegItem}>
              <View style={[st.barLegSq, { backgroundColor: "#10b981" }]} />
              <Text style={[st.barLegTxt, { color: colors.textMuted }]}>{lo ? "ຮຸ" : "Recv"}</Text>
            </View>
          </View>
          {MONTHS_DATA.length === 0 && (
            <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }} contentContainerStyle={{ flexDirection: "row" }}>
            <Svg width={svgW} height={svgH}>
              {yLines.map(yv => {
                const y = topPad + chartH - (yv / maxVal) * chartH;
                return (
                  <G key={yv}>
                    <Line x1={leftPad} y1={y} x2={svgW - rightPad} y2={y}
                      stroke={isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)"} strokeWidth={1} />
                    <SvgText x={leftPad - 3} y={y + 3} textAnchor="end" fontSize={8} fill={isDark ? "#94a3b8" : "#64748b"}>
                      {yv}
                    </SvgText>
                  </G>
                );
              })}
              {MONTHS_DATA.map((m, i) => {
                const gx = leftPad + i * (groupW + groupGap);
                const h1 = Math.max(3, (m.filed / maxVal) * chartH);
                const h2 = Math.max(3, (m.recv / maxVal) * chartH);
                return (
                  <G key={i}>
                    <Rect x={gx} y={topPad + chartH - h1} width={barW} height={h1} rx={3} fill="#1d4ed8" />
                    <Rect x={gx + barW + barGap} y={topPad + chartH - h2} width={barW} height={h2} rx={3} fill="#10b981" />
                    <SvgText x={gx + groupW / 2} y={svgH - 5} textAnchor="middle" fontSize={8}
                      fill={isDark ? "#94a3b8" : "#64748b"}>{lo ? m.lo : m.en}</SvgText>
                  </G>
                );
              })}
            </Svg>
          </ScrollView>
        </GlassCard>

        <GlassCard style={st.donutCard}>
          <Text style={[st.cardTitle, { color: colors.text }]}>
            {lo ? "ສັດສ່ວນລາຍຊັນຕາມສ#ໍ (Donut)" : "By Fee Type"}
          </Text>
          <Text style={[st.cardSub, { color: colors.textMuted }]}>
            {lo ? "Filing Type Composition" : "Filing Type Composition"}
          </Text>
          <View style={st.donutWrap}>
            <Svg width={136} height={136}>
              {donutPaths.map((seg, i) => (
                <Path key={i} d={seg.path} fill={seg.color} />
              ))}
              <SvgText x={donutCx} y={donutCy - 4} textAnchor="middle" fontSize={9} fontWeight="800"
                fill={isDark ? "#e2e8f0" : "#1e293b"}>
                {formatNumber(feeBreakdown.length)}
              </SvgText>
              <SvgText x={donutCx} y={donutCy + 8} textAnchor="middle" fontSize={8}
                fill={isDark ? "#94a3b8" : "#64748b"}>
                {lo ? "ປະເພດ" : "types"}
              </SvgText>
            </Svg>
          </View>
          <View style={{ gap: 5, marginTop: 2 }}>
            {feeBreakdown.length === 0 && (
              <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
            )}
            {feeBreakdown.map((seg, i) => (
              <View key={i} style={st.legendRow}>
                <View style={[st.legendDot, { backgroundColor: seg.color }]} />
                <Text style={[st.legendLbl, { color: colors.text }]} numberOfLines={1}>
                  {lo ? seg.loLbl : seg.enLbl}
                </Text>
                <Text style={[st.legendPct, { color: seg.color }]}>{seg.pct}%</Text>
              </View>
            ))}
          </View>
        </GlassCard>
      </View>

      <GlassCard style={{ padding: CARD_PAD }}>
        <View style={st.sectionHeader}>
          <View style={[st.sectionDot, { backgroundColor: FEES_COLOR }]} />
          <Text style={[st.sectionTitle, { color: colors.text }]}>
            {lo ? "ລາຍການຊຳລະຄ່າທຳນຽມ" : "Fee Transactions"}
          </Text>
          <View style={[st.badge, { backgroundColor: FEES_COLOR + "20" }]}>
            <Text style={[st.badgeTxt, { color: FEES_COLOR }]}>{TOP_COMPANIES.length}</Text>
          </View>
        </View>
        <View style={{ gap: 0, marginTop: 10 }}>
          {TOP_COMPANIES.length === 0 && (
            <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
          )}
          {TOP_COMPANIES.map((c, i) => {
            const sc = STATUS_CFG[c.status as keyof typeof STATUS_CFG] ?? STATUS_CFG.pending;
            return (
              <View key={i} style={[st.txRow, {
                borderBottomWidth: i < TOP_COMPANIES.length - 1 ? 1 : 0,
                borderBottomColor: colors.divider,
              }]}>
                <View style={[st.txLeft]}>
                  <View style={st.txNameRow}>
                    <Text style={[st.txCompany, { color: colors.text }]} numberOfLines={1}>
                      {lo ? c.lo : c.en}
                    </Text>
                    <View style={[st.statusBadge, { backgroundColor: sc.bg }]}>
                      <Text style={[st.statusTxt, { color: sc.color }]}>{lo ? sc.lo : sc.en}</Text>
                    </View>
                  </View>
                  <Text style={[st.txFee, { color: colors.textMuted }]} numberOfLines={1}>
                    {lo ? c.fee : c.feeEn}
                  </Text>
                  <View style={[st.barTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "#f1f5f9" }]}>
                    <View style={[st.barFill, { width: `${c.pct}%` as any, backgroundColor: FEES_COLOR }]} />
                  </View>
                </View>
                <View style={{ alignItems: "flex-end", gap: 2 }}>
                  <Text style={[st.txAmount, { color: FEES_COLOR }]}>{formatNumber(c.amount)}</Text>
                  <Text style={[st.txPct, { color: colors.textMuted }]}>{c.pct}%</Text>
                </View>
              </View>
            );
          })}
        </View>
      </GlassCard>

      <GlassCard style={{ padding: CARD_PAD }}>
        <View style={st.sectionHeader}>
          <View style={[st.sectionDot, { backgroundColor: "#1d4ed8" }]} />
          <Text style={[st.sectionTitle, { color: colors.text }]}>
            {lo ? "ສະຫຼຸບ ຄ່າທຳນຽມ ຕາມປະເພດ" : "Fees by Category"}
          </Text>
        </View>
        <View style={{ gap: 10, marginTop: 12 }}>
          {feeTypes.length === 0 && (
            <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
          )}
          {feeTypes.map((f, i) => (
            <View key={i} style={st.feeTypeRow}>
              <View style={[st.feeTypeDot, { backgroundColor: f.color }]} />
              <Text style={[st.feeTypeName, { color: colors.text }]} numberOfLines={1}>
                {lo ? f.lo : f.en}
              </Text>
              <View style={{ flex: 1, marginHorizontal: 8 }}>
                <View style={[st.feeTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "#f1f5f9" }]}>
                  <View style={[st.feeFill, { width: `${f.pct}%` as any, backgroundColor: f.color }]} />
                </View>
              </View>
              <Text style={[st.feeAmt, { color: f.color }]}>{formatNumber(f.amount)}</Text>
            </View>
          ))}
        </View>
      </GlassCard>

      <GlassCard style={{ padding: CARD_PAD }}>
        <View style={st.sectionHeader}>
          <View style={[st.sectionDot, { backgroundColor: "#d97706" }]} />
          <Text style={[st.sectionTitle, { color: colors.text }]}>
            {lo ? "ສະຫຼຸບສະຖານະ" : "Status Summary"}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
          {[
            { lo: "ຊຳລະຄົບ", en: "Paid",    value: TOP_COMPANIES.length ? `${Math.round((TOP_COMPANIES.filter((x) => x.status === "paid").length / TOP_COMPANIES.length) * 100)}%` : "0%", color: "#059669" },
            { lo: "ລໍ ຕວດ",  en: "Pending", value: TOP_COMPANIES.length ? `${Math.round((TOP_COMPANIES.filter((x) => x.status === "pending").length / TOP_COMPANIES.length) * 100)}%` : "0%", color: "#f59e0b" },
            { lo: "ເກີນກຳ",  en: "Overdue", value: TOP_COMPANIES.length ? `${Math.round((TOP_COMPANIES.filter((x) => x.status === "overdue").length / TOP_COMPANIES.length) * 100)}%` : "0%",  color: "#dc2626" },
          ].map((s, i) => (
            <View key={i} style={[st.statCard, {
              backgroundColor: s.color + (isDark ? "22" : "12"),
              borderColor: s.color + "30",
              flex: 1,
            }]}>
              <Text style={[st.statVal, { color: s.color }]}>{s.value}</Text>
              <Text style={[st.statLbl, { color: colors.textMuted }]}>{lo ? s.lo : s.en}</Text>
            </View>
          ))}
        </View>
      </GlassCard>
    </View>
  );
}

const st = StyleSheet.create({
  analyticsLabel: { flexDirection: "row", alignItems: "center", gap: 8 },
  analyticsDot: { width: 6, height: 6, borderRadius: 3 },
  analyticsLbl: { fontSize: 11, fontWeight: "600", letterSpacing: 0.5, textTransform: "uppercase" as any },

  kpiCard: { flex: 1, minWidth: 0, borderRadius: 14, borderWidth: 1, padding: 14, gap: 4 },
  kpiTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 2 },
  kpiIconBox: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  kpiLabel: { fontSize: 10, fontWeight: "600", flex: 1 },
  kpiValue: { fontSize: 20, fontWeight: "900", lineHeight: 24 },
  kpiSub: { fontSize: 9 },
  kpiChipRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  kpiChipTxt: { fontSize: 10, fontWeight: "600", flex: 1 },

  // Stacked vertically — each chart card takes full width on its own row
  // so the donut and bar chart can breathe and read at a glance.
  chartsRow: { flexDirection: "column", gap: 12 },
  barCard: { padding: CARD_PAD },
  donutCard: { padding: CARD_PAD },

  cardTitle: { fontSize: 13, fontWeight: "700" },
  cardSub: { fontSize: 10, marginTop: 2 },

  barLegend: { flexDirection: "row", gap: 12, marginTop: 6 },
  barLegItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  barLegSq: { width: 9, height: 7, borderRadius: 2 },
  barLegTxt: { fontSize: 10 },

  donutWrap: { alignItems: "center", marginTop: 10 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  legendLbl: { fontSize: 10, fontWeight: "500", flex: 1 },
  legendPct: { fontSize: 10, fontWeight: "700" },

  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionDot: { width: 6, height: 6, borderRadius: 3 },
  sectionTitle: { flex: 1, fontSize: 14, fontWeight: "700" },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  badgeTxt: { fontSize: 11, fontWeight: "700" },

  txRow: { paddingVertical: 11, flexDirection: "row", alignItems: "center", gap: 10 },
  txLeft: { flex: 1 },
  txNameRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 3 },
  txCompany: { fontSize: 13, fontWeight: "700", flex: 1 },
  statusBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7 },
  statusTxt: { fontSize: 10, fontWeight: "600" },
  txFee: { fontSize: 11, marginBottom: 6 },
  barTrack: { height: 4, borderRadius: 2, overflow: "hidden" },
  barFill: { height: 4, borderRadius: 2 },
  txAmount: { fontSize: 13, fontWeight: "800" },
  txPct: { fontSize: 10 },

  feeTypeRow: { flexDirection: "row", alignItems: "center", gap: 0 },
  feeTypeDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0, marginRight: 8 },
  feeTypeName: { fontSize: 11, fontWeight: "600", width: 110 },
  feeTrack: { height: 6, borderRadius: 3, overflow: "hidden", flex: 1 },
  feeFill: { height: 6, borderRadius: 3 },
  feeAmt: { fontSize: 11, fontWeight: "700", width: 64, textAlign: "right" as any },

  statCard: { borderRadius: 12, padding: 12, borderWidth: 1, alignItems: "center" },
  statVal: { fontSize: 22, fontWeight: "900" },
  statLbl: { fontSize: 11, marginTop: 2 },
  emptyTxt: { fontSize: 11, textAlign: "center", paddingVertical: 16 },
});

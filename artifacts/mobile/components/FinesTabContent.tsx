import React, { useMemo } from "react";
import { View, StyleSheet, Dimensions, ScrollView } from "react-native";
import Svg, { Path, Rect, G, Text as SvgText, Line } from "react-native-svg";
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
const FINE_COLOR = "#dc2626";
const FINE_LIGHT = "#ef4444";
const OTHER_COLOR = "#f97316";

const KPI: Record<PeriodKey, {
  total: string; totalUsd: string; txLabel: string; types: number;
  companies: number; companyLabel: string;
  records: number; recLabel: string;
  avgPerCo: string; avgUnit: string;
}> = {
  week: {
    total: "0.44 ພ.ຕ.ກ", totalUsd: "$19,941,600", txLabel: "422 ສ# - 2 ປ.ດ", types: 2,
    companies: 25, companyLabel: "ວ.ສ.ສ ທ.ກ.ດ",
    records: 422, recLabel: "ລ.ຍ.ຊ.ນ - ດ.ຍ.ດ",
    avgPerCo: "4.4 ຕ.ກ", avgUnit: "ກ.ບ ວ.ວ.ສ.ສ",
  },
  month: {
    total: "1.74 ພ.ຕ.ກ", totalUsd: "$83,256,665", txLabel: "1,686 ສ# - 2 ປ.ດ", types: 2,
    companies: 100, companyLabel: "ວ.ສ.ສ ທ.ກ.ດ (Companies fined)",
    records: 1686, recLabel: "ລ.ຍ.ຊ.ນ - ດ.ຍ.ດ",
    avgPerCo: "17.4 ຕ.ກ", avgUnit: "ກ.ບ ວ.ວ.ສ.ສ",
  },
  quarter: {
    total: "5.22 ພ.ຕ.ກ", totalUsd: "$249,769,995", txLabel: "5,058 ສ# - 2 ປ.ດ", types: 2,
    companies: 300, companyLabel: "ວ.ສ.ສ ທ.ກ.ດ",
    records: 5058, recLabel: "ລ.ຍ.ຊ.ນ - ດ.ຍ.ດ",
    avgPerCo: "17.4 ຕ.ກ", avgUnit: "ກ.ບ ວ.ວ.ສ.ສ",
  },
  year: {
    total: "6.96 ພ.ຕ.ກ", totalUsd: "$333,026,660", txLabel: "6,744 ສ# - 2 ປ.ດ", types: 2,
    companies: 400, companyLabel: "ວ.ສ.ສ ທ.ກ.ດ",
    records: 6744, recLabel: "ລ.ຍ.ຊ.ນ - ດ.ຍ.ດ",
    avgPerCo: "17.4 ຕ.ກ", avgUnit: "ກ.ບ ວ.ວ.ສ.ສ",
  },
};

const VIOLATION_DONUT = [
  { lo: "ລ.ຍ.ຊ.ນ (ໂຄ.ວ.ດ)",   en: "Quota excess",    count: 766, color: OTHER_COLOR },
  { lo: "ຄ.ປ.ດ.ໄ (ລ.ຍ.ການ)", en: "Fines (records)",  count: 920, color: FINE_COLOR  },
];

const REVENUE_DONUT = [
  { lo: "ລ.ຍ.ຊ.ນ",  en: "Other income", pct: 98, color: FINE_COLOR },
  { lo: "ຄ.ປ.ດ.ໄ",  en: "Fines",        pct: 2,  color: OTHER_COLOR },
];

const VIOLATION_TYPES = [
  { lo: "ຂຸດເກີນໂຄ.ວ.ດ",      en: "Quota Exceeded",       count: 382, pct: 41.5, color: FINE_COLOR  },
  { lo: "ຂາດໃບ/ໝົດອາຍຸ",     en: "Missing/Expired Doc",  count: 295, pct: 32.0, color: "#b91c1c"   },
  { lo: "ລາຍງານຊ້າ/ຜິດ",      en: "Late/Wrong Report",    count: 168, pct: 18.2, color: OTHER_COLOR },
  { lo: "ລ.ຍ.ການ ສ.ທ",        en: "Environmental Viol.",   count: 75,  pct: 8.1,  color: "#fca5a5"   },
  { lo: "ອື່ນໆ",               en: "Others",               count: 2,   pct: 0.2,  color: "#6b7280"   },
];

const TOP_VIOLATORS = [
  { lo: "ວິລາວັນ ຣີຊອດ",   en: "Vilavanh Resort",  violation: "ຂຸດເກີນ 34%",       violationEn: "Quota +34%",       amount: "₭ 22M", risk: 91, status: "pending"  },
  { lo: "ບໍ່ທອງ ລາວ",       en: "Bo Thong Lao",     violation: "ຂາດເອ.ສ ຂ.ນ",      violationEn: "Missing transport doc", amount: "₭ 8M",  risk: 58, status: "paid"    },
  { lo: "ອາຊຽນ ມິນເນີລ",   en: "Asean Minerals",    violation: "ລາຍງານຊ້າ",         violationEn: "Late report",           amount: "₭ 14M", risk: 86, status: "overdue"  },
  { lo: "Pacific Minerals", en: "Pacific Minerals",  violation: "ສ.ທ ດ.ນ",           violationEn: "Environmental",        amount: "₭ 6M",  risk: 62, status: "paid"    },
  { lo: "ຊຽງຂ. ຄຳ",        en: "XK Gold",           violation: "ໝົດ ໃ.ອ.ນ",         violationEn: "License expired",      amount: "₭ 4M",  risk: 74, status: "pending"  },
];

const STATUS_CFG = {
  paid:    { lo: "ຊ.ລ", en: "Paid",    color: "#059669", bg: "rgba(5,150,105,0.12)"  },
  pending: { lo: "ລ.ຖ", en: "Pending", color: "#f59e0b", bg: "rgba(245,158,11,0.12)" },
  overdue: { lo: "ເ.ກ", en: "Overdue", color: "#dc2626", bg: "rgba(220,38,38,0.12)"  },
};
type StatusKey = keyof typeof STATUS_CFG;

// Map any raw status value coming from the API onto one of STATUS_CFG's keys.
// The revenue-detail hook currently emits only "paid", but the transaction
// type allows pending/overdue and a real DB value outside this set would make
// a raw STATUS_CFG[status] lookup undefined → undefined.bg throws → the whole
// tab falls into the ErrorBoundary. Default unknown/empty values to "paid".
function normalizeFineStatus(raw: unknown): StatusKey {
  const s = String(raw ?? "").trim().toLowerCase();
  if (s === "pending" || s === "unpaid" || s === "pending_review") return "pending";
  if (s === "overdue" || s === "late" || s === "delinquent") return "overdue";
  return "paid";
}

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg - 90) * (Math.PI / 180);
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}
function donutArc(cx: number, cy: number, R: number, ri: number, s: number, e: number) {
  const p1 = polar(cx, cy, R, s), p2 = polar(cx, cy, R, e);
  const p3 = polar(cx, cy, ri, e), p4 = polar(cx, cy, ri, s);
  const lg = e - s > 180 ? 1 : 0;
  return [
    `M${p1.x.toFixed(1)},${p1.y.toFixed(1)}`,
    `A${R},${R},0,${lg},1,${p2.x.toFixed(1)},${p2.y.toFixed(1)}`,
    `L${p3.x.toFixed(1)},${p3.y.toFixed(1)}`,
    `A${ri},${ri},0,${lg},0,${p4.x.toFixed(1)},${p4.y.toFixed(1)}`,
    `Z`,
  ].join(" ");
}

export function FinesTabContent({ period }: { period: PeriodKey }) {
  const { data: detail } = useRevenueDetail({ category: "fines", period });
  const MONTHS_DATA = useMemo(() => {
    const real = detail?.monthly ?? [];
    return real.map((m) => ({
      lo: m.month_label,
      en: m.month_label,
      fines: Math.round(m.amount / 1e6),
      other: 0,
    }));
  }, [detail]);
  const FINE_TRANSACTIONS = useMemo(() => {
    return (detail?.recent_transactions ?? []).map((tx) => ({
      lo: tx.company_name || tx.tin || tx.ref,
      en: tx.company_name || tx.tin || tx.ref,
      violation: tx.detail || "—",
      violationEn: tx.detail || "—",
      amount: tx.amount_short,
      risk: tx.risk_score,
      status: normalizeFineStatus(tx.status),
    }));
  }, [detail]);
  const { language } = useLanguage();
  const { colors, isDark } = useTheme();
  const lo = language === "lo";
  // Real total revenue + payer count for the fines category. Violation-type
  // analytics are not exposed by mts-api yet, so those sections render empty
  // instead of showing fixed numbers.
  const realTotalShort = detail?.amount_short;
  const realGrowth = detail?.growth;
  const realCompanies = detail?.companies_count ?? 0;
  const realRecordCount = (detail?.top_companies ?? []).reduce((sum, c) => sum + c.count, 0);
  const avgPerCompany = realCompanies > 0 && detail?.amount_lak
    ? `₭ ${Math.round(detail.amount_lak / realCompanies).toLocaleString("en-US")}`
    : "₭ 0";

  const violationData: typeof VIOLATION_DONUT = [];
  const revenueData: typeof REVENUE_DONUT = [];
  const violationTypes: typeof VIOLATION_TYPES = [];

  const totalViolation = violationData.reduce((a, s) => a + s.count, 0);
  let vStart = 0;
  const violationPaths = violationData.map(seg => {
    const sweep = (seg.count / totalViolation) * 360;
    const path = donutArc(54, 54, 46, 30, vStart, vStart + sweep - 0.5);
    vStart += sweep;
    return { ...seg, path };
  });

  let rStart = 0;
  const revenuePaths = revenueData.map(seg => {
    const sweep = seg.pct * 3.6;
    const path = donutArc(52, 52, 44, 28, rStart, rStart + sweep - 0.5);
    rStart += sweep;
    return { ...seg, path };
  });

  const barW = 9, barGap = 2, groupGap = 10;
  const groupW = barW * 2 + barGap;
  const chartH = 100, topPad = 8, botPad = 20, leftPad = 30, rightPad = 6;
  const plotW = MONTHS_DATA.length * (groupW + groupGap) - groupGap;
  const svgW = leftPad + plotW + rightPad;
  const svgH = topPad + chartH + botPad;
  const maxVal = Math.max(...MONTHS_DATA.map(m => m.fines), 1);
  const yLines = [0, 100, 200, 300];

  const kpiCards = [
    {
      titleLo: "ຍອດລວມ (Total Revenue)", titleEn: "Total Revenue",
      value: realTotalShort ?? "₭ 0",
      sub: realGrowth ? `${realGrowth} ${lo ? "ທຽບປີກ່ອນ" : "YoY"}` : "0%",
      chip: `${realCompanies} ${lo ? "ບໍລິສັດ" : "companies"}`,
      icon: "warning" as const, darkBg: true,
      color: "#fff", bg: FINE_COLOR, chipIcon: "trending-down" as const,
    },
    {
      titleLo: "ຈ.ນວນ ວ.ສ.ສ", titleEn: "Companies Fined",
      value: realCompanies.toString(), sub: lo ? "ບໍລິສັດ" : "companies", chip: lo ? "ທັງໝົດ" : "total",
      icon: "business" as const, darkBg: false,
      color: FINE_COLOR, bg: isDark ? "rgba(220,38,38,0.15)" : "#fff1f2", chipIcon: "alert-circle" as const,
    },
    {
      titleLo: "ຈ.ນວນລາຍ (Records)", titleEn: "Records",
      value: realRecordCount.toLocaleString(), sub: lo ? "ລາຍການ" : "records", chip: lo ? "ທັງໝົດ" : "total",
      icon: "cash" as const, darkBg: false,
      color: "#d97706", bg: isDark ? "rgba(217,119,6,0.15)" : "#fffbeb", chipIcon: "document-text" as const,
    },
    {
      titleLo: "ສ.ລ.ຍ/ວ.ສ.ສ (Avg/Co.)", titleEn: "Avg per Company",
      value: avgPerCompany, sub: realCompanies > 0 ? (lo ? "ສະເລ່ຍຕໍ່ບໍລິສັດ" : "Average per company") : "", chip: lo ? "ສະເລ່ຍ" : "average",
      icon: "analytics" as const, darkBg: false,
      color: "#059669", bg: isDark ? "rgba(5,150,105,0.15)" : "#f0fdf4", chipIcon: "trending-up" as const,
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
                <Ionicons name={card.icon} size={13} color={card.darkBg ? "#fff" : card.color} />
              </View>
            </View>
            <Text style={[st.kpiValue, { color: card.darkBg ? "#fff" : colors.text }]} numberOfLines={1}>
              {card.value}
            </Text>
            <Text style={[st.kpiSub, { color: card.darkBg ? "rgba(255,255,255,0.65)" : colors.textMuted }]} numberOfLines={1}>
              {card.sub}
            </Text>
            <View style={st.kpiChipRow}>
              <Ionicons name={card.chipIcon} size={10} color={card.darkBg ? "rgba(255,255,255,0.75)" : card.color} />
              <Text style={[st.kpiChipTxt, { color: card.darkBg ? "rgba(255,255,255,0.75)" : card.color }]} numberOfLines={1}>
                {card.chip}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <View style={st.chartsRow}>
        <GlassCard style={st.violationCard}>
          <View style={st.chartHeaderRow}>
            <Ionicons name="alert-circle" size={13} color={FINE_COLOR} />
            <Text style={[st.cardTitle, { color: colors.text }]}>
              {lo ? "ສ.ດ.ຕ.ມ ປ.ດ.ໄ" : "By Violation"}
            </Text>
          </View>
          <View style={st.donutWrap}>
            <Svg width={108} height={108}>
              {violationPaths.map((seg, i) => (
                <Path key={i} d={seg.path} fill={seg.color} />
              ))}
              <SvgText x={54} y={49} textAnchor="middle" fontSize={8} fill={isDark ? "#e2e8f0" : "#1e293b"}>
                {lo ? "ຄ.ປ.ດ.ໄ:" : "Fines:"}
              </SvgText>
              <SvgText x={54} y={62} textAnchor="middle" fontSize={9} fontWeight="700" fill={isDark ? "#fca5a5" : FINE_COLOR}>
                0 {lo ? "ລາຍ" : "rec"}
              </SvgText>
            </Svg>
          </View>
          <View style={{ gap: 6, marginTop: 2 }}>
            {violationData.length === 0 && (
              <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
            )}
            {violationData.map((seg, i) => (
              <View key={i} style={st.legendRow}>
                <View style={[st.legendDot, { backgroundColor: seg.color }]} />
                <Text style={[st.legendLbl, { color: colors.text }]} numberOfLines={1}>
                  {lo ? seg.lo : seg.en}
                </Text>
                <Text style={[st.legendCount, { color: seg.color }]}>{formatNumber(seg.count)}</Text>
              </View>
            ))}
          </View>
        </GlassCard>

        <GlassCard style={st.barCard}>
          <View style={st.chartHeaderRow}>
            <Ionicons name="bar-chart" size={13} color={FINE_COLOR} />
            <Text style={[st.cardTitle, { color: colors.text }]}>
              {lo ? "ຄ.ປ.ດ.ໄ ລ.ຍ.ດ.ອ.ນ" : "Monthly Fines"}
            </Text>
          </View>
          <View style={st.barLegend}>
            <View style={st.barLegItem}>
              <View style={[st.barLegSq, { backgroundColor: FINE_COLOR }]} />
              <Text style={[st.barLegTxt, { color: colors.textMuted }]}>{lo ? "ຄ.ປ.ດ.ໄ" : "Fines"}</Text>
            </View>
            <View style={st.barLegItem}>
              <View style={[st.barLegSq, { backgroundColor: OTHER_COLOR }]} />
              <Text style={[st.barLegTxt, { color: colors.textMuted }]}>{lo ? "ລ.ຍ.ຊ.ນ" : "Other"}</Text>
            </View>
          </View>
          {MONTHS_DATA.length === 0 && (
            <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
          )}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }} contentContainerStyle={{ flexDirection: "row" }}>
            <Svg width={svgW} height={svgH}>
              {yLines.map(yv => {
                const y = topPad + chartH - (yv / maxVal) * chartH;
                return (
                  <G key={yv}>
                    <Line x1={leftPad} y1={y} x2={svgW - rightPad} y2={y}
                      stroke={isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)"} strokeWidth={1} />
                    <SvgText x={leftPad - 3} y={y + 3} textAnchor="end" fontSize={7} fill={isDark ? "#94a3b8" : "#64748b"}>
                      {yv}M
                    </SvgText>
                  </G>
                );
              })}
              {MONTHS_DATA.map((m, i) => {
                const gx = leftPad + i * (groupW + groupGap);
                const h1 = Math.max(3, (m.fines / maxVal) * chartH);
                const h2 = Math.max(3, (m.other / maxVal) * chartH);
                return (
                  <G key={i}>
                    <Rect x={gx} y={topPad + chartH - h1} width={barW} height={h1} rx={2} fill={FINE_COLOR} />
                    <Rect x={gx + barW + barGap} y={topPad + chartH - h2} width={barW} height={h2} rx={2} fill={OTHER_COLOR} />
                    <SvgText x={gx + groupW / 2} y={svgH - 5} textAnchor="middle" fontSize={7}
                      fill={isDark ? "#94a3b8" : "#64748b"}>{lo ? m.lo : m.en}</SvgText>
                  </G>
                );
              })}
            </Svg>
          </ScrollView>
        </GlassCard>

        <GlassCard style={st.revenueCard}>
          <View style={st.chartHeaderRow}>
            <Ionicons name="time" size={13} color={FINE_COLOR} />
            <Text style={[st.cardTitle, { color: colors.text }]}>
              {lo ? "ສ.ດ.ວ.ນ ລ.ຍ.ຊ.ນ" : "Revenue Split"}
            </Text>
          </View>
          <View style={st.donutWrap}>
            <Svg width={104} height={104}>
              {revenuePaths.map((seg, i) => (
                <Path key={i} d={seg.path} fill={seg.color} />
              ))}
              <SvgText x={52} y={48} textAnchor="middle" fontSize={9} fontWeight="800"
                fill={isDark ? "#fca5a5" : FINE_COLOR}>0%</SvgText>
              <SvgText x={52} y={60} textAnchor="middle" fontSize={7} fill={isDark ? "#94a3b8" : "#64748b"}>
                {lo ? "ລ.ຍ.ຊ.ນ" : "income"}
              </SvgText>
            </Svg>
          </View>
          <View style={{ gap: 6, marginTop: 2 }}>
            {revenueData.length === 0 && (
              <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
            )}
            {revenueData.map((seg, i) => (
              <View key={i} style={st.legendRow}>
                <View style={[st.legendDot, { backgroundColor: seg.color }]} />
                <Text style={[st.legendLbl, { color: colors.text }]} numberOfLines={1}>
                  {lo ? seg.lo : seg.en}
                </Text>
                <Text style={[st.legendCount, { color: seg.color }]}>{seg.pct}%</Text>
              </View>
            ))}
          </View>
        </GlassCard>
      </View>

      <GlassCard style={{ padding: CARD_PAD }}>
        <View style={st.sectionHeader}>
          <View style={[st.sectionDot, { backgroundColor: FINE_COLOR }]} />
          <Text style={[st.sectionTitle, { color: colors.text }]}>
            {lo ? "ປ.ດ ການ ລ.ຂ.ດ" : "Violation Breakdown"}
          </Text>
        </View>
        <View style={{ gap: 9, marginTop: 12 }}>
          {violationTypes.length === 0 && (
            <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
          )}
          {violationTypes.map((v, i) => (
            <View key={i} style={st.violRow}>
              <View style={[st.violRankBox, {
                backgroundColor: i === 0 ? FINE_COLOR : isDark ? "rgba(255,255,255,0.08)" : "#fef2f2",
              }]}>
                <Text style={[st.violRank, { color: i === 0 ? "#fff" : FINE_COLOR }]}>#{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={st.violNameRow}>
                  <Text style={[st.violName, { color: colors.text }]} numberOfLines={1}>
                    {lo ? v.lo : v.en}
                  </Text>
                  <Text style={[st.violCount, { color: v.color }]}>{formatNumber(v.count)} {lo ? "ລາຍ" : "cases"}</Text>
                </View>
                <View style={[st.violTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "#fee2e2" }]}>
                  <View style={[st.violFill, { width: `${v.pct}%` as any, backgroundColor: v.color }]} />
                </View>
              </View>
              <Text style={[st.violPct, { color: colors.textMuted }]}>{v.pct}%</Text>
            </View>
          ))}
        </View>
      </GlassCard>

      <GlassCard style={{ padding: CARD_PAD }}>
        <View style={st.sectionHeader}>
          <View style={[st.sectionDot, { backgroundColor: "#b91c1c" }]} />
          <Text style={[st.sectionTitle, { color: colors.text }]}>
            {lo ? "Top 5 ຜ.ລ.ຂ.ດ ສ.ງ.ສ.ດ" : "Top 5 Violators"}
          </Text>
          <View style={[st.aiBadge, { backgroundColor: isDark ? "rgba(220,38,38,0.2)" : "#fef2f2" }]}>
            <Ionicons name="hardware-chip" size={10} color={FINE_COLOR} />
            <Text style={[st.aiTxt, { color: FINE_COLOR }]}>AI</Text>
          </View>
        </View>
        <View style={{ gap: 0, marginTop: 10 }}>
          {FINE_TRANSACTIONS.length === 0 && (
            <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
          )}
          {FINE_TRANSACTIONS.map((v, i) => {
            const sc = STATUS_CFG[v.status] ?? STATUS_CFG.paid;
            const riskColor = v.risk >= 80 ? "#dc2626" : v.risk >= 60 ? "#d97706" : "#059669";
            return (
              <View key={i} style={[st.txRow, {
                borderBottomWidth: i < FINE_TRANSACTIONS.length - 1 ? 1 : 0,
                borderBottomColor: colors.divider,
                borderLeftWidth: v.risk >= 80 ? 3 : 0,
                borderLeftColor: FINE_COLOR,
                paddingLeft: v.risk >= 80 ? 11 : 14,
              }]}>
                <View style={{ flex: 1 }}>
                  <View style={st.txNameRow}>
                    <Text style={[st.txCompany, { color: colors.text }]} numberOfLines={1}>
                      {lo ? v.lo : v.en}
                    </Text>
                    <View style={[st.statusBadge, { backgroundColor: sc.bg }]}>
                      <Text style={[st.statusTxt, { color: sc.color }]}>{lo ? sc.lo : sc.en}</Text>
                    </View>
                  </View>
                  <Text style={[st.txViolation, { color: colors.textMuted }]} numberOfLines={1}>
                    {lo ? v.violation : v.violationEn}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 3 }}>
                  <Text style={[st.txAmount, { color: FINE_COLOR }]}>{formatNumber(v.amount)}</Text>
                  <View style={[st.riskBadge, { backgroundColor: riskColor + "20" }]}>
                    <Ionicons name="hardware-chip" size={9} color={riskColor} />
                    <Text style={[st.riskTxt, { color: riskColor }]}>{v.risk}</Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </GlassCard>

      <GlassCard style={{ padding: CARD_PAD }}>
        <View style={st.sectionHeader}>
          <View style={[st.sectionDot, { backgroundColor: "#d97706" }]} />
          <Text style={[st.sectionTitle, { color: colors.text }]}>
            {lo ? "ສ.ລ.ບ ສ.ສ.ນ.ໄ" : "Fine Status"}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
          {[
            { lo: "ຊ.ລ.ຄ.ບ", en: "Collected", value: FINE_TRANSACTIONS.length ? `${Math.round((FINE_TRANSACTIONS.filter((x) => x.status === "paid").length / FINE_TRANSACTIONS.length) * 100)}%` : "0%", color: "#059669" },
            { lo: "ລ.ຖ",      en: "Pending",   value: FINE_TRANSACTIONS.length ? `${Math.round((FINE_TRANSACTIONS.filter((x) => x.status === "pending").length / FINE_TRANSACTIONS.length) * 100)}%` : "0%", color: "#f59e0b" },
            { lo: "ຈ.ລ.ນ",    en: "Overdue",   value: FINE_TRANSACTIONS.length ? `${Math.round((FINE_TRANSACTIONS.filter((x) => x.status === "overdue").length / FINE_TRANSACTIONS.length) * 100)}%` : "0%",  color: "#dc2626" },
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
  kpiCard: { flex: 1, minWidth: 0, borderRadius: 14, borderWidth: 1, padding: 14, gap: 3 },
  kpiTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 2 },
  kpiIconBox: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  kpiLabel: { fontSize: 10, fontWeight: "600", flex: 1 },
  kpiValue: { fontSize: 20, fontWeight: "900", lineHeight: 24 },
  kpiSub: { fontSize: 9 },
  kpiChipRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  kpiChipTxt: { fontSize: 10, fontWeight: "600", flex: 1 },

  // Stacked vertically — each chart card takes full width on its own row
  // so the donut, bar chart, and revenue split can breathe and read at a glance.
  chartsRow: { flexDirection: "column", gap: 12 },
  violationCard: { padding: CARD_PAD },
  barCard: { padding: CARD_PAD },
  revenueCard: { padding: CARD_PAD },

  chartHeaderRow: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 2 },
  cardTitle: { fontSize: 11, fontWeight: "700", flex: 1 },

  donutWrap: { alignItems: "center", marginTop: 8 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  legendLbl: { fontSize: 9, fontWeight: "500", flex: 1 },
  legendCount: { fontSize: 9, fontWeight: "700" },

  barLegend: { flexDirection: "row", gap: 10, marginTop: 4 },
  barLegItem: { flexDirection: "row", alignItems: "center", gap: 3 },
  barLegSq: { width: 8, height: 6, borderRadius: 2 },
  barLegTxt: { fontSize: 9 },

  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionDot: { width: 6, height: 6, borderRadius: 3 },
  sectionTitle: { flex: 1, fontSize: 14, fontWeight: "700" },
  aiBadge: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  aiTxt: { fontSize: 10, fontWeight: "700" },

  violRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  violRankBox: { width: 26, height: 26, borderRadius: 7, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  violRank: { fontSize: 10, fontWeight: "800" },
  violNameRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  violName: { fontSize: 11, fontWeight: "600", flex: 1 },
  violCount: { fontSize: 10, fontWeight: "700" },
  violTrack: { height: 5, borderRadius: 3, overflow: "hidden", flex: 1 },
  violFill: { height: 5, borderRadius: 3 },
  violPct: { fontSize: 10, width: 32, textAlign: "right" as any },

  txRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 14 },
  txNameRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 3 },
  txCompany: { fontSize: 13, fontWeight: "700", flex: 1 },
  statusBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7 },
  statusTxt: { fontSize: 9, fontWeight: "600" },
  txViolation: { fontSize: 11 },
  txAmount: { fontSize: 13, fontWeight: "800" },
  riskBadge: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 7 },
  riskTxt: { fontSize: 10, fontWeight: "700" },

  statCard: { borderRadius: 12, padding: 12, borderWidth: 1, alignItems: "center" },
  statVal: { fontSize: 22, fontWeight: "900" },
  statLbl: { fontSize: 11, marginTop: 2 },
  emptyTxt: { fontSize: 11, textAlign: "center", paddingVertical: 16 },
});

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
const ROYALTY_COLOR = "#0f766e";

const KPI: Record<PeriodKey, {
  total: string; totalUsd: string; totalKip: string;
  count: number; newCount: number;
  usdEquiv: string; usdKip: string;
  completed: number; completedLbl: string;
}> = {
  week: {
    total: "5.09 ພ.ຕ", totalUsd: "$230,721,846", totalKip: "₭5,090,000,000,000",
    count: 162, newCount: 14,
    usdEquiv: "22.32 ຕ.ກ", usdKip: "₭22,320,000,000",
    completed: 162, completedLbl: "ລາຍການ",
  },
  month: {
    total: "20.36 ພ.ຕ", totalUsd: "$922,887,384", totalKip: "₭20,360,000,000,000",
    count: 650, newCount: 57,
    usdEquiv: "89.37 ຕ.ກ", usdKip: "₭89,370,000,000",
    completed: 650, completedLbl: "ລາຍການ",
  },
  quarter: {
    total: "61.08 ພ.ຕ", totalUsd: "$2,768,662,152", totalKip: "₭61,080,000,000,000",
    count: 1950, newCount: 171,
    usdEquiv: "268.11 ຕ.ກ", usdKip: "₭268,110,000,000",
    completed: 1950, completedLbl: "ລາຍການ",
  },
  year: {
    total: "244.32 ພ.ຕ", totalUsd: "$11,074,648,608", totalKip: "₭244,320,000,000,000",
    count: 7800, newCount: 684,
    usdEquiv: "1,072.44 ຕ.ກ", usdKip: "₭1,072,440,000,000",
    completed: 7800, completedLbl: "ລາຍການ",
  },
};

const MINERALS_DONUT = [
  { loLbl: "ທອງຄຳ",    enLbl: "Gold",      pct: 38.4, color: "#f59e0b" },
  { loLbl: "ທອງແດງ",   enLbl: "Copper",    pct: 24.1, color: "#3b82f6" },
  { loLbl: "ໂປຕາດ",    enLbl: "Potash",    pct: 14.7, color: "#eab308" },
  { loLbl: "ສັງກະສີ",  enLbl: "Zinc",      pct: 8.9,  color: "#10b981" },
  { loLbl: "ຊາຍທ",     enLbl: "Silica",    pct: 6.2,  color: "#06b6d4" },
  { loLbl: "ຖ່ານຫີນ",  enLbl: "Coal",      pct: 4.1,  color: "#6b7280" },
  { loLbl: "ຢາໄຕ",     enLbl: "Bauxite",   pct: 2.3,  color: "#ef4444" },
  { loLbl: "ອື່ນໆ",    enLbl: "Others",    pct: 1.3,  color: "#67e8f9" },
];

const ROYALTY_COMPANY_PALETTE = [ROYALTY_COLOR, "#67e8f9", "#c4b5fd", "#ddd6fe", "#ecfeff", "#f3e8ff"];

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg - 90) * (Math.PI / 180);
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function donutArc(cx: number, cy: number, R: number, ri: number, s: number, e: number) {
  const p1 = polar(cx, cy, R, s);
  const p2 = polar(cx, cy, R, e);
  const p3 = polar(cx, cy, ri, e);
  const p4 = polar(cx, cy, ri, s);
  const lg = e - s > 180 ? 1 : 0;
  return [
    `M${p1.x.toFixed(1)},${p1.y.toFixed(1)}`,
    `A${R},${R},0,${lg},1,${p2.x.toFixed(1)},${p2.y.toFixed(1)}`,
    `L${p3.x.toFixed(1)},${p3.y.toFixed(1)}`,
    `A${ri},${ri},0,${lg},0,${p4.x.toFixed(1)},${p4.y.toFixed(1)}`,
    `Z`,
  ].join(" ");
}

export function RoyaltyTabContent({ period }: { period: PeriodKey }) {
  const { data: detail } = useRevenueDetail({ category: "royalty", period });
  const TOP_COMPANIES = useMemo(() => {
    const real = detail?.top_companies ?? [];
    const total = real.reduce((s, c) => s + c.amount_lak, 0) || 1;
    return real.map((c) => ({
      lo: c.company_name,
      en: c.company_name,
      mineral: "—",
      mineralEn: "—",
      amount: c.amount_short,
      pct: (c.amount_lak / total) * 100,
    }));
  }, [detail]);
  const MONTHS_DATA = useMemo(() => {
    const real = detail?.monthly ?? [];
    return real.map((m) => ({
      lo: m.month_label,
      en: m.month_label,
      royalty: Math.round(m.amount / 1e6),
      recv: Math.round(m.amount / 1e6 * 0.92),
    }));
  }, [detail]);
  const { language } = useLanguage();
  const { colors, isDark } = useTheme();
  const lo = language === "lo";

  // Real by-mineral share for the donut. If the API has no mineral breakdown,
  // the donut renders empty instead of using sample values.
  const realTotalShort = detail?.amount_short;
  const realGrowth = detail?.growth;
  const realCompanies = detail?.companies_count ?? 0;
  const realRecordCount = (detail?.top_companies ?? []).reduce((sum, c) => sum + c.count, 0);
  const realMinerals = useMemo(() => {
    const real = detail?.by_mineral ?? [];
    return real.slice(0, 8).map((m) => ({
      loLbl: m.name,
      enLbl: m.name,
      pct: Number(m.share_pct.toFixed(1)),
      color: m.color,
    }));
  }, [detail]);
  const donutData = realMinerals;

  const donutCx = 70, donutCy = 70, donutR = 58, donutRi = 38;
  let startDeg = 0;
  const donutPaths = donutData.map(seg => {
    const sweep = seg.pct * 3.6;
    const end = startDeg + sweep;
    const path = donutArc(donutCx, donutCy, donutR, donutRi, startDeg, end - 0.5);
    startDeg = end;
    return { ...seg, path };
  });

  const barW = 10;
  const barGap = 3;
  const groupGap = 12;
  const groupW = barW * 2 + barGap;
  const chartH = 110;
  const topPad = 10;
  const botPad = 24;
  const leftPad = 34;
  const rightPad = 8;
  const plotW = MONTHS_DATA.length * (groupW + groupGap) - groupGap;
  const svgW = leftPad + plotW + rightPad;
  const svgH = topPad + chartH + botPad;
  const maxVal = 1000;
  const yLines = [0, 250, 500, 750, 1000];

  const kpiCards = [
    {
      titleLo: "ຍອດລາຍຮັບຄ່າຊັບ", titleEn: "Total Royalty",
      valueLo: realTotalShort ?? "₭ 0", valueEn: realTotalShort ?? "₭ 0",
      sub: realGrowth ? `${realGrowth} ${lo ? "ທຽບປີກ່ອນ" : "YoY"}` : "0%",
      chip: `${realCompanies} ${lo ? "ບໍລິສັດ" : "companies"}`,
      icon: "diamond" as const,
      color: ROYALTY_COLOR,
      bg: isDark ? "rgba(15,118,110,0.18)" : "#f0fdfa",
      headerColor: isDark ? "rgba(15,118,110,0.35)" : "#ecfeff",
      headerLabel: lo ? "ລວມທຸລຸກ" : "All Records",
    },
    {
      titleLo: "ຈຳນວນລາຍການ", titleEn: "Total Filings",
      valueLo: realRecordCount.toLocaleString(), valueEn: realRecordCount.toLocaleString(),
      sub: lo ? "ລາຍການ" : "records",
      chip: lo ? "ລາຍການ" : "records",
      icon: "document-text" as const,
      color: "#d97706",
      bg: isDark ? "rgba(217,119,6,0.18)" : "#fffbeb",
      headerColor: isDark ? "rgba(217,119,6,0.35)" : "#fef3c7",
      headerLabel: lo ? "ຈຳນວນໄດ້ຮັບ" : "Received",
    },
    {
      titleLo: "ແຮ່ທາດ", titleEn: "Minerals",
      valueLo: realMinerals.length.toLocaleString(), valueEn: realMinerals.length.toLocaleString(),
      sub: lo ? "ປະເພດ" : "types", chip: lo ? "ແຮ່ທາດ" : "minerals",
      icon: "cash" as const,
      color: "#059669",
      bg: isDark ? "rgba(5,150,105,0.18)" : "#f0fdf4",
      headerColor: isDark ? "rgba(5,150,105,0.35)" : "#dcfce7",
      headerLabel: lo ? "ສະເດ່ນ" : "Highlight",
    },
    {
      titleLo: "ລາຍການທັງໝົດ", titleEn: "All Records",
      valueLo: realRecordCount.toLocaleString(), valueEn: realRecordCount.toLocaleString(),
      sub: lo ? "ລາຍການ" : "records",
      chip: lo ? "ລາຍການ" : "records",
      icon: "checkmark-circle" as const,
      color: "#0891b2",
      bg: isDark ? "rgba(8,145,178,0.18)" : "#ecfeff",
      headerColor: isDark ? "rgba(8,145,178,0.35)" : "#cffafe",
      headerLabel: lo ? "ສຸດທ໌ກາ" : "Total",
    },
  ];

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {kpiCards.map((card, i) => (
          <View key={i} style={[st.kpiCard, { backgroundColor: card.bg, borderColor: card.color + "30" }]}>
            <View style={[st.kpiHeader, { backgroundColor: card.headerColor }]}>
              <Text style={[st.kpiHeaderLbl, { color: card.color }]}>{card.headerLabel}</Text>
              <View style={[st.kpiIconBox, { backgroundColor: card.color + "25" }]}>
                <Ionicons name={card.icon} size={13} color={card.color} />
              </View>
            </View>
            <View style={st.kpiBody}>
              <Text style={[st.kpiTitle, { color: colors.textMuted }]} numberOfLines={1}>
                {lo ? card.titleLo : card.titleEn}
              </Text>
              <Text style={[st.kpiValue, { color: colors.text }]} numberOfLines={1}>
                {lo ? card.valueLo : card.valueEn}
              </Text>
              <Text style={[st.kpiSub, { color: colors.textMuted }]} numberOfLines={1}>{card.sub}</Text>
              <Text style={[st.kpiChip, { color: card.color }]} numberOfLines={1}>{card.chip}</Text>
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
            {lo ? "ຈຳນວນລາຍການ ແລະ ຮຸ (ໂດຍ/ສ/ບ) ລາຍເດືອນ" : "Royalty filed vs. received by month"}
          </Text>
          <View style={st.barLegend}>
            <View style={st.barLegItem}>
              <View style={[st.barLegSq, { backgroundColor: ROYALTY_COLOR }]} />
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
                    <SvgText x={leftPad - 3} y={y + 3} textAnchor="end" fontSize={8}
                      fill={isDark ? "#94a3b8" : "#64748b"}>
                      {yv >= 1000 ? `${yv / 1000}k` : yv === 0 ? "0" : `${yv}`}
                    </SvgText>
                  </G>
                );
              })}
              {MONTHS_DATA.map((m, i) => {
                const gx = leftPad + i * (groupW + groupGap);
                const h1 = Math.max(3, (m.royalty / maxVal) * chartH);
                const h2 = Math.max(3, (m.recv / maxVal) * chartH);
                return (
                  <G key={i}>
                    <Rect x={gx} y={topPad + chartH - h1} width={barW} height={h1} rx={3} fill={ROYALTY_COLOR} />
                    <Rect x={gx + barW + barGap} y={topPad + chartH - h2} width={barW} height={h2} rx={3} fill="#10b981" />
                    <SvgText x={gx + groupW / 2} y={svgH - 6} textAnchor="middle" fontSize={8}
                      fill={isDark ? "#94a3b8" : "#64748b"}>{lo ? m.lo : m.en}</SvgText>
                  </G>
                );
              })}
            </Svg>
          </ScrollView>
        </GlassCard>

        <GlassCard style={st.donutCard}>
          <Text style={[st.cardTitle, { color: colors.text }]}>
            {lo ? "ສັດສ່ວນລາຍຊັນຕາມສ#ໍ" : "By Mineral"}
          </Text>
          <Text style={[st.cardSub, { color: colors.textMuted }]}>
            {lo ? "ທຸລຸກ" : "All records"}
          </Text>
          <View style={st.donutWrap}>
            <Svg width={140} height={140}>
              {donutPaths.map((seg, i) => (
                <Path key={i} d={seg.path} fill={seg.color} />
              ))}
              <SvgText x={donutCx} y={donutCy - 6} textAnchor="middle" fontSize={10} fontWeight="800"
                fill={isDark ? "#e2e8f0" : "#1e293b"}>
                {donutData.length}
              </SvgText>
              <SvgText x={donutCx} y={donutCy + 7} textAnchor="middle" fontSize={8}
                fill={isDark ? "#94a3b8" : "#64748b"}>
                {lo ? "ປະເພດ" : "types"}
              </SvgText>
            </Svg>
          </View>
          <View style={{ gap: 5, marginTop: 2 }}>
            {donutData.length === 0 && (
              <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
            )}
            {donutData.map((seg, i) => (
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
          <View style={[st.sectionDot, { backgroundColor: ROYALTY_COLOR }]} />
          <Text style={[st.sectionTitle, { color: colors.text }]}>
            {lo ? "Top 5 ບໍລິສັດລາຍຊັບສູງສຸດ" : "Top 5 Royalty Payers"}
          </Text>
          <View style={[st.badge, { backgroundColor: ROYALTY_COLOR + "20" }]}>
            <Text style={[st.badgeTxt, { color: ROYALTY_COLOR }]}>5</Text>
          </View>
        </View>
        <View style={{ gap: 11, marginTop: 12 }}>
          {TOP_COMPANIES.length === 0 && (
            <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
          )}
          {TOP_COMPANIES.map((c, i) => (
            <View key={i} style={st.compRow}>
              <View style={[st.rankBox, {
                backgroundColor: i === 0 ? ROYALTY_COLOR : i === 1 ? "#1a5ae8" : isDark ? "rgba(255,255,255,0.08)" : "#f1f5f9"
              }]}>
                <Text style={[st.rankTxt, { color: i < 2 ? "#fff" : colors.textMuted }]}>#{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={st.compNameRow}>
                  <Text style={[st.compName, { color: colors.text }]} numberOfLines={1}>
                    {lo ? c.lo : c.en}
                  </Text>
                  <View style={[st.mineralTag, { backgroundColor: "#f59e0b20" }]}>
                    <Text style={[st.mineralTxt, { color: "#d97706" }]}>
                      {lo ? c.mineral : c.mineralEn}
                    </Text>
                  </View>
                </View>
                <View style={[st.barTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "#f1f5f9" }]}>
                  <View style={[st.barFill, {
                    width: `${c.pct}%` as any,
                    backgroundColor: i === 0 ? ROYALTY_COLOR : i === 1 ? "#1a5ae8" : "#0891b2"
                  }]} />
                </View>
              </View>
              <View style={{ alignItems: "flex-end", gap: 2 }}>
                <Text style={[st.compAmt, { color: ROYALTY_COLOR }]}>{formatNumber(c.amount)}</Text>
                <Text style={[st.compPct, { color: colors.textMuted }]}>{c.pct}%</Text>
              </View>
            </View>
          ))}
        </View>
      </GlassCard>

      <GlassCard style={{ padding: CARD_PAD }}>
        <View style={st.sectionHeader}>
          <View style={[st.sectionDot, { backgroundColor: "#d97706" }]} />
          <Text style={[st.sectionTitle, { color: colors.text }]}>
            {lo ? "ສະຫຼຸບສະຖານະຄ່າຊັບ" : "Royalty Status"}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
          {[
            { lo: "ຊຳລະຄົບ", en: "Paid",    value: "72%", color: "#059669" },
            { lo: "ລໍ ຕວດ",  en: "Pending", value: "20%", color: "#f59e0b" },
            { lo: "ເກີນກຳ",  en: "Overdue", value: "8%",  color: "#dc2626" },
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
  kpiCard: {
    flex: 1, minWidth: 0, borderRadius: 14, borderWidth: 1, overflow: "hidden",
  },
  kpiHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingHorizontal: 12, paddingVertical: 8,
  },
  kpiHeaderLbl: { fontSize: 11, fontWeight: "700" },
  kpiIconBox: { width: 24, height: 24, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  kpiBody: { padding: 12, gap: 3 },
  kpiTitle: { fontSize: 10, fontWeight: "600" },
  kpiValue: { fontSize: 20, fontWeight: "900", lineHeight: 24, marginTop: 2 },
  kpiSub: { fontSize: 9 },
  kpiChip: { fontSize: 10, fontWeight: "700", marginTop: 2 },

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

  compRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  rankBox: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  rankTxt: { fontSize: 11, fontWeight: "800" },
  compNameRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 5 },
  compName: { fontSize: 12, fontWeight: "600", flex: 1 },
  mineralTag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  mineralTxt: { fontSize: 9, fontWeight: "700" },
  barTrack: { height: 5, borderRadius: 3, overflow: "hidden" },
  barFill: { height: 5, borderRadius: 3 },
  compAmt: { fontSize: 12, fontWeight: "800" },
  compPct: { fontSize: 10 },

  statCard: { borderRadius: 12, padding: 12, borderWidth: 1, alignItems: "center" },
  statVal: { fontSize: 22, fontWeight: "900" },
  statLbl: { fontSize: 11, marginTop: 2 },
  emptyTxt: { fontSize: 11, textAlign: "center", paddingVertical: 16 },
});

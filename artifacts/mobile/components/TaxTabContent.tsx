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

const TAX_COLOR = "#0035BD";

const KPI: Record<PeriodKey, {
  total: string; totalUsd: string; totalTx: number;
  filings: number; filed: number; late: number;
  top10: string; top10Usd: string; top10Count: number;
  rank1: string; rank1Usd: string; rank1Tx: number;
}> = {
  week: {
    total: "₭ 130M", totalUsd: "$5,887,256", totalTx: 312,
    filings: 312, filed: 42, late: 8,
    top10: "₭ 121M", top10Usd: "$5,478,310", top10Count: 10,
    rank1: "₭ 76M", rank1Usd: "$3,441,360", rank1Tx: 18,
  },
  month: {
    total: "₭ 570M", totalUsd: "$25,794,520", totalTx: 1380,
    filings: 1380, filed: 154, late: 17,
    top10: "₭ 529M", top10Usd: "$23,938,640", top10Count: 10,
    rank1: "₭ 330M", rank1Usd: "$14,935,280", rank1Tx: 426,
  },
  quarter: {
    total: "₭ 1.71B", totalUsd: "$77,383,560", totalTx: 4140,
    filings: 4140, filed: 462, late: 51,
    top10: "₭ 1.59B", top10Usd: "$71,941,920", top10Count: 10,
    rank1: "₭ 990M", rank1Usd: "$44,805,840", rank1Tx: 1278,
  },
  year: {
    total: "₭ 6.84B", totalUsd: "$309,534,240", totalTx: 16560,
    filings: 16560, filed: 1848, late: 204,
    top10: "₭ 6.36B", top10Usd: "$287,767,680", top10Count: 10,
    rank1: "₭ 3.96B", rank1Usd: "$179,223,360", rank1Tx: 5112,
  },
};

const TAX_DONUT = [
  { loLbl: "ອາກອນກຳໄລ",   enLbl: "Profit Tax",    pct: 42.1, color: "#0035BD" },
  { loLbl: "VAT",           enLbl: "VAT",           pct: 31.4, color: "#0891b2" },
  { loLbl: "ອາກອນລາຍໄດ້", enLbl: "Income Tax",    pct: 18.3, color: "#d97706" },
  { loLbl: "ຫັກ ณ ແຫຼ່ງ", enLbl: "Withholding",   pct: 8.2,  color: "#10b981" },
];

const TAX_COMPANY_PALETTE = [TAX_COLOR, "#1a5ae8", "#0891b2", "#67e8f9", "#c4b5fd", "#ddd6fe"];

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

export function TaxTabContent({ period }: { period: PeriodKey }) {
  const { data: detail } = useRevenueDetail({ category: "tax", period });
  const TOP_COMPANIES = useMemo(() => {
    const real = detail?.top_companies ?? [];
    const total = real.reduce((s, c) => s + c.amount_lak, 0) || 1;
    return real.map((c, i) => ({
      lo: c.company_name,
      en: c.company_name,
      amount: c.amount_short,
      pct: (c.amount_lak / total) * 100,
      color: TAX_COMPANY_PALETTE[i % TAX_COMPANY_PALETTE.length],
    }));
  }, [detail]);
  const MONTHS_TAX = useMemo(() => {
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

  // Real aggregates from the hook. Tax type breakdown uses by_mineral when
  // available; otherwise it renders empty.
  const realTotalShort = detail?.amount_short;
  const realGrowth = detail?.growth;
  const realCompanies = detail?.companies_count ?? 0;
  const realRecordCount = (detail?.top_companies ?? []).reduce((sum, c) => sum + c.count, 0);
  const realTopSum = (detail?.top_companies ?? []).reduce((s, c) => s + c.amount_lak, 0);
  const realTopSumShort = detail?.top_companies?.length
    ? `₭ ${realTopSum >= 1e9 ? (realTopSum / 1e9).toFixed(1) + "B" : realTopSum >= 1e6 ? (realTopSum / 1e6).toFixed(1) + "M" : realTopSum.toLocaleString()}`
    : undefined;
  const realRank1 = detail?.top_companies?.[0];
  const taxBreakdown = useMemo(() => {
    return (detail?.by_mineral ?? []).slice(0, 6).map((m) => ({
      loLbl: m.name,
      enLbl: m.name,
      pct: Number(m.share_pct.toFixed(1)),
      color: m.color,
    }));
  }, [detail]);

  const donutCx = 62, donutCy = 62, donutR = 52, donutRi = 34;
  let startDeg = 0;
  const donutPaths = taxBreakdown.map(seg => {
    const sweep = seg.pct * 3.6;
    const path = donutArc(donutCx, donutCy, donutR, donutRi, startDeg, startDeg + sweep - 0.5);
    startDeg += sweep;
    return { ...seg, path };
  });

  const barW = 9;
  const barGap = 2;
  const groupGap = 10;
  const groupW = barW * 2 + barGap;
  const chartH = 90;
  const topPad = 8;
  const botPad = 20;
  const leftPad = 28;
  const rightPad = 6;
  const plotW = MONTHS_TAX.length * (groupW + groupGap) - groupGap;
  const svgW = leftPad + plotW + rightPad;
  const svgH = topPad + chartH + botPad;
  const maxVal = 1400;
  const yLines = [0, 500, 1000];

  const kpiCards = [
    {
      titleLo: "ຍອດອາກອນລວມ", titleEn: "Total Tax",
      value: realTotalShort ?? "₭ 0",
      sub: realGrowth ? `${realGrowth} ${lo ? "ທຽບປີກ່ອນ" : "YoY"}` : "0%",
      chip1: `${realCompanies} ${lo ? "ບໍລິສັດ" : "companies"}`,
      chip2: lo ? "ດູຜົນປະລາຍອາກອນ" : "View tax breakdown",
      icon: "cash" as const, color: TAX_COLOR, bg: isDark ? "rgba(0,53,189,0.2)" : "#eef2ff",
    },
    {
      titleLo: "ຈຳນວນລາຍການ", titleEn: "Total Filings",
      value: realRecordCount.toLocaleString(),
      sub: lo ? "ລາຍການ" : "records",
      chip1: lo ? "ລາຍການ" : "records",
      chip2: lo ? "ລາຍການທັງໝົດ" : "Total records",
      icon: "document-text" as const, color: "#0891b2", bg: isDark ? "rgba(8,145,178,0.2)" : "#ecfeff",
    },
    {
      titleLo: "TOP 10 ລວມ", titleEn: "Top 10 Total",
      value: realTopSumShort ?? "₭ 0",
      sub: "",
      chip1: `${lo ? "ກົບ TOP 10 ນໍ້" : "Covers Top 10 payers"}`,
      chip2: `${realCompanies} ${lo ? "ນໍ້" : "entities"}`,
      icon: "podium" as const, color: "#dc2626", bg: isDark ? "rgba(220,38,38,0.2)" : "#fef2f2",
    },
    {
      titleLo: "ອັນດັບ 1", titleEn: "Rank #1",
      value: realRank1?.amount_short ?? "₭ 0",
      sub: "",
      chip1: realRank1?.company_name ?? "—",
      chip2: realRank1 ? `${realRank1.count} ${lo ? "ລາຍການ" : "records"}` : `0 ${lo ? "ລາຍການ" : "records"}`,
      icon: "trophy" as const, color: "#d97706", bg: isDark ? "rgba(217,119,6,0.2)" : "#fffbeb",
    },
  ];

  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {kpiCards.map((card, i) => (
          <View key={i} style={[st.kpiCard, { backgroundColor: card.bg, borderColor: card.color + "35" }]}>
            <View style={st.kpiTopRow}>
              <Text style={[st.kpiLabel, { color: colors.textMuted }]} numberOfLines={1}>
                {lo ? card.titleLo : card.titleEn}
              </Text>
              <View style={[st.kpiIconBox, { backgroundColor: card.color + "20" }]}>
                <Ionicons name={card.icon} size={13} color={card.color} />
              </View>
            </View>
            <Text style={[st.kpiValue, { color: colors.text }]} numberOfLines={1}>{card.value}</Text>
            <Text style={[st.kpiSub, { color: colors.textMuted }]} numberOfLines={1}>{card.sub}</Text>
            <View style={st.kpiChipRow}>
              <View style={[st.kpiChip, { backgroundColor: card.color + "18" }]}>
                <Text style={[st.kpiChipTxt, { color: card.color }]} numberOfLines={1}>{card.chip1}</Text>
              </View>
            </View>
            <Text style={[st.kpiLink, { color: card.color }]} numberOfLines={1}>{card.chip2}</Text>
          </View>
        ))}
      </View>

      <View style={st.chartsRow}>
        <GlassCard style={[st.donutCard]}>
          <Text style={[st.cardTitle, { color: colors.text }]}>
            {lo ? "ສັດສ່ວນອາກອນ" : "Tax Breakdown"}
          </Text>
          <Text style={[st.cardSub, { color: colors.textMuted }]}>
            {lo ? "ປະເພດອາກອນທີ່ຖືກເກັບ" : "By tax category"}
          </Text>
          <View style={st.donutWrap}>
            <Svg width={124} height={124}>
              {donutPaths.map((seg, i) => (
                <Path key={i} d={seg.path} fill={seg.color} />
              ))}
              <SvgText x={donutCx} y={donutCy - 5} textAnchor="middle" fontSize={10} fontWeight="800"
                fill={isDark ? "#e2e8f0" : "#1e293b"}>
                {lo ? "ອາກອນ" : "Tax"}
              </SvgText>
              <SvgText x={donutCx} y={donutCy + 8} textAnchor="middle" fontSize={8}
                fill={isDark ? "#94a3b8" : "#64748b"}>
            {formatNumber(taxBreakdown.length)} {lo ? "ປະ" : "types"}
              </SvgText>
            </Svg>
          </View>
          <View style={{ gap: 5, marginTop: 4 }}>
            {taxBreakdown.length === 0 && (
              <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
            )}
            {taxBreakdown.map((seg, i) => (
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

        <GlassCard style={[st.barCard]}>
          <Text style={[st.cardTitle, { color: colors.text }]}>
            {lo ? "ລາຍການລຶດຕໍ່ເດືອນ" : "Monthly Filings"}
          </Text>
          <Text style={[st.cardSub, { color: colors.textMuted }]}>
            {lo ? "ຈຳນວນລາຍການ ແລະ ຮັບ" : "Filed vs. Received"}
          </Text>
          <View style={st.barLegend}>
            <View style={st.barLegItem}>
              <View style={[st.barLegDot, { backgroundColor: TAX_COLOR }]} />
              <Text style={[st.barLegTxt, { color: colors.textMuted }]}>{lo ? "ລາຍການ" : "Filed"}</Text>
            </View>
            <View style={st.barLegItem}>
              <View style={[st.barLegDot, { backgroundColor: "#10b981" }]} />
              <Text style={[st.barLegTxt, { color: colors.textMuted }]}>{lo ? "ຮັບ" : "Recv"}</Text>
            </View>
          </View>
          {MONTHS_TAX.length === 0 && (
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
                    <SvgText x={leftPad - 3} y={y + 3} textAnchor="end" fontSize={7}
                      fill={isDark ? "#94a3b8" : "#64748b"}>{yv >= 1000 ? `${yv / 1000}k` : yv}</SvgText>
                  </G>
                );
              })}
              {MONTHS_TAX.map((m, i) => {
                const gx = leftPad + i * (groupW + groupGap);
                const h1 = Math.max(2, (m.filed / maxVal) * chartH);
                const h2 = Math.max(2, (m.recv / maxVal) * chartH);
                return (
                  <G key={i}>
                    <Rect x={gx} y={topPad + chartH - h1} width={barW} height={h1} rx={2} fill={TAX_COLOR} />
                    <Rect x={gx + barW + barGap} y={topPad + chartH - h2} width={barW} height={h2} rx={2} fill="#10b981" />
                    <SvgText x={gx + groupW / 2} y={svgH - 4} textAnchor="middle" fontSize={7}
                      fill={isDark ? "#94a3b8" : "#64748b"}>{lo ? m.lo : m.en}</SvgText>
                  </G>
                );
              })}
            </Svg>
          </ScrollView>
        </GlassCard>
      </View>

      <GlassCard style={{ padding: CARD_PAD }}>
        <View style={st.sectionHeader}>
          <View style={[st.sectionDot, { backgroundColor: TAX_COLOR }]} />
          <Text style={[st.cardTitle, { color: colors.text }]}>
            {lo ? "Top 10 ບໍລິສັດອາກອນສູງສຸດ" : "Top 10 Tax Payers"}
          </Text>
          <View style={[st.countBadge, { backgroundColor: TAX_COLOR + "20" }]}>
            <Text style={[st.countTxt, { color: TAX_COLOR }]}>{TOP_COMPANIES.length}</Text>
          </View>
        </View>
        <View style={{ gap: 10, marginTop: 10 }}>
          {TOP_COMPANIES.length === 0 && (
            <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
          )}
          {TOP_COMPANIES.map((c, i) => (
            <View key={i} style={st.companyRow}>
              <View style={[st.rankBox, { backgroundColor: i === 0 ? TAX_COLOR : isDark ? "rgba(255,255,255,0.07)" : "#f1f5f9" }]}>
                <Text style={[st.rankTxt, { color: i === 0 ? "#fff" : colors.textMuted }]}>#{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[st.companyName, { color: colors.text }]} numberOfLines={1}>
                  {lo ? c.lo : c.en}
                </Text>
                <View style={[st.barTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "#f1f5f9" }]}>
                  <View style={[st.barFill, { width: `${c.pct}%` as any, backgroundColor: c.color }]} />
                </View>
              </View>
              <View style={{ alignItems: "flex-end", gap: 2 }}>
                <Text style={[st.companyAmt, { color: TAX_COLOR }]}>{formatNumber(c.amount)}</Text>
                <Text style={[st.companyPct, { color: colors.textMuted }]}>{c.pct}%</Text>
              </View>
            </View>
          ))}
        </View>
      </GlassCard>

      <GlassCard style={{ padding: CARD_PAD }}>
        <View style={st.sectionHeader}>
          <View style={[st.sectionDot, { backgroundColor: "#d97706" }]} />
          <Text style={[st.cardTitle, { color: colors.text }]}>
            {lo ? "ສະຫຼຸບສະຖານະອາກອນ" : "Tax Status Summary"}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
          {[
            { lo: "ຊຳລະຄົບ", en: "Paid", value: "68%", color: "#059669" },
            { lo: "ລໍ Verify", en: "Pending", value: "24%", color: "#f59e0b" },
            { lo: "ເກີນກຳ", en: "Overdue", value: "8%", color: "#dc2626" },
          ].map((s, i) => (
            <View key={i} style={[st.statCard, { backgroundColor: s.color + (isDark ? "25" : "10"), borderColor: s.color + "30", flex: 1 }]}>
              <Text style={[st.statValue, { color: s.color }]}>{s.value}</Text>
              <Text style={[st.statLabel, { color: colors.textMuted }]}>{lo ? s.lo : s.en}</Text>
            </View>
          ))}
        </View>
      </GlassCard>
    </View>
  );
}

const st = StyleSheet.create({
  kpiCard: {
    flex: 1, minWidth: 0, borderRadius: 14, padding: 14, borderWidth: 1, gap: 3,
  },
  kpiTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  kpiIconBox: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  kpiLabel: { fontSize: 11, fontWeight: "600", flex: 1 },
  kpiValue: { fontSize: 20, fontWeight: "900", lineHeight: 24 },
  kpiSub: { fontSize: 9, marginTop: 1 },
  kpiChipRow: { flexDirection: "row", marginTop: 4 },
  kpiChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  kpiChipTxt: { fontSize: 10, fontWeight: "600" },
  kpiLink: { fontSize: 10, fontWeight: "600", marginTop: 2 },

  // Stacked vertically — each chart card takes full width on its own row
  // so the donut and bar chart can breathe and read at a glance.
  chartsRow: { flexDirection: "column", gap: 12 },
  donutCard: { padding: CARD_PAD },
  barCard: { padding: CARD_PAD },

  cardTitle: { fontSize: 13, fontWeight: "700" },
  cardSub: { fontSize: 10, marginTop: 1 },

  donutWrap: { alignItems: "center", marginTop: 8 },

  legendRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  legendLbl: { fontSize: 10, fontWeight: "500", flex: 1 },
  legendPct: { fontSize: 10, fontWeight: "700" },

  barLegend: { flexDirection: "row", gap: 12, marginTop: 5 },
  barLegItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  barLegDot: { width: 8, height: 6, borderRadius: 2 },
  barLegTxt: { fontSize: 10 },

  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionDot: { width: 6, height: 6, borderRadius: 3 },
  countBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  countTxt: { fontSize: 11, fontWeight: "700" },

  companyRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  rankBox: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  rankTxt: { fontSize: 11, fontWeight: "800" },
  companyName: { fontSize: 12, fontWeight: "600", marginBottom: 4 },
  barTrack: { height: 5, borderRadius: 3, overflow: "hidden", flex: 1 },
  barFill: { height: 5, borderRadius: 3 },
  companyAmt: { fontSize: 12, fontWeight: "800" },
  companyPct: { fontSize: 10 },

  statCard: { borderRadius: 12, padding: 12, borderWidth: 1, alignItems: "center" },
  statValue: { fontSize: 22, fontWeight: "900" },
  statLabel: { fontSize: 11, marginTop: 2 },
  emptyTxt: { fontSize: 11, textAlign: "center", paddingVertical: 16 },
});

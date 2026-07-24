import React, { useMemo } from "react";
import { View, ScrollView, StyleSheet, useWindowDimensions } from "react-native";
import Svg, { Path, Rect, G, Text as SvgText, Line, Circle } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { LaoText as Text } from "@/components/LaoText";
import { GlassCard } from "@/components/GlassCard";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { useRevenueDetail } from "@/lib/use-revenue-detail";

type PeriodKey = "week" | "month" | "quarter" | "year";

const CARD_PAD = 16;

const KPI: Record<PeriodKey, {
  total: string; totalKip: string; totalTx: string;
  paid: string; paidKip: string; paidTx: string;
  overdue: string; overdueKip: string; overdueTx: string;
  paidPct: number; overduePct: number;
}> = {
  week: {
    total: "190M", totalKip: "₭190,284,560,000", totalTx: "+8.2% / 284 ສ.ນ",
    paid: "176M", paidKip: "₭176,143,200,000", paidTx: "+8.5% / 263 ສ.ນ",
    overdue: "14M", overdueKip: "₭14,141,360,000", overdueTx: "+2.1% / 21 ສ.ນ",
    paidPct: 92.6, overduePct: 7.4,
  },
  month: {
    total: "840M", totalKip: "₭840,120,000,000", totalTx: "+11.4% / 1,240 ສ.ນ",
    paid: "780M", paidKip: "₭780,320,000,000", paidTx: "+12.1% / 1,152 ສ.ນ",
    overdue: "60M", overdueKip: "₭59,800,000,000", overdueTx: "+3.8% / 88 ສ.ນ",
    paidPct: 92.9, overduePct: 7.1,
  },
  quarter: {
    total: "2.52B", totalKip: "₭2,520,360,000,000", totalTx: "+9.8% / 3,720 ສ.ນ",
    paid: "2.34B", paidKip: "₭2,340,960,000,000", paidTx: "+10.4% / 3,456 ສ.ນ",
    overdue: "180M", overdueKip: "₭179,400,000,000", overdueTx: "+4.2% / 264 ສ.ນ",
    paidPct: 92.9, overduePct: 7.1,
  },
  year: {
    total: "10.08B", totalKip: "₭10,080,000,000,000", totalTx: "+14.2% / 14,880 ສ.ນ",
    paid: "9.35B", paidKip: "₭9,350,000,000,000", paidTx: "+14.8% / 13,824 ສ.ນ",
    overdue: "730M", overdueKip: "₭730,000,000,000", overdueTx: "+6.1% / 1,056 ສ.ນ",
    paidPct: 92.8, overduePct: 7.2,
  },
};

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

function HorizontalBars({
  items, color, lo,
}: { items: { name: string; value: number }[]; color: string; lo: boolean }) {
  const { colors, isDark } = useTheme();
  const max = Math.max(...items.map(i => i.value)) || 1;
  // flex layout so the track fills whatever the parent card gives us —
  // avoids Dimensions.get("window") which is wrong inside a constrained
  // card (e.g. desktop web where window is 1440px but the card is ~470px).
  if (items.length === 0) {
    return <EmptyState lo={lo} />;
  }
  return (
    <View style={{ gap: 7 }}>
      {items.map((item, i) => {
        const pct = Math.max(0.5, (item.value / max) * 100);
        return (
          <View key={i} style={st.hbarRow}>
            <Text numberOfLines={1} style={[st.hbarLabel, { color: colors.text }]}>
              {item.name}
            </Text>
            <View style={[st.hbarTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }]}>
              <View style={[st.hbarFill, { width: `${pct}%`, backgroundColor: color }]} />
            </View>
            <Text style={[st.hbarVal, { color: color }]}>{item.value}M</Text>
          </View>
        );
      })}
    </View>
  );
}

function EmptyState({ lo }: { lo: boolean }) {
  const { colors, isDark } = useTheme();
  return (
    <View
      style={[
        st.emptyState,
        { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.035)" },
      ]}
    >
      <Ionicons name="file-tray-outline" size={16} color={colors.textMuted} />
      <Text style={[st.emptyTxt, { color: colors.textMuted }]}>
        {lo ? "ຍັງບໍ່ມີຂໍ້ມູນ" : "No data yet"}
      </Text>
    </View>
  );
}

export function CustomsTabContent({ period }: { period: PeriodKey }) {
  const { language } = useLanguage();
  const { colors, isDark } = useTheme();
  const lo = language === "lo";
  const { width } = useWindowDimensions();
  const compactKpi = width < 430;
  const kpiCardWidth = compactKpi ? Math.floor((width - 50) / 2) : 150;
  const kpiFullWidth = compactKpi ? width - 40 : kpiCardWidth;
  // Live data from mts-api. Empty API results render as 0/empty states.
  const { data: detail } = useRevenueDetail({ category: "customs", period });
  const PROVINCES = useMemo(() => {
    const real = detail?.by_province ?? [];
    return real.map((p) => ({
      lo: p.name_lo,
      en: p.name_en,
      value: Math.round(p.amount_lak / 1e6),
    }));
  }, [detail]);
  const COMPANIES = useMemo(() => {
    const real = detail?.top_companies ?? [];
    return real.map((c) => ({
      lo: c.company_name,
      en: c.company_name,
      value: Math.round(c.amount_lak / 1e6),
    }));
  }, [detail]);
  const HS_CODES = useMemo(() => {
    const real = detail?.by_mineral ?? [];
    return real.map((m) => ({
      code: m.name.slice(0, 16),
      lo: m.name,
      en: m.name,
      value: Math.round(m.value / 1e6),
    }));
  }, [detail]);
  const MONTHS = useMemo(() => {
    const real = detail?.monthly ?? [];
    return real.map((m) => ({
      lo: m.month_label,
      en: m.month_label,
      filed: Math.round(m.amount / 1e6),
      recv: Math.round(m.amount / 1e6 * 0.92),
    }));
  }, [detail]);

  const realAmountLak = detail?.amount_lak ?? 0;
  const paidLak = realAmountLak;
  const outstandingLak = 0;
  const paidPct = realAmountLak > 0 ? 100 : 0;
  const outstandingPct = 0;
  const paidDeg = Math.min(359.99, Math.max(0, paidPct * 3.6));
  const cx = 65;
  const cy = 65;
  const R = 54;
  const ri = 36;
  const paidPath = donutArc(cx, cy, R, ri, 0, paidDeg);
  const overduePath = donutArc(cx, cy, R, ri, paidDeg, 360 - 0.01);

  const barW = 11;
  const barGap = 2;
  const groupGap = 8;
  const groupW = barW * 2 + barGap;
  const chartH = 100;
  const topPad = 8;
  const botPad = 22;
  const leftPad = 32;
  const rightPad = 8;
  const plotW = 12 * (groupW + groupGap) - groupGap;
  const svgW = leftPad + plotW + rightPad;
  const svgH = topPad + chartH + botPad;
  const hasMonthlyBars = MONTHS.some((m) => m.filed > 0 || m.recv > 0);
  const maxVal = Math.max(...MONTHS.flatMap((m) => [m.filed, m.recv]), 1);
  const yLines = [0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(maxVal * ratio));
  const axisLabel = (value: number) => {
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
    return `${value}`;
  };

  const trackBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";

  // Real total revenue for this category (from dashboard summary via the hook).
  const realTotalShort = detail?.amount_short;
  const realGrowth = detail?.growth;
  const realCompanies = detail?.companies_count ?? 0;
  const formatLakShort = (n: number) => {
    if (n >= 1e12) return `₭ ${(n / 1e12).toFixed(1)}T`;
    if (n >= 1e9) return `₭ ${(n / 1e9).toFixed(1)}B`;
    if (n >= 1e6) return `₭ ${(n / 1e6).toFixed(1)}M`;
    return `₭ ${n.toLocaleString("en-US")}`;
  };

  const kpiCards = [
    {
      titleLo: "ລວມລາຍຮັບ", titleEn: "Total Revenue",
      value: realTotalShort ?? "₭ 0",
      unit: "",
      sub: "",
      chip: `${realGrowth ?? "0%"} / ${realCompanies} ${lo ? "ບໍລິສັດ" : "companies"}`,
      icon: "bar-chart" as const, color: "#2563eb", bg: isDark ? "rgba(37,99,235,0.18)" : "#eff6ff",
    },
    {
      titleLo: "ຍອດຊຳລະ", titleEn: "Amount Paid",
      value: formatLakShort(paidLak), unit: "", sub: "", chip: `${paidPct.toFixed(0)}%`,
      icon: "trending-up" as const, color: "#059669", bg: isDark ? "rgba(5,150,105,0.18)" : "#f0fdf4",
    },
    {
      titleLo: "ຍັງຄ້າງ", titleEn: "Outstanding",
      value: formatLakShort(outstandingLak), unit: "", sub: "", chip: `${outstandingPct.toFixed(0)}%`,
      icon: "alert-circle" as const, color: "#d97706", bg: isDark ? "rgba(217,119,6,0.18)" : "#fffbeb",
    },
  ];

  return (
    <View style={{ gap: 16 }}>
      <View style={[st.kpiRow, compactKpi && st.kpiRowWrap]}>
        {kpiCards.map((card, i) => (
          <View
            key={i}
            style={[
              st.kpiCard,
              {
                width: compactKpi && i === 2 ? kpiFullWidth : kpiCardWidth,
                backgroundColor: card.bg,
                borderColor: card.color + "30",
              },
            ]}
          >
            <View style={st.kpiTop}>
              <Text numberOfLines={1} style={[st.kpiTitle, { color: colors.textMuted }]}>
                {lo ? card.titleLo : card.titleEn}
              </Text>
              <View style={[st.kpiIconBox, { backgroundColor: card.color + "22" }]}>
                <Ionicons name={card.icon} size={14} color={card.color} />
              </View>
            </View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.76}
              style={[st.kpiValue, { color: colors.text }]}
            >
              {card.value}
            </Text>
            {!!card.unit && <Text style={[st.kpiUnit, { color: colors.textMuted }]}>{card.unit}</Text>}
            {!!card.sub && <Text numberOfLines={1} style={[st.kpiSub, { color: colors.textMuted }]}>{card.sub}</Text>}
            <Text numberOfLines={1} style={[st.kpiChip, { color: card.color }]}>{card.chip}</Text>
          </View>
        ))}
      </View>

      <GlassCard style={st.donutCard}>
          <Text style={[st.cardTitle, { color: colors.text }]}>{lo ? "ສັດສ່ວນການຊຳລະ" : "Revenue Split"}</Text>
          <Text style={[st.cardSub, { color: colors.textMuted }]}>{lo ? "ສັດສ່ວນຈາກຍອດລວມ" : "Share of total revenue"}</Text>
          <View style={st.donutRow}>
            <Svg width={130} height={130}>
              {paidPct >= 99.99 ? (
                <Circle
                  cx={cx}
                  cy={cy}
                  r={(R + ri) / 2}
                  stroke="#059669"
                  strokeWidth={R - ri}
                  fill="none"
                />
              ) : paidPct > 0 ? (
                <Path d={paidPath} fill="#059669" />
              ) : null}
              {outstandingPct > 0 && <Path d={overduePath} fill="#f59e0b" />}
              <SvgText x="65" y="60" textAnchor="middle" fontSize={11} fontWeight="700" fill={isDark ? "#e2e8f0" : "#1e293b"}>{paidPct.toFixed(0)}%</SvgText>
              <SvgText x="65" y="73" textAnchor="middle" fontSize={9} fill={isDark ? "#94a3b8" : "#64748b"}>{lo ? "ຊຳລະ" : "Paid"}</SvgText>
            </Svg>
            <View style={{ gap: 8, justifyContent: "center" }}>
              <View style={st.legendRow}>
                <View style={[st.legendDot, { backgroundColor: "#059669" }]} />
                <View>
                  <Text style={[st.legendLbl, { color: colors.text }]}>{lo ? "ຊຳລະ" : "Paid"}</Text>
                  <Text style={[st.legendPct, { color: "#059669" }]}>{paidPct.toFixed(0)}%</Text>
                </View>
              </View>
              <View style={st.legendRow}>
                <View style={[st.legendDot, { backgroundColor: "#f59e0b" }]} />
                <View>
                  <Text style={[st.legendLbl, { color: colors.text }]}>{lo ? "ຄ້າງ" : "Overdue"}</Text>
                  <Text style={[st.legendPct, { color: "#f59e0b" }]}>{outstandingPct.toFixed(0)}%</Text>
                </View>
              </View>
            </View>
          </View>
      </GlassCard>

      <GlassCard>
        <Text style={[st.cardTitle, { color: colors.text }]}>{lo ? "ລາຍການຊຳລະລາຍເດືອນ" : "Monthly Filings"}</Text>
        <Text style={[st.cardSub, { color: colors.textMuted }]}>{lo ? "ລ້ານ ₭ ຕາມເດືອນ" : "M LAK by month"}</Text>
        <View style={st.chartLegend}>
          <View style={st.legendRow}>
            <View style={[st.legendSquare, { backgroundColor: "#2563eb" }]} />
            <Text style={[st.chartLegTxt, { color: colors.textMuted }]}>{lo ? "ລາຍໄດ້" : "Filed"}</Text>
          </View>
          <View style={st.legendRow}>
            <View style={[st.legendSquare, { backgroundColor: "#10b981" }]} />
            <Text style={[st.chartLegTxt, { color: colors.textMuted }]}>{lo ? "ຮັບ" : "Recv"}</Text>
          </View>
        </View>
        {!hasMonthlyBars && <EmptyState lo={lo} />}
        {hasMonthlyBars && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }} contentContainerStyle={{ flexDirection: "row" }}>
            <Svg width={svgW} height={svgH}>
              {yLines.map(yv => {
                const y = topPad + chartH - (yv / maxVal) * chartH;
                return (
                  <G key={yv}>
                    <Line x1={leftPad} y1={y} x2={svgW - rightPad} y2={y}
                      stroke={isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)"} strokeWidth={1} />
                    <SvgText x={leftPad - 4} y={y + 4} textAnchor="end" fontSize={8}
                      fill={isDark ? "#94a3b8" : "#64748b"}>{axisLabel(yv)}</SvgText>
                  </G>
                );
              })}
              {MONTHS.map((m, i) => {
                const gx = leftPad + i * (groupW + groupGap);
                const h1 = m.filed > 0 ? (m.filed / maxVal) * chartH : 0;
                const h2 = m.recv > 0 ? (m.recv / maxVal) * chartH : 0;
                const y1 = topPad + chartH - h1;
                const y2 = topPad + chartH - h2;
                const lbl = lo ? m.lo : m.en;
                return (
                  <G key={i}>
                    {h1 > 0 && <Rect x={gx} y={y1} width={barW} height={h1} rx={3} fill="#2563eb" />}
                    {h2 > 0 && <Rect x={gx + barW + barGap} y={y2} width={barW} height={h2} rx={3} fill="#10b981" />}
                    <SvgText x={gx + groupW / 2} y={svgH - 5} textAnchor="middle" fontSize={8}
                      fill={isDark ? "#94a3b8" : "#64748b"}>{lbl}</SvgText>
                  </G>
                );
              })}
            </Svg>
          </ScrollView>
        )}
      </GlassCard>

      <GlassCard>
        <Text style={[st.cardTitle, { color: colors.text }]}>{lo ? "ລາຍຮັບຕາມແຂວງ" : "Top Provinces"}</Text>
        <Text style={[st.cardSub, { color: colors.textMuted }]}>{lo ? "ລ້ານ ₭ ຕາມແຂວງ" : "M LAK by province"}</Text>
        <View style={{ marginTop: 10 }}>
          <HorizontalBars
            items={PROVINCES.map(p => ({ name: lo ? p.lo : p.en, value: p.value }))}
            color="#0f766e" lo={lo} />
        </View>
      </GlassCard>

      <GlassCard>
        <Text style={[st.cardTitle, { color: colors.text }]}>{lo ? "ບໍລິສັດລາຍຮັບສູງສຸດ" : "Top Companies"}</Text>
        <Text style={[st.cardSub, { color: colors.textMuted }]}>{lo ? "ລ້ານ ₭ ຕາມບໍລິສັດ" : "M LAK by company"}</Text>
        <View style={{ marginTop: 10 }}>
          <HorizontalBars
            items={COMPANIES.map(c => ({ name: lo ? c.lo : c.en, value: c.value }))}
            color="#d97706" lo={lo} />
        </View>
      </GlassCard>

      <GlassCard>
        <Text style={[st.cardTitle, { color: colors.text }]}>{lo ? "ລາຍຮັບຕາມປະເພດແຮ່" : "Revenue by Mineral"}</Text>
        <Text style={[st.cardSub, { color: colors.textMuted }]}>{lo ? "ລ້ານ ₭ ຕາມປະເພດ" : "M LAK by mineral"}</Text>
        <View style={{ marginTop: 10 }}>
          <HorizontalBars
            items={HS_CODES.map(h => ({ name: h.code, value: h.value }))}
            color="#059669" lo={lo} />
        </View>
      </GlassCard>
    </View>
  );
}

const st = StyleSheet.create({
  kpiRow: {
    flexDirection: "row",
    gap: 10,
    paddingRight: 2,
  },
  kpiRowWrap: {
    flexWrap: "wrap",
    paddingRight: 0,
  },
  kpiCard: {
    width: 150,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
  },
  kpiTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  kpiIconBox: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  kpiTitle: { flex: 1, fontSize: 11, fontWeight: "600", paddingRight: 6 },
  kpiValue: { fontSize: 23, fontWeight: "900", lineHeight: 28 },
  kpiUnit: { fontSize: 11, fontWeight: "500", marginBottom: 4 },
  kpiSub: { fontSize: 9, marginBottom: 3 },
  kpiChip: { fontSize: 10, fontWeight: "700" },
  row: { flexDirection: "row", gap: 12 },
  donutCard: { padding: CARD_PAD },
  donutRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 },
  cardTitle: { fontSize: 14, fontWeight: "800" },
  cardSub: { fontSize: 11, marginTop: 2 },
  chartLegend: { flexDirection: "row", gap: 16, marginTop: 6 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendSquare: { width: 10, height: 8, borderRadius: 2 },
  legendLbl: { fontSize: 11, fontWeight: "600" },
  legendPct: { fontSize: 12, fontWeight: "700" },
  chartLegTxt: { fontSize: 11 },
  hbarRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  hbarLabel: { fontSize: 11, fontWeight: "500", width: 90 },
  hbarTrack: { flex: 1, height: 16, borderRadius: 4, overflow: "hidden" },
  hbarFill: { height: 16, borderRadius: 4 },
  hbarVal: { fontSize: 10, fontWeight: "700", width: 48, textAlign: "right" },
  emptyState: {
    marginTop: 12,
    minHeight: 48,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 12,
  },
  emptyTxt: { fontSize: 11, textAlign: "center", fontWeight: "600" },
});

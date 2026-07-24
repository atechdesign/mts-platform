import React, { useMemo } from "react";
import { View, StyleSheet, Dimensions, ScrollView } from "react-native";
import Svg, {
  Path, Rect, G, Text as SvgText, Line, Polyline, Circle,
} from "react-native-svg";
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
const CON_COLOR = "#065f46";
const CON_LIGHT = "#10b981";

const KPI: Record<PeriodKey, {
  total: string; totalUsd: string; totalTx: string;
  companies: number; minCompany: number; maxTx: number;
  zones: number; zonesType: string;
  upcoming: string; upcomingDue: string;
}> = {
  week: {
    total: "201.6 ຕ.ກ", totalUsd: "= $9.1M", totalTx: "52 ລາຍ",
    companies: 11, minCompany: 1, maxTx: 52,
    zones: 1, zonesType: "1 ໜ.ດ/ປ.ດ",
    upcoming: "10.5 ຕ.ກ", upcomingDue: "ຈ.ຍ#ຕ 20260331",
  },
  month: {
    total: "930 ຕ.ກ", totalUsd: "= $42.1M", totalTx: "502 ລາຍ",
    companies: 11, minCompany: 1, maxTx: 502,
    zones: 1, zonesType: "1 ໜ.ດ/ປ.ດ",
    upcoming: "10.5 ຕ.ກ", upcomingDue: "ຈ.ຍ#ຕ 20260331",
  },
  quarter: {
    total: "2,790 ຕ.ກ", totalUsd: "= $126.2M", totalTx: "1,506 ລາຍ",
    companies: 11, minCompany: 1, maxTx: 1506,
    zones: 1, zonesType: "1 ໜ.ດ/ປ.ດ",
    upcoming: "10.5 ຕ.ກ", upcomingDue: "ຈ.ຍ#ຕ 20260331",
  },
  year: {
    total: "1.01 ພ.ຕ.ກ", totalUsd: "= $45.7M", totalTx: "502 ລາຍ",
    companies: 96, minCompany: 1, maxTx: 502,
    zones: 1, zonesType: "1 ໜ.ດ/ປ.ດ",
    upcoming: "10.5 ຕ.ກ", upcomingDue: "ຈ.ຍ#ຕ 20260331",
  },
};

const CON_TYPES = [
  { lo: "ບ#ປ#ດ (ຄ#ໄ ທ#)",   en: "Mining Conc.",    pct: 100, color: CON_COLOR },
];

const STATUS_CFG = {
  active:  { lo: "ໃຊ້ງານ", en: "Active",  color: "#059669", bg: "rgba(5,150,105,0.12)"  },
  warning: { lo: "ໃກ້ໝົດ", en: "Expiring", color: "#f59e0b", bg: "rgba(245,158,11,0.12)" },
  expired: { lo: "ໝົດອາຍຸ", en: "Expired", color: "#dc2626", bg: "rgba(220,38,38,0.12)"  },
};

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

export function ConcessionTabContent({ period }: { period: PeriodKey }) {
  const { data: detail } = useRevenueDetail({ category: "concession", period });
  const ZONES = useMemo(() => {
    const real = detail?.by_province ?? [];
    // We approximate `ha` from amount (proxy for area). Color recycles the
    // palette already attached to each row in real.color.
    return real.slice(0, 6).map((p) => ({
      lo: p.name_lo,
      en: p.name_en,
      value: Math.round(p.amount_lak / 1e6),
      ha: Math.round(p.amount_lak / 1e9 * 1000),
      color: p.color,
    }));
  }, [detail]);
  const TREND_MONTHS = useMemo(() => {
    const real = detail?.monthly ?? [];
    return real.map((m) => ({
      lo: m.month_label,
      en: m.month_label,
      value: Math.round(m.amount / 1e6),
    }));
  }, [detail]);
  const ACTIVE_CONCESSIONS = useMemo(() => {
    const real = detail?.top_companies ?? [];
    return real.slice(0, 6).map((c) => ({
      lo: c.company_name,
      en: c.company_name,
      area: `${formatNumber(Math.round(c.amount_lak / 1e7))} ກ.`,
      mineral: "—",
      mineralEn: "—",
      status: "active",
      expiry: "—",
      amount: c.amount_short,
    }));
  }, [detail]);
  const { language } = useLanguage();
  const { colors, isDark } = useTheme();
  const lo = language === "lo";

  // Real total concession-fee revenue for the period. Type/upcoming-due fields
  // are not exposed by mts-api yet, so they render empty/zero when absent.
  const realTotalShort = detail?.amount_short;
  const realGrowth = detail?.growth;
  const realCompanies = detail?.companies_count ?? 0;
  const realRecordCount = (detail?.top_companies ?? []).reduce((sum, c) => sum + c.count, 0);
  const conTypes: typeof CON_TYPES = [];

  const donutCx = 60, donutCy = 60, donutR = 50, donutRi = 32;
  const donutPath = donutArc(donutCx, donutCy, donutR, donutRi, 0, 359.5);

  const maxZone = Math.max(...ZONES.map(z => z.value), 1);

  const trendW = SW - H_PAD * 2 - CARD_PAD * 2;
  const trendH = 80;
  const trendTop = 10, trendBot = 20, trendLeft = 36, trendRight = 8;
  const plotW2 = trendW - trendLeft - trendRight;
  const plotH2 = trendH - trendTop - trendBot;
  const hasTrend = TREND_MONTHS.length > 0;
  const maxTrend = Math.max(...TREND_MONTHS.map(m => m.value), 1);
  const trendPoints = TREND_MONTHS.map((m, i) => {
    const x = trendLeft + (i / Math.max(1, TREND_MONTHS.length - 1)) * plotW2;
    const y = trendTop + plotH2 - (m.value / maxTrend) * plotH2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  const lastPt = hasTrend ? TREND_MONTHS[TREND_MONTHS.length - 1] : { lo: "", en: "", value: 0 };
  const firstPt = hasTrend ? TREND_MONTHS[0] : { lo: "", en: "", value: 0 };
  const lastX = trendLeft + plotW2;
  const lastY = trendTop + plotH2 - (lastPt.value / maxTrend) * plotH2;
  const svgTrendW = trendW;
  const svgTrendH = trendH + trendTop + trendBot - 10;
  const yTrendLines = [0, 50, 100, 150];

  const kpiCards = [
    {
      titleLo: "ຍອດລວມດ#ໜ#ສ#ປ", titleEn: "Total Revenue",
      value: realTotalShort ?? "₭ 0",
      sub: realGrowth ? `${realGrowth} ${lo ? "ທຽບປີກ່ອນ" : "YoY"}` : "0%",
      chip: `${realCompanies} ${lo ? "ບໍລິສັດ" : "companies"}`,
      icon: "cash" as const, darkBg: true,
      color: "#fff", bg: CON_COLOR,
    },
    {
      titleLo: "ນ#ລ#ດ#ຢຸ (Companies)", titleEn: "Companies",
      value: realCompanies.toString(),
      sub: `${realRecordCount} ${lo ? "ລາຍ" : "records"}`,
      chip: lo ? "ລາຍການ" : "records",
      icon: "business" as const, darkBg: false,
      color: CON_COLOR, bg: isDark ? "rgba(6,95,70,0.18)" : "#f0fdf4",
    },
    {
      titleLo: "ກ#ນດ#ຈາຍສ#ນ#", titleEn: "Active Zones",
      value: ZONES.length.toString(),
      sub: lo ? "ເຂດ" : "zones",
      chip: lo ? "ເຂດ" : "zones",
      icon: "location" as const, darkBg: false,
      color: "#d97706", bg: isDark ? "rgba(217,119,6,0.18)" : "#fffbeb",
    },
    {
      titleLo: "ສ#ດ$ດ#ທ# (Upcoming)", titleEn: "Upcoming Due",
      value: "0", sub: "",
      chip: lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data",
      icon: "time" as const, darkBg: false,
      color: "#d97706", bg: isDark ? "rgba(217,119,6,0.18)" : "#fffbeb",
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
            <Text style={[st.kpiValue, { color: card.darkBg ? "#fff" : i === 3 ? "#d97706" : colors.text }]} numberOfLines={1}>
              {card.value}
            </Text>
            <Text style={[st.kpiSub, { color: card.darkBg ? "rgba(255,255,255,0.65)" : colors.textMuted }]} numberOfLines={1}>
              {card.sub}
            </Text>
            {card.darkBg ? (
              <View style={[st.kpiChipRow, { marginTop: 6 }]}>
                <Ionicons name="list" size={10} color="rgba(255,255,255,0.75)" />
                <Text style={[st.kpiChipTxt, { color: "rgba(255,255,255,0.75)" }]}>{card.chip}</Text>
              </View>
            ) : (
              <Text style={[st.kpiChipTxt, { color: card.color, marginTop: 4 }]} numberOfLines={1}>{card.chip}</Text>
            )}
          </View>
        ))}
      </View>

      <View style={st.chartsRow}>
        <GlassCard style={st.zoneCard}>
          <Text style={[st.cardTitle, { color: colors.text }]}>
            {lo ? "ລາຍຊ# ຕາ ສ#ວ#ຍ" : "Revenue by Zone"}
          </Text>
          <Text style={[st.cardSub, { color: colors.textMuted }]}>{lo ? "ຕ.ກ" : "M LAK"}</Text>
          {ZONES.length === 0 && (
            <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
          )}
          <View style={{ gap: 8, marginTop: 10 }}>
            {ZONES.map((z, i) => {
              const barPct = (z.value / maxZone);
              return (
                <View key={i} style={st.zoneRow}>
                  <Text style={[st.zoneLabel, { color: colors.text }]} numberOfLines={1}>
                    {lo ? z.lo : z.en}
                  </Text>
                  <View style={[st.zoneTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "#f1f5f9", flex: 1 }]}>
                    <View style={[st.zoneFill, { width: `${barPct * 100}%` as any, backgroundColor: CON_COLOR }]} />
                  </View>
                  <Text style={[st.zoneVal, { color: CON_COLOR }]}>{z.value}M</Text>
                </View>
              );
            })}
          </View>
          <View style={[st.zoneFooter, { borderTopColor: colors.divider }]}>
            <Text style={[st.zoneFooterTxt, { color: colors.textMuted }]}>
              {lo ? `ລວມ: ${ZONES.reduce((a, z) => a + z.ha, 0).toLocaleString()} ກ.` : `Total: ${ZONES.reduce((a, z) => a + z.ha, 0).toLocaleString()} ha`}
            </Text>
          </View>
        </GlassCard>

        <GlassCard style={st.donutCard}>
          <Text style={[st.cardTitle, { color: colors.text }]}>
            {lo ? "ສ#ດ#ວ#ນ ຕາມ ປ#ດ#" : "By Type"}
          </Text>
          <View style={st.donutWrap}>
            <Svg width={120} height={120}>
              {conTypes.length > 0 && <Path d={donutPath} fill={CON_COLOR} />}
              <SvgText x={donutCx} y={donutCy - 4} textAnchor="middle" fontSize={14} fontWeight="900"
                fill={isDark ? "#e2e8f0" : CON_COLOR}>{conTypes.length > 0 ? "100%" : "0%"}</SvgText>
              <SvgText x={donutCx} y={donutCy + 10} textAnchor="middle" fontSize={8}
                fill={isDark ? "#e2e8f0" : "#64748b"}>{lo ? "ປະເພດ" : "types"}</SvgText>
            </Svg>
          </View>
          <View style={{ gap: 5, marginTop: 4 }}>
            {conTypes.length === 0 && (
              <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
            )}
            {conTypes.map((t, i) => (
              <View key={i} style={st.legendRow}>
                <View style={[st.legendDot, { backgroundColor: t.color }]} />
                <Text style={[st.legendLbl, { color: colors.text }]} numberOfLines={2}>
                  {lo ? t.lo : t.en}
                </Text>
                <Text style={[st.legendPct, { color: t.color }]}>{t.pct}%</Text>
              </View>
            ))}
          </View>
        </GlassCard>
      </View>

      <GlassCard style={{ padding: CARD_PAD }}>
        <Text style={[st.cardTitle, { color: colors.text }]}>
          {lo ? "ດ#ວ#ໄ/ມ#ລ#ຍ ລ#ຍ ດ$ອ#ນ" : "Cumulative Monthly Trend"}
        </Text>
        <Text style={[st.cardSub, { color: colors.textMuted }]}>
          {lo ? "ຍອດສ#ສ#ບ ລາຍ ດ$ອ#ນ ($M)" : "Cumulative revenue ($M) by month"}
        </Text>
        {!hasTrend ? (
          <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
        ) : (
          <>
            <View style={{ marginTop: 10 }}>
              <Svg width={svgTrendW} height={svgTrendH}>
                {yTrendLines.map(yv => {
                  const y = trendTop + plotH2 - (yv / maxTrend) * plotH2;
                  return (
                    <G key={yv}>
                      <Line x1={trendLeft} y1={y} x2={svgTrendW - trendRight} y2={y}
                        stroke={isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)"} strokeWidth={1} />
                      <SvgText x={trendLeft - 3} y={y + 3} textAnchor="end" fontSize={8} fill={isDark ? "#94a3b8" : "#64748b"}>
                        ${yv}M
                      </SvgText>
                    </G>
                  );
                })}
                <Polyline points={trendPoints} fill="none" stroke={CON_COLOR} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
                {TREND_MONTHS.map((m, i) => {
                  const x = trendLeft + (i / Math.max(1, TREND_MONTHS.length - 1)) * plotW2;
                  const y = trendTop + plotH2 - (m.value / maxTrend) * plotH2;
                  const showLabel = i === 0 || i === TREND_MONTHS.length - 1;
                  return (
                    <G key={i}>
                      <Circle cx={x} cy={y} r={showLabel ? 4 : 2.5} fill={showLabel ? CON_COLOR : "#fff"}
                        stroke={CON_COLOR} strokeWidth={showLabel ? 0 : 1.5} />
                      {showLabel && (
                        <SvgText x={i === 0 ? x + 4 : x - 4} y={y - 7}
                          textAnchor={i === 0 ? "start" : "end"} fontSize={8}
                          fill={isDark ? "#94a3b8" : "#64748b"}>
                          {lo ? m.lo : m.en}
                        </SvgText>
                      )}
                    </G>
                  );
                })}
                <Circle cx={lastX} cy={lastY} r={5} fill={CON_LIGHT} stroke={CON_COLOR} strokeWidth={2} />
                <SvgText x={lastX - 6} y={lastY - 9} textAnchor="end" fontSize={9} fontWeight="700" fill={CON_COLOR}>
                  ${lastPt.value}M
                </SvgText>
              </Svg>
            </View>
            <View style={[st.trendFooter, { borderTopColor: colors.divider }]}>
              <Ionicons name="trending-up" size={12} color={CON_LIGHT} />
              <Text style={[st.trendFooterTxt, { color: CON_LIGHT }]}>
                +{((lastPt.value / (firstPt.value || 1) - 1) * 100).toFixed(0)}% {lo ? "ທຽບ ເດືອນທຳອິດ" : "vs. first month"}
              </Text>
            </View>
          </>
        )}
      </GlassCard>

      <GlassCard style={{ padding: CARD_PAD }}>
        <View style={st.sectionHeader}>
          <View style={[st.sectionDot, { backgroundColor: CON_COLOR }]} />
          <Text style={[st.sectionTitle, { color: colors.text }]}>
            {lo ? "ສ#ສ#ຜ ສ#ດ#ຊ#ຕ ທ#ໄ" : "Active Concessions"}
          </Text>
          <View style={[st.badge, { backgroundColor: CON_COLOR + "20" }]}>
            <Text style={[st.badgeTxt, { color: CON_COLOR }]}>{ACTIVE_CONCESSIONS.length}</Text>
          </View>
        </View>
        <View style={{ gap: 0, marginTop: 10 }}>
          {ACTIVE_CONCESSIONS.length === 0 && (
            <Text style={[st.emptyTxt, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text>
          )}
          {ACTIVE_CONCESSIONS.map((c, i) => {
            const sc = STATUS_CFG[c.status as keyof typeof STATUS_CFG] ?? STATUS_CFG.active;
            return (
              <View key={i} style={[st.conRow, {
                borderBottomWidth: i < ACTIVE_CONCESSIONS.length - 1 ? 1 : 0,
                borderBottomColor: colors.divider,
              }]}>
                <View style={[st.conIconBox, {
                  backgroundColor: c.status === "active" ? CON_COLOR + "20" : c.status === "warning" ? "#f59e0b20" : "#dc262620",
                }]}>
                  <Ionicons name="map" size={14} color={sc.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={st.conNameRow}>
                    <Text style={[st.conName, { color: colors.text }]} numberOfLines={1}>
                      {lo ? c.lo : c.en}
                    </Text>
                    <View style={[st.statusBadge, { backgroundColor: sc.bg }]}>
                      <Text style={[st.statusTxt, { color: sc.color }]}>{lo ? sc.lo : sc.en}</Text>
                    </View>
                  </View>
                  <Text style={[st.conDetail, { color: colors.textMuted }]}>
                    {formatNumber(c.area)} · {lo ? c.mineral : c.mineralEn} · {lo ? "ໝົດ" : "Exp"}: {c.expiry}
                  </Text>
                </View>
                <Text style={[st.conAmount, { color: CON_COLOR }]}>{formatNumber(c.amount)}</Text>
              </View>
            );
          })}
        </View>
      </GlassCard>

      <GlassCard style={{ padding: CARD_PAD }}>
        <View style={st.sectionHeader}>
          <View style={[st.sectionDot, { backgroundColor: "#d97706" }]} />
          <Text style={[st.sectionTitle, { color: colors.text }]}>
            {lo ? "ສະຫຼຸບສະຖານະສ#ສ#ຜ" : "Concession Status"}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
          {[
            { lo: "ໃຊ້ງານ",  en: "Active",   value: ACTIVE_CONCESSIONS.length ? `${Math.round((ACTIVE_CONCESSIONS.filter((x) => x.status === "active").length / ACTIVE_CONCESSIONS.length) * 100)}%` : "0%", color: "#059669" },
            { lo: "ໃກ້ໝົດ",  en: "Expiring", value: ACTIVE_CONCESSIONS.length ? `${Math.round((ACTIVE_CONCESSIONS.filter((x) => x.status === "warning").length / ACTIVE_CONCESSIONS.length) * 100)}%` : "0%", color: "#f59e0b" },
            { lo: "ໝົດອາຍຸ", en: "Expired",  value: ACTIVE_CONCESSIONS.length ? `${Math.round((ACTIVE_CONCESSIONS.filter((x) => x.status === "expired").length / ACTIVE_CONCESSIONS.length) * 100)}%` : "0%",  color: "#dc2626" },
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
  kpiChipRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  kpiChipTxt: { fontSize: 10, fontWeight: "600", flex: 1 },

  // Stacked vertically — each chart card takes full width on its own row
  // so the donut and zone chart can breathe and read at a glance.
  chartsRow: { flexDirection: "column", gap: 12 },
  zoneCard: { padding: CARD_PAD },
  donutCard: { padding: CARD_PAD },

  cardTitle: { fontSize: 13, fontWeight: "700" },
  cardSub: { fontSize: 10, marginTop: 2 },

  zoneRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  zoneLabel: { fontSize: 10, fontWeight: "500", width: 54, flexShrink: 0 },
  zoneTrack: { height: 14, borderRadius: 3, overflow: "hidden", flex: 1 },
  zoneFill: { height: 14, borderRadius: 3 },
  zoneVal: { fontSize: 9, fontWeight: "700", width: 30, textAlign: "right" as any },
  zoneFooter: { borderTopWidth: 1, marginTop: 10, paddingTop: 8 },
  zoneFooterTxt: { fontSize: 10 },

  donutWrap: { alignItems: "center", marginTop: 10 },
  legendRow: { flexDirection: "row", alignItems: "flex-start", gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0, marginTop: 2 },
  legendLbl: { fontSize: 10, fontWeight: "500", flex: 1, lineHeight: 14 },
  legendPct: { fontSize: 10, fontWeight: "700" },

  trendFooter: { flexDirection: "row", alignItems: "center", gap: 6, borderTopWidth: 1, marginTop: 10, paddingTop: 8 },
  trendFooterTxt: { fontSize: 11, fontWeight: "700" },

  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionDot: { width: 6, height: 6, borderRadius: 3 },
  sectionTitle: { flex: 1, fontSize: 14, fontWeight: "700" },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  badgeTxt: { fontSize: 11, fontWeight: "700" },

  conRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11 },
  conIconBox: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  conNameRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  conName: { fontSize: 13, fontWeight: "700", flex: 1 },
  statusBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7 },
  statusTxt: { fontSize: 10, fontWeight: "600" },
  conDetail: { fontSize: 11 },
  conAmount: { fontSize: 13, fontWeight: "800", flexShrink: 0 },

  statCard: { borderRadius: 12, padding: 12, borderWidth: 1, alignItems: "center" },
  statVal: { fontSize: 22, fontWeight: "900" },
  statLbl: { fontSize: 11, marginTop: 2 },
  emptyTxt: { fontSize: 11, textAlign: "center", paddingVertical: 16 },
});

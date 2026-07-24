import React, { useMemo, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Platform, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { LinearGradient } from "expo-linear-gradient";
import { PeriodDropdown, PeriodKey } from "@/components/PeriodDropdown";
import { useRevenueDetail, RevenueCategory } from "@/lib/use-revenue-detail";
import { formatNumber } from "@/lib/format";


const OPERATOR_COLOR = "#059669";
const H_PAD = 20;

type TabId = RevenueCategory;
type TxStatus = "collected" | "pending" | "flagged";
type RiskLevel = "low" | "medium" | "high";

const TABS: { id: TabId; lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string; grad: [string, string] }[] = [
  { id: "customs",    lo: "ພາສີ",    en: "Customs",    icon: "boat",             color: "#2563eb", grad: ["#1e40af","#3b82f6"] },
  { id: "tax",        lo: "ອາກອນ",   en: "Tax",        icon: "calculator",       color: "#0035BD", grad: ["#0F317A","#1a5ae8"] },
  { id: "royalty",    lo: "ຄ່າຊັບພະຍາກອນ",  en: "Royalty",    icon: "diamond",          color: "#0f766e", grad: ["#0f766e","#0891b2"] },
  { id: "fees",       lo: "ຄ່າທຳນຽມ & ຄ່າບໍລິການ",   en: "Fees & Services",       icon: "receipt",          color: "#0891b2", grad: ["#075985","#0ea5e9"] },
  { id: "concession", lo: "ສຳປະທານ", en: "Concession", icon: "map",              color: "#d97706", grad: ["#92400e","#f59e0b"] },
  { id: "fines",      lo: "ຄ່າປັບໄໝ & ລາຍຮັບອື່ນໆ",   en: "Fines & Others",      icon: "warning",          color: "#dc2626", grad: ["#991b1b","#ef4444"] },
];

interface Truck { company: string; mineral: string; amount: string; time: string; dateRaw: string; status: TxStatus; risk: RiskLevel; score: number }
// Descriptive copy per tab (presentation only — amounts/trucks/growth/txs now
// come live from useRevenueDetail, the same hook the officer reports use).
interface TabMeta { descLo: string; descEn: string; noteLo?: string; noteEn?: string }

const TAB_META: Record<TabId, TabMeta> = {
  customs: {
    descLo: "ພາສີສົ່ງອອກ ເກັບທີ່ດ່ານ ວຽງຈັນ", descEn: "Export duties collected at Vientiane checkpoint",
  },
  tax: {
    descLo: "ອາກອນ ຢືນຢັນ ແລະ ຕິດຕາມ ທີ່ດ່ານ", descEn: "Tax verification & monitoring at checkpoint",
  },
  royalty: {
    descLo: "ຄ່າຊັບ ຄຳນວນ: ນ້ຳໜັກ × ລາຄາ × ອັດຕາ 5%", descEn: "Royalty: Weight × Spot Price × 5% rate",
    noteLo: "📐 Weight × Price × Rate — ທອງ $2,340/oz", noteEn: "📐 Weight × Price × Rate — Gold $2,340/oz",
  },
  fees: {
    descLo: "ຄ່າທຳນຽມ ຜ່ານດ່ານ ແລະ ການກວດກາ", descEn: "Checkpoint passage & inspection fees",
  },
  concession: {
    descLo: "ກວດ ໃບຮັບເງິນ ຄ່າສຳປະທານ ກ່ອນອະນຸຍາດ", descEn: "Verify concession payment receipt before allowing passage",
    noteLo: "🗺 ກວດ GIS ID ສຳປະທານ ກ່ອນ clearance", noteEn: "🗺 Verify GIS concession ID before clearance",
  },
  fines: {
    descLo: "AI ກວດພົບ ຜິດລະບຽບ ທີ່ດ່ານ — ກ່ອງເຫຼືອງ/ແດງ", descEn: "AI-detected violations at checkpoint — yellow/red flags",
    noteLo: "🤖 AI ສະແກນ ທຸກໆ ຄັນ — ໃຊ້ QR + ກ້ອງ", noteEn: "🤖 AI scans every truck — QR + camera system",
  },
};

// Hook transaction.status ("paid"|"pending"|"overdue") → UI badge status.
const TX_STATUS_MAP: Record<string, TxStatus> = {
  paid: "collected",
  pending: "pending",
  overdue: "flagged",
};

const STATUS_CFG: Record<TxStatus, { lo: string; en: string; color: string; bg: string }> = {
  collected: { lo: "ເກັບໄດ້",  en: "Collected", color: "#059669", bg: "rgba(5,150,105,0.12)"  },
  pending:   { lo: "ລໍຖ້າ",    en: "Pending",   color: "#f59e0b", bg: "rgba(245,158,11,0.12)" },
  flagged:   { lo: "ທຸງແດງ",   en: "Flagged",   color: "#dc2626", bg: "rgba(220,38,38,0.12)"  },
};
const RISK_CFG: Record<RiskLevel, { color: string; bg: string }> = {
  low:    { color: "#059669", bg: "rgba(5,150,105,0.1)"  },
  medium: { color: "#d97706", bg: "rgba(217,119,6,0.1)"  },
  high:   { color: "#dc2626", bg: "rgba(220,38,38,0.1)"  },
};

const PRIMARY = "#0035BD";

const haptic = (s?: Haptics.ImpactFeedbackStyle) => {
  if (Platform.OS !== "web") Haptics.impactAsync(s || Haptics.ImpactFeedbackStyle.Light);
};

// Date-range presets for the "ຊ່ວງວັນທີ" chip — no calendar library, just
// buckets computed against `new Date()` at filter time.
type DateRangeKey = "all" | "month" | "quarter" | "year" | "last30";
const DATE_RANGE_OPTS: Array<{ value: DateRangeKey; lo: string; en: string }> = [
  { value: "all",     lo: "ທັງໝົດ",        en: "All" },
  { value: "month",   lo: "ເດືອນນີ້",       en: "This month" },
  { value: "quarter", lo: "ໄຕມາດນີ້",      en: "This quarter" },
  { value: "year",    lo: "ປີນີ້",           en: "This year" },
  { value: "last30",  lo: "30 ວັນຜ່ານມາ",   en: "Last 30 days" },
];

// Parse a transaction's raw date field. The hook exposes `date_raw` as either
// dashed-ISO "YYYY-MM-DD[Thh:mm]", an ISO timestamp (customs), or legacy
// compact "YYYYMMDD". Be defensive and reject anything unparseable (returns
// null so those rows never pass a date filter unless it's "all").
function parseRowDate(raw: string): Date | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  // dashed-ISO or ISO timestamp: YYYY-MM-DD...
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  // compact YYYYMMDD
  const compact = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (compact) {
    const d = new Date(Number(compact[1]), Number(compact[2]) - 1, Number(compact[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  // day-first DD/MM/YYYY fallback
  const dm = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dm) {
    const d = new Date(Number(dm[3]), Number(dm[2]) - 1, Number(dm[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

// True when `raw` falls inside the selected preset relative to today.
function inDateRange(raw: string, key: DateRangeKey): boolean {
  if (key === "all") return true;
  const d = parseRowDate(raw);
  if (!d) return false;
  const now = new Date();
  if (key === "month") {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }
  if (key === "quarter") {
    const q = Math.floor(now.getMonth() / 3);
    return d.getFullYear() === now.getFullYear() && Math.floor(d.getMonth() / 3) === q;
  }
  if (key === "year") {
    return d.getFullYear() === now.getFullYear();
  }
  if (key === "last30") {
    const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30);
    return d.getTime() >= cutoff.getTime();
  }
  return true;
}

export default function OperatorRevenue() {
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const [period, setPeriod] = useState<PeriodKey>("month");
  const [year, setYear] = useState(2026);
  const [activeTab, setActiveTab] = useState<TabId>("royalty");

  // Data-filter state (applied to the payment-records list below).
  const [filterCompany, setFilterCompany] = useState<"all" | string>("all"); // ທຸກບໍລິສັດ
  const [filterStatus, setFilterStatus] = useState<"all" | TxStatus>("all");  // ສະຖານະ
  const [filterRange, setFilterRange] = useState<DateRangeKey>("all");        // ຊ່ວງວັນທີ
  // Which filter picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "company" | "status" | "range">(null);

  const tab = TABS.find(t => t.id === activeTab)!;
  const meta = TAB_META[activeTab];

  // Live revenue for the active category — same hook the officer reports use.
  const { data: detail, isLoading } = useRevenueDetail({ category: activeTab, period });

  const amountShort = detail?.amount_short ?? "₭ 0";
  const growth = detail?.growth ?? "0%";
  const isUp = !growth.startsWith("-");
  // Number of payment records backing this category (recent_transactions is
  // capped at 20 by the hook; companies_count = distinct payers).
  const recordCount = detail?.companies_count ?? 0;

  // Map the hook's recent_transactions into the truck-entry row shape the
  // list below renders. The gov-revenue family has no plate/weight, so those
  // are dropped; `detail` (minerals string) carries the line description.
  // `dateRaw` keeps the full ISO date (the `time` column only shows DD/MM) so
  // the date-range filter can compare against real years.
  const allTxs: Truck[] = useMemo(
    () =>
      (detail?.recent_transactions ?? []).map((t) => ({
        company: t.company_name || t.tin || "—",
        mineral: t.detail || "—",
        amount: t.amount_short,
        time: t.date || "",
        dateRaw: t.date_raw || t.date || "",
        status: TX_STATUS_MAP[t.status] ?? "pending",
        risk: t.risk,
        score: t.risk_score,
      })),
    [detail],
  );

  // Distinct company names present in the active category — feeds the company
  // filter picker so options match what's actually on screen.
  const companyOptions = useMemo(
    () => Array.from(new Set(allTxs.map((t) => t.company).filter((c) => c && c !== "—"))).sort(),
    [allTxs],
  );

  // Apply the three data filters to the payment-records list.
  const txs: Truck[] = useMemo(
    () =>
      allTxs.filter((t) => {
        const matchCompany = filterCompany === "all" || t.company === filterCompany;
        const matchStatus = filterStatus === "all" || t.status === filterStatus;
        const matchRange = inDateRange(t.dateRaw, filterRange);
        return matchCompany && matchStatus && matchRange;
      }),
    [allTxs, filterCompany, filterStatus, filterRange],
  );

  return (
    <GradientBackground>
      <View style={[styles.header, { paddingTop: insets.top + webTop + 16 }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.headerLabel, { color: isDark ? "#34d399" : OPERATOR_COLOR }]}>
              {lo ? "ດ່ານ ວຽງຈັນ" : "VTE CHECKPOINT"}
            </Text>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{lo ? "ລາຍຮັບ" : "Revenue"}</Text>
          </View>
          <PeriodDropdown value={period} onChange={(k) => { setPeriod(k); if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} year={year} onYearChange={(y) => { setYear(y); if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} accentColor={OPERATOR_COLOR} />
        </View>
      </View>

      <View style={styles.tabBarOuter}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[
            styles.tabBar,
            {
              backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
              borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)",
            },
          ]}
          contentContainerStyle={[styles.tabBarInner, { flexDirection: "row" }]}
        >
          {TABS.map(t => {
            const active = t.id === activeTab;
            return (
              <Pressable
                key={t.id}
                onPress={() => { setActiveTab(t.id); setFilterCompany("all"); haptic(); }}
                style={[styles.tabChip, active && { backgroundColor: t.color }]}
              >
                <Ionicons name={t.icon} size={15} color={active ? "#fff" : colors.textMuted} />
                <Text
                  numberOfLines={1}
                  style={[styles.tabChipTxt, { color: active ? "#fff" : colors.textMuted, fontWeight: active ? "700" : "500" as any }]}
                >
                  {lo ? t.lo : t.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 120, paddingHorizontal: H_PAD }} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={tab.grad} style={styles.heroCard}>
          <View style={styles.heroRow}>
            <View style={styles.heroIconBox}>
              <Ionicons name={tab.icon} size={28} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTabName}>{lo ? tab.lo : tab.en}</Text>
              <Text style={styles.heroDesc}>{lo ? meta.descLo : meta.descEn}</Text>
            </View>
          </View>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.heroAmount}>
            {amountShort}
          </Text>
          <View style={styles.heroFooter}>
            <View style={[styles.growthBadge, { backgroundColor: isUp ? "rgba(16,185,129,0.25)" : "rgba(239,68,68,0.25)" }]}>
              <Ionicons name={isUp ? "trending-up" : "trending-down"} size={12} color={isUp ? "#34d399" : "#f87171"} />
              <Text style={[styles.growthTxt, { color: isUp ? "#34d399" : "#f87171" }]}>{growth}</Text>
            </View>
            <View style={styles.heroStatChip}>
              <Ionicons name="business-outline" size={11} color="rgba(255,255,255,0.8)" />
              <Text style={styles.heroStatTxt}>{formatNumber(recordCount)} {lo ? "ຜູ້ຊຳລະ" : "payers"}</Text>
            </View>
          </View>
          {meta.noteLo && (
            <View style={styles.noteBar}>
              <Text style={styles.noteTxt}>{lo ? meta.noteLo : meta.noteEn}</Text>
            </View>
          )}
        </LinearGradient>

        {/* Data-filter chips — company / status / date-range. Each opens a
            bottom-sheet picker; the chip tints + shows the selection when set. */}
        <View style={styles.filterRow}>
          {([
            {
              key: "company" as const,
              icon: "business-outline" as const,
              active: filterCompany !== "all",
              label: filterCompany === "all" ? (lo ? "ທຸກບໍລິສັດ" : "All companies") : filterCompany,
            },
            {
              key: "status" as const,
              icon: "shield-checkmark-outline" as const,
              active: filterStatus !== "all",
              label: filterStatus === "all" ? (lo ? "ສະຖານະ" : "Status") : (lo ? STATUS_CFG[filterStatus].lo : STATUS_CFG[filterStatus].en),
            },
            {
              key: "range" as const,
              icon: "calendar-outline" as const,
              active: filterRange !== "all",
              label: filterRange === "all"
                ? (lo ? "ຊ່ວງວັນທີ" : "Date range")
                : (() => { const o = DATE_RANGE_OPTS.find((x) => x.value === filterRange)!; return lo ? o.lo : o.en; })(),
            },
          ]).map((f) => (
            <Pressable
              key={f.key}
              onPress={() => { haptic(); setFilterSheet(f.key); }}
              style={({ pressed }) => [
                styles.filterChip,
                f.active
                  ? { backgroundColor: PRIMARY + "15", borderColor: PRIMARY }
                  : {
                      backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff",
                      borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                    },
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name={f.icon} size={12} color={f.active ? PRIMARY : colors.textMuted} />
              <Text style={[styles.filterChipTxt, { color: f.active ? PRIMARY : colors.text }]} numberOfLines={1}>
                {f.label}
              </Text>
              <Ionicons name="chevron-down" size={11} color={f.active ? PRIMARY : colors.textMuted} />
            </Pressable>
          ))}
        </View>

        <View style={styles.sectionRow}>
          <View style={[styles.dot, { backgroundColor: tab.color }]} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{lo ? "ລາຍການຊຳລະ" : "Payment Records"}</Text>
          <View style={[styles.badge, { backgroundColor: tab.color + "20" }]}>
            <Text style={[styles.badgeTxt, { color: tab.color }]}>{txs.length}</Text>
          </View>
        </View>

        <GlassCard style={styles.txCard}>
          {txs.length === 0 && (
            <View style={styles.emptyBox}>
              <Ionicons name="document-outline" size={22} color={colors.textMuted} />
              <Text style={[styles.emptyTxt, { color: colors.textMuted }]}>
                {isLoading ? (lo ? "ກຳລັງໂຫລດ..." : "Loading...") : (lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data")}
              </Text>
            </View>
          )}
          {txs.map((tx, i) => {
            const sc = STATUS_CFG[tx.status];
            const rc = RISK_CFG[tx.risk];
            return (
              <View key={`${tx.company}-${i}`} style={[
                styles.txItem,
                i < txs.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
                tx.risk === "high" && { borderLeftWidth: 3, borderLeftColor: "#dc2626", paddingLeft: 13 },
              ]}>
                <View style={styles.txTopRow}>
                  <Text style={[styles.txCompany, { color: colors.text, flex: 1 }]} numberOfLines={1}>{tx.company}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
                    <Text style={[styles.statusTxt, { color: sc.color }]}>{lo ? sc.lo : sc.en}</Text>
                  </View>
                </View>
                {tx.mineral !== "—" && (
                  <Text style={[styles.txMineral, { color: colors.textMuted }]} numberOfLines={1}>{tx.mineral}</Text>
                )}
                <View style={styles.txBtmRow}>
                  <Text style={[styles.txAmount, { color: tab.color }]}>{formatNumber(tx.amount)}</Text>
                  {!!tx.time && <Ionicons name="time-outline" size={12} color={colors.textMuted} />}
                  {!!tx.time && <Text style={[styles.txDate, { color: colors.textMuted }]}>{tx.time}</Text>}
                  <View style={[styles.riskBadge, { backgroundColor: rc.bg }]}>
                    <Text style={[styles.riskTxt, { color: rc.color }]}>AI {tx.score}</Text>
                  </View>
                </View>
              </View>
            );
          })}
        </GlassCard>
      </ScrollView>

      {/* Filter picker sheet — Company / Status / Date-range */}
      <Modal
        visible={filterSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheet(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setFilterSheet(null)} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: isDark ? "#0f172a" : "#ffffff", paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }]} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>
            {filterSheet === "company"
              ? (lo ? "ເລືອກບໍລິສັດ" : "Select Company")
              : filterSheet === "status"
                ? (lo ? "ເລືອກສະຖານະ" : "Select Status")
                : (lo ? "ເລືອກຊ່ວງວັນທີ" : "Select Date Range")}
          </Text>
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {(() => {
              const current: string =
                filterSheet === "company" ? filterCompany
                : filterSheet === "status" ? filterStatus
                : filterRange;
              const options: { value: string; label: string }[] =
                filterSheet === "company"
                  ? [
                      { value: "all", label: lo ? "ທຸກບໍລິສັດ" : "All companies" },
                      ...companyOptions.map((c) => ({ value: c, label: c })),
                    ]
                  : filterSheet === "status"
                    ? [
                        { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                        ...(Object.keys(STATUS_CFG) as TxStatus[]).map((s) => ({
                          value: s,
                          label: lo ? STATUS_CFG[s].lo : STATUS_CFG[s].en,
                        })),
                      ]
                    : DATE_RANGE_OPTS.map((o) => ({ value: o.value, label: lo ? o.lo : o.en }));
              return options.map((opt) => {
                const selected = current === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptic();
                      if (filterSheet === "company") setFilterCompany(opt.value);
                      else if (filterSheet === "status") setFilterStatus(opt.value as "all" | TxStatus);
                      else setFilterRange(opt.value as DateRangeKey);
                      setFilterSheet(null);
                    }}
                    style={({ pressed }) => [
                      styles.sheetRow,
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
                    <Text style={[styles.sheetRowText, { color: selected ? PRIMARY : colors.text }]} numberOfLines={1}>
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

const styles = StyleSheet.create({
  header: { paddingHorizontal: H_PAD, paddingBottom: 8 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  headerLabel: { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 2 },
  headerTitle: { fontSize: 26, fontWeight: "800", marginTop: 2 },
  periodRow: { flexDirection: "row", gap: 4 },
  periodBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  periodTxt: { fontSize: 11, fontWeight: "600" },
  tabBarOuter: { paddingHorizontal: H_PAD, paddingBottom: 8 },
  tabBar: { flexGrow: 0, borderRadius: 12, borderWidth: 1 },
  tabBarInner: { paddingHorizontal: 3, paddingVertical: 3, gap: 3, flexDirection: "row", alignItems: "center" },
  tabChip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, maxWidth: 140 },
  tabChipTxt: { flexShrink: 1, fontSize: 11 },
  scroll: { flex: 1 },
  heroCard: { borderRadius: 20, padding: 20, marginBottom: 20 },
  heroRow: { flexDirection: "row", alignItems: "flex-start", gap: 14, marginBottom: 14 },
  heroIconBox: { width: 52, height: 52, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  heroTabName: { fontSize: 20, fontWeight: "800", color: "#fff", marginBottom: 3 },
  heroDesc: { fontSize: 12, color: "rgba(255,255,255,0.75)", lineHeight: 16 },
  heroAmount: { fontSize: 36, fontWeight: "900", color: "#fff", marginBottom: 10 },
  heroFooter: { flexDirection: "row", alignItems: "center", gap: 8 },
  growthBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  growthTxt: { fontSize: 12, fontWeight: "700" },
  heroStatChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.15)" },
  heroStatTxt: { fontSize: 11, color: "rgba(255,255,255,0.9)", fontWeight: "600" },
  noteBar: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.2)" },
  noteTxt: { fontSize: 12, color: "rgba(255,255,255,0.85)", fontWeight: "600" },
  sectionRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  sectionTitle: { flex: 1, fontSize: 16, fontWeight: "700" },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  badgeTxt: { fontSize: 12, fontWeight: "700" },
  txCard: { padding: 0, overflow: "hidden" },
  txItem: { paddingHorizontal: 16, paddingVertical: 13 },
  txTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 4 },
  emptyBox: { alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 28 },
  emptyTxt: { fontSize: 12, fontWeight: "600" },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  statusTxt: { fontSize: 11, fontWeight: "600" },
  txCompany: { fontSize: 15, fontWeight: "700", marginBottom: 2 },
  txMineral: { fontSize: 12, marginBottom: 7 },
  txBtmRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  txAmount: { fontSize: 15, fontWeight: "800", flex: 1 },
  txDate: { fontSize: 11 },
  riskBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  riskTxt: { fontSize: 11, fontWeight: "700" },

  // Filter chips
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  filterChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  filterChipTxt: { flexShrink: 1, fontSize: 11, fontWeight: "700" },

  // Filter picker sheet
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

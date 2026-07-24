import React, { useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useRevenueDetail, type RevenueCategory } from "@/lib/use-revenue-detail";
import { View, StyleSheet, ScrollView, Pressable, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";
import { PeriodDropdown, PeriodKey } from "@/components/PeriodDropdown";
import { formatNumber } from "@/lib/format";


const COMPANY_COLOR = "#0891b2";
const H_PAD = 20;

type TabId = "customs" | "tax" | "royalty" | "fees" | "concession" | "fines";
type ObStatus = "paid" | "pending" | "overdue";
type RiskLevel = "low" | "medium" | "high";

const TABS: { id: TabId; lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string; grad: [string, string] }[] = [
  { id: "customs",    lo: "ພາສີ",    en: "Customs",    icon: "boat",             color: "#2563eb", grad: ["#1e40af","#3b82f6"] },
  { id: "tax",        lo: "ອາກອນ",   en: "Tax",        icon: "calculator",       color: "#0035BD", grad: ["#0F317A","#1a5ae8"] },
  { id: "royalty",    lo: "ຄ່າຊັບພະຍາກອນ",  en: "Royalty",    icon: "diamond",          color: "#0f766e", grad: ["#0f766e","#0891b2"] },
  { id: "fees",       lo: "ຄ່າທຳນຽມ & ຄ່າບໍລິການ",   en: "Fees & Services",       icon: "receipt",          color: "#0891b2", grad: ["#075985","#0ea5e9"] },
  { id: "concession", lo: "ສຳປະທານ", en: "Concession", icon: "map",              color: "#d97706", grad: ["#92400e","#f59e0b"] },
  { id: "fines",      lo: "ຄ່າປັບໄໝ & ລາຍຮັບອື່ນໆ",   en: "Fines & Others",      icon: "warning",          color: "#dc2626", grad: ["#991b1b","#ef4444"] },
];

interface Obligation { lo: string; en: string; amount: string; dueDate: string; status: ObStatus }
interface HistoryItem { ref: string; lo: string; en: string; amount: string; date: string; status: "paid" }
interface TabData {
  descLo: string; descEn: string; noteLo?: string; noteEn?: string;
  obligation: Obligation;
  amounts: Record<"week" | "month" | "quarter" | "year", string>;
  history: HistoryItem[];
}

const TAB_DATA: Record<TabId, TabData> = {
  customs: {
    descLo: "ພາສີສົ່ງອອກ ຄຳນວນຈາກນ້ຳໜັກ ແລະ ປະລິມານ ທີ່ຜ່ານດ່ານ", descEn: "Export duties calculated from weight & volume at checkpoints",
    obligation: { lo: "ພາສີ ອາ 2026", en: "April 2026 Customs", amount: "₭ 280M", dueDate: "12/04/2026", status: "overdue" },
    amounts: { week: "₭ 65M", month: "₭ 280M", quarter: "₭ 840M", year: "₭ 3.36B" },
    history: [
      { ref: "CST-PAY-0288", lo: "ພາສີ ມີນາ 2026",  en: "Customs Mar 2026",  amount: "₭ 265M", date: "15/03/2026", status: "paid" },
      { ref: "CST-PAY-0241", lo: "ພາສີ ກຸມພາ 2026", en: "Customs Feb 2026",  amount: "₭ 258M", date: "12/02/2026", status: "paid" },
      { ref: "CST-PAY-0198", lo: "ພາສີ ມັງກອນ",     en: "Customs Jan 2026",  amount: "₭ 272M", date: "10/01/2026", status: "paid" },
    ],
  },
  tax: {
    descLo: "ອາກອນກຳໄລ ແລະ VAT ຈາກການຂຸດຄົ້ນ ຊຳລະ ລາຍໄຕ", descEn: "Corporate profit tax & VAT — paid quarterly",
    obligation: { lo: "ອາກອນ Q1/2026", en: "Tax Q1/2026", amount: "₭ 190M", dueDate: "30/04/2026", status: "pending" },
    amounts: { week: "₭ 44M", month: "₭ 190M", quarter: "₭ 570M", year: "₭ 2.28B" },
    history: [
      { ref: "TAX-PAY-0241", lo: "ອາກອນ Q4/2025",   en: "Tax Q4/2025",   amount: "₭ 175M", date: "28/02/2026", status: "paid" },
      { ref: "TAX-PAY-0198", lo: "ອາກອນ Q3/2025",   en: "Tax Q3/2025",   amount: "₭ 162M", date: "15/11/2025", status: "paid" },
      { ref: "TAX-PAY-0155", lo: "ອາກອນ Q2/2025",   en: "Tax Q2/2025",   amount: "₭ 158M", date: "20/08/2025", status: "paid" },
    ],
  },
  royalty: {
    descLo: "ຄ່າຊັບພະຍາກອນ ສູດ: ປະລິມານ × ລາຄາຕະຫຼາດ × ອັດຕາ 5%", descEn: "Mineral royalty: Qty × Market Price × 5% rate",
    noteLo: "📐 Qty × Price × Rate — ລາຄາທອງ $2,340/oz", noteEn: "📐 Qty × Price × Rate — Gold: $2,340/oz",
    obligation: { lo: "ຄ່າຊັບ ອາ 2026", en: "Royalty Apr 2026", amount: "₭ 420M", dueDate: "15/04/2026", status: "pending" },
    amounts: { week: "₭ 98M", month: "₭ 420M", quarter: "₭ 1.26B", year: "₭ 5.04B" },
    history: [
      { ref: "ROY-PAY-0311", lo: "ຄ່າຊັບ Q1/2026",  en: "Royalty Q1/2026", amount: "₭ 390M", date: "28/03/2026", status: "paid" },
      { ref: "ROY-PAY-0278", lo: "ຄ່າຊັບ Q4/2025",  en: "Royalty Q4/2025", amount: "₭ 368M", date: "15/12/2025", status: "paid" },
      { ref: "ROY-PAY-0244", lo: "ຄ່າຊັບ Q3/2025",  en: "Royalty Q3/2025", amount: "₭ 345M", date: "28/09/2025", status: "paid" },
    ],
  },
  fees: {
    descLo: "ຄ່າທຳນຽມສິ່ງແວດລ້ອມ ແລະ ຄ່າວິຊາການ ຕ່າງໆ", descEn: "Environmental fees, technical fees & service charges",
    obligation: { lo: "ທຳນຽມ ສ/ລ H1", en: "Environmental H1/2026", amount: "₭ 45M", dueDate: "20/04/2026", status: "paid" },
    amounts: { week: "₭ 10M", month: "₭ 45M", quarter: "₭ 135M", year: "₭ 540M" },
    history: [
      { ref: "FEE-PAY-0198", lo: "ທຳນຽມ H2/2025",   en: "Fee H2/2025",    amount: "₭ 45M",  date: "15/01/2026", status: "paid" },
      { ref: "FEE-PAY-0165", lo: "ຕໍ່ອາຍຸ LIC-007", en: "Renew LIC-007",  amount: "₭ 18M",  date: "01/12/2025", status: "paid" },
      { ref: "FEE-PAY-0141", lo: "ທຳນຽມ H1/2025",   en: "Fee H1/2025",    amount: "₭ 42M",  date: "20/07/2025", status: "paid" },
    ],
  },
  concession: {
    descLo: "ຄ່າທີ່ດິນສຳປະທານ ຄຳນວນຈາກ GIS ເນື້ອທີ່ 1,200 ກ.", descEn: "Concession land fee — 1,200 ha linked to GIS boundary",
    noteLo: "🗺 ເນື້ອທີ່: 1,200 ກ. ໄຊຍະບູລີ (GIS ID: CON-2024-007)", noteEn: "🗺 Area: 1,200 ha Xayaboury (GIS ID: CON-2024-007)",
    obligation: { lo: "ສຳປະທານ ປີ 2026", en: "Concession 2026", amount: "₭ 310M", dueDate: "01/05/2026", status: "pending" },
    amounts: { week: "₭ 72M", month: "₭ 310M", quarter: "₭ 930M", year: "₭ 3.72B" },
    history: [
      { ref: "CON-PAY-0288", lo: "ສຳປະທານ ປີ 2025", en: "Concession 2025", amount: "₭ 290M", date: "15/04/2025", status: "paid" },
      { ref: "CON-PAY-0241", lo: "ສຳປະທານ ປີ 2024", en: "Concession 2024", amount: "₭ 270M", date: "10/04/2024", status: "paid" },
    ],
  },
  fines: {
    descLo: "ຄ່າປັບໃໝ ທີ່ຕ້ອງຈ່າຍ (ຈາກ AI ກວດພົບ)", descEn: "Outstanding fines issued by AI monitoring system",
    noteLo: "⚠ ກາລຸນາຊຳລະ ພາຍໃນ 30 ວັນ ນັບຈາກວັນທີ່ໄດ້ຮັບ", noteEn: "⚠ Please pay within 30 days of issuance",
    obligation: { lo: "ຄ່າປັບ FIN-081", en: "Fine FIN-2026-081", amount: "₭ 14M", dueDate: "05/05/2026", status: "pending" },
    amounts: { week: "₭ 3M", month: "₭ 14M", quarter: "₭ 28M", year: "₭ 56M" },
    history: [
      { ref: "FIN-PAY-0055", lo: "ຄ່າປັບ Q4/2025", en: "Fine Q4/2025",  amount: "₭ 11M", date: "20/01/2026", status: "paid" },
      { ref: "FIN-PAY-0032", lo: "ຄ່າປັບ Q3/2025", en: "Fine Q3/2025",  amount: "₭ 8M",  date: "15/10/2025", status: "paid" },
    ],
  },
};

const STATUS_CFG: Record<ObStatus, { lo: string; en: string; color: string; bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  paid:    { lo: "ຊຳລະແລ້ວ", en: "Paid",    color: "#059669", bg: "rgba(5,150,105,0.12)",  icon: "checkmark-circle" },
  pending: { lo: "ລໍຖ້າ",     en: "Pending", color: "#f59e0b", bg: "rgba(245,158,11,0.12)", icon: "time" },
  overdue: { lo: "ເກີນກຳໜົດ", en: "Overdue", color: "#dc2626", bg: "rgba(220,38,38,0.12)",  icon: "alert-circle" },
};

// Extract the 4-digit calendar year from a payment/due date string. Dates are
// day-first "DD/MM/YYYY" text on real data but may be null/malformed — never
// call .split unguarded, and also tolerate ISO "YYYY-MM-DD". Returns null when
// no year can be recovered (such rows survive filtering rather than vanishing).
function yearOf(raw: unknown): number | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); // DD/MM/YYYY
  if (dmy) return Number(dmy[3]);
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/); // YYYY-MM-DD[...]
  if (iso) return Number(iso[1]);
  const any = s.match(/(\d{4})/); // last-ditch: any 4-digit run
  return any ? Number(any[1]) : null;
}

export default function CompanyRevenue() {
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const [period, setPeriod] = useState<PeriodKey>("month");
  const [year, setYear] = useState(2026);
  const [activeTab, setActiveTab] = useState<TabId>("royalty");

  const tab = TABS.find(t => t.id === activeTab)!;
  const staticData = TAB_DATA[activeTab];

  // Real billing for the logged-in user: filter by their company TIN via
  // /api/dashboard/revenue-detail?tin=... — the endpoint folds in obligation
  // (latest unpaid billing) + history (paid billings of same type).
  const { user } = useAuth();
  const { data: remote } = useRevenueDetail({
    category: activeTab as RevenueCategory,
    period,
    userEmail: user?.email,
  });
  const data = useMemo(() => {
    // Hero total + tab description/note stay from the static tab metadata
    // (labels only); obligation + history are REAL — null/empty when the API
    // has nothing for this company, so the screen shows an explicit empty-state
    // instead of fabricated rows.
    const obligation: Obligation | null = remote?.obligation
      ? {
          lo: staticData.obligation.lo,
          en: staticData.obligation.en,
          amount: remote.obligation.amount_short,
          dueDate: remote.obligation.due_date,
          status: ((): ObStatus => {
            if (remote.obligation.status === "paid") return "paid";
            // due_date is day-first "DD/MM/YYYY" text (may be null/malformed on
            // real data — never call .split on it unguarded).
            const parts = String(remote.obligation.due_date ?? "").split("/");
            if (parts.length !== 3) return "pending";
            const due = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
            if (Number.isNaN(due.getTime())) return "pending";
            return due < new Date() ? "overdue" : "pending";
          })(),
        }
      : null;
    // Fiscal-year filter: only surface rows whose date falls in the selected
    // FY. Rows with an unparseable date are kept (better than silently
    // dropping real payments). When the API has no rows for the year the
    // existing empty-state renders — honest, never fabricated.
    const obligationInYear =
      obligation && ((): boolean => {
        const oy = yearOf(obligation.dueDate);
        return oy == null || oy === year;
      })();
    return {
      ...staticData,
      amounts: { ...staticData.amounts, [period]: remote?.amount_short ?? "₭ 0" },
      obligation: obligationInYear ? obligation : null,
      history: (remote?.history ?? [])
        .filter((h) => {
          const hy = yearOf(h.date);
          return hy == null || hy === year;
        })
        .map((h) => ({
          ref: h.ref,
          lo: h.label,
          en: h.label,
          amount: h.amount_short,
          date: h.date,
          status: "paid" as const,
        })),
    };
  }, [remote, staticData, period, year]);
  const sc = data.obligation ? STATUS_CFG[data.obligation.status] : STATUS_CFG.pending;
  const isOverdue = data.obligation?.status === "overdue";

  return (
    <GradientBackground>
      <View style={[styles.header, { paddingTop: insets.top + webTop + 16 }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.headerLabel, { color: colors.headerLabel }]}>Mineral Tracking System</Text>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{lo ? "ລາຍຮັບ" : "Revenue"}</Text>
          </View>
          <PeriodDropdown value={period} onChange={(k) => { setPeriod(k); if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} year={year} onYearChange={(y) => { setYear(y); if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }} accentColor={COMPANY_COLOR} />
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
                onPress={() => { setActiveTab(t.id); if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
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
              <Text style={styles.heroDesc}>{lo ? data.descLo : data.descEn}</Text>
            </View>
          </View>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.heroAmount}>
            {data.amounts[period]}
          </Text>
          <Text style={styles.heroSubLabel}>{lo ? "ຍອດຈ່າຍທັງໝົດ" : "Total paid"} ({({ week: lo ? "ອາທິດ" : "Week", month: lo ? "ເດືອນ" : "Month", quarter: lo ? "ໄຕ" : "Quarter", year: lo ? "ປີ" : "Year" } as Record<string, string>)[period]})</Text>
          {data.noteLo && (
            <View style={styles.noteBar}>
              <Text style={styles.noteTxt}>{lo ? data.noteLo : data.noteEn}</Text>
            </View>
          )}
        </LinearGradient>

        {isOverdue && (
          <View style={styles.alertBox}>
            <Ionicons name="alert-circle" size={20} color="#dc2626" />
            <Text style={styles.alertTxt}>{lo ? "⚠ ຊຳລະລ່າຊ້າ! ກາລຸນາຊຳລະໂດຍດ່ວນ" : "⚠ Payment overdue! Please pay immediately"}</Text>
          </View>
        )}

        <View style={styles.sectionRow}>
          <View style={[styles.dot, { backgroundColor: tab.color }]} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{lo ? "ຄ່າໃຊ້ຈ່າຍປັດຈຸບັນ" : "Current Obligation"}</Text>
        </View>
        {data.obligation ? (
        <GlassCard style={[styles.obligationCard, isOverdue && { borderColor: "#dc2626", borderWidth: 1.5 }]}>
          <View style={styles.obRow}>
            <View style={[styles.obIconBox, { backgroundColor: tab.color + "15" }]}>
              <Ionicons name={tab.icon} size={22} color={tab.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.obTitle, { color: colors.text }]}>{lo ? data.obligation.lo : data.obligation.en}</Text>
              <View style={styles.obMeta}>
                <Ionicons name="calendar-outline" size={12} color={colors.textMuted} />
                <Text style={[styles.obDue, { color: isOverdue ? "#dc2626" : colors.textMuted }]}>
                  {lo ? "ກຳໜົດ" : "Due"}: {data.obligation.dueDate}
                </Text>
              </View>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
              <Ionicons name={sc.icon} size={12} color={sc.color} />
              <Text style={[styles.statusTxt, { color: sc.color }]}>{lo ? sc.lo : sc.en}</Text>
            </View>
          </View>
          <View style={[styles.obAmtRow, { borderTopColor: colors.divider }]}>
            <Text style={[styles.obAmtLabel, { color: colors.textMuted }]}>{lo ? "ຈຳນວນ" : "Amount"}</Text>
            <Text style={[styles.obAmt, { color: tab.color }]}>{data.obligation.amount}</Text>
            {data.obligation.status !== "paid" && (
              <Pressable style={[styles.payBtn, { backgroundColor: tab.color }]}
                onPress={() => { if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); router.push("/wallet-topup"); }}>
                <Ionicons name="card-outline" size={14} color="#fff" />
                <Text style={styles.payBtnTxt}>{lo ? "ຊຳລະ" : "Pay"}</Text>
              </Pressable>
            )}
          </View>
        </GlassCard>
        ) : (
        <GlassCard style={styles.obligationCard}>
          <View style={styles.emptyState}>
            <Ionicons name="checkmark-circle-outline" size={28} color={colors.textMuted} />
            <Text style={[styles.emptyTxt, { color: colors.textMuted }]}>
              {lo ? "ບໍ່ມີຄ່າໃຊ້ຈ່າຍທີ່ຄ້າງຊຳລະ" : "No current obligation"}
            </Text>
          </View>
        </GlassCard>
        )}

        <View style={[styles.sectionRow, { marginTop: 20 }]}>
          <View style={[styles.dot, { backgroundColor: tab.color }]} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{lo ? "ປະຫວັດການຊຳລະ" : "Payment History"}</Text>
          <View style={[styles.badge, { backgroundColor: tab.color + "20" }]}>
            <Text style={[styles.badgeTxt, { color: tab.color }]}>{data.history.length}</Text>
          </View>
        </View>
        <GlassCard style={styles.txCard}>
          {data.history.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="receipt-outline" size={28} color={colors.textMuted} />
              <Text style={[styles.emptyTxt, { color: colors.textMuted }]}>
                {lo ? "ບໍ່ມີປະຫວັດການຊຳລະ" : "No payment history"}
              </Text>
            </View>
          ) : data.history.map((h, i) => (
            <View key={h.ref} style={[styles.histItem, i < data.history.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider }]}>
              <View style={[styles.histIconBox, { backgroundColor: "#05965015" }]}>
                <Ionicons name="checkmark-circle" size={18} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.histRef, { color: colors.textMuted }]}>{h.ref}</Text>
                <Text style={[styles.histTitle, { color: colors.text }]}>{lo ? h.lo : h.en}</Text>
                <Text style={[styles.histDate, { color: colors.textMuted }]}>{h.date}</Text>
              </View>
              <Text style={[styles.histAmt, { color: tab.color }]}>{formatNumber(h.amount)}</Text>
            </View>
          ))}
        </GlassCard>
      </ScrollView>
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
  heroCard: { borderRadius: 20, padding: 20, marginBottom: 16 },
  heroRow: { flexDirection: "row", alignItems: "flex-start", gap: 14, marginBottom: 14 },
  heroIconBox: { width: 52, height: 52, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  heroTabName: { fontSize: 20, fontWeight: "800", color: "#fff", marginBottom: 3 },
  heroDesc: { fontSize: 12, color: "rgba(255,255,255,0.75)", lineHeight: 16 },
  heroAmount: { fontSize: 36, fontWeight: "900", color: "#fff", marginBottom: 4 },
  heroSubLabel: { fontSize: 12, color: "rgba(255,255,255,0.65)" },
  noteBar: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.2)" },
  noteTxt: { fontSize: 12, color: "rgba(255,255,255,0.85)", fontWeight: "600" },
  alertBox: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "rgba(220,38,38,0.1)", borderRadius: 12, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: "rgba(220,38,38,0.25)" },
  alertTxt: { flex: 1, fontSize: 13, color: "#dc2626", fontWeight: "600" },
  sectionRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  sectionTitle: { flex: 1, fontSize: 16, fontWeight: "700" },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  badgeTxt: { fontSize: 12, fontWeight: "700" },
  obligationCard: { padding: 16, marginBottom: 4 },
  obRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  obIconBox: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  obTitle: { fontSize: 15, fontWeight: "700", marginBottom: 4 },
  obMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  obDue: { fontSize: 12 },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 9 },
  statusTxt: { fontSize: 11, fontWeight: "600" },
  obAmtRow: { flexDirection: "row", alignItems: "center", paddingTop: 12, borderTopWidth: 1, gap: 12 },
  obAmtLabel: { fontSize: 13 },
  obAmt: { flex: 1, fontSize: 22, fontWeight: "900" },
  payBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 12 },
  payBtnTxt: { fontSize: 13, fontWeight: "700", color: "#fff" },
  emptyState: { alignItems: "center", justifyContent: "center", paddingVertical: 28, gap: 8 },
  emptyTxt: { fontSize: 13, fontWeight: "600" },
  txCard: { padding: 0, overflow: "hidden" },
  histItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 13, gap: 12 },
  histIconBox: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  histRef: { fontSize: 11, marginBottom: 2 },
  histTitle: { fontSize: 14, fontWeight: "600", marginBottom: 2 },
  histDate: { fontSize: 11 },
  histAmt: { fontSize: 15, fontWeight: "800" },
});

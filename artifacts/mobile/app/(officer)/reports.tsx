import React, { useState, useEffect, useMemo } from "react";
import { useRevenueDetail, type RevenueCategory } from "@/lib/use-revenue-detail";
import { View, StyleSheet, ScrollView, Pressable, Platform, Modal, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useNotifications } from "@/lib/notification-context";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { LinearGradient } from "expo-linear-gradient";
import { BcelRateWidget } from "@/components/BcelRateWidget";
import { CustomsTabContent } from "@/components/CustomsTabContent";
import { TaxTabContent } from "@/components/TaxTabContent";
import { RoyaltyTabContent } from "@/components/RoyaltyTabContent";
import { FeesTabContent } from "@/components/FeesTabContent";
import { ConcessionTabContent } from "@/components/ConcessionTabContent";
import { FinesTabContent } from "@/components/FinesTabContent";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const H_PAD = 20;

type PeriodKey = "week" | "month" | "quarter" | "year";
type TabId = "customs" | "tax" | "royalty" | "fees" | "concession" | "fines";

const TABS: { id: TabId; lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string; grad: [string, string] }[] = [
  { id: "customs",    lo: "ພາສີ",    en: "Customs",    icon: "boat",             color: "#2563eb", grad: ["#1e40af","#3b82f6"] },
  { id: "tax",        lo: "ອາກອນ",   en: "Tax",        icon: "calculator",       color: "#0035BD", grad: ["#0F317A","#1a5ae8"] },
  { id: "royalty",    lo: "ຄ່າຊັບພະຍາກອນ",  en: "Royalty",    icon: "diamond",          color: "#0f766e", grad: ["#0f766e","#0891b2"] },
  { id: "fees",       lo: "ຄ່າທຳນຽມ & ຄ່າບໍລິການ",   en: "Fees & Services",       icon: "receipt",          color: "#0891b2", grad: ["#075985","#0ea5e9"] },
  { id: "concession", lo: "ສຳປະທານ", en: "Concession", icon: "map",              color: "#d97706", grad: ["#92400e","#f59e0b"] },
  { id: "fines",      lo: "ຄ່າປັບໄໝ & ລາຍຮັບອື່ນໆ",   en: "Fines & Others",      icon: "warning",          color: "#dc2626", grad: ["#991b1b","#ef4444"] },
];


type TxStatus = "paid" | "pending" | "overdue";
type RiskLevel = "low" | "medium" | "high";
interface Tx { ref: string; company: string; mineral: string; amount: string; date: string; status: TxStatus; risk: RiskLevel; score: number }
interface TabData {
  descLo: string; descEn: string; noteLo?: string; noteEn?: string;
  amounts: Record<PeriodKey, string>;
  growth: Record<PeriodKey, string>;
  companies: number;
  txs: Tx[];
}

const TAB_DATA: Record<TabId, TabData> = {
  customs: {
    descLo: "ພາສີສົ່ງອອກ ຈາກດ່ານຊາຍແດນ", descEn: "Export duties from border checkpoints",
    amounts: { week: "₭ 190M", month: "₭ 840M", quarter: "₭ 2.52B", year: "₭ 10.08B" },
    growth: { week: "+8.2%", month: "+11.4%", quarter: "+9.8%", year: "+14.2%" }, companies: 12,
    txs: [
      { ref: "CST-2026-0441", company: "ລາວ ມາຍນິ່ງ ກໍ",  mineral: "ທອງຄຳ",    amount: "₭ 42M", date: "08/04", status: "paid",    risk: "low",    score: 12 },
      { ref: "CST-2026-0438", company: "ອາຊຽນ ມິນເນີລ",   mineral: "ທອງແດງ",   amount: "₭ 38M", date: "07/04", status: "pending", risk: "medium", score: 55 },
      { ref: "CST-2026-0432", company: "Pacific Minerals", mineral: "ໂປຕາດ",    amount: "₭ 29M", date: "06/04", status: "paid",    risk: "low",    score: 8  },
      { ref: "CST-2026-0428", company: "ວິລາວັນ ຣີຊອດ",   mineral: "ຊາຍທ",     amount: "₭ 55M", date: "05/04", status: "overdue", risk: "high",   score: 82 },
      { ref: "CST-2026-0421", company: "ບໍ່ທອງ ລາວ",      mineral: "ທອງຄຳ",    amount: "₭ 26M", date: "04/04", status: "paid",    risk: "low",    score: 18 },
    ],
  },
  tax: {
    descLo: "ອາກອນກຳໄລ ແລະ VAT ຈາກການຂຸດຄົ້ນ", descEn: "Profit Tax & VAT from mining operations",
    amounts: { week: "₭ 130M", month: "₭ 570M", quarter: "₭ 1.71B", year: "₭ 6.84B" },
    growth: { week: "+5.1%", month: "+7.3%", quarter: "+6.9%", year: "+10.5%" }, companies: 9,
    txs: [
      { ref: "TAX-2026-0312", company: "ລາວ ມາຍນິ່ງ ກໍ",  mineral: "VAT Q1",         amount: "₭ 58M", date: "08/04", status: "paid",    risk: "low",    score: 10 },
      { ref: "TAX-2026-0308", company: "Pacific Minerals", mineral: "ອາກອນລາຍໄດ້",   amount: "₭ 44M", date: "06/04", status: "pending", risk: "medium", score: 48 },
      { ref: "TAX-2026-0301", company: "ບໍ່ທອງ ລາວ",      mineral: "ອາກອນກຳໄລ",    amount: "₭ 28M", date: "05/04", status: "overdue", risk: "high",   score: 78 },
      { ref: "TAX-2026-0295", company: "ອາຊຽນ ມິນເນີລ",   mineral: "VAT ການຂຸດ",    amount: "₭ 33M", date: "04/04", status: "paid",    risk: "low",    score: 21 },
    ],
  },
  royalty: {
    descLo: "ສູດ: ປະລິມານ × ລາຄາຕະຫຼາດ × ອັດຕາ", descEn: "Formula: Qty × Market Price × Rate",
    noteLo: "📐 Qty × Price × Rate", noteEn: "📐 Qty × Price × Rate",
    amounts: { week: "₭ 280M", month: "₭ 1.26B", quarter: "₭ 3.78B", year: "₭ 15.12B" },
    growth: { week: "+12.4%", month: "+15.8%", quarter: "+13.2%", year: "+18.6%" }, companies: 15,
    txs: [
      { ref: "ROY-2026-0521", company: "ລາວ ມາຍນິ່ງ ກໍ",  mineral: "ທອງຄຳ 1,200t", amount: "₭ 98M",  date: "08/04", status: "paid",    risk: "low",    score: 9  },
      { ref: "ROY-2026-0518", company: "ອາຊຽນ ມິນເນີລ",   mineral: "ທອງແດງ 3,500t", amount: "₭ 72M",  date: "07/04", status: "pending", risk: "medium", score: 62 },
      { ref: "ROY-2026-0511", company: "Pacific Minerals", mineral: "ໂປຕາດ 800t",   amount: "₭ 44M",  date: "06/04", status: "paid",    risk: "low",    score: 15 },
      { ref: "ROY-2026-0505", company: "ວິລາວັນ ຣີຊອດ",   mineral: "ຊາຍທ 2,100t",  amount: "₭ 66M",  date: "05/04", status: "overdue", risk: "high",   score: 88 },
      { ref: "ROY-2026-0499", company: "ບໍ່ທອງ ລາວ",      mineral: "ທອງຄຳ 900t",   amount: "₭ 54M",  date: "03/04", status: "paid",    risk: "low",    score: 7  },
    ],
  },
  fees: {
    descLo: "ຄ່າທຳນຽມວິຊາການ ແລະ ຕໍ່ອາຍຸໃບອະນຸຍາດ", descEn: "Technical service fees & license renewals",
    amounts: { week: "₭ 75M", month: "₭ 330M", quarter: "₭ 990M", year: "₭ 3.96B" },
    growth: { week: "+3.8%", month: "+6.1%", quarter: "+5.4%", year: "+8.9%" }, companies: 18,
    txs: [
      { ref: "FEE-2026-0215", company: "ລາວ ມາຍນິ່ງ ກໍ",  mineral: "ຕໍ່ອາຍຸ LIC-007",   amount: "₭ 18M", date: "08/04", status: "paid",    risk: "low", score: 5  },
      { ref: "FEE-2026-0211", company: "ບໍ່ທອງ ລາວ",      mineral: "ວິຊາການ ຕິດຕາມ",    amount: "₭ 12M", date: "07/04", status: "pending", risk: "low", score: 22 },
      { ref: "FEE-2026-0208", company: "Pacific Minerals", mineral: "ທົດສອບ ສ/ລ",          amount: "₭ 8M",  date: "06/04", status: "paid",    risk: "low", score: 11 },
      { ref: "FEE-2026-0204", company: "ອາຊຽນ ມິນເນີລ",   mineral: "ຄ່າ ກວດກາ ປະຈຳປີ",  amount: "₭ 14M", date: "04/04", status: "paid",    risk: "low", score: 6  },
    ],
  },
  concession: {
    descLo: "ຄ່າໃຊ້ທີ່ດິນ ຄຳນວນຈາກ GIS ເນື້ອທີ່ (ກ)", descEn: "Area-based fees linked to GIS concession boundaries",
    noteLo: "🗺 GIS ຂອບເຂດສຳປະທານ", noteEn: "🗺 GIS-linked concession boundaries",
    amounts: { week: "₭ 210M", month: "₭ 930M", quarter: "₭ 2.79B", year: "₭ 11.16B" },
    growth: { week: "+9.6%", month: "+12.1%", quarter: "+10.7%", year: "+16.3%" }, companies: 11,
    txs: [
      { ref: "CON-2026-0144", company: "ລາວ ມາຍນິ່ງ ກໍ",  mineral: "1,200 ກ. ໄຊຍະບູລີ", amount: "₭ 84M",  date: "08/04", status: "paid",    risk: "low",    score: 14 },
      { ref: "CON-2026-0141", company: "ອາຊຽນ ມິນເນີລ",   mineral: "3,800 ກ. ຫຼວງພະ",   amount: "₭ 126M", date: "07/04", status: "pending", risk: "medium", score: 44 },
      { ref: "CON-2026-0138", company: "Pacific Minerals", mineral: "950 ກ. ຄຳມ່ວນ",     amount: "₭ 38M",  date: "05/04", status: "paid",    risk: "low",    score: 19 },
      { ref: "CON-2026-0135", company: "ວິລາວັນ ຣີຊອດ",   mineral: "500 ກ. ວຽງຈັນ",     amount: "₭ 22M",  date: "04/04", status: "overdue", risk: "high",   score: 79 },
    ],
  },
  fines: {
    descLo: "AI ກວດພົບຜິດລະບຽບ ແລະ ໂຄຕ້າເກີນ", descEn: "AI-detected anomalies & regulatory violations",
    noteLo: "🤖 AI ກວດຈັບ 94.2%", noteEn: "🤖 AI detection rate: 94.2%",
    amounts: { week: "₭ 32M", month: "₭ 145M", quarter: "₭ 435M", year: "₭ 1.74B" },
    growth: { week: "-4.2%", month: "-8.5%", quarter: "-6.1%", year: "-2.3%" }, companies: 7,
    txs: [
      { ref: "FIN-2026-0088", company: "ວິລາວັນ ຣີຊອດ",   mineral: "ຂຸດເກີນ 34%",      amount: "₭ 22M", date: "07/04", status: "pending", risk: "high",   score: 91 },
      { ref: "FIN-2026-0085", company: "ບໍ່ທອງ ລາວ",      mineral: "ຂາດເອກະສານຂົນ",  amount: "₭ 8M",  date: "06/04", status: "paid",    risk: "medium", score: 58 },
      { ref: "FIN-2026-0081", company: "ອາຊຽນ ມິນເນີລ",   mineral: "ລາຍງານຊ້າ",       amount: "₭ 14M", date: "05/04", status: "overdue", risk: "high",   score: 86 },
    ],
  },
};

const STATUS_CFG: Record<TxStatus, { lo: string; en: string; color: string; bg: string }> = {
  paid:    { lo: "ຊຳລະ",    en: "Paid",    color: "#059669", bg: "rgba(5,150,105,0.12)"  },
  pending: { lo: "ລໍຖ້າ",   en: "Pending", color: "#f59e0b", bg: "rgba(245,158,11,0.12)" },
  overdue: { lo: "ເກີນກຳ",  en: "Overdue", color: "#dc2626", bg: "rgba(220,38,38,0.12)"  },
};
const RISK_CFG: Record<RiskLevel, { color: string; bg: string }> = {
  low:    { color: "#059669", bg: "rgba(5,150,105,0.1)"   },
  medium: { color: "#d97706", bg: "rgba(217,119,6,0.1)"   },
  high:   { color: "#dc2626", bg: "rgba(220,38,38,0.1)"   },
};

const VALID_TAB_IDS: TabId[] = ["customs", "tax", "royalty", "fees", "concession", "fines"];

// Date-range / period presets for the period filter chip. Each key is a real
// window the backend understands (threaded through `useRevenueDetail({period})`
// and every <XxxTabContent period={period} />), so picking one actually
// re-queries the data — not just a pill re-color.
const PERIOD_OPTS: { id: PeriodKey; lo: string; en: string }[] = [
  { id: "week",    lo: "ອາທິດນີ້",   en: "This week" },
  { id: "month",   lo: "ເດືອນນີ້",   en: "This month" },
  { id: "quarter", lo: "ໄຕມາດນີ້",  en: "This quarter" },
  { id: "year",    lo: "ປີນີ້",      en: "This year" },
];

const periodLabel = (id: PeriodKey, lo: boolean): string => {
  const opt = PERIOD_OPTS.find((o) => o.id === id);
  return opt ? (lo ? opt.lo : opt.en) : id;
};

// Per-tab heading shown above the search box. Title follows the
// "ພາບລວມ{category}" pattern; description gives a one-line plain-language
// summary of what each revenue stream covers.
const TAB_HEADER: Record<
  TabId,
  {
    icon: keyof typeof Ionicons.glyphMap;
    titleLo: string;
    titleEn: string;
    descLo: string;
    descEn: string;
  }
> = {
  customs: {
    icon: "cash-outline",
    titleLo: "ພາບລວມພາສີ",
    titleEn: "Customs Overview",
    descLo: "ພາສີສົ່ງອອກ ແລະ ນຳເຂົ້າ",
    descEn: "Export & import duties",
  },
  tax: {
    icon: "calculator-outline",
    titleLo: "ພາບລວມອາກອນ",
    titleEn: "Tax Overview",
    descLo: "ອາກອນກຳໄລ ແລະ VAT",
    descEn: "Profit tax & VAT",
  },
  royalty: {
    icon: "diamond-outline",
    titleLo: "ພາບລວມຄ່າຊັບພະຍາກອນ",
    titleEn: "Royalty Overview",
    descLo: "ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
    descEn: "Mineral royalty payments",
  },
  fees: {
    icon: "receipt-outline",
    titleLo: "ພາບລວມຄ່າທຳນຽມ & ບໍລິການ",
    titleEn: "Fees & Services Overview",
    descLo: "ຄ່າທຳນຽມ ແລະ ບໍລິການ",
    descEn: "Fees & service charges",
  },
  concession: {
    icon: "map-outline",
    titleLo: "ພາບລວມສຳປະທານ",
    titleEn: "Concession Overview",
    descLo: "ຄ່າສຳປະທານ ແລະ ສິດຂຸດຄົ້ນ",
    descEn: "Concession fees & rights",
  },
  fines: {
    icon: "warning-outline",
    titleLo: "ພາບລວມຄ່າປັບໃໝ & ອື່ນໆ",
    titleEn: "Fines & Others Overview",
    descLo: "ຄ່າປັບໃໝ ແລະ ລາຍຮັບອື່ນໆ",
    descEn: "Fines & misc revenue",
  },
};

export default function OfficerRevenue() {
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { unreadCount } = useNotifications();
  const lo = language === "lo";
  const { width } = useWindowDimensions();
  const compactHeader = width < 560;

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };
  const [period, setPeriod] = useState<PeriodKey>("month");
  // Which filter picker sheet is open (null = closed). Currently just the
  // period / date-range picker.
  const [periodSheet, setPeriodSheet] = useState(false);

  // Optional `tab` query param — set when user lands here from the
  // Overview category cards. Falls back to "customs" on direct navigation.
  const params = useLocalSearchParams<{ tab?: string }>();
  const initialTab: TabId =
    params.tab && (VALID_TAB_IDS as string[]).includes(params.tab)
      ? (params.tab as TabId)
      : "customs";
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);

  // Sync `activeTab` with incoming param changes — handles the case where
  // the user is already on this screen (e.g. via tab bar) and taps another
  // category card on the Overview, which re-pushes with a new `tab` value.
  useEffect(() => {
    if (params.tab && (VALID_TAB_IDS as string[]).includes(params.tab) && params.tab !== activeTab) {
      setActiveTab(params.tab as TabId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.tab]);

  const tab = TABS.find(t => t.id === activeTab)!;
  const staticData = TAB_DATA[activeTab];

  // Real revenue from /api/dashboard/revenue-detail. Empty API result stays
  // empty instead of showing fabricated transactions.
  const { data: remote } = useRevenueDetail({ category: activeTab as RevenueCategory, period });
  const data = useMemo(() => {
    if (!remote) {
      return {
        ...staticData,
        amounts: { ...staticData.amounts, [period]: "₭ 0" },
        growth: { ...staticData.growth, [period]: "0%" },
        companies: 0,
        txs: [],
      };
    }
    return {
      ...staticData,
      amounts: { ...staticData.amounts, [period]: remote.amount_short ?? "₭ 0" },
      growth: { ...staticData.growth, [period]: remote.growth ?? "0%" },
      companies: remote.companies_count ?? 0,
      txs: (remote.recent_transactions && remote.recent_transactions.length > 0)
        ? remote.recent_transactions.map((tx) => ({
            ref: tx.ref,
            company: tx.company_name,
            mineral: tx.detail,
            amount: tx.amount_short,
            date: tx.date,
            status: tx.status === "paid" ? "paid" as const : tx.status === "overdue" ? "overdue" as const : "pending" as const,
            risk: tx.risk,
            score: tx.risk_score,
          }))
        : [],
    };
  }, [remote, staticData, period]);
  const isUp = data.growth[period].startsWith("+");

  return (
    <GradientBackground>
      <View style={[styles.header, { paddingTop: insets.top + webTop + 16 }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{lo ? "ລາຍຮັບ" : "Revenue"}</Text>
          </View>

          {/* Compact BCEL rate + notification button — exchange rate sits to
              the LEFT of the bell so the officer can glance at it without
              scrolling. Tapping the rate refreshes; tapping the bell opens
              notifications. */}
          <View style={styles.headerActions}>
            {!compactHeader && <BcelRateWidget compact accentColor={PRIMARY} />}

            <Pressable
              onPress={() => { haptic(); router.push("/notifications"); }}
              hitSlop={6}
              style={({ pressed }) => [
                styles.notifBtn,
                {
                  backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)",
                  borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.12)",
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Ionicons name="notifications-outline" size={22} color={colors.text} />
              {unreadCount > 0 && (
                <View style={[styles.notifBadge, { borderColor: isDark ? "#0b0e1a" : "#ffffff" }]}>
                  <Text style={styles.notifBadgeText}>
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>

        {compactHeader && (
          <View style={styles.mobileRateRow}>
            <BcelRateWidget compact accentColor={PRIMARY} />
          </View>
        )}
      </View>

      {/* Segmented control — single rounded container wrapping all tabs.
          Active tab fills with the brand color of that tab; inactives sit
          transparent inside the shared surface. The container itself
          provides the box + border affordance. */}
      <View style={styles.tabBarOuter}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.tabBarInner, { flexDirection: "row" }]}
          style={[
            styles.tabBarContainer,
            {
              backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
              borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)",
            },
          ]}
        >
          {TABS.map(t => {
            const active = t.id === activeTab;
            return (
              <Pressable
                key={t.id}
                onPress={() => setActiveTab(t.id)}
                style={({ pressed }) => [
                  styles.tabChip,
                  active ? { backgroundColor: t.color } : null,
                  pressed && !active ? { opacity: 0.6 } : null,
                ]}
              >
                <Ionicons
                  name={t.icon}
                  size={15}
                  color={active ? "#ffffff" : colors.textMuted}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabChipTxt,
                    {
                      color: active ? "#ffffff" : colors.textMuted,
                      fontWeight: active ? "700" : "500",
                    },
                  ]}
                >
                  {lo ? t.lo : t.en}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: 120, paddingHorizontal: H_PAD, paddingTop: 12 }} showsVerticalScrollIndicator={false}>
        {/* Per-tab heading — icon + title + description on the left, period
            filter chip on the right. Icon and copy swap with `activeTab`;
            the period chip is shared across tabs. */}
        <View style={styles.tabHeaderRow}>
          <View
            style={[
              styles.tabHeaderIcon,
              { backgroundColor: tab.color + "1A" },
            ]}
          >
            <Ionicons name={TAB_HEADER[activeTab].icon} size={18} color={tab.color} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.tabHeaderTitle, { color: colors.text }]}>
              {lo ? TAB_HEADER[activeTab].titleLo : TAB_HEADER[activeTab].titleEn}
            </Text>
            <Text style={[styles.tabHeaderDesc, { color: colors.textMuted }]}>
              {lo ? TAB_HEADER[activeTab].descLo : TAB_HEADER[activeTab].descEn}
            </Text>
          </View>
          <Pressable
            onPress={() => { haptic(); setPeriodSheet(true); }}
            style={({ pressed }) => [
              styles.periodChip,
              {
                backgroundColor: isDark ? "rgba(255,255,255,0.08)" : tab.color + "10",
                borderColor: isDark ? "rgba(255,255,255,0.12)" : tab.color + "30",
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Ionicons name="calendar-outline" size={14} color={tab.color} />
            <Text style={[styles.periodChipTxt, { color: colors.text }]} numberOfLines={1}>
              {periodLabel(period, lo)}
            </Text>
            <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
          </Pressable>
        </View>

        {activeTab === "customs" ? (
          <CustomsTabContent period={period} />
        ) : activeTab === "tax" ? (
          <TaxTabContent period={period} />
        ) : activeTab === "royalty" ? (
          <RoyaltyTabContent period={period} />
        ) : activeTab === "fees" ? (
          <FeesTabContent period={period} />
        ) : activeTab === "concession" ? (
          <ConcessionTabContent period={period} />
        ) : activeTab === "fines" ? (
          <FinesTabContent period={period} />
        ) : (
          <>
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
              <Text style={styles.heroAmount}>{data.amounts[period]}</Text>
              <View style={styles.heroFooter}>
                <View style={[styles.growthBadge, { backgroundColor: isUp ? "rgba(16,185,129,0.25)" : "rgba(239,68,68,0.25)" }]}>
                  <Ionicons name={isUp ? "trending-up" : "trending-down"} size={12} color={isUp ? "#34d399" : "#f87171"} />
                  <Text style={[styles.growthTxt, { color: isUp ? "#34d399" : "#f87171" }]}>{data.growth[period]}</Text>
                </View>
                <Text style={styles.heroComp}>{data.companies} {lo ? "ບໍລິສັດ" : "companies"}</Text>
              </View>
              {data.noteLo && (
                <View style={styles.noteBar}>
                  <Text style={styles.noteTxt}>{lo ? data.noteLo : data.noteEn}</Text>
                </View>
              )}
            </LinearGradient>

            <View style={styles.sectionRow}>
              <View style={[styles.dot, { backgroundColor: tab.color }]} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>{lo ? "ລາຍການທຸລະກຳ" : "Transactions"}</Text>
              <View style={[styles.badge, { backgroundColor: tab.color + "20" }]}>
                <Text style={[styles.badgeTxt, { color: tab.color }]}>{data.txs.length}</Text>
              </View>
            </View>

            <GlassCard style={styles.txCard}>
              {data.txs.map((tx, i) => {
                const sc = STATUS_CFG[tx.status];
                const rc = RISK_CFG[tx.risk];
                return (
                  <View key={tx.ref} style={[
                    styles.txItem,
                    i < data.txs.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
                    tx.risk === "high" && { borderLeftWidth: 3, borderLeftColor: "#dc2626", paddingLeft: 13 },
                  ]}>
                    <View style={styles.txTopRow}>
                      <Text style={[styles.txRef, { color: colors.textMuted }]}>{tx.ref}</Text>
                      <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
                        <Text style={[styles.statusTxt, { color: sc.color }]}>{lo ? sc.lo : sc.en}</Text>
                      </View>
                    </View>
                    <Text style={[styles.txCompany, { color: colors.text }]}>{tx.company}</Text>
                    <Text style={[styles.txMineral, { color: colors.textMuted }]}>{tx.mineral}</Text>
                    <View style={styles.txBtmRow}>
                      <Text style={[styles.txAmount, { color: tab.color }]}>{formatNumber(tx.amount)}</Text>
                      <Text style={[styles.txDate, { color: colors.textMuted }]}>{tx.date}</Text>
                      <View style={[styles.riskBadge, { backgroundColor: rc.bg }]}>
                        <Text style={[styles.riskTxt, { color: rc.color }]}>AI {tx.score}</Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </GlassCard>
          </>
        )}
      </ScrollView>

      {/* Period / date-range picker sheet. Selecting an option sets `period`,
          which flows into useRevenueDetail + every <XxxTabContent> and
          re-queries the backend for that window. */}
      <Modal
        visible={periodSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setPeriodSheet(false)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setPeriodSheet(false)} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: isDark ? "#0f172a" : "#ffffff", paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }]} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>
            {lo ? "ເລືອກຊ່ວງເວລາ" : "Select Period"}
          </Text>
          {PERIOD_OPTS.map((opt) => {
            const selected = period === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => { haptic(); setPeriod(opt.id); setPeriodSheet(false); }}
                style={({ pressed }) => [
                  styles.sheetRow,
                  {
                    borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                    backgroundColor: selected
                      ? tab.color + "12"
                      : pressed
                        ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)")
                        : "transparent",
                  },
                ]}
              >
                <Text style={[styles.sheetRowText, { color: selected ? tab.color : colors.text }]}>
                  {lo ? opt.lo : opt.en}
                </Text>
                {selected && <Ionicons name="checkmark" size={18} color={tab.color} />}
              </Pressable>
            );
          })}
        </View>
      </Modal>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: H_PAD, paddingBottom: 8 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  // Right-side cluster: compact BCEL pill + notification bell.
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  mobileRateRow: { flexDirection: "row", marginTop: 8, alignSelf: "flex-start" },
  // Notification button in the page header — same shape as the requests
  // page button so the visual language stays consistent across screens.
  notifBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  notifBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#ef4444",
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  notifBadgeText: { color: "#ffffff", fontSize: 10, fontWeight: "800" },
  headerLabel: { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 2 },
  headerTitle: { fontSize: 25, fontWeight: "800", marginTop: 2 },
  periodRow: { flexDirection: "row", gap: 4 },
  periodBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  periodTxt: { fontSize: 11, fontWeight: "600" },
  tabBar: { flexGrow: 0 },
  // Outer wrapper — gives the segmented control horizontal margins so the
  // shared container doesn't bleed to screen edges.
  // Per-tab heading row above the search section. Icon left, title +
  // description right. Icon swatch tints to the active tab's brand color.
  tabHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 14,
    paddingHorizontal: 2,
  },
  tabHeaderIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tabHeaderTitle: { fontSize: 16, fontWeight: "800" },
  tabHeaderDesc: { fontSize: 10, marginTop: 3, lineHeight: 14 },

  // Period / date-range filter chip (right side of the tab header row).
  periodChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  periodChipTxt: { fontSize: 12, fontWeight: "700" },

  // Bottom-sheet picker (period filter).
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

  // Search section — now sits INSIDE the body ScrollView (scrolls away as
  // user reads). The ScrollView's contentContainerStyle provides the
  // screen-edge horizontal padding, so the wrap only owns vertical spacing.
  searchSectionWrap: { paddingBottom: 12 },
  searchSection: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  searchHeaderRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  searchHeaderIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  searchHeaderTitle: { fontSize: 14, fontWeight: "700" },
  searchHeaderSub: { fontSize: 11, marginTop: 1 },
  searchControlsRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  searchInputBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 12, padding: 0 },
  searchFilterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
  },
  searchFilterChipTxt: { fontSize: 11, fontWeight: "700" },

  tabBarOuter: { paddingHorizontal: H_PAD, paddingBottom: 8 },
  // The shared rounded container that holds every tab. Border + 12px radius
  // give the whole group a single visual unit ("ก่อง").
  tabBarContainer: {
    borderRadius: 12,
    borderWidth: 1,
    flexGrow: 0,
  },
  // Inner padding so child tabs don't touch the container's border.
  tabBarInner: {
    paddingHorizontal: 3,
    paddingVertical: 3,
    gap: 3,
    flexDirection: "row",
    alignItems: "center",
  },
  // Each tab is a rounded pill INSIDE the container. No border — the outer
  // container owns the border. Active tab fills with brand color; inactive
  // is transparent so only the container shows behind it.
  tabChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    maxWidth: 140,
  },
  tabChipTxt: { fontSize: 11, flexShrink: 1 },
  scroll: { flex: 1 },
  heroCard: { borderRadius: 20, padding: 20, marginBottom: 20 },
  heroRow: { flexDirection: "row", alignItems: "flex-start", gap: 14, marginBottom: 14 },
  heroIconBox: { width: 52, height: 52, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  heroTabName: { fontSize: 20, fontWeight: "800", color: "#fff", marginBottom: 3 },
  heroDesc: { fontSize: 12, color: "rgba(255,255,255,0.75)", lineHeight: 16 },
  heroAmount: { fontSize: 36, fontWeight: "900", color: "#fff", marginBottom: 10 },
  heroFooter: { flexDirection: "row", alignItems: "center", gap: 12 },
  growthBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  growthTxt: { fontSize: 12, fontWeight: "700" },
  heroComp: { fontSize: 12, color: "rgba(255,255,255,0.7)" },
  noteBar: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.2)" },
  noteTxt: { fontSize: 12, color: "rgba(255,255,255,0.85)", fontWeight: "600" },
  sectionRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  sectionTitle: { flex: 1, fontSize: 16, fontWeight: "700" },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  badgeTxt: { fontSize: 12, fontWeight: "700" },
  txCard: { padding: 0, overflow: "hidden" },
  txItem: { paddingHorizontal: 16, paddingVertical: 13 },
  txTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 3 },
  txRef: { fontSize: 11, fontWeight: "500" },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  statusTxt: { fontSize: 11, fontWeight: "600" },
  txCompany: { fontSize: 15, fontWeight: "700", marginBottom: 2 },
  txMineral: { fontSize: 12, marginBottom: 7 },
  txBtmRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  txAmount: { fontSize: 15, fontWeight: "800", flex: 1 },
  txDate: { fontSize: 11 },
  riskBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  riskTxt: { fontSize: 11, fontWeight: "700" },
});

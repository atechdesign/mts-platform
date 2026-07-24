import React, { useState, useEffect, useRef } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Modal,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  withSequence,
  FadeIn,
  SlideInDown,
  Easing,
  interpolate,
} from "react-native-reanimated";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import { router } from "expo-router";
import Colors from "@/constants/colors";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest, HttpError } from "@/lib/query-client";
import { useFeedback } from "@/lib/feedback-context";

const PRIMARY = Colors.primary;
const { width: SCREEN_WIDTH } = Dimensions.get("window");

// Map a row from /api/wallet/pending to the local PendingBill shape.
function mapBillingNotice(b: any): PendingBill {
  // Backend returns `dueDate`, `kind`, `title`, `titleEn`, `amount`, `refId`.
  const dueStr = b.dueDate || b.due_date || "";
  const due = dueStr ? new Date(dueStr) : null;
  const now = Date.now();
  let urgency: UrgencyLevel = "upcoming";
  if (due && !Number.isNaN(due.getTime())) {
    const diffDays = Math.floor((due.getTime() - now) / 86400000);
    if (diffDays < 0) urgency = "overdue";
    else if (diffDays <= 7) urgency = "due_soon";
  }
  const kind = String(b.kind || b.type || "").toLowerCase();
  // Backend `kind` enum (wallet_pending_bills.kind): royalty | permit | customs
  // | service_fee | fine | other. Keep the singular `fine` in sync with the DB;
  // the `fines`/`fees`/`concession`/`tax`/`transport` keys cover legacy/other
  // callers. Unknown kinds fall through to the document-text/PRIMARY defaults.
  const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
    customs: "boat", tax: "receipt", royalty: "diamond", fees: "document-text",
    concession: "ribbon", fine: "warning", fines: "warning", permit: "document-text",
    service_fee: "card", transport: "car", other: "document-text",
  };
  const colorMap: Record<string, string> = {
    customs: "#2563eb", tax: "#0f766e", royalty: "#059669",
    fees: "#d97706", concession: "#0891b2", fine: "#dc2626", fines: "#dc2626",
    permit: "#3b82f6", service_fee: "#0891b2", transport: "#0ea5e9", other: PRIMARY,
  };
  const amt = Number(b.amount ?? b.amount_lak ?? 0);
  return {
    id: String(b.id),
    title: b.title || b.type || "ໃບແຈ້ງຊຳລະ",
    titleEn: b.titleEn || b.type || "Billing Notice",
    ref: b.refId ? `#${b.refId}` : `#${b.id}`,
    amount: amt,
    dueDate: dueStr,
    dueDateFormatted: due && !Number.isNaN(due.getTime()) ? `${String(due.getUTCDate()).padStart(2, "0")}/${String(due.getUTCMonth() + 1).padStart(2, "0")}/${due.getUTCFullYear()}` : "—",
    category: b.kind || b.type || "",
    categoryEn: b.kind || b.type || "",
    icon: iconMap[kind] || "document-text",
    color: colorMap[kind] || PRIMARY,
    urgency,
    breakdown: [{ label: b.title || b.kind || "", labelEn: b.titleEn || b.kind || "", amount: amt }],
    description: b.company_name || "",
    descriptionEn: b.company_name || "",
  };
}

type UrgencyLevel = "overdue" | "due_soon" | "upcoming";

interface PendingBill {
  id: string;
  title: string;
  titleEn: string;
  ref: string;
  amount: number;
  dueDate: string;
  dueDateFormatted: string;
  category: string;
  categoryEn: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  urgency: UrgencyLevel;
  breakdown: { label: string; labelEn: string; amount: number }[];
  description: string;
  descriptionEn: string;
}

const URGENCY_CONFIG = {
  overdue: { color: "#ef4444", bgColor: "rgba(239,68,68,0.08)", borderColor: "rgba(239,68,68,0.2)", label: "ເກີນກຳນົດ", labelEn: "Overdue", icon: "alert-circle" as keyof typeof Ionicons.glyphMap },
  due_soon: { color: "#f59e0b", bgColor: "rgba(245,158,11,0.08)", borderColor: "rgba(245,158,11,0.2)", label: "ໃກ້ກຳນົດ", labelEn: "Due Soon", icon: "time" as keyof typeof Ionicons.glyphMap },
  upcoming: { color: "#6b7280", bgColor: "rgba(107,114,128,0.06)", borderColor: "rgba(107,114,128,0.12)", label: "ກຳລັງຈະມາ", labelEn: "Upcoming", icon: "calendar-outline" as keyof typeof Ionicons.glyphMap },
};

function AnimatedBillCard({
  bill,
  index,
  isDark,
  colors,
  language,
  onPress,
}: {
  bill: PendingBill;
  index: number;
  isDark: boolean;
  colors: any;
  language: string;
  onPress: () => void;
}) {
  const urgencyConf = URGENCY_CONFIG[bill.urgency];
  const cardScale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  return (
    <Animated.View
      entering={FadeIn.delay(150 + index * 80).duration(400)}
      style={animStyle}
    >
      <Pressable
        onPressIn={() => { cardScale.value = withSpring(0.97); }}
        onPressOut={() => { cardScale.value = withSpring(1); }}
        onPress={onPress}
      >
        <GlassCard style={[s.billCard, { borderLeftWidth: 4, borderLeftColor: urgencyConf.color }]}>
          <View style={s.billCardInner}>
            <View style={[s.billIcon, { backgroundColor: bill.color + "12" }]}>
              <Ionicons name={bill.icon} size={22} color={bill.color} />
            </View>
            <View style={s.billContent}>
              <View style={s.billTitleRow}>
                <Text style={[s.billTitle, { color: colors.text }]} numberOfLines={1}>
                  {language === "lo" ? bill.title : bill.titleEn}
                </Text>
                <View style={[s.urgencyBadge, { backgroundColor: urgencyConf.bgColor, borderColor: urgencyConf.borderColor, borderWidth: 1 }]}>
                  <Ionicons name={urgencyConf.icon} size={10} color={urgencyConf.color} />
                  <Text style={[s.urgencyText, { color: urgencyConf.color }]}>
                    {language === "lo" ? urgencyConf.label : urgencyConf.labelEn}
                  </Text>
                </View>
              </View>
              <Text style={[s.billRef, { color: colors.textMuted }]}>{bill.ref}</Text>
              <View style={s.billBottomRow}>
                <View style={s.billDueRow}>
                  <Ionicons name="calendar-outline" size={12} color={colors.textMuted} />
                  <Text style={[s.billDueText, { color: colors.textMuted }]}>
                    {language === "lo" ? "ກຳນົດ:" : "Due:"} {bill.dueDateFormatted}
                  </Text>
                </View>
                <Text style={[s.billAmount, { color: urgencyConf.color }]}>
                  ₭ {bill.amount.toLocaleString()}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} style={{ marginLeft: 4 }} />
          </View>
        </GlassCard>
      </Pressable>
    </Animated.View>
  );
}

export default function WalletPendingScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast, confirm } = useFeedback();

  const [walletBalance, setWalletBalance] = useState(0);
  const [selectedBill, setSelectedBill] = useState<PendingBill | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [successLabel, setSuccessLabel] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"wallet" | "bcel" | "ldb">("wallet");

  const successScale = useSharedValue(0);
  const successCheck = useSharedValue(0);

  const successAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: successScale.value }],
    opacity: interpolate(successScale.value, [0, 0.5, 1], [0, 0.8, 1]),
  }));

  const checkAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: successCheck.value }],
  }));

  // Real pending bills from /api/wallet/pending. Real data only — an empty
  // response renders the "No Pending Bills" empty-state below.
  const { data: billingRaw } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/wallet/pending"],
    enabled: !!user,
    refetchInterval: 30_000,
  });
  const { data: walletRaw } = useQuery<{ balance: number }>({
    queryKey: ["/api/wallet/balance"],
    enabled: !!user,
    refetchInterval: 30_000,
  });
  useEffect(() => {
    if (typeof walletRaw?.balance === "number") setWalletBalance(walletRaw.balance);
  }, [walletRaw?.balance]);
  const realBills = React.useMemo(() => {
    const rows = Array.isArray(billingRaw) ? billingRaw : (billingRaw?.data ?? []);
    return rows.filter(b => (b.status ?? "pending") !== "paid").map(mapBillingNotice);
  }, [billingRaw]);
  const sourceBills = realBills;

  const activeBills = sourceBills;
  const totalPendingAmount = activeBills.reduce((sum, b) => sum + b.amount, 0);
  const overdueBills = activeBills.filter(b => b.urgency === "overdue");
  const dueSoonBills = activeBills.filter(b => b.urgency === "due_soon");
  const upcomingBills = activeBills.filter(b => b.urgency === "upcoming");

  const triggerSuccess = (label: string) => {
    setSuccessLabel(label);
    setShowSuccess(true);
    successScale.value = 0;
    successCheck.value = 0;
    successScale.value = withSpring(1, { damping: 12 });
    successCheck.value = withDelay(300, withSpring(1, { damping: 10 }));
    setTimeout(() => {
      successScale.value = withTiming(0, { duration: 200 });
      setTimeout(() => setShowSuccess(false), 250);
    }, 1800);
  };

  // Pay one bill against mts-api. Backend handles balance debit + bill status
  // atomically (see POST /api/wallet/pending/:id/pay). We just invalidate the
  // pending + balance queries so TanStack Query refetches the truth.
  const handlePayBill = async (bill: PendingBill) => {
    const numericBillId = Number(bill.id);
    const isRealBill = Number.isFinite(numericBillId) && realBills.some(b => b.id === bill.id);

    if (paymentMethod === "wallet" && isRealBill) {
      try {
        await apiRequest("POST", `/api/wallet/pending/${numericBillId}/pay`, {});
        if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        // Refetch the truth: pending list (this bill disappears) and balance.
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["/api/wallet/pending"] }),
          queryClient.invalidateQueries({ queryKey: ["/api/wallet/balance"] }),
        ]);
        setShowDetail(false);
        setSelectedBill(null);
        triggerSuccess(language === "lo" ? bill.title : bill.titleEn);
      } catch (err) {
        const isInsufficient =
          err instanceof HttpError && err.status === 409 && /INSUFFICIENT_BALANCE/i.test(err.body);
        if (isInsufficient) {
          toast(
            language === "lo" ? "ຍອດເງິນບໍ່ພໍ — ກະລຸນາເຕີມເງິນກ່ອນ" : "Insufficient balance — please top up first",
            "error",
          );
        } else {
          toast(
            language === "lo"
              ? `ຊຳລະບໍ່ສຳເລັດ: ${err instanceof Error ? err.message : String(err)}`
              : `Payment failed: ${err instanceof Error ? err.message : String(err)}`,
            "error",
          );
        }
      }
      return;
    }

    toast(
      language === "lo" ? "ບໍ່ພົບໃບບິນນີ້ໃນລະບົບ" : "This bill is not available in the backend.",
      "error",
    );
  };

  const handlePayAll = async () => {
    if (activeBills.length === 0) return;
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // Web-safe confirm (native alert dialogs never render on Expo web, so the pay
    // action was previously unreachable there).
    const ok = await confirm({
      title: language === "lo" ? "ຊຳລະທັງໝົດ" : "Pay All Bills",
      message:
        language === "lo"
          ? `ຊຳລະ ₭${totalPendingAmount.toLocaleString()} ສຳລັບ ${activeBills.length} ໃບບິນ?`
          : `Pay ₭${totalPendingAmount.toLocaleString()} for ${activeBills.length} bills?`,
      confirmLabel: language === "lo" ? "ຊຳລະ" : "Pay All",
      cancelLabel: language === "lo" ? "ຍົກເລີກ" : "Cancel",
      destructive: true,
    });
    if (!ok) return;

    // Real bills: hit the backend one-by-one so each pay-attempt gets a
    // server-validated balance check + atomic debit. Failures don't abort the
    // loop — we count successes and surface a summary so the user knows what to
    // retry.
    const realToPay = activeBills.filter(b => realBills.some(r => r.id === b.id));
    let paidCount = 0;
    let firstError: unknown = null;

    for (const bill of realToPay) {
      const numericBillId = Number(bill.id);
      if (!Number.isFinite(numericBillId)) continue;
      try {
        await apiRequest("POST", `/api/wallet/pending/${numericBillId}/pay`, {});
        paidCount++;
      } catch (err) {
        if (!firstError) firstError = err;
        // Stop on insufficient balance — no point hammering further.
        if (err instanceof HttpError && err.status === 409 && /INSUFFICIENT_BALANCE/i.test(err.body)) {
          break;
        }
      }
    }

    if (realToPay.length > 0) {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["/api/wallet/pending"] }),
        queryClient.invalidateQueries({ queryKey: ["/api/wallet/balance"] }),
      ]);
    }

    if (paidCount === 0 && firstError) {
      const isInsufficient =
        firstError instanceof HttpError && firstError.status === 409 &&
        /INSUFFICIENT_BALANCE/i.test(firstError.body);
      toast(
        isInsufficient
          ? (language === "lo" ? "ຍອດເງິນບໍ່ພໍ — ກະລຸນາເຕີມເງິນກ່ອນ" : "Insufficient balance — please top up first")
          : (language === "lo"
              ? `ຊຳລະບໍ່ສຳເລັດ: ${firstError instanceof Error ? firstError.message : String(firstError)}`
              : `Payment failed: ${firstError instanceof Error ? firstError.message : String(firstError)}`),
        "error",
      );
      return;
    }

    if (paidCount < realToPay.length) {
      // Partial success — some bills went through, some didn't.
      toast(
        language === "lo"
          ? `ຊຳລະສຳເລັດ ${paidCount}/${realToPay.length} ໃບບິນ — ບາງໃບບໍ່ສຳເລັດ`
          : `Paid ${paidCount}/${realToPay.length} bills — some failed`,
        "warning",
      );
      return;
    }

    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    triggerSuccess(language === "lo" ? "ຊຳລະທັງໝົດສຳເລັດ" : "All Bills Paid");
  };

  const paymentMethods = [
    { key: "wallet" as const, label: "Wallet", sublabel: `₭${walletBalance.toLocaleString()}`, icon: "wallet" as keyof typeof Ionicons.glyphMap, color: PRIMARY },
    { key: "bcel" as const, label: "BCEL One", sublabel: "ທະນາຄານ", icon: "phone-portrait" as keyof typeof Ionicons.glyphMap, color: "#1a73e8" },
    { key: "ldb" as const, label: "LDB", sublabel: "ທະນາຄານ", icon: "card" as keyof typeof Ionicons.glyphMap, color: "#e6520a" },
  ];

  return (
    <GradientBackground>
      <View style={[s.header, { paddingTop: insets.top + webTopInset + 8 }]}>
        <Pressable style={[s.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[s.headerTitle, { color: colors.text }]}>{language === "lo" ? "ລໍຖ້າຊຳລະ" : "Pending Bills"}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeIn.duration(500)}>
          <GlassCard style={s.summaryCard}>
            <View style={s.summaryTop}>
              <View style={[s.summaryIconWrap, { backgroundColor: isDark ? "rgba(239,68,68,0.15)" : "rgba(239,68,68,0.08)" }]}>
                <Ionicons name="receipt-outline" size={24} color="#ef4444" />
              </View>
              <View style={s.summaryTextWrap}>
                <Text style={[s.summaryLabel, { color: colors.textMuted }]}>
                  {language === "lo" ? "ຍອດລວມລໍຖ້າຊຳລະ" : "Total Pending Amount"}
                </Text>
                <Text style={[s.summaryAmount, { color: colors.text }]}>
                  ₭ {totalPendingAmount.toLocaleString()}
                </Text>
              </View>
            </View>

            <View style={[s.summaryDivider, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]} />

            <View style={s.summaryStats}>
              <View style={s.statItem}>
                <View style={[s.statDot, { backgroundColor: "#ef4444" }]} />
                <Text style={[s.statValue, { color: "#ef4444" }]}>{overdueBills.length}</Text>
                <Text style={[s.statLabel, { color: colors.textMuted }]}>
                  {language === "lo" ? "ເກີນກຳນົດ" : "Overdue"}
                </Text>
              </View>
              <View style={[s.statDivider, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]} />
              <View style={s.statItem}>
                <View style={[s.statDot, { backgroundColor: "#f59e0b" }]} />
                <Text style={[s.statValue, { color: "#f59e0b" }]}>{dueSoonBills.length}</Text>
                <Text style={[s.statLabel, { color: colors.textMuted }]}>
                  {language === "lo" ? "ໃກ້ກຳນົດ" : "Due Soon"}
                </Text>
              </View>
              <View style={[s.statDivider, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]} />
              <View style={s.statItem}>
                <View style={[s.statDot, { backgroundColor: "#6b7280" }]} />
                <Text style={[s.statValue, { color: "#6b7280" }]}>{upcomingBills.length}</Text>
                <Text style={[s.statLabel, { color: colors.textMuted }]}>
                  {language === "lo" ? "ກຳລັງຈະມາ" : "Upcoming"}
                </Text>
              </View>
            </View>

            {activeBills.length > 0 && (
              <Pressable style={s.payAllBtn} onPress={handlePayAll}>
                <Ionicons name="wallet" size={18} color="#fff" />
                <Text style={s.payAllText}>
                  {language === "lo" ? "ຊຳລະທັງໝົດ" : "Pay All"} ({activeBills.length})
                </Text>
              </Pressable>
            )}
          </GlassCard>
        </Animated.View>

        {overdueBills.length > 0 && (
          <View style={s.sectionWrap}>
            <View style={s.sectionHeader}>
              <View style={[s.sectionDot, { backgroundColor: "#ef4444" }]} />
              <Text style={[s.sectionTitle, { color: "#ef4444" }]}>
                {language === "lo" ? "ເກີນກຳນົດ" : "Overdue"}
              </Text>
              <Text style={[s.sectionCount, { color: colors.textMuted }]}>({overdueBills.length})</Text>
            </View>
            {overdueBills.map((bill, i) => (
              <AnimatedBillCard
                key={bill.id}
                bill={bill}
                index={i}
                isDark={isDark}
                colors={colors}
                language={language}
                onPress={() => {
                  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedBill(bill);
                  setPaymentMethod("wallet");
                  setShowDetail(true);
                }}
              />
            ))}
          </View>
        )}

        {dueSoonBills.length > 0 && (
          <View style={s.sectionWrap}>
            <View style={s.sectionHeader}>
              <View style={[s.sectionDot, { backgroundColor: "#f59e0b" }]} />
              <Text style={[s.sectionTitle, { color: "#f59e0b" }]}>
                {language === "lo" ? "ໃກ້ກຳນົດ" : "Due Soon"}
              </Text>
              <Text style={[s.sectionCount, { color: colors.textMuted }]}>({dueSoonBills.length})</Text>
            </View>
            {dueSoonBills.map((bill, i) => (
              <AnimatedBillCard
                key={bill.id}
                bill={bill}
                index={i + overdueBills.length}
                isDark={isDark}
                colors={colors}
                language={language}
                onPress={() => {
                  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedBill(bill);
                  setPaymentMethod("wallet");
                  setShowDetail(true);
                }}
              />
            ))}
          </View>
        )}

        {upcomingBills.length > 0 && (
          <View style={s.sectionWrap}>
            <View style={s.sectionHeader}>
              <View style={[s.sectionDot, { backgroundColor: "#6b7280" }]} />
              <Text style={[s.sectionTitle, { color: "#6b7280" }]}>
                {language === "lo" ? "ກຳລັງຈະມາ" : "Upcoming"}
              </Text>
              <Text style={[s.sectionCount, { color: colors.textMuted }]}>({upcomingBills.length})</Text>
            </View>
            {upcomingBills.map((bill, i) => (
              <AnimatedBillCard
                key={bill.id}
                bill={bill}
                index={i + overdueBills.length + dueSoonBills.length}
                isDark={isDark}
                colors={colors}
                language={language}
                onPress={() => {
                  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setSelectedBill(bill);
                  setPaymentMethod("wallet");
                  setShowDetail(true);
                }}
              />
            ))}
          </View>
        )}

        {activeBills.length === 0 && (
          <View style={s.emptyState}>
            <View style={[s.emptyIcon, { backgroundColor: isDark ? "rgba(16,185,129,0.12)" : "rgba(16,185,129,0.08)" }]}>
              <Ionicons name="checkmark-circle" size={40} color="#10b981" />
            </View>
            <Text style={[s.emptyTitle, { color: colors.text }]}>
              {language === "lo" ? "ບໍ່ມີໃບບິນລໍຖ້າ" : "No Pending Bills"}
            </Text>
            <Text style={[s.emptyDesc, { color: colors.textMuted }]}>
              {language === "lo" ? "ທ່ານໄດ້ຊຳລະໃບບິນທັງໝົດແລ້ວ" : "You're all caught up!"}
            </Text>
          </View>
        )}
      </ScrollView>

      <Modal visible={showDetail} transparent animationType="slide" onRequestClose={() => setShowDetail(false)}>
        <View style={s.modalOverlay}>
          <Pressable style={s.modalBackdrop} onPress={() => setShowDetail(false)} />
          <View style={[s.modalContent, { backgroundColor: isDark ? "#060f20" : "#fff", paddingBottom: Math.max(insets.bottom, 20) }]}>
            <View style={[s.modalHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.12)" }]} />

            {selectedBill && (() => {
              const urgencyConf = URGENCY_CONFIG[selectedBill.urgency];
              return (
                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: Dimensions.get("window").height * 0.7 }}>
                  <View style={s.modalHeaderRow}>
                    <View style={[s.modalIcon, { backgroundColor: selectedBill.color + "12" }]}>
                      <Ionicons name={selectedBill.icon} size={28} color={selectedBill.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.modalTitle, { color: isDark ? "#e2e8f0" : "#1e293b" }]}>
                        {language === "lo" ? selectedBill.title : selectedBill.titleEn}
                      </Text>
                      <Text style={[s.modalRef, { color: isDark ? "#4a5578" : "#94a3b8" }]}>{selectedBill.ref}</Text>
                    </View>
                    <Pressable onPress={() => setShowDetail(false)}>
                      <Ionicons name="close" size={24} color={isDark ? "#4a5578" : "#94a3b8"} />
                    </Pressable>
                  </View>

                  <View style={[s.modalUrgencyBanner, { backgroundColor: urgencyConf.bgColor, borderColor: urgencyConf.borderColor, borderWidth: 1 }]}>
                    <Ionicons name={urgencyConf.icon} size={16} color={urgencyConf.color} />
                    <Text style={[s.modalUrgencyText, { color: urgencyConf.color }]}>
                      {language === "lo" ? urgencyConf.label : urgencyConf.labelEn} — {language === "lo" ? "ກຳນົດ:" : "Due:"} {selectedBill.dueDateFormatted}
                    </Text>
                  </View>

                  <Text style={[s.modalDesc, { color: isDark ? "#8b9cc7" : "#64748b" }]}>
                    {language === "lo" ? selectedBill.description : selectedBill.descriptionEn}
                  </Text>

                  <View style={[s.breakdownCard, { backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)", borderColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }]}>
                    <Text style={[s.breakdownTitle, { color: isDark ? "#e2e8f0" : "#1e293b" }]}>
                      {language === "lo" ? "ລາຍລະອຽດ" : "Breakdown"}
                    </Text>
                    {selectedBill.breakdown.map((item, i) => (
                      <View key={i} style={[s.breakdownRow, i < selectedBill.breakdown.length - 1 && { borderBottomWidth: 1, borderBottomColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }]}>
                        <Text style={[s.breakdownLabel, { color: isDark ? "#8b9cc7" : "#64748b" }]}>
                          {language === "lo" ? item.label : item.labelEn}
                        </Text>
                        <Text style={[s.breakdownAmount, { color: isDark ? "#e2e8f0" : "#1e293b" }]}>
                          ₭ {item.amount.toLocaleString()}
                        </Text>
                      </View>
                    ))}
                    <View style={[s.breakdownTotalRow, { borderTopColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)" }]}>
                      <Text style={[s.breakdownTotalLabel, { color: isDark ? "#e2e8f0" : "#1e293b" }]}>
                        {language === "lo" ? "ລວມ" : "Total"}
                      </Text>
                      <Text style={[s.breakdownTotalAmount, { color: urgencyConf.color }]}>
                        ₭ {selectedBill.amount.toLocaleString()}
                      </Text>
                    </View>
                  </View>

                  <Text style={[s.payMethodLabel, { color: isDark ? "#e2e8f0" : "#1e293b" }]}>
                    {language === "lo" ? "ວິທີຊຳລະ" : "Payment Method"}
                  </Text>
                  <View style={s.payMethodList}>
                    {paymentMethods.map((method) => (
                      <Pressable
                        key={method.key}
                        style={[
                          s.payMethodCard,
                          {
                            backgroundColor: paymentMethod === method.key
                              ? (isDark ? "rgba(0,53,189,0.15)" : "rgba(0,53,189,0.06)")
                              : (isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)"),
                            borderColor: paymentMethod === method.key ? PRIMARY : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)"),
                          },
                        ]}
                        onPress={() => setPaymentMethod(method.key)}
                      >
                        <View style={[s.payMethodIcon, { backgroundColor: method.color + "12" }]}>
                          <Ionicons name={method.icon} size={18} color={method.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[s.payMethodName, { color: isDark ? "#e2e8f0" : "#1e293b" }]}>{method.label}</Text>
                          <Text style={[s.payMethodSub, { color: isDark ? "#4a5578" : "#94a3b8" }]}>{method.sublabel}</Text>
                        </View>
                        <View style={[s.radioOuter, { borderColor: paymentMethod === method.key ? PRIMARY : (isDark ? "#4a5578" : "#94a3b8") }]}>
                          {paymentMethod === method.key && <View style={[s.radioInner, { backgroundColor: PRIMARY }]} />}
                        </View>
                      </Pressable>
                    ))}
                  </View>

                  <Pressable
                    style={[s.payBtn, { backgroundColor: urgencyConf.color === "#6b7280" ? PRIMARY : urgencyConf.color }]}
                    onPress={() => handlePayBill(selectedBill)}
                  >
                    <Ionicons name="shield-checkmark" size={20} color="#fff" />
                    <Text style={s.payBtnText}>
                      {language === "lo" ? "ຊຳລະ" : "Pay"} ₭ {selectedBill.amount.toLocaleString()}
                    </Text>
                  </Pressable>
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>

      {showSuccess && (
        <View style={s.successOverlay}>
          <Animated.View style={[s.successContent, { backgroundColor: isDark ? colors.modalBg : "#fff" }, successAnimStyle]}>
            <Animated.View style={[s.successCircle, checkAnimStyle]}>
              <Ionicons name="checkmark-circle" size={64} color="#10b981" />
            </Animated.View>
            <Text style={s.successTitle}>
              {language === "lo" ? "ສຳເລັດ!" : "Success!"}
            </Text>
            <Text style={[s.successSub, { color: colors.textSecondary }]}>{successLabel}</Text>
          </Animated.View>
        </View>
      )}
    </GradientBackground>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12, gap: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: "700" as const, textAlign: "center" },

  summaryCard: { padding: 20, marginBottom: 20 },
  summaryTop: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16 },
  summaryIconWrap: { width: 50, height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  summaryTextWrap: { flex: 1 },
  summaryLabel: { fontSize: 12, marginBottom: 2 },
  summaryAmount: { fontSize: 28, fontWeight: "800" as const },
  summaryDivider: { height: 1, marginBottom: 14 },
  summaryStats: { flexDirection: "row", alignItems: "center", justifyContent: "space-around", marginBottom: 18 },
  statItem: { alignItems: "center", gap: 2 },
  statDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 2 },
  statValue: { fontSize: 20, fontWeight: "700" as const },
  statLabel: { fontSize: 10 },
  statDivider: { width: 1, height: 36 },
  payAllBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: PRIMARY, paddingVertical: 14, borderRadius: 14 },
  payAllText: { fontSize: 15, fontWeight: "700" as const, color: "#fff" },

  sectionWrap: { marginBottom: 12 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10, paddingLeft: 4 },
  sectionDot: { width: 8, height: 8, borderRadius: 4 },
  sectionTitle: { fontSize: 14, fontWeight: "700" as const },
  sectionCount: { fontSize: 12 },

  billCard: { padding: 0, marginBottom: 8, overflow: "hidden" as const },
  billCardInner: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
  billIcon: { width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  billContent: { flex: 1, gap: 3 },
  billTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  billTitle: { fontSize: 14, fontWeight: "600" as const, flex: 1 },
  urgencyBadge: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  urgencyText: { fontSize: 9, fontWeight: "700" as const },
  billRef: { fontSize: 11 },
  billBottomRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2 },
  billDueRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  billDueText: { fontSize: 11 },
  billAmount: { fontSize: 15, fontWeight: "700" as const },

  emptyState: { alignItems: "center" as const, paddingTop: 60, gap: 8 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  emptyTitle: { fontSize: 18, fontWeight: "700" as const },
  emptyDesc: { fontSize: 13 },

  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.5)" },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10, maxHeight: "85%" },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  modalHeaderRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 14 },
  modalIcon: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  modalTitle: { fontSize: 18, fontWeight: "700" as const },
  modalRef: { fontSize: 12, marginTop: 2 },
  modalUrgencyBanner: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 12, marginBottom: 12 },
  modalUrgencyText: { fontSize: 13, fontWeight: "600" as const },
  modalDesc: { fontSize: 13, lineHeight: 20, marginBottom: 16 },

  breakdownCard: { borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 20 },
  breakdownTitle: { fontSize: 14, fontWeight: "700" as const, marginBottom: 12 },
  breakdownRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 10 },
  breakdownLabel: { fontSize: 13 },
  breakdownAmount: { fontSize: 13, fontWeight: "600" as const },
  breakdownTotalRow: { flexDirection: "row", justifyContent: "space-between", paddingTop: 12, borderTopWidth: 1.5, marginTop: 4 },
  breakdownTotalLabel: { fontSize: 15, fontWeight: "700" as const },
  breakdownTotalAmount: { fontSize: 17, fontWeight: "800" as const },

  payMethodLabel: { fontSize: 14, fontWeight: "700" as const, marginBottom: 10 },
  payMethodList: { gap: 8, marginBottom: 20 },
  payMethodCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1.5 },
  payMethodIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  payMethodName: { fontSize: 14, fontWeight: "600" as const },
  payMethodSub: { fontSize: 11, marginTop: 1 },
  radioOuter: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioInner: { width: 10, height: 10, borderRadius: 5 },

  payBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 16, borderRadius: 14, marginBottom: 8 },
  payBtnText: { fontSize: 16, fontWeight: "700" as const, color: "#fff" },

  successOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center", zIndex: 999 },
  successContent: { alignItems: "center", backgroundColor: "#fff", padding: 40, borderRadius: 24, width: SCREEN_WIDTH * 0.75 },
  successCircle: { marginBottom: 16 },
  successTitle: { fontSize: 22, fontWeight: "800" as const, color: "#10b981", marginBottom: 6 },
  successSub: { fontSize: 14, color: "#64748b", textAlign: "center" },
});

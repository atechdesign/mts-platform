import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  TextInput,
  ActivityIndicator,
  Modal,
  Dimensions,
  Share,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import * as Clipboard from "expo-clipboard";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiRequest } from "@/lib/query-client";
import { useFeedback } from "@/lib/feedback-context";
import { useWalletBalance, useWalletTopupMutation } from "@/lib/use-wallet";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { QRCodeDisplay } from "@/components/QRCodeDisplay";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import { router, useFocusEffect } from "expo-router";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;
const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface TopupEntry {
  type: string;
  amount: number;
  date: string;
  label?: string;
  method?: string;
}

interface PaymentMethod {
  id: string;
  name: string;
  desc: string;
  descLo: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bgColor: string;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  { id: "bcel", name: "BCEL One", desc: "BCEL Mobile Banking", descLo: "ທະນາຄານການຄ້າ", icon: "phone-portrait-outline", color: "#1B5E20", bgColor: "rgba(27,94,32,0.08)" },
  { id: "ldb", name: "LDB", desc: "Lao Development Bank", descLo: "ທະນາຄານພັດທະນາລາວ", icon: "business-outline", color: "#0D47A1", bgColor: "rgba(13,71,161,0.08)" },
  { id: "jdb", name: "JDB", desc: "Joint Development Bank", descLo: "ທະນາຄານຮ່ວມພັດທະນາ", icon: "wallet-outline", color: "#E65100", bgColor: "rgba(230,81,0,0.08)" },
  { id: "card", name: "UnionPay / Visa", desc: "International Card", descLo: "ບັດສາກົນ", icon: "card-outline", color: "#4A148C", bgColor: "rgba(74,20,140,0.08)" },
];

const TOPUP_PRESETS = [
  { amount: 50000, label: "50K" },
  { amount: 100000, label: "100K" },
  { amount: 200000, label: "200K" },
  { amount: 500000, label: "500K" },
  { amount: 1000000, label: "1M" },
  { amount: 5000000, label: "5M" },
];

type TopupMode = "topup" | "receive";

function PresetButton({ preset, isDark, isSelected, onPress }: { preset: typeof TOPUP_PRESETS[0]; isDark: boolean; isSelected: boolean; onPress: () => void }) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[s.presetWrap, animStyle]}>
      <Pressable
        onPressIn={() => { scale.value = withSpring(0.93, { damping: 15 }); }}
        onPressOut={() => { scale.value = withSpring(1, { damping: 15 }); }}
        onPress={onPress}
        style={[
          s.presetCard,
          {
            backgroundColor: isSelected
              ? PRIMARY
              : isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.85)",
            borderColor: isSelected
              ? PRIMARY
              : isDark ? "rgba(255,255,255,0.08)" : "rgba(0,53,189,0.08)",
          },
        ]}
      >
        <Text style={[s.presetLabel, { color: isSelected ? "#fff" : PRIMARY }]}>{preset.label}</Text>
        <Text style={[s.presetSub, { color: isSelected ? "rgba(255,255,255,0.7)" : isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)" }]}>
          {preset.amount.toLocaleString()} ₭
        </Text>
      </Pressable>
    </Animated.View>
  );
}

function PaymentMethodCard({ method, selected, isDark, colors, onPress }: { method: PaymentMethod; selected: boolean; isDark: boolean; colors: any; onPress: () => void }) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <Pressable
        onPressIn={() => { scale.value = withSpring(0.96, { damping: 15 }); }}
        onPressOut={() => { scale.value = withSpring(1, { damping: 15 }); }}
        onPress={onPress}
        style={[
          s.methodCard,
          {
            backgroundColor: selected
              ? (isDark ? "rgba(0,53,189,0.2)" : "rgba(0,53,189,0.06)")
              : (isDark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.7)"),
            borderColor: selected ? PRIMARY : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)"),
            borderWidth: selected ? 1.5 : 1,
          },
        ]}
      >
        <View style={[s.methodIconWrap, { backgroundColor: method.bgColor }]}>
          <Ionicons name={method.icon} size={22} color={method.color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.methodName, { color: colors.text }]}>{method.name}</Text>
          <Text style={[s.methodDesc, { color: colors.textMuted }]}>{method.desc}</Text>
        </View>
        <View style={[s.radioOuter, { borderColor: selected ? PRIMARY : (isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.15)") }]}>
          {selected && <View style={[s.radioInner, { backgroundColor: PRIMARY }]} />}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export default function WalletTopupScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { toast } = useFeedback();
  const { user } = useAuth();

  const [mode, setMode] = useState<TopupMode>("topup");
  const { data: walletAccount, refetch: refetchBalance } = useWalletBalance();
  const topupMutation = useWalletTopupMutation();
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletLoading, setWalletLoading] = useState(true);

  // API balance is the source of truth — when it loads, sync into local state
  // so the existing optimistic-update logic still works during the topup flow.
  useEffect(() => {
    if (walletAccount) {
      // Coerce defensively — the balance flows straight into
      // formatCurrency(...).toLocaleString(), so an undefined/NaN balance from
      // a partial/drifted payload would crash the whole screen (ErrorBoundary).
      const bal = Number(walletAccount.balance);
      setWalletBalance(Number.isFinite(bal) ? bal : 0);
      setWalletLoading(false);
    }
  }, [walletAccount]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [topupAmount, setTopupAmount] = useState("");
  const [topupProcessing, setTopupProcessing] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<string>("bcel");
  const [walletHistory, setWalletHistory] = useState<TopupEntry[]>([]);
  const [recentTopups, setRecentTopups] = useState<TopupEntry[]>([]);
  const [lastTopupAmount, setLastTopupAmount] = useState(0);
  const [qrRequestAmount, setQrRequestAmount] = useState("");

  const inputRef = useRef<TextInput>(null);

  const WALLET_KEY = `wallet_${user?.id || "guest"}`;
  const HISTORY_KEY = `wallet_history_${user?.id || "guest"}`;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const bal = await AsyncStorage.getItem(WALLET_KEY);
        if (!cancelled && bal !== null) setWalletBalance(parseFloat(bal));
        const hist = await AsyncStorage.getItem(HISTORY_KEY);
        if (!cancelled && hist) {
          const parsed: TopupEntry[] = JSON.parse(hist);
          setWalletHistory(parsed);
          setRecentTopups(parsed.filter(h => h.type === "topup").slice(0, 5));
        }
      } catch {}
      if (!cancelled) setWalletLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  // Reset transient modal state whenever the screen loses focus so navigating
  // back doesn't pop a stale confirmation/success dialog.
  useFocusEffect(
    useCallback(() => {
      return () => {
        setShowConfirmModal(false);
        setShowSuccessModal(false);
        setTopupProcessing(false);
      };
    }, [])
  );

  const saveWallet = useCallback(async (newBal: number, entry: TopupEntry) => {
    const newHistory = [entry, ...walletHistory].slice(0, 50);
    setWalletBalance(newBal);
    setWalletHistory(newHistory);
    setRecentTopups(newHistory.filter(h => h.type === "topup").slice(0, 5));
    await AsyncStorage.setItem(WALLET_KEY, newBal.toString());
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(newHistory));
  }, [walletHistory, WALLET_KEY, HISTORY_KEY]);

  const formatCurrency = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  const handlePresetPress = (amount: number) => {
    setTopupAmount(amount.toString());
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const openConfirmModal = () => {
    const amt = parseFloat(topupAmount);
    if (!amt || amt <= 0) {
      toast(language === "lo" ? "ກະລຸນາປ້ອນຈຳນວນເງິນ" : "Please enter a valid amount", "warning");
      return;
    }
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowConfirmModal(true);
  };

  const handleTopup = async () => {
    const amt = parseFloat(topupAmount);
    if (!amt || amt <= 0) return;

    setTopupProcessing(true);
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const methodObj = PAYMENT_METHODS.find(m => m.id === selectedMethod);

    // Backend is the source of truth — persist only after server confirms.
    // On failure we surface an alert and let the next refetch reconcile state.
    try {
      const result = await topupMutation.mutateAsync({
        amount: amt,
        source: methodObj?.id || selectedMethod,
      });
      // Coerce the server balance before it reaches .toString()/.toLocaleString()
      // — a malformed/missing balance would otherwise throw here and get caught
      // as a "top-up failed" even though the server already committed the topup.
      const newBalance = Number(result.balance);
      const safeBalance = Number.isFinite(newBalance) ? newBalance : walletBalance + amt;
      await saveWallet(safeBalance, {
        type: "topup",
        amount: amt,
        date: new Date().toISOString(),
        method: methodObj?.name || "BCEL One",
      });
      refetchBalance();
      setLastTopupAmount(amt);
      setTopupProcessing(false);
      setShowConfirmModal(false);

      setTimeout(() => {
        setShowSuccessModal(true);
        if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }, 300);
    } catch {
      setTopupProcessing(false);
      setShowConfirmModal(false);
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      toast(
        language === "lo"
          ? "ເຕີມເງິນລົ້ມເຫລວ — ກະລຸນາລອງໃໝ່ອີກຄັ້ງ"
          : "Top-up failed — please try again.",
        "error",
      );
    }
  };

  const closeSuccess = () => {
    setShowSuccessModal(false);
    setTopupAmount("");
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return language === "lo" ? "ຫາກໍ" : "Just now";
    if (diffMins < 60) return language === "lo" ? `${diffMins} ນາທີກ່ອນ` : `${diffMins}m ago`;
    if (diffHours < 24) return language === "lo" ? `${diffHours} ຊົ່ວໂມງກ່ອນ` : `${diffHours}h ago`;
    if (diffDays < 7) return language === "lo" ? `${diffDays} ວັນກ່ອນ` : `${diffDays}d ago`;
    return d.toLocaleDateString();
  };

  const selectedMethodObj = PAYMENT_METHODS.find(m => m.id === selectedMethod);

  const userName = [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() || user?.phone || user?.email || "User";
  const userPhone = user?.phone || "+856 20 xxxx xxxx";
  const walletId = `PWK-${(user?.id || "guest").toString().slice(0, 8).toUpperCase()}`;

  const qrData = JSON.stringify({
    type: "public_work_wallet",
    walletId,
    name: userName,
    phone: userPhone,
    amount: qrRequestAmount ? parseFloat(qrRequestAmount) : undefined,
  });

  const handleShareQR = async () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const amtText = qrRequestAmount && parseFloat(qrRequestAmount) > 0
        ? ` - ₭${formatCurrency(parseFloat(qrRequestAmount))}`
        : "";
      await Share.share({
        message: language === "lo"
          ? `ສະແກນ QR ເພື່ອເຕີມເງິນໃຫ້ ${userName}${amtText}\nWallet ID: ${walletId}`
          : `Scan QR to top up ${userName}'s wallet${amtText}\nWallet ID: ${walletId}`,
      });
    } catch {}
  };

  return (
    <GradientBackground>
      <View style={[s.header, { paddingTop: insets.top + webTopInset + 8 }]}>
        <Pressable
          style={[s.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]}
          onPress={() => router.back()}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={language === "lo" ? "ກັບຄືນ" : "Back"}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[s.headerTitle, { color: colors.text }]}>
          {language === "lo" ? "ເຕີມເງິນ" : "Top Up"}
        </Text>
        <Pressable
          style={[s.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]}
          onPress={() => router.push("/wallet-history")}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={language === "lo" ? "ປະຫວັດການເຕີມເງິນ" : "Top-up history"}
        >
          <Ionicons name="time-outline" size={20} color={colors.text} />
        </Pressable>
      </View>

      <View style={s.modeTabRow}>
        <Pressable
          style={[
            s.modeTab,
            mode === "topup" && { backgroundColor: PRIMARY },
            mode !== "topup" && {
              backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.65)",
              borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
              borderWidth: 1,
            },
          ]}
          onPress={() => {
            setMode("topup");
            if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }}
        >
          <Ionicons name="card-outline" size={18} color={mode === "topup" ? "#fff" : colors.textSecondary} />
          <Text style={[s.modeTabText, { color: mode === "topup" ? "#fff" : colors.textSecondary }]}>
            {language === "lo" ? "ເຕີມເງິນ" : "Top Up"}
          </Text>
        </Pressable>
        <Pressable
          style={[
            s.modeTab,
            mode === "receive" && { backgroundColor: PRIMARY },
            mode !== "receive" && {
              backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.65)",
              borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
              borderWidth: 1,
            },
          ]}
          onPress={() => {
            setMode("receive");
            if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }}
        >
          <Ionicons name="qr-code-outline" size={18} color={mode === "receive" ? "#fff" : colors.textSecondary} />
          <Text style={[s.modeTabText, { color: mode === "receive" ? "#fff" : colors.textSecondary }]}>
            {language === "lo" ? "ຮັບເງິນ (QR)" : "Receive (QR)"}
          </Text>
        </Pressable>
      </View>

      {mode === "topup" ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <LinearGradient
            colors={isDark ? ["#0d2147", "#0a1832", "#071228"] : [PRIMARY, "#1a4fd6", "#2563eb"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={s.balanceCard}
          >
            <View style={s.balanceCardInner}>
              <View style={s.balanceRow}>
                <View>
                  <Text style={s.balanceLabel}>
                    {language === "lo" ? "ຍອດເງິນຄົງເຫຼືອ" : "Available Balance"}
                  </Text>
                  {walletLoading ? (
                    <ActivityIndicator color="#fff" size="small" style={{ marginTop: 8 }} />
                  ) : (
                    <Text style={s.balanceAmount}>₭ {formatCurrency(walletBalance)}</Text>
                  )}
                </View>
                <View style={s.balanceIconWrap}>
                  <Ionicons name="wallet" size={28} color="rgba(255,255,255,0.9)" />
                </View>
              </View>
              <View style={s.balanceDivider} />
              <View style={s.balanceFooter}>
                <View style={s.balanceFooterItem}>
                  <Ionicons name="shield-checkmark" size={14} color="rgba(255,255,255,0.6)" />
                  <Text style={s.balanceFooterText}>
                    {language === "lo" ? "ປອດໄພ" : "Secured"}
                  </Text>
                </View>
                <View style={s.balanceFooterItem}>
                  <Ionicons name="flash" size={14} color="rgba(255,255,255,0.6)" />
                  <Text style={s.balanceFooterText}>
                    {language === "lo" ? "ເຕີມທັນທີ" : "Instant"}
                  </Text>
                </View>
              </View>
            </View>
            <View style={s.balanceDecor1} />
            <View style={s.balanceDecor2} />
          </LinearGradient>

          <View style={s.sectionHeader}>
            <Text style={[s.sectionTitle, { color: colors.text }]}>
              {language === "lo" ? "ເລືອກຈຳນວນ" : "Select Amount"}
            </Text>
          </View>

          <View style={s.presetsGrid}>
            {TOPUP_PRESETS.map((preset) => (
              <PresetButton
                key={preset.amount}
                preset={preset}
                isDark={isDark}
                isSelected={topupAmount === preset.amount.toString()}
                onPress={() => handlePresetPress(preset.amount)}
              />
            ))}
          </View>

          <View style={[s.customInputWrap, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.8)", borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,53,189,0.1)" }]}>
            <View style={s.customInputRow}>
              <Text style={[s.currencySymbol, { color: isDark ? "rgba(255,255,255,0.3)" : "rgba(0,0,0,0.3)" }]}>₭</Text>
              <TextInput
                ref={inputRef}
                style={[s.customInput, { color: colors.text }]}
                value={topupAmount}
                onChangeText={setTopupAmount}
                keyboardType="numeric"
                placeholder={language === "lo" ? "ປ້ອນຈຳນວນເອງ" : "Enter amount"}
                placeholderTextColor={colors.textMuted}
              />
              {topupAmount.length > 0 && (
                <Pressable onPress={() => setTopupAmount("")} style={s.clearBtn}>
                  <Ionicons name="close-circle" size={20} color={colors.textMuted} />
                </Pressable>
              )}
            </View>
            {topupAmount.length > 0 && parseFloat(topupAmount) > 0 && (
              <Text style={[s.amountPreview, { color: colors.textMuted }]}>
                {formatCurrency(parseFloat(topupAmount) || 0)} LAK
              </Text>
            )}
          </View>

          <View style={s.sectionHeader}>
            <Text style={[s.sectionTitle, { color: colors.text }]}>
              {language === "lo" ? "ວິທີການຊຳລະ" : "Payment Method"}
            </Text>
          </View>

          <View style={s.methodsGrid}>
            {PAYMENT_METHODS.map((method) => (
              <PaymentMethodCard
                key={method.id}
                method={method}
                selected={selectedMethod === method.id}
                isDark={isDark}
                colors={colors}
                onPress={() => {
                  setSelectedMethod(method.id);
                  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }}
              />
            ))}
          </View>

          <Pressable
            style={({ pressed }) => [
              s.topupButton,
              pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
              (!topupAmount || parseFloat(topupAmount) <= 0) && { opacity: 0.5 },
            ]}
            onPress={openConfirmModal}
            disabled={!topupAmount || parseFloat(topupAmount) <= 0}
            accessibilityRole="button"
            accessibilityLabel={language === "lo" ? "ດຳເນີນການເຕີມເງິນ" : "Continue top-up"}
            accessibilityState={{ disabled: !topupAmount || parseFloat(topupAmount) <= 0 }}
          >
            <LinearGradient
              colors={[PRIMARY, "#1a4fd6"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={s.topupButtonGradient}
            >
              <Ionicons name="add-circle" size={22} color="#fff" />
              <Text style={s.topupButtonText}>
                {language === "lo" ? "ເຕີມເງິນ" : "Top Up Now"}
              </Text>
              {topupAmount && parseFloat(topupAmount) > 0 && (
                <Text style={s.topupButtonAmount}>
                  ₭ {formatCurrency(parseFloat(topupAmount))}
                </Text>
              )}
            </LinearGradient>
          </Pressable>

          {recentTopups.length > 0 && (
            <>
              <View style={[s.sectionHeader, { marginTop: 28 }]}>
                <Text style={[s.sectionTitle, { color: colors.text }]}>
                  {language === "lo" ? "ເຕີມເງິນຫຼ້າສຸດ" : "Recent Top-ups"}
                </Text>
                <Text style={[s.sectionCount, { color: colors.textMuted }]}>
                  {recentTopups.length}
                </Text>
              </View>

              <View style={[s.recentList, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.7)", borderColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]}>
                {recentTopups.map((entry, i) => (
                  <View
                    key={entry.date + i}
                    style={[
                      s.recentItem,
                      i < recentTopups.length - 1 && { borderBottomWidth: 1, borderBottomColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)" },
                    ]}
                  >
                    <View style={[s.recentIconWrap, { backgroundColor: "rgba(16,185,129,0.1)" }]}>
                      <Ionicons name="arrow-down" size={16} color="#10b981" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.recentAmount, { color: colors.text }]}>
                        +₭ {formatCurrency(entry.amount)}
                      </Text>
                      <Text style={[s.recentMeta, { color: colors.textMuted }]}>
                        {entry.method || "BCEL One"} · {formatDate(entry.date)}
                      </Text>
                    </View>
                    <View style={[s.recentBadge, { backgroundColor: "rgba(16,185,129,0.1)" }]}>
                      <Ionicons name="checkmark" size={12} color="#10b981" />
                    </View>
                  </View>
                ))}
              </View>
            </>
          )}
        </ScrollView>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              s.qrCard,
              {
                backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#fff",
                borderColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)",
              },
            ]}
          >
            <View style={s.qrUserInfo}>
              <View style={[s.qrAvatar, { backgroundColor: PRIMARY + "14" }]}>
                <Text style={[s.qrAvatarText, { color: PRIMARY }]}>
                  {userName.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.qrUserName, { color: colors.text }]} numberOfLines={1}>
                  {userName}
                </Text>
                <Text style={[s.qrWalletId, { color: colors.textMuted }]}>
                  {walletId}
                </Text>
              </View>
            </View>

            <View style={s.qrCodeWrap}>
              <View style={[s.qrCodeBg, { backgroundColor: "#fff" }]}>
                <QRCodeDisplay
                  value={qrData}
                  size={Math.min(SCREEN_WIDTH - 140, 200)}
                  color={PRIMARY}
                  backgroundColor="#fff"
                />
              </View>
            </View>

            <Text style={[s.qrHintText, { color: colors.textMuted }]}>
              {language === "lo"
                ? "ສະແກນ QR Code ນີ້ເພື່ອເຕີມເງິນໃຫ້ກະເປົາຂອງທ່ານ"
                : "Scan this QR Code to top up your wallet"}
            </Text>

            {qrRequestAmount && parseFloat(qrRequestAmount) > 0 && (
              <View style={[s.qrAmountBadge, { backgroundColor: PRIMARY + "10" }]}>
                <Ionicons name="cash-outline" size={16} color={PRIMARY} />
                <Text style={[s.qrAmountBadgeText, { color: PRIMARY }]}>
                  {language === "lo" ? "ຂໍເຕີມ" : "Request"}: ₭{formatCurrency(parseFloat(qrRequestAmount))}
                </Text>
              </View>
            )}
          </View>

          <View style={s.sectionHeader}>
            <Text style={[s.sectionTitle, { color: colors.text }]}>
              {language === "lo" ? "ກຳນົດຈຳນວນ (ບໍ່ບັງຄັບ)" : "Set Amount (Optional)"}
            </Text>
          </View>

          <View style={[s.customInputWrap, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.8)", borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,53,189,0.1)" }]}>
            <View style={s.customInputRow}>
              <Text style={[s.currencySymbol, { color: isDark ? "rgba(255,255,255,0.3)" : "rgba(0,0,0,0.3)" }]}>₭</Text>
              <TextInput
                style={[s.customInput, { color: colors.text }]}
                value={qrRequestAmount}
                onChangeText={setQrRequestAmount}
                keyboardType="numeric"
                placeholder={language === "lo" ? "ປ້ອນຈຳນວນທີ່ຕ້ອງການ" : "Enter requested amount"}
                placeholderTextColor={colors.textMuted}
              />
              {qrRequestAmount.length > 0 && (
                <Pressable onPress={() => setQrRequestAmount("")} style={s.clearBtn}>
                  <Ionicons name="close-circle" size={20} color={colors.textMuted} />
                </Pressable>
              )}
            </View>
          </View>

          <View style={s.qrActionsRow}>
            <Pressable
              style={({ pressed }) => [
                s.qrActionBtn,
                {
                  backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)",
                  borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                },
                pressed && { opacity: 0.7 },
              ]}
              onPress={handleShareQR}
            >
              <Ionicons name="share-outline" size={22} color={PRIMARY} />
              <Text style={[s.qrActionText, { color: colors.text }]}>
                {language === "lo" ? "ແບ່ງປັນ" : "Share"}
              </Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                s.qrActionBtn,
                {
                  backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)",
                  borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                },
                pressed && { opacity: 0.7 },
              ]}
              onPress={async () => {
                await Clipboard.setStringAsync(walletId);
                if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                toast(
                  language === "lo" ? `ຄັດລອກ Wallet ID ແລ້ວ: ${walletId}` : `Wallet ID copied: ${walletId}`,
                  "success",
                );
              }}
            >
              <Ionicons name="copy-outline" size={22} color={PRIMARY} />
              <Text style={[s.qrActionText, { color: colors.text }]}>
                {language === "lo" ? "ຄັດລອກ ID" : "Copy ID"}
              </Text>
            </Pressable>
          </View>

          <View style={s.qrInfoSection}>
            <Text style={[s.sectionTitle, { color: colors.text, marginBottom: 12 }]}>
              {language === "lo" ? "ວິທີໃຊ້ QR Code" : "How to use QR Code"}
            </Text>
            {[
              {
                icon: "qr-code-outline" as keyof typeof Ionicons.glyphMap,
                text: language === "lo"
                  ? "ສະແດງ QR Code ໃຫ້ຜູ້ຈ່າຍ"
                  : "Show your QR Code to the payer",
              },
              {
                icon: "scan-outline" as keyof typeof Ionicons.glyphMap,
                text: language === "lo"
                  ? "ຜູ້ຈ່າຍສະແກນ QR ດ້ວຍແອັບ"
                  : "Payer scans QR with their app",
              },
              {
                icon: "checkmark-circle-outline" as keyof typeof Ionicons.glyphMap,
                text: language === "lo"
                  ? "ເງິນຈະເຂົ້າກະເປົາຂອງທ່ານ"
                  : "Money is deposited to your wallet",
              },
            ].map((step, i) => (
              <View
                key={i}
                style={[
                  s.qrInfoItem,
                  {
                    backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.7)",
                    borderColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                  },
                ]}
              >
                <View style={[s.qrInfoStepNum, { backgroundColor: PRIMARY + "12" }]}>
                  <Text style={[s.qrInfoStepText, { color: PRIMARY }]}>{i + 1}</Text>
                </View>
                <Ionicons name={step.icon} size={20} color={PRIMARY} />
                <Text style={[s.qrInfoText, { color: colors.text }]}>
                  {step.text}
                </Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      <Modal
        visible={showConfirmModal}
        transparent
        animationType="fade"
        onRequestClose={() => !topupProcessing && setShowConfirmModal(false)}
      >
        <Pressable
          style={s.modalOverlay}
          onPress={() => !topupProcessing && setShowConfirmModal(false)}
        >
          <Pressable
            style={[s.modalContent, { backgroundColor: isDark ? "rgba(15,25,50,0.98)" : "rgba(255,255,255,0.98)", borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}
            onPress={() => {}}
          >
            <View style={[s.confirmIconWrap, { backgroundColor: "rgba(0,53,189,0.08)" }]}>
              <Ionicons name="wallet" size={32} color={PRIMARY} />
            </View>

            <Text style={[s.confirmTitle, { color: colors.text }]}>
              {language === "lo" ? "ຢືນຢັນການເຕີມເງິນ" : "Confirm Top Up"}
            </Text>

            <View style={[s.confirmAmountBox, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,53,189,0.04)", borderColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)" }]}>
              <Text style={[s.confirmAmountLabel, { color: colors.textMuted }]}>
                {language === "lo" ? "ຈຳນວນເງິນ" : "Amount"}
              </Text>
              <Text style={[s.confirmAmountValue, { color: colors.text }]}>
                ₭ {formatCurrency(parseFloat(topupAmount) || 0)}
              </Text>
            </View>

            <View style={s.confirmDetails}>
              <View style={s.confirmDetailRow}>
                <Text style={[s.confirmDetailLabel, { color: colors.textMuted }]}>
                  {language === "lo" ? "ວິທີຊຳລະ" : "Payment Method"}
                </Text>
                <View style={s.confirmDetailValue}>
                  <Ionicons name={selectedMethodObj?.icon || "card-outline"} size={16} color={selectedMethodObj?.color || PRIMARY} />
                  <Text style={[s.confirmDetailText, { color: colors.text }]}>
                    {selectedMethodObj?.name || "BCEL One"}
                  </Text>
                </View>
              </View>
              <View style={[s.confirmDetailDivider, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)" }]} />
              <View style={s.confirmDetailRow}>
                <Text style={[s.confirmDetailLabel, { color: colors.textMuted }]}>
                  {language === "lo" ? "ຍອດຫຼັງເຕີມ" : "New Balance"}
                </Text>
                <Text style={[s.confirmDetailText, { color: "#10b981", fontWeight: "700" as const }]}>
                  ₭ {formatCurrency(walletBalance + (parseFloat(topupAmount) || 0))}
                </Text>
              </View>
            </View>

            <View style={s.confirmBtnRow}>
              <Pressable
                style={({ pressed }) => [s.cancelBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }, pressed && { opacity: 0.7 }]}
                onPress={() => setShowConfirmModal(false)}
                disabled={topupProcessing}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </Pressable>
              <Pressable
                style={({ pressed }) => [s.confirmBtn, pressed && { opacity: 0.85 }, topupProcessing && { opacity: 0.6 }]}
                onPress={handleTopup}
                disabled={topupProcessing}
              >
                <LinearGradient
                  colors={["#10b981", "#059669"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={s.confirmBtnGradient}
                >
                  {topupProcessing ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={20} color="#fff" />
                      <Text style={s.confirmBtnText}>
                        {language === "lo" ? "ຢືນຢັນ" : "Confirm"}
                      </Text>
                    </>
                  )}
                </LinearGradient>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showSuccessModal}
        transparent
        animationType="fade"
        onRequestClose={closeSuccess}
      >
        <Pressable style={s.modalOverlay} onPress={closeSuccess}>
          <Pressable
            style={[s.successContent, { backgroundColor: isDark ? "rgba(15,25,50,0.98)" : "rgba(255,255,255,0.98)", borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}
            onPress={() => {}}
          >
            <View style={s.successCircleOuter}>
              <LinearGradient
                colors={["#10b981", "#059669"]}
                style={s.successCircle}
              >
                <Ionicons name="checkmark" size={48} color="#fff" />
              </LinearGradient>
            </View>

            <Text style={[s.successTitle, { color: colors.text }]}>
              {language === "lo" ? "ເຕີມເງິນສຳເລັດ!" : "Top Up Successful!"}
            </Text>

            <Text style={[s.successAmount, { color: "#10b981" }]}>
              +₭ {formatCurrency(lastTopupAmount)}
            </Text>

            <Text style={[s.successBalance, { color: colors.textMuted }]}>
              {language === "lo" ? "ຍອດໃໝ່: " : "New Balance: "}
              <Text style={{ color: colors.text, fontWeight: "700" as const }}>
                ₭ {formatCurrency(walletBalance)}
              </Text>
            </Text>

            <View style={[s.successInfoBox, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)" }]}>
              <View style={s.successInfoRow}>
                <Ionicons name="time-outline" size={14} color={colors.textMuted} />
                <Text style={[s.successInfoText, { color: colors.textMuted }]}>
                  {new Date().toLocaleString()}
                </Text>
              </View>
              <View style={s.successInfoRow}>
                <Ionicons name={selectedMethodObj?.icon || "card-outline"} size={14} color={colors.textMuted} />
                <Text style={[s.successInfoText, { color: colors.textMuted }]}>
                  {selectedMethodObj?.name || "BCEL One"}
                </Text>
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [s.successDoneBtn, pressed && { opacity: 0.85 }]}
              onPress={closeSuccess}
            >
              <LinearGradient
                colors={[PRIMARY, "#1a4fd6"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={s.successDoneBtnGradient}
              >
                <Text style={s.successDoneBtnText}>
                  {language === "lo" ? "ສຳເລັດ" : "Done"}
                </Text>
              </LinearGradient>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </GradientBackground>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 8,
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: "700" as const,
    textAlign: "center" as const,
  },

  modeTabRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 16,
  },
  modeTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 16,
  },
  modeTabText: {
    fontSize: 14,
    fontWeight: "600" as const,
  },

  balanceCard: {
    borderRadius: 22,
    marginBottom: 24,
    overflow: "hidden" as const,
  },
  balanceCardInner: {
    padding: 24,
    zIndex: 1,
  },
  balanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  balanceLabel: {
    fontSize: 13,
    fontWeight: "500" as const,
    color: "rgba(255,255,255,0.6)",
    marginBottom: 8,
  },
  balanceAmount: {
    fontSize: 32,
    fontWeight: "800" as const,
    color: "#fff",
    letterSpacing: 0.5,
  },
  balanceIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  balanceDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
    marginVertical: 16,
  },
  balanceFooter: {
    flexDirection: "row",
    gap: 20,
  },
  balanceFooterItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  balanceFooterText: {
    fontSize: 12,
    color: "rgba(255,255,255,0.5)",
    fontWeight: "500" as const,
  },
  balanceDecor1: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255,255,255,0.04)",
    top: -30,
    right: -20,
  },
  balanceDecor2: {
    position: "absolute",
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.03)",
    bottom: -20,
    left: 30,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700" as const,
  },
  sectionCount: {
    fontSize: 13,
    fontWeight: "600" as const,
    backgroundColor: "rgba(0,53,189,0.08)",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: "hidden" as const,
  },

  presetsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  presetWrap: {
    width: (SCREEN_WIDTH - 60) / 3,
    flexGrow: 1,
  },
  presetCard: {
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 12,
    alignItems: "center" as const,
    borderWidth: 1,
  },
  presetLabel: {
    fontSize: 20,
    fontWeight: "800" as const,
    marginBottom: 4,
  },
  presetSub: {
    fontSize: 11,
    fontWeight: "500" as const,
  },

  customInputWrap: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 24,
  },
  customInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  currencySymbol: {
    fontSize: 24,
    fontWeight: "700" as const,
  },
  customInput: {
    flex: 1,
    fontSize: 22,
    fontWeight: "700" as const,
    paddingVertical: 4,
  },
  clearBtn: {
    padding: 4,
  },
  amountPreview: {
    fontSize: 12,
    marginTop: 6,
    fontWeight: "500" as const,
  },

  methodsGrid: {
    gap: 10,
    marginBottom: 20,
  },
  methodCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  methodIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  methodName: {
    fontSize: 15,
    fontWeight: "600" as const,
  },
  methodDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },

  topupButton: {
    borderRadius: 16,
    overflow: "hidden" as const,
    marginTop: 4,
  },
  topupButtonGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
    borderRadius: 16,
  },
  topupButtonText: {
    fontSize: 17,
    fontWeight: "700" as const,
    color: "#fff",
  },
  topupButtonAmount: {
    fontSize: 15,
    fontWeight: "600" as const,
    color: "rgba(255,255,255,0.7)",
  },

  recentList: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden" as const,
  },
  recentItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  recentIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  recentAmount: {
    fontSize: 15,
    fontWeight: "700" as const,
    color: "#10b981",
  },
  recentMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  recentBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  qrCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 24,
    alignItems: "center" as const,
    marginBottom: 20,
  },
  qrUserInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    width: "100%",
    marginBottom: 24,
  },
  qrAvatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  qrAvatarText: {
    fontSize: 20,
    fontWeight: "700" as const,
  },
  qrUserName: {
    fontSize: 16,
    fontWeight: "700" as const,
  },
  qrWalletId: {
    fontSize: 12,
    fontWeight: "500" as const,
    marginTop: 2,
  },
  qrCodeWrap: {
    padding: 16,
    borderRadius: 20,
    marginBottom: 20,
  },
  qrCodeBg: {
    padding: 16,
    borderRadius: 16,
  },
  qrHintText: {
    fontSize: 13,
    fontWeight: "500" as const,
    textAlign: "center" as const,
    lineHeight: 20,
    marginBottom: 12,
  },
  qrAmountBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  qrAmountBadgeText: {
    fontSize: 15,
    fontWeight: "700" as const,
  },

  qrActionsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 24,
  },
  qrActionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  qrActionText: {
    fontSize: 14,
    fontWeight: "600" as const,
  },

  qrInfoSection: {
    marginBottom: 20,
  },
  qrInfoItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  qrInfoStepNum: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  qrInfoStepText: {
    fontSize: 13,
    fontWeight: "700" as const,
  },
  qrInfoText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "500" as const,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalContent: {
    borderRadius: 28,
    padding: 28,
    width: "100%",
    maxWidth: 380,
    alignItems: "center" as const,
    borderWidth: 1,
  },

  confirmIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  confirmTitle: {
    fontSize: 20,
    fontWeight: "700" as const,
    marginBottom: 20,
  },
  confirmAmountBox: {
    width: "100%",
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 16,
    alignItems: "center" as const,
    marginBottom: 16,
  },
  confirmAmountLabel: {
    fontSize: 12,
    fontWeight: "500" as const,
    marginBottom: 6,
  },
  confirmAmountValue: {
    fontSize: 28,
    fontWeight: "800" as const,
  },
  confirmDetails: {
    width: "100%",
    marginBottom: 20,
  },
  confirmDetailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
  },
  confirmDetailLabel: {
    fontSize: 13,
    fontWeight: "500" as const,
  },
  confirmDetailValue: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  confirmDetailText: {
    fontSize: 14,
    fontWeight: "600" as const,
  },
  confirmDetailDivider: {
    height: 1,
  },
  confirmBtnRow: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  cancelBtn: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtn: {
    flex: 1,
    borderRadius: 16,
    overflow: "hidden" as const,
  },
  confirmBtnGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
  },
  confirmBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700" as const,
  },

  successContent: {
    borderRadius: 28,
    padding: 28,
    width: "100%",
    maxWidth: 380,
    alignItems: "center" as const,
    borderWidth: 1,
  },
  successCircleOuter: {
    marginBottom: 20,
  },
  successCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  successTitle: {
    fontSize: 22,
    fontWeight: "700" as const,
    marginBottom: 12,
  },
  successAmount: {
    fontSize: 32,
    fontWeight: "800" as const,
    marginBottom: 8,
  },
  successBalance: {
    fontSize: 14,
    fontWeight: "500" as const,
    marginBottom: 20,
  },
  successInfoBox: {
    width: "100%",
    borderRadius: 14,
    padding: 14,
    gap: 10,
    marginBottom: 20,
  },
  successInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  successInfoText: {
    fontSize: 13,
    fontWeight: "500" as const,
  },
  successDoneBtn: {
    width: "100%",
    borderRadius: 16,
    overflow: "hidden" as const,
  },
  successDoneBtnGradient: {
    paddingVertical: 16,
    alignItems: "center",
    borderRadius: 16,
  },
  successDoneBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700" as const,
  },
});

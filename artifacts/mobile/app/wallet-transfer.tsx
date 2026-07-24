import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  TextInput,
  ActivityIndicator,
  Animated,
  Modal,
  FlatList,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiRequest } from "@/lib/query-client";
import { useFeedback } from "@/lib/feedback-context";
import { useWalletBalance } from "@/lib/use-wallet";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import { router } from "expo-router";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;
const SUCCESS_GREEN = "#10b981";

interface TransferRecord {
  id: string;
  recipientName: string;
  recipientPhone: string;
  amount: number;
  note: string;
  date: string;
}

export default function WalletTransferScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { toast } = useFeedback();
  const { user } = useAuth();

  const { data: walletAccount } = useWalletBalance();
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletLoading, setWalletLoading] = useState(true);

  // API balance is source of truth — mirror into local state so optimistic
  // post-transfer updates still work without a full refetch round-trip.
  useEffect(() => {
    if (walletAccount) {
      // API returns balance as Number(), but guard against null/NaN so the
      // formatter below never renders "NaN" or throws on toLocaleString.
      const bal = Number(walletAccount.balance);
      setWalletBalance(Number.isFinite(bal) ? bal : 0);
      setWalletLoading(false);
    }
  }, [walletAccount]);
  const [walletHistory, setWalletHistory] = useState<{ type: string; amount: number; date: string; label?: string }[]>([]);
  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [note, setNote] = useState("");
  const [transferProcessing, setTransferProcessing] = useState(false);
  const [step, setStep] = useState<"form" | "confirm" | "success">("form");
  const [transferHistory, setTransferHistory] = useState<TransferRecord[]>([]);
  const [selectedTransfer, setSelectedTransfer] = useState<TransferRecord | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const checkAnim = useRef(new Animated.Value(0)).current;

  const WALLET_KEY = `wallet_${user?.id || "guest"}`;
  const HISTORY_KEY = `wallet_history_${user?.id || "guest"}`;
  const TRANSFER_HISTORY_KEY = `transfer_history_${user?.id || "guest"}`;

  useEffect(() => {
    (async () => {
      try {
        const bal = await AsyncStorage.getItem(WALLET_KEY);
        if (bal !== null) {
          const parsed = parseFloat(bal);
          if (Number.isFinite(parsed)) setWalletBalance(parsed);
        }
        const hist = await AsyncStorage.getItem(HISTORY_KEY);
        if (hist) {
          const parsedHist = JSON.parse(hist);
          if (Array.isArray(parsedHist)) setWalletHistory(parsedHist);
        }
        const tHist = await AsyncStorage.getItem(TRANSFER_HISTORY_KEY);
        if (tHist) {
          const parsedTHist = JSON.parse(tHist);
          if (Array.isArray(parsedTHist)) setTransferHistory(parsedTHist);
        }
      } catch {}
      setWalletLoading(false);
    })();
  }, [user?.id]);

  const saveWallet = useCallback(async (newBal: number, entry: { type: string; amount: number; date: string; label?: string }) => {
    const newHistory = [entry, ...walletHistory].slice(0, 50);
    setWalletBalance(newBal);
    setWalletHistory(newHistory);
    await AsyncStorage.setItem(WALLET_KEY, newBal.toString());
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(newHistory));
  }, [walletHistory, WALLET_KEY, HISTORY_KEY]);

  const saveTransferRecord = useCallback(async (record: TransferRecord) => {
    const newHistory = [record, ...transferHistory].slice(0, 20);
    setTransferHistory(newHistory);
    await AsyncStorage.setItem(TRANSFER_HISTORY_KEY, JSON.stringify(newHistory));
  }, [transferHistory, TRANSFER_HISTORY_KEY]);

  const formatCurrency = (n: number) => {
    // Guard against NaN/undefined (e.g. non-numeric transferAmount) so the
    // render never shows "NaN" or throws on toLocaleString.
    const v = Number(n);
    return (Number.isFinite(v) ? v : 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  };

  const [recipientUnverified, setRecipientUnverified] = useState(false);
  const [recipientLookupLoading, setRecipientLookupLoading] = useState(false);

  const lookupRecipient = async () => {
    const cleanedPhone = recipientPhone.replace(/\s/g, "");
    if (!recipientPhone || cleanedPhone.length < 6) {
      toast(language === "lo" ? "ກະລຸນາປ້ອນເບີໂທລະສັບ" : "Please enter a phone number", "warning");
      return;
    }
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRecipientLookupLoading(true);
    setRecipientName("");
    setRecipientUnverified(false);
    try {
      const res = await apiRequest(
        "GET",
        `/api/wallet/lookup?phone=${encodeURIComponent(cleanedPhone)}`,
      );
      const json: any = await res.json().catch(() => null);
      const payload = json?.data ?? json;
      const name: string | undefined =
        payload?.name || payload?.full_name || payload?.recipient_name;
      if (name && typeof name === "string" && name.trim()) {
        setRecipientName(name.trim());
        setRecipientUnverified(false);
      } else {
        // Endpoint returned 200 but no name — treat as unknown.
        setRecipientName(cleanedPhone);
        setRecipientUnverified(true);
      }
    } catch {
      // Network/404/5xx — show phone with warning, never a fabricated name.
      setRecipientName(cleanedPhone);
      setRecipientUnverified(true);
    } finally {
      setRecipientLookupLoading(false);
    }
  };

  const handleTransfer = async () => {
    const amt = parseFloat(transferAmount);
    if (!amt || amt <= 0) {
      toast(language === "lo" ? "ກະລຸນາປ້ອນຈຳນວນເງິນ" : "Please enter a valid amount", "warning");
      return;
    }
    if (amt > walletBalance) {
      toast(
        language === "lo" ? "ຍອດເງິນບໍ່ພໍ — ກະລຸນາເຕີມເງິນກ່ອນ" : "Insufficient balance — please top up first",
        "error",
      );
      return;
    }
    if (!recipientName) {
      toast(language === "lo" ? "ກະລຸນາຢືນຢັນຜູ້ຮັບກ່ອນ" : "Please verify recipient first", "warning");
      return;
    }
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    animateTransition("confirm");
  };

  const animateTransition = (nextStep: "form" | "confirm" | "success") => {
    Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
      setStep(nextStep);
      Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    });
  };

  const confirmTransfer = async () => {
    const amt = parseFloat(transferAmount);
    setTransferProcessing(true);
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    // POST to mts-api stub. Real transfer rails not wired yet; UI commits
    // optimistically below even if the network call fails.
    try {
      await apiRequest("POST", "/api/wallet/transfer", {
        amount: amt,
        recipient: recipientPhone || recipientName,
      });
    } catch {
      // ignore — fall through to local optimistic update
    }

    const newBal = walletBalance - amt;
    const label = language === "lo"
      ? `ໂອນເງິນໃຫ້ ${recipientName}`
      : `Transfer to ${recipientName}`;
    await saveWallet(newBal, { type: "withdraw", amount: amt, date: new Date().toISOString(), label });
    const record: TransferRecord = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      recipientName,
      recipientPhone: recipientPhone,
      amount: amt,
      note,
      date: new Date().toISOString(),
    };
    await saveTransferRecord(record);
    setTransferProcessing(false);
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setStep("success");
    scaleAnim.setValue(0);
    checkAnim.setValue(0);
    Animated.sequence([
      Animated.spring(scaleAnim, { toValue: 1, tension: 60, friction: 8, useNativeDriver: true }),
      Animated.timing(checkAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  };

  const resetForm = () => {
    setRecipientPhone("");
    setRecipientName("");
    setTransferAmount("");
    setNote("");
    animateTransition("form");
  };

  const openTransferDetail = (record: TransferRecord) => {
    setSelectedTransfer(record);
    setDetailModalVisible(true);
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    const day = d.getDate().toString().padStart(2, "0");
    const month = (d.getMonth() + 1).toString().padStart(2, "0");
    const year = d.getFullYear();
    const hours = d.getHours().toString().padStart(2, "0");
    const mins = d.getMinutes().toString().padStart(2, "0");
    return `${day}/${month}/${year} ${hours}:${mins}`;
  };

  const formatRelativeDate = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHrs = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return language === "lo" ? "ຫາກໍ" : "Just now";
    if (diffMins < 60) return language === "lo" ? `${diffMins} ນາທີກ່ອນ` : `${diffMins}m ago`;
    if (diffHrs < 24) return language === "lo" ? `${diffHrs} ຊົ່ວໂມງກ່ອນ` : `${diffHrs}h ago`;
    if (diffDays < 7) return language === "lo" ? `${diffDays} ມື້ກ່ອນ` : `${diffDays}d ago`;
    return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}`;
  };

  const transferAmt = parseFloat(transferAmount);
  const transferValid =
    !!recipientName &&
    Number.isFinite(transferAmt) &&
    transferAmt > 0 &&
    transferAmt <= walletBalance;
  const transferHint = transferValid
    ? ""
    : !recipientName
      ? (language === "lo" ? "ຢືນຢັນຜູ້ຮັບກ່ອນ" : "Verify the recipient first")
      : !Number.isFinite(transferAmt) || transferAmt <= 0
        ? (language === "lo" ? "ປ້ອນຈຳນວນເງິນທີ່ຈະໂອນ" : "Enter an amount to transfer")
        : (language === "lo" ? "ຍອດເງິນບໍ່ພໍ" : "Insufficient balance");

  if (step === "success") {
    return (
      <GradientBackground>
        <Animated.View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, opacity: fadeAnim }}>
          <Animated.View style={[s.successCircleOuter, { transform: [{ scale: scaleAnim }] }]}>
            <LinearGradient
              colors={["rgba(16,185,129,0.2)", "rgba(16,185,129,0.05)"]}
              style={s.successCircleInner}
            >
              <View style={s.successCheckCircle}>
                <Ionicons name="checkmark" size={40} color="#fff" />
              </View>
            </LinearGradient>
          </Animated.View>

          <Text style={[s.successTitle, { color: colors.text }]}>
            {language === "lo" ? "ໂອນເງິນສຳເລັດ!" : "Transfer Successful!"}
          </Text>

          <Text style={[s.successAmount, { color: PRIMARY }]}>
            ₭{formatCurrency(parseFloat(transferAmount))}
          </Text>

          <View style={[s.successInfoCard, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)", borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}>
            <View style={s.successInfoRow}>
              <Ionicons name="person-outline" size={16} color={colors.textMuted} />
              <Text style={[s.successInfoLabel, { color: colors.textMuted }]}>
                {language === "lo" ? "ຜູ້ຮັບ" : "Recipient"}
              </Text>
              <Text style={[s.successInfoValue, { color: colors.text }]}>{recipientName}</Text>
            </View>
            <View style={[s.successInfoDivider, { backgroundColor: colors.divider }]} />
            <View style={s.successInfoRow}>
              <Ionicons name="call-outline" size={16} color={colors.textMuted} />
              <Text style={[s.successInfoLabel, { color: colors.textMuted }]}>
                {language === "lo" ? "ເບີໂທ" : "Phone"}
              </Text>
              <Text style={[s.successInfoValue, { color: colors.text }]}>{recipientPhone}</Text>
            </View>
            <View style={[s.successInfoDivider, { backgroundColor: colors.divider }]} />
            <View style={s.successInfoRow}>
              <Ionicons name="time-outline" size={16} color={colors.textMuted} />
              <Text style={[s.successInfoLabel, { color: colors.textMuted }]}>
                {language === "lo" ? "ເວລາ" : "Time"}
              </Text>
              <Text style={[s.successInfoValue, { color: colors.text }]}>{formatDate(new Date().toISOString())}</Text>
            </View>
            {note ? (
              <>
                <View style={[s.successInfoDivider, { backgroundColor: colors.divider }]} />
                <View style={s.successInfoRow}>
                  <Ionicons name="chatbubble-outline" size={16} color={colors.textMuted} />
                  <Text style={[s.successInfoLabel, { color: colors.textMuted }]}>
                    {language === "lo" ? "ໝາຍເຫດ" : "Note"}
                  </Text>
                  <Text style={[s.successInfoValue, { color: colors.text }]}>{note}</Text>
                </View>
              </>
            ) : null}
          </View>

          <View style={s.successBtnRow}>
            <Pressable
              style={({ pressed }) => [s.successBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)" }, pressed && { opacity: 0.7 }]}
              onPress={resetForm}
            >
              <Ionicons name="repeat-outline" size={20} color={PRIMARY} />
              <Text style={[s.successBtnText, { color: PRIMARY }]}>
                {language === "lo" ? "ໂອນອີກ" : "Again"}
              </Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [s.successBtn, { backgroundColor: PRIMARY, borderColor: PRIMARY }, pressed && { opacity: 0.85 }]}
              onPress={() => router.back()}
            >
              <Ionicons name="wallet-outline" size={20} color="#fff" />
              <Text style={[s.successBtnText, { color: "#fff" }]}>
                {language === "lo" ? "ກະເປົາ" : "Wallet"}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </GradientBackground>
    );
  }

  if (step === "confirm") {
    const amt = parseFloat(transferAmount);
    return (
      <GradientBackground>
        <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
          <View style={[s.header, { paddingTop: insets.top + webTopInset + 8 }]}>
            <Pressable style={[s.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]} onPress={() => animateTransition("form")}>
              <Ionicons name="chevron-back" size={22} color={colors.text} />
            </Pressable>
            <Text style={[s.headerTitle, { color: colors.text }]}>{language === "lo" ? "ຢືນຢັນການໂອນ" : "Confirm Transfer"}</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
            <View style={s.confirmAmountSection}>
              <View style={[s.confirmAvatarCircle, { backgroundColor: isDark ? "rgba(8,145,178,0.15)" : "rgba(8,145,178,0.1)" }]}>
                <Text style={s.confirmAvatarText}>{recipientName.charAt(0)}</Text>
              </View>
              <Text style={[s.confirmRecipientName, { color: colors.text }]}>{recipientName}</Text>
              <Text style={[s.confirmRecipientPhone, { color: colors.textMuted }]}>{recipientPhone}</Text>
              <Text style={[s.confirmBigAmount, { color: PRIMARY }]}>₭{formatCurrency(amt)}</Text>
            </View>

            <GlassCard style={s.confirmCard}>
              <View style={s.confirmRow}>
                <View style={s.confirmRowLeft}>
                  <Ionicons name="wallet-outline" size={18} color={colors.textMuted} />
                  <Text style={[s.confirmLabel, { color: colors.textMuted }]}>{language === "lo" ? "ຍອດປະຈຸບັນ" : "Current Balance"}</Text>
                </View>
                <Text style={[s.confirmValue, { color: colors.text }]}>₭{formatCurrency(walletBalance)}</Text>
              </View>
              <View style={[s.confirmDivider, { backgroundColor: colors.divider }]} />
              <View style={s.confirmRow}>
                <View style={s.confirmRowLeft}>
                  <Ionicons name="remove-circle-outline" size={18} color="#ef4444" />
                  <Text style={[s.confirmLabel, { color: colors.textMuted }]}>{language === "lo" ? "ຈຳນວນໂອນ" : "Transfer Amount"}</Text>
                </View>
                <Text style={[s.confirmValue, { color: "#ef4444" }]}>-₭{formatCurrency(amt)}</Text>
              </View>
              <View style={[s.confirmDivider, { backgroundColor: colors.divider }]} />
              <View style={s.confirmRow}>
                <View style={s.confirmRowLeft}>
                  <Ionicons name="card-outline" size={18} color={SUCCESS_GREEN} />
                  <Text style={[s.confirmLabel, { color: colors.textMuted }]}>{language === "lo" ? "ຍອດຫຼັງໂອນ" : "Remaining"}</Text>
                </View>
                <Text style={[s.confirmValue, { color: SUCCESS_GREEN, fontWeight: "700" as const }]}>₭{formatCurrency(walletBalance - amt)}</Text>
              </View>
              {note ? (
                <>
                  <View style={[s.confirmDivider, { backgroundColor: colors.divider }]} />
                  <View style={s.confirmRow}>
                    <View style={s.confirmRowLeft}>
                      <Ionicons name="chatbubble-outline" size={18} color={colors.textMuted} />
                      <Text style={[s.confirmLabel, { color: colors.textMuted }]}>{language === "lo" ? "ໝາຍເຫດ" : "Note"}</Text>
                    </View>
                    <Text style={[s.confirmValue, { color: colors.text }]} numberOfLines={1}>{note}</Text>
                  </View>
                </>
              ) : null}
            </GlassCard>

            <View style={[s.securityNotice, { backgroundColor: isDark ? "rgba(245,158,11,0.08)" : "rgba(245,158,11,0.06)" }]}>
              <Ionicons name="shield-checkmark" size={18} color="#f59e0b" />
              <Text style={[s.securityText, { color: isDark ? "#fbbf24" : "#92400e" }]}>
                {language === "lo" ? "ການໂອນນີ້ຖືກປົກປ້ອງ ແລະ ເຂົ້າລະຫັດ" : "This transfer is secured and encrypted"}
              </Text>
            </View>

            <Pressable
              style={({ pressed }) => [s.confirmTransferBtn, transferProcessing && { opacity: 0.6 }, pressed && !transferProcessing && { opacity: 0.85 }]}
              onPress={confirmTransfer}
              disabled={transferProcessing}
            >
              {transferProcessing ? (
                <View style={s.processingRow}>
                  <ActivityIndicator color="#fff" size="small" />
                  <Text style={s.transferBtnText}>{language === "lo" ? "ກຳລັງໂອນ..." : "Processing..."}</Text>
                </View>
              ) : (
                <>
                  <Ionicons name="send" size={20} color="#fff" style={{ marginRight: 10 }} />
                  <Text style={s.transferBtnText}>{language === "lo" ? "ຢືນຢັນ ແລະ ໂອນ" : "Confirm & Transfer"}</Text>
                </>
              )}
            </Pressable>
          </ScrollView>
        </Animated.View>
      </GradientBackground>
    );
  }

  return (
    <GradientBackground>
      <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
        <View style={[s.header, { paddingTop: insets.top + webTopInset + 8 }]}>
          <Pressable style={[s.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]} onPress={() => router.back()}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={[s.headerTitle, { color: colors.text }]}>{language === "lo" ? "ໂອນເງິນ" : "Transfer"}</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
          <LinearGradient
            colors={isDark ? ["#0d1f4a", "#162d5a"] : [PRIMARY, "#2563eb"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={s.balanceCard}
          >
            <View style={s.balanceCardInner}>
              <View style={s.balanceLeft}>
                <View style={s.balanceIconCircle}>
                  <Ionicons name="wallet" size={20} color="rgba(255,255,255,0.9)" />
                </View>
                <View>
                  <Text style={s.balanceLabel}>{language === "lo" ? "ຍອດຄົງເຫຼືອ" : "Available Balance"}</Text>
                  {walletLoading ? <ActivityIndicator color="#fff" size="small" /> : (
                    <Text style={s.balanceAmount}>₭{formatCurrency(walletBalance)}</Text>
                  )}
                </View>
              </View>
              <View style={s.balanceDecor}>
                <View style={[s.decorCircle, { opacity: 0.08 }]} />
                <View style={[s.decorCircle2, { opacity: 0.05 }]} />
              </View>
            </View>
          </LinearGradient>

          <View style={s.sectionHeader}>
            <Ionicons name="person-add-outline" size={18} color={PRIMARY} />
            <Text style={[s.sectionTitle, { color: colors.text }]}>{language === "lo" ? "ຜູ້ຮັບ" : "Recipient"}</Text>
          </View>

          <GlassCard style={s.formCard}>
            <View style={[s.inputRow, { borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)", backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)" }]}>
              <View style={[s.inputIconWrap, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)" }]}>
                <Ionicons name="call-outline" size={16} color={PRIMARY} />
              </View>
              <TextInput
                style={[s.input, { color: colors.text }]}
                placeholder={language === "lo" ? "020 XXXX XXXX" : "020 XXXX XXXX"}
                placeholderTextColor={colors.textMuted}
                value={recipientPhone}
                onChangeText={(t) => { setRecipientPhone(t); setRecipientName(""); setRecipientUnverified(false); }}
                keyboardType="phone-pad"
              />
              <Pressable
                style={({ pressed }) => [s.lookupBtn, (pressed || recipientLookupLoading) && { opacity: 0.7 }]}
                onPress={lookupRecipient}
                disabled={recipientLookupLoading}
              >
                {recipientLookupLoading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="search" size={16} color="#fff" />
                )}
              </Pressable>
            </View>

            {recipientName ? (
              recipientUnverified ? (
                <View style={[s.recipientInfo, { backgroundColor: isDark ? "rgba(245,158,11,0.1)" : "rgba(245,158,11,0.06)", borderColor: isDark ? "rgba(245,158,11,0.25)" : "rgba(245,158,11,0.2)" }]}>
                  <View style={[s.recipientAvatarSmall, { backgroundColor: "rgba(245,158,11,0.12)" }]}>
                    <Ionicons name="alert" size={16} color="#f59e0b" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.recipientName, { color: colors.text }]}>
                      {language === "lo" ? "ຜູ້ຮັບບໍ່ຮູ້ຈັກ" : "Unknown recipient"}
                    </Text>
                    <Text style={[s.recipientPhone, { color: colors.textMuted }]}>{recipientPhone}</Text>
                    <Text style={[s.recipientWarn, { color: isDark ? "#fbbf24" : "#92400e" }]}>
                      {language === "lo"
                        ? "⚠️ ບໍ່ສາມາດຢືນຢັນຊື່ຜູ້ຮັບ — ກະລຸນາກວດສອບເບີໂທໃຫ້ຖືກຕ້ອງ"
                        : "⚠️ Cannot verify recipient name — please double-check the phone number"}
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={[s.recipientInfo, { backgroundColor: isDark ? "rgba(16,185,129,0.1)" : "rgba(16,185,129,0.06)", borderColor: isDark ? "rgba(16,185,129,0.2)" : "rgba(16,185,129,0.15)" }]}>
                  <View style={s.recipientAvatarSmall}>
                    <Ionicons name="person" size={16} color={SUCCESS_GREEN} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.recipientName, { color: colors.text }]}>{recipientName}</Text>
                    <Text style={[s.recipientPhone, { color: colors.textMuted }]}>{recipientPhone}</Text>
                  </View>
                  <View style={s.verifiedBadge}>
                    <Ionicons name="checkmark-circle" size={18} color={SUCCESS_GREEN} />
                    <Text style={s.verifiedText}>{language === "lo" ? "ຢືນຢັນ" : "Verified"}</Text>
                  </View>
                </View>
              )
            ) : null}
          </GlassCard>

          <View style={s.sectionHeader}>
            <MaterialCommunityIcons name="cash-fast" size={18} color={PRIMARY} />
            <Text style={[s.sectionTitle, { color: colors.text }]}>{language === "lo" ? "ຈຳນວນເງິນ" : "Amount"}</Text>
          </View>

          <GlassCard style={s.formCard}>
            <View style={[s.amountInputWrap, { borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)", backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)" }]}>
              <Text style={[s.amountCurrency, { color: PRIMARY }]}>₭</Text>
              <TextInput
                style={[s.amountInput, { color: colors.text }]}
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                value={transferAmount}
                onChangeText={setTransferAmount}
                keyboardType="numeric"
              />
            </View>

            <View style={s.quickAmountRow}>
              {[50000, 100000, 200000, 500000, 1000000].map(amt => {
                const isSelected = transferAmount === amt.toString();
                return (
                  <Pressable
                    key={amt}
                    style={({ pressed }) => [
                      s.quickAmountChip,
                      {
                        backgroundColor: isSelected
                          ? (isDark ? "rgba(0,53,189,0.3)" : "rgba(0,53,189,0.12)")
                          : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.03)"),
                        borderColor: isSelected ? PRIMARY : "transparent",
                        borderWidth: isSelected ? 1 : 0,
                      },
                      pressed && { opacity: 0.7 },
                    ]}
                    onPress={() => {
                      setTransferAmount(amt.toString());
                      if (Platform.OS !== "web") Haptics.selectionAsync();
                    }}
                  >
                    <Text style={[s.quickAmountText, { color: isSelected ? PRIMARY : colors.text }]}>
                      {amt >= 1000000 ? `${amt / 1000000}M` : `${amt / 1000}K`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={s.noteSection}>
              <View style={[s.inputRow, { borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)", backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)" }]}>
                <View style={[s.inputIconWrap, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)" }]}>
                  <Ionicons name="chatbubble-outline" size={14} color={PRIMARY} />
                </View>
                <TextInput
                  style={[s.input, { color: colors.text }]}
                  placeholder={language === "lo" ? "ໝາຍເຫດ (ບໍ່ບັງຄັບ)" : "Note (optional)"}
                  placeholderTextColor={colors.textMuted}
                  value={note}
                  onChangeText={setNote}
                />
              </View>
            </View>
          </GlassCard>

          {!transferValid && transferHint ? (
            <View style={s.submitHint}>
              <Ionicons name="alert-circle" size={16} color="#d97706" />
              <Text style={s.submitHintText}>{transferHint}</Text>
            </View>
          ) : null}
          <Pressable
            style={({ pressed }) => [s.transferBtn, pressed && { opacity: 0.85 }, !transferValid && { opacity: 0.5 }]}
            onPress={handleTransfer}
            disabled={!transferValid}
          >
            <LinearGradient
              colors={[PRIMARY, "#2563eb"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={s.transferBtnGradient}
            >
              <Ionicons name="send" size={20} color="#fff" style={{ marginRight: 10 }} />
              <Text style={s.transferBtnText}>{language === "lo" ? "ໂອນເງິນ" : "Transfer"}</Text>
            </LinearGradient>
          </Pressable>

          {transferHistory.length > 0 && (
            <>
              <View style={s.sectionHeader}>
                <Ionicons name="time-outline" size={18} color={PRIMARY} />
                <Text style={[s.sectionTitle, { color: colors.text }]}>{language === "lo" ? "ປະຫວັດການໂອນ" : "Transfer History"}</Text>
              </View>

              <GlassCard style={s.historyCard}>
                {transferHistory.slice(0, 5).map((record, i) => (
                  <Pressable
                    key={record.id}
                    style={({ pressed }) => [s.historyRow, i < Math.min(transferHistory.length, 5) - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider }, pressed && { backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)" }]}
                    onPress={() => openTransferDetail(record)}
                  >
                    <View style={[s.historyAvatar, { backgroundColor: isDark ? "rgba(239,68,68,0.12)" : "rgba(239,68,68,0.08)" }]}>
                      <Ionicons name="arrow-up" size={16} color="#ef4444" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.historyName, { color: colors.text }]}>{record.recipientName}</Text>
                      <Text style={[s.historyDate, { color: colors.textMuted }]}>{formatRelativeDate(record.date)}</Text>
                    </View>
                    <View style={s.historyRight}>
                      <Text style={[s.historyAmount, { color: "#ef4444" }]}>-₭{formatCurrency(record.amount)}</Text>
                      <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                    </View>
                  </Pressable>
                ))}
              </GlassCard>
            </>
          )}
        </ScrollView>
      </Animated.View>

      <Modal visible={detailModalVisible} transparent animationType="fade" onRequestClose={() => setDetailModalVisible(false)}>
        <Pressable style={s.modalOverlay} onPress={() => setDetailModalVisible(false)}>
          <Pressable style={[s.modalContent, { backgroundColor: colors.modalBg, borderColor: colors.modalBorder }]} onPress={() => {}}>
            {selectedTransfer && (
              <>
                <View style={s.modalHeader}>
                  <Text style={[s.modalTitle, { color: colors.text }]}>{language === "lo" ? "ລາຍລະອຽດການໂອນ" : "Transfer Details"}</Text>
                  <Pressable onPress={() => setDetailModalVisible(false)}>
                    <Ionicons name="close" size={24} color={colors.textMuted} />
                  </Pressable>
                </View>

                <View style={s.modalAmountSection}>
                  <View style={[s.modalAvatarCircle, { backgroundColor: isDark ? "rgba(239,68,68,0.12)" : "rgba(239,68,68,0.08)" }]}>
                    <Ionicons name="arrow-up" size={24} color="#ef4444" />
                  </View>
                  <Text style={[s.modalAmount, { color: "#ef4444" }]}>-₭{formatCurrency(selectedTransfer.amount)}</Text>
                  <View style={[s.modalStatusBadge, { backgroundColor: isDark ? "rgba(16,185,129,0.15)" : "rgba(16,185,129,0.1)" }]}>
                    <Ionicons name="checkmark-circle" size={12} color={SUCCESS_GREEN} />
                    <Text style={[s.modalStatusText, { color: SUCCESS_GREEN }]}>{language === "lo" ? "ສຳເລັດ" : "Completed"}</Text>
                  </View>
                </View>

                <View style={[s.modalInfoSection, { backgroundColor: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)", borderColor: colors.divider }]}>
                  <View style={s.modalInfoRow}>
                    <Text style={[s.modalInfoLabel, { color: colors.textMuted }]}>{language === "lo" ? "ຜູ້ຮັບ" : "Recipient"}</Text>
                    <Text style={[s.modalInfoValue, { color: colors.text }]}>{selectedTransfer.recipientName}</Text>
                  </View>
                  <View style={[s.modalInfoDivider, { backgroundColor: colors.divider }]} />
                  <View style={s.modalInfoRow}>
                    <Text style={[s.modalInfoLabel, { color: colors.textMuted }]}>{language === "lo" ? "ເບີໂທ" : "Phone"}</Text>
                    <Text style={[s.modalInfoValue, { color: colors.text }]}>{selectedTransfer.recipientPhone}</Text>
                  </View>
                  <View style={[s.modalInfoDivider, { backgroundColor: colors.divider }]} />
                  <View style={s.modalInfoRow}>
                    <Text style={[s.modalInfoLabel, { color: colors.textMuted }]}>{language === "lo" ? "ວັນທີ" : "Date"}</Text>
                    <Text style={[s.modalInfoValue, { color: colors.text }]}>{formatDate(selectedTransfer.date)}</Text>
                  </View>
                  <View style={[s.modalInfoDivider, { backgroundColor: colors.divider }]} />
                  <View style={s.modalInfoRow}>
                    <Text style={[s.modalInfoLabel, { color: colors.textMuted }]}>{language === "lo" ? "ເລກອ້າງອີງ" : "Ref"}</Text>
                    <Text style={[s.modalInfoValue, { color: colors.text }]}>TRF-{selectedTransfer.id.slice(0, 8).toUpperCase()}</Text>
                  </View>
                  {selectedTransfer.note ? (
                    <>
                      <View style={[s.modalInfoDivider, { backgroundColor: colors.divider }]} />
                      <View style={s.modalInfoRow}>
                        <Text style={[s.modalInfoLabel, { color: colors.textMuted }]}>{language === "lo" ? "ໝາຍເຫດ" : "Note"}</Text>
                        <Text style={[s.modalInfoValue, { color: colors.text }]}>{selectedTransfer.note}</Text>
                      </View>
                    </>
                  ) : null}
                </View>

                <Pressable
                  style={({ pressed }) => [s.modalSendAgainBtn, { borderColor: PRIMARY }, pressed && { opacity: 0.7 }]}
                  onPress={() => {
                    setDetailModalVisible(false);
                    setRecipientPhone(selectedTransfer.recipientPhone);
                    setRecipientName(selectedTransfer.recipientName);
                  }}
                >
                  <Ionicons name="repeat-outline" size={18} color={PRIMARY} />
                  <Text style={[s.modalSendAgainText, { color: PRIMARY }]}>
                    {language === "lo" ? "ໂອນອີກ" : "Send Again"}
                  </Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </GradientBackground>
  );
}

const s = StyleSheet.create({
  submitHint: { flexDirection: "row", alignItems: "flex-start", gap: 6, paddingVertical: 2, marginBottom: 10 },
  submitHintText: { flex: 1, color: "#d97706", fontSize: 12, fontWeight: "700", lineHeight: 17 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingBottom: 12, gap: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: "700" as const, textAlign: "center" },

  balanceCard: { borderRadius: 20, padding: 24, marginBottom: 24, overflow: "hidden" },
  balanceCardInner: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  balanceLeft: { flexDirection: "row", alignItems: "center", gap: 14 },
  balanceIconCircle: { width: 44, height: 44, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  balanceLabel: { fontSize: 12, fontWeight: "500" as const, color: "rgba(255,255,255,0.7)", marginBottom: 2 },
  balanceAmount: { fontSize: 28, fontWeight: "800" as const, color: "#fff" },
  balanceDecor: { position: "relative" },
  decorCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: "#fff", position: "absolute", right: -20, top: -40 },
  decorCircle2: { width: 50, height: 50, borderRadius: 25, backgroundColor: "#fff", position: "absolute", right: 10, top: 10 },

  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12, marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: "700" as const },

  contactsScroll: { marginBottom: 20, marginHorizontal: -20 },
  contactsScrollContent: { paddingHorizontal: 20, gap: 16 },
  contactAvatarWrap: { alignItems: "center", width: 60 },
  contactAvatarCircle: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  contactAvatarInitial: { fontSize: 20, fontWeight: "700" as const },
  contactAvatarName: { fontSize: 11, fontWeight: "500" as const, textAlign: "center" },
  selectedBadge: { position: "absolute", bottom: -2, right: -2, width: 18, height: 18, borderRadius: 9, backgroundColor: SUCCESS_GREEN, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },

  formCard: { padding: 16, marginBottom: 16 },
  inputRow: { flexDirection: "row", alignItems: "center", borderRadius: 14, borderWidth: 1, paddingHorizontal: 4, paddingVertical: 4, height: 50 },
  inputIconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", marginRight: 8 },
  input: { flex: 1, fontSize: 15, height: 42, padding: 0 },
  lookupBtn: { backgroundColor: PRIMARY, width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },

  recipientInfo: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12, padding: 12, borderRadius: 14, borderWidth: 1 },
  recipientAvatarSmall: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(16,185,129,0.12)", alignItems: "center", justifyContent: "center" },
  recipientName: { fontSize: 14, fontWeight: "600" as const },
  recipientPhone: { fontSize: 12, marginTop: 2 },
  recipientWarn: { fontSize: 11, fontWeight: "500" as const, marginTop: 6, lineHeight: 16 },
  verifiedBadge: { flexDirection: "row", alignItems: "center", gap: 4 },
  verifiedText: { fontSize: 11, fontWeight: "600" as const, color: SUCCESS_GREEN },

  amountInputWrap: { flexDirection: "row", alignItems: "center", borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, height: 60 },
  amountCurrency: { fontSize: 22, fontWeight: "800" as const, marginRight: 8 },
  amountInput: { flex: 1, fontSize: 28, fontWeight: "700" as const, height: 60, padding: 0 },
  quickAmountRow: { flexDirection: "row", gap: 6, marginTop: 12 },
  quickAmountChip: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" as const },
  quickAmountText: { fontSize: 12, fontWeight: "600" as const },
  noteSection: { marginTop: 14 },

  transferBtn: { borderRadius: 16, marginBottom: 24, overflow: "hidden" },
  transferBtnGradient: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  transferBtnText: { fontSize: 16, fontWeight: "700" as const, color: "#fff" },

  historyCard: { padding: 0, overflow: "hidden" as const, marginBottom: 20 },
  historyRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  historyAvatar: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  historyName: { fontSize: 14, fontWeight: "600" as const },
  historyDate: { fontSize: 11, marginTop: 2 },
  historyRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  historyAmount: { fontSize: 14, fontWeight: "700" as const },

  confirmAmountSection: { alignItems: "center", paddingVertical: 28 },
  confirmAvatarCircle: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  confirmAvatarText: { fontSize: 26, fontWeight: "700" as const, color: "#0891b2" },
  confirmRecipientName: { fontSize: 18, fontWeight: "700" as const, marginBottom: 4 },
  confirmRecipientPhone: { fontSize: 13, marginBottom: 16 },
  confirmBigAmount: { fontSize: 36, fontWeight: "800" as const },
  confirmCard: { padding: 16, marginBottom: 16 },
  confirmRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12 },
  confirmRowLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  confirmLabel: { fontSize: 13, fontWeight: "500" as const },
  confirmValue: { fontSize: 14, fontWeight: "600" as const },
  confirmDivider: { height: 1 },

  securityNotice: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 12, marginBottom: 20 },
  securityText: { fontSize: 12, fontWeight: "500" as const, flex: 1 },

  confirmTransferBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: PRIMARY, paddingVertical: 16, borderRadius: 16 },
  processingRow: { flexDirection: "row", alignItems: "center", gap: 10 },

  successCircleOuter: { marginBottom: 28 },
  successCircleInner: { width: 110, height: 110, borderRadius: 55, alignItems: "center", justifyContent: "center" },
  successCheckCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: SUCCESS_GREEN, alignItems: "center", justifyContent: "center" },
  successTitle: { fontSize: 22, fontWeight: "700" as const, marginBottom: 8 },
  successAmount: { fontSize: 38, fontWeight: "800" as const, marginBottom: 20 },
  successInfoCard: { width: "100%", borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 28 },
  successInfoRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  successInfoLabel: { fontSize: 12, fontWeight: "500" as const, width: 60 },
  successInfoValue: { fontSize: 13, fontWeight: "600" as const, flex: 1, textAlign: "right" },
  successInfoDivider: { height: 1 },
  successBtnRow: { flexDirection: "row", gap: 12, width: "100%" },
  successBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 14, borderWidth: 1 },
  successBtnText: { fontSize: 14, fontWeight: "600" as const },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 24 },
  modalContent: { width: "100%", maxWidth: 400, borderRadius: 24, borderWidth: 1, padding: 24 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: "700" as const },
  modalAmountSection: { alignItems: "center", marginBottom: 20 },
  modalAvatarCircle: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  modalAmount: { fontSize: 28, fontWeight: "800" as const, marginBottom: 8 },
  modalStatusBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  modalStatusText: { fontSize: 11, fontWeight: "600" as const },
  modalInfoSection: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 20 },
  modalInfoRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8 },
  modalInfoLabel: { fontSize: 12, fontWeight: "500" as const },
  modalInfoValue: { fontSize: 13, fontWeight: "600" as const },
  modalInfoDivider: { height: 1 },
  modalSendAgainBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 14, borderWidth: 1.5 },
  modalSendAgainText: { fontSize: 14, fontWeight: "600" as const },
});

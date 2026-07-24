import React, { useState, useMemo } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Alert,
  Platform,
  Dimensions,
  Modal,
} from "react-native";
import { LaoText as Text } from "@/components/LaoText";
import { apiRequest } from "@/lib/query-client";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Colors from "@/constants/colors";
import { router, Href } from "expo-router";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const { width } = Dimensions.get("window");
const H_PAD = 20;
const CARD_GAP = 12;
const CARD_W = (width - H_PAD * 2 - CARD_GAP) / 2;

interface Module {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  iconBg: string;
  titleLo: string;
  titleEn: string;
  subtitleLo: string;
  subtitleEn: string;
  badge?: number;
  route?: Href;
  action?: "qr_scan" | "production_log" | "field_report";
}

interface Category {
  id: string;
  titleLo: string;
  titleEn: string;
  subtitleLo: string;
  subtitleEn: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  iconBg: string;
  gradient?: [string, string];
  modules: Module[];
}

const CATEGORIES: Category[] = [
  {
    id: "cat_corporate",
    titleLo: "ບໍລິສັດ ແລະ ສຳປະທານ",
    titleEn: "Corporate & Concessions",
    subtitleLo: "ຂໍ້ມູນບໍລິສັດ / ໃບອະນຸຍາດ",
    subtitleEn: "Company Data / Licensing",
    icon: "business",
    iconColor: "#0f766e",
    iconBg: "rgba(15,118,110,0.1)",
    modules: [
      {
        id: "approval_inbox",
        icon: "checkmark-done-circle-outline",
        iconColor: "#0ea5e9",
        iconBg: "rgba(14,165,233,0.1)",
        titleLo: "ກ່ອງອະນຸມັດ",
        titleEn: "Approval Inbox",
        subtitleLo: "ລົງທະບຽນ / ແຈ້ງຈຳໜ່າຍ / ແຜນ",
        subtitleEn: "Registration / Sales / Plans",
        // New route — typedRoutes regenerates it on the next expo start/build.
        route: "/approvals" as Href,
      },
      {
        id: "company_profile",
        icon: "people-circle-outline",
        iconColor: "#0f766e",
        iconBg: "rgba(15,118,110,0.1)",
        titleLo: "ຂໍ້ມູນບໍລິສັດ",
        titleEn: "Company Profile",
        subtitleLo: "Profile ແລະ ສະຖານະ",
        subtitleEn: "Profile & Status",
      },
      {
        id: "concession_projects",
        icon: "briefcase-outline",
        iconColor: "#0891b2",
        iconBg: "rgba(8,145,178,0.1)",
        titleLo: "ໂຄງການສຳປະທານ",
        titleEn: "Concession Projects",
        subtitleLo: "ລາຍຊື່ໂຄງການ",
        subtitleEn: "Project Listing",
      },
      {
        id: "licenses",
        icon: "shield-checkmark-outline",
        iconColor: "#059669",
        iconBg: "rgba(5,150,105,0.1)",
        titleLo: "ໃບອະນຸຍາດ",
        titleEn: "Licenses",
        subtitleLo: "ຕິດຕາມວັນໝົດອາຍຸ",
        subtitleEn: "Expiry Tracking",
      },
      {
        id: "concession_watchlist",
        icon: "alarm-outline",
        iconColor: "#dc2626",
        iconBg: "rgba(220,38,38,0.1)",
        titleLo: "ສຳປະທານໃກ້ໝົດອາຍຸ",
        titleEn: "Concession Expiry",
        subtitleLo: "ຕິດຕາມວັນໝົດອາຍຸ + ຄ່າສຳປະທານ",
        subtitleEn: "Expiry watchlist + fees",
        route: "/concession-watchlist" as Href,
      },
      {
        id: "company_registry",
        icon: "search-outline",
        iconColor: "#0ea5e9",
        iconBg: "rgba(14,165,233,0.1)",
        titleLo: "ຄົ້ນຫາບໍລິສັດ",
        titleEn: "Company Lookup",
        subtitleLo: "ຄົ້ນຫາ ແລະ ເບິ່ງຂໍ້ມູນບໍລິສັດ",
        subtitleEn: "Search & view companies",
        route: "/company-registry" as Href,
      },
      {
        id: "wallet_mgmt",
        icon: "wallet-outline",
        iconColor: "#d97706",
        iconBg: "rgba(217,119,6,0.1)",
        titleLo: "ກະເປົາເງິນ",
        titleEn: "Wallet Management",
        subtitleLo: "ຍອດຄໍ້າປະກັນ / ບັນຊີ",
        subtitleEn: "Bond / Account Balance",
      },
    ],
  },
  {
    id: "cat_mineral",
    titleLo: "ຄຸ້ມຄອງແຮ່ທາດ",
    titleEn: "Mineral Operations",
    subtitleLo: "ໂຄຕ້າ, ຄ່າຊັບພະຍາກອນ, ການຂົນສົ່ງ",
    subtitleEn: "Quota, Royalty, Transport",
    icon: "diamond",
    iconColor: "#059669",
    iconBg: "rgba(5,150,105,0.1)",
    modules: [
      {
        id: "quota_sales",
        icon: "bar-chart-outline",
        iconColor: "#0035BD",
        iconBg: "rgba(0,53,189,0.1)",
        titleLo: "ໂຄຕ້າ ແລະ ຈຳໜ່າຍ",
        titleEn: "Quota & Sales",
        subtitleLo: "ໂຄຕ້າ / ແຜນຂາຍ / ແຈ້ງ",
        subtitleEn: "Quota / Plan / Declare",
        route: "/quota-sales",
      },
      {
        id: "royalty_calc",
        icon: "calculator-outline",
        iconColor: "#0f766e",
        iconBg: "rgba(15,118,110,0.1)",
        titleLo: "ຄ່າຊັບພະຍາກອນ",
        titleEn: "Royalty Calculator",
        subtitleLo: "ຄິດໄລ່ ແລະ ປະຫວັດ",
        subtitleEn: "Calculate & History",
        route: "/royalty-calc",
      },
      {
        id: "quality_lab",
        icon: "flask-outline",
        iconColor: "#059669",
        iconBg: "rgba(5,150,105,0.1)",
        titleLo: "ຄຸນນະພາບແຮ່",
        titleEn: "Quality & Lab",
        subtitleLo: "ຜົນວິໄຈ ແລະ ເກຣດ",
        subtitleEn: "Lab Results & Grade",
      },
      {
        id: "market_price",
        icon: "trending-up-outline",
        iconColor: "#dc2626",
        iconBg: "rgba(220,38,38,0.1)",
        titleLo: "ລາຄາຕະຫຼາດໂລກ",
        titleEn: "Market Price Index",
        subtitleLo: "ລາຄາ Real-time",
        subtitleEn: "Live Price Feed",
      },
    ],
  },
  {
    id: "cat_logistics",
    titleLo: "ການຂົນສົ່ງ ແລະ ຍານພາຫະນະ",
    titleEn: "Transport & Vehicles",
    subtitleLo: "ການເຄື່ອນຍ້າຍ, ດ່ານກວດ, ຍານພາຫະນະ",
    subtitleEn: "Movement, checkpoint, fleet",
    icon: "car",
    iconColor: "#0891b2",
    iconBg: "rgba(8,145,178,0.1)",
    modules: [
      {
        id: "mineral_movement",
        icon: "swap-horizontal-outline",
        iconColor: "#0f766e",
        iconBg: "rgba(15,118,110,0.1)",
        titleLo: "ການເຄື່ອນຍ້າຍແຮ່ທາດ",
        titleEn: "Mineral Movement",
        subtitleLo: "ການເຄື່ອນຍ້າຍແຕ່ລະຄັ້ງ",
        subtitleEn: "Each transfer event",
        route: "/mineral-movement",
      },
      {
        id: "transport_manifest",
        icon: "document-text-outline",
        iconColor: "#0035BD",
        iconBg: "rgba(0,53,189,0.1)",
        titleLo: "ອອກໃບກຳກັບການຂົນສົ່ງ",
        titleEn: "Issue Transport Manifest",
        subtitleLo: "Manifest ສຳລັບລົດບັນທຸກ",
        subtitleEn: "Manifest for trucks",
        route: "/transport-manifest",
      },
      {
        id: "checkpoint_duties",
        icon: "shield-checkmark-outline",
        iconColor: "#059669",
        iconBg: "rgba(5,150,105,0.1)",
        titleLo: "ໜ້າທີ່ດ່ານກວດ",
        titleEn: "Checkpoint Duties",
        subtitleLo: "ກວດໃບຜ່ານ ແລະ ຊັ່ງນ້ຳໜັກ",
        subtitleEn: "Verify permits & weigh",
        route: "/checkpoint-duties",
      },
      {
        id: "stockpile",
        icon: "cube-outline",
        iconColor: "#059669",
        iconBg: "rgba(5,150,105,0.1)",
        titleLo: "ລານພັກແຮ່ທາດ",
        titleEn: "Stockpile / Yards",
        subtitleLo: "ສະຕັອກ ແລະ ຮັບແຮ່ເຂົ້າລານ",
        subtitleEn: "Stock & yard intake",
        // New route — typedRoutes regenerates it on the next expo start/build.
        route: "/stockpile" as Href,
      },
      {
        id: "vehicle_mgmt",
        icon: "car-outline",
        iconColor: "#0891b2",
        iconBg: "rgba(8,145,178,0.1)",
        titleLo: "ສະຖານະຍານພາຫະນະ / GPS",
        titleEn: "Fleet & GPS Status",
        subtitleLo: "ອຸປະກອນ GPS ແລະ ສະຖານະ",
        subtitleEn: "GPS devices & status",
        route: "/fleet-status" as Href,
      },
      {
        id: "field_incident",
        icon: "warning-outline",
        iconColor: "#dc2626",
        iconBg: "rgba(220,38,38,0.1)",
        titleLo: "ລາຍງານເຫດການໜ້າງານ",
        titleEn: "Field Incident",
        subtitleLo: "ແຈ້ງເຫດ + GPS ຈາກໜ້າງານ",
        subtitleEn: "Report incident + GPS",
        route: "/field-incident" as Href,
      },
      {
        id: "heavy_equipment",
        icon: "construct-outline",
        iconColor: "#d97706",
        iconBg: "rgba(217,119,6,0.1)",
        titleLo: "ຄຸ້ມຄອງເຄື່ອງຈັກໜັກ",
        titleEn: "Heavy Equipment",
        subtitleLo: "ຂຸດ, ບຸ້ງ, ບົດ ແລະ ບຳລຸງຮັກສາ",
        subtitleEn: "Excavator, loader, crusher",
      },
    ],
  },
];

function QRScanModal({ lo, colors, isDark, onClose }: { lo: boolean; colors: any; isDark: boolean; onClose: () => void }) {
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: isDark ? "#0a0e1f" : "#f4f6fb" }}>
        <View style={[{ width: 38, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 12, marginBottom: 8, backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.15)" }]} />
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)" }}>
          <Pressable onPress={onClose} hitSlop={8} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="chevron-down" size={22} color={colors.text} />
          </Pressable>
          <Text style={{ flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700", color: colors.text }}>
            {lo ? "ສະແກນ QR ໃບຜ່ານ" : "Scan Transport QR"}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, gap: 18 }}>
          <View style={{ width: 96, height: 96, borderRadius: 28, backgroundColor: isDark ? "rgba(0,53,189,0.15)" : "rgba(0,53,189,0.08)", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="construct-outline" size={48} color={PRIMARY} />
          </View>
          <Text style={{ fontSize: 20, fontWeight: "700", color: colors.text, textAlign: "center" }}>
            {lo ? "QR Scanner" : "QR Scanner"}
          </Text>
          <Text style={{ fontSize: 14, color: colors.textMuted, textAlign: "center", lineHeight: 22 }}>
            {lo
              ? "ຕ້ອງກຳນົດ route ຫຼື API scanner ກ່ອນເປີດໃຊ້"
              : "Configure a scanner route or API before enabling this module"}
          </Text>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [{
              backgroundColor: PRIMARY, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 32,
              opacity: pressed ? 0.85 : 1, marginTop: 8,
            }]}
          >
            <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}>{lo ? "ກັບຄືນ" : "Back"}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function ProductionLogModal({ lo, colors, isDark, onClose }: { lo: boolean; colors: any; isDark: boolean; onClose: () => void }) {
  const [mineral, setMineral] = useState("ທອງຄຳ");
  const [volume, setVolume] = useState("");
  const [site, setSite] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!volume || !site) {
      Alert.alert(lo ? "ຂໍ້ມູນບໍ່ຄົບ" : "Incomplete", lo ? "ກະລຸນາໃສ່ຂໍ້ມູນທັງໝົດ" : "Please fill all fields");
      return;
    }
    const qty = Number(volume);
    if (!Number.isFinite(qty) || qty <= 0) {
      Alert.alert(lo ? "ປະລິມານບໍ່ຖືກຕ້ອງ" : "Invalid Volume", lo ? "ກະລຸນາໃສ່ປະລິມານເປັນຕົວເລກ" : "Please enter a numeric volume");
      return;
    }
    setSubmitting(true);
    try {
      const now = new Date();
      const actualDate = now.toISOString().slice(0, 10);
      const res = await apiRequest("POST", "/api/production/actuals", {
        mineralType: mineral,
        quantity: qty,
        quantityUnit: "ton",
        actualDate,
        year: now.getFullYear(),
        remarks: site,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || (lo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Failed to submit"));
      setSubmitted(true);
    } catch (e: any) {
      Alert.alert(
        lo ? "ຜິດພາດ" : "Error",
        e?.message || (lo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Failed to submit"),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: isDark ? "#0a0e1f" : "#f4f6fb" }}>
        <View style={[{ width: 38, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 12, marginBottom: 8, backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.15)" }]} />
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)" }}>
          <Pressable onPress={onClose} hitSlop={8} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="chevron-down" size={22} color={colors.text} />
          </Pressable>
          <Text style={{ flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700", color: colors.text }}>
            {lo ? "ບັນທຶກການຜະລິດ" : "Production Log"}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 50 }}>
          {submitted ? (
            <View style={{ alignItems: "center", paddingVertical: 40, gap: 14 }}>
              <View style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: "rgba(22,163,74,0.12)", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="checkmark-circle" size={40} color="#16a34a" />
              </View>
              <Text style={{ fontSize: 18, fontWeight: "800", color: colors.text }}>{lo ? "ສົ່ງສຳເລັດ" : "Submitted"}</Text>
              <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: "center" }}>
                {lo ? "ບັນທຶກການຜະລິດຖືກສົ່ງແລ້ວ" : "Production log has been submitted successfully"}
              </Text>
              <Pressable onPress={() => setSubmitted(false)} style={{ backgroundColor: PRIMARY, borderRadius: 14, paddingHorizontal: 28, paddingVertical: 14 }}>
                <Text style={{ color: "#fff", fontWeight: "700" }}>{lo ? "ບັນທຶກໃໝ່" : "New Entry"}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={{ fontSize: 13, color: colors.textMuted }}>{new Date().toLocaleDateString("lo-LA")}</Text>
              {[
                { label: lo ? "ປະເພດແຮ່ທາດ" : "Mineral Type", value: mineral, setter: setMineral, placeholder: "ທອງຄຳ / Gold" },
                { label: lo ? "ປະລິມານ (ໂຕນ)" : "Volume (tons)", value: volume, setter: setVolume, placeholder: "0.00", keyboardType: "numeric" as const },
                { label: lo ? "ສະຖານທີ່ຂຸດຄົ້ນ" : "Mining Site", value: site, setter: setSite, placeholder: lo ? "ແຂວງ..." : "Province..." },
              ].map((field, i) => (
                <View key={i}>
                  <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textMuted, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.8 }}>
                    {field.label}
                  </Text>
                  <View style={{ backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.04)", borderRadius: 13, borderWidth: 1, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)", paddingHorizontal: 14, paddingVertical: 13 }}>
                    <TextInput
                      value={field.value}
                      onChangeText={field.setter}
                      placeholder={field.placeholder}
                      placeholderTextColor={colors.textMuted}
                      style={{ color: colors.text, fontSize: 15 }}
                      keyboardType={field.keyboardType || "default"}
                    />
                  </View>
                </View>
              ))}
              <Pressable
                onPress={handleSubmit}
                disabled={submitting}
                style={({ pressed }) => [{ backgroundColor: "#059669", borderRadius: 16, paddingVertical: 16, alignItems: "center", opacity: submitting ? 0.6 : pressed ? 0.85 : 1, marginTop: 8 }]}
              >
                <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700" }}>
                  {submitting ? (lo ? "ກຳລັງສົ່ງ..." : "Submitting...") : (lo ? "ສົ່ງລາຍງານ" : "Submit Report")}
                </Text>
              </Pressable>
            </>
          )}

          {/* Today's summary */}
          <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text, marginTop: 8 }}>{lo ? "ສະຫຼຸບມື້ນີ້" : "Today's Summary"}</Text>
          <GlassCard>
            {[
              { label: lo ? "ທອງຄຳ" : "Gold", value: "12.4t", color: "#d97706" },
              { label: lo ? "ທອງແດງ" : "Copper", value: "38.2t", color: "#b45309" },
              { label: lo ? "ໂປຕາດ" : "Potash", value: "96.0t", color: "#0f766e" },
            ].map((item, i) => (
              <View key={i} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                <Text style={{ fontSize: 13, color: colors.textMuted }}>{item.label}</Text>
                <Text style={{ fontSize: 13, fontWeight: "700", color: item.color }}>{item.value}</Text>
              </View>
            ))}
          </GlassCard>
        </ScrollView>
      </View>
    </Modal>
  );
}

export default function WorkSpaceScreen() {
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const lo = language === "lo";
  const webTop = Platform.OS === "web" ? 0 : 0;
  const webBottom = Platform.OS === "web" ? 34 : 0;

  const [search, setSearch] = useState("");
  const [qrModal, setQrModal] = useState(false);
  const [logModal, setLogModal] = useState(false);

  const liveCategories = useMemo(
    () =>
      CATEGORIES.map(cat => ({
        ...cat,
        modules: cat.modules.filter(m => !!m.route),
      })).filter(cat => cat.modules.length > 0),
    [],
  );
  const totalBadges = 0;

  const filteredCategories = useMemo(() => {
    if (!search.trim()) return liveCategories;
    const q = search.toLowerCase();
    return liveCategories.map(cat => ({
      ...cat,
      modules: cat.modules.filter(m =>
        m.titleLo.toLowerCase().includes(q) ||
        m.titleEn.toLowerCase().includes(q) ||
        m.subtitleLo.toLowerCase().includes(q) ||
        m.subtitleEn.toLowerCase().includes(q)
      ),
    })).filter(cat => cat.modules.length > 0);
  }, [liveCategories, search]);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handlePress = (mod: Module) => {
    haptic();
    if (mod.action === "qr_scan") { setQrModal(true); return; }
    if (mod.action === "production_log") { setLogModal(true); return; }
    if (mod.route) { router.push(mod.route); return; }
    Alert.alert(
      lo ? "ບໍ່ມີໜ້າປາຍທາງ" : "No Route Configured",
      lo ? `ໂມດູນ "${mod.titleLo}" ຍັງບໍ່ມີ route ໃນ app` : `Module "${mod.titleEn}" does not have an app route`,
      [{ text: lo ? "ຕົກລົງ" : "OK" }]
    );
  };

  const cardBg = isDark ? "rgba(255,255,255,0.06)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "#f0f2f8";

  return (
    <GradientBackground>
      <View style={[st.header, { paddingTop: insets.top + webTop + 12 }]}>
        <View style={st.titleRow}>
          <View>
            <View style={st.titleBadgeRow}>
              <Text style={[st.headerTitle, { color: colors.text }]}>
                {lo ? "ການຈັດການ" : "Management"}
              </Text>
              {totalBadges > 0 && (
                <View style={st.headerBadge}>
                  <Text style={st.headerBadgeText}>{formatNumber(totalBadges)}</Text>
                </View>
              )}
            </View>
          </View>
          <Pressable
            style={[st.notifBtn, {
              borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.12)",
              backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)",
            }]}
            onPress={() => { haptic(); router.push("/notifications"); }}
          >
            <Ionicons name="notifications-outline" size={22} color={colors.text} />
            {totalBadges > 0 && (
              <View style={st.notifBadge}>
                <Text style={st.notifBadgeText}>{totalBadges > 99 ? "99+" : totalBadges}</Text>
              </View>
            )}
          </Pressable>
        </View>

        {/* Search row */}
        <View style={st.searchRow}>
          <View style={[st.searchBar, {
            backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.05)",
            borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.12)",
          }]}>
            <Ionicons name="search" size={17} color={colors.textMuted} />
            <TextInput
              style={[st.searchInput, { color: colors.text }]}
              placeholder={lo ? "ຄົ້ນຫາເຄື່ອງມື..." : "Search tools..."}
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch("")} hitSlop={8}>
                <Ionicons name="close-circle" size={17} color={colors.textMuted} />
              </Pressable>
            )}
          </View>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: H_PAD,
          paddingBottom: insets.bottom + webBottom + 100,
          paddingTop: 8,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {filteredCategories.length === 0 ? (
          <View style={st.emptyState}>
            <View style={[st.emptyIconBox, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f4f5f7" }]}>
              <Ionicons name="search-outline" size={30} color={colors.textMuted} />
            </View>
            <Text style={[st.emptyText, { color: colors.textMuted }]}>
              {lo ? "ບໍ່ພົບເຄື່ອງມື" : "No tools found"}
            </Text>
          </View>
        ) : (
          filteredCategories.map(cat => (
            <View key={cat.id} style={st.categoryBlock}>
              <View style={st.catHeader}>
                <View style={[st.catIconChip, { backgroundColor: cat.iconBg }]}>
                  <Ionicons name={cat.icon} size={16} color={cat.iconColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[st.catTitle, { color: colors.text }]}>
                    {lo ? cat.titleLo : cat.titleEn}
                  </Text>
                  <Text style={[st.catSub, { color: colors.textMuted }]}>
                    {lo ? cat.subtitleLo : cat.subtitleEn}
                  </Text>
                </View>
                <View style={[st.catCountBadge, { backgroundColor: cat.iconBg }]}>
                  <Text style={[st.catCountText, { color: cat.iconColor }]}>
                    {cat.modules.length}
                  </Text>
                </View>
              </View>

              <View style={st.cardGrid}>
                {cat.modules.map(mod => (
                  <Pressable
                    key={mod.id}
                    onPress={() => handlePress(mod)}
                    style={({ pressed }) => [
                      st.card,
                      {
                        backgroundColor: cardBg,
                        borderColor: cardBorder,
                        opacity: pressed ? 0.85 : 1,
                        transform: pressed ? [{ scale: 0.97 }] : [],
                      },
                    ]}
                  >
                    <View style={[st.cardIconBox, { backgroundColor: mod.iconBg }]}>
                      <Ionicons name={mod.icon} size={22} color={mod.iconColor} />
                    </View>
                    <View style={st.cardTextWrap}>
                      <Text style={[st.cardTitle, { color: colors.text }]} numberOfLines={2}>
                        {lo ? mod.titleLo : mod.titleEn}
                      </Text>
                      <Text style={[st.cardSub, { color: colors.textMuted }]} numberOfLines={2}>
                        {lo ? mod.subtitleLo : mod.subtitleEn}
                      </Text>
                    </View>
                    <View style={st.cardArrow}>
                      <Ionicons name={mod.action ? "flash" : "chevron-forward"} size={13} color={mod.iconColor} />
                    </View>
                  </Pressable>
                ))}
                {cat.modules.length % 2 !== 0 && <View style={{ width: CARD_W }} />}
              </View>
            </View>
          ))
        )}

      </ScrollView>

      {qrModal && <QRScanModal lo={lo} colors={colors} isDark={isDark} onClose={() => setQrModal(false)} />}
      {logModal && <ProductionLogModal lo={lo} colors={colors} isDark={isDark} onClose={() => setLogModal(false)} />}
    </GradientBackground>
  );
}

const st = StyleSheet.create({
  header: { paddingHorizontal: H_PAD, paddingBottom: 14 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  headerLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 2 },
  titleBadgeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  headerBadge: { backgroundColor: "#ef4444", borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, minWidth: 22, alignItems: "center" },
  headerBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  notifBtn: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  notifBadge: { position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: "#ef4444", borderWidth: 2, borderColor: "#fff", alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  notifBadgeText: { fontSize: 9, fontWeight: "700", color: "#fff" },
  quickRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  quickBtn: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 13, borderWidth: 1 },
  quickLabel: { fontSize: 13, fontWeight: "700" },
  searchRow: { flexDirection: "row", gap: 10 },
  searchBar: { flex: 1, flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 14, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  categoryBlock: { marginBottom: 20 },
  catHeader: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 4, paddingVertical: 8, marginBottom: 12 },
  catIconChip: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  catTitle: { fontSize: 14, fontWeight: "700" },
  catSub: { fontSize: 11, fontWeight: "500", marginTop: 1 },
  catCountBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  catCountText: { fontSize: 13, fontWeight: "800" },
  cardGrid: { flexDirection: "row", flexWrap: "wrap", gap: CARD_GAP },
  // Flat card — drop shadow removed; the border + background contrast is
  // enough separation against the gradient page background.
  card: {
    width: CARD_W, borderRadius: 20, borderWidth: 1, padding: 14, gap: 10, minHeight: 140, justifyContent: "space-between",
  },
  cardIconBox: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  cardBadge: { position: "absolute", top: 12, right: 12, backgroundColor: "#ef4444", borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2, minWidth: 20, alignItems: "center" },
  cardBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  cardTextWrap: { flex: 1, gap: 3 },
  cardTitle: { fontSize: 13, fontWeight: "700", lineHeight: 18 },
  cardSub: { fontSize: 11, fontWeight: "500", lineHeight: 15 },
  cardArrow: { alignSelf: "flex-end" },
  emptyState: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyIconBox: { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 15, fontWeight: "500" },
  footer: { textAlign: "center", fontSize: 11, fontWeight: "500", paddingVertical: 20 },
});

import React, { useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useQuery } from "@tanstack/react-query";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;

const SERVICE_CONFIG: Record<string, {
  color: string;
  icon: string;
  name: { lo: string; en: string };
  desc: { lo: string; en: string };
  features: { icon: string; lo: string; en: string }[];
  contacts: { icon: string; lo: string; en: string; value: string }[];
}> = {
  road: {
    color: "#0891b2",
    icon: "car",
    name: { lo: "ຖະໜົນ ແລະ ພື້ນຖານໂຄງລ່າງ", en: "Road & Infrastructure" },
    desc: {
      lo: "ບໍລິການກ່ຽວກັບການກໍ່ສ້າງ, ສ້ອມແປງ ແລະ ບຳລຸງຮັກສາຖະໜົນ ແລະ ໂຄງລ່າງພື້ນຖານ",
      en: "Services related to road construction, repair, maintenance and infrastructure development",
    },
    features: [
      { icon: "construct", lo: "ແຈ້ງສ້ອມແປງຖະໜົນ", en: "Report Road Repair" },
      { icon: "map", lo: "ແຜນທີ່ໂຄງການ", en: "Project Map" },
      { icon: "document-text", lo: "ຂໍອະນຸຍາດຂຸດຖະໜົນ", en: "Road Excavation Permit" },
      { icon: "alert-circle", lo: "ແຈ້ງຖະໜົນເປ່ເພ", en: "Report Damaged Road" },
      { icon: "time", lo: "ຕິດຕາມສະຖານະ", en: "Track Status" },
      { icon: "call", lo: "ຕິດຕໍ່ກົມທາງ", en: "Contact Road Dept" },
    ],
    contacts: [
      { icon: "call", lo: "ສາຍດ່ວນ", en: "Hotline", value: "1518" },
      { icon: "mail", lo: "ອີເມວ", en: "Email", value: "road@mpwt.gov.la" },
      { icon: "location", lo: "ທີ່ຢູ່", en: "Address", value: "ກະຊວງໂຍທາທິການ, ນະຄອນຫຼວງ" },
    ],
  },
  pw_payment: {
    color: "#f59e0b",
    icon: "card",
    name: { lo: "ການຊຳລະ ແລະ ຄ່າທຳນຽມ", en: "Payment & Fees" },
    desc: {
      lo: "ບໍລິການຊຳລະຄ່າທຳນຽມ, ຄ່າບໍລິການ ແລະ ຄ່າໃຊ້ຈ່າຍຕ່າງໆ ຂອງກະຊວງໂຍທາທິການ",
      en: "Pay fees, service charges and various expenses for Ministry of Finance services",
    },
    features: [
      { icon: "card", lo: "ຊຳລະຄ່າທຳນຽມ", en: "Pay Fees" },
      { icon: "receipt", lo: "ໃບຮັບເງິນ", en: "Payment Receipts" },
      { icon: "time", lo: "ປະຫວັດການຊຳລະ", en: "Payment History" },
      { icon: "calculator", lo: "ຄິດໄລ່ຄ່າທຳນຽມ", en: "Fee Calculator" },
      { icon: "notifications", lo: "ແຈ້ງເຕືອນ", en: "Payment Reminders" },
      { icon: "help-circle", lo: "ຊ່ວຍເຫຼືອ", en: "Help" },
    ],
    contacts: [
      { icon: "call", lo: "ສາຍດ່ວນ", en: "Hotline", value: "1519" },
      { icon: "mail", lo: "ອີເມວ", en: "Email", value: "payment@mpwt.gov.la" },
      { icon: "location", lo: "ທີ່ຢູ່", en: "Address", value: "ກະຊວງໂຍທາທິການ, ນະຄອນຫຼວງ" },
    ],
  },
  complaint: {
    color: "#ef4444",
    icon: "megaphone",
    name: { lo: "ຮ້ອງທຸກ ແລະ ຄຳຄິດເຫັນ", en: "Complaints & Feedback" },
    desc: {
      lo: "ສົ່ງຄຳຮ້ອງທຸກ, ຄຳຄິດເຫັນ ແລະ ຂໍ້ສະເໜີກ່ຽວກັບການບໍລິການຂອງກະຊວງ",
      en: "Submit complaints, feedback and suggestions about ministry services",
    },
    features: [
      { icon: "create", lo: "ສົ່ງຄຳຮ້ອງທຸກ", en: "Submit Complaint" },
      { icon: "chatbubbles", lo: "ຕິດຕາມຄຳຮ້ອງທຸກ", en: "Track Complaint" },
      { icon: "star", lo: "ໃຫ້ຄະແນນບໍລິການ", en: "Rate Service" },
      { icon: "document-text", lo: "ສົ່ງຄຳຄິດເຫັນ", en: "Submit Feedback" },
      { icon: "call", lo: "ໂທຫາສູນບໍລິການ", en: "Call Service Center" },
      { icon: "help-circle", lo: "ຄຳຖາມທີ່ພົບເລື້ອຍ", en: "FAQ" },
    ],
    contacts: [
      { icon: "call", lo: "ສາຍດ່ວນ", en: "Hotline", value: "1520" },
      { icon: "mail", lo: "ອີເມວ", en: "Email", value: "complaint@mpwt.gov.la" },
      { icon: "location", lo: "ທີ່ຢູ່", en: "Address", value: "ກະຊວງໂຍທາທິການ, ນະຄອນຫຼວງ" },
    ],
  },
  project: {
    color: "#06b6d4",
    icon: "layers",
    name: { lo: "ໂຄງການ", en: "Projects" },
    desc: {
      lo: "ຕິດຕາມໂຄງການພັດທະນາ ແລະ ກໍ່ສ້າງຕ່າງໆ ຂອງກະຊວງໂຍທາທິການ",
      en: "Track development and construction projects of the Ministry of Finance",
    },
    features: [
      { icon: "list", lo: "ລາຍການໂຄງການ", en: "Project List" },
      { icon: "map", lo: "ແຜນທີ່ໂຄງການ", en: "Project Map" },
      { icon: "stats-chart", lo: "ລາຍງານຄວາມຄືບໜ້າ", en: "Progress Reports" },
      { icon: "document-text", lo: "ເອກະສານໂຄງການ", en: "Project Documents" },
      { icon: "people", lo: "ທີມງານ", en: "Team" },
      { icon: "calendar", lo: "ຕາຕະລາງ", en: "Schedule" },
    ],
    contacts: [
      { icon: "call", lo: "ສາຍດ່ວນ", en: "Hotline", value: "1521" },
      { icon: "mail", lo: "ອີເມວ", en: "Email", value: "projects@mpwt.gov.la" },
      { icon: "location", lo: "ທີ່ຢູ່", en: "Address", value: "ກະຊວງໂຍທາທິການ, ນະຄອນຫຼວງ" },
    ],
  },
  driver_license: {
    color: "#10b981",
    icon: "card",
    name: { lo: "ໃບຂັບຂີ່", en: "Driver's License" },
    desc: {
      lo: "ບໍລິການກ່ຽວກັບໃບຂັບຂີ່: ຂໍໃໝ່, ຕໍ່ອາຍຸ, ປ່ຽນປະເພດ ແລະ ກວດສອບຄະແນນ",
      en: "Driver's license services: new applications, renewals, type changes and demerit points",
    },
    features: [
      { icon: "card", lo: "ຂໍໃບຂັບຂີ່ໃໝ່", en: "New License" },
      { icon: "refresh", lo: "ຕໍ່ອາຍຸ", en: "Renewal" },
      { icon: "swap-horizontal", lo: "ປ່ຽນປະເພດ", en: "Change Type" },
      { icon: "analytics", lo: "ກວດສອບຄະແນນ", en: "Check Points" },
    ],
    contacts: [
      { icon: "call", lo: "ສາຍດ່ວນ", en: "Hotline", value: "1515" },
      { icon: "mail", lo: "ອີເມວ", en: "Email", value: "license@dot.gov.la" },
    ],
  },
  inspection_fee: {
    color: "#f59e0b",
    icon: "clipboard",
    name: { lo: "ກວດກາ & ຄ່າທຳນຽມ", en: "Inspection & Fees" },
    desc: {
      lo: "ກວດກາສະພາບລົດ, ຊຳລະຄ່າປັບ ແລະ ກວດສອບຄ່າຄ້າງຊຳລະ",
      en: "Vehicle inspection, pay fines and check outstanding fees",
    },
    features: [
      { icon: "checkmark-done-circle", lo: "ກວດກາປະຈຳປີ", en: "Annual Inspection" },
      { icon: "wallet", lo: "ຊຳລະຄ່າປັບ", en: "Pay Fines" },
      { icon: "alert-circle", lo: "ກວດຄ່າຄ້າງ", en: "Check Outstanding" },
    ],
    contacts: [
      { icon: "call", lo: "ສາຍດ່ວນ", en: "Hotline", value: "1516" },
      { icon: "mail", lo: "ອີເມວ", en: "Email", value: "inspect@dot.gov.la" },
    ],
  },
  vehicle_service: {
    color: "#f97316",
    icon: "build",
    name: { lo: "ບໍລິການລົດ", en: "Vehicle Services" },
    desc: {
      lo: "ປະກັນໄພ, ບໍລິການສ້ອມແປງ ແລະ ຊ່ວຍເຫຼືອສຸກເສີນ",
      en: "Insurance, repair services and emergency roadside assistance",
    },
    features: [
      { icon: "shield-checkmark", lo: "ປະກັນໄພ", en: "Insurance" },
      { icon: "build", lo: "ບໍລິການສ້ອມ", en: "Repair" },
      { icon: "call", lo: "ຊ່ວຍເຫຼືອສຸກເສີນ", en: "Emergency Help" },
    ],
    contacts: [
      { icon: "call", lo: "ສາຍດ່ວນສຸກເສີນ", en: "Emergency Hotline", value: "1517" },
    ],
  },
  incident_report: {
    color: "#ef4444",
    icon: "warning",
    name: { lo: "ແຈ້ງເຫດ & ລາຍງານ", en: "Incident & Reports" },
    desc: {
      lo: "ແຈ້ງອຸບັດເຫດ, ລົດຖືກລັກ ແລະ ຕິດຕາມສະຖານະ",
      en: "Report accidents, stolen vehicles and track incident status",
    },
    features: [
      { icon: "warning", lo: "ແຈ້ງອຸບັດເຫດ", en: "Report Accident" },
      { icon: "alert-circle", lo: "ແຈ້ງລົດຖືກລັກ", en: "Report Theft" },
      { icon: "navigate", lo: "ຕິດຕາມສະຖານະ", en: "Track Status" },
    ],
    contacts: [
      { icon: "call", lo: "ສາຍດ່ວນ", en: "Emergency", value: "1191" },
    ],
  },
  appointment: {
    color: "#06b6d4",
    icon: "calendar",
    name: { lo: "ການນັດໝາຍ", en: "Appointments" },
    desc: {
      lo: "ຈອງຄິວກວດກາລົດ, ສອບເສັງໃບຂັບຂີ່ ແລະ ຕິດຕາມຄິວ",
      en: "Book vehicle inspection, driver's license test and track queue",
    },
    features: [
      { icon: "calendar", lo: "ຈອງຄິວກວດກາ", en: "Book Inspection" },
      { icon: "create", lo: "ຈອງຄິວສອບ", en: "Book Test" },
      { icon: "time", lo: "ຕິດຕາມຄິວ", en: "Track Queue" },
    ],
    contacts: [
      { icon: "call", lo: "ສາຍດ່ວນ", en: "Hotline", value: "1515" },
    ],
  },
  my_garage: {
    color: "#1a5ae8",
    icon: "home",
    name: { lo: "My Garage", en: "My Garage" },
    desc: {
      lo: "ເບິ່ງລົດຂອງຂ້ອຍ, ໃບຂັບຂີ່ ແລະ ເອກະສານດິຈິຕອນ",
      en: "View my vehicles, license and digital documents",
    },
    features: [
      { icon: "car-sport", lo: "ລົດຂອງຂ້ອຍ", en: "My Vehicles" },
      { icon: "card", lo: "ໃບຂັບຂີ່", en: "My License" },
      { icon: "document-text", lo: "ເອກະສານ", en: "Documents" },
    ],
    contacts: [],
  },
  consultant: {
    color: "#0891b2",
    icon: "school",
    name: { lo: "ທີ່ປຶກສາ", en: "Consulting" },
    desc: {
      lo: "ບໍລິການທີ່ປຶກສາດ້ານກໍ່ສ້າງ, ອອກແບບ, ວິສະວະກຳ ແລະ ສິ່ງແວດລ້ອມ",
      en: "Construction, design, engineering and environmental consulting services",
    },
    features: [
      { icon: "school", lo: "ທີ່ປຶກສາກໍ່ສ້າງ", en: "Construction Consulting" },
      { icon: "color-palette", lo: "ທີ່ປຶກສາອອກແບບ", en: "Design Consulting" },
      { icon: "layers", lo: "ວິສະວະກຳໂຄງສ້າງ", en: "Structural Engineering" },
      { icon: "leaf", lo: "ຜົນກະທົບສິ່ງແວດລ້ອມ", en: "Environmental Impact" },
      { icon: "git-merge", lo: "ຖະໜົນ/ໂຄງລ່າງ", en: "Road/Infrastructure" },
      { icon: "water", lo: "ນ້ຳປະປາ/ລະບາຍນ້ຳ", en: "Water/Drainage" },
    ],
    contacts: [
      { icon: "call", lo: "ສາຍດ່ວນ", en: "Hotline", value: "1518" },
      { icon: "mail", lo: "ອີເມວ", en: "Email", value: "consult@mpwt.gov.la" },
    ],
  },
};

const DEFAULT_CONFIG = {
  color: PRIMARY,
  icon: "apps",
  name: { lo: "ບໍລິການ", en: "Service" },
  desc: { lo: "ລາຍລະອຽດບໍລິການ", en: "Service details" },
  features: [],
  contacts: [],
};

export default function ServiceDetailScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const params = useLocalSearchParams<{ serviceId: string; serviceName?: string; serviceColor?: string }>();

  const serviceId = params.serviceId || "";
  const baseConfig = SERVICE_CONFIG[serviceId] || DEFAULT_CONFIG;

  // /api/system-config/hotlines provides per-service contact info. We merge it
  // into the static feature list so the user-visible "ສາຍດ່ວນ / ອີເມວ / ທີ່ຢູ່"
  // values come from a central, server-managed source instead of being baked
  // into the bundle.
  const { data: hotlines } = useQuery<Record<string, { hotline?: string; email?: string; address_lo?: string; address_en?: string }>>({
    queryKey: ["/api/system-config/hotlines"],
  });
  const config = React.useMemo(() => {
    const live = hotlines?.[serviceId];
    if (!live) return baseConfig;
    // Replace the contact rows that match by icon / kind.
    const contacts = baseConfig.contacts.map((c) => {
      const k = c.icon.toLowerCase();
      if ((k === "call" || k.includes("phone")) && live.hotline) return { ...c, value: live.hotline };
      if ((k === "mail" || k.includes("email")) && live.email) return { ...c, value: live.email };
      if (k.includes("location") || k.includes("pin")) {
        const addr = (lo ? live.address_lo : live.address_en) || live.address_lo;
        if (addr) return { ...c, value: addr };
      }
      return c;
    });
    return { ...baseConfig, contacts };
  }, [baseConfig, hotlines, serviceId, lo]);
  const sColor = params.serviceColor || config.color;

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleFeaturePress = (feature: { lo: string; en: string }) => {
    haptic();
    Alert.alert(
      lo ? feature.lo : feature.en,
      lo ? "ບໍລິການນີ້ກຳລັງພັດທະນາ" : "This service is under development"
    );
  };

  return (
    <GradientBackground>
      <View style={[styles.header, { paddingTop: insets.top + webTopInset + 8 }]}>
        <Pressable
          style={[styles.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]}
          onPress={() => { haptic(); router.back(); }}
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          {lo ? config.name.lo : config.name.en}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 100, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <GlassCard style={styles.heroCard}>
          <View style={[styles.heroIconCircle, { backgroundColor: sColor + "15" }]}>
            <Ionicons name={config.icon as any} size={48} color={sColor} />
          </View>
          <Text style={[styles.heroTitle, { color: colors.text }]}>
            {lo ? config.name.lo : config.name.en}
          </Text>
          <Text style={[styles.heroDesc, { color: colors.textSecondary }]}>
            {lo ? config.desc.lo : config.desc.en}
          </Text>
        </GlassCard>

        <View style={styles.sectionHeader}>
          <View style={[styles.sectionDot, { backgroundColor: sColor }]} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {lo ? "ບໍລິການທີ່ມີ" : "Available Services"}
          </Text>
        </View>

        <View style={styles.featuresGrid}>
          {config.features.map((feature, i) => (
            <Pressable
              key={i}
              style={{ width: "48%" }}
              onPress={() => handleFeaturePress(feature)}
            >
              <GlassCard style={styles.featureCard}>
                <View style={[styles.featureIconCircle, { backgroundColor: sColor + "12" }]}>
                  <Ionicons name={feature.icon as any} size={24} color={sColor} />
                </View>
                <Text style={[styles.featureLabel, { color: colors.text }]} numberOfLines={2}>
                  {lo ? feature.lo : feature.en}
                </Text>
                <View style={[styles.featureArrow, { backgroundColor: sColor + "10" }]}>
                  <Ionicons name="chevron-forward" size={14} color={sColor} />
                </View>
              </GlassCard>
            </Pressable>
          ))}
        </View>

        {config.contacts.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionDot, { backgroundColor: sColor }]} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {lo ? "ຂໍ້ມູນຕິດຕໍ່" : "Contact Info"}
              </Text>
            </View>
            <GlassCard style={styles.contactCard}>
              {config.contacts.map((contact, i) => (
                <View
                  key={i}
                  style={[
                    styles.contactItem,
                    i < config.contacts.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
                  ]}
                >
                  <View style={[styles.contactIconCircle, { backgroundColor: sColor + "12" }]}>
                    <Ionicons name={contact.icon as any} size={18} color={sColor} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.contactLabel, { color: colors.textMuted }]}>
                      {lo ? contact.lo : contact.en}
                    </Text>
                    <Text style={[styles.contactValue, { color: colors.text }]}>
                      {contact.value}
                    </Text>
                  </View>
                </View>
              ))}
            </GlassCard>
          </>
        )}
      </ScrollView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 12,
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
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  scroll: { flex: 1 },
  heroCard: {
    alignItems: "center",
    padding: 28,
    marginBottom: 20,
  },
  heroIconCircle: {
    width: 88,
    height: 88,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 8,
  },
  heroDesc: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    marginTop: 4,
  },
  sectionDot: {
    width: 4,
    height: 16,
    borderRadius: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  featuresGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 20,
  },
  featureCard: {
    padding: 16,
    alignItems: "center",
    gap: 10,
  },
  featureIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  featureLabel: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 18,
  },
  featureArrow: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  contactCard: {
    padding: 4,
    marginBottom: 20,
  },
  contactItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  contactIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  contactLabel: {
    fontSize: 11,
    fontWeight: "500",
  },
  contactValue: {
    fontSize: 14,
    fontWeight: "600",
    marginTop: 2,
  },
  statusBanner: {
    padding: 16,
    marginBottom: 20,
  },
  statusBannerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  statusBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  statusBannerTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 4,
  },
  statusBannerDesc: {
    fontSize: 12,
    lineHeight: 18,
  },
});

import React from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;

type IconName = keyof typeof Ionicons.glyphMap;

type AboutRow = {
  icon: IconName;
  title: string;
  body: string;
  color: string;
};

type DetailRow = {
  label: string;
  value: string;
};

const vibrate = () => {
  if (Platform.OS !== "web") {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
};

export default function AboutScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { colors } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";

  const modules: AboutRow[] = [
    {
      icon: "diamond-outline",
      title: lo ? "ຈັດການແຮ່ທາດ" : "Mineral Operations",
      body: lo
        ? "ຄຸ້ມຄອງໂກຕາ, ການຂາຍ, ການຜະລິດ, ຄຸນນະພາບ ແລະ ການເຄື່ອນຍ້າຍແຮ່ທາດ."
        : "Manages quotas, sales, production, quality, and mineral movement workflows.",
      color: PRIMARY,
    },
    {
      icon: "cash-outline",
      title: lo ? "ລາຍຮັບລັດ" : "Government Revenue",
      body: lo
        ? "ຕິດຕາມຄ່າພາສີ, ອາກອນ, ຄ່າພາກຫຼວງ, ຄ່າທຳນຽມ, ຄ່າສຳປະທານ ແລະ ຄ່າປັບໃໝ."
        : "Tracks customs, tax, royalty, fees, concession fees, and fines.",
      color: "#10b981",
    },
    {
      icon: "qr-code-outline",
      title: lo ? "ການຂົນສົ່ງ ແລະ QR" : "Transport and QR",
      body: lo
        ? "ອອກ manifest, ກວດ QR, ຕິດຕາມລົດບັນທຸກ ແລະ ຢືນຢັນຈຸດກວດ."
        : "Issues manifests, verifies QR codes, tracks trucks, and confirms checkpoint duties.",
      color: "#0891b2",
    },
    {
      icon: "people-outline",
      title: lo ? "ບົດບາດຜູ້ໃຊ້" : "User Roles",
      body: lo
        ? "ຮອງຮັບບໍລິສັດ, ເຈົ້າໜ້າທີ່, ຜູ້ດູແລ, ຜູ້ປະຕິບັດງານ ແລະ ຜູ້ອະນຸມັດຕາມສິດ."
        : "Supports company, officer, administrator, operator, and approval roles with permission-based access.",
      color: "#f59e0b",
    },
  ];

  const details: DetailRow[] = [
    {
      label: lo ? "ຊື່ລະບົບ" : "System Name",
      value: lo ? "ລະບົບຕິດຕາມແຮ່ທາດ" : "Mineral Tracking System",
    },
    {
      label: lo ? "ຊື່ຫຍໍ້" : "Short Name",
      value: "MTS",
    },
    {
      label: lo ? "ເວີຊັນແອັບ" : "App Version",
      value: "1.0.0",
    },
    {
      label: lo ? "ແພລດຟອມ" : "Platform",
      value: lo ? "iOS, Android, Web" : "iOS, Android, Web",
    },
  ];

  return (
    <GradientBackground>
      <View style={[styles.header, { paddingTop: insets.top + webTopInset + 8 }]}>
        <Pressable
          onPress={() => {
            vibrate();
            router.back();
          }}
          style={styles.backBtn}
          hitSlop={12}
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {lo ? "ກ່ຽວກັບ" : "About"}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + webBottomInset + 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.heroCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={[styles.logoMark, { backgroundColor: PRIMARY + "16" }]}>
            <Ionicons name="cube-outline" size={34} color={PRIMARY} />
          </View>
          <Text style={[styles.appName, { color: colors.text }]}>MTS</Text>
          <Text style={[styles.appFullName, { color: colors.textSecondary }]}>
            {lo ? "Mineral Tracking System" : "Mineral Tracking System"}
          </Text>
          <Text style={[styles.heroBody, { color: colors.textSecondary }]}>
            {lo
              ? "ແອັບສຳລັບຕິດຕາມວົງຈອນວຽກແຮ່ທາດ ຕັ້ງແຕ່ການຂໍອະນຸຍາດ, ການຜະລິດ, ການຂົນສົ່ງ, ລາຍຮັບລັດ ໄປຈົນເຖິງການກວດສອບ."
              : "An application for tracking mineral workflows from permits, production, transport, and government revenue through to inspection."}
          </Text>
        </View>

        <SectionTitle
          color={colors.text}
          dotColor={PRIMARY}
          title={lo ? "ພາບລວມລະບົບ" : "System Overview"}
        />
        <GlassCard style={styles.infoCard}>
          <Text style={[styles.paragraph, { color: colors.textSecondary }]}>
            {lo
              ? "MTS ຖືກອອກແບບໃຫ້ລວມຂໍ້ມູນສຳຄັນຂອງການຄຸ້ມຄອງແຮ່ທາດໄວ້ໃນລະບົບດຽວ. ຜູ້ໃຊ້ແຕ່ລະບົດບາດຈະເຫັນເມນູ ແລະ ຂໍ້ມູນຕາມສິດຂອງຕົນ."
              : "MTS brings key mineral management data into one system. Each user role sees menus and data based on its assigned permissions."}
          </Text>
        </GlassCard>

        <SectionTitle
          color={colors.text}
          dotColor="#10b981"
          title={lo ? "ໂມດູນຫຼັກ" : "Core Modules"}
        />
        <GlassCard style={styles.card}>
          {modules.map((item, index) => (
            <View
              key={item.title}
              style={[
                styles.moduleRow,
                index < modules.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.divider,
                },
              ]}
            >
              <View style={[styles.rowIcon, { backgroundColor: item.color + "14" }]}>
                <Ionicons name={item.icon} size={19} color={item.color} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>{item.title}</Text>
                <Text style={[styles.rowBody, { color: colors.textSecondary }]}>{item.body}</Text>
              </View>
            </View>
          ))}
        </GlassCard>

        <SectionTitle
          color={colors.text}
          dotColor="#0891b2"
          title={lo ? "ຂໍ້ມູນແອັບ" : "Application Details"}
        />
        <GlassCard style={styles.card}>
          {details.map((item, index) => (
            <View
              key={item.label}
              style={[
                styles.detailRow,
                index < details.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.divider,
                },
              ]}
            >
              <Text style={[styles.detailLabel, { color: colors.textMuted }]}>{item.label}</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>{item.value}</Text>
            </View>
          ))}
        </GlassCard>

        <View style={[styles.ownerCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Ionicons name="business-outline" size={22} color={PRIMARY} />
          <View style={styles.ownerText}>
            <Text style={[styles.ownerTitle, { color: colors.text }]}>
              {lo ? "ໜ່ວຍງານເຈົ້າຂອງລະບົບ" : "System Owner"}
            </Text>
            <Text style={[styles.ownerBody, { color: colors.textSecondary }]}>
              {lo
                ? "ກະຊວງໂຍທາທິການ ແລະ ຂົນສົ່ງ, ສປປ ລາວ"
                : "Ministry of Public Works and Transport, Lao PDR"}
            </Text>
          </View>
        </View>

        <Text style={[styles.footerText, { color: colors.textMuted }]}>
          {lo
            ? "© 2026 Mineral Tracking System. ສະຫງວນລິຂະສິດ."
            : "© 2026 Mineral Tracking System. All rights reserved."}
        </Text>
      </ScrollView>
    </GradientBackground>
  );
}

function SectionTitle({ title, color, dotColor }: { title: string; color: string; dotColor: string }) {
  return (
    <View style={styles.sectionTitleRow}>
      <View style={[styles.sectionDot, { backgroundColor: dotColor }]} />
      <Text style={[styles.sectionTitle, { color }]}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  headerSpacer: {
    width: 36,
    height: 36,
  },
  scroll: {
    flex: 1,
  },
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
    marginBottom: 24,
  },
  logoMark: {
    width: 68,
    height: 68,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  appName: {
    fontSize: 30,
    fontWeight: "900",
  },
  appFullName: {
    fontSize: 13,
    fontWeight: "700",
    marginTop: 2,
  },
  heroBody: {
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 12,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  sectionDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  infoCard: {
    padding: 16,
    marginBottom: 20,
  },
  paragraph: {
    fontSize: 14,
    lineHeight: 22,
  },
  card: {
    padding: 0,
    overflow: "hidden",
    marginBottom: 20,
  },
  moduleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 3,
  },
  rowBody: {
    fontSize: 13,
    lineHeight: 20,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  detailLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: "500",
  },
  detailValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "right",
  },
  ownerCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
  },
  ownerText: {
    flex: 1,
  },
  ownerTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 4,
  },
  ownerBody: {
    fontSize: 13,
    lineHeight: 20,
  },
  footerText: {
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
  },
});

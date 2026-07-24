import React from "react";
import {
  Linking,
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

type HelpRow = {
  icon: IconName;
  title: string;
  body: string;
};

type ContactRow = {
  icon: IconName;
  title: string;
  value: string;
  url?: string;
};

const vibrate = () => {
  if (Platform.OS !== "web") {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }
};

export default function HelpScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { colors } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";

  const quickSteps: HelpRow[] = [
    {
      icon: "log-in-outline",
      title: lo ? "ເຂົ້າລະບົບ" : "Sign in",
      body: lo
        ? "ໃຊ້ເບີໂທ ຫຼື ອີເມວທີ່ລົງທະບຽນໄວ້. ຖ້າລືມລະຫັດຜ່ານ ໃຫ້ຕິດຕໍ່ຜູ້ດູແລລະບົບ."
        : "Use your registered phone number or email. If you forget your password, contact the system administrator.",
    },
    {
      icon: "document-text-outline",
      title: lo ? "ສົ່ງຄຳຂໍ ແລະ ເອກະສານ" : "Submit requests and documents",
      body: lo
        ? "ເຂົ້າໜ້າ Workspace ຫຼື Requests, ເລືອກປະເພດວຽກ, ກວດຂໍ້ມູນ ແລະ ແນບເອກະສານກ່ອນສົ່ງ."
        : "Open Workspace or Requests, choose the workflow type, review the details, and attach required files before submitting.",
    },
    {
      icon: "notifications-outline",
      title: lo ? "ຕິດຕາມແຈ້ງເຕືອນ" : "Track notifications",
      body: lo
        ? "ກວດແຈ້ງເຕືອນເພື່ອຮູ້ສະຖານະຄຳຂໍ, ການອະນຸມັດ, ໃບແຈ້ງຊຳລະ ແລະ ວຽກທີ່ຕ້ອງດຳເນີນການ."
        : "Check notifications for request status, approvals, billing notices, and work that needs your action.",
    },
  ];

  const faqItems: HelpRow[] = [
    {
      icon: "shield-checkmark-outline",
      title: lo ? "ຂໍ້ມູນບໍ່ສະແດງ ຫຼື ຂຶ້ນໜ້າວ່າງ?" : "Data is missing or the page is empty?",
      body: lo
        ? "ກວດການເຊື່ອມຕໍ່, ດຶງໜ້າລົງເພື່ອ refresh, ແລະ ລອງເຂົ້າລະບົບໃໝ່ຖ້າ session ໝົດອາຍຸ."
        : "Check your connection, pull down to refresh, and sign in again if the session has expired.",
    },
    {
      icon: "time-outline",
      title: lo ? "ຄຳຂໍຢູ່ສະຖານະລໍຖ້າດົນ?" : "A request has been pending for too long?",
      body: lo
        ? "ກວດວ່າເອກະສານຄົບຖ້ວນແລ້ວບໍ່. ຖ້າຄົບແລ້ວ ໃຫ້ແຈ້ງເລກອ້າງອີງຄຳຂໍໃຫ້ຈຸດບໍລິການ."
        : "Make sure all required documents are complete. If they are complete, send the request reference number to support.",
    },
    {
      icon: "lock-closed-outline",
      title: lo ? "ເປີດໜ້າບາງອັນບໍ່ໄດ້?" : "Cannot open some screens?",
      body: lo
        ? "ບາງໜ້າເປີດໄດ້ຕາມບົດບາດ ແລະ ສິດທີ່ຖືກກຳນົດ. ຕິດຕໍ່ຜູ້ດູແລຖ້າຄິດວ່າສິດຂອງທ່ານບໍ່ຖືກຕ້ອງ."
        : "Some screens depend on your role and permissions. Contact an administrator if your access looks incorrect.",
    },
  ];

  const contacts: ContactRow[] = [
    {
      icon: "call-outline",
      title: lo ? "ສາຍດ່ວນຊ່ວຍເຫຼືອ" : "Support Hotline",
      value: "+856 21 412 250",
      url: "tel:+85621412250",
    },
    {
      icon: "mail-outline",
      title: lo ? "ອີເມວສະໜັບສະໜູນ" : "Support Email",
      value: "support@mts.gov.la",
      url: "mailto:support@mts.gov.la",
    },
    {
      icon: "business-outline",
      title: lo ? "ຈຸດບໍລິການ" : "Service Desk",
      value: lo
        ? "ກະຊວງໂຍທາທິການ ແລະ ຂົນສົ່ງ, ນະຄອນຫຼວງວຽງຈັນ"
        : "Ministry of Public Works and Transport, Vientiane Capital",
    },
  ];

  const openContact = async (url?: string) => {
    if (!url) return;
    vibrate();
    const supported = await Linking.canOpenURL(url);
    if (supported) await Linking.openURL(url);
  };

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
          {lo ? "ຊ່ວຍເຫຼືອ" : "Help"}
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
          <View style={[styles.heroIcon, { backgroundColor: PRIMARY + "15" }]}>
            <Ionicons name="help-buoy-outline" size={28} color={PRIMARY} />
          </View>
          <Text style={[styles.heroTitle, { color: colors.text }]}>
            {lo ? "ສູນຊ່ວຍເຫຼືອ MTS" : "MTS Help Center"}
          </Text>
          <Text style={[styles.heroBody, { color: colors.textSecondary }]}>
            {lo
              ? "ຄູ່ມືສັ້ນ ຄຳຖາມທີ່ພົບເລື້ອຍ ແລະ ຊ່ອງທາງຕິດຕໍ່ສຳລັບການໃຊ້ງານລະບົບຕິດຕາມແຮ່ທາດ."
              : "Short guides, frequently asked questions, and support channels for using the Mineral Tracking System."}
          </Text>
        </View>

        <SectionTitle
          color={colors.text}
          dotColor={PRIMARY}
          title={lo ? "ເລີ່ມຕົ້ນໃຊ້ງານ" : "Getting Started"}
        />
        <GlassCard style={styles.card}>
          {quickSteps.map((item, index) => (
            <InfoRow
              key={item.title}
              item={item}
              isLast={index === quickSteps.length - 1}
              colors={colors}
            />
          ))}
        </GlassCard>

        <SectionTitle
          color={colors.text}
          dotColor="#f59e0b"
          title={lo ? "ຄຳຖາມທີ່ພົບເລື້ອຍ" : "Frequently Asked Questions"}
        />
        <GlassCard style={styles.card}>
          {faqItems.map((item, index) => (
            <InfoRow
              key={item.title}
              item={item}
              isLast={index === faqItems.length - 1}
              colors={colors}
            />
          ))}
        </GlassCard>

        <SectionTitle
          color={colors.text}
          dotColor="#10b981"
          title={lo ? "ຕິດຕໍ່ຊ່ວຍເຫຼືອ" : "Contact Support"}
        />
        <GlassCard style={styles.card}>
          {contacts.map((item, index) => (
            <Pressable
              key={item.title}
              onPress={() => openContact(item.url)}
              disabled={!item.url}
              style={({ pressed }) => [
                styles.contactRow,
                index < contacts.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.divider,
                },
                pressed && item.url && { opacity: 0.7 },
              ]}
            >
              <View style={[styles.rowIcon, { backgroundColor: "#10b98118" }]}>
                <Ionicons name={item.icon} size={19} color="#10b981" />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>{item.title}</Text>
                <Text style={[styles.rowBody, { color: colors.textSecondary }]}>{item.value}</Text>
              </View>
              {item.url ? <Ionicons name="open-outline" size={18} color={colors.chevron} /> : null}
            </Pressable>
          ))}
        </GlassCard>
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

function InfoRow({
  item,
  isLast,
  colors,
}: {
  item: HelpRow;
  isLast: boolean;
  colors: {
    text: string;
    textSecondary: string;
    divider: string;
  };
}) {
  return (
    <View
      style={[
        styles.infoRow,
        !isLast && {
          borderBottomWidth: 1,
          borderBottomColor: colors.divider,
        },
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: PRIMARY + "12" }]}>
        <Ionicons name={item.icon} size={19} color={PRIMARY} />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>{item.title}</Text>
        <Text style={[styles.rowBody, { color: colors.textSecondary }]}>{item.body}</Text>
      </View>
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
  heroIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
  },
  heroBody: {
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 8,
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
  card: {
    padding: 0,
    overflow: "hidden",
    marginBottom: 20,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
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
});

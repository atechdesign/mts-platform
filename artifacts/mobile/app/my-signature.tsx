import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { GradientBackground } from "@/components/GradientBackground";
import { LaoText as Text } from "@/components/LaoText";
import { SignatureEnrollmentPanel } from "@/components/signature/SignatureEnrollmentPanel";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";

export default function MySignatureScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const contact = user?.phone || user?.email || "—";

  return (
    <GradientBackground>
      <View style={[st.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={() => router.back()}
          style={[st.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)" }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[st.title, { color: colors.text }]}>
            {lo ? "ລາຍເຊັນ & ຕາປະທັບ" : "Signature & Stamp"}
          </Text>
          <Text style={[st.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
            {lo ? "ສຳລັບການອະນຸມັດດ້ວຍ OTP" : "For OTP approval"} · {contact}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 28 }}
        showsVerticalScrollIndicator={false}
      >
        <SignatureEnrollmentPanel />
      </ScrollView>
    </GradientBackground>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
  backBtn: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 19, fontWeight: "900" },
  subtitle: { fontSize: 12, marginTop: 2 },
});

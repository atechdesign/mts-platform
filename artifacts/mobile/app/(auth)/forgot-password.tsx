import React from "react";
import { View, StyleSheet, Platform, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText as Text } from "@/components/LaoText";

const PRIMARY = "#0035BD";

export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const lo = language === "lo";

  const panelBg = isDark ? "rgba(30,33,58,0.85)" : "#ffffff";
  const panelBorder = isDark ? "rgba(255,255,255,0.1)" : "#f1f5f9";

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={colors.gradientColors as unknown as [string, string, ...string[]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 }]}>
        <View style={styles.topBar}>
          <Pressable
            style={[styles.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.6)", borderColor: isDark ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.8)" }]}
            onPress={() => { haptic(); router.back(); }}
          >
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.body}>
          <View style={styles.iconSection}>
            <View style={[styles.iconCircle, { backgroundColor: PRIMARY + "12" }]}>
              <Ionicons name="construct-outline" size={40} color={PRIMARY} />
            </View>
          </View>

          <View style={[styles.glassPanel, { backgroundColor: panelBg, borderColor: panelBorder }]}>
            <Text style={[styles.panelTitle, { color: colors.text }]}>
              {lo ? "ລືມລະຫັດຜ່ານ" : "Forgot Password"}
            </Text>
            <Text style={[styles.panelSubtitle, { color: colors.textSecondary }]}>
              {lo
                ? "ກະລຸນາຕິດຕໍ່ admin ເພື່ອ reset ລະຫັດຜ່ານ. ຟັງຊັນນີ້ກຳລັງພັດທະນາ."
                : "Please contact admin to reset password. This feature is under development."}
            </Text>

            <Pressable
              style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
              onPress={() => { haptic(); router.back(); }}
            >
              <Ionicons name="arrow-back" size={18} color="#fff" />
              <Text style={styles.actionBtnText}>{lo ? "ກັບຄືນ" : "Back"}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 20 },
  topBar: { flexDirection: "row", marginBottom: 8 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, justifyContent: "center" },
  iconSection: { alignItems: "center", marginBottom: 18 },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  glassPanel: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    gap: 16,
    alignItems: "center",
    ...Platform.select({
      ios: { shadowColor: "rgba(31,38,135,0.07)", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 1, shadowRadius: 32 },
      android: { elevation: 4 },
      default: {},
    }),
  },
  panelTitle: { fontSize: 22, fontWeight: "700", textAlign: "center" },
  panelSubtitle: { fontSize: 14, textAlign: "center", lineHeight: 22 },
  actionBtn: {
    marginTop: 8,
    height: 54,
    width: "100%",
    borderRadius: 18,
    backgroundColor: PRIMARY,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...Platform.select({
      ios: { shadowColor: PRIMARY, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 20 },
      android: { elevation: 8 },
      default: {},
    }),
  },
  actionBtnText: { fontSize: 16, fontWeight: "700", color: "#fff" },
});

import React from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
} from "react-native";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";

const OPERATOR_COLOR = "#059669";
const H_PAD = 20;

// Row shape of GET /api/checkpoint-scans (raw SELECT * — snake_case columns).
interface CheckpointScan {
  id: number;
  manifest_id: string | null;
  officer_name: string | null;
  checkpoint_name: string | null;
  scan_type: string | null;
  plate: string | null;
  result: string | null;
  notes: string | null;
  scanned_at: string | null;
}

// `result` is free text. Treat passage-like outcomes as "cleared" and
// stop/hold-like outcomes as "held"; everything else just counts as scanned.
function isHeldResult(r: string | null): boolean {
  const s = (r || "").toLowerCase();
  return /(held|hold|stop|block|reject|deny|denied|fail|invalid|expired)/.test(s);
}
function isClearedResult(r: string | null): boolean {
  const s = (r || "").toLowerCase();
  return /(clear|depart|pass|allow|valid|ok|approve|done|success)/.test(s);
}
function isSameLocalDay(iso: string | null): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

interface WorkTool {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  lo: string;
  en: string;
  subLo: string;
  subEn: string;
  color: string;
  badge?: number;
}

const CHECKPOINT_TOOLS: WorkTool[] = [
  { id: "qr", icon: "qr-code", lo: "ສະແກນ QR", en: "Scan QR Code", subLo: "ກວດ Permit ລົດ", subEn: "Verify truck permit", color: "#0035BD" },
];

const FIELD_TOOLS: WorkTool[] = [
  { id: "incident", icon: "warning", lo: "ລາຍງານເຫດການ", en: "Field Incident", subLo: "ສົ່ງເຂົ້າລະບົບ", subEn: "Submit to API", color: "#dc2626" },
];

export default function OperatorWorkspace() {
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const lo = language === "lo";

  // Live checkpoint scans — GET /api/checkpoint-scans returns a raw array
  // (latest first, capped at 200 by the API). Today's counts are computed
  // client-side for the summary strip.
  const { data: scansRaw } = useQuery<CheckpointScan[] | { data?: CheckpointScan[] }>({
    queryKey: ["/api/checkpoint-scans"],
  });
  const scans: CheckpointScan[] = Array.isArray(scansRaw)
    ? scansRaw
    : (scansRaw?.data ?? []);

  const todayScans = scans.filter((s) => isSameLocalDay(s.scanned_at));
  const scannedCount = todayScans.length;
  const clearedCount = todayScans.filter((s) => isClearedResult(s.result)).length;
  const heldCount = todayScans.filter((s) => isHeldResult(s.result)).length;

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // Scan QR opens the full checkpoint inspection flow (scan → dossier →
  // checklist → submit) on the shared /checkpoint-duties route.
  const openCheckpointScan = () => {
    haptic();
    router.push("/checkpoint-duties" as any);
  };

  const handleTool = (tool: WorkTool) => {
    haptic();
    if (tool.id === "qr") { router.push("/checkpoint-duties" as any); return; }
    if (tool.id === "incident") router.push("/field-incident" as any);
  };

  const cardBg = isDark ? "rgba(255,255,255,0.06)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "#f0f2f8";

  return (
    <GradientBackground>
      <View style={[st.header, { paddingTop: insets.top + webTop + 12 }]}>
        <Text style={[st.headerLabel, { color: isDark ? "rgba(52,211,153,0.65)" : "rgba(5,150,105,0.55)" }]}>
          {lo ? "ຜູ້ດຳເນີນງານ" : "OPERATOR"}
        </Text>
        <Text style={[st.headerTitle, { color: colors.text }]}>
          {lo ? "ເຄື່ອງມືເຮັດວຽກ" : "Workspace"}
        </Text>
        {/* Quick action bar */}
        <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
          <Pressable onPress={openCheckpointScan} style={({ pressed }) => [st.quickBtn, { backgroundColor: isDark ? "rgba(0,53,189,0.2)" : "rgba(0,53,189,0.08)", borderColor: isDark ? "rgba(0,53,189,0.4)" : "rgba(0,53,189,0.18)", opacity: pressed ? 0.8 : 1 }]}>
            <Ionicons name="qr-code" size={17} color="#0035BD" />
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#0035BD" }}>{lo ? "ສະແກນ QR" : "Scan QR"}</Text>
          </Pressable>
          <Pressable onPress={() => { haptic(); router.push("/field-incident" as any); }} style={({ pressed }) => [st.quickBtn, { backgroundColor: isDark ? "rgba(5,150,105,0.2)" : "rgba(5,150,105,0.08)", borderColor: isDark ? "rgba(5,150,105,0.4)" : "rgba(5,150,105,0.18)", opacity: pressed ? 0.8 : 1 }]}>
            <Ionicons name="clipboard" size={17} color={OPERATOR_COLOR} />
            <Text style={{ fontSize: 12, fontWeight: "700", color: OPERATOR_COLOR }}>{lo ? "ລາຍງານເຫດ" : "Incident"}</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: insets.bottom + 110, paddingTop: 8, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Today summary strip */}
        <LinearGradient colors={["#065f46", "#059669"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 18, padding: 16, flexDirection: "row", gap: 0 }}>
          {[
            { label: lo ? "ສະແກນ" : "Scans", value: String(scannedCount) },
            { label: lo ? "ຜ່ານດ່ານ" : "Cleared", value: String(clearedCount) },
            { label: lo ? "ຢຸດ" : "Held", value: String(heldCount) },
          ].map((s, i) => (
            <View key={i} style={{ flex: 1, alignItems: "center", borderRightWidth: i < 2 ? 1 : 0, borderRightColor: "rgba(255,255,255,0.2)" }}>
              <Text style={{ fontSize: 22, fontWeight: "900", color: "#fff" }}>{s.value}</Text>
              <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.7)", marginTop: 2 }}>{s.label}</Text>
            </View>
          ))}
        </LinearGradient>

        {/* Checkpoint tools */}
        <Text style={[st.sectionTitle, { color: colors.text }]}>{lo ? "ເຄື່ອງມືດ່ານ" : "Checkpoint Tools"}</Text>
        <View style={st.grid}>
          {CHECKPOINT_TOOLS.map(tool => (
            <Pressable key={tool.id} onPress={() => handleTool(tool)}
              style={({ pressed }) => [st.card, { backgroundColor: cardBg, borderColor: cardBorder, opacity: pressed ? 0.85 : 1, transform: pressed ? [{ scale: 0.97 }] : [] }]}>
              <View style={[st.cardIcon, { backgroundColor: tool.color + "14" }]}>
                <Ionicons name={tool.icon} size={22} color={tool.color} />
              </View>
              {tool.badge != null && tool.badge > 0 && (
                <View style={st.badge}>
                  <Text style={st.badgeText}>{tool.badge}</Text>
                </View>
              )}
              <Text style={[st.cardTitle, { color: colors.text }]} numberOfLines={2}>{lo ? tool.lo : tool.en}</Text>
              <Text style={[st.cardSub, { color: colors.textMuted }]} numberOfLines={2}>{lo ? tool.subLo : tool.subEn}</Text>
            </Pressable>
          ))}
        </View>

        {/* Field tools */}
        {FIELD_TOOLS.length > 0 && (
          <>
            <Text style={[st.sectionTitle, { color: colors.text }]}>{lo ? "ເຄື່ອງມືພາກສະໜາມ" : "Field Tools"}</Text>
            <View style={st.grid}>
              {FIELD_TOOLS.map(tool => (
                <Pressable key={tool.id} onPress={() => handleTool(tool)}
                  style={({ pressed }) => [st.card, { backgroundColor: cardBg, borderColor: cardBorder, opacity: pressed ? 0.85 : 1, transform: pressed ? [{ scale: 0.97 }] : [] }]}>
                  <View style={[st.cardIcon, { backgroundColor: tool.color + "14" }]}>
                    <Ionicons name={tool.icon} size={22} color={tool.color} />
                  </View>
                  <Text style={[st.cardTitle, { color: colors.text }]} numberOfLines={2}>{lo ? tool.lo : tool.en}</Text>
                  <Text style={[st.cardSub, { color: colors.textMuted }]} numberOfLines={2}>{lo ? tool.subLo : tool.subEn}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </GradientBackground>
  );
}

const st = StyleSheet.create({
  header: { paddingHorizontal: H_PAD, paddingBottom: 14 },
  headerLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 2 },
  headerTitle: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  quickBtn: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 13, borderWidth: 1 },
  sectionTitle: { fontSize: 15, fontWeight: "700", marginTop: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: {
    flexBasis: "48%", flexGrow: 1, minWidth: 150, borderRadius: 18, borderWidth: 1, padding: 14, gap: 8, minHeight: 130,
    ...Platform.select({ ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 10 }, android: { elevation: 3 }, default: {} }),
  },
  cardIcon: { width: 46, height: 46, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: 10, right: 10, backgroundColor: "#ef4444", borderRadius: 9, paddingHorizontal: 5, paddingVertical: 1, minWidth: 18, alignItems: "center" },
  badgeText: { color: "#fff", fontSize: 9, fontWeight: "800" },
  cardTitle: { fontSize: 13, fontWeight: "700", lineHeight: 17 },
  cardSub: { fontSize: 11, fontWeight: "500", lineHeight: 15 },
});

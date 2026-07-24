import React, { useCallback, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Location from "expo-location";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import Colors from "@/constants/colors";
import { apiRequest } from "@/lib/query-client";
import { useFeedback } from "@/lib/feedback-context";

const PRIMARY = Colors.primary;
const H_PAD = 16;

type IncidentType = "encroachment" | "safety" | "environment" | "other";
type Urgency = "low" | "normal" | "high" | "critical";

const TYPE_OPTS: { key: IncidentType; lo: string; en: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: "encroachment", lo: "ບຸກລຸກ", en: "Encroachment", icon: "footsteps-outline" },
  { key: "safety", lo: "ຄວາມປອດໄພ", en: "Safety", icon: "shield-checkmark-outline" },
  { key: "environment", lo: "ສິ່ງແວດລ້ອມ", en: "Environment", icon: "leaf-outline" },
  { key: "other", lo: "ອື່ນໆ", en: "Other", icon: "ellipsis-horizontal-circle-outline" },
];

const URGENCY_OPTS: { key: Urgency; lo: string; en: string; color: string }[] = [
  { key: "low", lo: "ຕ່ຳ", en: "Low", color: "#64748b" },
  { key: "normal", lo: "ປົກກະຕິ", en: "Normal", color: "#0284c7" },
  { key: "high", lo: "ສູງ", en: "High", color: "#d97706" },
  { key: "critical", lo: "ວິກິດ", en: "Critical", color: "#dc2626" },
];

export default function FieldIncidentScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { user } = useAuth();
  const lo = language === "lo";
  const { toast } = useFeedback();

  const [type, setType] = useState<IncidentType>("encroachment");
  const [urgency, setUrgency] = useState<Urgency>("normal");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [locationLabel, setLocationLabel] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const haptic = useCallback((st?: Haptics.ImpactFeedbackStyle) => {
    if (Platform.OS !== "web") Haptics.impactAsync(st || Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const cardBg = isDark ? "rgba(255,255,255,0.05)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)";

  const getGps = useCallback(async () => {
    if (Platform.OS === "web") {
      toast(
        lo ? "ການເອົາ GPS ໃຊ້ໄດ້ສະເພາະໃນແອັບມືຖື" : "GPS capture is only available on the mobile app.",
        "info",
      );
      return;
    }
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    setGpsLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        toast(
          lo ? "ກະລຸນາອະນຸຍາດການເຂົ້າເຖິງສະຖານທີ່" : "Please allow location access to capture GPS.",
          "warning",
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      setLocation(`${lat},${lng}`);
      // Already returned above on web, so a guard here is redundant.
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      toast(
        String(err?.message ?? (lo ? "ບໍ່ສາມາດເອົາ GPS ໄດ້" : "Could not get GPS location")),
        "error",
      );
    } finally {
      setGpsLoading(false);
    }
  }, [lo, haptic, toast]);

  const resetForm = useCallback(() => {
    setType("encroachment");
    setUrgency("normal");
    setDescription("");
    setLocation("");
    setLocationLabel("");
    setCompanyName("");
  }, []);

  const submit = useCallback(async () => {
    if (!description.trim()) {
      toast(
        lo ? "ກະລຸນາອະທິບາຍເຫດການກ່ອນສົ່ງ" : "Please describe the incident before submitting.",
        "warning",
      );
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest("POST", "/api/incident-reports", {
        reportedBy: (user && user.email) || "",
        type,
        urgency,
        description: description.trim(),
        location,
        locationLabel: locationLabel.trim(),
        companyName: companyName.trim(),
        photoUrls: [],
      });
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      resetForm();
      toast(
        lo ? "ລາຍງານເຫດການໜ້າງານຖືກສົ່ງແລ້ວ" : "Your field incident report has been submitted.",
        "success",
      );
    } catch (err: any) {
      toast(
        String(err?.message ?? (lo ? "ບໍ່ສາມາດສົ່ງລາຍງານໄດ້" : "Could not submit report")),
        "error",
      );
    } finally {
      setSubmitting(false);
    }
  }, [description, user, type, urgency, location, locationLabel, companyName, lo, resetForm, toast]);

  return (
    <GradientBackground>
      <View style={[s.header, { paddingTop: insets.top + 4 }]}>
        <Pressable
          onPress={() => { haptic(); router.back(); }}
          style={[s.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)" }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {lo ? "ລາຍງານເຫດການໜ້າງານ" : "Field Incident Report"}
          </Text>
          <Text style={[s.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
            {lo ? "ແຈ້ງເຫດການທີ່ພົບໃນພື້ນທີ່" : "Report an issue you found on site"}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: H_PAD, paddingBottom: insets.bottom + 120, gap: 12 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Type */}
        <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <Text style={[s.sectionTitle, { color: colors.text }]}>{lo ? "ປະເພດເຫດການ" : "Incident Type"}</Text>
          <View style={s.pillWrap}>
            {TYPE_OPTS.map((opt) => {
              const active = type === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => { haptic(); setType(opt.key); }}
                  style={[
                    s.pill,
                    {
                      backgroundColor: active ? PRIMARY : inputBg,
                      borderColor: active ? PRIMARY : cardBorder,
                    },
                  ]}
                >
                  <Ionicons name={opt.icon} size={14} color={active ? "#fff" : colors.textMuted} />
                  <Text style={[s.pillText, { color: active ? "#fff" : colors.text }]}>
                    {lo ? opt.lo : opt.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Urgency */}
        <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <Text style={[s.sectionTitle, { color: colors.text }]}>{lo ? "ລະດັບຄວາມຮີບດ່ວນ" : "Urgency"}</Text>
          <View style={s.pillWrap}>
            {URGENCY_OPTS.map((opt) => {
              const active = urgency === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => { haptic(); setUrgency(opt.key); }}
                  style={[
                    s.pill,
                    {
                      backgroundColor: active ? opt.color : inputBg,
                      borderColor: active ? opt.color : cardBorder,
                    },
                  ]}
                >
                  <View style={[s.dot, { backgroundColor: active ? "#fff" : opt.color }]} />
                  <Text style={[s.pillText, { color: active ? "#fff" : colors.text }]}>
                    {lo ? opt.lo : opt.en}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Description */}
        <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <Text style={[s.sectionTitle, { color: colors.text }]}>
            {lo ? "ລາຍລະອຽດ" : "Description"} <Text style={{ color: "#dc2626" }}>*</Text>
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder={lo ? "ອະທິບາຍເຫດການທີ່ພົບ..." : "Describe what you found..."}
            placeholderTextColor={colors.textMuted}
            multiline
            textAlignVertical="top"
            style={[
              s.input,
              s.textarea,
              { color: colors.text, backgroundColor: inputBg, borderColor: cardBorder },
            ]}
          />
        </View>

        {/* Location */}
        <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <Text style={[s.sectionTitle, { color: colors.text }]}>{lo ? "ສະຖານທີ່" : "Location"}</Text>
          <Pressable
            onPress={getGps}
            disabled={gpsLoading}
            style={({ pressed }) => [
              s.gpsBtn,
              { borderColor: PRIMARY, opacity: pressed || gpsLoading ? 0.7 : 1 },
            ]}
          >
            {gpsLoading ? (
              <ActivityIndicator size={16} color={PRIMARY} />
            ) : (
              <Ionicons name="locate-outline" size={16} color={PRIMARY} />
            )}
            <Text style={[s.gpsBtnText, { color: PRIMARY }]}>
              {location
                ? (lo ? "ເອົາ GPS ໃໝ່" : "Refresh GPS")
                : (lo ? "ເອົາພິກັດ GPS" : "Get GPS Location")}
            </Text>
          </Pressable>
          {!!location && (
            <View style={[s.coordRow, { backgroundColor: inputBg, borderColor: cardBorder }]}>
              <Ionicons name="pin" size={14} color="#059669" />
              <Text style={[s.coordText, { color: colors.text }]} numberOfLines={1}>{location}</Text>
            </View>
          )}
          <Text style={[s.fieldLabel, { color: colors.textMuted }]}>
            {lo ? "ຊື່ສະຖານທີ່ (ບໍ່ບັງຄັບ)" : "Place name (optional)"}
          </Text>
          <TextInput
            value={locationLabel}
            onChangeText={setLocationLabel}
            placeholder={lo ? "ເຊັ່ນ ໂຄງການແຮ່..." : "e.g. Mine site name..."}
            placeholderTextColor={colors.textMuted}
            style={[s.input, { color: colors.text, backgroundColor: inputBg, borderColor: cardBorder }]}
          />
        </View>

        {/* Company */}
        <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <Text style={[s.sectionTitle, { color: colors.text }]}>
            {lo ? "ບໍລິສັດ (ບໍ່ບັງຄັບ)" : "Company (optional)"}
          </Text>
          <TextInput
            value={companyName}
            onChangeText={setCompanyName}
            placeholder={lo ? "ຊື່ບໍລິສັດທີ່ກ່ຽວຂ້ອງ" : "Related company name"}
            placeholderTextColor={colors.textMuted}
            style={[s.input, { color: colors.text, backgroundColor: inputBg, borderColor: cardBorder }]}
          />
        </View>

        {/* Photos (placeholder) */}
        <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={s.rowCenter}>
            <Ionicons name="image-outline" size={16} color={colors.textMuted} />
            <Text style={[s.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
              {lo ? "ຮູບພາບ" : "Photos"}
            </Text>
          </View>
          <Text style={[s.muted, { color: colors.textMuted }]}>
            {lo ? "ການແນບຮູບຈະມາໃນເວີຊັນຖັດໄປ" : "Photo attachment coming soon"}
          </Text>
        </View>

        {/* Submit */}
        {!description.trim() && !submitting ? (
          <View style={s.submitHint}>
            <Ionicons name="alert-circle" size={16} color="#d97706" />
            <Text style={s.submitHintText}>
              {lo ? "ກະລຸນາອະທິບາຍເຫດການກ່ອນສົ່ງ" : "Describe the incident before submitting"}
            </Text>
          </View>
        ) : null}
        <Pressable
          onPress={submit}
          disabled={!description.trim() || submitting}
          style={({ pressed }) => [
            s.submitBtn,
            { backgroundColor: PRIMARY, opacity: !description.trim() || submitting ? 0.5 : pressed ? 0.9 : 1 },
          ]}
        >
          {submitting ? (
            <ActivityIndicator size={18} color="#fff" />
          ) : (
            <>
              <Ionicons name="send" size={16} color="#fff" />
              <Text style={s.submitBtnText}>{lo ? "ສົ່ງລາຍງານ" : "Submit Report"}</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </GradientBackground>
  );
}

const s = StyleSheet.create({
  submitHint: { flexDirection: "row", alignItems: "flex-start", gap: 6, paddingVertical: 2, marginBottom: 10 },
  submitHintText: { flex: 1, color: "#d97706", fontSize: 12, fontWeight: "700", lineHeight: 17 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: H_PAD, paddingBottom: 12, gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 18, fontWeight: "800", letterSpacing: -0.2 },
  headerSub: { fontSize: 11, marginTop: 2 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  sectionTitle: { fontSize: 13, fontWeight: "800", marginBottom: 2 },
  rowCenter: { flexDirection: "row", alignItems: "center", gap: 6 },
  muted: { fontSize: 12 },
  pillWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillText: { fontSize: 12, fontWeight: "700" },
  dot: { width: 8, height: 8, borderRadius: 4 },
  fieldLabel: { fontSize: 11, fontWeight: "600", marginTop: 2, textTransform: "uppercase", letterSpacing: 0.4 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15 },
  textarea: { minHeight: 110 },
  gpsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 12,
  },
  gpsBtnText: { fontSize: 14, fontWeight: "800" },
  coordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  coordText: { fontSize: 13, fontWeight: "700", flex: 1 },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
    marginTop: 4,
  },
  submitBtnText: { color: "#fff", fontSize: 15, fontWeight: "800" },
});

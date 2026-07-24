import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LaoText as Text } from "@/components/LaoText";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import {
  ApprovalApiError,
  clearMySignature,
  getMySignature,
  saveMySignature,
  type SignatureProfile,
} from "@/lib/approval-otp";

type TargetImage = "signature" | "stamp";

const MAX_BYTES = 600 * 1024;

function bytesFromBase64(base64: string): number {
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

async function pickImage(source: "library" | "camera"): Promise<string | null> {
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return null;
  }
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          quality: 0.45,
          base64: true,
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          quality: 0.45,
          base64: true,
        });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  if (asset.uri?.startsWith("data:image/")) return asset.uri;
  if (!asset.base64) return null;
  if (bytesFromBase64(asset.base64) > MAX_BYTES) {
    throw new Error("image_too_large");
  }
  const mimeType = asset.mimeType || "image/jpeg";
  return `data:${mimeType};base64,${asset.base64}`;
}

function hasSignature(profile?: SignatureProfile | null): boolean {
  return Boolean(profile?.signatureImage);
}

interface PreviewProps {
  title: string;
  helper: string;
  icon: keyof typeof Ionicons.glyphMap;
  image?: string | null;
  required?: boolean;
  onPickLibrary: () => void;
  onPickCamera: () => void;
  onRemove: () => void;
  disabled?: boolean;
}

function ImageEnrollmentCard({
  title,
  helper,
  icon,
  image,
  required,
  onPickLibrary,
  onPickCamera,
  onRemove,
  disabled,
}: PreviewProps) {
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const border = isDark ? "rgba(255,255,255,0.1)" : "#dbe4f0";
  const previewBg = isDark ? "rgba(255,255,255,0.04)" : "#f8fafc";

  return (
    <View style={[st.card, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff", borderColor: border }]}>
      <View style={st.cardHeader}>
        <View style={st.cardTitleRow}>
          <View style={st.cardIcon}>
            <Ionicons name={icon} size={20} color="#2563eb" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[st.cardTitle, { color: colors.text }]}>{title}</Text>
            <Text style={[st.cardHelper, { color: colors.textMuted }]}>{helper}</Text>
          </View>
          {required && (
            <View style={st.requiredPill}>
              <Text style={st.requiredText}>{lo ? "ຈຳເປັນ" : "Required"}</Text>
            </View>
          )}
        </View>
      </View>

      <View style={[st.preview, { backgroundColor: previewBg, borderColor: border }]}>
        {image ? (
          <Image source={{ uri: image }} style={st.previewImage} resizeMode="contain" />
        ) : (
          <View style={st.emptyPreview}>
            <Ionicons name={icon} size={30} color={colors.textMuted} />
            <Text style={[st.emptyText, { color: colors.textMuted }]}>
              {lo ? "ຍັງບໍ່ມີຮູບ" : "No image yet"}
            </Text>
          </View>
        )}
      </View>

      <View style={st.buttonRow}>
        <Pressable style={[st.outlineBtn, { borderColor: "#2563eb" }]} onPress={onPickLibrary} disabled={disabled}>
          <Ionicons name="images-outline" size={15} color="#2563eb" />
          <Text style={st.outlineBtnText}>{lo ? "ເລືອກຮູບ" : "Gallery"}</Text>
        </Pressable>
        <Pressable style={[st.outlineBtn, { borderColor: "#2563eb" }]} onPress={onPickCamera} disabled={disabled}>
          <Ionicons name="camera-outline" size={15} color="#2563eb" />
          <Text style={st.outlineBtnText}>{lo ? "ຖ່າຍຮູບ" : "Camera"}</Text>
        </Pressable>
        {image && (
          <Pressable style={[st.iconBtn, { borderColor: "#dc2626" }]} onPress={onRemove} disabled={disabled}>
            <Ionicons name="trash-outline" size={16} color="#dc2626" />
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function SignatureEnrollmentPanel() {
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const qc = useQueryClient();
  const { data, isLoading } = useQuery<SignatureProfile>({
    queryKey: ["/api/me/signature"],
    queryFn: getMySignature,
  });

  const [draft, setDraft] = useState<SignatureProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const profile = draft ?? data ?? null;
  const border = isDark ? "rgba(255,255,255,0.1)" : "#dbe4f0";

  const status = useMemo(() => {
    if (hasSignature(profile)) {
      return {
        icon: "checkmark-circle" as const,
        color: "#059669",
        label: lo ? "ພ້ອມອະນຸມັດດ້ວຍ OTP" : "Ready for OTP approval",
      };
    }
    return {
      icon: "alert-circle" as const,
      color: "#d97706",
      label: lo ? "ຕ້ອງເພີ່ມລາຍເຊັນກ່ອນອະນຸມັດ" : "Add a signature before approving",
    };
  }, [profile, lo]);

  const setImage = useCallback((target: TargetImage, value: string | null) => {
    setDraft((current) => {
      const base = current ?? data ?? {
        signatureImage: null,
        signatureKind: null,
        stampImage: null,
        signatureUpdatedAt: null,
      };
      if (target === "signature") {
        return { ...base, signatureImage: value, signatureKind: value ? "upload" : null };
      }
      return { ...base, stampImage: value };
    });
  }, [data]);

  const choose = useCallback(
    async (target: TargetImage, source: "library" | "camera") => {
      try {
        const image = await pickImage(source);
        if (image) setImage(target, image);
      } catch (err: any) {
        Alert.alert(
          lo ? "ຮູບໃຫຍ່ເກີນໄປ" : "Image too large",
          lo
            ? "ກະລຸນາເລືອກຮູບທີ່ເບົາກວ່າ 600KB"
            : "Please choose an image under 600KB",
        );
      }
    },
    [lo, setImage],
  );

  const save = useCallback(async () => {
    if (!profile?.signatureImage) {
      Alert.alert(
        lo ? "ຍັງບໍ່ມີລາຍເຊັນ" : "Signature missing",
        lo ? "ກະລຸນາເພີ່ມລາຍເຊັນກ່ອນບັນທຶກ" : "Add a signature before saving",
      );
      return;
    }
    setSaving(true);
    try {
      const saved = await saveMySignature({
        signatureImage: profile.signatureImage,
        signatureKind: profile.signatureKind ?? "upload",
        stampImage: profile.stampImage ?? undefined,
      });
      const finalProfile =
        !profile.stampImage && data?.stampImage
          ? await clearMySignature("stamp")
          : saved;
      setDraft(finalProfile);
      qc.setQueryData(["/api/me/signature"], finalProfile);
      Alert.alert(lo ? "ສຳເລັດ" : "Saved", lo ? "ບັນທຶກລາຍເຊັນແລ້ວ" : "Signature saved");
    } catch (err) {
      const message =
        err instanceof ApprovalApiError
          ? err.info.message || err.info.code
          : lo
            ? "ບັນທຶກບໍ່ສຳເລັດ"
            : "Save failed";
      Alert.alert(lo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Save failed", message);
    } finally {
      setSaving(false);
    }
  }, [profile, lo, qc]);

  if (isLoading) {
    return (
      <View style={st.loading}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <View style={st.wrap}>
      <View style={[st.statusCard, { borderColor: border, backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff" }]}>
        <Ionicons name={status.icon} size={24} color={status.color} />
        <View style={{ flex: 1 }}>
          <Text style={[st.statusTitle, { color: colors.text }]}>{status.label}</Text>
          <Text style={[st.statusSub, { color: colors.textMuted }]}>
            {lo
              ? "OTP ຈະຖືກສົ່ງໄປຫາເບີໂທກ່ອນ ຫາກບໍ່ມີຈະໃຊ້ອີເມວ"
              : "OTP is sent to phone first, or email when no phone is available"}
          </Text>
        </View>
      </View>

      <ImageEnrollmentCard
        title={lo ? "ລາຍເຊັນ" : "Signature"}
        helper={lo ? "ໃຊ້ໃນ workflow approve ແລະເອກະສານ PDF" : "Used in approval workflow and PDFs"}
        icon="create-outline"
        image={profile?.signatureImage}
        required
        disabled={saving}
        onPickLibrary={() => choose("signature", "library")}
        onPickCamera={() => choose("signature", "camera")}
        onRemove={() => setImage("signature", null)}
      />

      <ImageEnrollmentCard
        title={lo ? "ຕາປະທັບ" : "Stamp"}
        helper={lo ? "ທາງເລືອກ: ຈະສະແດງຄູ່ກັບລາຍເຊັນ" : "Optional: shown together with the signature"}
        icon="ribbon-outline"
        image={profile?.stampImage}
        disabled={saving}
        onPickLibrary={() => choose("stamp", "library")}
        onPickCamera={() => choose("stamp", "camera")}
        onRemove={() => setImage("stamp", null)}
      />

      <Pressable
        style={[st.saveBtn, { opacity: saving || !profile?.signatureImage ? 0.5 : 1 }]}
        onPress={save}
        disabled={saving || !profile?.signatureImage}
      >
        {saving ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="save-outline" size={18} color="#fff" />}
        <Text style={st.saveText}>{lo ? "ບັນທຶກ" : "Save"}</Text>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { gap: 14 },
  loading: { minHeight: 220, alignItems: "center", justifyContent: "center" },
  statusCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  statusTitle: { fontSize: 14, fontWeight: "800" },
  statusSub: { fontSize: 11, marginTop: 3, lineHeight: 16 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  cardHeader: { gap: 8 },
  cardTitleRow: { flexDirection: "row", gap: 10, alignItems: "center" },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(37,99,235,0.12)",
  },
  cardTitle: { fontSize: 15, fontWeight: "800" },
  cardHelper: { fontSize: 11, marginTop: 2 },
  requiredPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: "#dbeafe" },
  requiredText: { color: "#1d4ed8", fontSize: 10, fontWeight: "800" },
  preview: {
    borderWidth: 1,
    borderStyle: Platform.OS === "web" ? "dashed" : "solid",
    borderRadius: 14,
    height: 126,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  previewImage: { width: "100%", height: "100%" },
  emptyPreview: { alignItems: "center", gap: 6 },
  emptyText: { fontSize: 12, fontWeight: "600" },
  buttonRow: { flexDirection: "row", gap: 8 },
  outlineBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 5,
  },
  outlineBtnText: { color: "#2563eb", fontSize: 12, fontWeight: "800" },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtn: {
    minHeight: 50,
    borderRadius: 15,
    backgroundColor: "#2563eb",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  saveText: { color: "#fff", fontSize: 15, fontWeight: "900" },
});

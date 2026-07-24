import React, { useState, useCallback, useEffect } from "react";
import {
  View,
  Modal,
  StyleSheet,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";

export type SheetAction = "approve" | "reject";

interface Props {
  visible: boolean;
  action: SheetAction;
  /** Short title shown above the form, e.g. "ອະນຸມັດ MM-2026-041". */
  itemLabel: string;
  /** Optional context line below the title, e.g. "ບໍລິສັດ ABC · 200 ໂຕນ". */
  itemSubtitle?: string;
  isSubmitting?: boolean;
  onConfirm: (input: { reason: string }) => void;
  onClose: () => void;
}

export function ApproveRejectSheet({
  visible,
  action,
  itemLabel,
  itemSubtitle,
  isSubmitting,
  onConfirm,
  onClose,
}: Props) {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (visible) setReason("");
  }, [visible]);

  const isApprove = action === "approve";
  const accent = isApprove ? "#059669" : "#dc2626";
  const bg = isDark ? "#0d1117" : "#ffffff";

  const handleSubmit = useCallback(() => {
    if (!isApprove && reason.trim().length === 0) return;
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(
        isApprove
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Warning,
      );
    }
    onConfirm({ reason: reason.trim() });
  }, [isApprove, reason, onConfirm]);

  const canSubmit = !isSubmitting && (isApprove || reason.trim().length > 0);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={st.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={st.scrim} onPress={onClose} />
        <View style={[st.sheet, { backgroundColor: bg, paddingBottom: insets.bottom + 16 }]}>
          <View style={[st.handle, { backgroundColor: isDark ? "#2a2f37" : "#e1e5eb" }]} />
          <View style={st.header}>
            <View style={[st.iconWrap, { backgroundColor: accent + "1a" }]}>
              <Ionicons
                name={isApprove ? "checkmark-circle" : "close-circle"}
                size={28}
                color={accent}
              />
            </View>
            <Text style={[st.title, { color: colors.text }]}>
              {isApprove
                ? lo
                  ? "ຢືນຢັນການອະນຸມັດ"
                  : "Confirm Approval"
                : lo
                  ? "ຢືນຢັນການປະຕິເສດ"
                  : "Confirm Rejection"}
            </Text>
            <Text style={[st.subtitle, { color: colors.textMuted }]} numberOfLines={2}>
              {itemLabel}
              {itemSubtitle ? `\n${itemSubtitle}` : ""}
            </Text>
          </View>

          <View style={st.body}>
            <Text style={[st.label, { color: colors.textSecondary }]}>
              {isApprove
                ? lo
                  ? "ໝາຍເຫດ (ທາງເລືອກ)"
                  : "Note (optional)"
                : lo
                  ? "ເຫດຜົນທີ່ປະຕິເສດ *"
                  : "Reason for rejection *"}
            </Text>
            <TextInput
              style={[
                st.input,
                {
                  backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#f8f9fc",
                  borderColor: isDark ? "rgba(255,255,255,0.08)" : "#e1e5eb",
                  color: colors.text,
                },
              ]}
              placeholder={
                isApprove
                  ? lo
                    ? "ຕົວຢ່າງ: ເອກະສານຄົບຖ້ວນ"
                    : "e.g. Documents verified"
                  : lo
                    ? "ກະລຸນາລະບຸເຫດຜົນ..."
                    : "Please specify reason..."
              }
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              value={reason}
              onChangeText={setReason}
              editable={!isSubmitting}
            />
          </View>

          <View style={st.actions}>
            <Pressable
              style={[
                st.btn,
                st.btnCancel,
                {
                  borderColor: isDark ? "rgba(255,255,255,0.1)" : "#e1e5eb",
                  backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#f8f9fc",
                },
              ]}
              onPress={onClose}
              disabled={isSubmitting}
            >
              <Text style={[st.btnText, { color: colors.textSecondary }]}>
                {lo ? "ຍົກເລີກ" : "Cancel"}
              </Text>
            </Pressable>
            <Pressable
              style={[
                st.btn,
                st.btnPrimary,
                { backgroundColor: accent, opacity: canSubmit ? 1 : 0.4 },
              ]}
              onPress={handleSubmit}
              disabled={!canSubmit}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={[st.btnText, { color: "#fff", fontWeight: "700" }]}>
                  {isApprove
                    ? lo
                      ? "ອະນຸມັດ"
                      : "Approve"
                    : lo
                      ? "ປະຕິເສດ"
                      : "Reject"}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const st = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end" },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
  },
  header: { alignItems: "center", gap: 8, marginBottom: 16 },
  iconWrap: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontWeight: "800" },
  subtitle: { fontSize: 13, textAlign: "center", lineHeight: 18 },
  body: { gap: 8, marginBottom: 16 },
  label: { fontSize: 12, fontWeight: "600" },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    minHeight: 100,
  },
  actions: { flexDirection: "row", gap: 10 },
  btn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  btnCancel: { borderWidth: 1 },
  btnPrimary: {},
  btnText: { fontSize: 14, fontWeight: "600" },
});

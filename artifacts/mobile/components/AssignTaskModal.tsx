import React, { useState, useEffect } from "react";
import {
  View,
  StyleSheet,
  Modal,
  Pressable,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { apiRequest } from "@/lib/query-client";

const PRIMARY = "#0035BD";

type Priority = "normal" | "high" | "urgent";

export type AssignTaskModalProps = {
  visible: boolean;
  onClose: () => void;
  /** e.g. "royalty-calc" — stored on the task for reverse-lookup / auto-close. */
  sourceModule: string;
  /** Pre-filled (editable) task title. */
  defaultTitle: string;
  /** Optional deep-link label shown on the task in the inbox. */
  targetLabel?: string;
  /** Called after a task is created successfully. */
  onCreated?: () => void;
};

/**
 * "Track & Assign" — assigns a follow-up task to a reviewer.
 * Backed by the real POST /api/tasks endpoint (unified Inbox/Tasks table).
 */
export default function AssignTaskModal({
  visible,
  onClose,
  sourceModule,
  defaultTitle,
  targetLabel,
  onCreated,
}: AssignTaskModalProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";

  const [title, setTitle] = useState(defaultTitle);
  const [assignee, setAssignee] = useState("");
  const [note, setNote] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [submitting, setSubmitting] = useState(false);

  // Reset the editable fields whenever the sheet is (re)opened.
  useEffect(() => {
    if (visible) {
      setTitle(defaultTitle);
      setAssignee("");
      setNote("");
      setPriority("normal");
      setSubmitting(false);
    }
  }, [visible, defaultTitle]);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const submit = async () => {
    if (!title.trim()) {
      Alert.alert(lo ? "ຂໍ້ມູນບໍ່ຄົບ" : "Missing info", lo ? "ກະລຸນາໃສ່ຫົວຂໍ້" : "Please enter a title");
      return;
    }
    if (!assignee.trim()) {
      Alert.alert(lo ? "ຂໍ້ມູນບໍ່ຄົບ" : "Missing info", lo ? "ກະລຸນາໃສ່ຜູ້ຮັບຜິດຊອບ" : "Please enter an assignee");
      return;
    }
    haptic();
    setSubmitting(true);
    try {
      const res = await apiRequest("POST", "/api/tasks", {
        title: title.trim(),
        description: note.trim(),
        assignee: assignee.trim(),
        priority,
        source: "manual",
        sourceModule,
        targetLabel: targetLabel || "",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((json as any)?.message || "Failed to create task");
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onCreated?.();
      onClose();
      Alert.alert(
        lo ? "ມອບໝາຍສຳເລັດ" : "Assigned",
        lo ? `ມອບໝາຍໃຫ້ ${assignee.trim()} ແລ້ວ` : `Task assigned to ${assignee.trim()}`,
      );
    } catch (e: any) {
      Alert.alert(lo ? "ຜິດພາດ" : "Error", e?.message || (lo ? "ບໍ່ສາມາດມອບໝາຍໄດ້" : "Could not assign task"));
    } finally {
      setSubmitting(false);
    }
  };

  const priorities: { key: Priority; lo: string; en: string; color: string }[] = [
    { key: "normal", lo: "ປົກກະຕິ", en: "Normal", color: "#64748b" },
    { key: "high", lo: "ສູງ", en: "High", color: "#f59e0b" },
    { key: "urgent", lo: "ດ່ວນ", en: "Urgent", color: "#ef4444" },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={submitting ? undefined : onClose} />
      <View
        style={[
          styles.sheet,
          { backgroundColor: isDark ? "#0f1224" : "#ffffff", paddingBottom: insets.bottom + 16 },
        ]}
      >
        <View style={[styles.grabber, { backgroundColor: isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.15)" }]} />
        <View style={styles.headerRow}>
          <View style={[styles.headerIcon, { backgroundColor: "#05966915" }]}>
            <Ionicons name="people" size={18} color="#059669" />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>
            {lo ? "ຕິດຕາມ & ມອບໝາຍ" : "Track & Assign"}
          </Text>
          <Pressable hitSlop={8} onPress={onClose} disabled={submitting}>
            <Ionicons name="close" size={22} color={colors.textMuted} />
          </Pressable>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 420 }}>
          <Field label={lo ? "ຫົວຂໍ້" : "Title"} colors={colors}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={lo ? "ຫົວຂໍ້ວຽກ" : "Task title"}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, inputTheme(isDark, colors)]}
            />
          </Field>

          <Field label={lo ? "ຜູ້ຮັບຜິດຊອບ (ອີເມວ/ຊື່)" : "Assignee (email / name)"} colors={colors}>
            <TextInput
              value={assignee}
              onChangeText={setAssignee}
              autoCapitalize="none"
              placeholder={lo ? "ເຊັ່ນ officer@mts.gov.la" : "e.g. officer@mts.gov.la"}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, inputTheme(isDark, colors)]}
            />
          </Field>

          <Field label={lo ? "ຄວາມສຳຄັນ" : "Priority"} colors={colors}>
            <View style={styles.priorityRow}>
              {priorities.map((p) => {
                const active = priority === p.key;
                return (
                  <Pressable
                    key={p.key}
                    onPress={() => { haptic(); setPriority(p.key); }}
                    style={[
                      styles.priorityChip,
                      {
                        backgroundColor: active ? p.color + "18" : (isDark ? "rgba(255,255,255,0.04)" : "#f1f5f9"),
                        borderColor: active ? p.color : "transparent",
                      },
                    ]}
                  >
                    <Text style={{ color: active ? p.color : colors.textMuted, fontWeight: active ? "700" : "500" }}>
                      {lo ? p.lo : p.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Field>

          <Field label={lo ? "ໝາຍເຫດ (ບໍ່ບັງຄັບ)" : "Note (optional)"} colors={colors}>
            <TextInput
              value={note}
              onChangeText={setNote}
              multiline
              placeholder={lo ? "ລາຍລະອຽດເພີ່ມເຕີມ" : "Additional details"}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, inputTheme(isDark, colors), { height: 84, textAlignVertical: "top" }]}
            />
          </Field>
        </ScrollView>

        <Pressable
          onPress={submit}
          disabled={submitting}
          style={({ pressed }) => [styles.submitBtn, { backgroundColor: PRIMARY, opacity: submitting ? 0.6 : pressed ? 0.85 : 1 }]}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={18} color="#fff" />
              <Text style={styles.submitText}>{lo ? "ມອບໝາຍ" : "Assign"}</Text>
            </>
          )}
        </Pressable>
      </View>
    </Modal>
  );
}

function Field({ label, colors, children }: { label: string; colors: any; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>{label}</Text>
      {children}
    </View>
  );
}

function inputTheme(isDark: boolean, colors: any) {
  return {
    backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#f8fafc",
    borderColor: isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.08)",
    color: colors.text,
  };
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 16 },
  headerIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontSize: 17, fontWeight: "700" },
  fieldLabel: { fontSize: 12, fontWeight: "600", marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15 },
  priorityRow: { flexDirection: "row", gap: 8 },
  priorityChip: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: 12, borderWidth: 1.5 },
  submitBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 15, borderRadius: 14, marginTop: 8 },
  submitText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});

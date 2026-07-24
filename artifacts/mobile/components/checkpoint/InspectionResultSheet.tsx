import React from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LaoText as Text } from "@/components/LaoText";
import type { InspectionResult } from "@/lib/checkpoint-inspection";

type Props = {
  visible: boolean;
  result: InspectionResult | null;
  manifestId?: string | null;
  onClose: () => void;
  lo: boolean;
};

const RESULT_COPY: Record<
  InspectionResult,
  { lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string }
> = {
  pass: {
    lo: "ກວດຜ່ານແລ້ວ",
    en: "Inspection passed",
    icon: "checkmark-circle",
    color: "#059669",
  },
  fail: {
    lo: "ກວດບໍ່ຜ່ານ",
    en: "Inspection failed",
    icon: "close-circle",
    color: "#dc2626",
  },
  hold: {
    lo: "ພັກລໍຖ້າກວດຕໍ່",
    en: "Held for review",
    icon: "pause-circle",
    color: "#d97706",
  },
};

export function InspectionResultSheet({
  visible,
  result,
  manifestId,
  onClose,
  lo,
}: Props) {
  const cfg = result ? RESULT_COPY[result] : RESULT_COPY.hold;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Ionicons name={cfg.icon} size={56} color={cfg.color} />
          <Text style={[styles.title, { color: cfg.color }]}>
            {lo ? cfg.lo : cfg.en}
          </Text>
          <Text style={styles.manifestLabel}>
            {lo ? "ເລກທີ່ໃບຂົນສົ່ງ" : "Transport manifest no."}
          </Text>
          <Text style={styles.subtitle} selectable>
            {manifestId || "—"}
          </Text>
          <Text style={styles.body}>
            {lo
              ? "ຜົນການກວດຖືກບັນທຶກເຂົ້າລະບົບແລ້ວ"
              : "The checkpoint inspection has been saved."}
          </Text>
          <Pressable onPress={onClose} style={styles.button}>
            <Text style={styles.buttonText}>{lo ? "ປິດ" : "Close"}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  sheet: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 20,
    padding: 22,
    backgroundColor: "#ffffff",
    alignItems: "center",
  },
  title: {
    marginTop: 10,
    fontSize: 20,
    fontWeight: "900",
    textAlign: "center",
  },
  manifestLabel: {
    marginTop: 8,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.3,
    textTransform: "uppercase",
    color: "#94a3b8",
  },
  subtitle: {
    marginTop: 2,
    fontSize: 14,
    fontWeight: "800",
    color: "#334155",
    fontFamily: "monospace",
  },
  body: {
    marginTop: 10,
    fontSize: 13,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 20,
  },
  button: {
    marginTop: 18,
    height: 44,
    minWidth: 140,
    borderRadius: 12,
    backgroundColor: "#0035BD",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
});

export default InspectionResultSheet;

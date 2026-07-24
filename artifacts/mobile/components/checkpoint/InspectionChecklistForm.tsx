import React from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LaoText as Text } from "@/components/LaoText";
import type {
  CheckpointChecklistTemplate,
  InspectionChecklistAnswer,
  ChecklistItemResult,
} from "@/lib/checkpoint-inspection";

type Props = {
  template: CheckpointChecklistTemplate;
  answers: Record<string, InspectionChecklistAnswer>;
  onChange: (key: string, patch: Partial<InspectionChecklistAnswer>) => void;
  lo: boolean;
  isDark: boolean;
  colors: {
    text: string;
    textMuted: string;
    divider: string;
  };
};

const RESULT_OPTIONS: Array<{
  value: ChecklistItemResult;
  lo: string;
  en: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}> = [
  { value: "pass", lo: "ຜ່ານ", en: "Pass", icon: "checkmark-circle", color: "#059669" },
  { value: "fail", lo: "ບໍ່ຜ່ານ", en: "Fail", icon: "close-circle", color: "#dc2626" },
  { value: "na", lo: "N/A", en: "N/A", icon: "remove-circle", color: "#64748b" },
];

export function InspectionChecklistForm({
  template,
  answers,
  onChange,
  lo,
  isDark,
  colors,
}: Props) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDark ? "rgba(255,255,255,0.055)" : "#ffffff",
          borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.08)",
        },
      ]}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>
            {lo ? template.nameLao : template.nameEn || template.nameLao}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            v{template.version} · {template.items.length} items
          </Text>
        </View>
      </View>

      {template.items.map((item, index) => {
        const answer = answers[item.key] ?? {
          key: item.key,
          result: "na" as ChecklistItemResult,
        };
        return (
          <View
            key={item.key}
            style={[
              styles.item,
              {
                borderColor: colors.divider,
                backgroundColor: isDark ? "rgba(255,255,255,0.035)" : "#f8fafc",
              },
            ]}
          >
            <View style={styles.itemHeader}>
              <View style={styles.itemIndex}>
                <Text style={styles.itemIndexText}>{index + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemTitle, { color: colors.text }]}>
                  {lo ? item.labelLao : item.labelEn || item.labelLao}
                </Text>
                <View style={styles.itemFlags}>
                  {item.required ? (
                    <Text style={styles.requiredFlag}>{lo ? "ຕ້ອງກວດ" : "Required"}</Text>
                  ) : null}
                  {item.blocksClearanceOnFail ? (
                    <Text style={styles.blockFlag}>
                      {lo ? "Block ຖ້າ fail" : "Blocks on fail"}
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>

            <View style={styles.resultRow}>
              {RESULT_OPTIONS.map((option) => {
                const active = answer.result === option.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => onChange(item.key, { result: option.value })}
                    style={[
                      styles.resultButton,
                      {
                        borderColor: active ? option.color : colors.divider,
                        backgroundColor: active
                          ? `${option.color}18`
                          : isDark
                            ? "rgba(255,255,255,0.03)"
                            : "#ffffff",
                      },
                    ]}
                  >
                    <Ionicons name={option.icon} size={15} color={option.color} />
                    <Text style={[styles.resultText, { color: active ? option.color : colors.textMuted }]}>
                      {lo ? option.lo : option.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {(item.inputType === "number" || item.inputType === "text") ? (
              <TextInput
                value={String(answer.value ?? "")}
                onChangeText={(text) => onChange(item.key, { value: text })}
                placeholder={item.inputType === "number" ? "0" : lo ? "ຄ່າທີ່ກວດໄດ້" : "Observed value"}
                placeholderTextColor={colors.textMuted}
                keyboardType={item.inputType === "number" ? "decimal-pad" : "default"}
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    borderColor: colors.divider,
                    backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
                  },
                ]}
              />
            ) : null}

            <TextInput
              value={String(answer.notes ?? "")}
              onChangeText={(text) => onChange(item.key, { notes: text })}
              placeholder={lo ? "ບັນທຶກລາຍການນີ້" : "Item note"}
              placeholderTextColor={colors.textMuted}
              multiline
              style={[
                styles.noteInput,
                {
                  color: colors.text,
                  borderColor: colors.divider,
                  backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
                },
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
  },
  subtitle: {
    marginTop: 2,
    fontSize: 12,
  },
  item: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  itemHeader: {
    flexDirection: "row",
    gap: 10,
  },
  itemIndex: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,53,189,0.1)",
  },
  itemIndexText: {
    color: "#0035BD",
    fontSize: 12,
    fontWeight: "800",
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20,
  },
  itemFlags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 6,
  },
  requiredFlag: {
    fontSize: 10,
    fontWeight: "800",
    color: "#d97706",
  },
  blockFlag: {
    fontSize: 10,
    fontWeight: "800",
    color: "#dc2626",
  },
  resultRow: {
    flexDirection: "row",
    gap: 8,
  },
  resultButton: {
    flex: 1,
    minHeight: 38,
    borderWidth: 1,
    borderRadius: 10,
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  resultText: {
    fontSize: 12,
    fontWeight: "800",
  },
  input: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  noteInput: {
    minHeight: 54,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    textAlignVertical: "top",
  },
});

export default InspectionChecklistForm;

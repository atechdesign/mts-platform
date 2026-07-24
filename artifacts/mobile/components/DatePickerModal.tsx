import React, { useState, useRef, useEffect } from "react";
import {
  View,
  StyleSheet,
  Modal,
  Pressable,
  Platform,
  FlatList,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";

const PRIMARY = "#0035BD";
const ITEM_HEIGHT = 44;

interface DatePickerModalProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (dateStr: string) => void;
  value?: string;
  mode?: "full" | "month-year";
  minYear?: number;
  maxYear?: number;
}

const MONTHS_LO = ["ມັງກອນ", "ກຸມພາ", "ມີນາ", "ເມສາ", "ພຶດສະພາ", "ມິຖຸນາ", "ກໍລະກົດ", "ສິງຫາ", "ກັນຍາ", "ຕຸລາ", "ພະຈິກ", "ທັນວາ"];
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function getDaysInMonth(month: number, year: number) {
  return new Date(year, month, 0).getDate();
}

export default function DatePickerModal({
  visible,
  onClose,
  onSelect,
  value,
  mode = "full",
  minYear,
  maxYear,
}: DatePickerModalProps) {
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();

  const now = new Date();
  const effectiveMinYear = minYear ?? now.getFullYear() - 80;
  const effectiveMaxYear = maxYear ?? now.getFullYear() + 20;

  const parseValue = () => {
    if (!value) return { day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear() };
    const parts = value.split(/[-/]/);
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      const y = parseInt(parts[2], 10);
      if (y > 100) return { day: d, month: m, year: y };
      return { day: d, month: m, year: now.getFullYear() };
    }
    if (parts.length === 2) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      return { day: 1, month: m, year: y };
    }
    return { day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear() };
  };

  const parsed = parseValue();
  const [selectedDay, setSelectedDay] = useState(parsed.day);
  const [selectedMonth, setSelectedMonth] = useState(parsed.month);
  const [selectedYear, setSelectedYear] = useState(parsed.year);

  useEffect(() => {
    if (visible) {
      const p = parseValue();
      setSelectedDay(p.day);
      setSelectedMonth(p.month);
      setSelectedYear(p.year);
    }
  }, [visible, value]);

  const years: number[] = [];
  for (let y = effectiveMinYear; y <= effectiveMaxYear; y++) {
    years.push(y);
  }

  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const daysInMonth = getDaysInMonth(selectedMonth, selectedYear);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  useEffect(() => {
    if (selectedDay > daysInMonth) {
      setSelectedDay(daysInMonth);
    }
  }, [selectedMonth, selectedYear, daysInMonth]);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleConfirm = () => {
    haptic();
    if (mode === "month-year") {
      onSelect(`${selectedYear}-${String(selectedMonth).padStart(2, "0")}`);
    } else {
      onSelect(`${String(selectedDay).padStart(2, "0")}/${String(selectedMonth).padStart(2, "0")}/${selectedYear}`);
    }
    onClose();
  };

  const cardBg = isDark ? "#1e2138" : "#fff";
  const optionBg = isDark ? "rgba(255,255,255,0.06)" : "#f8fafc";
  const selectedBg = isDark ? "rgba(0,53,189,0.2)" : "rgba(0,53,189,0.08)";
  const borderCol = isDark ? "rgba(255,255,255,0.1)" : "#e2e8f0";

  const renderColumn = (
    data: number[],
    selectedValue: number,
    onSelectItem: (val: number) => void,
    labelFn: (val: number) => string,
  ) => (
    <FlatList
      data={data}
      keyExtractor={(item) => String(item)}
      style={[styles.column, { borderColor: borderCol }]}
      showsVerticalScrollIndicator={false}
      initialScrollIndex={Math.max(0, data.indexOf(selectedValue) - 2)}
      getItemLayout={(_, index) => ({ length: ITEM_HEIGHT, offset: ITEM_HEIGHT * index, index })}
      renderItem={({ item }) => (
        <Pressable
          style={[
            styles.columnItem,
            { backgroundColor: item === selectedValue ? selectedBg : "transparent" },
          ]}
          onPress={() => { haptic(); onSelectItem(item); }}
        >
          <Text
            style={[
              styles.columnItemText,
              { color: item === selectedValue ? PRIMARY : colors.text },
              item === selectedValue && styles.columnItemTextSelected,
            ]}
          >
            {labelFn(item)}
          </Text>
        </Pressable>
      )}
    />
  );

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.card, { backgroundColor: cardBg }]} onPress={(e) => e.stopPropagation()}>
          <View style={[styles.header, { borderBottomColor: borderCol }]}>
            <Text style={[styles.title, { color: colors.text }]}>
              {language === "lo" ? "ເລືອກວັນທີ" : "Select Date"}
            </Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Ionicons name="close" size={24} color={colors.textMuted} />
            </Pressable>
          </View>

          <View style={[styles.previewRow, { backgroundColor: optionBg, borderColor: borderCol }]}>
            <Ionicons name="calendar" size={18} color={PRIMARY} />
            <Text style={[styles.previewText, { color: PRIMARY }]}>
              {mode === "month-year"
                ? `${language === "lo" ? MONTHS_LO[selectedMonth - 1] : MONTHS_EN[selectedMonth - 1]} ${selectedYear}`
                : `${String(selectedDay).padStart(2, "0")}/${String(selectedMonth).padStart(2, "0")}/${selectedYear}`}
            </Text>
          </View>

          <View style={styles.columnsRow}>
            {mode === "full" && renderColumn(
              days,
              selectedDay,
              setSelectedDay,
              (d) => String(d).padStart(2, "0"),
            )}
            {renderColumn(
              months,
              selectedMonth,
              setSelectedMonth,
              (m) => language === "lo" ? MONTHS_LO[m - 1] : MONTHS_EN[m - 1],
            )}
            {renderColumn(
              years,
              selectedYear,
              setSelectedYear,
              (y) => String(y),
            )}
          </View>

          <View style={styles.footer}>
            <Pressable
              style={[styles.cancelBtn, { borderColor: borderCol }]}
              onPress={() => { haptic(); onClose(); }}
            >
              <Text style={[styles.cancelBtnText, { color: colors.textSecondary }]}>
                {language === "lo" ? "ຍົກເລີກ" : "Cancel"}
              </Text>
            </Pressable>
            <Pressable style={styles.confirmBtn} onPress={handleConfirm}>
              <Text style={styles.confirmBtnText}>
                {language === "lo" ? "ຕົກລົງ" : "Confirm"}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 20,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  title: { fontSize: 17, fontWeight: "700" },
  previewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 20,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  previewText: { fontSize: 15, fontWeight: "700" },
  columnsRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 16,
    height: 240,
  },
  column: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
  },
  columnItem: {
    height: ITEM_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    marginHorizontal: 4,
    marginVertical: 1,
  },
  columnItemText: { fontSize: 14 },
  columnItemTextSelected: { fontWeight: "700" },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: { fontSize: 15, fontWeight: "600" },
  confirmBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
});

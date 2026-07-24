import React, { useState, useRef } from "react";
import {
  View, Pressable, Modal, StyleSheet, TouchableOpacity,
  Platform, Dimensions, ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";

export type PeriodKey = "week" | "month" | "quarter" | "year";

const PERIODS: { key: PeriodKey; lo: string; en: string; shortLo: string; shortEn: string }[] = [
  { key: "week",    lo: "ອາທິດ", en: "Week",    shortLo: "7ວ", shortEn: "7d" },
  { key: "month",   lo: "ເດືອນ", en: "Month",   shortLo: "1ດ", shortEn: "1M" },
  { key: "quarter", lo: "ໄຕ",    en: "Quarter", shortLo: "3ດ", shortEn: "3M" },
  { key: "year",    lo: "ປີ",    en: "Year",    shortLo: "1ປ", shortEn: "1Y" },
];

const CURRENT_YEAR = 2026;
const YEARS = [2022, 2023, 2024, 2025, 2026];

interface PeriodDropdownProps {
  value: PeriodKey;
  onChange: (key: PeriodKey) => void;
  year: number;
  onYearChange: (y: number) => void;
  accentColor?: string;
}

export function PeriodDropdown({
  value, onChange, year, onYearChange, accentColor = "#0035BD",
}: PeriodDropdownProps) {
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const [open, setOpen] = useState(false);
  const btnRef = useRef<View>(null);
  const [btnLayout, setBtnLayout] = useState({ pageX: 0, pageY: 0, width: 0, height: 0 });

  const selected = PERIODS.find(p => p.key === value) || PERIODS[1];

  function handleOpen() {
    if (btnRef.current) {
      (btnRef.current as any).measureInWindow((px: number, py: number, w: number, h: number) => {
        setBtnLayout({ pageX: px, pageY: py, width: w, height: h });
        setOpen(true);
      });
    } else {
      setOpen(true);
    }
  }

  const screenW = Dimensions.get("window").width;
  const menuW = 210;
  const menuTop = btnLayout.pageY + btnLayout.height + 8;
  const menuRight = screenW - btnLayout.pageX - btnLayout.width;

  const btnBg = isDark ? "rgba(255,255,255,0.10)" : "rgba(0,53,189,0.09)";
  const menuBg = isDark ? "#1e293b" : "#ffffff";
  const divider = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)";
  const menuShadow = isDark ? {} : {
    shadowColor: "#000", shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14, shadowRadius: 16, elevation: 10,
  };
  const sectionBg = isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.025)";

  return (
    <>
      <Pressable ref={btnRef as any} onPress={handleOpen}
        style={[styles.btn, { backgroundColor: btnBg }]}>
        <Ionicons name="calendar-outline" size={13} color={accentColor} />
        <Text style={[styles.btnPeriod, { color: accentColor }]}>
          {lo ? selected.lo : selected.en}
        </Text>
        <Text style={[styles.btnDot, { color: accentColor + "80" }]}>·</Text>
        <Text style={[styles.btnYear, { color: accentColor }]}>{year}</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={12} color={accentColor} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade"
        statusBarTranslucent onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setOpen(false)} />

        <View style={[styles.menu, menuShadow, {
          top: menuTop,
          right: Platform.OS === "web" ? menuRight : menuRight,
          width: menuW,
          backgroundColor: menuBg,
          borderColor: divider,
        }]}>

          <View style={[styles.section, { backgroundColor: sectionBg }]}>
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
              {lo ? "ໄລຍະ / Period" : "Period"}
            </Text>
            <View style={styles.periodChips}>
              {PERIODS.map(p => {
                const active = p.key === value;
                return (
                  <Pressable key={p.key}
                    onPress={() => onChange(p.key)}
                    style={[styles.chip, {
                      backgroundColor: active ? accentColor : (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)"),
                      borderColor: active ? accentColor : "transparent",
                    }]}>
                    <Text style={[styles.chipTxt, { color: active ? "#fff" : colors.textMuted }]}>
                      {lo ? p.lo : p.en}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.dividerLine, { backgroundColor: divider }]} />

          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
              {lo ? "ສົກ / ປີ" : "Fiscal Year"}
            </Text>
          </View>

          {YEARS.map((y, i) => {
            const isSelected = y === year;
            const isLast = i === YEARS.length - 1;
            return (
              <Pressable key={y}
                onPress={() => { onYearChange(y); setOpen(false); }}
                style={[styles.yearRow, {
                  borderBottomWidth: isLast ? 0 : 1,
                  borderBottomColor: divider,
                  backgroundColor: isSelected ? accentColor + "12" : "transparent",
                }]}>
                <View style={[styles.yearDot, {
                  backgroundColor: isSelected ? accentColor : "transparent",
                  borderColor: isSelected ? accentColor : (isDark ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.2)"),
                }]}>
                  {isSelected && <View style={styles.yearDotInner} />}
                </View>
                <Text style={[styles.yearLabel, {
                  color: isSelected ? accentColor : colors.text,
                  fontWeight: isSelected ? "700" : "500" as any,
                }]}>
                  {lo ? `ສົກ ${y}` : `FY ${y}`}
                </Text>
                {y === CURRENT_YEAR && (
                  <View style={[styles.nowBadge, { backgroundColor: accentColor + "20" }]}>
                    <Text style={[styles.nowTxt, { color: accentColor }]}>{lo ? "ປັດຈຸ" : "Now"}</Text>
                  </View>
                )}
                {isSelected && <Ionicons name="checkmark-circle" size={16} color={accentColor} />}
              </Pressable>
            );
          })}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20,
  },
  btnPeriod: { fontSize: 13, fontWeight: "700" },
  btnDot: { fontSize: 13 },
  btnYear: { fontSize: 13, fontWeight: "700" },
  backdrop: { ...StyleSheet.absoluteFillObject },
  menu: {
    position: "absolute", borderRadius: 16, borderWidth: 1,
    overflow: "hidden", zIndex: 9999,
  },
  section: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8 },
  sectionLabel: { fontSize: 10, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 },
  periodChips: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  chip: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1,
  },
  chipTxt: { fontSize: 12, fontWeight: "600" },
  dividerLine: { height: 1 },
  yearRow: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingHorizontal: 14, paddingVertical: 11,
  },
  yearDot: {
    width: 16, height: 16, borderRadius: 8, borderWidth: 2,
    alignItems: "center", justifyContent: "center",
  },
  yearDotInner: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#fff" },
  yearLabel: { flex: 1, fontSize: 14 },
  nowBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  nowTxt: { fontSize: 10, fontWeight: "700" },
});

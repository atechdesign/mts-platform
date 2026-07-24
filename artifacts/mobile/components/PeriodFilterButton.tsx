import React, { useState } from "react";
import { View, StyleSheet, Pressable, Modal, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LaoText as Text } from "@/components/LaoText";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import {
  usePeriodFilter,
  PERIOD_FILTER_YEAR_OPTS,
} from "@/lib/period-filter-context";

interface Props {
  primaryColor?: string;
}

const MONTHS_LO = [
  "ມັງກອນ", "ກຸມພາ", "ມີນາ", "ເມສາ", "ພຶດສະພາ", "ມິຖຸນາ",
  "ກໍລະກົດ", "ສິງຫາ", "ກັນຍາ", "ຕຸລາ", "ພະຈິກ", "ທັນວາ",
];

const haptic = () => {
  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
};

export function PeriodFilterButton({ primaryColor = "#0035BD" }: Props) {
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const { filter, setYear } = usePeriodFilter();
  const [open, setOpen] = useState(false);
  const lo = language === "lo";

  // Year-only label — the calendar icon already conveys "this is a date";
  // adding the month would just take up more horizontal space without
  // adding information the user needs.
  const chipLabel = `${filter.year}`;

  return (
    <>
      <Pressable
        onPress={() => {
          haptic();
          setOpen(true);
        }}
        style={({ pressed }) => [
          st.chip,
          {
            backgroundColor: isDark
              ? "rgba(255,255,255,0.08)"
              : "rgba(0,53,189,0.06)",
            borderColor: isDark
              ? "rgba(255,255,255,0.12)"
              : "rgba(0,53,189,0.18)",
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <Ionicons name="calendar-outline" size={14} color={primaryColor} />
        <Text style={[st.chipTxt, { color: colors.text }]} numberOfLines={1}>
          {chipLabel}
        </Text>
        <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        {/* Tap-anywhere-to-dismiss layer — fully transparent so the screen
            behind stays fully visible (no dim). The bottom sheet sits on top. */}
        <Pressable style={st.backdrop} onPress={() => setOpen(false)} />
        <View
          style={[
            st.sheet,
            { backgroundColor: isDark ? "#0f172a" : "#ffffff" },
          ]}
        >
          <View
            style={[
              st.handle,
              {
                backgroundColor: isDark
                  ? "rgba(255,255,255,0.2)"
                  : "rgba(0,0,0,0.2)",
              },
            ]}
          />
          <Text style={[st.title, { color: colors.text }]}>
            {lo ? "ເລືອກປີ" : "Select Year"}
          </Text>

          {/* Year selector — the only filter dimension exposed. */}
          <View style={st.yearRow}>
            {PERIOD_FILTER_YEAR_OPTS.map((y) => {
              const sel = filter.year === y;
              return (
                <Pressable
                  key={y}
                  onPress={() => {
                    haptic();
                    setYear(y);
                  }}
                  style={[
                    st.yearPill,
                    sel
                      ? { backgroundColor: primaryColor }
                      : {
                          backgroundColor: isDark
                            ? "rgba(255,255,255,0.07)"
                            : "rgba(0,0,0,0.05)",
                        },
                  ]}
                >
                  <Text
                    style={[
                      st.yearPillTxt,
                      { color: sel ? "#fff" : colors.text },
                    ]}
                  >
                    {y}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => setOpen(false)}
            style={({ pressed }) => [
              st.doneBtn,
              {
                backgroundColor: primaryColor,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text style={st.doneTxt}>{lo ? "ນຳໃຊ້" : "Apply"}</Text>
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

const st = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  chipTxt: { fontSize: 12, fontWeight: "700" },
  // Fully transparent — no dim. The sheet itself owns visual focus.
  backdrop: { flex: 1, backgroundColor: "transparent" },
  sheet: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 32,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 14,
  },
  title: { fontSize: 16, fontWeight: "800", marginBottom: 12 },
  sectionLbl: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 8,
    marginTop: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 4,
    paddingVertical: 12,
    borderRadius: 10,
  },
  rowLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: { width: 10, height: 10, borderRadius: 5 },
  rowTxt: { fontSize: 15 },
  yearRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  yearPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
  },
  yearPillTxt: { fontSize: 13, fontWeight: "700" },
  doneBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 4,
  },
  doneTxt: { fontSize: 15, fontWeight: "800", color: "#ffffff" },
});

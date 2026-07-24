import React, { useState, useRef, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  FlatList,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { GradientBackground } from "@/components/GradientBackground";
import { NotificationBell } from "@/components/NotificationBell";
import { GlassCard } from "@/components/GlassCard";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import Colors from "@/constants/colors";

const DAYS_LAO_SHORT = ["ອາ", "ຈ", "ອ", "ພ", "ພຫ", "ສ", "ສ"];
const DAYS_LAO_FULL = ["ອາທິດ", "ຈັນ", "ອັງຄານ", "ພຸດ", "ພະຫັດ", "ສຸກ", "ເສົາ"];
const MONTHS_LAO = [
  "ມັງກອນ", "ກຸມພາ", "ມີນາ", "ເມສາ", "ພຶດສະພາ", "ມິຖຸນາ",
  "ກໍລະກົດ", "ສິງຫາ", "ກັນຍາ", "ຕຸລາ", "ພະຈິກ", "ທັນວາ",
];

type ViewMode = "day" | "week";

interface CalendarEvent {
  id: string;
  title: string;
  startHour: number;
  startMin: number;
  endHour: number;
  endMin: number;
  timeLabel: string;
  type: "meeting" | "task" | "booking";
  color: string;
}

const eventsData: Record<string, CalendarEvent[]> = {
  "2026-02-20": [
    { id: "1", title: "ປະຊຸມທີມ Dev", startHour: 9, startMin: 0, endHour: 10, endMin: 0, timeLabel: "09:00 - 10:00", type: "meeting", color: Colors.serviceColors.meetings.icon },
    { id: "2", title: "Sprint Review", startHour: 14, startMin: 0, endHour: 15, endMin: 30, timeLabel: "14:00 - 15:30", type: "meeting", color: Colors.serviceColors.meetings.icon },
    { id: "3", title: "ສົ່ງລາຍງານ", startHour: 17, startMin: 0, endHour: 17, endMin: 30, timeLabel: "17:00", type: "task", color: Colors.serviceColors.tasks.icon },
  ],
  "2026-02-21": [
    { id: "4", title: "ຈອງຫ້ອງ A301", startHour: 9, startMin: 0, endHour: 11, endMin: 0, timeLabel: "09:00 - 11:00", type: "booking", color: Colors.serviceColors.rooms.icon },
    { id: "5", title: "ປະຊຸມລູກຄ້າ", startHour: 14, startMin: 0, endHour: 16, endMin: 0, timeLabel: "14:00 - 16:00", type: "meeting", color: Colors.serviceColors.meetings.icon },
  ],
  "2026-02-22": [
    { id: "6", title: "Demo ໂຄງການ", startHour: 10, startMin: 0, endHour: 12, endMin: 0, timeLabel: "10:00 - 12:00", type: "meeting", color: Colors.serviceColors.projects.icon },
  ],
  "2026-02-25": [
    { id: "7", title: "Retrospective", startHour: 15, startMin: 0, endHour: 16, endMin: 0, timeLabel: "15:00 - 16:00", type: "meeting", color: Colors.serviceColors.meetings.icon },
    { id: "8", title: "ຈອງລົດ", startHour: 8, startMin: 0, endHour: 18, endMin: 0, timeLabel: "ຕະຫຼອດມື້", type: "booking", color: Colors.serviceColors.vehicles.icon },
  ],
  "2026-02-27": [
    { id: "9", title: "ປະຊຸມ Board", startHour: 9, startMin: 0, endHour: 12, endMin: 0, timeLabel: "09:00 - 12:00", type: "meeting", color: Colors.serviceColors.meetings.icon },
  ],
  "2026-02-23": [
    { id: "10", title: "ທົບທວນເອກະສານ", startHour: 13, startMin: 0, endHour: 14, endMin: 0, timeLabel: "13:00 - 14:00", type: "task", color: Colors.serviceColors.documents.icon },
  ],
  "2026-02-24": [
    { id: "11", title: "ຝຶກອົບຮົມ", startHour: 9, startMin: 0, endHour: 12, endMin: 0, timeLabel: "09:00 - 12:00", type: "meeting", color: "#f59e0b" },
  ],
};

function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function getWeekDates(date: Date): Date[] {
  const d = new Date(date);
  const day = d.getDay();
  const start = new Date(d);
  start.setDate(d.getDate() - day);
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const dd = new Date(start);
    dd.setDate(start.getDate() + i);
    days.push(dd);
  }
  return days;
}

const HOUR_HEIGHT = 60;
const HOURS = Array.from({ length: 14 }, (_, i) => i + 7);

export default function CalendarScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { colors, isDark } = useTheme();
  const { t } = useLanguage();

  const today = useMemo(() => new Date(2026, 1, 20), []);
  const [selectedDate, setSelectedDate] = useState(today);
  const [viewMode, setViewMode] = useState<ViewMode>("day");
  const [currentMonth, setCurrentMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [showMonthPicker, setShowMonthPicker] = useState(false);

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const navigateMonth = (dir: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newMonth = new Date(currentMonth);
    newMonth.setMonth(newMonth.getMonth() + dir);
    setCurrentMonth(newMonth);
  };

  const selectDate = (d: Date) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedDate(d);
    setCurrentMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    setShowMonthPicker(false);
  };

  const goToToday = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSelectedDate(today);
    setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1));
  };

  const selectedEvents = eventsData[dateKey(selectedDate)] || [];

  const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();
  const calendarGrid: (Date | null)[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) calendarGrid.push(null);
  for (let i = 1; i <= daysInMonth; i++) {
    calendarGrid.push(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), i));
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "meeting": return "people" as const;
      case "task": return "checkmark-circle" as const;
      case "booking": return "calendar" as const;
      default: return "ellipse" as const;
    }
  };

  const renderDayView = () => {
    return (
      <View style={styles.timelineContainer}>
        {HOURS.map((hour) => {
          const hourEvents = selectedEvents.filter(
            (e) => e.startHour <= hour && e.endHour > hour
          );
          return (
            <View key={hour} style={[styles.timelineRow, { borderBottomColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }]}>
              <Text style={[styles.timeLabel, { color: colors.textMuted }]}>
                {String(hour).padStart(2, "0")}:00
              </Text>
              <View style={styles.timelineContent}>
                {selectedEvents
                  .filter((e) => e.startHour === hour)
                  .map((event) => {
                    const duration = (event.endHour + event.endMin / 60) - (event.startHour + event.startMin / 60);
                    const heightPx = Math.max(duration * HOUR_HEIGHT - 4, 36);
                    return (
                      <Pressable
                        key={event.id}
                        style={[
                          styles.timelineEvent,
                          {
                            backgroundColor: event.color + "18",
                            borderLeftColor: event.color,
                            height: heightPx,
                          },
                        ]}
                      >
                        <Text style={[styles.timelineEventTitle, { color: event.color }]} numberOfLines={1}>{event.title}</Text>
                        <Text style={[styles.timelineEventTime, { color: event.color + "99" }]}>{event.timeLabel}</Text>
                      </Pressable>
                    );
                  })}
              </View>
            </View>
          );
        })}
      </View>
    );
  };

  const renderWeekView = () => {
    return (
      <View style={styles.weekViewContainer}>
        <View style={[styles.weekHeaderRow, { borderBottomColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }]}>
          <View style={styles.timeGutter} />
          {weekDates.map((d, i) => {
            const isToday2 = isSameDay(d, today);
            const isSelected2 = isSameDay(d, selectedDate);
            return (
              <Pressable key={i} style={styles.weekHeaderCell} onPress={() => selectDate(d)}>
                <Text style={[styles.weekHeaderDay, { color: colors.textMuted }]}>{DAYS_LAO_SHORT[d.getDay()]}</Text>
                <View style={[
                  styles.weekHeaderDateCircle,
                  isToday2 && { backgroundColor: Colors.primary },
                  isSelected2 && !isToday2 && { backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.08)" },
                ]}>
                  <Text style={[
                    styles.weekHeaderDateNum,
                    { color: colors.text },
                    isToday2 && { color: "#fff" },
                  ]}>{d.getDate()}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {HOURS.map((hour) => (
          <View key={hour} style={[styles.weekTimeRow, { borderBottomColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }]}>
            <View style={styles.timeGutter}>
              <Text style={[styles.weekTimeLabel, { color: colors.textMuted }]}>{String(hour).padStart(2, "0")}</Text>
            </View>
            {weekDates.map((d, i) => {
              const key = dateKey(d);
              const dayEvents = eventsData[key] || [];
              const hourEvent = dayEvents.find((e) => e.startHour === hour);
              return (
                <Pressable key={i} style={[styles.weekCell, { borderLeftColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }]} onPress={() => selectDate(d)}>
                  {hourEvent && (
                    <View style={[styles.weekEventDot, { backgroundColor: hourEvent.color }]} />
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    );
  };

  return (
    <GradientBackground>
      <View style={[styles.fixedHeader, { paddingTop: insets.top + webTopInset + 12 }]}>
        <View style={styles.headerTop}>
          <View>
            <Text style={[styles.headerLabel, { color: colors.headerLabel }]}>MAGIC SPACE</Text>
            <Pressable onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowMonthPicker(!showMonthPicker); }}>
              <View style={styles.headerTitleRow}>
                <Text style={[styles.headerTitle, { color: colors.text }]}>
                  {MONTHS_LAO[selectedDate.getMonth()]} {selectedDate.getFullYear()}
                </Text>
                <Ionicons name={showMonthPicker ? "chevron-up" : "chevron-down"} size={20} color={colors.text} />
              </View>
            </Pressable>
          </View>
          <View style={styles.headerActions}>
            <Pressable style={[styles.todayBtn, { backgroundColor: isDark ? "rgba(122,162,247,0.12)" : "rgba(0,53,189,0.08)" }]} onPress={goToToday}>
              <Text style={[styles.todayBtnText, { color: Colors.primary }]}>{t.calendar.today}</Text>
            </Pressable>
            <NotificationBell />
          </View>
        </View>

        <View style={styles.viewToggle}>
          {(["day", "week"] as ViewMode[]).map((mode) => (
            <Pressable
              key={mode}
              style={[
                styles.viewToggleBtn,
                viewMode === mode && [styles.viewToggleBtnActive, { backgroundColor: isDark ? "rgba(122,162,247,0.15)" : Colors.primary + "12" }],
              ]}
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setViewMode(mode); }}
            >
              <Ionicons
                name={mode === "day" ? "today-outline" : "calendar-outline"}
                size={16}
                color={viewMode === mode ? Colors.primary : colors.textMuted}
              />
              <Text style={[
                styles.viewToggleText,
                { color: viewMode === mode ? Colors.primary : colors.textMuted },
                viewMode === mode && { fontFamily: "NotoSansLao_700Bold" },
              ]}>
                {mode === "day" ? "ມື້" : "ອາທິດ"}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.weekStrip}>
          {weekDates.map((d, i) => {
            const isToday2 = isSameDay(d, today);
            const isSelected2 = isSameDay(d, selectedDate);
            const hasEvt = !!eventsData[dateKey(d)];
            return (
              <Pressable key={i} style={styles.weekStripDay} onPress={() => selectDate(d)}>
                <Text style={[styles.weekStripLabel, { color: isSelected2 ? Colors.primary : colors.textMuted }]}>
                  {DAYS_LAO_SHORT[d.getDay()]}
                </Text>
                <View style={[
                  styles.weekStripCircle,
                  isToday2 && !isSelected2 && { borderWidth: 2, borderColor: Colors.primary },
                  isSelected2 && { backgroundColor: Colors.primary },
                ]}>
                  <Text style={[
                    styles.weekStripNum,
                    { color: colors.text },
                    isSelected2 && { color: "#fff", fontFamily: "NotoSansLao_700Bold" },
                  ]}>{d.getDate()}</Text>
                </View>
                {hasEvt && <View style={[styles.weekStripDot, isSelected2 && { backgroundColor: "#fff" }]} />}
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        {showMonthPicker && (
          <GlassCard style={styles.monthPickerCard}>
            <View style={styles.monthPickerHeader}>
              <Pressable onPress={() => navigateMonth(-1)} hitSlop={12}>
                <Ionicons name="chevron-back" size={22} color={colors.text} />
              </Pressable>
              <Text style={[styles.monthPickerTitle, { color: colors.text }]}>
                {MONTHS_LAO[currentMonth.getMonth()]} {currentMonth.getFullYear()}
              </Text>
              <Pressable onPress={() => navigateMonth(1)} hitSlop={12}>
                <Ionicons name="chevron-forward" size={22} color={colors.text} />
              </Pressable>
            </View>
            <View style={styles.mpWeekRow}>
              {DAYS_LAO_SHORT.map((d, i) => (
                <Text key={i} style={[styles.mpWeekText, { color: colors.textMuted }]}>{d}</Text>
              ))}
            </View>
            <View style={styles.mpGrid}>
              {calendarGrid.map((d, i) => {
                if (!d) return <View key={`e-${i}`} style={styles.mpCell} />;
                const sel = isSameDay(d, selectedDate);
                const tod = isSameDay(d, today);
                const hasEvt = !!eventsData[dateKey(d)];
                return (
                  <Pressable key={i} style={styles.mpCell} onPress={() => selectDate(d)}>
                    <View style={[
                      styles.mpCircle,
                      sel && { backgroundColor: Colors.primary },
                      tod && !sel && { borderWidth: 2, borderColor: Colors.primary },
                    ]}>
                      <Text style={[
                        styles.mpDayText,
                        { color: colors.text },
                        sel && { color: "#fff", fontFamily: "NotoSansLao_700Bold" },
                        tod && !sel && { color: Colors.primary, fontFamily: "NotoSansLao_700Bold" },
                      ]}>{d.getDate()}</Text>
                    </View>
                    {hasEvt && !sel && <View style={styles.mpDot} />}
                  </Pressable>
                );
              })}
            </View>
          </GlassCard>
        )}

        {viewMode === "day" ? (
          <View style={styles.dayViewContent}>
            <View style={styles.daySectionHeader}>
              <View style={styles.daySectionDot} />
              <Text style={[styles.daySectionTitle, { color: colors.text }]}>
                {DAYS_LAO_FULL[selectedDate.getDay()]}, {selectedDate.getDate()} {MONTHS_LAO[selectedDate.getMonth()]}
              </Text>
              <Text style={[styles.eventCount, { color: colors.textMuted }]}>
                {selectedEvents.length} ນັດໝາຍ
              </Text>
            </View>

            {selectedEvents.length === 0 ? (
              <View style={styles.emptyState}>
                <View style={[styles.emptyIcon, { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,53,189,0.05)" }]}>
                  <Ionicons name="calendar-outline" size={32} color={colors.chevron} />
                </View>
                <Text style={[styles.emptyText, { color: colors.textMuted }]}>ບໍ່ມີນັດໝາຍ</Text>
                <Text style={[styles.emptySubtext, { color: colors.textMuted }]}>ກົດ + ເພື່ອເພີ່ມນັດໝາຍໃໝ່</Text>
              </View>
            ) : (
              renderDayView()
            )}
          </View>
        ) : (
          <View style={styles.weekViewContent}>
            {renderWeekView()}
          </View>
        )}
      </ScrollView>
    </GradientBackground>
  );
}

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  fixedHeader: { paddingHorizontal: 20, paddingBottom: 0 },
  headerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  headerLabel: {
    fontSize: 11,
    fontFamily: "NotoSansLao_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  headerTitleRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  headerTitle: {
    fontSize: 22,
    fontFamily: "NotoSansLao_700Bold",
  },
  headerActions: { flexDirection: "row", gap: 8, marginTop: 16 },
  todayBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  todayBtnText: {
    fontSize: 13,
    fontFamily: "NotoSansLao_600SemiBold",
  },
  viewToggle: {
    flexDirection: "row",
    marginTop: 14,
    gap: 6,
  },
  viewToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
  },
  viewToggleBtnActive: {},
  viewToggleText: {
    fontSize: 13,
    fontFamily: "NotoSansLao_500Medium",
  },
  weekStrip: {
    flexDirection: "row",
    marginTop: 14,
    paddingBottom: 12,
  },
  weekStripDay: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  weekStripLabel: {
    fontSize: 11,
    fontFamily: "NotoSansLao_500Medium",
  },
  weekStripCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  weekStripNum: {
    fontSize: 15,
    fontFamily: "NotoSansLao_500Medium",
  },
  weekStripDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  monthPickerCard: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 16,
  },
  monthPickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  monthPickerTitle: {
    fontSize: 16,
    fontFamily: "NotoSansLao_700Bold",
  },
  mpWeekRow: { flexDirection: "row", marginBottom: 6 },
  mpWeekText: { flex: 1, textAlign: "center", fontSize: 11, fontFamily: "NotoSansLao_600SemiBold" },
  mpGrid: { flexDirection: "row", flexWrap: "wrap" },
  mpCell: {
    width: "14.28%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  mpCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  mpDayText: { fontSize: 14, fontFamily: "NotoSansLao_500Medium" },
  mpDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.primary,
    position: "absolute",
    bottom: 4,
  },
  dayViewContent: { paddingHorizontal: 20, paddingTop: 6 },
  daySectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  },
  daySectionDot: {
    width: 3,
    height: 20,
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },
  daySectionTitle: {
    flex: 1,
    fontSize: 16,
    fontFamily: "NotoSansLao_700Bold",
  },
  eventCount: {
    fontSize: 12,
    fontFamily: "NotoSansLao_500Medium",
  },
  timelineContainer: {},
  timelineRow: {
    flexDirection: "row",
    minHeight: HOUR_HEIGHT,
    borderBottomWidth: 1,
  },
  timeLabel: {
    width: 50,
    fontSize: 12,
    fontFamily: "NotoSansLao_400Regular",
    paddingTop: 4,
  },
  timelineContent: {
    flex: 1,
    paddingVertical: 2,
  },
  timelineEvent: {
    borderLeftWidth: 3,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 2,
    justifyContent: "center",
  },
  timelineEventTitle: {
    fontSize: 13,
    fontFamily: "NotoSansLao_600SemiBold",
  },
  timelineEventTime: {
    fontSize: 11,
    fontFamily: "NotoSansLao_400Regular",
    marginTop: 2,
  },
  weekViewContent: { paddingHorizontal: 4 },
  weekViewContainer: {},
  weekHeaderRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    paddingBottom: 8,
  },
  weekHeaderCell: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  weekHeaderDay: {
    fontSize: 10,
    fontFamily: "NotoSansLao_500Medium",
  },
  weekHeaderDateCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  weekHeaderDateNum: {
    fontSize: 13,
    fontFamily: "NotoSansLao_600SemiBold",
  },
  timeGutter: { width: 36, alignItems: "center" },
  weekTimeRow: {
    flexDirection: "row",
    height: 44,
    borderBottomWidth: 1,
  },
  weekTimeLabel: {
    fontSize: 10,
    fontFamily: "NotoSansLao_400Regular",
    marginTop: 2,
  },
  weekCell: {
    flex: 1,
    borderLeftWidth: 1,
    alignItems: "center",
    paddingTop: 4,
  },
  weekEventDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  emptyState: { alignItems: "center", paddingVertical: 50, gap: 8 },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyText: { fontSize: 16, fontFamily: "NotoSansLao_600SemiBold" },
  emptySubtext: { fontSize: 13, fontFamily: "NotoSansLao_400Regular" },
});

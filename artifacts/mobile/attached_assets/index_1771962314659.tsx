import React, { useState, useRef, useCallback, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Animated,
  PanResponder,
  Dimensions,
  Modal,
  Image,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialIcons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery } from "@tanstack/react-query";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { getApiUrl, apiRequest, getQueryFn } from "@/lib/query-client";
import Colors from "@/constants/colors";

const ALL_SERVICES = [
  { id: "projects", label: "ໂຄງການ", labelEn: "Projects", icon: "account-tree" as const, family: "MaterialIcons", color: "#14b8a6", bg: "rgba(20,184,166,0.1)", route: "/projects" },
  { id: "tasks", label: "ໜ້າວຽກ", labelEn: "Tasks", icon: "clipboard-text" as const, family: "MaterialCommunityIcons", color: "#3b82f6", bg: "rgba(59,130,246,0.1)", route: "/tasks" },
  { id: "meetings", label: "ປະຊຸມ", labelEn: "Meetings", icon: "videocam" as const, family: "Ionicons", color: "#f97316", bg: "rgba(249,115,22,0.1)", route: "/service/meetings" },
  { id: "leave", label: "ຂໍລາພັກ", labelEn: "Leave", icon: "calendar" as const, family: "Ionicons", color: "#f43f5e", bg: "rgba(244,63,94,0.1)", route: "/service/leave" },
  { id: "ot", label: "ຂໍ OT", labelEn: "OT Request", icon: "time" as const, family: "Ionicons", color: "#10b981", bg: "rgba(16,185,129,0.1)", route: "/service/ot" },
  { id: "documents", label: "ເອກະສານ", labelEn: "Documents", icon: "document-text" as const, family: "Ionicons", color: "#6366f1", bg: "rgba(99,102,241,0.1)", route: "/service/documents" },
  { id: "rooms", label: "ຈອງຫ້ອງ", labelEn: "Rooms", icon: "business" as const, family: "Ionicons", color: "#06b6d4", bg: "rgba(6,182,212,0.1)", route: "/meeting-rooms" },
  { id: "vehicles", label: "ຈອງລົດ", labelEn: "Vehicles", icon: "car-sport" as const, family: "Ionicons", color: "#f59e0b", bg: "rgba(245,158,11,0.1)", route: "/vehicles" },
  { id: "supplies", label: "ເຄື່ອງໃຊ້", labelEn: "Supplies", icon: "pencil" as const, family: "Ionicons", color: "#ec4899", bg: "rgba(236,72,153,0.1)", route: "/service/supplies" },
  { id: "employees", label: "ພະນັກງານ", labelEn: "Employees", icon: "people" as const, family: "Ionicons", color: "#8b5cf6", bg: "rgba(139,92,246,0.1)", route: "/service/employees" },
];

const DEFAULT_PINNED = ["projects", "tasks", "meetings", "leave", "ot", "documents", "rooms", "vehicles"];
const STORAGE_KEY = "quick_access_pinned";

const recentActivities = [
  {
    id: "1",
    title: "ໃບລາພັກຖືກອະນຸມັດ",
    subtitle: "ໃບລາພັກປະຈຳປີຂອງທ່ານໄດ້ຖືກອະນຸມັດໂດຍຫົວໜ້າພະແນກ.",
    time: "10:30",
    status: "ອະນຸມັດແລ້ວ",
    statusColor: "#10b981",
    borderColor: "#34d399",
    iconColor: "#10b981",
    iconBg: "rgba(16,185,129,0.1)",
  },
  {
    id: "2",
    title: "ໜ້າວຽກໃໝ່ຖືກມອບໝາຍ",
    subtitle: "ອອກແບບ UI ສຳລັບໂມດູນ HR - ກຳນົດສົ່ງ 25/01",
    time: "09:15",
    status: "ກຳລັງດຳເນີນ",
    statusColor: "#3b82f6",
    borderColor: "#60a5fa",
    iconColor: "#3b82f6",
    iconBg: "rgba(59,130,246,0.1)",
  },
  {
    id: "3",
    title: "ຈອງຫ້ອງ A301 ສຳເລັດ",
    subtitle: "ຫ້ອງ A301 ຈອງສຳລັບ ວັນທີ 06/01 ເວລາ 09:00-11:00",
    time: "ວານນີ້",
    status: "ສຳເລັດ",
    statusColor: "#8b5cf6",
    borderColor: "#a78bfa",
    iconColor: "#8b5cf6",
    iconBg: "rgba(139,92,246,0.1)",
  },
];

function QuickMenuIcon({ item }: { item: typeof ALL_SERVICES[0] }) {
  const size = 26;
  if (item.family === "MaterialIcons") return <MaterialIcons name={item.icon as any} size={size} color={item.color} />;
  if (item.family === "MaterialCommunityIcons") return <MaterialCommunityIcons name={item.icon as any} size={size} color={item.color} />;
  return <Ionicons name={item.icon as any} size={size} color={item.color} />;
}

function SwipeClockIn({ colors }: { colors: any }) {
  const [clockedIn, setClockedIn] = useState(false);
  const [checkInTime, setCheckInTime] = useState("00:00");
  const [checkOutTime, setCheckOutTime] = useState("00:00");
  const pan = useRef(new Animated.Value(0)).current;
  const trackWidth = Dimensions.get("window").width - 40 - 40 - 10;
  const thumbSize = 56;
  const maxSlide = trackWidth - thumbSize - 4;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !clockedIn,
      onMoveShouldSetPanResponder: () => !clockedIn,
      onPanResponderMove: (_, gestureState) => {
        const newVal = Math.max(0, Math.min(gestureState.dx, maxSlide));
        pan.setValue(newVal);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx > maxSlide * 0.7) {
          Animated.spring(pan, { toValue: maxSlide, useNativeDriver: false }).start(() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setClockedIn(true);
            const now = new Date();
            setCheckInTime(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
          });
        } else {
          Animated.spring(pan, { toValue: 0, useNativeDriver: false }).start();
        }
      },
    })
  ).current;

  const handleCheckOut = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const now = new Date();
    setCheckOutTime(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
  };

  return (
    <>
      <GlassCard style={{ padding: 18, marginBottom: 16 }}>
        {!clockedIn ? (
          <>
            <View style={[styles.swipeTrack, { backgroundColor: colors.isDark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.4)", borderColor: colors.isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.1)" }]}>
              <Text style={[styles.swipeText, { color: Colors.primary }]}>ເລື່ອນເພື່ອລົງທະບຽນເຂົ້າວຽກ</Text>
              <Animated.View style={[styles.swipeThumb, { transform: [{ translateX: pan }] }]} {...panResponder.panHandlers}>
                <LinearGradient colors={["#34d399", "#39FF14"]} style={styles.swipeThumbGradient}>
                  <Ionicons name="chevron-forward" size={24} color="#fff" />
                </LinearGradient>
              </Animated.View>
            </View>
            <Text style={[styles.swipeHint, { color: colors.textMuted }]}>ເລີ່ມຕົ້ນມື້ເຮັດວຽກຂອງທ່ານໂດຍການລົງທະບຽນ</Text>
          </>
        ) : (
          <Pressable
            onPress={handleCheckOut}
            style={({ pressed }) => [
              styles.checkOutButton,
              pressed && { opacity: 0.85 },
            ]}
          >
            <LinearGradient colors={["#f43f5e", "#e11d48"]} style={styles.checkOutGradient}>
              <Ionicons name="log-out-outline" size={22} color="#fff" />
              <Text style={styles.checkOutText}>ລົງທະບຽນອອກວຽກ</Text>
            </LinearGradient>
          </Pressable>
        )}
      </GlassCard>

      <View style={styles.dateRow}>
        <View style={styles.dateLeft}>
          <Ionicons name="calendar-outline" size={18} color={Colors.primary} />
          <Text style={[styles.dateText, { color: colors.text }]}>ວັນພະຫັດ, 20 ກຸມພາ 2026</Text>
        </View>
        <Pressable style={[styles.timesheetBtn, { backgroundColor: colors.cardBg, borderColor: colors.cardBorder }]}>
          <Ionicons name="time-outline" size={14} color={Colors.primary} />
          <Text style={styles.timesheetText}>ຕາຕະລາງເວລາ</Text>
        </Pressable>
      </View>

      <View style={styles.timeCardsRow}>
        <GlassCard style={[styles.timeCard, { borderColor: "rgba(52,211,153,0.2)" }]}>
          <Text style={[styles.timeCardLabel, { color: colors.textMuted }]}>ເຂົ້າວຽກ</Text>
          <Text style={[styles.timeCardValue, { color: "#10b981" }]}>{checkInTime}</Text>
          <View style={styles.timeCardStatus}>
            <View style={[styles.statusDot, { backgroundColor: clockedIn ? "#10b981" : "#94a3b8" }]} />
            <Text style={[styles.timeCardStatusText, { color: clockedIn ? "rgba(16,185,129,0.7)" : colors.textMuted }]}>
              {clockedIn ? "ບັນທຶກແລ້ວ" : "ລໍຖ້າການບັນທຶກ"}
            </Text>
          </View>
        </GlassCard>
        <GlassCard style={[styles.timeCard, { borderColor: "rgba(244,63,94,0.2)" }]}>
          <Text style={[styles.timeCardLabel, { color: colors.textMuted }]}>ອອກວຽກ</Text>
          <Text style={[styles.timeCardValue, { color: "#f43f5e" }]}>{checkOutTime}</Text>
          <View style={styles.timeCardStatus}>
            <View style={[styles.statusDot, { backgroundColor: checkOutTime !== "00:00" ? "#f43f5e" : "#94a3b8" }]} />
            <Text style={[styles.timeCardStatusText, { color: checkOutTime !== "00:00" ? "rgba(244,63,94,0.7)" : colors.textMuted }]}>
              {checkOutTime !== "00:00" ? "ບັນທຶກແລ້ວ" : "ຍັງບໍ່ໄດ້ບັນທຶກ"}
            </Text>
          </View>
        </GlassCard>
      </View>
    </>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 20;
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  const { t, language } = useLanguage();

  const orgId = user?.orgId;

  const { data: employeeData } = useQuery<any>({
    queryKey: [`/api/employee/me?userId=${user?.id}`],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!user?.id,
  });

  const { data: departments } = useQuery<any[]>({
    queryKey: [`/api/admin/departments?orgId=${orgId}`],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!orgId,
  });

  const { data: positions } = useQuery<any[]>({
    queryKey: [`/api/admin/positions?orgId=${orgId}`],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!orgId,
  });

  const { data: orgData } = useQuery<any>({
    queryKey: ["/api/organization", orgId || ""],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!orgId,
  });

  const { data: unreadData } = useQuery<{ count: number }>({
    queryKey: ["/api/notifications/unread-count", user?.id],
    queryFn: async () => {
      if (!user?.id) return { count: 0 };
      const res = await apiRequest("GET", `/api/notifications/unread-count?userId=${user.id}`);
      return res.json();
    },
    enabled: !!user?.id,
    refetchInterval: 15000,
  });
  const unreadCount = unreadData?.count || 0;

  const empDeptName = departments?.find((d: any) => d.id === employeeData?.departmentId)?.name || "";
  const empPosName = positions?.find((p: any) => p.id === employeeData?.positionId)?.name || "";
  const empName = employeeData ? `${employeeData.firstName} ${employeeData.lastName}` : user ? `${user.firstName} ${user.lastName}` : t.home.greeting;
  const roleText = [empDeptName, empPosName].filter(Boolean).join(" · ");
  const empCode = employeeData?.employeeCode || "";
  const orgName = orgData?.name || "";

  const getProfileImageUrl = (imgPath: string | null | undefined) => {
    if (!imgPath) return null;
    if (imgPath.startsWith("http")) return imgPath;
    try {
      const base = getApiUrl();
      return `${base}${imgPath.startsWith("/") ? imgPath.slice(1) : imgPath}`;
    } catch { return null; }
  };
  const profileImageUrl = getProfileImageUrl(employeeData?.profileImage || user?.profileImage);

  const [pinnedIds, setPinnedIds] = useState<string[]>(DEFAULT_PINNED);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editPinned, setEditPinned] = useState<string[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((val) => {
      if (val) {
        try { setPinnedIds(JSON.parse(val)); } catch {}
      }
    });
  }, []);

  const pinnedItems = useMemo(() => {
    return pinnedIds
      .map((id) => ALL_SERVICES.find((s) => s.id === id))
      .filter(Boolean) as typeof ALL_SERVICES;
  }, [pinnedIds]);

  const handleMenuPress = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const svc = ALL_SERVICES.find((s) => s.id === id);
    if (svc?.route) {
      router.push(svc.route as any);
    }
  };

  const openEditModal = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setEditPinned([...pinnedIds]);
    setEditModalVisible(true);
  };

  const toggleEditPin = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setEditPinned((prev) => prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]);
  };

  const saveEditPinned = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setPinnedIds(editPinned);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(editPinned));
    setEditModalVisible(false);
  };

  return (
    <GradientBackground>
      <View style={[styles.headerArea, { paddingTop: insets.top + webTopInset + 12 }]}>
        <View style={[styles.heroCard, { backgroundColor: isDark ? "rgba(30,33,55,0.9)" : "#f0f2fa", borderColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.08)" }]}>
          <View style={[styles.heroAccentBlob, { backgroundColor: isDark ? "rgba(0,53,189,0.12)" : "rgba(0,53,189,0.06)" }]} />
          <View style={styles.heroContent}>
            <Pressable onPress={() => router.push("/(tabs)/profile")} style={styles.heroAvatarWrap}>
              {profileImageUrl ? (
                <Image source={{ uri: profileImageUrl }} style={styles.heroAvatarImg} />
              ) : (
                <View style={[styles.heroAvatarCircle, { backgroundColor: isDark ? "rgba(30,33,55,1)" : "#e8eaf4" }]}>
                  <View style={styles.heroShieldWrap}>
                    <Ionicons name="shield-checkmark" size={28} color="#0035BD" />
                  </View>
                </View>
              )}
              <View style={styles.heroCheckBadge}>
                <Ionicons name="checkmark-circle" size={18} color="#0035BD" />
              </View>
            </Pressable>
            <View style={styles.heroInfo}>
              <Text style={[styles.heroName, { color: colors.text }]} numberOfLines={1}>{empName}</Text>
              <Text style={styles.heroRoleLabel} numberOfLines={1}>
                {user?.role === "superadmin" ? "Super Admin" : roleText || "User"}
              </Text>
              {empCode ? (
                <View style={styles.heroEmailRow}>
                  <Ionicons name="id-card-outline" size={13} color={isDark ? "rgba(255,255,255,0.45)" : "#8b8fa3"} />
                  <Text style={[styles.heroEmail, { color: isDark ? "rgba(255,255,255,0.45)" : "#8b8fa3" }]} numberOfLines={1}>{empCode}</Text>
                </View>
              ) : null}
            </View>
            <Pressable
              style={({ pressed }) => [styles.notifBtn, pressed && { opacity: 0.7 }, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)" }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/notifications");
              }}
            >
              <Ionicons name="notifications-outline" size={22} color={Colors.primary} />
              {unreadCount > 0 && (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>{unreadCount > 99 ? "99+" : unreadCount}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.mainContent}>
          <SwipeClockIn colors={{ ...colors, isDark }} />

          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t.home.quickAccess}</Text>
            <Pressable onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/(tabs)/services");
            }}>
              <Text style={styles.viewAllText}>{t.admin.viewAll}</Text>
            </Pressable>
          </View>

          <View style={styles.quickGrid}>
            {pinnedItems.map((item) => (
              <Pressable
                key={item.id}
                style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.7, transform: [{ scale: 0.95 }] }]}
                onPress={() => handleMenuPress(item.id)}
              >
                <GlassCard style={[styles.quickIconBox, { backgroundColor: isDark ? "rgba(30,33,50,0.8)" : undefined }]}>
                  <View style={[styles.quickIconInner, { backgroundColor: item.bg }]}>
                    <QuickMenuIcon item={item} />
                  </View>
                </GlassCard>
                <Text style={[styles.quickLabel, { color: colors.textSecondary }]} numberOfLines={1}>{language === "lo" ? item.label : item.labelEn}</Text>
              </Pressable>
            ))}
            <Pressable
              style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.7, transform: [{ scale: 0.95 }] }]}
              onPress={openEditModal}
            >
              <GlassCard style={[styles.quickIconBox, { backgroundColor: isDark ? "rgba(30,33,50,0.8)" : undefined }]}>
                <View style={[styles.quickIconInner, { backgroundColor: "rgba(148,163,184,0.1)" }]}>
                  <Ionicons name="add" size={26} color="#94a3b8" />
                </View>
              </GlassCard>
              <Text style={[styles.quickLabel, { color: colors.textSecondary }]} numberOfLines={1}>{language === "lo" ? "ແກ້ໄຂ" : "Edit"}</Text>
            </Pressable>
          </View>

          <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 8, marginBottom: 14 }]}>{t.home.recentActivity}</Text>

          {recentActivities.map((act) => (
            <GlassCard key={act.id} style={[styles.activityCard, { borderLeftColor: act.borderColor }]}>
              <View style={styles.activityRow}>
                <View style={styles.activityLeft}>
                  <View style={[styles.activityIcon, { backgroundColor: act.iconBg }]}>
                    <Ionicons
                      name={act.id === "1" ? "checkmark-circle" : act.id === "2" ? "clipboard" : "calendar"}
                      size={20}
                      color={act.iconColor}
                    />
                  </View>
                  <View style={styles.activityInfo}>
                    <Text style={[styles.activityTitle, { color: colors.text }]}>{act.title}</Text>
                    <Text style={[styles.activitySubtitle, { color: colors.textSecondary }]}>{act.subtitle}</Text>
                    <View style={[styles.activityBadge, { backgroundColor: act.iconBg }]}>
                      <Text style={[styles.activityBadgeText, { color: act.statusColor }]}>{act.status}</Text>
                    </View>
                  </View>
                </View>
                <Text style={[styles.activityTime, { color: colors.textMuted }]}>{act.time}</Text>
              </View>
            </GlassCard>
          ))}
        </View>
      </ScrollView>

      <FAB colors={colors} isDark={isDark} />

      <Modal visible={editModalVisible} animationType="fade" transparent onRequestClose={() => setEditModalVisible(false)}>
        <Pressable style={styles.editOverlay} onPress={() => setEditModalVisible(false)}>
          <Pressable style={[styles.editSheet, { backgroundColor: isDark ? "#1a1c36" : "#fff" }]} onPress={(e) => e.stopPropagation()}>
            <View style={styles.editSheetHandle} />
            <View style={styles.editHeader}>
              <Text style={[styles.editTitle, { color: colors.text }]}>{language === "lo" ? "ແກ້ໄຂທາງລັດ" : "Edit Shortcuts"}</Text>
              <Pressable onPress={() => setEditModalVisible(false)} hitSlop={12}>
                <Ionicons name="close" size={22} color={colors.text} />
              </Pressable>
            </View>
            <Text style={[styles.editSubtitle, { color: colors.textMuted }]}>
              {language === "lo" ? "ເລືອກບໍລິການທີ່ຕ້ອງການສະແດງ" : "Choose services to display"}
            </Text>
            <ScrollView style={styles.editList} showsVerticalScrollIndicator={false}>
              {ALL_SERVICES.map((svc) => {
                const isPinned = editPinned.includes(svc.id);
                return (
                  <Pressable
                    key={svc.id}
                    style={({ pressed }) => [styles.editRow, pressed && { opacity: 0.7 }, isPinned && { backgroundColor: isDark ? "rgba(0,53,189,0.08)" : "rgba(0,53,189,0.04)" }]}
                    onPress={() => toggleEditPin(svc.id)}
                  >
                    <View style={[styles.editIconWrap, { backgroundColor: svc.bg }]}>
                      <QuickMenuIcon item={svc} />
                    </View>
                    <Text style={[styles.editLabel, { color: colors.text }]}>{language === "lo" ? svc.label : svc.labelEn}</Text>
                    <Ionicons
                      name={isPinned ? "checkbox" : "square-outline"}
                      size={24}
                      color={isPinned ? Colors.primary : colors.textMuted}
                    />
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable
              style={({ pressed }) => [styles.editSaveBtn, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}
              onPress={saveEditPinned}
            >
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
              <Text style={styles.editSaveBtnText}>{language === "lo" ? "ບັນທຶກ" : "Save"}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </GradientBackground>
  );
}

const fabActions = [
  { id: "leave", label: "ຂໍລາພັກ", icon: "calendar-outline" as const, color: "#f43f5e", bg: "rgba(244,63,94,0.15)" },
  { id: "ot", label: "ຂໍ OT", icon: "time-outline" as const, color: "#10b981", bg: "rgba(16,185,129,0.15)" },
  { id: "room", label: "ຈອງຫ້ອງປະຊຸມ", icon: "business-outline" as const, color: "#06b6d4", bg: "rgba(6,182,212,0.15)" },
  { id: "car", label: "ຈອງລົດ", icon: "car-sport-outline" as const, color: "#f59e0b", bg: "rgba(245,158,11,0.15)" },
];

function FAB({ colors, isDark }: { colors: any; isDark: boolean }) {
  const [open, setOpen] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  const closeFab = useCallback(() => {
    Animated.parallel([
      Animated.timing(anim, { toValue: 0, useNativeDriver: true, duration: 200 }),
      Animated.timing(rotateAnim, { toValue: 0, useNativeDriver: true, duration: 200 }),
    ]).start(() => setOpen(false));
  }, []);

  const toggle = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (open) {
      closeFab();
    } else {
      Animated.parallel([
        Animated.spring(anim, { toValue: 1, useNativeDriver: true, friction: 6, tension: 50 }),
        Animated.spring(rotateAnim, { toValue: 1, useNativeDriver: true, friction: 6, tension: 50 }),
      ]).start();
      setOpen(true);
    }
  }, [open, closeFab]);

  const handleAction = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Animated.parallel([
      Animated.timing(anim, { toValue: 0, useNativeDriver: true, duration: 200 }),
      Animated.timing(rotateAnim, { toValue: 0, useNativeDriver: true, duration: 200 }),
    ]).start(() => setOpen(false));
  };

  const rotation = rotateAnim.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "45deg"] });
  const overlayOpacity = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  return (
    <>
      {open && (
        <Animated.View style={[styles.fabOverlay, { opacity: overlayOpacity }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={toggle} />
        </Animated.View>
      )}

      <View style={styles.fabContainer} pointerEvents="box-none">
        {open && (
          <Animated.View style={[
            styles.fabMenuCard,
            {
              backgroundColor: isDark ? "rgba(20,22,38,0.92)" : "rgba(255,255,255,0.85)",
              borderColor: isDark ? "rgba(55,60,85,0.5)" : "rgba(255,255,255,0.7)",
              opacity: anim,
              transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }],
            },
          ]}>
            {fabActions.map((action, index) => (
              <Pressable
                key={action.id}
                style={({ pressed }) => [
                  styles.fabMenuItem,
                  index < fabActions.length - 1 && { borderBottomWidth: 1, borderBottomColor: isDark ? "rgba(55,60,85,0.3)" : "rgba(0,0,0,0.05)" },
                  pressed && { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)" },
                ]}
                onPress={() => handleAction(action.id)}
              >
                <View style={[styles.fabMenuIcon, { backgroundColor: action.bg }]}>
                  <Ionicons name={action.icon as any} size={20} color={action.color} />
                </View>
                <Text style={[styles.fabMenuLabel, { color: colors.text }]}>{action.label}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </Pressable>
            ))}
          </Animated.View>
        )}

        <Pressable
          style={({ pressed }) => [styles.fabMain, pressed && { transform: [{ scale: 0.92 }] }]}
          onPress={toggle}
        >
          <LinearGradient colors={["#0035BD", "#002090"]} style={styles.fabMainGradient}>
            <Animated.View style={{ transform: [{ rotate: rotation }] }}>
              <Ionicons name="add" size={30} color="#fff" />
            </Animated.View>
          </LinearGradient>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  headerArea: {
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  heroCard: {
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    position: "relative" as const,
  },
  heroAccentBlob: {
    position: "absolute" as const,
    left: -30,
    top: -20,
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  heroContent: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 14,
  },
  heroAvatarWrap: {
    position: "relative" as const,
  },
  heroAvatarImg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: "rgba(0,53,189,0.15)",
  },
  heroAvatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center" as const,
    alignItems: "center" as const,
  },
  heroShieldWrap: {
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  heroCheckBadge: {
    position: "absolute" as const,
    bottom: -2,
    left: -2,
    backgroundColor: "#fff",
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  heroInfo: { flex: 1, gap: 2 },
  heroName: {
    fontSize: 14,
    fontFamily: "NotoSansLao_700Bold",
    lineHeight: 20,
  },
  heroRoleLabel: {
    fontSize: 11,
    fontFamily: "NotoSansLao_600SemiBold",
    color: "#0035BD",
  },
  heroEmailRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 5,
    marginTop: 2,
  },
  heroEmail: {
    fontSize: 11,
    fontFamily: "NotoSansLao_400Regular",
    flex: 1,
  },
  notifBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  notifBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#ef4444",
    borderWidth: 2,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  notifBadgeText: { fontSize: 8, fontFamily: "NotoSansLao_700Bold", color: "#fff" },
  mainContent: { paddingHorizontal: 20, paddingTop: 16, marginTop: 12, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  swipeTrack: {
    height: 62,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    overflow: "hidden",
  },
  swipeText: {
    fontSize: 14,
    fontFamily: "NotoSansLao_600SemiBold",
    letterSpacing: 0.5,
  },
  swipeThumb: {
    position: "absolute",
    left: 3,
    top: 3,
    width: 56,
    height: 56,
    borderRadius: 16,
    overflow: "hidden",
  },
  swipeThumbGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  swipeHint: {
    textAlign: "center",
    fontSize: 12,
    fontFamily: "NotoSansLao_400Regular",
    marginTop: 10,
  },
  checkOutButton: {
    borderRadius: 18,
    overflow: "hidden",
  },
  checkOutGradient: {
    height: 56,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  checkOutText: {
    fontSize: 15,
    fontFamily: "NotoSansLao_700Bold",
    color: "#fff",
  },
  dateRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
    marginTop: 4,
  },
  dateLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  dateText: { fontSize: 14, fontFamily: "NotoSansLao_700Bold" },
  timesheetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  timesheetText: { fontSize: 11, fontFamily: "NotoSansLao_600SemiBold", color: Colors.primary },
  timeCardsRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
  timeCard: { flex: 1, padding: 14, alignItems: "center", borderWidth: 1 },
  timeCardLabel: {
    fontSize: 10,
    fontFamily: "NotoSansLao_700Bold",
    textTransform: "uppercase",
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  timeCardValue: { fontSize: 30, fontFamily: "NotoSansLao_700Bold" },
  timeCardStatus: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  timeCardStatusText: { fontSize: 11, fontFamily: "NotoSansLao_400Regular" },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 18, fontFamily: "NotoSansLao_700Bold" },
  viewAllText: { fontSize: 12, fontFamily: "NotoSansLao_500Medium", color: Colors.primary },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 24,
  },
  quickItem: {
    width: "25%",
    alignItems: "center",
    gap: 6,
    marginBottom: 18,
  },
  quickIconBox: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
  },
  quickIconInner: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: {
    fontSize: 11,
    fontFamily: "NotoSansLao_500Medium",
    textAlign: "center",
  },
  activityCard: {
    padding: 14,
    marginBottom: 10,
    borderLeftWidth: 4,
  },
  activityRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  activityLeft: { flexDirection: "row", gap: 10, flex: 1 },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  activityInfo: { flex: 1, gap: 4 },
  activityTitle: { fontSize: 14, fontFamily: "NotoSansLao_700Bold" },
  activitySubtitle: { fontSize: 12, fontFamily: "NotoSansLao_400Regular", lineHeight: 18 },
  activityBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  activityBadgeText: { fontSize: 10, fontFamily: "NotoSansLao_700Bold" },
  activityTime: { fontSize: 11, fontFamily: "NotoSansLao_400Regular", marginLeft: 8 },
  fabOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.35)",
    zIndex: 90,
  },
  fabContainer: {
    position: "absolute",
    bottom: Platform.OS === "web" ? 100 : 90,
    right: 20,
    alignItems: "flex-end",
    zIndex: 100,
  },
  fabMain: {
    width: 58,
    height: 58,
    borderRadius: 29,
    overflow: "hidden",
    ...Platform.select({
      ios: { shadowColor: "#0035BD", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12 },
      android: { elevation: 8 },
      default: {},
    }),
  },
  fabMainGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  fabMenuCard: {
    position: "absolute",
    bottom: 68,
    right: 0,
    width: 220,
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.15, shadowRadius: 16 },
      android: { elevation: 8 },
      default: {},
    }),
  },
  fabMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
  },
  fabMenuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  fabMenuLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: "NotoSansLao_600SemiBold",
  },
  editOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  editSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingBottom: 34,
    maxHeight: "75%",
  },
  editSheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(148,163,184,0.3)",
    alignSelf: "center",
    marginTop: 10,
    marginBottom: 12,
  },
  editHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  editTitle: {
    fontSize: 18,
    fontFamily: "NotoSansLao_700Bold",
  },
  editSubtitle: {
    fontSize: 13,
    fontFamily: "NotoSansLao_400Regular",
    marginBottom: 12,
  },
  editList: {
    marginBottom: 16,
  },
  editRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 14,
    gap: 12,
  },
  editIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  editLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: "NotoSansLao_500Medium",
  },
  editSaveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
  },
  editSaveBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "NotoSansLao_600SemiBold",
  },
});

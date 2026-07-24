import React, { useState, useMemo, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  TextInput,
  Image,
  Modal,
  FlatList,
  ActivityIndicator,
  Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import { getApiUrl, getQueryFn, apiRequest } from "@/lib/query-client";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;

type FilterType = "all" | "group" | "unread" | "starred";

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { user } = useAuth();
  const qc = useQueryClient();

  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());
  const [fabOpen, setFabOpen] = useState(false);
  const fabAnim = useRef(new Animated.Value(0)).current;
  const fabRotate = useRef(new Animated.Value(0)).current;
  const [newChatModal, setNewChatModal] = useState(false);
  const [newGroupModal, setNewGroupModal] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [groupImage, setGroupImage] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const t = (lo: string, en: string) => (language === "lo" ? lo : en);
  const orgId = user?.orgId;
  const userId = user?.id;

  const { data: conversationsData, isLoading: convsLoading } = useQuery<any[]>({
    queryKey: [`/api/conversations?userId=${userId}`],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!userId,
    refetchInterval: 5000,
  });

  const empQueryKey = orgId ? `/api/admin/employees?orgId=${orgId}` : `/api/admin/employees`;
  const { data: employees, isLoading: empLoading } = useQuery<any[]>({
    queryKey: [empQueryKey],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: newChatModal || newGroupModal,
  });

  const createConvMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/conversations", data);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [`/api/conversations?userId=${userId}`] });
    },
  });

  const conversations = conversationsData || [];

  const filteredEmployees = useMemo(() => {
    if (!employees) return [];
    return employees.filter((e: any) => {
      if (e.userId === userId) return false;
      const name = `${e.firstName} ${e.lastName}`.toLowerCase();
      return name.includes(employeeSearch.toLowerCase());
    });
  }, [employees, employeeSearch, userId]);

  const getDisplayName = (conv: any) => {
    if (conv.isGroup) return conv.groupName || t("ກຸ່ມ", "Group");
    const other = conv.members?.find((m: any) => m.id !== userId);
    if (other) return `${other.firstName || ""} ${other.lastName || ""}`.trim();
    return t("ແຊັດ", "Chat");
  };

  const getInitials = (conv: any) => {
    if (conv.isGroup) {
      const name = conv.groupName || "";
      return name.slice(0, 2) || "GR";
    }
    const other = conv.members?.find((m: any) => m.id !== userId);
    if (other) return (other.firstName?.[0] || "") + (other.lastName?.[0] || "");
    return "??";
  };

  const getLastMessageText = (conv: any) => {
    if (!conv.lastMessage) return t("ຍັງບໍ່ມີຂໍ້ຄວາມ", "No messages yet");
    const msg = conv.lastMessage;
    if (msg.type === "sticker") return msg.stickerEmoji || "🎉";
    if (msg.type === "voice") return "🎤 " + t("ເສຍງ", "Voice");
    if (msg.type === "file") return "📎 " + (msg.fileName || t("ໄຟລ໌", "File"));
    if (msg.type === "image") return "📷 " + t("ຮູບພາບ", "Photo");
    return msg.content || "";
  };

  const getTimeDisplay = (conv: any) => {
    const ts = conv.lastMessage?.createdAt || conv.updatedAt || conv.createdAt;
    if (!ts) return "";
    const d = new Date(ts);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 86400000 && d.getDate() === now.getDate()) {
      return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
    }
    if (diff < 172800000) return t("ມື້ວານ", "Yesterday");
    return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}`;
  };

  const getOtherProfileImage = (conv: any) => {
    if (conv.isGroup) return conv.groupImage || null;
    const other = conv.members?.find((m: any) => m.id !== userId);
    return other?.profileImage || null;
  };

  const chatList = useMemo(() => {
    let list = conversations.map((c: any) => ({
      ...c,
      displayName: getDisplayName(c),
      initials: getInitials(c),
      lastMessageText: getLastMessageText(c),
      timeDisplay: getTimeDisplay(c),
      profileImage: getOtherProfileImage(c),
      starred: starredIds.has(c.id),
    }));
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter((c: any) => c.displayName.toLowerCase().includes(q) || c.lastMessageText.toLowerCase().includes(q));
    }
    if (activeFilter === "group") list = list.filter((c: any) => c.isGroup);
    if (activeFilter === "unread") list = list.filter((c: any) => (c.unreadCount || 0) > 0);
    if (activeFilter === "starred") list = list.filter((c: any) => c.starred);
    return list;
  }, [conversations, searchQuery, activeFilter, starredIds, userId]);

  const counts = useMemo(() => ({
    all: conversations.length,
    group: conversations.filter((c: any) => c.isGroup).length,
    unread: conversations.filter((c: any) => (c.unreadCount || 0) > 0).length,
    starred: conversations.filter((c: any) => starredIds.has(c.id)).length,
  }), [conversations, starredIds]);

  const toggleStar = useCallback((id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setStarredIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const getProfileImageUrl = (imgPath: string | null | undefined) => {
    if (!imgPath) return null;
    if (imgPath.startsWith("http")) return imgPath;
    try {
      const base = getApiUrl();
      return `${base}${imgPath.startsWith("/") ? imgPath.slice(1) : imgPath}`;
    } catch { return null; }
  };

  const groupColors = ["#6366f1", "#0ea5e9", "#f59e0b", "#e11d48", "#10b981", "#8b5cf6"];
  const getAvatarColor = (id: string) => {
    let hash = 0;
    for (let i = 0; i < id.length; i++) hash = id.charCodeAt(i) + ((hash << 5) - hash);
    return groupColors[Math.abs(hash) % groupColors.length];
  };

  const filterChips: { key: FilterType; lo: string; en: string; count: number }[] = [
    { key: "all", lo: "ແຊັດ", en: "Chats", count: counts.all },
    { key: "group", lo: "ກຸ່ມ", en: "Groups", count: counts.group },
    { key: "unread", lo: "ຍັງບໍ່ໄດ້ອ່ານ", en: "Unread", count: counts.unread },
    { key: "starred", lo: "ດາວ", en: "Star", count: counts.starred },
  ];

  const fabActions = [
    { key: "chat", icon: "chatbubble-outline" as const, lo: "ແຊັດໃໝ່", en: "New Chat", color: "#3b82f6" },
    { key: "group", icon: "people-outline" as const, lo: "ກຸ່ມໃໝ່", en: "New Group", color: "#10b981" },
  ];

  const closeFab = () => {
    Animated.parallel([
      Animated.timing(fabAnim, { toValue: 0, useNativeDriver: true, duration: 200 }),
      Animated.timing(fabRotate, { toValue: 0, useNativeDriver: true, duration: 200 }),
    ]).start(() => setFabOpen(false));
  };

  const toggleFab = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (fabOpen) {
      closeFab();
    } else {
      Animated.parallel([
        Animated.spring(fabAnim, { toValue: 1, useNativeDriver: true, friction: 6, tension: 50 }),
        Animated.spring(fabRotate, { toValue: 1, useNativeDriver: true, friction: 6, tension: 50 }),
      ]).start();
      setFabOpen(true);
    }
  };

  const handleFabAction = (key: string) => {
    Animated.parallel([
      Animated.timing(fabAnim, { toValue: 0, useNativeDriver: true, duration: 200 }),
      Animated.timing(fabRotate, { toValue: 0, useNativeDriver: true, duration: 200 }),
    ]).start(() => setFabOpen(false));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (key === "chat") {
      setNewChatModal(true);
    } else if (key === "group") {
      setNewGroupModal(true);
      setSelectedMembers([]);
      setGroupName("");
      setGroupImage(null);
    }
  };

  const pickGroupImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          setUploadingImage(true);
          try {
            const mimeType = asset.mimeType || "image/jpeg";
            const base64Data = `data:${mimeType};base64,${asset.base64}`;
            const res = await apiRequest("POST", "/api/upload", { base64: base64Data });
            const data = await res.json();
            if (data.url) {
              setGroupImage(data.url);
            }
          } catch (err) {
            console.error("Failed to upload group image", err);
          } finally {
            setUploadingImage(false);
          }
        }
      }
    } catch (err) {
      console.error("Image picker error", err);
    }
  };

  const startDirectChat = async (emp: any) => {
    if (!userId) return;
    setNewChatModal(false);
    setEmployeeSearch("");
    try {
      const targetUserId = emp.userId || emp.id;
      const conv = await createConvMutation.mutateAsync({
        isGroup: false,
        orgId: orgId || emp.orgId || "",
        createdBy: userId,
        memberIds: [targetUserId],
      });
      router.push({
        pathname: "/chat-detail",
        params: {
          conversationId: conv.id,
          chatName: `${emp.firstName} ${emp.lastName}`.trim(),
          isGroup: "false",
          initials: (emp.firstName?.[0] || "") + (emp.lastName?.[0] || ""),
        },
      });
    } catch (e) {
      console.error("Failed to create conversation", e);
    }
  };

  const createGroupChat = async () => {
    if (!userId || selectedMembers.length === 0 || !groupName.trim()) return;
    setNewGroupModal(false);
    try {
      const conv = await createConvMutation.mutateAsync({
        isGroup: true,
        groupName: groupName.trim(),
        groupDescription: groupDescription.trim(),
        groupImage: groupImage || "",
        orgId: orgId || "",
        createdBy: userId,
        memberIds: selectedMembers,
      });
      router.push({
        pathname: "/chat-detail",
        params: {
          conversationId: conv.id,
          chatName: groupName.trim(),
          isGroup: "true",
          initials: groupName.trim().slice(0, 2),
        },
      });
    } catch (e) {
      console.error("Failed to create group", e);
    }
    setGroupName("");
    setGroupDescription("");
    setSelectedMembers([]);
    setEmployeeSearch("");
    setGroupImage(null);
  };

  const toggleMember = (empUserId: string) => {
    setSelectedMembers((prev) => prev.includes(empUserId) ? prev.filter((id) => id !== empUserId) : [...prev, empUserId]);
  };

  const renderChatItem = (chat: any) => {
    const imgUrl = getProfileImageUrl(chat.profileImage);
    return (
      <Pressable
        key={chat.id}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.push({
            pathname: "/chat-detail",
            params: {
              conversationId: chat.id,
              chatName: chat.displayName,
              isGroup: chat.isGroup ? "true" : "false",
              initials: chat.initials,
            },
          });
        }}
      >
        <GlassCard style={styles.chatCard}>
          <View style={styles.chatRow}>
            <View style={[styles.avatar, { backgroundColor: getAvatarColor(chat.id) + "18" }]}>
              {imgUrl ? (
                <Image source={{ uri: imgUrl }} style={styles.avatarImg} />
              ) : (
                <Text style={[styles.avatarInitials, { color: getAvatarColor(chat.id), fontFamily: "NotoSansLao_700Bold" }]}>
                  {chat.initials}
                </Text>
              )}
              {chat.isGroup && (
                <View style={styles.groupIndicator}>
                  <Ionicons name="people" size={8} color="#fff" />
                </View>
              )}
            </View>

            <View style={styles.chatInfo}>
              <View style={styles.chatTopRow}>
                <View style={styles.chatNameRow}>
                  <Text
                    style={[styles.chatName, { color: colors.text, fontFamily: "NotoSansLao_500Medium" }]}
                    numberOfLines={1}
                  >
                    {chat.displayName}
                  </Text>
                  {chat.isGroup && (
                    <View style={styles.groupTag}>
                      <Text style={styles.groupTagText}>Group</Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.chatDate, { color: colors.textMuted, fontFamily: "NotoSansLao_400Regular" }]}>
                  {chat.timeDisplay}
                </Text>
              </View>
              <View style={styles.chatBottomRow}>
                <Text
                  style={[styles.chatPreview, { color: colors.textMuted, fontFamily: "NotoSansLao_400Regular" }]}
                  numberOfLines={1}
                >
                  {chat.lastMessageText}
                </Text>
                <Pressable
                  onPress={(e) => { e.stopPropagation(); toggleStar(chat.id); }}
                  hitSlop={8}
                >
                  <Ionicons
                    name={chat.starred ? "star" : "star-outline"}
                    size={18}
                    color={chat.starred ? "#f59e0b" : colors.textMuted}
                  />
                </Pressable>
              </View>
            </View>
          </View>
        </GlassCard>
      </Pressable>
    );
  };

  return (
    <GradientBackground>
      <View style={[styles.fixedHeader, { paddingTop: insets.top + webTopInset + 16 }]}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerLabel, { color: colors.headerLabel, fontFamily: "NotoSansLao_600SemiBold" }]}>
              MAGIC SPACE
            </Text>
            <Text style={[styles.headerTitle, { color: colors.text, fontFamily: "NotoSansLao_700Bold" }]}>
              {t("ຂໍ້ຄວາມ", "Messages")}
            </Text>
          </View>
          <Pressable
            style={[styles.notifBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.04)" }]}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          >
            <Ionicons name="notifications-outline" size={22} color={colors.text} />
          </Pressable>
        </View>

        <View style={[styles.searchContainer, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text, fontFamily: "NotoSansLao_400Regular" }]}
            placeholder={t("ຄົ້ນຫາແຊັດ...", "Search chats...")}
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery("")}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow} contentContainerStyle={styles.chipRowContent}>
          {filterChips.map((chip) => {
            const isActive = activeFilter === chip.key;
            return (
              <Pressable
                key={chip.key}
                style={[
                  styles.chip,
                  isActive
                    ? { backgroundColor: PRIMARY, borderColor: PRIMARY }
                    : { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)" },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setActiveFilter(chip.key);
                }}
              >
                <Text
                  style={[
                    styles.chipText,
                    { fontFamily: "NotoSansLao_500Medium" },
                    isActive ? { color: "#fff" } : { color: colors.textSecondary },
                  ]}
                >
                  {t(chip.lo, chip.en)}({chip.count})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 140 }]}
        showsVerticalScrollIndicator={false}
      >
        {convsLoading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator size="large" color={PRIMARY} />
          </View>
        ) : chatList.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="chatbubbles-outline" size={48} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.textMuted, fontFamily: "NotoSansLao_500Medium" }]}>
              {t("ຍັງບໍ່ມີແຊັດ, ກົດ + ເພື່ອເລີ່ມ", "No chats yet, tap + to start")}
            </Text>
          </View>
        ) : (
          chatList.map(renderChatItem)
        )}
      </ScrollView>

      {fabOpen && (
        <Animated.View style={[styles.fabOverlay, { opacity: fabAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={toggleFab} />
        </Animated.View>
      )}

      <View style={[styles.fabContainer, { bottom: insets.bottom + (Platform.OS === "web" ? 100 : 90) }]} pointerEvents="box-none">
        {fabOpen && (
          <Animated.View style={[
            styles.fabMenuCard,
            {
              backgroundColor: isDark ? "rgba(20,22,38,0.92)" : "rgba(255,255,255,0.85)",
              borderColor: isDark ? "rgba(55,60,85,0.5)" : "rgba(255,255,255,0.7)",
              opacity: fabAnim,
              transform: [{ scale: fabAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }],
            },
          ]}>
            {fabActions.map((action, index) => (
              <Pressable
                key={action.key}
                style={({ pressed }) => [
                  styles.fabMenuItem,
                  index < fabActions.length - 1 && { borderBottomWidth: 1, borderBottomColor: isDark ? "rgba(55,60,85,0.3)" : "rgba(0,0,0,0.05)" },
                  pressed && { backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)" },
                ]}
                onPress={() => handleFabAction(action.key)}
              >
                <View style={[styles.fabMenuIcon, { backgroundColor: action.color + "15" }]}>
                  <Ionicons name={action.icon} size={20} color={action.color} />
                </View>
                <Text style={[styles.fabMenuLabel, { color: colors.text, fontFamily: "NotoSansLao_600SemiBold" }]}>
                  {t(action.lo, action.en)}
                </Text>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </Pressable>
            ))}
          </Animated.View>
        )}

        <Pressable
          style={({ pressed }) => [styles.fabMain, pressed && { transform: [{ scale: 0.92 }] }]}
          onPress={toggleFab}
        >
          <LinearGradient colors={["#0035BD", "#002090"]} style={styles.fabMainGradient}>
            <Animated.View style={{ transform: [{ rotate: fabRotate.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "45deg"] }) }] }}>
              <Ionicons name="add" size={30} color="#fff" />
            </Animated.View>
          </LinearGradient>
        </Pressable>
      </View>

      <Modal visible={newChatModal} animationType="slide" transparent>
        <View style={[styles.modalOverlay, { backgroundColor: isDark ? "rgba(0,0,0,0.7)" : "rgba(0,0,0,0.4)" }]}>
          <View style={[styles.modalContent, { backgroundColor: isDark ? "#1e2040" : "#fff" }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text, fontFamily: "NotoSansLao_700Bold" }]}>
                {t("ແຊັດໃໝ່", "New Chat")}
              </Text>
              <Pressable onPress={() => { setNewChatModal(false); setEmployeeSearch(""); }}>
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
            </View>
            <View style={[styles.modalSearch, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)" }]}>
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                style={[styles.modalSearchInput, { color: colors.text, fontFamily: "NotoSansLao_400Regular" }]}
                placeholder={t("ຄົ້ນຫາພະນັກງານ...", "Search employees...")}
                placeholderTextColor={colors.textMuted}
                value={employeeSearch}
                onChangeText={setEmployeeSearch}
                autoFocus
              />
            </View>
            {empLoading ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator size="small" color={PRIMARY} />
              </View>
            ) : (
              <FlatList
                data={filteredEmployees}
                keyExtractor={(item: any) => item.id}
                style={styles.empList}
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                  <View style={styles.modalEmpty}>
                    <Ionicons name="people-outline" size={36} color={colors.textMuted} />
                    <Text style={[styles.modalEmptyText, { color: colors.textMuted, fontFamily: "NotoSansLao_400Regular" }]}>
                      {t("ບໍ່ພົບພະນັກງານ", "No employees found")}
                    </Text>
                  </View>
                }
                renderItem={({ item }: { item: any }) => {
                  const imgUrl = getProfileImageUrl(item.profileImage);
                  return (
                    <Pressable
                      style={({ pressed }) => [styles.empRow, pressed && { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)" }]}
                      onPress={() => startDirectChat(item)}
                    >
                      {imgUrl ? (
                        <Image source={{ uri: imgUrl }} style={styles.empAvatar} />
                      ) : (
                        <View style={[styles.empAvatarPlaceholder, { backgroundColor: PRIMARY + "18" }]}>
                          <Text style={[styles.empAvatarText, { color: PRIMARY, fontFamily: "NotoSansLao_700Bold" }]}>
                            {(item.firstName?.[0] || "") + (item.lastName?.[0] || "")}
                          </Text>
                        </View>
                      )}
                      <View style={styles.empInfo}>
                        <Text style={[styles.empName, { color: colors.text, fontFamily: "NotoSansLao_500Medium" }]}>
                          {item.firstName} {item.lastName}
                        </Text>
                        {item.employeeCode && (
                          <Text style={[styles.empCode, { color: colors.textMuted, fontFamily: "NotoSansLao_400Regular" }]}>
                            {item.employeeCode}
                          </Text>
                        )}
                      </View>
                      <Ionicons name="chatbubble-outline" size={20} color={PRIMARY} />
                    </Pressable>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={newGroupModal} animationType="slide" transparent>
        <View style={[styles.modalOverlay, { backgroundColor: isDark ? "rgba(0,0,0,0.7)" : "rgba(0,0,0,0.4)" }]}>
          <View style={[styles.modalContent, { backgroundColor: isDark ? "#1e2040" : "#fff" }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text, fontFamily: "NotoSansLao_700Bold" }]}>
                {t("ສ້າງກຸ່ມໃໝ່", "Create Group")}
              </Text>
              <Pressable onPress={() => { setNewGroupModal(false); setEmployeeSearch(""); setSelectedMembers([]); setGroupName(""); setGroupDescription(""); setGroupImage(null); }}>
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
            </View>
            <View style={styles.groupImageSection}>
              <Pressable onPress={pickGroupImage} style={styles.groupImagePicker}>
                {uploadingImage ? (
                  <ActivityIndicator size="small" color={PRIMARY} />
                ) : groupImage ? (
                  <Image source={{ uri: getProfileImageUrl(groupImage) || "" }} style={styles.groupImagePreview} />
                ) : (
                  <View style={[styles.groupImagePlaceholder, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]}>
                    <Ionicons name="camera" size={28} color={PRIMARY} />
                  </View>
                )}
                <View style={styles.groupImageEditBadge}>
                  <Ionicons name="pencil" size={10} color="#fff" />
                </View>
              </Pressable>
            </View>
            <View style={[styles.groupNameInput, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)" }]}>
              <Ionicons name="people" size={18} color={PRIMARY} />
              <TextInput
                style={[styles.modalSearchInput, { color: colors.text, fontFamily: "NotoSansLao_400Regular" }]}
                placeholder={t("ຊື່ກຸ່ມ...", "Group name...")}
                placeholderTextColor={colors.textMuted}
                value={groupName}
                onChangeText={setGroupName}
                autoFocus
              />
            </View>
            <View style={[styles.groupNameInput, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)" }]}>
              <Ionicons name="document-text-outline" size={18} color={PRIMARY} />
              <TextInput
                style={[styles.modalSearchInput, { color: colors.text, fontFamily: "NotoSansLao_400Regular" }]}
                placeholder={t("ຄຳອະທິບາຍກຸ່ມ...", "Group description...")}
                placeholderTextColor={colors.textMuted}
                value={groupDescription}
                onChangeText={setGroupDescription}
                multiline
              />
            </View>
            {selectedMembers.length > 0 && (
              <Text style={[styles.selectedCount, { color: PRIMARY, fontFamily: "NotoSansLao_500Medium" }]}>
                {t("ເລືອກແລ້ວ", "Selected")}: {selectedMembers.length}
              </Text>
            )}
            <View style={[styles.modalSearch, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)" }]}>
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                style={[styles.modalSearchInput, { color: colors.text, fontFamily: "NotoSansLao_400Regular" }]}
                placeholder={t("ຄົ້ນຫາພະນັກງານ...", "Search employees...")}
                placeholderTextColor={colors.textMuted}
                value={employeeSearch}
                onChangeText={setEmployeeSearch}
              />
            </View>
            {empLoading ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator size="small" color={PRIMARY} />
              </View>
            ) : (
              <FlatList
                data={filteredEmployees}
                keyExtractor={(item: any) => item.id}
                style={styles.empList}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }: { item: any }) => {
                  const empUserId = item.userId || item.id;
                  const isSelected = selectedMembers.includes(empUserId);
                  const imgUrl = getProfileImageUrl(item.profileImage);
                  return (
                    <Pressable
                      style={({ pressed }) => [styles.empRow, pressed && { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)" }]}
                      onPress={() => toggleMember(empUserId)}
                    >
                      {imgUrl ? (
                        <Image source={{ uri: imgUrl }} style={styles.empAvatar} />
                      ) : (
                        <View style={[styles.empAvatarPlaceholder, { backgroundColor: PRIMARY + "18" }]}>
                          <Text style={[styles.empAvatarText, { color: PRIMARY, fontFamily: "NotoSansLao_700Bold" }]}>
                            {(item.firstName?.[0] || "") + (item.lastName?.[0] || "")}
                          </Text>
                        </View>
                      )}
                      <View style={styles.empInfo}>
                        <Text style={[styles.empName, { color: colors.text, fontFamily: "NotoSansLao_500Medium" }]}>
                          {item.firstName} {item.lastName}
                        </Text>
                      </View>
                      <Ionicons
                        name={isSelected ? "checkbox" : "square-outline"}
                        size={22}
                        color={isSelected ? PRIMARY : colors.textMuted}
                      />
                    </Pressable>
                  );
                }}
              />
            )}
            {selectedMembers.length > 0 && groupName.trim() && (
              <Pressable
                style={[styles.createGroupBtn, { backgroundColor: PRIMARY }]}
                onPress={createGroupChat}
              >
                <Text style={[styles.createGroupBtnText, { fontFamily: "NotoSansLao_600SemiBold" }]}>
                  {t("ສ້າງກຸ່ມ", "Create Group")} ({selectedMembers.length})
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  fixedHeader: {
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  notifBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 0,
  },
  headerLabel: {
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  headerTitle: {
    fontSize: 28,
    marginTop: 4,
    marginBottom: 12,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  chipRow: {
    flexGrow: 0,
    marginBottom: 4,
  },
  chipRowContent: {
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 6,
  },
  chatCard: {
    padding: 14,
  },
  chatRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  avatarImg: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  avatarInitials: {
    fontSize: 16,
  },
  groupIndicator: {
    position: "absolute",
    bottom: -1,
    right: -1,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#6366f1",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  chatInfo: {
    flex: 1,
    gap: 4,
  },
  chatTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chatNameRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 6,
    marginRight: 8,
  },
  chatName: {
    fontSize: 15,
    flexShrink: 1,
  },
  groupTag: {
    backgroundColor: "rgba(99,102,241,0.12)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  groupTagText: {
    fontSize: 9,
    color: "#6366f1",
    fontFamily: "NotoSansLao_600SemiBold",
    letterSpacing: 0.5,
  },
  chatDate: {
    fontSize: 11,
  },
  chatBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chatPreview: {
    fontSize: 13,
    flex: 1,
    marginRight: 8,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    textAlign: "center",
  },
  fabOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.35)",
    zIndex: 90,
  },
  fabContainer: {
    position: "absolute",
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
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "80%",
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    paddingBottom: 12,
  },
  modalTitle: {
    fontSize: 20,
  },
  modalSearch: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    marginHorizontal: 20,
    marginBottom: 12,
  },
  groupNameInput: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  selectedCount: {
    fontSize: 13,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  modalLoading: {
    paddingVertical: 40,
    alignItems: "center",
  },
  empList: {
    paddingHorizontal: 12,
  },
  empRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 12,
    gap: 12,
  },
  empAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  empAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  empAvatarText: {
    fontSize: 14,
  },
  empInfo: {
    flex: 1,
    gap: 2,
  },
  empName: {
    fontSize: 15,
  },
  empCode: {
    fontSize: 12,
  },
  modalEmpty: {
    alignItems: "center",
    paddingVertical: 40,
    gap: 8,
  },
  modalEmptyText: {
    fontSize: 14,
  },
  createGroupBtn: {
    marginHorizontal: 20,
    marginTop: 8,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  createGroupBtnText: {
    color: "#fff",
    fontSize: 16,
  },
  groupImageSection: {
    alignItems: "center",
    marginBottom: 12,
    marginTop: 4,
  },
  groupImagePicker: {
    position: "relative",
    width: 80,
    height: 80,
  },
  groupImagePreview: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  groupImagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  groupImageEditBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
});

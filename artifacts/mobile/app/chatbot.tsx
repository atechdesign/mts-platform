import React, { useState, useRef, useCallback, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  View, Text, StyleSheet, TextInput, Pressable, FlatList,
  ActivityIndicator, KeyboardAvoidingView, Platform, StatusBar,
  Image, Alert,
} from "react-native";
import { fetch as expoFetch } from "expo/fetch";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, getApiUrl, getStoredAccessToken } from "@/lib/query-client";
import { LaoText as LText } from "@/components/LaoText";

const PRIMARY = "#0035BD";
const BOT_BG_LIGHT = "#EEF3FF";
const BOT_BG_DARK = "rgba(0,53,189,0.18)";
const USER_BG = PRIMARY;
const AUDIT_BG_LIGHT = "#f0fff4";
const AUDIT_BG_DARK = "rgba(34,197,94,0.12)";

interface AttachedImage {
  uri: string;
  base64: string;
  mimeType: string;
}

interface Message {
  id: string;
  role: "user" | "bot";
  text: string;
  imageUri?: string;
  isAudit?: boolean;
  logId?: string;
  feedback?: "up" | "down" | null;
  ts: number;
  streaming?: boolean;
}

const SUGGESTED = [
  "7 ຂັ້ນຕອນການຂໍໃບອະນຸຍາດກໍ່ສ້າງ?",
  "ເອກະສານທີ່ຕ້ອງການຂໍໃບອະນຸຍາດ?",
  "ຄ່າທຳນຽມໃບອະນຸຍາດ ຄິດໄລ່ແນວໃດ?",
  "ໃຊ້ເວລາດົນປານໃດ ກ່ວ່ານຈະໄດ້ໃບອະນຸຍາດ?",
  "ຕ້ອງໃຊ້ Blueprint ຫຍັງແດ່?",
  "ຕິດຕໍ່ ກຍຂ ໄດ້ທີ່ໃສ?",
];

// ── Markdown-like text renderer ──────────────────────────────
function InlineText({ text, color }: { text: string; color: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  if (parts.length === 1) return <LText style={{ color }}>{text}</LText>;
  return (
    <LText>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**")
          ? <LText key={i} style={{ fontWeight: "700", color }}>{p.slice(2, -2)}</LText>
          : <LText key={i} style={{ color }}>{p}</LText>
      )}
    </LText>
  );
}

function FormattedText({ text, color, muted }: { text: string; color: string; muted: string }) {
  if (!text) return null;
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      elements.push(<View key={i} style={{ height: 6 }} />);
      continue;
    }

    // Numbered list: "1. " or "1️⃣"
    const numberedEmoji = trimmed.match(/^([1-7]️⃣)\s(.+)/);
    const numberedDot = trimmed.match(/^(\d+[\.\)])\s(.+)/);
    if (numberedEmoji) {
      elements.push(
        <View key={i} style={styles.ftListRow}>
          <Text style={[styles.ftListNum, { color: PRIMARY }]}>{numberedEmoji[1]}</Text>
          <View style={{ flex: 1 }}><InlineText text={numberedEmoji[2]} color={color} /></View>
        </View>
      );
      continue;
    }
    if (numberedDot) {
      elements.push(
        <View key={i} style={styles.ftListRow}>
          <Text style={[styles.ftListNum, { color: PRIMARY, minWidth: 22 }]}>{numberedDot[1]}</Text>
          <View style={{ flex: 1 }}><InlineText text={numberedDot[2]} color={color} /></View>
        </View>
      );
      continue;
    }

    // Bullet: "• ", "- ", "* "
    const bullet = trimmed.match(/^[•\-\*]\s(.+)/);
    if (bullet) {
      elements.push(
        <View key={i} style={styles.ftListRow}>
          <Text style={[styles.ftBullet, { color: muted }]}>•</Text>
          <View style={{ flex: 1 }}><InlineText text={bullet[1]} color={color} /></View>
        </View>
      );
      continue;
    }

    // Sub-bullet: "   • " (indented)
    const subBullet = trimmed.match(/^([•\-])\s(.+)/) && line.startsWith("   ");
    if (subBullet && line.startsWith("   ")) {
      elements.push(
        <View key={i} style={[styles.ftListRow, { paddingLeft: 16 }]}>
          <Text style={[styles.ftBullet, { color: muted }]}>·</Text>
          <View style={{ flex: 1 }}><InlineText text={trimmed.slice(2)} color={color} /></View>
        </View>
      );
      continue;
    }

    // Separator
    if (trimmed === "---" || trimmed === "─────") {
      elements.push(<View key={i} style={[styles.ftSep, { backgroundColor: muted + "30" }]} />);
      continue;
    }

    // Bold-only line (header)
    if (trimmed.startsWith("**") && trimmed.endsWith("**") && !trimmed.slice(2, -2).includes("**")) {
      elements.push(
        <LText key={i} style={[styles.ftHeader, { color }]}>{trimmed.slice(2, -2)}</LText>
      );
      continue;
    }

    // Default line
    elements.push(
      <View key={i} style={{ marginTop: i === 0 ? 0 : 1 }}>
        <InlineText text={trimmed} color={color} />
      </View>
    );
  }

  return <View style={{ gap: 2 }}>{elements}</View>;
}

// ── Cursor blink component ────────────────────────────────────
function StreamCursor({ color }: { color: string }) {
  const [visible, setVisible] = React.useState(true);
  React.useEffect(() => {
    const t = setInterval(() => setVisible(v => !v), 530);
    return () => clearInterval(t);
  }, []);
  return <Text style={{ color, fontSize: 14 }}>{visible ? "▌" : " "}</Text>;
}

export default function ChatbotScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const { language } = useLanguage();
  const { user } = useAuth();
  const lo = language === "lo";

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [attachedImage, setAttachedImage] = useState<AttachedImage | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const flatRef = useRef<FlatList>(null);

  const webTop = Platform.OS === "web" ? 0 : 0;

  const textColor = colors.text;
  const textMuted = colors.textMuted;
  const bgCard = isDark ? BOT_BG_DARK : BOT_BG_LIGHT;
  const auditBg = isDark ? AUDIT_BG_DARK : AUDIT_BG_LIGHT;
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "#f1f5f9";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : "#e2e8f0";

  const genId = () => Date.now().toString() + Math.random().toString(36).substr(2, 6);

  const chatHistoryKey = user?.id ? `chat_history_${user.id}` : null;

  const saveHistory = useCallback(async (msgs: Message[]) => {
    if (!chatHistoryKey) return;
    const toSave = msgs
      .filter(m => !m.streaming)
      .slice(-100);
    try {
      await AsyncStorage.setItem(chatHistoryKey, JSON.stringify(toSave));
    } catch {}
  }, [chatHistoryKey]);

  useEffect(() => {
    let active = true;
    async function loadHistory() {
      setHistoryLoading(true);
      if (!chatHistoryKey) { setHistoryLoading(false); return; }
      try {
        const raw = await AsyncStorage.getItem(chatHistoryKey);
        if (raw && active) {
          const stored: Message[] = JSON.parse(raw);
          setMessages(stored);
        }
      } catch {}
      if (active) setHistoryLoading(false);
    }
    loadHistory();
    return () => { active = false; };
  }, [chatHistoryKey]);

  useEffect(() => {
    if (!sending && messages.length > 0) {
      saveHistory(messages);
    }
  }, [messages, sending, saveHistory]);

  const isOfficerRole = user?.role === "officer" || user?.role === "admin" || user?.role === "superadmin";

  const pickImage = useCallback(async () => {
    if (Platform.OS === "web") {
      Alert.alert(
        lo ? "ອັບໂຫຼດເອກະສານ" : "Upload Document",
        lo ? "ກະລຸນາໃຊ້ App ເທິງໂທລະສັບເພື່ອສະແກນ ແລະ ອັບໂຫຼດເອກະສານ" : "Please use the mobile app to scan and upload documents."
      );
      return;
    }

    Alert.alert(
      lo ? "ເລືອກແຫຼ່ງຮູບ" : "Select Source",
      lo ? "ເລືອກວິທີອັບໂຫຼດເອກະສານ" : "Choose how to upload your document",
      [
        {
          text: lo ? "ຖ່າຍຮູບ (ກ້ອງ)" : "Take Photo",
          onPress: async () => {
            const { status } = await ImagePicker.requestCameraPermissionsAsync();
            if (status !== "granted") {
              Alert.alert(lo ? "ຕ້ອງການສິດ" : "Permission needed", lo ? "ຕ້ອງໄດ້ຮັບອະນຸຍາດໃຊ້ກ້ອງ" : "Camera permission required");
              return;
            }
            const result = await ImagePicker.launchCameraAsync({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              base64: true,
              quality: 0.7,
              allowsEditing: true,
            });
            if (!result.canceled && result.assets[0]) {
              const asset = result.assets[0];
              if (asset.base64) {
                setAttachedImage({ uri: asset.uri, base64: asset.base64, mimeType: "image/jpeg" });
              }
            }
          },
        },
        {
          text: lo ? "ເລືອກຈາກ Gallery" : "Choose from Gallery",
          onPress: async () => {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== "granted") {
              Alert.alert(lo ? "ຕ້ອງການສິດ" : "Permission needed", lo ? "ຕ້ອງໄດ້ຮັບອະນຸຍາດເຂົ້າ Gallery" : "Gallery permission required");
              return;
            }
            const result = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              base64: true,
              quality: 0.7,
              allowsEditing: true,
            });
            if (!result.canceled && result.assets[0]) {
              const asset = result.assets[0];
              if (asset.base64) {
                setAttachedImage({ uri: asset.uri, base64: asset.base64, mimeType: asset.mimeType || "image/jpeg" });
              }
            }
          },
        },
        { text: lo ? "ຍົກເລີກ" : "Cancel", style: "cancel" },
      ]
    );
  }, [lo]);

  const sendMessage = useCallback(async (text: string) => {
    const trimmed = text.trim();
    const hasImage = !!attachedImage;

    if (!trimmed && !hasImage) return;
    if (sending) return;
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const imageToSend = attachedImage;

    // Snapshot history BEFORE adding new messages (reverse because FlatList is inverted)
    const historySnap = messages.slice(0, 20).reverse().map(m => ({
      role: m.role,
      text: m.text,
    }));

    const userMsg: Message = {
      id: genId(),
      role: "user",
      text: trimmed || (lo ? "ກວດສອບເອກະສານນີ້" : "Analyze this document"),
      imageUri: imageToSend?.uri,
      ts: Date.now(),
    };
    setMessages(prev => [userMsg, ...prev]);
    setInput("");
    setAttachedImage(null);
    setSending(true);

    // Placeholder bot message
    const botId = genId();
    const placeholder: Message = { id: botId, role: "bot", text: "", ts: Date.now(), feedback: null, streaming: true };
    setMessages(prev => [placeholder, ...prev]);

    try {
      if (imageToSend) {
        // Image audit — no streaming
        const res = await apiRequest("POST", "/api/chatbot/audit", {
          imageBase64: imageToSend.base64,
          mimeType: imageToSend.mimeType,
          message: trimmed,
          userRole: user?.role || "citizen",
        });
        const data = (await res.json() ?? {}) as { reply?: string; logId?: string; isAudit?: boolean };
        // reply may be missing/empty on a malformed response — since streaming is
        // cleared below, an empty text would leave the bubble stuck on the
        // "thinking" spinner forever, so fall back to a clear error message.
        const replyText = data.reply || (lo ? "ຂໍໂທດ, ເກີດຂໍ້ຜິດພາດ. ກະລຸນາລອງໃໝ່." : "Sorry, an error occurred. Please try again.");
        setMessages(prev => prev.map(m =>
          m.id === botId ? { ...m, text: replyText, isAudit: data.isAudit, logId: data.logId, streaming: false } : m
        ));
      } else {
        // Text chat — SSE streaming with history. Bypasses apiRequest() because
        // throwIfResNotOk() would consume the response body and break streaming.
        const url = new URL("/api/chatbot/stream", getApiUrl()).toString();
        const token = await getStoredAccessToken();
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;
        const response = await expoFetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify({ message: trimmed, history: historySnap }),
        });

        if (!response.body) throw new Error("No response stream");
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let accumulated = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const json = line.slice(6).trim();
            try {
              const parsed = JSON.parse(json) as { text?: string; done?: boolean; logId?: string; error?: string };
              if (parsed.text) {
                accumulated += parsed.text;
                setMessages(prev => prev.map(m =>
                  m.id === botId ? { ...m, text: accumulated } : m
                ));
              }
              if (parsed.done) {
                setMessages(prev => prev.map(m =>
                  m.id === botId ? { ...m, logId: parsed.logId, streaming: false } : m
                ));
              }
              if (parsed.error) {
                setMessages(prev => prev.map(m =>
                  m.id === botId ? {
                    ...m,
                    text: lo ? "ຂໍໂທດ, ເກີດຂໍ້ຜິດພາດ. ກະລຸນາລອງໃໝ່." : "Sorry, an error occurred. Please try again.",
                    streaming: false,
                  } : m
                ));
              }
            } catch {}
          }
        }

        // Ensure streaming flag is cleared
        setMessages(prev => prev.map(m => m.id === botId ? { ...m, streaming: false } : m));
      }
    } catch {
      setMessages(prev => prev.map(m =>
        m.id === botId ? {
          ...m,
          text: lo ? "ຂໍໂທດ, ເກີດຂໍ້ຜິດພາດ. ກະລຸນາລອງໃໝ່." : "Sorry, an error occurred. Please try again.",
          streaming: false,
        } : m
      ));
    } finally {
      setSending(false);
    }
  }, [sending, lo, attachedImage, user?.role, messages]);

  // Deep-link seed: when another screen navigates here with a `seed` param
  // (e.g. the "AI Audit" action on a list screen), auto-send it once the
  // saved history has loaded so it becomes the first user turn.
  const seedParams = useLocalSearchParams<{ seed?: string }>();
  const seededRef = useRef(false);
  useEffect(() => {
    if (seededRef.current || historyLoading) return;
    const seed = typeof seedParams.seed === "string" ? seedParams.seed.trim() : "";
    if (!seed) return;
    seededRef.current = true;
    sendMessage(seed);
  }, [seedParams.seed, historyLoading, sendMessage]);

  const sendFeedback = async (logId: string, msgId: string, positive: boolean) => {
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, feedback: positive ? "up" : "down" } : m));
    try {
      await apiRequest("POST", `/api/chatbot/feedback/${logId}`, { helpful: positive });
    } catch {}
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === "user";
    const bubbleBg = item.isAudit ? auditBg : (isUser ? USER_BG : bgCard);
    const msgTextColor = isUser ? "#fff" : textColor;
    return (
      <View style={[styles.msgRow, isUser ? styles.msgRowUser : styles.msgRowBot]}>
        {!isUser && (
          <View style={[styles.botAvatar, { backgroundColor: item.isAudit ? "#22c55e18" : PRIMARY + "18" }]}>
            <Ionicons name={item.isAudit ? "document-text" : "sparkles"} size={14} color={item.isAudit ? "#22c55e" : PRIMARY} />
          </View>
        )}
        <View style={{ maxWidth: "82%", flexShrink: 1 }}>
          {item.imageUri && (
            <View style={[styles.msgImageWrap, isUser ? { alignSelf: "flex-end" } : {}]}>
              <Image source={{ uri: item.imageUri }} style={styles.msgImage} resizeMode="cover" />
              {item.isAudit || !isUser ? null : (
                <View style={styles.msgImageBadge}>
                  <Ionicons name="scan" size={11} color="#fff" />
                  <LText style={styles.msgImageBadgeText}>{lo ? "ເອກະສານ" : "Document"}</LText>
                </View>
              )}
            </View>
          )}
          <View style={[
            styles.msgBubble,
            isUser ? { borderBottomRightRadius: 4 } : { borderBottomLeftRadius: 4 },
            { backgroundColor: bubbleBg },
            item.isAudit && styles.auditBubble,
          ]}>
            {item.isAudit && (
              <View style={styles.auditHeader}>
                <Ionicons name="shield-checkmark" size={14} color="#22c55e" />
                <LText style={styles.auditHeaderText}>{lo ? "ຜົນກວດສອບ AI" : "AI Audit Result"}</LText>
              </View>
            )}
            {isUser ? (
              <LText style={[styles.msgText, { color: msgTextColor }]}>{item.text}</LText>
            ) : item.text ? (
              <View>
                <FormattedText text={item.text} color={msgTextColor} muted={textMuted} />
                {item.streaming && <StreamCursor color={PRIMARY} />}
              </View>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 2 }}>
                <ActivityIndicator size="small" color={PRIMARY} />
                <LText style={[styles.analyzingText, { color: textMuted }]}>
                  {lo ? "AI ກຳລັງຕອບ..." : "AI is thinking..."}
                </LText>
              </View>
            )}
          </View>
          {!isUser && !item.streaming && item.logId && (
            <View style={styles.feedbackRow}>
              <Pressable
                onPress={() => sendFeedback(item.logId!, item.id, true)}
                style={[styles.feedbackBtn, item.feedback === "up" && { backgroundColor: "#22c55e20" }]}
              >
                <Ionicons name={item.feedback === "up" ? "thumbs-up" : "thumbs-up-outline"} size={13} color={item.feedback === "up" ? "#22c55e" : textMuted} />
              </Pressable>
              <Pressable
                onPress={() => sendFeedback(item.logId!, item.id, false)}
                style={[styles.feedbackBtn, item.feedback === "down" && { backgroundColor: "#ef444420" }]}
              >
                <Ionicons name={item.feedback === "down" ? "thumbs-down" : "thumbs-down-outline"} size={13} color={item.feedback === "down" ? "#ef4444" : textMuted} />
              </Pressable>
            </View>
          )}
        </View>
      </View>
    );
  };

  const isEmpty = messages.length === 0;

  const clearHistory = useCallback(async () => {
    if (!chatHistoryKey) return;
    try { await AsyncStorage.removeItem(chatHistoryKey); } catch {}
    setMessages([]);
  }, [chatHistoryKey]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      <LinearGradient
        colors={isDark ? ["rgba(0,53,189,0.18)", "transparent"] : ["rgba(0,53,189,0.09)", "transparent"]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + webTop + 10 }]}>
        <View style={[styles.headerIcon, { backgroundColor: PRIMARY + "18" }]}>
          <Ionicons name="sparkles" size={20} color={PRIMARY} />
        </View>
        <View style={{ flex: 1 }}>
          <LText style={[styles.headerTitle, { color: textColor }]}>{lo ? "MTS Smart Assistant" : "MTS Smart Assistant"}</LText>
          <LText style={[styles.headerSub, { color: textMuted }]}>{lo ? "ກວດສອບເອກະສານ ແລະ ຄຳຖາມທົ່ວໄປ" : "Document Audit & General Queries"}</LText>
        </View>
        <View style={[styles.onlineDot, { backgroundColor: "#22c55e" }]} />
        {!isEmpty && chatHistoryKey ? (
          <Pressable
            style={({ pressed }) => [styles.closeBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", opacity: pressed ? 0.7 : 1, marginRight: 6 }]}
            onPress={() => {
              if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              Alert.alert(
                lo ? "ລຶບປະຫວັດ" : "Clear History",
                lo ? "ທ່ານຕ້ອງການລຶບປະຫວັດການສົນທະນາທັງໝົດບໍ?" : "Delete all chat history?",
                [
                  { text: lo ? "ຍົກເລີກ" : "Cancel", style: "cancel" },
                  { text: lo ? "ລຶບ" : "Clear", style: "destructive", onPress: clearHistory },
                ]
              );
            }}
          >
            <Ionicons name="trash-outline" size={18} color={textMuted} />
          </Pressable>
        ) : null}
        <Pressable
          style={({ pressed }) => [styles.closeBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)", opacity: pressed ? 0.7 : 1 }]}
          onPress={() => {
            if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)");
          }}
        >
          <Ionicons name="close" size={20} color={textColor} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatRef}
          data={messages}
          keyExtractor={m => m.id}
          renderItem={renderMessage}
          inverted
          contentContainerStyle={[styles.listContent, { paddingBottom: 16 }]}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={isEmpty ? (
            <View style={styles.emptyState}>
              {historyLoading ? (
                <ActivityIndicator size="small" color={PRIMARY} style={{ marginVertical: 20 }} />
              ) : (
              <>
              <View style={[styles.emptyIcon, { backgroundColor: PRIMARY + "12" }]}>
                <Ionicons name="chatbubbles-outline" size={40} color={PRIMARY} />
              </View>
              <LText style={[styles.emptyTitle, { color: textColor }]}>{lo ? "ສະບາຍດີ! ຂ້ອຍຊ່ວຍຫຍັງໄດ້?" : "Hello! How can I help?"}</LText>
              <LText style={[styles.emptySub, { color: textMuted }]}>
                {lo
                  ? "ຖາມຄຳຖາມທົ່ວໄປ ຫຼື ກົດ 📎 ເພື່ອອັບໂຫຼດ ໂຉດທີ່ດິນ/ແຜນວາດ ໃຫ້ AI ກວດສອບ"
                  : "Ask questions or tap 📎 to upload a land title/blueprint for AI audit"
                }
              </LText>

              {/* Scan document shortcut */}
              <Pressable
                style={({ pressed }) => [styles.auditShortcut, { backgroundColor: isDark ? "rgba(34,197,94,0.12)" : "#f0fff4", borderColor: "#22c55e40", opacity: pressed ? 0.8 : 1 }]}
                onPress={pickImage}
              >
                <Ionicons name="scan-outline" size={18} color="#22c55e" />
                <LText style={[styles.auditShortcutText, { color: "#22c55e" }]}>
                  {lo
                    ? isOfficerRole
                      ? "ກວດສອບເອກະສານ (ສຳລັບເຈົ້າໜ້າທີ່)"
                      : "ກວດສອບ ໂຉດທີ່ດິນ / ແຜນວາດກໍ່ສ້າງ"
                    : isOfficerRole
                      ? "Audit Document (Officer Mode)"
                      : "Audit Land Title / Blueprint"
                  }
                </LText>
                <Ionicons name="chevron-forward" size={14} color="#22c55e80" />
              </Pressable>

              {isOfficerRole && (
                <View style={[styles.officerBadge, { backgroundColor: isDark ? "rgba(0,53,189,0.2)" : "#EEF3FF", borderColor: PRIMARY + "30" }]}>
                  <Ionicons name="shield" size={13} color={PRIMARY} />
                  <LText style={[styles.officerBadgeText, { color: PRIMARY }]}>
                    {lo ? "ໂໝດຜູ້ຊ່ວຍເຈົ້າໜ້າທີ່ — AI ຈະໃຫ້ຄຳແນະນຳ ອະນຸມັດ/ປັບປຸງ" : "Officer Mode — AI will give Approve/Revise recommendation"}
                  </LText>
                </View>
              )}

              <View style={styles.suggestGrid}>
                {SUGGESTED.map((s, i) => (
                  <Pressable
                    key={i}
                    style={({ pressed }) => [styles.suggestChip, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "#fff", borderColor: isDark ? "rgba(0,53,189,0.25)" : "rgba(0,53,189,0.18)", opacity: pressed ? 0.7 : 1 }]}
                    onPress={() => sendMessage(s)}
                  >
                    <LText style={[styles.suggestText, { color: PRIMARY }]}>{s}</LText>
                  </Pressable>
                ))}
              </View>
              </>
              )}
            </View>
          ) : null}
        />

        {/* Image preview strip */}
        {attachedImage && (
          <View style={[styles.previewStrip, { backgroundColor: isDark ? "rgba(34,197,94,0.1)" : "#f0fff4", borderTopColor: "#22c55e30" }]}>
            <View style={styles.previewImageWrap}>
              <Image source={{ uri: attachedImage.uri }} style={styles.previewImage} resizeMode="cover" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <LText style={[styles.previewLabel, { color: "#22c55e" }]}>
                <Ionicons name="document-text" size={12} color="#22c55e" />
                {" "}{lo ? "ພ້ອມສ່ງໃຫ້ AI ກວດສອບ" : "Ready for AI audit"}
              </LText>
              <LText style={[styles.previewHint, { color: textMuted }]}>
                {lo
                  ? isOfficerRole ? "ໂໝດ: ຜູ້ຊ່ວຍເຈົ້າໜ້າທີ່ (ມີຄຳແນະນຳ)" : "ໂໝດ: ກວດສອບເອກະສານ"
                  : isOfficerRole ? "Mode: Officer Assistant (with recommendation)" : "Mode: Document Audit"
                }
              </LText>
            </View>
            <Pressable onPress={() => setAttachedImage(null)} style={styles.previewRemove}>
              <Ionicons name="close-circle" size={22} color="#ef4444" />
            </Pressable>
          </View>
        )}

        {/* Input bar */}
        <View style={[styles.inputBar, { backgroundColor: isDark ? colors.background : "#fff", borderTopColor: inputBorder, paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 8) }]}>
          <Pressable
            style={({ pressed }) => [styles.attachBtn, { backgroundColor: attachedImage ? "#22c55e18" : (isDark ? "rgba(255,255,255,0.07)" : "#f1f5f9"), borderColor: attachedImage ? "#22c55e" : inputBorder, opacity: pressed ? 0.7 : 1 }]}
            onPress={pickImage}
          >
            <Ionicons name={attachedImage ? "document-text" : "attach"} size={20} color={attachedImage ? "#22c55e" : textMuted} />
          </Pressable>
          <View style={[styles.inputWrap, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput
              style={[styles.input, { color: textColor }]}
              placeholder={attachedImage
                ? (lo ? "ເພີ່ມໝາຍເຫດ (ທາງເລືອກ)..." : "Add a note (optional)...")
                : (lo ? "ພິມຄຳຖາມຂອງທ່ານ..." : "Type your question...")
              }
              placeholderTextColor={textMuted}
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={500}
              onSubmitEditing={() => sendMessage(input)}
              returnKeyType="send"
            />
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.sendBtn,
              { backgroundColor: attachedImage ? "#22c55e" : PRIMARY, opacity: (sending || (!input.trim() && !attachedImage)) ? 0.5 : pressed ? 0.85 : 1 },
            ]}
            onPress={() => sendMessage(input)}
            disabled={sending || (!input.trim() && !attachedImage)}
          >
            <Ionicons name={attachedImage ? "scan" : "send"} size={18} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 14,
    gap: 12,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 17, fontWeight: "700" },
  headerSub: { fontSize: 11, fontWeight: "500", marginTop: 1 },
  onlineDot: { width: 8, height: 8, borderRadius: 4 },
  closeBtn: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: "center", justifyContent: "center",
  },
  listContent: { paddingHorizontal: 16, paddingTop: 8, flexGrow: 1 },
  msgRow: { flexDirection: "row", marginVertical: 4, alignItems: "flex-end", gap: 8 },
  msgRowUser: { flexDirection: "row-reverse" },
  msgRowBot: {},
  botAvatar: {
    width: 28, height: 28, borderRadius: 8,
    alignItems: "center", justifyContent: "center", flexShrink: 0,
  },
  msgImageWrap: { marginBottom: 4, borderRadius: 12, overflow: "hidden" },
  msgImage: { width: 200, height: 140, borderRadius: 12 },
  msgImageBadge: {
    position: "absolute", bottom: 6, left: 8,
    flexDirection: "row", alignItems: "center", gap: 3,
    backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8,
  },
  msgImageBadgeText: { fontSize: 10, color: "#fff", fontWeight: "600" },
  msgBubble: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16,
  },
  auditBubble: { borderWidth: 1, borderColor: "#22c55e30" },
  auditHeader: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 6 },
  auditHeaderText: { fontSize: 11, fontWeight: "700", color: "#22c55e", textTransform: "uppercase", letterSpacing: 0.5 },
  msgText: { fontSize: 14, lineHeight: 22 },
  analyzingText: { fontSize: 12 },
  feedbackRow: { flexDirection: "row", gap: 4, alignSelf: "flex-end", marginTop: 2 },
  feedbackBtn: { padding: 4, borderRadius: 6 },
  previewStrip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    gap: 10,
  },
  previewImageWrap: { borderRadius: 8, overflow: "hidden" },
  previewImage: { width: 44, height: 44 },
  previewLabel: { fontSize: 12, fontWeight: "700" },
  previewHint: { fontSize: 11 },
  previewRemove: { padding: 4 },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  attachBtn: {
    width: 44, height: 44, borderRadius: 12, borderWidth: 1,
    alignItems: "center", justifyContent: "center",
  },
  inputWrap: {
    flex: 1, borderRadius: 20, borderWidth: 1,
    paddingHorizontal: 14, paddingVertical: 8,
    minHeight: 44, justifyContent: "center",
  },
  input: { fontSize: 14, maxHeight: 100 },
  sendBtn: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: "center", justifyContent: "center",
  },
  emptyState: { alignItems: "center", paddingTop: 40, paddingHorizontal: 20, gap: 12 },
  emptyIcon: { width: 72, height: 72, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 18, fontWeight: "700", textAlign: "center" },
  emptySub: { fontSize: 13, textAlign: "center", lineHeight: 20 },
  auditShortcut: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, borderWidth: 1, width: "100%",
  },
  auditShortcutText: { flex: 1, fontSize: 13, fontWeight: "600" },
  officerBadge: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, width: "100%",
  },
  officerBadgeText: { flex: 1, fontSize: 11, fontWeight: "600" },
  suggestGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 8 },
  suggestChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1, maxWidth: 200 },
  suggestText: { fontSize: 12, fontWeight: "500", textAlign: "center" },
  // FormattedText styles
  ftListRow: { flexDirection: "row", gap: 6, alignItems: "flex-start", marginTop: 2 },
  ftListNum: { fontSize: 14, fontWeight: "700", flexShrink: 0, lineHeight: 22 },
  ftBullet: { fontSize: 14, flexShrink: 0, lineHeight: 22, marginTop: 0 },
  ftHeader: { fontSize: 14, fontWeight: "700", marginTop: 6, marginBottom: 2, lineHeight: 20 },
  ftSep: { height: 1, marginVertical: 8 },
});

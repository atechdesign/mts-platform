import React, { useRef } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Share,
  Animated,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useNews } from "@/lib/news-context";
import Colors from "@/constants/colors";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;

export default function NewsDetailScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const { newsId } = useLocalSearchParams<{ newsId: string }>();
  const { publishedNews, toggleLike, toggleSave, isLiked, isSaved } = useNews();

  const likeScale = useRef(new Animated.Value(1)).current;
  const saveScale = useRef(new Animated.Value(1)).current;

  const article = publishedNews.find((n) => n.id === newsId);
  const liked = article ? isLiked(article.id) : false;
  const saved = article ? isSaved(article.id) : false;

  const bounce = (anim: Animated.Value) => {
    Animated.sequence([
      Animated.spring(anim, { toValue: 1.3, useNativeDriver: true, speed: 40, bounciness: 12 }),
      Animated.spring(anim, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 6 }),
    ]).start();
  };

  const handleLike = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    bounce(likeScale);
    toggleLike(article!.id);
  };

  const handleSave = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    bounce(saveScale);
    toggleSave(article!.id);
  };

  const handleShare = async () => {
    if (!article) return;
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const title = lo ? article.titleLo : article.titleEn;
    const content = lo ? article.contentLo : article.contentEn;
    try {
      await Share.share({
        title,
        message: `${title}\n\n${content}\n\n— ${lo ? "ກະຊວງການເງິນ" : "Ministry of Finance"}`,
      });
    } catch {}
  };

  if (!article) {
    return (
      <GradientBackground>
        <View style={[styles.header, { paddingTop: insets.top + webTopInset + 12 }]}>
          <Pressable
            style={[styles.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,53,189,0.08)" }]}
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </Pressable>
        </View>
        <View style={styles.emptyCenter}>
          <Ionicons name="newspaper-outline" size={48} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>{lo ? "ບໍ່ພົບຂ່າວ" : "News not found"}</Text>
        </View>
      </GradientBackground>
    );
  }

  const title = lo ? article.titleLo : article.titleEn;
  const content = lo ? article.contentLo : article.contentEn;
  const fullContent = lo ? article.fullContentLo : article.fullContentEn;
  const category = lo ? article.categoryLo : article.categoryEn;

  return (
    <GradientBackground>
      <View style={[styles.header, { paddingTop: insets.top + webTopInset + 12 }]}>
        <Pressable
          style={[styles.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,53,189,0.08)" }]}
          onPress={() => { if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.back(); }}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerLabel, { color: colors.headerLabel }]}>Mineral Tracking System</Text>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{lo ? "ລາຍລະອຽດຂ່າວ" : "News Detail"}</Text>
        </View>
        <Pressable
          style={[styles.headerActionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,53,189,0.08)" }]}
          onPress={handleShare}
        >
          <Ionicons name="share-outline" size={20} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 120, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.heroBanner, { backgroundColor: article.color }]}>
          <View style={styles.heroBannerInner}>
            <View style={[styles.heroIconCircle, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
              <Ionicons name={article.icon} size={32} color="#fff" />
            </View>
            <View style={styles.heroBannerText}>
              <Text style={styles.heroCategoryText}>{category.toUpperCase()}</Text>
              <Text style={styles.heroDateText}>{article.date}</Text>
            </View>
          </View>
        </View>

        <GlassCard style={styles.mainCard}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>

          <View style={[styles.authorRow, { borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}>
            <View style={[styles.authorAvatar, { backgroundColor: article.color + "18" }]}>
              <Ionicons name="business" size={16} color={article.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.authorName, { color: colors.text }]}>{article.authorName}</Text>
              <Text style={[styles.authorDept, { color: colors.textMuted }]}>
                {lo ? "ກະຊວງການເງິນ" : "Ministry of Finance"}
              </Text>
            </View>
          </View>

          <Text style={[styles.summary, { color: colors.textSecondary || colors.text }]}>{content}</Text>
        </GlassCard>

        <GlassCard style={styles.contentCard}>
          <View style={styles.contentHeader}>
            <View style={[styles.contentIcon, { backgroundColor: article.color + "14" }]}>
              <Ionicons name="document-text" size={18} color={article.color} />
            </View>
            <Text style={[styles.contentHeaderText, { color: colors.text }]}>
              {lo ? "ເນື້ອໃນເຕັມ" : "Full Content"}
            </Text>
          </View>
          <Text style={[styles.fullContent, { color: colors.text }]}>{fullContent}</Text>
        </GlassCard>

        <GlassCard style={styles.actionsCard}>
          <Pressable
            onPress={handleLike}
            style={[
              styles.actionBtn,
              liked
                ? { backgroundColor: "#ef4444" + "18", borderColor: "#ef4444" + "40" }
                : { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)" },
            ]}
          >
            <Animated.View style={{ transform: [{ scale: likeScale }] }}>
              <Ionicons
                name={liked ? "heart" : "heart-outline"}
                size={22}
                color={liked ? "#ef4444" : colors.text}
              />
            </Animated.View>
            <Text style={[styles.actionCount, { color: liked ? "#ef4444" : colors.text }]}>
              {formatNumber(article.likeCount)}
            </Text>
            <Text style={[styles.actionLabel, { color: liked ? "#ef4444" : colors.textMuted }]}>
              {lo ? "ຖືກໃຈ" : "Like"}
            </Text>
          </Pressable>

          <View style={[styles.actionDivider, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]} />

          <Pressable
            onPress={handleSave}
            style={[
              styles.actionBtn,
              saved
                ? { backgroundColor: PRIMARY + "18", borderColor: PRIMARY + "40" }
                : { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)" },
            ]}
          >
            <Animated.View style={{ transform: [{ scale: saveScale }] }}>
              <Ionicons
                name={saved ? "bookmark" : "bookmark-outline"}
                size={22}
                color={saved ? PRIMARY : colors.text}
              />
            </Animated.View>
            <Text style={[styles.actionLabel, { color: saved ? PRIMARY : colors.textMuted }]}>
              {saved ? (lo ? "ບັນທຶກແລ້ວ" : "Saved") : (lo ? "ບັນທຶກ" : "Save")}
            </Text>
          </Pressable>

          <View style={[styles.actionDivider, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]} />

          <Pressable
            onPress={handleShare}
            style={[
              styles.actionBtn,
              { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)" },
            ]}
          >
            <Ionicons name="share-social-outline" size={22} color={colors.text} />
            <Text style={[styles.actionLabel, { color: colors.textMuted }]}>
              {lo ? "ແຊຣ໌" : "Share"}
            </Text>
          </Pressable>
        </GlassCard>
      </ScrollView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerLabel: {
    fontSize: 11,
    fontWeight: "600" as const,
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  headerTitle: { fontSize: 22, fontWeight: "800" as const, marginTop: 2 },
  scroll: { flex: 1 },
  emptyCenter: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyText: { fontSize: 16, fontWeight: "600" as const },
  heroBanner: {
    borderRadius: 18,
    marginBottom: 12,
    padding: 20,
    marginTop: 4,
  },
  heroBannerInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  heroIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  heroBannerText: { flex: 1 },
  heroCategoryText: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 11,
    fontWeight: "700" as const,
    letterSpacing: 1.5,
  },
  heroDateText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "600" as const,
    marginTop: 4,
  },
  mainCard: { padding: 20, marginBottom: 12 },
  title: {
    fontSize: 20,
    fontWeight: "800" as const,
    lineHeight: 28,
    marginBottom: 16,
  },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    marginBottom: 16,
  },
  authorAvatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  authorName: { fontSize: 13, fontWeight: "700" as const },
  authorDept: { fontSize: 11, marginTop: 1 },
  summary: { fontSize: 14, lineHeight: 22, fontWeight: "500" as const },
  contentCard: { padding: 20, marginBottom: 12 },
  contentHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  contentIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  contentHeaderText: { fontSize: 15, fontWeight: "700" as const },
  fullContent: { fontSize: 14, lineHeight: 24 },
  actionsCard: {
    padding: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  actionCount: {
    fontSize: 14,
    fontWeight: "700" as const,
  },
  actionLabel: {
    fontSize: 11,
    fontWeight: "600" as const,
  },
  actionDivider: {
    width: 1,
    height: 40,
    borderRadius: 1,
  },
});

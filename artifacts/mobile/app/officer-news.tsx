import React, { useMemo, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Modal,
  TextInput,
  Switch,
  Alert,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useNews, type NewsArticle } from "@/lib/news-context";
import Colors from "@/constants/colors";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const SCREEN_WIDTH = Dimensions.get("window").width;

const DEPT_NAMES_LO: Record<string, string> = {
  building_control: "ກະຊວງການເງິນ",
  water_authority: "ກົມປະປາ",
  waste_management: "ກົມຄຸ້ມຄອງຂີ້ເຫຍື້ອ",
  road_dept: "ກົມທາງ",
  urban_planning: "ກົມຜັງເມືອງ",
  finance: "ກົມການເງິນ",
};

const DEPT_NAMES_EN: Record<string, string> = {
  building_control: "Building Control",
  water_authority: "Water Authority",
  waste_management: "Waste Management",
  road_dept: "Road Department",
  urban_planning: "Urban Planning",
  finance: "Finance",
};

const DEPT_COLORS: Record<string, string> = {
  building_control: "#3b82f6",
  water_authority: "#06b6d4",
  waste_management: "#10b981",
  road_dept: "#f59e0b",
  urban_planning: "#0891b2",
  finance: "#ef4444",
};

const DEPT_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  building_control: "construct",
  water_authority: "water",
  waste_management: "trash",
  road_dept: "car",
  urban_planning: "map",
  finance: "card",
};

const CATEGORY_OPTIONS = [
  { dept: "building_control", lo: "ກໍ່ສ້າງ", en: "Construction", icon: "construct" as const, color: "#0035BD" },
  { dept: "water_authority", lo: "ນ້ຳປະປາ", en: "Water", icon: "water" as const, color: "#0891b2" },
  { dept: "waste_management", lo: "ຂີ້ເຫຍື້ອ", en: "Waste", icon: "trash" as const, color: "#10b981" },
  { dept: "road_dept", lo: "ຖະໜົນ", en: "Road", icon: "car" as const, color: "#f59e0b" },
  { dept: "urban_planning", lo: "ຜັງເມືອງ", en: "Urban", icon: "map" as const, color: "#0891b2" },
  { dept: "finance", lo: "ການເງິນ", en: "Finance", icon: "card" as const, color: "#ef4444" },
];

// Date-range presets for the "ຊ່ວງວັນທີ" filter — no calendar library, just
// window boundaries computed relative to today.
type DateRangeId = "all" | "month" | "quarter" | "year" | "30d";
const DATE_RANGE_OPTIONS: Array<{ id: DateRangeId; lo: string; en: string }> = [
  { id: "all", lo: "ທັງໝົດ", en: "All" },
  { id: "month", lo: "ເດືອນນີ້", en: "This month" },
  { id: "quarter", lo: "ໄຕມາດນີ້", en: "This quarter" },
  { id: "year", lo: "ປີນີ້", en: "This year" },
  { id: "30d", lo: "30 ວັນຜ່ານມາ", en: "Last 30 days" },
];

// Article dates are stored day-first "DD/MM/YYYY" (handleSave + the KB mapper's
// en-GB locale). Parse defensively — return null on anything unexpected so the
// row is simply not date-filtered rather than crashing.
function parseArticleDate(raw: unknown): Date | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const dm = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dm) {
    const day = Number(dm[1]);
    const month = Number(dm[2]);
    const year = Number(dm[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const d = new Date(year, month - 1, day);
    return isNaN(d.getTime()) ? null : d;
  }
  // Fall back to ISO / native parse for anything else.
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

// True if `date` falls inside the selected preset window (relative to now).
function inDateRange(date: Date | null, range: DateRangeId): boolean {
  if (range === "all") return true;
  if (!date) return false;
  const now = new Date();
  if (range === "month") {
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }
  if (range === "quarter") {
    const q = Math.floor(now.getMonth() / 3);
    const dq = Math.floor(date.getMonth() / 3);
    return date.getFullYear() === now.getFullYear() && dq === q;
  }
  if (range === "year") {
    return date.getFullYear() === now.getFullYear();
  }
  if (range === "30d") {
    const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30);
    return date.getTime() >= cutoff.getTime();
  }
  return true;
}

export default function OfficerNewsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const { dept: deptParam } = useLocalSearchParams<{ dept: string }>();
  const dept = deptParam || user?.department || "building_control";
  const deptColor = DEPT_COLORS[dept] || PRIMARY;
  const { news, addNews, updateNews, deleteNews, togglePublish, getNewsByDepartment } = useNews();

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleLo, setTitleLo] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [contentLo, setContentLo] = useState("");
  const [contentEn, setContentEn] = useState("");
  const [fullContentLo, setFullContentLo] = useState("");
  const [fullContentEn, setFullContentEn] = useState("");
  const [selectedIcon, setSelectedIcon] = useState<keyof typeof Ionicons.glyphMap>("newspaper");
  const [selectedColor, setSelectedColor] = useState(deptColor);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<"all" | "published" | "draft">("all");
  const [filterCategory, setFilterCategory] = useState<"all" | string>("all");
  const [filterDateRange, setFilterDateRange] = useState<DateRangeId>("all");
  // Which filter picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "category" | "date">(null);

  const deptNews = getNewsByDepartment(dept);

  // Distinct categories present in this department's news — feeds the category
  // picker so options match what is actually on screen (localized).
  const categoryOptions = useMemo(() => {
    const seen = new Map<string, { lo: string; en: string }>();
    for (const n of deptNews) {
      const key = n.categoryLo || n.categoryEn;
      if (key && !seen.has(key)) seen.set(key, { lo: n.categoryLo || key, en: n.categoryEn || key });
    }
    return Array.from(seen.entries())
      .map(([value, labels]) => ({ value, ...labels }))
      .sort((a, b) => a.lo.localeCompare(b.lo));
  }, [deptNews]);

  // Apply status + category + date-range filters together.
  const filteredNews = useMemo(() => {
    return deptNews.filter((n) => {
      const matchStatus =
        filterStatus === "all" ||
        (filterStatus === "published" ? n.published : !n.published);
      const matchCategory = filterCategory === "all" || (n.categoryLo || n.categoryEn) === filterCategory;
      const matchDate = inDateRange(parseArticleDate(n.date), filterDateRange);
      return matchStatus && matchCategory && matchDate;
    });
  }, [deptNews, filterStatus, filterCategory, filterDateRange]);

  const activeDateLabel = DATE_RANGE_OPTIONS.find((o) => o.id === filterDateRange);
  const activeCategoryLabels = categoryOptions.find((c) => c.value === filterCategory);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const catForDept = CATEGORY_OPTIONS.find((c) => c.dept === dept);

  const resetForm = () => {
    setTitleLo("");
    setTitleEn("");
    setContentLo("");
    setContentEn("");
    setFullContentLo("");
    setFullContentEn("");
    setSelectedIcon(DEPT_ICONS[dept] || "newspaper");
    setSelectedColor(deptColor);
    setEditingId(null);
  };

  const openAdd = () => {
    resetForm();
    setShowModal(true);
  };

  const openEdit = (article: NewsArticle) => {
    setEditingId(article.id);
    setTitleLo(article.titleLo);
    setTitleEn(article.titleEn);
    setContentLo(article.contentLo);
    setContentEn(article.contentEn);
    setFullContentLo(article.fullContentLo);
    setFullContentEn(article.fullContentEn);
    setSelectedIcon(article.icon);
    setSelectedColor(article.color);
    setShowModal(true);
  };

  const handleSave = () => {
    if (!titleLo.trim() || !titleEn.trim() || !contentLo.trim() || !contentEn.trim()) {
      Alert.alert(
        language === "lo" ? "ຂໍ້ມູນບໍ່ຄົບ" : "Missing Information",
        language === "lo" ? "ກະລຸນາປ້ອນຫົວຂໍ້ ແລະ ເນື້ອໃນ ທັງພາສາລາວ ແລະ ອັງກິດ" : "Please fill in title and content in both Lao and English"
      );
      return;
    }

    const today = new Date();
    const dateStr = `${today.getDate().toString().padStart(2, "0")}/${(today.getMonth() + 1).toString().padStart(2, "0")}/${today.getFullYear()}`;

    if (editingId) {
      updateNews(editingId, {
        titleLo: titleLo.trim(),
        titleEn: titleEn.trim(),
        contentLo: contentLo.trim(),
        contentEn: contentEn.trim(),
        fullContentLo: fullContentLo.trim() || contentLo.trim(),
        fullContentEn: fullContentEn.trim() || contentEn.trim(),
        icon: selectedIcon,
        color: selectedColor,
      });
    } else {
      addNews({
        titleLo: titleLo.trim(),
        titleEn: titleEn.trim(),
        contentLo: contentLo.trim(),
        contentEn: contentEn.trim(),
        fullContentLo: fullContentLo.trim() || contentLo.trim(),
        fullContentEn: fullContentEn.trim() || contentEn.trim(),
        icon: selectedIcon,
        color: selectedColor,
        categoryLo: catForDept?.lo || "ທົ່ວໄປ",
        categoryEn: catForDept?.en || "General",
        department: dept,
        authorName: language === "lo" ? (DEPT_NAMES_LO[dept] || dept) : (DEPT_NAMES_EN[dept] || dept),
        date: dateStr,
        published: false,
      });
    }

    setShowModal(false);
    resetForm();
    haptic();
  };

  const handleDelete = (id: string) => {
    deleteNews(id);
    setShowDeleteConfirm(null);
    haptic();
  };

  const ICON_OPTIONS: (keyof typeof Ionicons.glyphMap)[] = [
    "newspaper", "construct", "water", "trash", "car", "map", "card",
    "megaphone", "alert-circle", "information-circle", "shield-checkmark",
    "calendar", "location", "document-text", "hammer", "flash",
  ];

  const COLOR_OPTIONS = ["#0035BD", "#3b82f6", "#06b6d4", "#0891b2", "#10b981", "#059669", "#f59e0b", "#ef4444", "#0891b2", "#ec4899"];

  return (
    <GradientBackground>
      <View style={[styles.header, { paddingTop: insets.top + webTopInset + 12 }]}>
        <View style={styles.headerRow}>
          <Pressable
            style={[styles.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,53,189,0.08)" }]}
            onPress={() => { haptic(); router.back(); }}
          >
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              {language === "lo" ? "ຈັດການແຈ້ງການ" : "News Management"}
            </Text>
            <View style={[styles.deptPill, { backgroundColor: deptColor + "18" }]}>
              <Ionicons name={DEPT_ICONS[dept] || "shield"} size={12} color={deptColor} />
              <Text style={[styles.deptPillText, { color: deptColor }]}>
                {language === "lo" ? (DEPT_NAMES_LO[dept] || dept) : (DEPT_NAMES_EN[dept] || dept)}
              </Text>
            </View>
          </View>
          <Pressable
            style={[styles.addBtn, { backgroundColor: deptColor }]}
            onPress={() => { haptic(); openAdd(); }}
          >
            <Ionicons name="add" size={22} color="#fff" />
          </Pressable>
        </View>
      </View>

      <View style={styles.filterRow}>
        {(["all", "published", "draft"] as const).map((status) => {
          const isActive = filterStatus === status;
          const label = status === "all"
            ? (language === "lo" ? "ທັງໝົດ" : "All")
            : status === "published"
              ? (language === "lo" ? "ເຜີຍແຜ່" : "Published")
              : (language === "lo" ? "ຮ່າງ" : "Draft");
          const count = status === "all"
            ? deptNews.length
            : status === "published"
              ? deptNews.filter((n) => n.published).length
              : deptNews.filter((n) => !n.published).length;
          return (
            <Pressable
              key={status}
              style={[
                styles.filterChip,
                {
                  backgroundColor: isActive ? deptColor + "18" : isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                  borderColor: isActive ? deptColor + "40" : "transparent",
                },
              ]}
              onPress={() => { haptic(); setFilterStatus(status); }}
            >
              <Text style={[styles.filterChipText, { color: isActive ? deptColor : colors.textSecondary }]}>
                {label} ({formatNumber(count)})
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Data filters — category + date-range pickers */}
      <View style={styles.filterRow2}>
        <Pressable
          onPress={() => { haptic(); setFilterSheet("category"); }}
          style={[
            styles.pickerChip,
            {
              backgroundColor: filterCategory !== "all" ? deptColor + "18" : isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
              borderColor: filterCategory !== "all" ? deptColor + "40" : "transparent",
            },
          ]}
        >
          <Ionicons name="pricetag-outline" size={13} color={filterCategory !== "all" ? deptColor : colors.textSecondary} />
          <Text
            style={[styles.pickerChipText, { color: filterCategory !== "all" ? deptColor : colors.textSecondary }]}
            numberOfLines={1}
          >
            {filterCategory === "all"
              ? (language === "lo" ? "ໝວດໝູ່" : "Category")
              : (language === "lo" ? (activeCategoryLabels?.lo ?? filterCategory) : (activeCategoryLabels?.en ?? filterCategory))}
          </Text>
          <Ionicons name="chevron-down" size={12} color={filterCategory !== "all" ? deptColor : colors.textSecondary} />
        </Pressable>

        <Pressable
          onPress={() => { haptic(); setFilterSheet("date"); }}
          style={[
            styles.pickerChip,
            {
              backgroundColor: filterDateRange !== "all" ? deptColor + "18" : isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
              borderColor: filterDateRange !== "all" ? deptColor + "40" : "transparent",
            },
          ]}
        >
          <Ionicons name="calendar-outline" size={13} color={filterDateRange !== "all" ? deptColor : colors.textSecondary} />
          <Text
            style={[styles.pickerChipText, { color: filterDateRange !== "all" ? deptColor : colors.textSecondary }]}
            numberOfLines={1}
          >
            {filterDateRange === "all"
              ? (language === "lo" ? "ຊ່ວງວັນທີ" : "Date range")
              : (language === "lo" ? (activeDateLabel?.lo ?? "") : (activeDateLabel?.en ?? ""))}
          </Text>
          <Ionicons name="chevron-down" size={12} color={filterDateRange !== "all" ? deptColor : colors.textSecondary} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 120 + webBottomInset, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        {filteredNews.length === 0 && (
          <View style={styles.emptyState}>
            <View style={[styles.emptyIcon, { backgroundColor: deptColor + "12" }]}>
              <Ionicons name="newspaper-outline" size={40} color={deptColor} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {language === "lo" ? "ບໍ່ມີແຈ້ງການ" : "No announcements"}
            </Text>
            <Text style={[styles.emptySubtext, { color: colors.textMuted }]}>
              {language === "lo" ? "ກົດ + ເພື່ອສ້າງແຈ້ງການໃໝ່" : "Tap + to create a new announcement"}
            </Text>
          </View>
        )}

        {filteredNews.map((article) => (
          <GlassCard key={article.id} style={styles.articleCard}>
            <View style={styles.articleTop}>
              <View style={[styles.articleIconWrap, { backgroundColor: article.color + "14" }]}>
                <Ionicons name={article.icon} size={20} color={article.color} />
              </View>
              <View style={styles.articleMeta}>
                <Text style={[styles.articleTitle, { color: colors.text }]} numberOfLines={2}>
                  {language === "lo" ? article.titleLo : article.titleEn}
                </Text>
                <View style={styles.articleMetaRow}>
                  <Text style={[styles.articleDate, { color: colors.textMuted }]}>{article.date}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: article.published ? "#10b98118" : "#f59e0b18" }]}>
                    <View style={[styles.statusDot, { backgroundColor: article.published ? "#10b981" : "#f59e0b" }]} />
                    <Text style={[styles.statusText, { color: article.published ? "#10b981" : "#f59e0b" }]}>
                      {article.published
                        ? (language === "lo" ? "ເຜີຍແຜ່" : "Published")
                        : (language === "lo" ? "ຮ່າງ" : "Draft")}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
            <Text style={[styles.articleContent, { color: colors.textSecondary }]} numberOfLines={2}>
              {language === "lo" ? article.contentLo : article.contentEn}
            </Text>
            <View style={[styles.articleActions, { borderTopColor: colors.divider }]}>
              <Pressable
                style={[styles.actionBtn, { backgroundColor: article.published ? "#f59e0b12" : "#10b98112" }]}
                onPress={() => { haptic(); togglePublish(article.id); }}
              >
                <Ionicons
                  name={article.published ? "eye-off-outline" : "eye-outline"}
                  size={16}
                  color={article.published ? "#f59e0b" : "#10b981"}
                />
                <Text style={[styles.actionBtnText, { color: article.published ? "#f59e0b" : "#10b981" }]}>
                  {article.published
                    ? (language === "lo" ? "ເຊື່ອງ" : "Unpublish")
                    : (language === "lo" ? "ເຜີຍແຜ່" : "Publish")}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.actionBtn, { backgroundColor: PRIMARY + "12" }]}
                onPress={() => { haptic(); openEdit(article); }}
              >
                <Ionicons name="create-outline" size={16} color={PRIMARY} />
                <Text style={[styles.actionBtnText, { color: PRIMARY }]}>{language === "lo" ? "ແກ້ໄຂ" : "Edit"}</Text>
              </Pressable>
              <Pressable
                style={[styles.actionBtn, { backgroundColor: "#ef444412" }]}
                onPress={() => { haptic(); setShowDeleteConfirm(article.id); }}
              >
                <Ionicons name="trash-outline" size={16} color="#ef4444" />
                <Text style={[styles.actionBtnText, { color: "#ef4444" }]}>{language === "lo" ? "ລຶບ" : "Delete"}</Text>
              </Pressable>
            </View>
          </GlassCard>
        ))}
      </ScrollView>

      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {editingId
                  ? (language === "lo" ? "ແກ້ໄຂແຈ້ງການ" : "Edit Announcement")
                  : (language === "lo" ? "ສ້າງແຈ້ງການໃໝ່" : "New Announcement")}
              </Text>
              <Pressable onPress={() => { setShowModal(false); resetForm(); }}>
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
            </View>

            <ScrollView style={styles.formScroll} showsVerticalScrollIndicator={false}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {language === "lo" ? "ຫົວຂໍ້ (ພາສາລາວ)" : "Title (Lao)"}
              </Text>
              <TextInput
                style={[styles.input, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", color: colors.text, borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)" }]}
                value={titleLo}
                onChangeText={setTitleLo}
                placeholder={language === "lo" ? "ປ້ອນຫົວຂໍ້..." : "Enter title..."}
                placeholderTextColor={colors.textMuted}
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {language === "lo" ? "ຫົວຂໍ້ (ອັງກິດ)" : "Title (English)"}
              </Text>
              <TextInput
                style={[styles.input, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", color: colors.text, borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)" }]}
                value={titleEn}
                onChangeText={setTitleEn}
                placeholder="Enter title..."
                placeholderTextColor={colors.textMuted}
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {language === "lo" ? "ສະຫຼຸບ (ພາສາລາວ)" : "Summary (Lao)"}
              </Text>
              <TextInput
                style={[styles.inputMulti, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", color: colors.text, borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)" }]}
                value={contentLo}
                onChangeText={setContentLo}
                placeholder={language === "lo" ? "ປ້ອນເນື້ອໃນສະຫຼຸບ..." : "Enter summary..."}
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {language === "lo" ? "ສະຫຼຸບ (ອັງກິດ)" : "Summary (English)"}
              </Text>
              <TextInput
                style={[styles.inputMulti, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", color: colors.text, borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)" }]}
                value={contentEn}
                onChangeText={setContentEn}
                placeholder="Enter summary..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {language === "lo" ? "ເນື້ອໃນເຕັມ (ພາສາລາວ)" : "Full Content (Lao)"}
              </Text>
              <TextInput
                style={[styles.inputLarge, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", color: colors.text, borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)" }]}
                value={fullContentLo}
                onChangeText={setFullContentLo}
                placeholder={language === "lo" ? "ປ້ອນເນື້ອໃນເຕັມ..." : "Enter full content..."}
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={5}
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {language === "lo" ? "ເນື້ອໃນເຕັມ (ອັງກິດ)" : "Full Content (English)"}
              </Text>
              <TextInput
                style={[styles.inputLarge, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", color: colors.text, borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)" }]}
                value={fullContentEn}
                onChangeText={setFullContentEn}
                placeholder="Enter full content..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={5}
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {language === "lo" ? "ໄອຄອນ" : "Icon"}
              </Text>
              <View style={styles.iconGrid}>
                {ICON_OPTIONS.map((icon) => (
                  <Pressable
                    key={icon}
                    style={[
                      styles.iconOption,
                      {
                        backgroundColor: selectedIcon === icon ? selectedColor + "18" : isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                        borderColor: selectedIcon === icon ? selectedColor : "transparent",
                      },
                    ]}
                    onPress={() => setSelectedIcon(icon)}
                  >
                    <Ionicons name={icon} size={20} color={selectedIcon === icon ? selectedColor : colors.textSecondary} />
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {language === "lo" ? "ສີ" : "Color"}
              </Text>
              <View style={styles.colorGrid}>
                {COLOR_OPTIONS.map((clr) => (
                  <Pressable
                    key={clr}
                    style={[
                      styles.colorOption,
                      { backgroundColor: clr, borderWidth: selectedColor === clr ? 3 : 0, borderColor: "#fff" },
                    ]}
                    onPress={() => setSelectedColor(clr)}
                  >
                    {selectedColor === clr && <Ionicons name="checkmark" size={16} color="#fff" />}
                  </Pressable>
                ))}
              </View>

              <View style={{ height: 20 }} />
            </ScrollView>

            <View style={styles.modalFooter}>
              <Pressable
                style={[styles.cancelBtn, { borderColor: colors.divider }]}
                onPress={() => { setShowModal(false); resetForm(); }}
              >
                <Text style={[styles.cancelBtnText, { color: colors.textSecondary }]}>
                  {language === "lo" ? "ຍົກເລີກ" : "Cancel"}
                </Text>
              </Pressable>
              <Pressable
                style={[styles.saveBtn, { backgroundColor: deptColor }]}
                onPress={handleSave}
              >
                <Ionicons name={editingId ? "checkmark" : "add"} size={18} color="#fff" />
                <Text style={styles.saveBtnText}>
                  {editingId
                    ? (language === "lo" ? "ບັນທຶກ" : "Save")
                    : (language === "lo" ? "ສ້າງ" : "Create")}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!showDeleteConfirm} transparent animationType="fade">
        <View style={styles.deleteOverlay}>
          <View style={[styles.deleteDialog, { backgroundColor: colors.card }]}>
            <View style={[styles.deleteIconWrap, { backgroundColor: "#ef444412" }]}>
              <Ionicons name="trash" size={28} color="#ef4444" />
            </View>
            <Text style={[styles.deleteTitle, { color: colors.text }]}>
              {language === "lo" ? "ລຶບແຈ້ງການ?" : "Delete Announcement?"}
            </Text>
            <Text style={[styles.deleteSubtext, { color: colors.textSecondary }]}>
              {language === "lo" ? "ການກະທຳນີ້ບໍ່ສາມາດຍ້ອນຄືນໄດ້" : "This action cannot be undone"}
            </Text>
            <View style={styles.deleteActions}>
              <Pressable
                style={[styles.deleteCancelBtn, { borderColor: colors.divider }]}
                onPress={() => setShowDeleteConfirm(null)}
              >
                <Text style={[styles.deleteCancelText, { color: colors.textSecondary }]}>
                  {language === "lo" ? "ຍົກເລີກ" : "Cancel"}
                </Text>
              </Pressable>
              <Pressable
                style={styles.deleteConfirmBtn}
                onPress={() => showDeleteConfirm && handleDelete(showDeleteConfirm)}
              >
                <Ionicons name="trash" size={16} color="#fff" />
                <Text style={styles.deleteConfirmText}>{language === "lo" ? "ລຶບ" : "Delete"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Filter picker sheet — Category / Date range */}
      <Modal
        visible={filterSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheet(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setFilterSheet(null)} />
        <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: insets.bottom + 24 + webBottomInset }]}>
          <View style={[styles.sheetHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }]} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>
            {filterSheet === "category"
              ? (language === "lo" ? "ເລືອກໝວດໝູ່" : "Select Category")
              : (language === "lo" ? "ເລືອກຊ່ວງວັນທີ" : "Select Date Range")}
          </Text>
          <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
            {(() => {
              const isCategory = filterSheet === "category";
              const current: string = isCategory ? filterCategory : filterDateRange;
              const options: { value: string; label: string }[] = isCategory
                ? [
                    { value: "all", label: language === "lo" ? "ທັງໝົດ" : "All" },
                    ...categoryOptions.map((c) => ({ value: c.value, label: language === "lo" ? c.lo : c.en })),
                  ]
                : DATE_RANGE_OPTIONS.map((o) => ({ value: o.id, label: language === "lo" ? o.lo : o.en }));
              return options.map((opt) => {
                const selected = current === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptic();
                      if (isCategory) setFilterCategory(opt.value);
                      else setFilterDateRange(opt.value as DateRangeId);
                      setFilterSheet(null);
                    }}
                    style={[
                      styles.sheetRow,
                      {
                        borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                        backgroundColor: selected ? deptColor + "14" : "transparent",
                      },
                    ]}
                  >
                    <Text style={[styles.sheetRowText, { color: selected ? deptColor : colors.text }]}>
                      {opt.label}
                    </Text>
                    {selected && <Ionicons name="checkmark" size={18} color={deptColor} />}
                  </Pressable>
                );
              });
            })()}
          </ScrollView>
        </View>
      </Modal>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingBottom: 8 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  headerCenter: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: "700" },
  deptPill: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, gap: 4, marginTop: 3 },
  deptPillText: { fontSize: 11, fontWeight: "600" },
  addBtn: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  filterRow: { flexDirection: "row", paddingHorizontal: 20, gap: 8, marginBottom: 8, marginTop: 4 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  filterChipText: { fontSize: 12, fontWeight: "600" },
  filterRow2: { flexDirection: "row", paddingHorizontal: 20, gap: 8, marginBottom: 12 },
  pickerChip: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  pickerChipText: { fontSize: 12, fontWeight: "600", flexShrink: 1 },
  sheetBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  sheetTitle: { fontSize: 16, fontWeight: "800", marginBottom: 12 },
  sheetRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 14, borderRadius: 12, borderWidth: 1, marginBottom: 8 },
  sheetRowText: { fontSize: 14, fontWeight: "700", flex: 1 },
  scroll: { flex: 1 },
  emptyState: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyIcon: { width: 80, height: 80, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 16, fontWeight: "700" },
  emptySubtext: { fontSize: 13 },
  articleCard: { marginBottom: 12 },
  articleTop: { flexDirection: "row", gap: 12, marginBottom: 10 },
  articleIconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  articleMeta: { flex: 1, gap: 4 },
  articleTitle: { fontSize: 14, fontWeight: "700", lineHeight: 20 },
  articleMetaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  articleDate: { fontSize: 11 },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  statusDot: { width: 5, height: 5, borderRadius: 3 },
  statusText: { fontSize: 10, fontWeight: "600" },
  articleContent: { fontSize: 12, lineHeight: 18, marginBottom: 12 },
  articleActions: { flexDirection: "row", gap: 8, paddingTop: 12, borderTopWidth: 1 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 8, borderRadius: 10 },
  actionBtnText: { fontSize: 11, fontWeight: "600" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: { maxHeight: "90%", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 20 },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: "700" },
  formScroll: { paddingHorizontal: 20, maxHeight: 500 },
  fieldLabel: { fontSize: 12, fontWeight: "600", marginBottom: 6, marginTop: 14 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontWeight: "500" as const },
  inputMulti: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontWeight: "500" as const, minHeight: 70, textAlignVertical: "top" },
  inputLarge: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontWeight: "500" as const, minHeight: 100, textAlignVertical: "top" },
  iconGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  iconOption: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 2 },
  colorGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  colorOption: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  modalFooter: { flexDirection: "row", gap: 12, paddingHorizontal: 20, paddingVertical: 16, paddingBottom: Platform.OS === "web" ? 34 : 20 },
  cancelBtn: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 14, alignItems: "center" },
  cancelBtnText: { fontSize: 14, fontWeight: "600" },
  saveBtn: { flex: 1, borderRadius: 14, paddingVertical: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  saveBtnText: { fontSize: 14, fontWeight: "700", color: "#fff" },
  deleteOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", padding: 40 },
  deleteDialog: { width: "100%", maxWidth: 340, borderRadius: 20, padding: 24, alignItems: "center" },
  deleteIconWrap: { width: 60, height: 60, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  deleteTitle: { fontSize: 18, fontWeight: "700", marginBottom: 6 },
  deleteSubtext: { fontSize: 13, textAlign: "center", marginBottom: 20 },
  deleteActions: { flexDirection: "row", gap: 12, width: "100%" },
  deleteCancelBtn: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 12, alignItems: "center" },
  deleteCancelText: { fontSize: 14, fontWeight: "600" },
  deleteConfirmBtn: { flex: 1, backgroundColor: "#ef4444", borderRadius: 14, paddingVertical: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  deleteConfirmText: { fontSize: 14, fontWeight: "700", color: "#fff" },
});

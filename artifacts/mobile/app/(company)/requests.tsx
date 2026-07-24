import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  View,
  StyleSheet,
  TextInput,
  Platform,
  Pressable,
  FlatList,
  ScrollView,
  Modal,
  Alert,
  ActivityIndicator,
  Dimensions,
  Animated,
  Easing,
  Share,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useNotifications } from "@/lib/notification-context";
import Colors from "@/constants/colors";
import { apiRequest } from "@/lib/query-client";
import { usePermitRequests, type MTSRequest as RemoteMTSRequest } from "@/lib/use-permit-requests";
import { useApproveMutation } from "@/lib/use-approve-mutation";
import { ApproveRejectSheet, type SheetAction } from "@/components/ApproveRejectSheet";
import { useAuth } from "@/lib/auth-context";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshControl } from "react-native";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const { width } = Dimensions.get("window");
const H_PAD = 20;

// ─── Types ────────────────────────────────────────────────────────────────────
type RequestCategory = "quota" | "sales" | "transport";
type RequestStatus = "pending" | "paid" | "in_transit" | "completed" | "rejected";

interface MTSRequest {
  id: string;
  ref: string;
  category: RequestCategory;
  companyName: string;
  companyCode: string;
  mineralType: string;
  volumeTon: number;
  submittedDate: string;
  status: RequestStatus;
  paymentVerified: boolean;
  period: string;
  location: string;
  aiChecked?: boolean;
  aiScore?: number;
  aiRisk?: "low" | "medium" | "high";
}

// ─── Config ───────────────────────────────────────────────────────────────────
const CATEGORY_CONFIG: Record<RequestCategory, {
  labelLo: string; labelEn: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string; bg: string;
}> = {
  quota:     { labelLo: "ຄຳຂໍໂຄຕ້າ",      labelEn: "Quota Request",     icon: "bar-chart",          color: "#0f766e", bg: "rgba(15,118,110,0.1)" },
  sales:     { labelLo: "ຄຳຂໍແຈ້ງຈຳໜ່າຍ", labelEn: "Sales Declaration", icon: "cash-outline",        color: "#0891b2", bg: "rgba(8,145,178,0.1)" },
  transport: { labelLo: "ຄຳຂໍ LP",         labelEn: "Transport Permit",  icon: "cube-outline",        color: "#d97706", bg: "rgba(217,119,6,0.1)" },
};

const STATUS_CONFIG: Record<RequestStatus, {
  labelLo: string; labelEn: string; color: string; bg: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = {
  pending:    { labelLo: "ລໍຖ້າກວດສອບ",     labelEn: "Pending Review",    color: "#f59e0b", bg: "rgba(245,158,11,0.12)",  icon: "time-outline" },
  paid:       { labelLo: "ຈ່າຍພັນທະແລ້ວ",   labelEn: "Paid – Ready LP",   color: "#0035BD", bg: "rgba(0,53,189,0.12)",   icon: "checkmark-circle-outline" },
  in_transit: { labelLo: "ກຳລັງເຄື່ອນຍ້າຍ", labelEn: "In Transit",        color: "#0891b2", bg: "rgba(8,145,178,0.12)",   icon: "car-outline" },
  completed:  { labelLo: "ສຳເລັດ",           labelEn: "Completed",         color: "#059669", bg: "rgba(5,150,105,0.12)",   icon: "checkmark-done-outline" },
  rejected:   { labelLo: "ປະຕິເສດ",          labelEn: "Rejected",          color: "#ef4444", bg: "rgba(239,68,68,0.12)",   icon: "close-circle-outline" },
};

type TabFilter = "all" | RequestCategory;

// ─── Date-range filter (preset windows, no calendar lib) ────────────────────
type DateRangeId = "all" | "month" | "quarter" | "year" | "last30";

const DATE_RANGES: Array<{ id: DateRangeId; lo: string; en: string }> = [
  { id: "all", lo: "ທັງໝົດ", en: "All" },
  { id: "month", lo: "ເດືອນນີ້", en: "This month" },
  { id: "quarter", lo: "ໄຕມາດນີ້", en: "This quarter" },
  { id: "year", lo: "ປີນີ້", en: "This year" },
  { id: "last30", lo: "30 ວັນຜ່ານມາ", en: "Last 30 days" },
];

// Parse the request's `submittedDate` (day-first "DD/MM/YYYY", produced by
// use-permit-requests) into a Date. Also tolerate ISO strings. Guards against
// null / malformed values so a bad row never throws or blanks the list.
function parseRequestDate(raw: unknown): Date | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  const dm = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dm) {
    const day = Number(dm[1]);
    const month = Number(dm[2]);
    const year = Number(dm[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const d = new Date(year, month - 1, day);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const iso = new Date(s);
  return Number.isNaN(iso.getTime()) ? null : iso;
}

// True when `date` falls inside the selected preset window (relative to now).
function inDateRange(date: Date | null, range: DateRangeId): boolean {
  if (range === "all") return true;
  if (!date) return false;
  const now = new Date();
  switch (range) {
    case "month":
      return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    case "quarter": {
      const q = Math.floor(now.getMonth() / 3);
      const dq = Math.floor(date.getMonth() / 3);
      return date.getFullYear() === now.getFullYear() && dq === q;
    }
    case "year":
      return date.getFullYear() === now.getFullYear();
    case "last30": {
      const cutoff = new Date(now);
      cutoff.setDate(cutoff.getDate() - 30);
      return date >= cutoff && date <= now;
    }
    default:
      return true;
  }
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function OfficerRequestsScreen() {
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const webBottom = Platform.OS === "web" ? 34 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { unreadCount } = useNotifications();
  const lo = language === "lo";

  const [activeTab, setActiveTab] = useState<TabFilter>("all");
  const [search, setSearch] = useState("");
  // Data filters — real pickers backed by the request list (see displayList).
  const [filterMineral, setFilterMineral] = useState<"all" | string>("all");
  const [filterCompany, setFilterCompany] = useState<"all" | string>("all");
  const [filterStatus, setFilterStatus] = useState<"all" | RequestStatus>("all");
  const [filterRange, setFilterRange] = useState<DateRangeId>("all");
  // Which filter picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "mineral" | "company" | "status" | "range">(null);
  const [selectedRequest, setSelectedRequest] = useState<MTSRequest | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);
  // FAB action menu — opens a bottom sheet with the 3 company-side
  // creation flows (annual quota / mineral sales plan / sales notice).
  const [createOpen, setCreateOpen] = useState(false);

  // Animated backdrop — drives BlurView intensity AND a 10% black dim
  // overlay. Both fade together so the page softens behind the sheet
  // without becoming visually heavy. Close path animates back to 0
  // before unmounting the Modal so the dismissal reads as deliberate.
  const createBlur = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (createOpen) {
      Animated.timing(createBlur, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [createOpen, createBlur]);

  const closeCreate = useCallback(() => {
    Animated.timing(createBlur, {
      toValue: 0,
      duration: 200,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setCreateOpen(false);
    });
  }, [createBlur]);
  const [aiChecking, setAiChecking] = useState<Set<string>>(new Set());
  const [aiResults, setAiResults] = useState<Record<string, { score: number; risk: string; summaryLo: string; summaryEn: string }>>({});
  const [approving, setApproving] = useState(false);
  const [sheetAction, setSheetAction] = useState<SheetAction | null>(null);
  const [sheetTarget, setSheetTarget] = useState<MTSRequest | null>(null);
  const { user } = useAuth();
  const approveMutation = useApproveMutation("permit");
  const [refreshing, setRefreshing] = useState(false);
  const qc = useQueryClient();
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await qc.invalidateQueries({ queryKey: ["/api/permits"] });
    setRefreshing(false);
  }, [qc]);

  const cardBg = isDark ? "rgba(255,255,255,0.06)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "#f0f2f8";

  // Real data: /api/permits. Empty list renders the FlatList
  // ListEmptyComponent.
  const { data: remoteRequests } = usePermitRequests();
  const sourceList: MTSRequest[] = useMemo(() => {
    const remote = (remoteRequests as unknown as RemoteMTSRequest[] | undefined) ?? [];
    return remote as unknown as MTSRequest[];
  }, [remoteRequests]);

  // Counts
  const counts = useMemo(() => {
    const c: Record<TabFilter, number> = { all: 0, quota: 0, sales: 0, transport: 0 };
    sourceList.forEach(r => {
      c.all++;
      c[r.category]++;
    });
    return c;
  }, [sourceList]);

  const pendingCount = useMemo(() =>
    sourceList.filter(r => r.status === "pending").length, [sourceList]);

  // Rows in scope of the active tab — the option lists + list share this so a
  // tab switch swaps both the visible rows and the picker options.
  const tabScoped = useMemo(
    () => (activeTab === "all" ? sourceList : sourceList.filter(r => r.category === activeTab)),
    [activeTab, sourceList],
  );

  // Distinct minerals / companies present in the current tab — feed the pickers
  // so the options always match what's actually on screen.
  const mineralOptions = useMemo(
    () => Array.from(new Set(tabScoped.map(r => r.mineralType).filter(Boolean))).sort(),
    [tabScoped],
  );
  const companyOptions = useMemo(
    () => Array.from(new Set(tabScoped.map(r => r.companyName).filter(Boolean))).sort(),
    [tabScoped],
  );

  // Filtered list
  const displayList = useMemo(() => {
    let list = tabScoped;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(r =>
        r.ref.toLowerCase().includes(q) ||
        r.companyName.toLowerCase().includes(q) ||
        r.mineralType.toLowerCase().includes(q)
      );
    }
    if (filterMineral !== "all") list = list.filter(r => r.mineralType === filterMineral);
    if (filterCompany !== "all") list = list.filter(r => r.companyName === filterCompany);
    if (filterStatus !== "all") list = list.filter(r => r.status === filterStatus);
    if (filterRange !== "all") list = list.filter(r => inDateRange(parseRequestDate(r.submittedDate), filterRange));
    // pending first
    return [...list].sort((a, b) => {
      const order: Record<RequestStatus, number> = { pending: 0, paid: 1, in_transit: 2, completed: 3, rejected: 4 };
      // Guard: an unmapped status would make order[...] undefined and turn the
      // subtraction into NaN, producing an unstable sort. Default to "pending".
      return (order[a.status] ?? 0) - (order[b.status] ?? 0);
    });
  }, [tabScoped, search, filterMineral, filterCompany, filterStatus, filterRange]);

  // Number of active data filters — drives the "clear filters" affordance.
  const activeFilterCount =
    (filterMineral !== "all" ? 1 : 0) +
    (filterCompany !== "all" ? 1 : 0) +
    (filterStatus !== "all" ? 1 : 0) +
    (filterRange !== "all" ? 1 : 0);

  const haptic = useCallback(() => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  // ── AI Check — only records a result when the API returns a real score.
  //    On failure (non-OK response, thrown error, or missing score) the item
  //    is left un-checked and a brief error is surfaced — no fabricated score.
  const runAICheck = useCallback(async (req: MTSRequest) => {
    if (aiChecking.has(req.id) || aiResults[req.id]) return;
    setAiChecking(prev => new Set(prev).add(req.id));
    try {
      const res = await apiRequest("POST", "/api/ai/compliance-check", {
        permitId: req.id,
        title: `${req.ref} - ${req.mineralType}`,
        type: req.category,
        location: req.location,
        area: `${req.volumeTon.toLocaleString()} ໂຕນ`,
        floors: "1",
        formData: { businessType: "industrial", company: req.companyName },
      });
      const data = res.ok ? await res.json() : null;
      if (data && typeof data.score === "number") {
        setAiResults(prev => ({
          ...prev,
          [req.id]: {
            score: data.score,
            risk: data.risk ?? "low",
            summaryLo: data.insights_lo ?? "ເອກະສານຄົບຖ້ວນ ແລະ ຖືກຕ້ອງ",
            summaryEn: data.insights_en ?? "Documents complete and valid",
          },
        }));
      } else {
        Alert.alert(
          lo ? "❌ ກວດສອບ AI ບໍ່ສຳເລັດ" : "❌ AI Check Failed",
          lo ? "ບໍ່ສາມາດກວດສອບໄດ້ໃນຂະນະນີ້ ກະລຸນາລອງໃໝ່" : "Could not run AI check right now. Please try again.",
        );
      }
    } catch (err: any) {
      Alert.alert(
        lo ? "❌ ກວດສອບ AI ບໍ່ສຳເລັດ" : "❌ AI Check Failed",
        String(err?.message ?? (lo ? "ບໍ່ສາມາດກວດສອບໄດ້ໃນຂະນະນີ້" : "Could not run AI check right now.")),
      );
    } finally {
      setAiChecking(prev => { const s = new Set(prev); s.delete(req.id); return s; });
    }
  }, [aiChecking, aiResults, lo]);

  // ── Approve / Reject — opens ApproveRejectSheet → real PATCH to API.
  //    Server-side requireApprover() will 403 if user role lacks approval
  //    rights (e.g. plain company_user); we surface the error to the user. ──
  const handleApprove = useCallback((req: MTSRequest) => {
    haptic();
    if (req.category === "transport" && !req.paymentVerified) {
      Alert.alert(
        lo ? "⚠️ ບໍ່ສາມາດອະນຸມັດໄດ້" : "⚠️ Cannot Approve",
        lo
          ? "ຄຳຂໍ LP ນີ້ຍັງບໍ່ໄດ້ຮັບການຢັ້ງຢືນການຊຳລະພັນທະ."
          : "This LP request has not been verified for royalty payment.",
        [{ text: lo ? "ຮັບຊາບ" : "Understood", style: "cancel" }]
      );
      return;
    }
    setSheetTarget(req);
    setSheetAction("approve");
  }, [lo, haptic]);

  // ── Reject — opens ApproveRejectSheet in reject mode → real PATCH to API
  //    (status: "rejected") via approveMutation. Previously this only popped a
  //    confirm alert and closed the modal without ever calling the API, so the
  //    Reject button was a dead control. The sheet collects the required reason
  //    (server-side reject needs a note) and the shared onConfirm handler fires
  //    the mutation. ──
  const handleReject = useCallback((req: MTSRequest) => {
    haptic();
    setSheetTarget(req);
    setSheetAction("reject");
  }, [haptic]);

  // ── Card ──
  const renderCard = useCallback(({ item }: { item: MTSRequest }) => {
    // Belt-and-suspenders: the data source normalizes category/status into the
    // dict key sets, but if an unmapped raw value ever slips through, indexing a
    // fixed-key dict returns undefined and reading `.color`/`.icon` off it would
    // throw and crash the whole list into the ErrorBoundary. Fall back to a safe
    // bucket instead.
    const cat = CATEGORY_CONFIG[item.category] ?? CATEGORY_CONFIG.transport;
    const st = STATUS_CONFIG[item.status] ?? STATUS_CONFIG.pending;
    const ai = aiResults[item.id];
    const checking = aiChecking.has(item.id);
    const isPending = item.status === "pending";

    return (
      <Pressable
        onPress={() => { haptic(); setSelectedRequest(item); setDetailVisible(true); }}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: cardBg, borderColor: isPending ? st.color + "40" : cardBorder },
          pressed && { opacity: 0.88, transform: [{ scale: 0.98 }] },
        ]}
      >
        {/* Top row: category chip + ref + status */}
        <View style={styles.cardTopRow}>
          <View style={[styles.catChip, { backgroundColor: cat.bg }]}>
            <Ionicons name={cat.icon} size={13} color={cat.color} />
            <Text style={[styles.catChipText, { color: cat.color }]}>
              {lo ? cat.labelLo : cat.labelEn}
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
            <Ionicons name={st.icon} size={11} color={st.color} />
            <Text style={[styles.statusText, { color: st.color }]}>
              {lo ? st.labelLo : st.labelEn}
            </Text>
          </View>
        </View>

        {/* Ref + company */}
        <View style={styles.cardMid}>
          <Text style={[styles.refText, { color: colors.text }]}>{item.ref}</Text>
          <View style={styles.companyRow}>
            <Ionicons name="business-outline" size={12} color={colors.textMuted} />
            <Text style={[styles.companyText, { color: colors.textMuted }]} numberOfLines={1}>
              {item.companyName} · {item.companyCode}
            </Text>
          </View>
        </View>

        {/* Info row */}
        <View style={styles.infoRow}>
          <View style={styles.infoItem}>
            <Ionicons name="diamond-outline" size={12} color={colors.textMuted} />
            <Text style={[styles.infoText, { color: colors.textSecondary }]} numberOfLines={1}>
              {item.mineralType}
            </Text>
          </View>
          <View style={styles.infoItem}>
            <Ionicons name="scale-outline" size={12} color={colors.textMuted} />
            <Text style={[styles.infoText, { color: colors.textSecondary }]}>
              {item.volumeTon.toLocaleString()} {lo ? "ໂຕນ" : "ton"}
            </Text>
          </View>
          <View style={styles.infoItem}>
            <Ionicons name="calendar-outline" size={12} color={colors.textMuted} />
            <Text style={[styles.infoText, { color: colors.textSecondary }]}>{item.period}</Text>
          </View>
        </View>

        {/* Divider */}
        <View style={[styles.divider, { backgroundColor: cardBorder }]} />

        {/* Actions row */}
        <View style={styles.actionsRow}>
          {/* AI Button */}
          <Pressable
            onPress={() => { haptic(); runAICheck(item); }}
            style={[styles.aiBtn, {
              backgroundColor: ai
                ? (ai.risk === "low" ? "rgba(5,150,105,0.1)" : ai.risk === "medium" ? "rgba(245,158,11,0.1)" : "rgba(239,68,68,0.1)")
                : isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.08)",
            }]}
          >
            {checking ? (
              <ActivityIndicator size={11} color={PRIMARY} />
            ) : (
              <Ionicons name="hardware-chip-outline" size={13}
                color={ai ? (ai.risk === "low" ? "#059669" : ai.risk === "medium" ? "#f59e0b" : "#ef4444") : PRIMARY} />
            )}
            <Text style={[styles.aiBtnText, {
              color: ai ? (ai.risk === "low" ? "#059669" : ai.risk === "medium" ? "#f59e0b" : "#ef4444") : PRIMARY
            }]}>
              {checking
                ? (lo ? "ກວດສອບ..." : "Checking...")
                : ai
                  ? `AI ${ai.score}%`
                  : (lo ? "AI ກວດສອບ" : "AI Check")}
            </Text>
          </Pressable>

          {/* Quick actions */}
          <View style={styles.quickActions}>
            <Pressable
              style={[styles.quickBtn, { borderColor: cardBorder, backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f8f9fc" }]}
              onPress={() => { haptic(); setSelectedRequest(item); setDetailVisible(true); }}
            >
              <Ionicons name="eye-outline" size={14} color={colors.textSecondary} />
            </Pressable>
            {(item.status === "pending" || item.status === "paid") && (
              <Pressable
                style={[styles.quickBtn, styles.approveBtn]}
                onPress={() => handleApprove(item)}
              >
                <Ionicons name="checkmark" size={14} color="#fff" />
              </Pressable>
            )}
          </View>
        </View>

        {/* Payment warning for transport */}
        {item.category === "transport" && !item.paymentVerified && (
          <View style={styles.warningBar}>
            <Ionicons name="warning-outline" size={12} color="#f59e0b" />
            <Text style={styles.warningText}>
              {lo ? "ລໍຖ້າຢືນຢັນການຊຳລະພັນທະ" : "Awaiting royalty payment confirmation"}
            </Text>
          </View>
        )}
      </Pressable>
    );
  }, [colors, isDark, cardBg, cardBorder, lo, aiResults, aiChecking, haptic, runAICheck, handleApprove]);

  return (
    <GradientBackground>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + webTop + 12 }]}>
        <View style={styles.titleRow}>
          <View>
            <View style={styles.titleBadgeRow}>
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                {lo ? "ຄຳຮ້ອງ" : "Requests"}
              </Text>
              {pendingCount > 0 && (
                <View style={styles.headerBadge}>
                  <Text style={styles.headerBadgeText}>{formatNumber(pendingCount)}</Text>
                </View>
              )}
            </View>
          </View>
          {/* Notification button — opens the global notifications screen.
              Shows a red badge with `unreadCount` from notification-context. */}
          <Pressable
            style={({ pressed }) => [styles.headerIconBox, {
              backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.08)",
              borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.15)",
              opacity: pressed ? 0.7 : 1,
            }]}
            onPress={() => { haptic(); router.push("/notifications"); }}
            hitSlop={6}
          >
            <Ionicons name="notifications-outline" size={22} color={PRIMARY} />
            {unreadCount > 0 && (
              <View style={[styles.headerNotifBadge, { borderColor: isDark ? "#0b0e1a" : "#ffffff" }]}>
                <Text style={styles.headerNotifBadgeText}>
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Text>
              </View>
            )}
          </Pressable>
        </View>

        {/* Search */}
        <View style={[styles.searchBar, {
          backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.05)",
          borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.12)",
        }]}>
          <Ionicons name="search" size={17} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder={lo ? "ຄົ້ນຫາ ເລກອ້າງ, ບໍລິສັດ..." : "Search ref, company..."}
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")} hitSlop={8}>
              <Ionicons name="close-circle" size={17} color={colors.textMuted} />
            </Pressable>
          )}
        </View>

        {/* Tab Filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabRow}
          contentContainerStyle={{ flexDirection: "row", gap: 8, paddingRight: 4 }}>
          {(["all", "quota", "sales", "transport"] as TabFilter[]).map(tab => {
            const active = activeTab === tab;
            const cfg = tab === "all" ? null : CATEGORY_CONFIG[tab];
            return (
              <Pressable
                key={tab}
                onPress={() => {
                  haptic();
                  setActiveTab(tab);
                  // Swapping the dataset can strip the current mineral/company
                  // out of range — reset data-derived filters so the list can't
                  // silently blank out.
                  setFilterMineral("all");
                  setFilterCompany("all");
                }}
                style={[styles.tabBtn, {
                  backgroundColor: active
                    ? (cfg ? cfg.color : PRIMARY)
                    : (isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)"),
                  borderColor: active
                    ? (cfg ? cfg.color : PRIMARY)
                    : (isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)"),
                }]}
              >
                {cfg && <Ionicons name={cfg.icon} size={13} color={active ? "#fff" : colors.textMuted} />}
                {!cfg && <Ionicons name="list" size={13} color={active ? "#fff" : colors.textMuted} />}
                <Text style={[styles.tabText, { color: active ? "#fff" : colors.textMuted }]}>
                  {tab === "all"
                    ? (lo ? "ທັງໝົດ" : "All")
                    : (lo ? cfg!.labelLo : cfg!.labelEn)}
                </Text>
                <View style={[styles.tabCount, {
                  backgroundColor: active ? "rgba(255,255,255,0.25)" : (isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"),
                }]}>
                  <Text style={[styles.tabCountText, { color: active ? "#fff" : colors.textMuted }]}>
                    {counts[tab]}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Data-filter chips — mineral / company / status / date-range.
            Each opens a bottom-sheet picker; active chips tint + show value. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterRow}
          contentContainerStyle={{ flexDirection: "row", gap: 8, paddingRight: 4 }}
        >
          {([
            {
              key: "mineral" as const,
              icon: "diamond-outline" as const,
              active: filterMineral !== "all",
              label: filterMineral !== "all" ? filterMineral : (lo ? "ແຮ່ທາດ" : "Mineral"),
            },
            {
              key: "company" as const,
              icon: "business-outline" as const,
              active: filterCompany !== "all",
              label: filterCompany !== "all" ? filterCompany : (lo ? "ທຸກບໍລິສັດ" : "All Companies"),
            },
            {
              key: "status" as const,
              icon: "shield-checkmark-outline" as const,
              active: filterStatus !== "all",
              label: filterStatus !== "all"
                ? (lo ? STATUS_CONFIG[filterStatus].labelLo : STATUS_CONFIG[filterStatus].labelEn)
                : (lo ? "ສະຖານະ" : "Status"),
            },
            {
              key: "range" as const,
              icon: "calendar-outline" as const,
              active: filterRange !== "all",
              label: filterRange !== "all"
                ? (lo ? DATE_RANGES.find(r => r.id === filterRange)!.lo : DATE_RANGES.find(r => r.id === filterRange)!.en)
                : (lo ? "ຊ່ວງວັນທີ" : "Date Range"),
            },
          ]).map(chip => (
            <Pressable
              key={chip.key}
              onPress={() => { haptic(); setFilterSheet(chip.key); }}
              style={({ pressed }) => [
                styles.filterChip,
                chip.active
                  ? { backgroundColor: PRIMARY + "15", borderColor: PRIMARY }
                  : {
                      backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "#ffffff",
                      borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)",
                    },
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name={chip.icon} size={12} color={chip.active ? PRIMARY : colors.textMuted} />
              <Text
                style={[styles.filterChipText, { color: chip.active ? PRIMARY : colors.text }]}
                numberOfLines={1}
              >
                {chip.label}
              </Text>
              <Ionicons name="chevron-down" size={11} color={chip.active ? PRIMARY : colors.textMuted} />
            </Pressable>
          ))}
          {activeFilterCount > 0 && (
            <Pressable
              onPress={() => {
                haptic();
                setFilterMineral("all");
                setFilterCompany("all");
                setFilterStatus("all");
                setFilterRange("all");
              }}
              style={({ pressed }) => [
                styles.filterChip,
                { backgroundColor: "rgba(239,68,68,0.1)", borderColor: "#ef4444", opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="close-circle-outline" size={12} color="#ef4444" />
              <Text style={[styles.filterChipText, { color: "#ef4444" }]}>
                {lo ? "ລ້າງ" : "Clear"}
              </Text>
            </Pressable>
          )}
        </ScrollView>
      </View>

      {/* List */}
      <FlatList
        data={displayList}
        keyExtractor={i => i.id}
        renderItem={renderCard}
        contentContainerStyle={{
          paddingHorizontal: H_PAD,
          paddingTop: 10,
          paddingBottom: insets.bottom + webBottom + 100,
          gap: 12,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        ListEmptyComponent={() => (
          <View style={styles.emptyState}>
            <View style={[styles.emptyIcon, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f4f5f7" }]}>
              <Ionicons name="layers-outline" size={28} color={colors.textMuted} />
            </View>
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              {lo ? "ບໍ່ມີຄຳຮ້ອງ" : "No requests found"}
            </Text>
          </View>
        )}
      />

      {/* Detail Modal — full-screen so the request detail behaves like a
          standalone navigation page. `onRequestClose` wires Android hardware
          back to the same dismissal path as the in-header back chevron. */}
      <Modal
        visible={detailVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => { setDetailVisible(false); setSelectedRequest(null); }}
      >
        {selectedRequest && (
          <DetailSheet
            req={selectedRequest}
            lo={lo}
            colors={colors}
            isDark={isDark}
            aiResult={aiResults[selectedRequest.id]}
            aiChecking={aiChecking.has(selectedRequest.id)}
            onRunAI={() => runAICheck(selectedRequest)}
            onApprove={() => handleApprove(selectedRequest)}
            onReject={() => handleReject(selectedRequest)}
            onClose={() => { setDetailVisible(false); setSelectedRequest(null); }}
            approving={approving}
            insets={insets}
          />
        )}
      </Modal>

      {/* Floating "Create" FAB — same screen position as the AI Assistant
          FAB on Overview (bottom-right, above the tab bar). Tapping opens
          a bottom-sheet menu with the 3 company-side creation flows. */}
      <Pressable
        onPress={() => {
          if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          setCreateOpen(true);
        }}
        style={({ pressed }) => [
          styles.createFab,
          {
            bottom: 96 + (Platform.OS === "web" ? 34 : 0),
            backgroundColor: PRIMARY,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
        hitSlop={8}
      >
        <Ionicons name="add" size={28} color="#ffffff" />
      </Pressable>

      {/* Create-flow picker bottom sheet */}
      <Modal
        visible={createOpen}
        transparent
        animationType="slide"
        onRequestClose={closeCreate}
      >
        {/* Animated backdrop — blur + 10% black dim. The opacity binding
            fades both layers together with the sheet's slide. The
            Pressable on top catches taps for outside-to-dismiss. */}
        <Animated.View
          pointerEvents={createOpen ? "auto" : "none"}
          style={[StyleSheet.absoluteFill, { opacity: createBlur }]}
        >
          <BlurView
            intensity={28}
            tint={isDark ? "dark" : "light"}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: "rgba(0, 0, 0, 0.10)" },
            ]}
          />
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeCreate}
          />
        </Animated.View>
        <View
          style={[
            styles.createSheet,
            {
              backgroundColor: isDark ? "#0f172a" : "#ffffff",
              paddingBottom: insets.bottom + webBottom + 24,
            },
          ]}
        >
          <View
            style={[
              styles.createSheetHandle,
              { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" },
            ]}
          />
          <Text style={[styles.createSheetTitle, { color: colors.text }]}>
            {lo ? "ສ້າງຄຳຂໍໃໝ່" : "New Request"}
          </Text>
          <Text style={[styles.createSheetSubtitle, { color: colors.textMuted }]}>
            {lo ? "ເລືອກປະເພດທີ່ຕ້ອງການສ້າງ" : "Choose what to create"}
          </Text>

          {([
            {
              icon: "stats-chart-outline" as const,
              titleLo: "ແຜນໂຄຕ້າປະຈຳປີ",
              titleEn: "Annual Quota Plan",
              descLo: "ຂໍໂຄຕ້າການຂຸດຄົ້ນປະຈຳປີ",
              descEn: "Apply for yearly extraction quota",
              color: "#2563eb",
            },
            {
              icon: "diamond-outline" as const,
              titleLo: "ແຜນຈຳໜ່າຍແຮ່ທາດ",
              titleEn: "Mineral Sales Plan",
              descLo: "ແຈ້ງແຜນຈຳໜ່າຍຕະຫຼອດປີ",
              descEn: "Submit mineral sales schedule",
              color: "#0f766e",
            },
            {
              icon: "megaphone-outline" as const,
              titleLo: "ແຈ້ງຈຳໜ່າຍ",
              titleEn: "Sales Notice",
              descLo: "ແຈ້ງການຂາຍແຕ່ລະຄັ້ງ",
              descEn: "Notify each sale event",
              color: "#0891b2",
            },
          ]).map((opt, i) => (
            <Pressable
              key={i}
              onPress={() => {
                if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                closeCreate();
                // TODO: route to the matching create-flow screen once each
                // form exists. For now we close the sheet — the request
                // list will pick up new entries from whatever form is wired.
              }}
              style={({ pressed }) => [
                styles.createOption,
                {
                  borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                  backgroundColor: pressed
                    ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)")
                    : "transparent",
                },
              ]}
            >
              <View style={[styles.createOptionIcon, { backgroundColor: opt.color + "18" }]}>
                <Ionicons name={opt.icon} size={22} color={opt.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.createOptionTitle, { color: colors.text }]}>
                  {lo ? opt.titleLo : opt.titleEn}
                </Text>
                <Text style={[styles.createOptionDesc, { color: colors.textMuted }]}>
                  {lo ? opt.descLo : opt.descEn}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      </Modal>

      <ApproveRejectSheet
        visible={sheetAction !== null && sheetTarget !== null}
        action={sheetAction ?? "approve"}
        itemLabel={sheetTarget ? sheetTarget.ref : ""}
        itemSubtitle={
          sheetTarget
            ? `${sheetTarget.companyName} · ${sheetTarget.volumeTon.toLocaleString()} ${lo ? "ໂຕນ" : "ton"}`
            : undefined
        }
        isSubmitting={approving}
        onConfirm={({ reason }) => {
          const target = sheetTarget;
          const action = sheetAction;
          if (!target || !action) return;
          const approverName =
            [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
            user?.email ||
            "user";
          setApproving(true);
          approveMutation.mutate(
            { id: target.id, action, reason, approverName },
            {
              onSuccess: () => {
                setApproving(false);
                setSheetAction(null);
                setSheetTarget(null);
                setDetailVisible(false);
                setSelectedRequest(null);
                Alert.alert(
                  lo ? "✅ ສຳເລັດ" : "✅ Success",
                  lo
                    ? `${action === "approve" ? "ອະນຸມັດ" : "ປະຕິເສດ"} ${target.ref} ສຳເລັດ`
                    : `${target.ref} ${action === "approve" ? "approved" : "rejected"}`,
                );
              },
              onError: (err: any) => {
                setApproving(false);
                Alert.alert(
                  lo ? "❌ ບໍ່ສຳເລັດ" : "❌ Failed",
                  String(err?.message ?? "Operation failed"),
                );
              },
            },
          );
        }}
        onClose={() => {
          if (approving) return;
          setSheetAction(null);
          setSheetTarget(null);
        }}
      />

      {/* Filter picker sheet — Mineral / Company / Status / Date range */}
      <Modal
        visible={filterSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheet(null)}
      >
        <Pressable style={styles.filterSheetBackdrop} onPress={() => setFilterSheet(null)} />
        <View
          style={[
            styles.filterSheet,
            {
              backgroundColor: isDark ? "#0f172a" : "#ffffff",
              paddingBottom: insets.bottom + webBottom + 24,
            },
          ]}
        >
          <View style={[styles.filterSheetHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }]} />
          <Text style={[styles.filterSheetTitle, { color: colors.text }]}>
            {filterSheet === "mineral"
              ? (lo ? "ເລືອກແຮ່ທາດ" : "Select Mineral")
              : filterSheet === "company"
                ? (lo ? "ເລືອກບໍລິສັດ" : "Select Company")
                : filterSheet === "status"
                  ? (lo ? "ເລືອກສະຖານະ" : "Select Status")
                  : (lo ? "ເລືອກຊ່ວງວັນທີ" : "Select Date Range")}
          </Text>
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {(() => {
              type Opt = { value: string; label: string };
              let current: string;
              let options: Opt[];
              if (filterSheet === "mineral") {
                current = filterMineral;
                options = [
                  { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                  ...mineralOptions.map(m => ({ value: m, label: m })),
                ];
              } else if (filterSheet === "company") {
                current = filterCompany;
                options = [
                  { value: "all", label: lo ? "ທຸກບໍລິສັດ" : "All Companies" },
                  ...companyOptions.map(c => ({ value: c, label: c })),
                ];
              } else if (filterSheet === "status") {
                current = filterStatus;
                options = [
                  { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                  ...(Object.keys(STATUS_CONFIG) as RequestStatus[]).map(s => ({
                    value: s,
                    label: lo ? STATUS_CONFIG[s].labelLo : STATUS_CONFIG[s].labelEn,
                  })),
                ];
              } else {
                current = filterRange;
                options = DATE_RANGES.map(r => ({ value: r.id, label: lo ? r.lo : r.en }));
              }
              return options.map(opt => {
                const selected = current === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptic();
                      if (filterSheet === "mineral") setFilterMineral(opt.value);
                      else if (filterSheet === "company") setFilterCompany(opt.value);
                      else if (filterSheet === "status") setFilterStatus(opt.value as "all" | RequestStatus);
                      else setFilterRange(opt.value as DateRangeId);
                      setFilterSheet(null);
                    }}
                    style={({ pressed }) => [
                      styles.filterSheetRow,
                      {
                        borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                        backgroundColor: selected
                          ? PRIMARY + "12"
                          : pressed
                            ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)")
                            : "transparent",
                      },
                    ]}
                  >
                    <Text style={[styles.filterSheetRowText, { color: selected ? PRIMARY : colors.text }]} numberOfLines={1}>
                      {opt.label}
                    </Text>
                    {selected && <Ionicons name="checkmark" size={18} color={PRIMARY} />}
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

// ─── Detail Sheet Component ───────────────────────────────────────────────────
function DetailSheet({
  req, lo, colors, isDark, aiResult, aiChecking, approving,
  onRunAI, onApprove, onReject, onClose, insets,
}: {
  req: MTSRequest; lo: boolean; colors: any; isDark: boolean;
  aiResult?: { score: number; risk: string; summaryLo: string; summaryEn: string };
  aiChecking: boolean; approving: boolean;
  onRunAI: () => void; onApprove: () => void; onReject: () => void; onClose: () => void;
  insets: any;
}) {
  // Belt-and-suspenders fallbacks (see renderCard) so an unmapped category/status
  // can't crash the detail screen by reading properties off `undefined`.
  const cat = CATEGORY_CONFIG[req.category] ?? CATEGORY_CONFIG.transport;
  const st = STATUS_CONFIG[req.status] ?? STATUS_CONFIG.pending;
  const canApprove = req.status === "pending" || req.status === "paid";
  const blocked = req.category === "transport" && !req.paymentVerified;
  const sheetBg = isDark ? "#1a1b2e" : "#f8f9fc";

  return (
    <View style={[ds.sheet, { backgroundColor: sheetBg, paddingTop: insets.top }]}>
      {/* Header — Back | Title + Ref | More. Flat — relies on the bottom
          border for separation; no drop shadow. */}
      <View style={[ds.sheetHeader, {
        backgroundColor: sheetBg,
        borderBottomColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)",
      }]}>
        {/* Back button */}
        <Pressable onPress={onClose} style={ds.navBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>

        {/* Center: title + ref */}
        <View style={ds.headerCenter}>
          <Text style={[ds.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {lo ? "ລາຍລະອຽດຄຳຮ້ອງ" : "Request Detail"}
          </Text>
          <Text style={[ds.headerRef, { color: colors.textMuted }]} numberOfLines={1}>
            {req.ref}
          </Text>
        </View>

        {/* More button */}
        <Pressable
          style={ds.navBtn}
          hitSlop={8}
          onPress={() => Alert.alert(
            lo ? "ຕົວເລືອກ" : "Options",
            "",
            [
              { text: lo ? "ສຳເນົາເລກທີ" : "Copy Ref", onPress: () => { Clipboard.setStringAsync(req.ref); } },
              { text: lo ? "ແຊ" : "Share", onPress: () => { Share.share({ message: `${req.ref} · ${req.mineralType} · ${req.companyName}` }).catch(() => {}); } },
              { text: lo ? "ລາຍງານ" : "Report", style: "destructive", onPress: () => {} },
              { text: lo ? "ຍົກເລີກ" : "Cancel", style: "cancel" },
            ]
          )}
        >
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
        </Pressable>
      </View>

      {/* Sub-header: category chip + status pill */}
      <View style={[ds.subHeader, { borderBottomColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)" }]}>
        <View style={[ds.catChipSub, { backgroundColor: cat.bg }]}>
          <Ionicons name={cat.icon} size={12} color={cat.color} />
          <Text style={[ds.catChipSubText, { color: cat.color }]}>
            {lo ? cat.labelLo : cat.labelEn}
          </Text>
        </View>
        <View style={[ds.statusPill, { backgroundColor: st.bg }]}>
          <Ionicons name={st.icon} size={13} color={st.color} />
          <Text style={[ds.statusPillText, { color: st.color }]}>
            {lo ? st.labelLo : st.labelEn}
          </Text>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, gap: 16 }} showsVerticalScrollIndicator={false}>
        {/* Company */}
        <InfoSection title={lo ? "ຂໍ້ມູນບໍລິສັດ" : "Company Info"} colors={colors} isDark={isDark}>
          <InfoRow icon="business-outline" label={lo ? "ຊື່ບໍລິສັດ" : "Company"} value={req.companyName} colors={colors} />
          <InfoRow icon="code-slash-outline" label={lo ? "ລະຫັດ" : "Code"} value={req.companyCode} colors={colors} />
          <InfoRow icon="location-outline" label={lo ? "ສະຖານທີ່" : "Location"} value={req.location} colors={colors} />
          <InfoRow icon="calendar-outline" label={lo ? "ໄລຍະ" : "Period"} value={req.period} colors={colors} />
        </InfoSection>

        {/* Mineral */}
        <InfoSection title={lo ? "ຂໍ້ມູນແຮ່ທາດ" : "Mineral Details"} colors={colors} isDark={isDark}>
          <InfoRow icon="diamond-outline" label={lo ? "ປະເພດແຮ່" : "Mineral"} value={req.mineralType} colors={colors} />
          <InfoRow icon="scale-outline" label={lo ? "ບໍລິມາດ" : "Volume"} value={`${req.volumeTon.toLocaleString()} ${lo ? "ໂຕນ" : "ton"}`} colors={colors} />
          <InfoRow icon="receipt-outline" label={lo ? "ວັນຍື່ນ" : "Submitted"} value={req.submittedDate} colors={colors} />
        </InfoSection>

        {/* Payment status for transport */}
        {req.category === "transport" && (
          <View style={[ds.paymentBlock, {
            backgroundColor: req.paymentVerified ? "rgba(5,150,105,0.08)" : "rgba(245,158,11,0.08)",
            borderColor: req.paymentVerified ? "#059669" : "#f59e0b",
          }]}>
            <Ionicons
              name={req.paymentVerified ? "checkmark-circle" : "warning"}
              size={18}
              color={req.paymentVerified ? "#059669" : "#f59e0b"}
            />
            <View style={{ flex: 1 }}>
              <Text style={[ds.paymentTitle, { color: req.paymentVerified ? "#059669" : "#f59e0b" }]}>
                {req.paymentVerified
                  ? (lo ? "ຢືນຢັນການຊຳລະພັນທະແລ້ວ" : "Royalty Payment Verified")
                  : (lo ? "ລໍຖ້າຢືນຢັນການຊຳລະພັນທະ" : "Awaiting Royalty Payment")}
              </Text>
              <Text style={[ds.paymentSub, { color: colors.textMuted }]}>
                {req.paymentVerified
                  ? (lo ? "ໂມດູນຄ່າຊັບພະຍາກອນຢືນຢັນແລ້ວ" : "Confirmed by Royalty Calculation module")
                  : (lo ? "ຕ້ອງຮໍ້ຖ້າໃຫ້ຈ່າຍຄ່າຊັບພະຍາກອນກ່ອນ" : "Must wait for royalty payment before LP approval")}
              </Text>
            </View>
          </View>
        )}

        {/* AI Check */}
        <View style={[ds.aiBlock, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#fff", borderColor: isDark ? "rgba(255,255,255,0.08)" : "#f0f2f8" }]}>
          <View style={ds.aiBlockHeader}>
            <View style={[ds.aiIconBox, { backgroundColor: "rgba(0,53,189,0.1)" }]}>
              <Ionicons name="hardware-chip-outline" size={18} color={PRIMARY} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[ds.aiTitle, { color: colors.text }]}>
                {lo ? "AI ກວດສອບເອກະສານ" : "AI Document Check"}
              </Text>
              <Text style={[ds.aiSub, { color: colors.textMuted }]}>
                {lo ? "ສະແກນຄວາມຖືກຕ້ອງຂໍ້ມູນ" : "Scan data accuracy & compliance"}
              </Text>
            </View>
            {!aiResult && (
              <Pressable
                onPress={onRunAI}
                disabled={aiChecking}
                style={[ds.aiRunBtn, { backgroundColor: PRIMARY + "15", borderColor: PRIMARY + "30" }]}
              >
                {aiChecking
                  ? <ActivityIndicator size={14} color={PRIMARY} />
                  : <><Ionicons name="play-circle-outline" size={14} color={PRIMARY} />
                    <Text style={[ds.aiRunText, { color: PRIMARY }]}>{lo ? "ກວດສອບ" : "Check"}</Text></>
                }
              </Pressable>
            )}
          </View>

          {aiResult && (
            <View style={ds.aiResultBody}>
              <View style={ds.aiScoreRow}>
                <View style={[ds.aiScorePill, {
                  backgroundColor: aiResult.risk === "low" ? "rgba(5,150,105,0.12)" : aiResult.risk === "medium" ? "rgba(245,158,11,0.12)" : "rgba(239,68,68,0.12)"
                }]}>
                  <Text style={[ds.aiScoreNum, {
                    color: aiResult.risk === "low" ? "#059669" : aiResult.risk === "medium" ? "#f59e0b" : "#ef4444"
                  }]}>{aiResult.score}%</Text>
                  <Text style={[ds.aiScoreLabel, {
                    color: aiResult.risk === "low" ? "#059669" : aiResult.risk === "medium" ? "#f59e0b" : "#ef4444"
                  }]}>
                    {aiResult.risk === "low" ? (lo ? "ຄວາມສ່ຽງຕ່ຳ" : "Low Risk")
                      : aiResult.risk === "medium" ? (lo ? "ກາງ" : "Medium")
                        : (lo ? "ສູງ" : "High")}
                  </Text>
                </View>
                <Text style={[ds.aiSummary, { color: colors.textSecondary }]}>
                  {lo ? aiResult.summaryLo : aiResult.summaryEn}
                </Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Actions */}
      {canApprove && (
        <View style={[ds.bottomBar, { borderTopColor: isDark ? "rgba(255,255,255,0.08)" : "#f0f2f8", paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 0) + 16 }]}>
          {blocked && (
            <View style={ds.blockedNote}>
              <Ionicons name="lock-closed-outline" size={13} color="#f59e0b" />
              <Text style={ds.blockedText}>
                {lo ? "ລໍຖ້າຢືນຢັນການຊຳລະກ່ອນ" : "Awaiting payment confirmation first"}
              </Text>
            </View>
          )}
          <View style={ds.btnRow}>
            <Pressable
              onPress={() => onReject()}
              style={[ds.rejectBtn, { borderColor: "#ef4444" + "50" }]}
            >
              <Ionicons name="close-circle-outline" size={16} color="#ef4444" />
              <Text style={[ds.rejectBtnText]}>{lo ? "ປະຕິເສດ" : "Reject"}</Text>
            </Pressable>
            <Pressable
              onPress={onApprove}
              disabled={blocked || approving}
              style={[ds.approveBtn, {
                backgroundColor: blocked ? "#94a3b8" : "#059669",
                flex: 1,
              }]}
            >
              {approving
                ? <ActivityIndicator size={16} color="#fff" />
                : <><Ionicons name="checkmark-circle-outline" size={16} color="#fff" />
                  <Text style={ds.approveBtnText}>
                    {blocked ? (lo ? "ຍັງອະນຸມັດບໍ່ໄດ້" : "Not Yet") : (lo ? "ອະນຸມັດ" : "Approve")}
                  </Text></>
              }
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

function InfoSection({ title, children, colors, isDark }: { title: string; children: React.ReactNode; colors: any; isDark: boolean }) {
  return (
    <View style={[ds.infoSection, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#fff", borderColor: isDark ? "rgba(255,255,255,0.08)" : "#f0f2f8" }]}>
      <Text style={[ds.sectionTitle, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
}

function InfoRow({ icon, label, value, colors }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; colors: any }) {
  return (
    <View style={ds.infoRow}>
      <Ionicons name={icon} size={14} color={colors.textMuted} />
      <Text style={[ds.infoLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[ds.infoValue, { color: colors.text }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  // ── Create FAB + bottom sheet ────────────────────────────────────────
  // Floating "+" button anchored bottom-right, above the tab bar. `bottom`
  // is set inline so it can adapt to web's extra inset.
  createFab: {
    position: "absolute" as const,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 8,
  },
  // Pinned to the bottom of the modal viewport. Without an absolute pin
  // the View flows from the top-left and floats in the middle of the
  // screen — this makes the slide-up land at the bottom edge as expected.
  createSheet: {
    position: "absolute" as const,
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  createSheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center" as const,
    marginBottom: 14,
  },
  createSheetTitle: { fontSize: 17, fontWeight: "800" as const, marginBottom: 4 },
  createSheetSubtitle: { fontSize: 12, marginBottom: 16 },
  createOption: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  createOptionIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  createOptionTitle: { fontSize: 14, fontWeight: "700" as const, marginBottom: 2 },
  createOptionDesc: { fontSize: 11 },

  header: { paddingHorizontal: H_PAD, paddingBottom: 0 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  headerLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 2 },
  titleBadgeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  headerBadge: { backgroundColor: "#ef4444", borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, minWidth: 22, alignItems: "center" },
  headerBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  headerIconBox: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  // Notification badge overlaying the bell icon — sits at top-right and
  // wraps tightly around the count. White border separates it from the
  // surface so it reads cleanly against the icon's background tint.
  headerNotifBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#ef4444",
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  headerNotifBadgeText: { color: "#ffffff", fontSize: 10, fontWeight: "800" },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 14, borderWidth: 1, marginBottom: 12 },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  tabRow: { marginBottom: 12 },
  tabBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  tabText: { fontSize: 12, fontWeight: "600" },
  tabCount: { borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1, minWidth: 18, alignItems: "center" },
  tabCountText: { fontSize: 10, fontWeight: "700" },

  // Data-filter chips row + picker sheet
  filterRow: { marginBottom: 12 },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    maxWidth: 200,
  },
  filterChipText: { fontSize: 12, fontWeight: "700" },
  filterSheetBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.4)" },
  filterSheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  filterSheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  filterSheetTitle: { fontSize: 16, fontWeight: "800", marginBottom: 12 },
  filterSheetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  filterSheetRowText: { fontSize: 14, fontWeight: "700", flex: 1 },

  // Flat request card — drop shadow removed; border + bg contrast handle
  // the visual separation against the gradient page background.
  card: {
    borderRadius: 20, borderWidth: 1, padding: 16, gap: 10,
  },
  cardTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  catChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20 },
  catChipText: { fontSize: 11, fontWeight: "700" },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: "600" },
  cardMid: { gap: 3 },
  refText: { fontSize: 16, fontWeight: "800" },
  companyRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  companyText: { fontSize: 12, fontWeight: "500", flex: 1 },
  infoRow: { flexDirection: "row", gap: 10 },
  infoItem: { flexDirection: "row", alignItems: "center", gap: 3, flex: 1 },
  infoText: { fontSize: 11, fontWeight: "500" },
  divider: { height: 1 },
  actionsRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  aiBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  aiBtnText: { fontSize: 11, fontWeight: "700" },
  quickActions: { flexDirection: "row", gap: 8 },
  quickBtn: { width: 32, height: 32, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  approveBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: "#059669", alignItems: "center", justifyContent: "center" },
  warningBar: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(245,158,11,0.1)", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6 },
  warningText: { fontSize: 11, fontWeight: "500", color: "#f59e0b", flex: 1 },
  emptyState: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 15, fontWeight: "500" },
});

const ds = StyleSheet.create({
  // Full-screen detail surface — no rounded top corners (no parent screen
  // shows behind it); top padding is supplied dynamically via insets.top.
  sheet: { flex: 1 },
  sheetHeader: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, gap: 4,
  },
  navBtn: {
    width: 38, height: 38, borderRadius: 12,
    alignItems: "center", justifyContent: "center",
  },
  headerCenter: { flex: 1, alignItems: "center", paddingHorizontal: 4 },
  headerTitle: { fontSize: 16, fontWeight: "800", letterSpacing: -0.3 },
  headerRef: { fontSize: 11, fontWeight: "600", marginTop: 1 },
  subHeader: {
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1,
  },
  catChipSub: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
  },
  catChipSubText: { fontSize: 12, fontWeight: "700" },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  statusPillText: { fontSize: 11, fontWeight: "700" },
  infoSection: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  sectionTitle: { fontSize: 13, fontWeight: "700", marginBottom: 4 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  infoLabel: { fontSize: 12, fontWeight: "500", width: 90 },
  infoValue: { fontSize: 12, fontWeight: "600", flex: 1, textAlign: "right" },
  paymentBlock: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 14, borderWidth: 1.5, padding: 12 },
  paymentTitle: { fontSize: 13, fontWeight: "700" },
  paymentSub: { fontSize: 11, fontWeight: "400", marginTop: 2 },
  aiBlock: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 12 },
  aiBlockHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  aiIconBox: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  aiTitle: { fontSize: 14, fontWeight: "700" },
  aiSub: { fontSize: 11, fontWeight: "500", marginTop: 2 },
  aiRunBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  aiRunText: { fontSize: 12, fontWeight: "700" },
  aiResultBody: { gap: 8 },
  aiScoreRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  aiScorePill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, alignItems: "center" },
  aiScoreNum: { fontSize: 16, fontWeight: "800" },
  aiScoreLabel: { fontSize: 10, fontWeight: "600" },
  aiSummary: { fontSize: 12, fontWeight: "500", flex: 1 },
  bottomBar: { padding: 16, borderTopWidth: 1, gap: 10 },
  blockedNote: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(245,158,11,0.1)", borderRadius: 10, padding: 10 },
  blockedText: { fontSize: 12, fontWeight: "600", color: "#f59e0b", flex: 1 },
  btnRow: { flexDirection: "row", gap: 10 },
  rejectBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 18, paddingVertical: 13, borderRadius: 14, borderWidth: 1.5 },
  rejectBtnText: { fontSize: 14, fontWeight: "700", color: "#ef4444" },
  approveBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 13, borderRadius: 14 },
  approveBtnText: { fontSize: 14, fontWeight: "800", color: "#fff" },
});

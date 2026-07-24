import React, { useState, useCallback } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Modal,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useQuery } from "@tanstack/react-query";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { GradientBackground } from "@/components/GradientBackground";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import { router } from "expo-router";
import Colors from "@/constants/colors";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;

// Tabs filter by the wallet ledger's real `kind` dimension (topup / payment /
// transfer / refund) — not the old permit/water/waste buckets, which never
// existed on a wallet row so those tabs could only ever show an empty list.
type TabFilter = "all" | "topup" | "payment" | "transfer" | "refund";

// Preset date-range filter (no calendar dep — matches quota-sales pattern).
type DateRange = "all" | "month" | "quarter" | "year" | "30d";

// Status filter values map onto the normalized statuses the cards render.
type StatusFilter = "all" | "paid" | "pending" | "processing" | "failed" | "refunded";

interface Transaction {
  id: string;
  title: string;
  category: TabFilter;
  categoryLabel: string;
  ref: string;
  amount: string;
  rawAmount: number;
  date: string;
  dateMs: number;
  time: string;
  status: string;
  method: string;
  color: string;
  icon: keyof typeof Ionicons.glyphMap;
  description?: string;
}

function TransactionCard({
  tx,
  isDark,
  colors,
  statusColor,
  statusLabel,
  onPress,
}: {
  tx: Transaction;
  isDark: boolean;
  colors: any;
  statusColor: string;
  statusLabel: string;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      onPressIn={() => {
        scale.value = withSpring(0.98);
      }}
      onPressOut={() => {
        scale.value = withSpring(1);
      }}
      onPress={() => {
        if (Platform.OS !== "web")
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
    >
      <Animated.View style={animStyle}>
        <View
          style={[
            s.txCard,
            {
              backgroundColor: isDark
                ? "rgba(255,255,255,0.04)"
                : "rgba(255,255,255,0.7)",
              borderColor: isDark
                ? "rgba(255,255,255,0.06)"
                : "rgba(0,0,0,0.04)",
            },
          ]}
        >
          <View style={[s.txIcon, { backgroundColor: tx.color + "12" }]}>
            <Ionicons name={tx.icon} size={20} color={tx.color} />
          </View>
          <View style={s.txContent}>
            <Text
              style={[s.txTitle, { color: colors.text }]}
              numberOfLines={1}
            >
              {tx.title}
            </Text>
            <View style={s.txMeta}>
              <Text style={[s.txDate, { color: colors.textMuted }]}>
                {tx.date}
              </Text>
              <View
                style={[
                  s.txDot,
                  { backgroundColor: colors.textMuted + "60" },
                ]}
              />
              <Text style={[s.txTime, { color: colors.textMuted }]}>
                {tx.time}
              </Text>
            </View>
          </View>
          <View style={s.txRight}>
            <Text
              style={[
                s.txAmount,
                {
                  color:
                    tx.status === "paid" || tx.status === "refunded"
                      ? "#10b981"
                      : tx.status === "overdue" || tx.status === "failed"
                      ? "#ef4444"
                      : colors.text,
                },
              ]}
            >
              {tx.status === "refunded" ? "+" : "-"}₭{formatNumber(tx.amount)}
            </Text>
            <View
              style={[
                s.txStatusBadge,
                { backgroundColor: statusColor + "14" },
              ]}
            >
              <Text style={[s.txStatusText, { color: statusColor }]}>
                {statusLabel}
              </Text>
            </View>
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

export default function WalletHistoryScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { t, language } = useLanguage();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<TabFilter>("all");
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [filterStatus, setFilterStatus] = useState<StatusFilter>("all");
  const [filterRange, setFilterRange] = useState<DateRange>("all");
  // Which filter picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "status" | "range">(null);

  // Real wallet ledger from /api/wallet/transactions. This is the single source
  // for the headline list (mapped into Transaction shape below).
  const { data: remoteTx } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/wallet/transactions", "?limit=100"],
    enabled: !!user,
    refetchInterval: 30_000,
  });

  const formatCurrency = (n: number) =>
    n.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });

  // /api/wallet/transactions emits status "success" (schema default) for every
  // topup/transfer/payment row — the status/color/label branches below only
  // know "paid" etc., so map the real DB values onto the buckets they expect.
  // Unknown values fall through to "paid" (successful ledger movement) rather
  // than the raw string, which would render an untranslated badge.
  const normalizeWalletStatus = useCallback((raw: unknown): string => {
    const v = String(raw ?? "").toLowerCase();
    switch (v) {
      case "success":
      case "completed":
      case "complete":
      case "paid":
        return "paid";
      case "pending":
        return "pending";
      case "processing":
        return "processing";
      case "failed":
      case "error":
        return "failed";
      case "overdue":
        return "overdue";
      case "refunded":
        return "refunded";
      case "refund_pending":
        return "refund_pending";
      default:
        return "paid";
    }
  }, []);

  const getStatusColor = useCallback((status: string) => {
    switch (status) {
      case "paid":
        return "#10b981";
      case "pending":
        return "#f59e0b";
      case "processing":
        return "#3b82f6";
      case "failed":
      case "overdue":
        return "#ef4444";
      case "refunded":
        return "#10b981";
      case "refund_pending":
        return "#f59e0b";
      default:
        return "#94a3b8";
    }
  }, []);

  const getStatusLabel = useCallback(
    (status: string) => {
      if (status === "paid") return t.payments.paid;
      if (status === "pending") return language === "lo" ? "ລໍຖ້າ" : "Pending";
      if (status === "processing") return t.payments.processing;
      if (status === "failed") return t.payments.failed;
      if (status === "overdue") return t.payments.overdue;
      if (status === "refunded")
        return language === "lo" ? "ຄືນແລ້ວ" : "Refunded";
      if (status === "refund_pending")
        return language === "lo" ? "ລໍຖ້າຄືນ" : "Pending Refund";
      return status;
    },
    [language, t]
  );

  // Headline list is the real wallet ledger from /api/wallet/transactions
  // (mapped into the Transaction shape the cards/tabs/summary expect). When the
  // API has no rows the screen shows the empty-state below.
  const allTransactions: Transaction[] = React.useMemo(() => {
    const rows = Array.isArray(remoteTx) ? remoteTx : (remoteTx?.data ?? []);
    return rows.map((r: any, i: number): Transaction => {
      const kind = String(r.kind ?? r.type ?? "payment");
      const isCredit = kind === "topup" || kind === "transfer_in" || kind === "refund";
      // Collapse the raw kind onto the tab buckets. transfer_in/transfer_out
      // both roll up to the "transfer" tab; anything unrecognised → "payment".
      const category: TabFilter =
        kind === "topup"
          ? "topup"
          : kind === "refund"
          ? "refund"
          : kind === "transfer_in" || kind === "transfer_out" || kind === "transfer"
          ? "transfer"
          : "payment";
      const rawAmount = Number(r.amount ?? 0);
      const d = new Date(r.createdAt ?? r.created_at ?? Date.now());
      const date = `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1)
        .toString()
        .padStart(2, "0")}/${d.getFullYear()}`;
      const time = `${d.getHours().toString().padStart(2, "0")}:${d
        .getMinutes()
        .toString()
        .padStart(2, "0")}`;
      const label =
        r.counterpartyName ?? r.note ?? r.label ?? r.description ?? r.ref ?? "";
      const kindLabel =
        kind === "topup"
          ? language === "lo" ? "ເຕີມເງິນ" : "Top Up"
          : kind === "refund"
          ? language === "lo" ? "ຄືນເງິນ" : "Refund"
          : kind === "transfer_in"
          ? language === "lo" ? "ຮັບໂອນ" : "Transfer In"
          : kind === "transfer_out"
          ? language === "lo" ? "ໂອນອອກ" : "Transfer Out"
          : kind === "payment"
          ? language === "lo" ? "ຊຳລະ" : "Payment"
          : kind;
      const icon: keyof typeof Ionicons.glyphMap =
        kind === "topup"
          ? "gift-outline"
          : kind === "refund"
          ? "arrow-undo-outline"
          : kind === "transfer_in"
          ? "arrow-down-outline"
          : kind === "transfer_out"
          ? "arrow-up-outline"
          : "card-outline";
      return {
        id: String(r.id ?? r.ref ?? i),
        title: label || kindLabel,
        category,
        categoryLabel: kindLabel,
        ref: r.ref ? String(r.ref) : "—",
        amount: formatCurrency(rawAmount),
        rawAmount,
        date,
        dateMs: isNaN(d.getTime()) ? 0 : d.getTime(),
        time,
        status: normalizeWalletStatus(r.status),
        method: r.method ?? r.channel ?? "—",
        color: isCredit ? "#10b981" : PRIMARY,
        icon,
        description: r.description ?? r.note ?? undefined,
      };
    });
  }, [remoteTx, language]);

  const tabs: { key: TabFilter; label: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
    { key: "all", label: language === "lo" ? "ທັງໝົດ" : "All", icon: "layers-outline", color: PRIMARY },
    { key: "payment", label: language === "lo" ? "ຊຳລະ" : "Payments", icon: "card-outline", color: PRIMARY },
    { key: "topup", label: language === "lo" ? "ເຕີມເງິນ" : "Top Up", icon: "gift-outline", color: "#16a34a" },
    { key: "transfer", label: language === "lo" ? "ໂອນເງິນ" : "Transfers", icon: "swap-horizontal-outline", color: "#0891b2" },
    { key: "refund", label: language === "lo" ? "ຄືນເງິນ" : "Refunds", icon: "arrow-undo-outline", color: "#d97706" },
  ];

  // Status picker options — labels reuse the same normalized-status vocabulary
  // the cards render (getStatusLabel), so the chip and the badges stay in sync.
  const statusOptions: { value: StatusFilter; label: string }[] = [
    { value: "all", label: language === "lo" ? "ທັງໝົດ" : "All" },
    { value: "paid", label: getStatusLabel("paid") },
    { value: "pending", label: getStatusLabel("pending") },
    { value: "processing", label: getStatusLabel("processing") },
    { value: "failed", label: getStatusLabel("failed") },
    { value: "refunded", label: getStatusLabel("refunded") },
  ];

  const rangeOptions: { value: DateRange; label: string }[] = [
    { value: "all", label: language === "lo" ? "ທັງໝົດ" : "All time" },
    { value: "month", label: language === "lo" ? "ເດືອນນີ້" : "This month" },
    { value: "quarter", label: language === "lo" ? "ໄຕມາສນີ້" : "This quarter" },
    { value: "year", label: language === "lo" ? "ປີນີ້" : "This year" },
    { value: "30d", label: language === "lo" ? "30 ວັນຜ່ານມາ" : "Last 30 days" },
  ];

  // Inclusive lower bound (ms) for the active preset; null = no date filter.
  const rangeStartMs = React.useMemo((): number | null => {
    if (filterRange === "all") return null;
    const now = new Date();
    if (filterRange === "month") return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    if (filterRange === "quarter") {
      const q = Math.floor(now.getMonth() / 3) * 3;
      return new Date(now.getFullYear(), q, 1).getTime();
    }
    if (filterRange === "year") return new Date(now.getFullYear(), 0, 1).getTime();
    if (filterRange === "30d") return now.getTime() - 30 * 24 * 60 * 60 * 1000;
    return null;
  }, [filterRange]);

  const filteredTransactions = React.useMemo(
    () =>
      allTransactions.filter((tx) => {
        const matchTab = activeTab === "all" || tx.category === activeTab;
        const matchStatus =
          filterStatus === "all" ||
          (filterStatus === "failed"
            ? tx.status === "failed" || tx.status === "overdue"
            : tx.status === filterStatus);
        // Guard against unparseable dates (dateMs === 0): only exclude them when
        // an actual range is active.
        const matchRange =
          rangeStartMs === null || (tx.dateMs > 0 && tx.dateMs >= rangeStartMs);
        return matchTab && matchStatus && matchRange;
      }),
    [allTransactions, activeTab, filterStatus, rangeStartMs]
  );

  const totalFiltered = filteredTransactions.reduce(
    (sum, tx) => sum + tx.rawAmount,
    0
  );

  const countByStatus = {
    paid: filteredTransactions.filter((tx) => tx.status === "paid").length,
    processing: filteredTransactions.filter((tx) => tx.status === "processing").length,
    overdue: filteredTransactions.filter((tx) => tx.status === "overdue" || tx.status === "failed").length,
  };

  const groupedByDate: Record<string, Transaction[]> = {};
  filteredTransactions.forEach((tx) => {
    const parts = tx.date.split("/");
    const monthLabel =
      language === "lo"
        ? getLaoMonth(parseInt(parts[1])) + " " + parts[2]
        : getEnMonth(parseInt(parts[1])) + " " + parts[2];
    if (!groupedByDate[monthLabel]) {
      groupedByDate[monthLabel] = [];
    }
    groupedByDate[monthLabel].push(tx);
  });

  function getLaoMonth(m: number): string {
    const months = [
      "",
      "ມັງກອນ",
      "ກຸມພາ",
      "ມີນາ",
      "ເມສາ",
      "ພຶດສະພາ",
      "ມິຖຸນາ",
      "ກໍລະກົດ",
      "ສິງຫາ",
      "ກັນຍາ",
      "ຕຸລາ",
      "ພະຈິກ",
      "ທັນວາ",
    ];
    return months[m] || "";
  }

  function getEnMonth(m: number): string {
    const months = [
      "",
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];
    return months[m] || "";
  }

  const showDetail = (tx: Transaction) => {
    setSelectedTx(tx);
    setDetailVisible(true);
  };

  const hideDetail = () => {
    setDetailVisible(false);
    setTimeout(() => setSelectedTx(null), 300);
  };

  return (
    <GradientBackground>
      <View style={[s.header, { paddingTop: insets.top + webTopInset + 8 }]}>
        <Pressable
          style={[
            s.backBtn,
            {
              backgroundColor: isDark
                ? "rgba(255,255,255,0.08)"
                : "rgba(0,0,0,0.05)",
            },
          ]}
          onPress={() => router.back()}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[s.headerTitle, { color: colors.text }]}>
          {language === "lo" ? "ປະຫວັດການຈ່າຍ" : "Payment History"}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.tabRow}
        contentContainerStyle={[s.tabScroll, { flexDirection: "row" }]}
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[
                s.tabChip,
                {
                  backgroundColor: isActive
                    ? tab.color
                    : isDark
                    ? "rgba(255,255,255,0.06)"
                    : "rgba(255,255,255,0.65)",
                  borderColor: isActive
                    ? tab.color
                    : isDark
                    ? "rgba(255,255,255,0.08)"
                    : "rgba(0,0,0,0.06)",
                },
              ]}
              onPress={() => {
                if (Platform.OS !== "web")
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setActiveTab(tab.key);
              }}
            >
              <Ionicons
                name={isActive ? (tab.icon.replace("-outline", "") as keyof typeof Ionicons.glyphMap) : tab.icon}
                size={16}
                color={isActive ? "#fff" : isDark ? "rgba(255,255,255,0.5)" : tab.color}
              />
              <Text
                style={[
                  s.tabLabel,
                  {
                    color: isActive
                      ? "#fff"
                      : isDark
                      ? "rgba(255,255,255,0.6)"
                      : colors.textSecondary,
                  },
                ]}
              >
                {tab.label}
              </Text>
              {isActive && activeTab !== "all" && (
                <View style={s.tabCount}>
                  <Text style={s.tabCountText}>
                    {filteredTransactions.length}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Data-filter chips — Status + Date range */}
      <View style={s.filterRow}>
        <Pressable
          onPress={() => {
            if (Platform.OS !== "web")
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setFilterSheet("status");
          }}
          style={({ pressed }) => [
            s.filterChip,
            filterStatus !== "all"
              ? { backgroundColor: PRIMARY + "15", borderColor: PRIMARY }
              : {
                  backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.7)",
                  borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                },
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Ionicons
            name="shield-checkmark-outline"
            size={13}
            color={filterStatus !== "all" ? PRIMARY : colors.textMuted}
          />
          <Text
            style={[s.filterChipText, { color: filterStatus !== "all" ? PRIMARY : colors.text }]}
            numberOfLines={1}
          >
            {filterStatus === "all"
              ? language === "lo" ? "ສະຖານະ" : "Status"
              : getStatusLabel(filterStatus)}
          </Text>
          <Ionicons
            name="chevron-down"
            size={12}
            color={filterStatus !== "all" ? PRIMARY : colors.textMuted}
          />
        </Pressable>
        <Pressable
          onPress={() => {
            if (Platform.OS !== "web")
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setFilterSheet("range");
          }}
          style={({ pressed }) => [
            s.filterChip,
            filterRange !== "all"
              ? { backgroundColor: PRIMARY + "15", borderColor: PRIMARY }
              : {
                  backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.7)",
                  borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                },
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Ionicons
            name="calendar-outline"
            size={13}
            color={filterRange !== "all" ? PRIMARY : colors.textMuted}
          />
          <Text
            style={[s.filterChipText, { color: filterRange !== "all" ? PRIMARY : colors.text }]}
            numberOfLines={1}
          >
            {filterRange === "all"
              ? language === "lo" ? "ຊ່ວງວັນທີ" : "Date range"
              : (rangeOptions.find((o) => o.value === filterRange)?.label ?? "")}
          </Text>
          <Ionicons
            name="chevron-down"
            size={12}
            color={filterRange !== "all" ? PRIMARY : colors.textMuted}
          />
        </Pressable>
        {(filterStatus !== "all" || filterRange !== "all") && (
          <Pressable
            onPress={() => {
              if (Platform.OS !== "web")
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setFilterStatus("all");
              setFilterRange("all");
            }}
            style={({ pressed }) => [
              s.filterClearBtn,
              {
                backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.7)",
                borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                opacity: pressed ? 0.7 : 1,
              },
            ]}
            hitSlop={8}
          >
            <Ionicons name="close" size={15} color={colors.textMuted} />
          </Pressable>
        )}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.summaryRow}>
          <View
            style={[
              s.summaryCard,
              {
                backgroundColor: isDark
                  ? "rgba(255,255,255,0.04)"
                  : "rgba(255,255,255,0.7)",
                borderColor: isDark
                  ? "rgba(255,255,255,0.06)"
                  : "rgba(0,0,0,0.04)",
              },
            ]}
          >
            <Text style={[s.summaryLabel, { color: colors.textMuted }]}>
              {language === "lo" ? "ຍອດລວມ" : "Total"}
            </Text>
            <Text style={[s.summaryValue, { color: colors.text }]}>
              ₭{formatCurrency(totalFiltered)}
            </Text>
          </View>
          <View style={s.summaryStats}>
            <View style={s.statItem}>
              <View style={[s.statDot, { backgroundColor: "#10b981" }]} />
              <Text style={[s.statText, { color: colors.textSecondary }]}>
                {countByStatus.paid} {language === "lo" ? "ສຳເລັດ" : "Paid"}
              </Text>
            </View>
            {countByStatus.processing > 0 && (
              <View style={s.statItem}>
                <View style={[s.statDot, { backgroundColor: "#3b82f6" }]} />
                <Text style={[s.statText, { color: colors.textSecondary }]}>
                  {countByStatus.processing}{" "}
                  {language === "lo" ? "ກຳລັງ" : "Processing"}
                </Text>
              </View>
            )}
            {countByStatus.overdue > 0 && (
              <View style={s.statItem}>
                <View style={[s.statDot, { backgroundColor: "#ef4444" }]} />
                <Text style={[s.statText, { color: colors.textSecondary }]}>
                  {countByStatus.overdue}{" "}
                  {language === "lo" ? "ຄ້າງ" : "Overdue"}
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={{ paddingHorizontal: 20 }}>
          {Object.entries(groupedByDate).map(([dateLabel, txs]) => (
            <View key={dateLabel}>
              <View style={s.dateHeader}>
                <View
                  style={[
                    s.dateLine,
                    {
                      backgroundColor: isDark
                        ? "rgba(255,255,255,0.06)"
                        : "rgba(0,0,0,0.06)",
                    },
                  ]}
                />
                <Text
                  style={[s.dateLabel, { color: colors.textSecondary }]}
                >
                  {dateLabel}
                </Text>
                <View
                  style={[
                    s.dateLine,
                    {
                      backgroundColor: isDark
                        ? "rgba(255,255,255,0.06)"
                        : "rgba(0,0,0,0.06)",
                    },
                  ]}
                />
              </View>
              {txs.map((tx) => (
                <TransactionCard
                  key={tx.id}
                  tx={tx}
                  isDark={isDark}
                  colors={colors}
                  statusColor={getStatusColor(tx.status)}
                  statusLabel={getStatusLabel(tx.status)}
                  onPress={() => showDetail(tx)}
                />
              ))}
            </View>
          ))}
        </View>

        {filteredTransactions.length === 0 && (
          <View style={s.emptyState}>
            <Ionicons
              name="receipt-outline"
              size={48}
              color={colors.textMuted}
            />
            <Text style={[s.emptyText, { color: colors.textMuted }]}>
              {language === "lo"
                ? "ບໍ່ພົບທຸລະກຳ"
                : "No transactions found"}
            </Text>
          </View>
        )}
      </ScrollView>

      <Modal
        visible={detailVisible}
        transparent
        animationType="slide"
        onRequestClose={hideDetail}
      >
        <View style={s.modalOverlay}>
          <Pressable style={s.modalDismiss} onPress={hideDetail} />
          <View
            style={[
              s.modalContent,
              {
                backgroundColor: colors.modalBg,
                borderColor: colors.modalBorder,
                paddingBottom: insets.bottom + 20,
              },
            ]}
          >
            <View style={s.modalHandle}>
              <View
                style={[
                  s.modalHandleBar,
                  {
                    backgroundColor: isDark
                      ? "rgba(255,255,255,0.15)"
                      : "rgba(0,0,0,0.12)",
                  },
                ]}
              />
            </View>

            {selectedTx && (
              <View style={s.modalBody}>
                <View style={s.modalTopRow}>
                  <View
                    style={[
                      s.modalIcon,
                      { backgroundColor: selectedTx.color + "14" },
                    ]}
                  >
                    <Ionicons
                      name={selectedTx.icon}
                      size={28}
                      color={selectedTx.color}
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 14 }}>
                    <Text
                      style={[s.modalTitle, { color: colors.text }]}
                      numberOfLines={2}
                    >
                      {selectedTx.title}
                    </Text>
                    <Text
                      style={[
                        s.modalCategory,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {selectedTx.categoryLabel}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    s.modalAmountCard,
                    {
                      backgroundColor:
                        selectedTx.status === "paid"
                          ? "#10b98110"
                          : selectedTx.status === "overdue"
                          ? "#ef444410"
                          : isDark
                          ? "rgba(255,255,255,0.04)"
                          : "rgba(0,0,0,0.02)",
                      borderColor:
                        selectedTx.status === "paid"
                          ? "#10b98120"
                          : selectedTx.status === "overdue"
                          ? "#ef444420"
                          : isDark
                          ? "rgba(255,255,255,0.06)"
                          : "rgba(0,0,0,0.04)",
                    },
                  ]}
                >
                  <Text
                    style={[
                      s.modalAmountLabel,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {language === "lo" ? "ຈຳນວນເງິນ" : "Amount"}
                  </Text>
                  <Text
                    style={[
                      s.modalAmountValue,
                      {
                        color:
                          selectedTx.status === "paid"
                            ? "#10b981"
                            : selectedTx.status === "overdue"
                            ? "#ef4444"
                            : colors.text,
                      },
                    ]}
                  >
                    ₭ {selectedTx.amount}
                  </Text>
                </View>

                <View style={s.modalDetails}>
                  <DetailRow
                    label={language === "lo" ? "ເລກອ້າງອີງ" : "Reference"}
                    value={selectedTx.ref}
                    colors={colors}
                    isDark={isDark}
                    icon="document-text-outline"
                  />
                  <DetailRow
                    label={language === "lo" ? "ວັນທີ" : "Date"}
                    value={selectedTx.date}
                    colors={colors}
                    isDark={isDark}
                    icon="calendar-outline"
                  />
                  <DetailRow
                    label={language === "lo" ? "ເວລາ" : "Time"}
                    value={selectedTx.time}
                    colors={colors}
                    isDark={isDark}
                    icon="time-outline"
                  />
                  <DetailRow
                    label={language === "lo" ? "ວິທີຊຳລະ" : "Payment Method"}
                    value={selectedTx.method}
                    colors={colors}
                    isDark={isDark}
                    icon="card-outline"
                  />
                  <DetailRow
                    label={language === "lo" ? "ສະຖານະ" : "Status"}
                    value={getStatusLabel(selectedTx.status)}
                    colors={colors}
                    isDark={isDark}
                    icon="checkmark-circle-outline"
                    valueColor={getStatusColor(selectedTx.status)}
                  />
                </View>

                {selectedTx.description && (
                  <View
                    style={[
                      s.modalDescCard,
                      {
                        backgroundColor: isDark
                          ? "rgba(255,255,255,0.03)"
                          : "rgba(0,0,0,0.02)",
                        borderColor: isDark
                          ? "rgba(255,255,255,0.06)"
                          : "rgba(0,0,0,0.04)",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        s.modalDescLabel,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {language === "lo" ? "ລາຍລະອຽດ" : "Description"}
                    </Text>
                    <Text
                      style={[s.modalDescText, { color: colors.text }]}
                    >
                      {selectedTx.description}
                    </Text>
                  </View>
                )}

                <Pressable
                  style={[s.modalCloseBtn, { backgroundColor: PRIMARY }]}
                  onPress={hideDetail}
                >
                  <Ionicons name="close" size={20} color="#fff" />
                  <Text style={s.modalCloseBtnText}>
                    {language === "lo" ? "ປິດ" : "Close"}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Filter picker sheet — Status / Date range */}
      <Modal
        visible={filterSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheet(null)}
      >
        <View style={s.modalOverlay}>
          <Pressable style={s.modalDismiss} onPress={() => setFilterSheet(null)} />
          <View
            style={[
              s.sheet,
              {
                backgroundColor: colors.modalBg,
                borderColor: colors.modalBorder,
                paddingBottom: insets.bottom + 20,
              },
            ]}
          >
            <View style={s.modalHandle}>
              <View
                style={[
                  s.modalHandleBar,
                  {
                    backgroundColor: isDark
                      ? "rgba(255,255,255,0.15)"
                      : "rgba(0,0,0,0.12)",
                  },
                ]}
              />
            </View>
            <Text style={[s.sheetTitle, { color: colors.text }]}>
              {filterSheet === "status"
                ? language === "lo" ? "ເລືອກສະຖານະ" : "Select Status"
                : language === "lo" ? "ເລືອກຊ່ວງວັນທີ" : "Select Date Range"}
            </Text>
            <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
              {(filterSheet === "status" ? statusOptions : rangeOptions).map((opt) => {
                const selected =
                  filterSheet === "status"
                    ? filterStatus === opt.value
                    : filterRange === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      if (Platform.OS !== "web")
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      if (filterSheet === "status")
                        setFilterStatus(opt.value as StatusFilter);
                      else setFilterRange(opt.value as DateRange);
                      setFilterSheet(null);
                    }}
                    style={({ pressed }) => [
                      s.sheetRow,
                      {
                        borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                        backgroundColor: selected
                          ? PRIMARY + "12"
                          : pressed
                          ? isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)"
                          : "transparent",
                      },
                    ]}
                  >
                    <Text style={[s.sheetRowText, { color: selected ? PRIMARY : colors.text }]}>
                      {opt.label}
                    </Text>
                    {selected && <Ionicons name="checkmark" size={18} color={PRIMARY} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </GradientBackground>
  );
}

function DetailRow({
  label,
  value,
  colors,
  isDark,
  icon,
  valueColor,
}: {
  label: string;
  value: string;
  colors: any;
  isDark: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  valueColor?: string;
}) {
  return (
    <View
      style={[
        s.detailRow,
        {
          borderBottomColor: isDark
            ? "rgba(255,255,255,0.04)"
            : "rgba(0,0,0,0.04)",
        },
      ]}
    >
      <View style={s.detailRowLeft}>
        <Ionicons
          name={icon}
          size={16}
          color={colors.textMuted}
          style={{ marginRight: 8 }}
        />
        <Text style={[s.detailLabel, { color: colors.textSecondary }]}>
          {label}
        </Text>
      </View>
      <Text
        style={[
          s.detailValue,
          { color: valueColor || colors.text },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 8,
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: "700" as const,
    textAlign: "center",
  },

  tabRow: { flexGrow: 0, marginBottom: 12 },
  tabScroll: {
    paddingHorizontal: 20,
    gap: 8,
  },
  tabChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: "600" as const,
  },
  tabCount: {
    backgroundColor: "rgba(255,255,255,0.3)",
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 10,
    marginLeft: 2,
  },
  tabCountText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700" as const,
  },

  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
  },
  filterChipText: { fontSize: 12, fontWeight: "600" as const },
  filterClearBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: "85%",
    paddingHorizontal: 20,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: "700" as const,
    marginBottom: 12,
  },
  sheetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  sheetRowText: { fontSize: 14, fontWeight: "600" as const },

  summaryRow: {
    paddingHorizontal: 20,
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  summaryCard: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  summaryLabel: { fontSize: 11, fontWeight: "500" as const, marginBottom: 2 },
  summaryValue: { fontSize: 20, fontWeight: "700" as const, letterSpacing: -0.3 },
  summaryStats: {
    flex: 1,
    gap: 6,
  },
  statItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  statDot: { width: 8, height: 8, borderRadius: 4 },
  statText: { fontSize: 12, fontWeight: "500" as const },

  dateHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    marginBottom: 10,
    gap: 10,
  },
  dateLine: { flex: 1, height: 1 },
  dateLabel: { fontSize: 12, fontWeight: "600" as const },

  txCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 8,
    gap: 12,
  },
  txIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  txContent: { flex: 1, gap: 3 },
  txTitle: { fontSize: 14, fontWeight: "600" as const },
  txMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  txDate: { fontSize: 11 },
  txDot: { width: 3, height: 3, borderRadius: 1.5 },
  txTime: { fontSize: 11 },
  txRight: { alignItems: "flex-end" as const, gap: 4 },
  txAmount: { fontSize: 14, fontWeight: "700" as const },
  txStatusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  txStatusText: { fontSize: 10, fontWeight: "600" as const },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    marginTop: 20,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700" as const },

  walletListCard: { padding: 0, overflow: "hidden" as const },
  walletItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  walletItemIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  walletItemTitle: { fontSize: 14, fontWeight: "600" as const },
  walletItemSub: { fontSize: 11, marginTop: 2 },
  walletItemAmount: { fontSize: 14, fontWeight: "700" as const },

  emptyState: {
    alignItems: "center" as const,
    paddingTop: 60,
    gap: 12,
  },
  emptyText: { fontSize: 14 },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalDismiss: { flex: 1 },
  modalContent: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: "85%",
  },
  modalHandle: { alignItems: "center", paddingTop: 12, paddingBottom: 8 },
  modalHandleBar: { width: 40, height: 4, borderRadius: 2 },
  modalBody: { paddingHorizontal: 24, paddingBottom: 8 },
  modalTopRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  modalIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: { fontSize: 18, fontWeight: "700" as const },
  modalCategory: { fontSize: 13, marginTop: 2 },
  modalAmountCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20,
    alignItems: "center",
  },
  modalAmountLabel: { fontSize: 12, fontWeight: "500" as const, marginBottom: 4 },
  modalAmountValue: { fontSize: 28, fontWeight: "700" as const },
  modalDetails: { marginBottom: 16 },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 13,
    borderBottomWidth: 1,
  },
  detailRowLeft: { flexDirection: "row", alignItems: "center" },
  detailLabel: { fontSize: 13, fontWeight: "500" as const },
  detailValue: { fontSize: 14, fontWeight: "600" as const },
  modalDescCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 20,
  },
  modalDescLabel: { fontSize: 12, fontWeight: "500" as const, marginBottom: 6 },
  modalDescText: { fontSize: 13, lineHeight: 20 },
  modalCloseBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
  },
  modalCloseBtnText: { color: "#fff", fontSize: 15, fontWeight: "600" as const },
});

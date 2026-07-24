import React, { useMemo, useState, useCallback } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import Colors from "@/constants/colors";
import { useApproveMutation, type ApprovalDomain } from "@/lib/use-approve-mutation";
import {
  approvalDocTypeForDomain,
  requiresOtpApproval,
} from "@/lib/approval-otp";
import {
  usePendingPermits,
  usePendingCalculations,
  usePendingQuotas,
  usePendingMovementRequests,
  usePendingRegistrations,
  usePendingVerifications,
  usePendingSalesDeclarations,
  usePendingProductionPlans,
  type ApprovalItem,
} from "@/lib/use-pending-approvals";
import { ApproveRejectSheet, type SheetAction } from "@/components/ApproveRejectSheet";
import { ApprovalOtpSheet } from "@/components/approval/ApprovalOtpSheet";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const H_PAD = 20;

type TabId = ApprovalDomain;

const TABS: {
  id: TabId;
  lo: string;
  en: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}[] = [
  // Ordered by the MTS workflow: onboarding gate → plan/quota → sales → calc →
  // movement → permit. The onboarding pair (registration/verification) is first
  // because it blocks everything downstream.
  { id: "registration", lo: "ລົງທະບຽນ", en: "Registration", icon: "person-add", color: "#0ea5e9" },
  { id: "verification", lo: "ຢືນຢັນທຸລະກິດ", en: "Verification", icon: "shield-checkmark", color: "#14b8a6" },
  { id: "production-plan", lo: "ແຜນຂຸດຄົ້ນ", en: "Mining Plans", icon: "construct", color: "#f59e0b" },
  { id: "quota", lo: "ໂຄວຕ້າ", en: "Quotas", icon: "pie-chart", color: "#059669" },
  { id: "sales-declaration", lo: "ແຈ້ງຈຳໜ່າຍ", en: "Sales Decl.", icon: "cash", color: "#0891b2" },
  { id: "calculation", lo: "ການຄິດໄລ່", en: "Calculations", icon: "calculator", color: "#0f766e" },
  { id: "movement-request", lo: "ການເຄື່ອນຍ້າຍ", en: "Movements", icon: "swap-horizontal", color: "#d97706" },
  { id: "permit", lo: "ໃບອະນຸຍາດ", en: "Permits", icon: "document-text", color: "#2563eb" },
];

const APPROVAL_LIST_QUERY_KEYS: Record<TabId, readonly string[]> = {
  permit: ["/api/permits"],
  calculation: ["/api/calculations"],
  quota: ["/api/quota-plans"],
  "movement-request": ["/api/movement-requests"],
  registration: ["/api/admin/regis-requests"],
  verification: ["/api/admin/company-verifications"],
  "sales-declaration": ["/api/production/sales-declarations/rows"],
  "production-plan": ["/api/production/plans"],
};

const APPROVAL_RELATED_QUERY_KEYS: readonly (readonly string[])[] = [
  ...Object.values(APPROVAL_LIST_QUERY_KEYS),
  ["/api/production/sales-declarations"],
  ["/api/dashboard-v2/summary"],
];

function rowMatchesApprovalItem(row: any, item: ApprovalItem): boolean {
  const itemId = String(item.id ?? "");
  const itemRef = String(item.ref ?? "");
  const rowCandidates = [
    row?.id,
    row?.document_number,
    row?.documentNumber,
    row?.certNo,
    row?.agreementNo,
    row?.certNumber,
    row?.cert_number,
    row?.trackId,
    row?.track_id,
    row?.shipmentId,
  ].map((value) => String(value ?? ""));
  return rowCandidates.some((value) => value && (value === itemId || value === itemRef));
}

function pruneRawApprovalList(raw: any, item: ApprovalItem): any {
  const pruneRows = (rows: any[]) => rows.filter((row) => !rowMatchesApprovalItem(row, item));
  if (Array.isArray(raw)) return pruneRows(raw);
  if (!raw || typeof raw !== "object") return raw;
  if (Array.isArray(raw.data)) return { ...raw, data: pruneRows(raw.data) };
  if (Array.isArray(raw.items)) return { ...raw, items: pruneRows(raw.items) };
  return raw;
}

function pruneApprovalItemFromCachedList(
  queryClient: QueryClient,
  item: ApprovalItem,
) {
  const queryKey = APPROVAL_LIST_QUERY_KEYS[item.domain];
  if (!queryKey) return;
  queryClient.setQueryData(queryKey, (raw: any) => pruneRawApprovalList(raw, item));
}

function invalidateApprovalQueries(queryClient: QueryClient) {
  return Promise.all(
    APPROVAL_RELATED_QUERY_KEYS.map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );
}

export default function ApprovalInbox() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { user } = useAuth();
  const lo = language === "lo";
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<TabId>("registration");
  const [sheetAction, setSheetAction] = useState<SheetAction | null>(null);
  const [sheetTarget, setSheetTarget] = useState<ApprovalItem | null>(null);
  const [otpTarget, setOtpTarget] = useState<ApprovalItem | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Each domain has its own list + auto-refresh interval. Counts on tabs come
  // straight from the cached lists — no extra request.
  const permits = usePendingPermits();
  const calculations = usePendingCalculations();
  const quotas = usePendingQuotas();
  const movements = usePendingMovementRequests();
  const registrations = usePendingRegistrations();
  const verifications = usePendingVerifications();
  const salesDeclarations = usePendingSalesDeclarations();
  const productionPlans = usePendingProductionPlans();

  const lists: Record<TabId, ReturnType<typeof usePendingPermits>> = {
    permit: permits,
    calculation: calculations,
    quota: quotas,
    "movement-request": movements,
    registration: registrations,
    verification: verifications,
    "sales-declaration": salesDeclarations,
    "production-plan": productionPlans,
  };

  const counts: Record<TabId, number> = {
    permit: permits.data?.length ?? 0,
    calculation: calculations.data?.length ?? 0,
    quota: quotas.data?.length ?? 0,
    "movement-request": movements.data?.length ?? 0,
    registration: registrations.data?.length ?? 0,
    verification: verifications.data?.length ?? 0,
    "sales-declaration": salesDeclarations.data?.length ?? 0,
    "production-plan": productionPlans.data?.length ?? 0,
  };

  const activeList = lists[activeTab];
  const activeData: ApprovalItem[] = activeList.data ?? [];
  const listBottomPad = Math.max(132, insets.bottom + (Platform.OS === "web" ? 132 : 128));

  // Useable single-domain mutation, swapped as the user changes tabs.
  const mutation = useApproveMutation(activeTab);

  const haptic = useCallback(() => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const openSheet = useCallback(
    (item: ApprovalItem, action: SheetAction) => {
      haptic();
      if (action === "approve" && requiresOtpApproval(item.domain)) {
        setSheetAction(null);
        setSheetTarget(null);
        setOtpTarget(item);
        return;
      }
      setSheetTarget(item);
      setSheetAction(action);
    },
    [haptic],
  );

  const closeSheet = useCallback(() => {
    if (mutation.isPending) return;
    setSheetAction(null);
    setSheetTarget(null);
  }, [mutation.isPending]);

  const closeOtpSheet = useCallback(() => {
    setOtpTarget(null);
  }, []);

  const handleOtpApproved = useCallback(
    (_updatedDoc: any) => {
      const target = otpTarget;
      setOtpTarget(null);
      if (target) pruneApprovalItemFromCachedList(qc, target);
      void invalidateApprovalQueries(qc);
    },
    [otpTarget, qc],
  );

  const handleConfirm = useCallback(
    ({ reason }: { reason: string }) => {
      const target = sheetTarget;
      const action = sheetAction;
      if (!target || !action) return;
      const approverName =
        [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
        user?.email ||
        "admin";
      mutation.mutate(
        { id: target.id, action, reason, approverName },
        {
          onSuccess: () => {
            setSheetAction(null);
            setSheetTarget(null);
            Alert.alert(
              lo ? "✅ ສຳເລັດ" : "✅ Success",
              lo
                ? `${action === "approve" ? "ອະນຸມັດ" : "ປະຕິເສດ"} ${target.ref} ສຳເລັດ`
                : `${target.ref} ${action === "approve" ? "approved" : "rejected"} successfully`,
            );
          },
          onError: (err: any) => {
            Alert.alert(
              lo ? "❌ ບໍ່ສຳເລັດ" : "❌ Failed",
              String(err?.message ?? "Operation failed"),
            );
          },
        },
      );
    },
    [sheetTarget, sheetAction, mutation, user, lo],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await invalidateApprovalQueries(qc);
    setRefreshing(false);
  }, [qc]);

  const cardBg = isDark ? "rgba(255,255,255,0.06)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "#e5e7eb";

  const renderItem = useCallback(
    ({ item }: { item: ApprovalItem }) => {
      const cfg = TABS.find((t) => t.id === item.domain)!;
      return (
        <View style={[st.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={st.cardTop}>
            <View style={[st.tag, { backgroundColor: cfg.color + "1a" }]}>
              <Ionicons name={cfg.icon} size={11} color={cfg.color} />
              <Text style={[st.tagText, { color: cfg.color }]}>
                {lo ? cfg.lo : cfg.en}
              </Text>
            </View>
            <Text style={[st.ref, { color: colors.textMuted }]}>{item.ref}</Text>
          </View>
          <Text style={[st.company, { color: colors.text }]} numberOfLines={1}>
            {item.company || (lo ? "ບໍ່ມີຊື່" : "Unnamed")}
          </Text>
          <View style={st.metaRow}>
            <View style={st.metaItem}>
              <Ionicons name="diamond-outline" size={11} color={colors.textMuted} />
              <Text style={[st.metaText, { color: colors.textMuted }]} numberOfLines={1}>
                {item.subject || "—"}
              </Text>
            </View>
            {item.amountText ? (
              <View style={st.metaItem}>
                <Ionicons name="scale-outline" size={11} color={colors.textMuted} />
                <Text style={[st.metaText, { color: colors.textMuted }]}>
                  {item.amountText}
                </Text>
              </View>
            ) : null}
          </View>
          <View style={[st.divider, { backgroundColor: cardBorder }]} />
          <View style={st.actions}>
            <Pressable
              style={[st.btn, st.btnReject, { backgroundColor: isDark ? "rgba(220,38,38,0.12)" : "#fef2f2" }]}
              onPress={() => openSheet(item, "reject")}
            >
              <Ionicons name="close" size={14} color="#dc2626" />
              <Text style={[st.btnText, { color: "#dc2626" }]}>
                {lo ? "ປະຕິເສດ" : "Reject"}
              </Text>
            </Pressable>
            <Pressable
              style={[st.btn, st.btnApprove]}
              onPress={() => openSheet(item, "approve")}
            >
              <Ionicons name="checkmark" size={14} color="#fff" />
              <Text style={[st.btnText, { color: "#fff", fontWeight: "700" }]}>
                {lo ? "ອະນຸມັດ" : "Approve"}
              </Text>
            </Pressable>
          </View>
        </View>
      );
    },
    [colors, isDark, cardBg, cardBorder, lo, openSheet],
  );

  return (
    <GradientBackground>
      <View style={[st.header, { paddingTop: insets.top + 12 }]}>
        <Text style={[st.headerLabel, { color: colors.headerLabel }]}>
          {lo ? "ການຈັດການອະນຸມັດ" : "APPROVAL MANAGEMENT"}
        </Text>
        <Text style={[st.headerTitle, { color: colors.text }]}>
          {lo ? "ກ່ອງເຂົ້າ" : "Inbox"}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={st.tabScroll}
        contentContainerStyle={st.tabScrollContent}
      >
        {TABS.map((t) => {
          const active = t.id === activeTab;
          const count = counts[t.id];
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                setActiveTab(t.id);
                haptic();
              }}
              style={({ pressed }) => [
                st.tabChip,
                active
                  ? {
                      backgroundColor: t.color,
                      shadowColor: t.color,
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.3,
                      shadowRadius: 8,
                      elevation: 4,
                    }
                  : {
                      backgroundColor: isDark ? t.color + "14" : t.color + "0f",
                      borderWidth: 1,
                      borderColor: isDark ? t.color + "33" : t.color + "26",
                    },
                pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
              ]}
            >
              <View
                style={[
                  st.tabIconWrap,
                  {
                    backgroundColor: active
                      ? "rgba(255,255,255,0.22)"
                      : isDark
                        ? t.color + "26"
                        : t.color + "1a",
                  },
                ]}
              >
                <Ionicons name={t.icon} size={16} color={active ? "#fff" : t.color} />
              </View>
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[
                  st.tabChipText,
                  {
                    color: active ? "#fff" : colors.text,
                    fontWeight: active ? "700" : "600",
                    flexShrink: 1,
                  },
                ]}
              >
                {lo ? t.lo : t.en}
              </Text>
              {count > 0 && (
                <View
                  style={[
                    st.tabBadge,
                    {
                      backgroundColor: active ? "#ffffff" : t.color,
                    },
                  ]}
                >
                  <Text
                    style={[
                      st.tabBadgeText,
                      { color: active ? t.color : "#ffffff" },
                    ]}
                  >
                    {formatNumber(count)}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      {activeList.isLoading && !activeList.data ? (
        <View style={st.loadingWrap}>
          <ActivityIndicator size="large" color={PRIMARY} />
        </View>
      ) : activeData.length === 0 ? (
        <ScrollView
          contentContainerStyle={st.emptyWrap}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        >
          <GlassCard style={st.emptyCard}>
            <Ionicons name="checkmark-done-circle-outline" size={56} color={colors.textMuted} />
            <Text style={[st.emptyTitle, { color: colors.text }]}>
              {lo ? "ບໍ່ມີລາຍການລໍຖ້າອະນຸມັດ" : "Nothing to approve"}
            </Text>
            <Text style={[st.emptySub, { color: colors.textMuted }]}>
              {lo ? "ລາຍການໃໝ່ຈະປະກົດທີ່ນີ້" : "New items will appear here"}
            </Text>
          </GlassCard>
        </ScrollView>
      ) : (
        <FlatList
          data={activeData}
          keyExtractor={(item) => `${item.domain}-${item.id}`}
          renderItem={renderItem}
          contentContainerStyle={[st.listContent, { paddingBottom: listBottomPad }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        />
      )}

      <ApproveRejectSheet
        visible={sheetAction !== null && sheetTarget !== null}
        action={sheetAction ?? "approve"}
        itemLabel={sheetTarget?.ref ?? ""}
        itemSubtitle={sheetTarget ? `${sheetTarget.company} · ${sheetTarget.subject}` : undefined}
        isSubmitting={mutation.isPending}
        onConfirm={handleConfirm}
        onClose={closeSheet}
      />
      {otpTarget ? (
        <ApprovalOtpSheet
          visible={!!otpTarget}
          docType={approvalDocTypeForDomain(otpTarget.domain) ?? "calc"}
          entityId={String(otpTarget.id)}
          stepIndex={otpTarget.activeStepIndex ?? 0}
          itemLabel={otpTarget.ref}
          itemSubtitle={`${otpTarget.company} · ${otpTarget.subject}`}
          onApproved={handleOtpApproved}
          onClose={closeOtpSheet}
        />
      ) : null}
    </GradientBackground>
  );
}

const st = StyleSheet.create({
  header: { paddingHorizontal: H_PAD, paddingBottom: 12 },
  headerLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  headerTitle: { fontSize: 26, fontWeight: "800", marginTop: 2 },
  // Eight workflow domains no longer fit one row, so the tab bar scrolls
  // horizontally and each chip sizes to its content.
  tabScroll: {
    marginBottom: 4,
    flexGrow: 0,
    minHeight: 64,
    maxHeight: 68,
  },
  tabScrollContent: {
    paddingHorizontal: H_PAD,
    paddingVertical: 10,
    gap: 8,
    flexDirection: "row",
    alignItems: "center",
  },
  tabChip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 24,
    minHeight: 44,
    maxWidth: 178,
  },
  tabIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  tabChipText: { fontSize: 13, letterSpacing: 0.2 },
  tabBadge: {
    minWidth: 26,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  tabBadgeText: { fontSize: 11, fontWeight: "800", lineHeight: 13 },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  listContent: { padding: H_PAD, gap: 12 },
  emptyWrap: { flexGrow: 1, justifyContent: "center", padding: H_PAD },
  emptyCard: { padding: 32, alignItems: "center", gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: "700" },
  emptySub: { fontSize: 12, textAlign: "center" },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  tagText: { fontSize: 10, fontWeight: "700" },
  ref: { fontSize: 11, fontWeight: "500" },
  company: { fontSize: 15, fontWeight: "700" },
  metaRow: { flexDirection: "row", gap: 12, flexWrap: "wrap" },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 11 },
  divider: { height: 1, marginVertical: 2 },
  actions: { flexDirection: "row", gap: 8 },
  btn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 9,
    borderRadius: 10,
  },
  btnReject: {},
  btnApprove: { backgroundColor: "#059669" },
  btnText: { fontSize: 13, fontWeight: "600" },
});

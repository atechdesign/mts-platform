import React, { useCallback, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import Colors from "@/constants/colors";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useApproveMutation } from "@/lib/use-approve-mutation";
import { resolveActiveApprovalStep } from "@/lib/approval-otp";
import { ApproveRejectSheet, type SheetAction } from "@/components/ApproveRejectSheet";
import { ApprovalOtpSheet } from "@/components/approval/ApprovalOtpSheet";

const PRIMARY = Colors.primary;
const H_PAD = 16;

// Status → label + colour. Mirrors the calculations workflow states used by
// mts-api (pending*, approved, rejected, …).
const STATUS_CFG: Record<string, { lo: string; en: string; color: string }> = {
  pending: { lo: "ລໍຖ້າອະນຸມັດ", en: "Pending Approval", color: "#d97706" },
  pending_officer: { lo: "ລໍຖ້າວິຊາການຄິດໄລ່", en: "Pending Officer", color: "#d97706" },
  pending_section_head: { lo: "ລໍຖ້າຫົວໜ້າພະແນກ", en: "Pending Section Head", color: "#d97706" },
  pending_director: { lo: "ລໍຖ້າຫົວໜ້າກົມ", en: "Pending Director", color: "#d97706" },
  pending_payment: { lo: "ລໍຖ້າຈ່າຍເງິນ", en: "Pending Payment", color: "#0f766e" },
  pending_commitment_approval: { lo: "ລໍຖ້າອະນຸມັດພັນທະ", en: "Pending Commitment", color: "#d97706" },
  pending_permit: { lo: "ລໍຖ້າອອກໃບອະນຸຍາດ", en: "Pending Permit", color: "#0284c7" },
  approved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved", color: "#059669" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected", color: "#dc2626" },
  draft: { lo: "ຮ່າງ", en: "Draft", color: "#64748b" },
  cancelled: { lo: "ຍົກເລີກ", en: "Cancelled", color: "#dc2626" },
};

const STEP_CFG: Record<string, { color: string; icon: keyof typeof Ionicons.glyphMap }> = {
  completed: { color: "#059669", icon: "checkmark-circle" },
  active: { color: "#0284c7", icon: "ellipse" },
  pending: { color: "#d97706", icon: "time-outline" },
  waiting: { color: "#94a3b8", icon: "ellipse-outline" },
};

const num = (v: any) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
function parseWorkflowSteps(value: any): any[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function CalcDetailScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { user } = useAuth();
  const lo = language === "lo";
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = String(params.id ?? "");

  const [sheetAction, setSheetAction] = useState<SheetAction | null>(null);
  const [otpVisible, setOtpVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { data: calc, isLoading } = useQuery<any>({
    queryKey: ["/api/calculations", id],
    enabled: !!id,
  });

  const mutation = useApproveMutation("calculation");

  const status = String(calc?.status ?? "");
  const stCfg = STATUS_CFG[status] ?? { lo: status || "—", en: status || "—", color: colors.textMuted };
  const items: any[] = Array.isArray(calc?.items) ? calc.items : [];
  const steps: any[] = parseWorkflowSteps(calc?.workflowSteps ?? calc?.workflow_steps);
  const activeStepIndex = resolveActiveApprovalStep(steps);
  const total = num(calc?.grandTotalNumeric) || num(calc?.totalValue);
  // Show the Approve button when the ACTIVE workflow step is a human sign-off
  // (the 3 calc-letter OTP signatures — ວິຊາການ / ຫົວໜ້າພະແນກ / ຫົວໜ້າກົມ — or a
  // legacy approve step) AND the current user is its assigned approver. Driving
  // this off the active step (not a status regex) is what lets pending_officer /
  // pending_section_head surface the button; the server re-enforces the approver
  // on OTP. TaxRIS/auto steps stay out of the approve UI.
  const activeStep = activeStepIndex >= 0 ? steps[activeStepIndex] : null;
  const activeStepType = String(activeStep?.stepType ?? "");
  const HUMAN_APPROVAL_STATUSES = new Set([
    "pending",
    "pending_officer",
    "pending_section_head",
    "pending_director",
    "pending_commitment_approval",
  ]);
  const isHumanApproveStep =
    activeStepType === "approve" ||
    activeStepType === "submit_approve" ||
    (!activeStepType && HUMAN_APPROVAL_STATUSES.has(status));
  const uid = user?.id ? String(user.id) : "";
  const urole = String(user?.role ?? "").toLowerCase();
  const stepUserIds = [
    ...(Array.isArray(activeStep?.approverUserIds) ? activeStep!.approverUserIds : []),
    activeStep?.approverUserId,
  ]
    .filter(Boolean)
    .map((x: any) => String(x));
  const hasPinnedApprover = stepUserIds.length > 0;
  const userInPinned = !!uid && stepUserIds.includes(uid);
  // Assigned when: super_admin/admin, OR the step is unpinned (role-based, server
  // enforces), OR we can't resolve the user id, OR the user is in the pinned list.
  const userIsAssigned =
    urole === "superadmin" ||
    urole === "admin" ||
    !hasPinnedApprover ||
    !uid ||
    userInPinned;
  const isPendingApproval = isHumanApproveStep && userIsAssigned;
  const isPendingPayment = status === "pending_payment";

  const haptic = useCallback(() => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await qc.invalidateQueries({ queryKey: ["/api/calculations", id] });
    setRefreshing(false);
  }, [qc, id]);

  const handleConfirm = useCallback(
    ({ reason }: { reason: string }) => {
      const action = sheetAction;
      if (!action) return;
      if (action === "approve") return;
      const approverName =
        [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() || user?.email || "officer";
      mutation.mutate(
        { id, action, reason, approverName },
        {
          onSuccess: () => {
            setSheetAction(null);
            qc.invalidateQueries({ queryKey: ["/api/calculations", id] });
            qc.invalidateQueries({ queryKey: ["/api/calculations"] });
            Alert.alert(
              lo ? "✅ ສຳເລັດ" : "✅ Success",
              lo
                ? "ປະຕິເສດການຄິດໄລ່ສຳເລັດ"
                : "Calculation rejected"
            );
          },
          onError: (err: any) =>
            Alert.alert(lo ? "❌ ບໍ່ສຳເລັດ" : "❌ Failed", String(err?.message ?? "Operation failed")),
        }
      );
    },
    [sheetAction, mutation, id, user, lo, qc]
  );

  const cardBg = isDark ? "rgba(255,255,255,0.05)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

  return (
    <GradientBackground>
      <View style={[s.header, { paddingTop: insets.top + 4 }]}>
        <Pressable
          onPress={() => { haptic(); router.back(); }}
          style={[s.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)" }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {lo ? "ລາຍລະອຽດການຄິດໄລ່" : "Calculation Detail"}
          </Text>
          <Text style={[s.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
            {calc?.documentNumber || (id ? `#MTS-${id}` : "")}
          </Text>
        </View>
      </View>

      {isLoading && !calc ? (
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={PRIMARY} />
        </View>
      ) : !calc ? (
        <View style={s.loadingWrap}>
          <Ionicons name="document-outline" size={48} color={colors.textMuted} />
          <Text style={[s.muted, { color: colors.textMuted, marginTop: 8 }]}>
            {lo ? "ບໍ່ພົບຂໍ້ມູນການຄິດໄລ່" : "Calculation not found"}
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: H_PAD, paddingBottom: insets.bottom + 120, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        >
          {/* Summary */}
          <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
            <View style={s.rowBetween}>
              <Text style={[s.company, { color: colors.text }]} numberOfLines={2}>
                {calc.company || calc.companyNameEn || (lo ? "ບໍ່ມີຊື່" : "Unnamed")}
              </Text>
              <View style={[s.statusPill, { backgroundColor: stCfg.color + "1a" }]}>
                <Text style={[s.statusText, { color: stCfg.color }]}>{lo ? stCfg.lo : stCfg.en}</Text>
              </View>
            </View>
            <View style={[s.divider, { backgroundColor: cardBorder }]} />
            <View style={s.rowBetween}>
              <Text style={[s.muted, { color: colors.textMuted }]}>{lo ? "ຄ່າຊັບພະຍາກອນລວມ" : "Total Royalty"}</Text>
              <Text style={[s.total, { color: "#059669" }]}>{fmt(total)}</Text>
            </View>
            {!!calc.mineral && (
              <View style={s.rowBetween}>
                <Text style={[s.muted, { color: colors.textMuted }]}>{lo ? "ແຮ່ທາດ" : "Mineral"}</Text>
                <Text style={[s.val, { color: colors.text }]}>{calc.mineral}</Text>
              </View>
            )}
            {!!calc.dueDate && (
              <View style={s.rowBetween}>
                <Text style={[s.muted, { color: colors.textMuted }]}>{lo ? "ກຳນົດຈ່າຍ" : "Due"}</Text>
                <Text style={[s.val, { color: colors.text }]}>{String(calc.dueDate).slice(0, 10)}</Text>
              </View>
            )}
          </View>

          {/* Line items */}
          {items.length > 0 && (
            <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
              <Text style={[s.sectionTitle, { color: colors.text }]}>{lo ? "ລາຍການ" : "Line Items"}</Text>
              {items.map((it, i) => (
                <View key={i} style={[s.itemRow, i > 0 && { borderTopWidth: 1, borderTopColor: cardBorder }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.val, { color: colors.text }]} numberOfLines={1}>
                      {it.mineralLabel || it.mineralType || "—"}
                    </Text>
                    <Text style={[s.muted, { color: colors.textMuted }]}>
                      {fmt(num(it.quantity))} {it.quantityUnit || "ton"} · {lo ? "ອັດຕາ" : "rate"} {num(it.rate)}%
                    </Text>
                  </View>
                  <Text style={[s.val, { color: "#059669", fontWeight: "800" }]}>
                    {fmt(num(it.salesValue) || num(it.totalValue))}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Workflow timeline */}
          {steps.length > 0 && (
            <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
              <Text style={[s.sectionTitle, { color: colors.text }]}>{lo ? "ຂັ້ນຕອນອະນຸມັດ" : "Approval Workflow"}</Text>
              {steps.map((step, i) => {
                const cfg = STEP_CFG[String(step.statusType)] ?? STEP_CFG.waiting;
                return (
                  <View key={i} style={s.stepRow}>
                    <View style={s.stepRail}>
                      <Ionicons name={cfg.icon} size={16} color={cfg.color} />
                      {i < steps.length - 1 && <View style={[s.stepLine, { backgroundColor: cardBorder }]} />}
                    </View>
                    <View style={{ flex: 1, paddingBottom: i < steps.length - 1 ? 14 : 0 }}>
                      <Text style={[s.val, { color: colors.text }]} numberOfLines={2}>{step.action || step.status || `Step ${i + 1}`}</Text>
                      <Text style={[s.muted, { color: colors.textMuted }]} numberOfLines={1}>
                        {[step.name, step.role].filter(Boolean).join(" · ") || (lo ? "ລໍຖ້າ" : "Waiting")}
                        {step.completedAt ? ` · ${String(step.completedAt).slice(0, 10)}` : ""}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <Text style={[s.footNote, { color: colors.textMuted }]}>
            {isHumanApproveStep && !userIsAssigned && activeStep?.role
              ? lo
                ? `ຮອບນີ້ລໍຖ້າ "${activeStep.role}" ເຊັນກ່ອນ ຈຶ່ງຮອດຄິວຂອງທ່ານ.`
                : `Waiting for "${activeStep.role}" to sign before it reaches you.`
              : lo
                ? "ການອະນຸມັດໃນແອັບຈະຢືນຢັນດ້ວຍ OTP ແລະໃສ່ລາຍເຊັນຂອງຜູ້ອະນຸມັດໃຫ້ອັດຕະໂນມັດ."
                : "Mobile approvals now verify with OTP and apply the approver signature automatically."}
          </Text>
        </ScrollView>
      )}

      {/* Action bar */}
      {!!calc && (isPendingApproval || isPendingPayment) && (
        <View
          style={[
            s.bottomBar,
            {
              backgroundColor: isDark ? "rgba(10,14,31,0.96)" : "rgba(255,255,255,0.96)",
              borderTopColor: cardBorder,
              paddingBottom: insets.bottom + 12,
            },
          ]}
        >
          {isPendingPayment ? (
            <Pressable
              onPress={() => { haptic(); router.push("/wallet-pending"); }}
              style={[s.payBtn, { backgroundColor: "#0f766e" }]}
            >
              <Ionicons name="cash-outline" size={18} color="#fff" />
              <Text style={s.payBtnText}>{lo ? "ຈ່າຍຄ່າຊັບພະຍາກອນ" : "Pay Royalty"}</Text>
            </Pressable>
          ) : (
            <View style={s.actionRow}>
              <Pressable
                onPress={() => { haptic(); setSheetAction("reject"); }}
                style={[s.actBtn, { backgroundColor: isDark ? "rgba(220,38,38,0.12)" : "#fef2f2" }]}
              >
                <Ionicons name="close" size={16} color="#dc2626" />
                <Text style={[s.actBtnText, { color: "#dc2626" }]}>{lo ? "ປະຕິເສດ" : "Reject"}</Text>
              </Pressable>
              <Pressable
                onPress={() => { haptic(); setOtpVisible(true); }}
                style={[s.actBtn, { backgroundColor: "#059669", flex: 1.4 }]}
              >
                <Ionicons name="checkmark" size={16} color="#fff" />
                <Text style={[s.actBtnText, { color: "#fff", fontWeight: "800" }]}>{lo ? "ອະນຸມັດ" : "Approve"}</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}

      <ApproveRejectSheet
        visible={sheetAction !== null}
        action={sheetAction ?? "approve"}
        itemLabel={calc?.documentNumber ?? (id ? `#MTS-${id}` : "")}
        itemSubtitle={calc?.company ?? undefined}
        isSubmitting={mutation.isPending}
        onConfirm={handleConfirm}
        onClose={() => { if (!mutation.isPending) setSheetAction(null); }}
      />
      <ApprovalOtpSheet
        visible={otpVisible}
        docType="calc"
        entityId={id}
        stepIndex={activeStepIndex}
        itemLabel={calc?.documentNumber ?? (id ? `#MTS-${id}` : "")}
        itemSubtitle={calc?.company ?? undefined}
        onApproved={() => {
          setOtpVisible(false);
          qc.invalidateQueries({ queryKey: ["/api/calculations", id] });
          qc.invalidateQueries({ queryKey: ["/api/calculations"] });
          qc.invalidateQueries({ queryKey: ["/api/dashboard-v2/summary"] });
        }}
        onClose={() => setOtpVisible(false)}
      />
    </GradientBackground>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: H_PAD, paddingBottom: 12, gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 18, fontWeight: "800", letterSpacing: -0.2 },
  headerSub: { fontSize: 11, marginTop: 2 },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  company: { flex: 1, fontSize: 15, fontWeight: "700" },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontSize: 11, fontWeight: "700" },
  divider: { height: 1 },
  muted: { fontSize: 12 },
  val: { fontSize: 13, fontWeight: "600" },
  total: { fontSize: 18, fontWeight: "800" },
  sectionTitle: { fontSize: 13, fontWeight: "800", marginBottom: 2 },
  itemRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 10 },
  stepRow: { flexDirection: "row", gap: 10 },
  stepRail: { width: 16, alignItems: "center" },
  stepLine: { width: 2, flex: 1, marginTop: 2 },
  footNote: { fontSize: 11, textAlign: "center", paddingHorizontal: 20, lineHeight: 16, marginTop: 4 },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: H_PAD, paddingTop: 12, borderTopWidth: 1 },
  actionRow: { flexDirection: "row", gap: 10 },
  actBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 13, borderRadius: 12 },
  actBtnText: { fontSize: 14, fontWeight: "700" },
  payBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 12 },
  payBtnText: { color: "#fff", fontSize: 15, fontWeight: "800" },
});

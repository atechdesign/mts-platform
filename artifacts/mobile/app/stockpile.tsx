import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import Colors from "@/constants/colors";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/query-client";
import { useFeedback } from "@/lib/feedback-context";

const PRIMARY = Colors.primary;
const H_PAD = 16;

const num = (v: any) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

const ZONE_STATUS_COLOR = (status: string) => {
  if (status.includes("ເຕັມ") || /full/i.test(status)) return "#dc2626";
  if (status.includes("ຕ່ຳ") || /low/i.test(status)) return "#d97706";
  if (status.includes("ປິດ") || /closed/i.test(status)) return "#64748b";
  return "#059669";
};

interface ReceiveTarget {
  yardId: string;
  yardName: string;
  zoneId: string;
  zoneMineral: string;
}

export default function StockpileScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const qc = useQueryClient();
  const { toast } = useFeedback();

  const [refreshing, setRefreshing] = useState(false);
  const [receive, setReceive] = useState<ReceiveTarget | null>(null);
  const [qty, setQty] = useState("");
  const [plate, setPlate] = useState("");
  const [driver, setDriver] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { data: summaryRaw, isLoading: loadingSummary } = useQuery<any>({ queryKey: ["/api/inventory/summary"] });
  const { data: byMineralRaw } = useQuery<any>({ queryKey: ["/api/inventory/by-mineral"] });
  const { data: yardsRaw, isLoading: loadingYards } = useQuery<any>({ queryKey: ["/api/stockpiles"] });

  const summary = summaryRaw ?? {};
  const byMineral: any[] = Array.isArray(byMineralRaw) ? byMineralRaw : (byMineralRaw?.data ?? []);
  const yards: any[] = Array.isArray(yardsRaw) ? yardsRaw : (yardsRaw?.data ?? []);

  const haptic = useCallback((st?: Haptics.ImpactFeedbackStyle) => {
    if (Platform.OS !== "web") Haptics.impactAsync(st || Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["/api/inventory/summary"] }),
      qc.invalidateQueries({ queryKey: ["/api/inventory/by-mineral"] }),
      qc.invalidateQueries({ queryKey: ["/api/stockpiles"] }),
    ]);
    setRefreshing(false);
  }, [qc]);

  const openReceive = (t: ReceiveTarget) => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    setQty(""); setPlate(""); setDriver("");
    setReceive(t);
  };

  // Drives the disabled submit button + inline hint so users get visible
  // feedback on Expo web (where Alert never renders). Same condition the
  // submit guard checks: a chosen yard/zone target + a positive quantity.
  const qtyNum = Number(qty);
  const isValid = !!receive && Number.isFinite(qtyNum) && qtyNum > 0;

  const submitReceive = async () => {
    if (!receive) return;
    const q = Number(qty);
    if (!Number.isFinite(q) || q <= 0) {
      toast(lo ? "ປະລິມານບໍ່ຖືກຕ້ອງ: ກະລຸນາໃສ່ປະລິມານ" : "Invalid quantity: Please enter a quantity", "warning");
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest(
        "POST",
        `/api/stockpiles/${encodeURIComponent(receive.yardId)}/zones/${encodeURIComponent(receive.zoneId)}/transactions`,
        { action: "in", quantity: q, truckPlate: plate || null, driverName: driver || null, notes: null }
      );
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await qc.invalidateQueries({ queryKey: ["/api/stockpiles"] });
      await qc.invalidateQueries({ queryKey: ["/api/inventory/summary"] });
      const yardName = receive.yardName;
      setReceive(null);
      toast(
        lo ? `ບັນທຶກສຳເລັດ: ຮັບ ${fmt(q)} ໂຕນ ເຂົ້າ ${yardName} ແລ້ວ` : `Recorded: Received ${fmt(q)} t into ${yardName}`,
        "success"
      );
    } catch (err: any) {
      toast(lo ? `ບໍ່ສຳເລັດ: ${String(err?.message ?? "ບໍ່ສາມາດບັນທຶກ")}` : `Failed: ${String(err?.message ?? "Could not record")}`, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const cardBg = isDark ? "rgba(255,255,255,0.05)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

  const stats = useMemo(
    () => [
      { label: lo ? "ສະຕັອກຄົງເຫຼືອ" : "Current Stock", value: num(summary.currentStock), icon: "cube" as const, color: "#059669" },
      { label: lo ? "ນຳເຂົ້າ" : "Total In", value: num(summary.totalIn), icon: "arrow-down-circle" as const, color: "#0284c7" },
      { label: lo ? "ນຳອອກ" : "Total Out", value: num(summary.totalOut), icon: "arrow-up-circle" as const, color: "#d97706" },
      { label: lo ? "ກຳລັງຂົນສົ່ງ" : "In Transit", value: num(summary.inTransit), icon: "car" as const, color: "#0f766e" },
    ],
    [summary, lo]
  );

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
            {lo ? "ລານພັກແຮ່ທາດ" : "Stockpile / Yards"}
          </Text>
          <Text style={[s.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
            {lo ? "ສະຕັອກ ແລະ ການຮັບແຮ່ເຂົ້າລານ" : "Stock levels & yard intake"}
          </Text>
        </View>
      </View>

      {loadingSummary && loadingYards && !summaryRaw && !yardsRaw ? (
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={PRIMARY} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: H_PAD, paddingBottom: insets.bottom + 100, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        >
          {/* Summary KPIs */}
          <View style={s.kpiGrid}>
            {stats.map((k) => (
              <View key={k.label} style={[s.kpiCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                <View style={[s.kpiIcon, { backgroundColor: k.color + "18" }]}>
                  <Ionicons name={k.icon} size={16} color={k.color} />
                </View>
                <Text style={[s.kpiValue, { color: colors.text }]}>{fmt(k.value)}</Text>
                <Text style={[s.kpiLabel, { color: colors.textMuted }]} numberOfLines={1}>{k.label}</Text>
              </View>
            ))}
          </View>

          {/* By mineral */}
          {byMineral.length > 0 && (
            <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
              <Text style={[s.sectionTitle, { color: colors.text }]}>{lo ? "ສະຕັອກຕາມປະເພດແຮ່" : "Stock by Mineral"}</Text>
              {byMineral.map((m, i) => (
                <View key={i} style={[s.mRow, i > 0 && { borderTopWidth: 1, borderTopColor: cardBorder }]}>
                  <Text style={[s.val, { color: colors.text, flex: 1 }]} numberOfLines={1}>{m.mineral_type || m.mineralType || "—"}</Text>
                  <Text style={[s.muted, { color: colors.textMuted }]}>
                    ↓{fmt(num(m.total_in))} ↑{fmt(num(m.total_out))}
                  </Text>
                  <Text style={[s.val, { color: "#059669", fontWeight: "800", width: 90, textAlign: "right" }]}>
                    {fmt(num(m.current_stock))}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Yards + zones */}
          <Text style={[s.sectionHeader, { color: colors.text }]}>
            {lo ? "ລານພັກ" : "Yards"} ({yards.length})
          </Text>
          {yards.length === 0 ? (
            <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder, alignItems: "center", paddingVertical: 28 }]}>
              <Ionicons name="cube-outline" size={40} color={colors.textMuted} />
              <Text style={[s.muted, { color: colors.textMuted, marginTop: 8 }]}>{lo ? "ບໍ່ມີລານພັກ" : "No yards"}</Text>
            </View>
          ) : (
            yards.map((y) => {
              const zones: any[] = Array.isArray(y.zones) ? y.zones : [];
              return (
                <View key={String(y.id)} style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                  <View style={s.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.yardName, { color: colors.text }]} numberOfLines={1}>{y.name || `Yard ${y.id}`}</Text>
                      {!!y.location && <Text style={[s.muted, { color: colors.textMuted }]} numberOfLines={1}>{y.location}</Text>}
                    </View>
                    {!!y.alert && (
                      <View style={[s.alertChip]}>
                        <Ionicons name="warning" size={11} color="#dc2626" />
                        <Text style={s.alertChipText}>{lo ? "ແຈ້ງເຕືອນ" : "Alert"}</Text>
                      </View>
                    )}
                  </View>
                  {zones.length === 0 ? (
                    <Text style={[s.muted, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີໂຊນ" : "No zones"}</Text>
                  ) : (
                    zones.map((z) => {
                      const cur = num(z.current);
                      const cap = num(z.capacity);
                      const pct = cap > 0 ? Math.min(100, (cur / cap) * 100) : 0;
                      const stColor = ZONE_STATUS_COLOR(String(z.status ?? ""));
                      return (
                        <View key={String(z.id)} style={[s.zoneRow, { borderTopWidth: 1, borderTopColor: cardBorder }]}>
                          <View style={{ flex: 1, gap: 4 }}>
                            <View style={s.rowBetween}>
                              <Text style={[s.val, { color: colors.text }]}>
                                {lo ? "ໂຊນ" : "Zone"} {z.id} · {z.mineral || "—"}
                              </Text>
                              <Text style={[s.muted, { color: stColor, fontWeight: "700" }]}>{z.status || ""}</Text>
                            </View>
                            <View style={[s.track, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)" }]}>
                              <View style={[s.fill, { width: `${pct}%`, backgroundColor: stColor }]} />
                            </View>
                            <Text style={[s.muted, { color: colors.textMuted }]}>
                              {fmt(cur)} / {fmt(cap)} {lo ? "ໂຕນ" : "t"}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => openReceive({ yardId: String(y.id), yardName: y.name || `Yard ${y.id}`, zoneId: String(z.id), zoneMineral: z.mineral || "" })}
                            style={({ pressed }) => [s.receiveBtn, { opacity: pressed ? 0.85 : 1 }]}
                            hitSlop={4}
                          >
                            <Ionicons name="download-outline" size={14} color="#fff" />
                            <Text style={s.receiveBtnText}>{lo ? "ຮັບເຂົ້າ" : "Receive"}</Text>
                          </Pressable>
                        </View>
                      );
                    })
                  )}
                </View>
              );
            })
          )}

          <Text style={[s.footNote, { color: colors.textMuted }]}>
            {lo
              ? "ການຕັ້ງຄ່າລານ/ໂຊນ ແລະ ການນຳອອກ ເຮັດຢູ່ໜ້າເວັບແອັດມິນ"
              : "Yard/zone configuration & outflow are managed on the web admin."}
          </Text>
        </ScrollView>
      )}

      {/* Receive-into-yard modal */}
      <Modal visible={!!receive} transparent animationType="fade" onRequestClose={() => setReceive(null)}>
        <Pressable style={s.backdrop} onPress={() => { if (!submitting) setReceive(null); }}>
          <Pressable style={[s.modal, { backgroundColor: isDark ? "#0f1224" : "#ffffff" }]} onPress={(e) => e.stopPropagation()}>
            <View style={[s.modalIcon, { backgroundColor: "rgba(5,150,105,0.12)" }]}>
              <Ionicons name="download" size={26} color="#059669" />
            </View>
            <Text style={[s.modalTitle, { color: colors.text }]}>{lo ? "ຮັບແຮ່ເຂົ້າລານ" : "Receive into Yard"}</Text>
            {!!receive && (
              <Text style={[s.muted, { color: colors.textMuted, textAlign: "center", marginBottom: 12 }]}>
                {receive.yardName} · {lo ? "ໂຊນ" : "Zone"} {receive.zoneId}
                {receive.zoneMineral ? ` · ${receive.zoneMineral}` : ""}
              </Text>
            )}
            {[
              { label: lo ? "ປະລິມານ (ໂຕນ)" : "Quantity (t)", value: qty, setter: setQty, kb: "numeric" as const, ph: "0" },
              { label: lo ? "ທະບຽນລົດ" : "Truck plate", value: plate, setter: setPlate, kb: "default" as const, ph: lo ? "ກກ 0000" : "Plate" },
              { label: lo ? "ຄົນຂັບ" : "Driver", value: driver, setter: setDriver, kb: "default" as const, ph: lo ? "ຊື່ຄົນຂັບ" : "Driver name" },
            ].map((f) => (
              <View key={f.label} style={{ width: "100%", marginBottom: 10 }}>
                <Text style={[s.fieldLabel, { color: colors.textMuted }]}>{f.label}</Text>
                <TextInput
                  value={f.value}
                  onChangeText={f.setter}
                  placeholder={f.ph}
                  placeholderTextColor={colors.textMuted}
                  keyboardType={f.kb}
                  style={[s.input, { color: colors.text, backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", borderColor: cardBorder }]}
                />
              </View>
            ))}
            {!isValid && !submitting ? (
              <View style={s.submitHint}>
                <Ionicons name="alert-circle" size={16} color="#d97706" />
                <Text style={s.submitHintText}>
                  {lo ? "ໃສ່ປະລິມານທີ່ຫຼາຍກວ່າ 0 ກ່ອນບັນທຶກ" : "Enter a quantity greater than 0 to record"}
                </Text>
              </View>
            ) : null}
            <View style={s.modalBtnRow}>
              <Pressable onPress={() => { if (!submitting) setReceive(null); }} style={[s.modalGhost, { borderColor: cardBorder }]}>
                <Text style={[s.modalGhostText, { color: colors.text }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable
                onPress={submitReceive}
                disabled={!isValid || submitting}
                style={({ pressed }) => [s.modalPrimary, { backgroundColor: "#059669", opacity: !isValid || submitting ? 0.5 : pressed ? 0.9 : 1 }]}
              >
                {submitting ? (
                  <ActivityIndicator size={16} color="#fff" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={16} color="#fff" />
                    <Text style={s.modalPrimaryText}>{lo ? "ບັນທຶກ" : "Confirm"}</Text>
                  </>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </GradientBackground>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: H_PAD, paddingBottom: 12, gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 18, fontWeight: "800", letterSpacing: -0.2 },
  headerSub: { fontSize: 11, marginTop: 2 },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8, columnGap: 8 },
  kpiCard: { width: "48.5%", borderRadius: 14, borderWidth: 1, padding: 12, gap: 4 },
  kpiIcon: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  kpiValue: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3 },
  kpiLabel: { fontSize: 11, fontWeight: "500" },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  sectionTitle: { fontSize: 13, fontWeight: "800", marginBottom: 2 },
  sectionHeader: { fontSize: 14, fontWeight: "800", marginTop: 6, marginBottom: 2, paddingHorizontal: 2 },
  muted: { fontSize: 11 },
  val: { fontSize: 13, fontWeight: "600" },
  mRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 9 },
  yardName: { fontSize: 14, fontWeight: "700" },
  alertChip: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "rgba(220,38,38,0.1)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  alertChipText: { color: "#dc2626", fontSize: 10, fontWeight: "700" },
  zoneRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 10, marginTop: 4 },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 3 },
  receiveBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#059669", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
  receiveBtnText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  footNote: { fontSize: 11, textAlign: "center", paddingHorizontal: 20, lineHeight: 16, marginTop: 4 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", padding: 24 },
  modal: { width: "100%", maxWidth: 380, borderRadius: 20, padding: 20, alignItems: "center" },
  modalIcon: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  modalTitle: { fontSize: 17, fontWeight: "800", marginBottom: 4 },
  fieldLabel: { fontSize: 11, fontWeight: "600", marginBottom: 5, textTransform: "uppercase", letterSpacing: 0.4 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15 },
  modalBtnRow: { flexDirection: "row", gap: 10, marginTop: 6, width: "100%" },
  modalGhost: { flex: 1, height: 46, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  modalGhostText: { fontSize: 14, fontWeight: "700" },
  modalPrimary: { flex: 1.4, height: 46, borderRadius: 12, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center" },
  modalPrimaryText: { color: "#fff", fontSize: 14, fontWeight: "800" },
  submitHint: { flexDirection: "row", alignItems: "flex-start", gap: 6, paddingVertical: 2 },
  submitHintText: { flex: 1, color: "#d97706", fontSize: 12, fontWeight: "700", lineHeight: 17 },
});

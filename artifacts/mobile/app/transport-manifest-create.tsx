import React, { useMemo, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  TextInput,
  Modal,
  KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useFeedback } from "@/lib/feedback-context";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/query-client";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;
const ACCENT = "#0f766e";
const H_PAD = 16;

interface EPermit {
  ref: string;
  companyLo: string;
  companyEn: string;
  tin: string;
  mineralLo: string;
  mineralEn: string;
  totalQuota: number;
  used: number;
  unit: "T";
  originLo: string;
  originEn: string;
}

interface Checkpoint {
  code: string;
  lo: string;
  en: string;
}

// ─── Vehicle row data ────────────────────────────────────────────────────

interface VehicleRow {
  id: string;
  plate: string;
  weight: string;        // string so the input can hold "" while empty
  driver: string;
  origin: string;
  destinationCode: string;
}

const newVehicle = (origin: string): VehicleRow => ({
  id: Math.random().toString(36).slice(2, 9),
  plate: "",
  weight: "",
  driver: "",
  origin,
  destinationCode: "",
});

const haptic = (s?: Haptics.ImpactFeedbackStyle) => {
  if (Platform.OS !== "web") Haptics.impactAsync(s || Haptics.ImpactFeedbackStyle.Light);
};

const fmtNum = (n: number) => n.toLocaleString("en-US");

// ─── Screen ──────────────────────────────────────────────────────────────

export default function TransportManifestCreateScreen() {
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { toast } = useFeedback();
  const lo = language === "lo";

  // Real data: permit_requests / transport_checkpoints / transport_vehicles.
  const { data: permitsRaw } = useQuery<any[] | { data: any[] }>({ queryKey: ["/api/permits"] });
  const { data: checkpointsRaw } = useQuery<any[] | { data: any[] }>({ queryKey: ["/api/transport-checkpoints"] });
  const { data: vehiclesRaw } = useQuery<any[] | { data: any[] }>({ queryKey: ["/api/transport-vehicles"] });

  const E_PERMITS: EPermit[] = useMemo(() => {
    const rows: any[] = Array.isArray(permitsRaw) ? permitsRaw : (permitsRaw?.data ?? []);
    return rows.map((r: any): EPermit => ({
      ref: String(r.id),
      // GET /api/permits returns camelCase (mapPermitRow): companyEn / companyTin /
      // mineralEn. Keep snake_case fallbacks in case the shape ever changes.
      companyLo: r.company || "",
      companyEn: r.companyEn || r.company_en || r.company || "",
      tin: r.companyTin || r.company_tin || "",
      mineralLo: r.mineral || "",
      mineralEn: r.mineralEn || r.mineral_en || r.mineral || "",
      totalQuota: Number(r.qty || 0),
      used: 0,
      unit: "T",
      originLo: r.origin || "",
      originEn: r.origin || "",
    }));
  }, [permitsRaw]);

  const CHECKPOINTS: Checkpoint[] = useMemo(() => {
    const rows: any[] = Array.isArray(checkpointsRaw) ? checkpointsRaw : (checkpointsRaw?.data ?? []);
    return rows.map((c: any): Checkpoint => ({
      // transport_checkpoints.id can be a string PK (e.g. "CP-SVK"); only pad
      // when it's purely numeric so a real id isn't mangled into "CP-CP-SVK".
      code: /^\d+$/.test(String(c.id)) ? `CP-${String(c.id).padStart(3, "0")}` : String(c.id),
      lo: c.name || "",
      // Drizzle returns camelCase (nameEn); keep snake_case fallback for safety.
      en: c.nameEn || c.name_en || c.name || "",
    }));
  }, [checkpointsRaw]);

  const FLEET_PLATES: string[] = useMemo(() => {
    const rows: any[] = Array.isArray(vehiclesRaw) ? vehiclesRaw : (vehiclesRaw?.data ?? []);
    return rows.map((v: any) => v.plate).filter(Boolean);
  }, [vehiclesRaw]);

  const [permitRef, setPermitRef] = useState<string>(E_PERMITS[0]?.ref ?? "");
  // `permit` may be undefined until the API returns at least one e-permit; all
  // downstream reads fall back to safe defaults so the form still renders.
  const permit = useMemo<EPermit | undefined>(
    () => E_PERMITS.find((p) => p.ref === permitRef) || E_PERMITS[0],
    [E_PERMITS, permitRef]
  );

  const [vehicles, setVehicles] = useState<VehicleRow[]>([newVehicle(permit?.originLo ?? "")]);
  const [permitPickerOpen, setPermitPickerOpen] = useState(false);
  const [checkpointPickerFor, setCheckpointPickerFor] = useState<string | null>(null);
  const [platePickerFor, setPlatePickerFor] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Recompute origin defaults when permit changes; keep user edits to other fields.
  const handleSelectPermit = (ref: string) => {
    haptic();
    const next = E_PERMITS.find((p) => p.ref === ref);
    if (!next) return;
    setPermitRef(ref);
    setVehicles((prev) => prev.map((v) => ({ ...v, origin: v.origin || next.originLo })));
    setPermitPickerOpen(false);
  };

  const permitUnit = permit?.unit ?? "T";
  const totalWeightDeclared = useMemo(
    () => vehicles.reduce((s, v) => s + (parseFloat(v.weight) || 0), 0),
    [vehicles]
  );
  const totalQuota = permit?.totalQuota ?? 0;
  const usedQuota = permit?.used ?? 0;
  const remainingQuota = totalQuota - usedQuota;
  const projectedRemaining = remainingQuota - totalWeightDeclared;
  const overQuota = projectedRemaining < 0;

  const usagePct = totalQuota > 0 ? (usedQuota / totalQuota) * 100 : 0;
  const projectedPct = totalQuota > 0 ? Math.min(100, ((usedQuota + totalWeightDeclared) / totalQuota) * 100) : 0;

  const updateVehicle = (id: string, patch: Partial<VehicleRow>) => {
    setVehicles((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  };

  const addVehicle = () => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    setVehicles((prev) => [...prev, newVehicle(permit?.originLo ?? "")]);
  };

  const removeVehicle = (id: string) => {
    if (vehicles.length === 1) return;
    haptic();
    setVehicles((prev) => prev.filter((v) => v.id !== id));
  };

  // Validation: every vehicle needs plate + weight + destination, total must fit quota.
  const isValid = useMemo(() => {
    if (overQuota) return false;
    return vehicles.every(
      (v) => v.plate.trim() && parseFloat(v.weight) > 0 && v.destinationCode && v.origin.trim()
    );
  }, [vehicles, overQuota]);

  // Company + mineral come locked from the selected permit and are NOT part of
  // `isValid` — surface a hint when they're empty so the enabled submit button
  // doesn't just fail silently on tap.
  const missingPermitData =
    !(permit?.companyEn || permit?.companyLo) || !(permit?.mineralEn || permit?.mineralLo);

  const handleSubmit = async () => {
    if (!isValid || submitting) return;
    // Company + mineral are locked to the selected permit; guard so we never
    // POST a manifest with an empty company/mineral (would create junk rows).
    const company = permit?.companyEn || permit?.companyLo || "";
    const mineral = permit?.mineralEn || permit?.mineralLo || "";
    if (!company || !mineral) {
      toast(
        lo ? "ຂໍ້ມູນບໍ່ຄົບ: ກະລຸນາເລືອກ E-Permit ກ່ອນ" : "Missing data: Please select an E-Permit first",
        "warning"
      );
      return;
    }
    haptic(Haptics.ImpactFeedbackStyle.Heavy);
    setSubmitting(true);
    // One transport manifest per vehicle from this single E-Permit.
    try {
      for (const v of vehicles) {
        const checkpoint = CHECKPOINTS.find((c) => c.code === v.destinationCode);
        await apiRequest("POST", "/api/transport-manifests", {
          company,
          mineral,
          plate: v.plate.trim(),
          driver: v.driver.trim(),
          ePermitRef: permit?.ref,
          origin: v.origin.trim(),
          destination: checkpoint ? checkpoint.en : v.destinationCode,
          declaredWeight: Number(v.weight),
          notes: "",
        }).then((r) => r.json());
      }
      toast(
        lo
          ? `ສ້າງ ${vehicles.length} Manifest ສຳເລັດ ແລະ ອອກ QR ແລ້ວ`
          : `Created ${vehicles.length} manifest(s) and issued QR codes`,
        "success"
      );
      router.back();
    } catch (err: any) {
      toast(
        err?.message || (lo ? "ສ້າງບໍ່ສຳເລັດ: ເກີດຂໍ້ຜິດພາດ" : "Create failed: Something went wrong"),
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    haptic();
    router.back();
  };

  const cardBg = isDark ? "rgba(255,255,255,0.05)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";
  const inputBg = isDark ? "rgba(255,255,255,0.04)" : "#f8fafc";
  const inputBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)";

  return (
    <GradientBackground>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + webTop + 4 }]}>
          <View style={[styles.headerIcon, { backgroundColor: ACCENT + "15" }]}>
            <Ionicons name="car-sport" size={18} color={ACCENT} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
              {lo ? "ສ້າງ Manifest ໃໝ່" : "New Transport Manifest"}
            </Text>
            <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
              {lo ? "ກຳນົດຫຼາຍລົດຈາກ E-Permit ດຽວ" : "Multiple vehicles from one E-Permit"}
            </Text>
          </View>
          <Pressable
            onPress={handleCancel}
            style={[styles.closeBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)" }]}
            hitSlop={8}
          >
            <Ionicons name="close" size={20} color={colors.text} />
          </Pressable>
        </View>

        {/* Step indicator — there's really one step (form) but the bar
            communicates "you're partway through filling this out". */}
        <View style={styles.stepBar}>
          <View style={[styles.stepBarTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }]}>
            <View style={[styles.stepBarFill, { width: `${isValid ? 100 : Math.max(20, (vehicles.filter(v => v.plate && v.weight).length / vehicles.length) * 100)}%`, backgroundColor: ACCENT }]} />
          </View>
        </View>

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: 140, paddingTop: 6 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* E-Permit picker — entry point of the form. Tap to change. */}
          <Pressable
            onPress={() => { haptic(); setPermitPickerOpen(true); }}
            style={({ pressed }) => [
              styles.permitCard,
              {
                backgroundColor: cardBg,
                borderColor: cardBorder,
                opacity: pressed ? 0.92 : 1,
              },
            ]}
          >
            <View style={[styles.permitIcon, { backgroundColor: PRIMARY + "12" }]}>
              <Ionicons name="link" size={16} color={PRIMARY} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.permitLabel, { color: colors.textMuted }]}>
                {lo ? "ດຶງຂໍ້ມູນຈາກ E-Permit / MO" : "Pull from E-Permit / MO"}
              </Text>
              <Text style={[styles.permitRef, { color: PRIMARY }]} numberOfLines={1}>
                {permit?.ref ?? (lo ? "ບໍ່ມີ E-Permit" : "No e-permit")}
              </Text>
              <Text style={[styles.permitSub, { color: colors.textMuted }]} numberOfLines={1}>
                {lo ? "ການເຄື່ອນຍ້າຍແຮ່ທາດ" : "Mineral movement permit"}
              </Text>
            </View>
            <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
          </Pressable>

          {/* Auto-derived: Company + Mineral (read-only after permit selection) */}
          <FieldLabel lo={lo} colors={colors} required>
            {lo ? "ບໍລິສັດ" : "Company"}
          </FieldLabel>
          <View style={[styles.readonlyField, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <Ionicons name="business-outline" size={16} color={colors.textMuted} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.readonlyText, { color: colors.text }]} numberOfLines={1}>
                {(lo ? permit?.companyLo : permit?.companyEn) || "—"}
              </Text>
              <Text style={[styles.readonlySub, { color: colors.textMuted }]}>TIN {permit?.tin || "—"}</Text>
            </View>
            <View style={[styles.lockChip, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]}>
              <Ionicons name="lock-closed" size={9} color={colors.textMuted} />
              <Text style={[styles.lockChipText, { color: colors.textMuted }]}>{lo ? "ຈາກ E-Permit" : "From permit"}</Text>
            </View>
          </View>

          <FieldLabel lo={lo} colors={colors} required>
            {lo ? "ແຮ່ທາດ" : "Mineral"}
          </FieldLabel>
          <View style={[styles.readonlyField, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <Ionicons name="diamond-outline" size={16} color={PRIMARY} />
            <Text style={[styles.readonlyText, { color: colors.text, flex: 1 }]}>
              {(lo ? permit?.mineralLo : permit?.mineralEn) || "—"}
            </Text>
            <View style={[styles.lockChip, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]}>
              <Ionicons name="lock-closed" size={9} color={colors.textMuted} />
              <Text style={[styles.lockChipText, { color: colors.textMuted }]}>{lo ? "ຈາກ E-Permit" : "From permit"}</Text>
            </View>
          </View>

          {/* Quota status banner — the most operationally important piece */}
          <View
            style={[
              styles.quotaBanner,
              {
                backgroundColor: overQuota ? "rgba(220,38,38,0.06)" : "rgba(0,53,189,0.06)",
                borderColor: overQuota ? "rgba(220,38,38,0.3)" : "rgba(0,53,189,0.2)",
              },
            ]}
          >
            <View style={styles.quotaHeader}>
              <Ionicons name={overQuota ? "alert-circle" : "stats-chart"} size={14} color={overQuota ? "#dc2626" : PRIMARY} />
              <Text style={[styles.quotaTitle, { color: overQuota ? "#dc2626" : PRIMARY }]}>
                {lo ? "ຍອດອະນຸຍາດ " : "Permit Quota "} {permit?.ref ?? "—"}
              </Text>
            </View>
            <View style={styles.quotaMetricsRow}>
              <View style={styles.quotaMetric}>
                <Text style={[styles.quotaMetricLabel, { color: colors.textMuted }]}>
                  {lo ? "ທັງໝົດ" : "Total"}
                </Text>
                <Text style={[styles.quotaMetricValue, { color: colors.text }]}>
                  {fmtNum(totalQuota)}{permitUnit}
                </Text>
              </View>
              <View style={styles.quotaMetric}>
                <Text style={[styles.quotaMetricLabel, { color: colors.textMuted }]}>
                  {lo ? "ໃຊ້ໄປແລ້ວ" : "Used"}
                </Text>
                <Text style={[styles.quotaMetricValue, { color: "#d97706" }]}>
                  {fmtNum(usedQuota)}{permitUnit}
                </Text>
              </View>
              <View style={styles.quotaMetric}>
                <Text style={[styles.quotaMetricLabel, { color: colors.textMuted }]}>
                  {lo ? "ເຫຼືອ" : "Remaining"}
                </Text>
                <Text style={[styles.quotaMetricValue, { color: "#059669" }]}>
                  {fmtNum(remainingQuota)}{permitUnit}
                </Text>
              </View>
            </View>

            {/* Stacked progress bar — used vs about-to-use vs free */}
            <View style={[styles.quotaTrack, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)" }]}>
              <View style={[styles.quotaFill, { width: `${usagePct}%`, backgroundColor: "#d97706" }]} />
              <View
                style={[
                  styles.quotaFillProjected,
                  {
                    left: `${usagePct}%`,
                    width: `${Math.max(0, projectedPct - usagePct)}%`,
                    backgroundColor: overQuota ? "#dc2626" : PRIMARY,
                  },
                ]}
              />
            </View>

            {/* This-manifest line */}
            <View style={styles.quotaLineRow}>
              <Ionicons name={overQuota ? "warning" : "checkmark-circle"} size={12} color={overQuota ? "#dc2626" : "#059669"} />
              <Text style={[styles.quotaLineText, { color: overQuota ? "#dc2626" : colors.text }]}>
                {lo
                  ? `Manifest ນີ້: ${fmtNum(totalWeightDeclared)}${permitUnit}${overQuota ? ` · ເກີນ ${fmtNum(Math.abs(projectedRemaining))}${permitUnit}` : ` · ເຫຼືອ ${fmtNum(projectedRemaining)}${permitUnit}`}`
                  : `This manifest: ${fmtNum(totalWeightDeclared)}${permitUnit}${overQuota ? ` · over by ${fmtNum(Math.abs(projectedRemaining))}${permitUnit}` : ` · ${fmtNum(projectedRemaining)}${permitUnit} remaining`}`}
              </Text>
            </View>
          </View>

          {/* Vehicle list section header */}
          <View style={styles.vehiclesHeader}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="car-sport" size={16} color={ACCENT} />
              <Text style={[styles.vehiclesTitle, { color: colors.text }]}>
                {lo ? "ລາຍການລົດ" : "Vehicles"}
                <Text style={[styles.vehiclesCount, { color: colors.textMuted }]}>{"  "}({vehicles.length})</Text>
              </Text>
            </View>
            <Pressable
              onPress={addVehicle}
              style={({ pressed }) => [
                styles.addVehicleBtn,
                { backgroundColor: ACCENT + "12", borderColor: ACCENT + "40", opacity: pressed ? 0.7 : 1 },
              ]}
              hitSlop={4}
            >
              <Ionicons name="add" size={14} color={ACCENT} />
              <Text style={[styles.addVehicleBtnText, { color: ACCENT }]}>
                {lo ? "ເພີ່ມລົດ" : "Add"}
              </Text>
            </Pressable>
          </View>

          {/* Vehicle cards */}
          {vehicles.map((v, idx) => {
            const checkpoint = CHECKPOINTS.find((c) => c.code === v.destinationCode);
            return (
              <View
                key={v.id}
                style={[styles.vehicleCard, { backgroundColor: cardBg, borderColor: cardBorder }]}
              >
                <View style={styles.vehicleHeader}>
                  <View style={[styles.vehicleNumChip, { backgroundColor: ACCENT + "15" }]}>
                    <Ionicons name="car-sport" size={11} color={ACCENT} />
                    <Text style={[styles.vehicleNumText, { color: ACCENT }]}>#{idx + 1}</Text>
                  </View>
                  {vehicles.length > 1 && (
                    <Pressable onPress={() => removeVehicle(v.id)} hitSlop={6} style={styles.removeBtn}>
                      <Ionicons name="trash-outline" size={14} color="#dc2626" />
                    </Pressable>
                  )}
                </View>

                {/* Plate + weight on one row — these are the two most-frequent fields */}
                <View style={styles.fieldRow}>
                  <View style={styles.fieldHalf}>
                    <FieldLabel lo={lo} colors={colors} required>
                      {lo ? "ທະບຽນລົດ" : "Plate"}
                    </FieldLabel>
                    <Pressable
                      onPress={() => { haptic(); setPlatePickerFor(v.id); }}
                      style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}
                    >
                      <Text style={[styles.inputText, { color: v.plate ? colors.text : colors.textMuted, flex: 1 }]} numberOfLines={1}>
                        {v.plate || (lo ? "ປ້ອນ ຫຼື ເລືອກ" : "Enter or pick")}
                      </Text>
                      <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
                    </Pressable>
                  </View>
                  <View style={styles.fieldHalf}>
                    <FieldLabel lo={lo} colors={colors} required>
                      {lo ? `ນ້ຳໜັກ (${permitUnit === "T" ? "ໂຕນ" : "ກິໂລ"})` : `Weight (${permitUnit === "T" ? "tons" : "kg"})`}
                    </FieldLabel>
                    <TextInput
                      value={v.weight}
                      onChangeText={(t) => updateVehicle(v.id, { weight: t.replace(/[^0-9.]/g, "") })}
                      placeholder="0.0"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="decimal-pad"
                      style={[styles.input, styles.inputText, { backgroundColor: inputBg, borderColor: inputBorder, color: colors.text, fontWeight: "700" }]}
                    />
                  </View>
                </View>

                {/* Driver name */}
                <FieldLabel lo={lo} colors={colors}>
                  {lo ? "ຊື່ຄົນຂັບ" : "Driver Name"}
                </FieldLabel>
                <View style={[styles.input, styles.inputWithIcon, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Ionicons name="person-outline" size={14} color={colors.textMuted} />
                  <TextInput
                    value={v.driver}
                    onChangeText={(t) => updateVehicle(v.id, { driver: t })}
                    placeholder={lo ? "ຊື່ ແລະ ນາມສະກຸນ" : "Full name"}
                    placeholderTextColor={colors.textMuted}
                    style={[styles.inputText, { color: colors.text, flex: 1 }]}
                  />
                </View>

                {/* Origin (locked from permit) + Destination */}
                <FieldLabel lo={lo} colors={colors} required>
                  {lo ? "ທີ່ຢູ່ຕົ້ນທາງ" : "Origin"}
                </FieldLabel>
                <View style={[styles.readonlyField, { backgroundColor: inputBg, borderColor: inputBorder, paddingVertical: 10 }]}>
                  <View style={[styles.routePin, { backgroundColor: "rgba(2,132,199,0.15)" }]}>
                    <Ionicons name="location" size={10} color="#0284c7" />
                  </View>
                  <Text style={[styles.readonlyText, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                    {v.origin}
                  </Text>
                </View>

                <FieldLabel lo={lo} colors={colors} required>
                  {lo ? "ດ່ານປາຍທາງ" : "Destination Checkpoint"}
                </FieldLabel>
                <Pressable
                  onPress={() => { haptic(); setCheckpointPickerFor(v.id); }}
                  style={[styles.input, { backgroundColor: inputBg, borderColor: inputBorder, flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10 }]}
                >
                  <View style={[styles.routePin, { backgroundColor: "rgba(220,38,38,0.15)" }]}>
                    <Ionicons name="flag" size={10} color="#dc2626" />
                  </View>
                  <Text style={[styles.inputText, { color: checkpoint ? colors.text : colors.textMuted, flex: 1 }]} numberOfLines={1}>
                    {checkpoint ? (lo ? checkpoint.lo : checkpoint.en) : (lo ? "ປ້ອນ ຫຼື ເລືອກດ່ານ" : "Pick checkpoint")}
                  </Text>
                  <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
                </Pressable>
              </View>
            );
          })}

          {/* Footer hint about QR */}
          <View style={[styles.qrHint, { backgroundColor: isDark ? "rgba(15,118,110,0.08)" : "rgba(15,118,110,0.05)", borderColor: "rgba(15,118,110,0.25)" }]}>
            <View style={[styles.qrHintIcon, { backgroundColor: "rgba(15,118,110,0.15)" }]}>
              <Ionicons name="qr-code" size={14} color={ACCENT} />
            </View>
            <Text style={[styles.qrHintText, { color: colors.text }]}>
              {lo
                ? "ເມື່ອກົດ \"ສ້າງ\" ລະບົບຈະອອກ QR ສຳລັບແຕ່ລະລົດອັດຕະໂນມັດ"
                : "QR codes will be generated for each vehicle automatically"}
            </Text>
          </View>

          {/* Missing-permit hint — company/mineral aren't in isValid, so warn
              here rather than letting the enabled button fail silently. */}
          {missingPermitData && (
            <View style={[styles.submitHint, { marginTop: 12 }]}>
              <Ionicons name="alert-circle" size={16} color="#d97706" />
              <Text style={styles.submitHintText}>
                {lo ? "ກະລຸນາເລືອກ E-Permit ກ່ອນສ້າງ Manifest" : "Please select an E-Permit before creating a manifest"}
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Sticky bottom action bar */}
        <View
          style={[
            styles.bottomBar,
            {
              paddingBottom: insets.bottom + 12,
              backgroundColor: isDark ? "rgba(15,18,36,0.96)" : "rgba(255,255,255,0.96)",
              borderTopColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)",
            },
          ]}
        >
          <Pressable
            onPress={handleCancel}
            style={({ pressed }) => [
              styles.cancelBtn,
              {
                backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)",
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.cancelBtnText, { color: colors.text }]}>
              {lo ? "ຍົກເລີກ" : "Cancel"}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleSubmit}
            disabled={!isValid || submitting}
            style={({ pressed }) => [
              styles.submitBtn,
              {
                backgroundColor: isValid && !submitting ? ACCENT : (isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"),
                opacity: pressed && isValid && !submitting ? 0.85 : 1,
              },
            ]}
          >
            <Ionicons name="qr-code" size={16} color={isValid && !submitting ? "#ffffff" : colors.textMuted} />
            <Text style={[styles.submitBtnText, { color: isValid && !submitting ? "#ffffff" : colors.textMuted }]}>
              {submitting
                ? (lo ? "ກຳລັງສ້າງ..." : "Creating...")
                : (lo ? "ສ້າງ + ອອກ QR" : "Create + Issue QR")}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* E-Permit picker sheet */}
      <PickerSheet
        visible={permitPickerOpen}
        onClose={() => setPermitPickerOpen(false)}
        title={lo ? "ເລືອກ E-Permit" : "Select E-Permit"}
        isDark={isDark}
        colors={colors}
        insets={insets}
      >
        {E_PERMITS.map((p) => {
          const isActive = p.ref === permitRef;
          const remaining = p.totalQuota - p.used;
          return (
            <Pressable
              key={p.ref}
              onPress={() => handleSelectPermit(p.ref)}
              style={({ pressed }) => [
                styles.pickerRow,
                {
                  backgroundColor: isActive
                    ? PRIMARY + "10"
                    : (pressed ? (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)") : "transparent"),
                  borderColor: isActive ? PRIMARY + "40" : "transparent",
                },
              ]}
            >
              <View style={[styles.pickerIcon, { backgroundColor: PRIMARY + "12" }]}>
                <Ionicons name="link" size={14} color={PRIMARY} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.pickerTitle, { color: PRIMARY }]}>{p.ref}</Text>
                <Text style={[styles.pickerSub, { color: colors.text }]} numberOfLines={1}>
                  {lo ? p.companyLo : p.companyEn}
                </Text>
                <Text style={[styles.pickerMeta, { color: colors.textMuted }]}>
                  {lo ? p.mineralLo : p.mineralEn} · {fmtNum(remaining)}/{fmtNum(p.totalQuota)}{p.unit} {lo ? "ເຫຼືອ" : "left"}
                </Text>
              </View>
              {isActive && <Ionicons name="checkmark-circle" size={20} color={PRIMARY} />}
            </Pressable>
          );
        })}
      </PickerSheet>

      {/* Plate picker — pick from fleet or type custom */}
      <PickerSheet
        visible={!!platePickerFor}
        onClose={() => setPlatePickerFor(null)}
        title={lo ? "ເລືອກທະບຽນລົດ" : "Select Vehicle Plate"}
        isDark={isDark}
        colors={colors}
        insets={insets}
      >
        {FLEET_PLATES.map((plate) => (
          <Pressable
            key={plate}
            onPress={() => {
              haptic();
              if (platePickerFor) updateVehicle(platePickerFor, { plate });
              setPlatePickerFor(null);
            }}
            style={({ pressed }) => [
              styles.pickerRow,
              { backgroundColor: pressed ? (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)") : "transparent" },
            ]}
          >
            <View style={[styles.pickerIcon, { backgroundColor: ACCENT + "15" }]}>
              <Ionicons name="car-sport" size={14} color={ACCENT} />
            </View>
            <Text style={[styles.pickerTitle, { color: colors.text }]}>{plate}</Text>
          </Pressable>
        ))}
      </PickerSheet>

      {/* Checkpoint picker */}
      <PickerSheet
        visible={!!checkpointPickerFor}
        onClose={() => setCheckpointPickerFor(null)}
        title={lo ? "ເລືອກດ່ານປາຍທາງ" : "Select Destination Checkpoint"}
        isDark={isDark}
        colors={colors}
        insets={insets}
      >
        {CHECKPOINTS.map((c) => (
          <Pressable
            key={c.code}
            onPress={() => {
              haptic();
              if (checkpointPickerFor) updateVehicle(checkpointPickerFor, { destinationCode: c.code });
              setCheckpointPickerFor(null);
            }}
            style={({ pressed }) => [
              styles.pickerRow,
              { backgroundColor: pressed ? (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)") : "transparent" },
            ]}
          >
            <View style={[styles.pickerIcon, { backgroundColor: "rgba(2,132,199,0.12)" }]}>
              <Ionicons name="shield-checkmark" size={14} color="#0284c7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.pickerTitle, { color: colors.text }]}>{lo ? c.lo : c.en}</Text>
              <Text style={[styles.pickerMeta, { color: colors.textMuted }]}>{c.code}</Text>
            </View>
          </Pressable>
        ))}
      </PickerSheet>
    </GradientBackground>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────

function FieldLabel({
  children, lo, colors, required,
}: { children: React.ReactNode; lo: boolean; colors: any; required?: boolean }) {
  return (
    <Text style={[styles.fieldLabel, { color: colors.text }]}>
      {children}
      {required && <Text style={styles.fieldRequired}> *</Text>}
    </Text>
  );
}

function PickerSheet({
  visible, onClose, title, isDark, colors, insets, children,
}: {
  visible: boolean; onClose: () => void; title: string;
  isDark: boolean; colors: any; insets: any;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: isDark ? "#0f1224" : "#ffffff",
            paddingBottom: insets.bottom + 16,
            maxHeight: "75%",
          },
        ]}
      >
        <View style={styles.sheetHandle} />
        <View style={styles.sheetHeader}>
          <Text style={[styles.sheetTitle, { color: colors.text }]}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={6}>
            <Ionicons name="close" size={20} color={colors.textMuted} />
          </Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Header
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: H_PAD, paddingBottom: 10, gap: 10 },
  headerIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 16, fontWeight: "800" as const, letterSpacing: -0.2 },
  headerSub: { fontSize: 11, marginTop: 2 },
  closeBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },

  // Step bar
  stepBar: { paddingHorizontal: H_PAD, paddingBottom: 4 },
  stepBarTrack: { height: 3, borderRadius: 2, overflow: "hidden" },
  stepBarFill: { height: "100%", borderRadius: 2 },

  // E-Permit picker card
  permitCard: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: 12, borderRadius: 14, borderWidth: 1,
    marginTop: 10,
  },
  permitIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  permitLabel: { fontSize: 10, fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 0.4 },
  permitRef: { fontSize: 16, fontWeight: "800" as const, marginTop: 2 },
  permitSub: { fontSize: 11, marginTop: 2 },

  // Field labels
  fieldLabel: { fontSize: 11, fontWeight: "700" as const, marginTop: 14, marginBottom: 6 },
  fieldRequired: { color: "#dc2626", fontWeight: "800" as const },

  // Inputs
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: Platform.OS === "ios" ? 11 : 8 },
  inputText: { fontSize: 13 },
  inputWithIcon: { flexDirection: "row", alignItems: "center", gap: 8 },

  // Read-only / locked field
  readonlyField: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: 10, borderWidth: 1,
  },
  readonlyText: { fontSize: 13, fontWeight: "700" as const },
  readonlySub: { fontSize: 10, marginTop: 2 },
  lockChip: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  lockChipText: { fontSize: 9, fontWeight: "700" as const },

  // Quota banner
  quotaBanner: { padding: 12, borderRadius: 12, borderWidth: 1, marginTop: 14, gap: 10 },
  quotaHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  quotaTitle: { fontSize: 12, fontWeight: "800" as const },
  quotaMetricsRow: { flexDirection: "row", justifyContent: "space-between" },
  quotaMetric: { gap: 2 },
  quotaMetricLabel: { fontSize: 10, fontWeight: "600" as const },
  quotaMetricValue: { fontSize: 14, fontWeight: "800" as const },
  quotaTrack: { height: 8, borderRadius: 4, overflow: "hidden", position: "relative" },
  quotaFill: { position: "absolute", left: 0, top: 0, bottom: 0 },
  quotaFillProjected: { position: "absolute", top: 0, bottom: 0 },
  quotaLineRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  quotaLineText: { fontSize: 11, fontWeight: "700" as const },

  // Vehicles section
  vehiclesHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 18, marginBottom: 8 },
  vehiclesTitle: { fontSize: 14, fontWeight: "800" as const },
  vehiclesCount: { fontSize: 12, fontWeight: "500" as const },
  addVehicleBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  addVehicleBtnText: { fontSize: 11, fontWeight: "800" as const },

  // Vehicle card
  vehicleCard: { padding: 12, borderRadius: 14, borderWidth: 1, marginBottom: 10 },
  vehicleHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  vehicleNumChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  vehicleNumText: { fontSize: 11, fontWeight: "800" as const },
  removeBtn: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },

  fieldRow: { flexDirection: "row", gap: 10 },
  fieldHalf: { flex: 1 },

  routePin: { width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },

  // QR hint
  qrHint: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12, borderWidth: 1, marginTop: 14 },
  qrHintIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  qrHintText: { flex: 1, fontSize: 11, fontWeight: "600" as const },

  // Missing-permit inline hint (above submit)
  submitHint: { flexDirection: "row", alignItems: "flex-start", gap: 6, paddingVertical: 2 },
  submitHintText: { flex: 1, color: "#d97706", fontSize: 12, fontWeight: "700", lineHeight: 17 },

  // Bottom bar
  bottomBar: {
    flexDirection: "row", gap: 10,
    paddingHorizontal: H_PAD, paddingTop: 12,
    borderTopWidth: 1,
  },
  cancelBtn: { flex: 1, paddingVertical: 13, borderRadius: 12, alignItems: "center" },
  cancelBtnText: { fontSize: 13, fontWeight: "700" as const },
  submitBtn: {
    flex: 2,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: 13, borderRadius: 12,
    shadowColor: ACCENT, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  submitBtnText: { fontSize: 13, fontWeight: "800" as const },

  // Picker sheet
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingHorizontal: 16, paddingTop: 12,
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "rgba(0,0,0,0.15)", alignSelf: "center", marginBottom: 12 },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sheetTitle: { fontSize: 16, fontWeight: "800" as const },

  pickerRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1 },
  pickerIcon: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  pickerTitle: { fontSize: 13, fontWeight: "800" as const },
  pickerSub: { fontSize: 11, fontWeight: "600" as const, marginTop: 2 },
  pickerMeta: { fontSize: 10, fontWeight: "500" as const, marginTop: 2 },
});

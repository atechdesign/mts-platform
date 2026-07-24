import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import { InspectionChecklistForm } from "@/components/checkpoint/InspectionChecklistForm";
import { InspectionResultSheet } from "@/components/checkpoint/InspectionResultSheet";
import { ManifestDossierCard } from "@/components/checkpoint/ManifestDossierCard";
import { evaluateInspectionSubmitGate } from "@/components/checkpoint/inspectionSubmitGate";
import Colors from "@/constants/colors";
import {
  resolveManifestQr,
  submitManifestInspection,
  type CheckpointChecklistTemplate,
  type ChecklistItemResult,
  type InspectionChecklistAnswer,
  type InspectionResult,
  type ManifestDocumentBundle,
} from "@/lib/checkpoint-inspection";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";

const PRIMARY = Colors.primary;
const H_PAD = 16;
const DEFAULT_CHECKPOINT_CODE = "CP-SVK";

type ResolvedManifestState = {
  manifestId: string;
  bundle: ManifestDocumentBundle;
  template: CheckpointChecklistTemplate;
};

function haptic(style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
  if (Platform.OS !== "web") {
    Haptics.impactAsync(style);
  }
}

function text(value: unknown): string {
  const s = String(value ?? "").trim();
  return s || "";
}

function numberOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(String(value).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function initialAnswers(template: CheckpointChecklistTemplate): Record<string, InspectionChecklistAnswer> {
  return Object.fromEntries(
    template.items.map((item) => [
      item.key,
      {
        key: item.key,
        result: "na" as ChecklistItemResult,
        value: item.inputType === "number" ? "" : null,
        notes: "",
      },
    ]),
  );
}

function hasBlockingFailure(
  template: CheckpointChecklistTemplate | null,
  answers: Record<string, InspectionChecklistAnswer>,
): boolean {
  if (!template) return false;
  return template.items.some(
    (item) => item.blocksClearanceOnFail && answers[item.key]?.result === "fail",
  );
}

function missingRequiredItems(
  template: CheckpointChecklistTemplate | null,
  answers: Record<string, InspectionChecklistAnswer>,
): string[] {
  if (!template) return [];
  return template.items
    .filter((item) => item.required && answers[item.key]?.result === "na")
    .map((item) => item.labelLao || item.key);
}

function resultCopy(result: InspectionResult, lo: boolean): string {
  if (result === "pass") return lo ? "ຜ່ານ" : "Pass";
  if (result === "fail") return lo ? "ບໍ່ຜ່ານ" : "Fail";
  return lo ? "ພັກລໍຖ້າກວດ" : "Hold";
}

export default function CheckpointDutiesScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";

  const scanInputRef = useRef<TextInput>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanLock, setScanLock] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resolved, setResolved] = useState<ResolvedManifestState | null>(null);
  const [answers, setAnswers] = useState<Record<string, InspectionChecklistAnswer>>({});
  const [inspectionResult, setInspectionResult] = useState<InspectionResult>("hold");
  const [actualWeight, setActualWeight] = useState("");
  const [plateSeen, setPlateSeen] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [savedResult, setSavedResult] = useState<InspectionResult | null>(null);
  const [resultVisible, setResultVisible] = useState(false);

  const blockingFailure = useMemo(
    () => hasBlockingFailure(resolved?.template ?? null, answers),
    [answers, resolved?.template],
  );

  const finalResult: InspectionResult = blockingFailure ? "fail" : inspectionResult;

  // Drives the inline hint and the disabled submit button so field officers get
  // visible feedback instead of an Alert that never renders on Expo web. Logic
  // lives in a pure, unit-tested helper (inspectionSubmitGate).
  const { missingRequired, needsFailNote, canSubmit: gateOk } = useMemo(
    () =>
      evaluateInspectionSubmitGate({
        template: resolved?.template ?? null,
        answers,
        finalResult,
        notes,
        lo,
      }),
    [resolved?.template, answers, finalResult, notes, lo],
  );
  const canSubmit = gateOk && !submitting;

  useEffect(() => {
    if (!resolved) return;
    setAnswers(initialAnswers(resolved.template));
    setInspectionResult("hold");
    setActualWeight(
      text(
        resolved.bundle.manifest?.actual_weight ??
          resolved.bundle.manifest?.actualWeight ??
          "",
      ),
    );
    setPlateSeen(text(resolved.bundle.manifest?.plate));
    setNotes("");
  }, [resolved]);

  const updateAnswer = useCallback(
    (key: string, patch: Partial<InspectionChecklistAnswer>) => {
      setAnswers((prev) => ({
        ...prev,
        [key]: {
          key,
          result: prev[key]?.result ?? "na",
          value: prev[key]?.value ?? null,
          notes: prev[key]?.notes ?? "",
          ...patch,
        },
      }));
    },
    [],
  );

  const openScanner = async () => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert(
          lo ? "ຕ້ອງການສິດເຂົ້າເຖິງກ້ອງ" : "Camera permission needed",
          lo
            ? "ກະລຸນາອະນຸຍາດກ້ອງ ຫຼື ປ້ອນເລກ Manifest ດ້ວຍມື"
            : "Please allow camera access, or enter the manifest code manually.",
        );
        scanInputRef.current?.focus();
        return;
      }
    }
    setScanLock(false);
    setScannerOpen(true);
  };

  const resolveQr = async (raw: string) => {
    const q = raw.trim();
    if (!q || loading) return;
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    try {
      const next = await resolveManifestQr(q);
      setResolved({
        manifestId: next.manifestId,
        bundle: next.bundle,
        template: next.template,
      });
      setManualCode("");
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err: any) {
      Alert.alert(
        lo ? "ບໍ່ສາມາດໂຫຼດ Manifest" : "Manifest not found",
        String(err?.message ?? (lo ? "ກວດ QR ຫຼື ເລກ Manifest ອີກຄັ້ງ" : "Check the QR or manifest id.")),
      );
    } finally {
      setLoading(false);
    }
  };

  const onBarcodeScanned = ({ data }: { data: string }) => {
    if (scanLock) return;
    setScanLock(true);
    setScannerOpen(false);
    resolveQr(data);
  };

  const submitInspection = async () => {
    if (!resolved || submitting) return;
    const missing = missingRequiredItems(resolved.template, answers);
    if (missing.length > 0) {
      Alert.alert(
        lo ? "ກວດ checklist ຍັງບໍ່ຄົບ" : "Checklist incomplete",
        `${missing.slice(0, 3).join("\n")}${missing.length > 3 ? "\n..." : ""}`,
      );
      return;
    }
    if (finalResult === "fail" && !notes.trim()) {
      Alert.alert(
        lo ? "ຕ້ອງມີເຫດຜົນ" : "Reason required",
        lo ? "ການກວດບໍ່ຜ່ານຕ້ອງລະບຸບັນທຶກ" : "Failed inspections require a note.",
      );
      return;
    }

    haptic(Haptics.ImpactFeedbackStyle.Heavy);
    setSubmitting(true);
    try {
      await submitManifestInspection({
        manifestId: resolved.manifestId,
        checkpointCode:
          text(resolved.bundle.manifest?.checkpoint_id ?? resolved.bundle.manifest?.checkpointId) ||
          DEFAULT_CHECKPOINT_CODE,
        checklistTemplateId: resolved.template.id,
        result: finalResult,
        actualWeight: numberOrNull(actualWeight),
        plateSeen: plateSeen.trim() || null,
        notes: notes.trim() || null,
        items: Object.values(answers),
      });
      setSavedResult(finalResult);
      setResultVisible(true);
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err: any) {
      Alert.alert(
        lo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Save failed",
        String(err?.message ?? (lo ? "ລອງໃໝ່ອີກຄັ້ງ" : "Please try again.")),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GradientBackground>
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <Pressable
          onPress={() => {
            haptic();
            router.back();
          }}
          style={[
            styles.backBtn,
            { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)" },
          ]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {lo ? "ກວດ Manifest ທີ່ດ່ານ" : "Manifest Inspection"}
          </Text>
          <Text style={[styles.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
            {lo ? "ສະແກນ QR · ເບິ່ງເອກະສານ · ກອກ checklist" : "Scan QR · Review documents · Submit checklist"}
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 },
        ]}
      >
        <View style={[styles.heroCard, { backgroundColor: PRIMARY }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroLabel}>
              {lo ? "ເຈົ້າໜ້າທີ່ດ່ານ" : "Checkpoint officer"}
            </Text>
            <Text style={styles.heroTitle}>
              {lo ? "ກວດລົດຈາກ Transport Manifest" : "Inspect truck from manifest QR"}
            </Text>
            <Text style={styles.heroSub}>
              {lo
                ? "QR ຈະໂຫຼດ Manifest, ເອກະສານ, ແລະ checklist ຕົວຈິງ"
                : "QR loads the live manifest, documents, and active checklist."}
            </Text>
          </View>
          <View style={styles.heroIcon}>
            <Ionicons name="shield-checkmark" size={30} color="#ffffff" />
          </View>
        </View>

        <Pressable
          onPress={openScanner}
          style={({ pressed }) => [
            styles.scanCard,
            {
              backgroundColor: isDark ? "rgba(15,118,110,0.12)" : "rgba(15,118,110,0.06)",
              borderColor: "rgba(15,118,110,0.38)",
              opacity: pressed ? 0.92 : 1,
            },
          ]}
        >
          <View style={styles.scanIconBox}>
            <Ionicons name="qr-code" size={31} color="#0f766e" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.scanTitle, { color: colors.text }]}>
              {lo ? "ສະແກນ QR Manifest" : "Scan Manifest QR"}
            </Text>
            <Text style={[styles.scanSub, { color: colors.textMuted }]}>
              {lo ? "ຮອງຮັບ signed URL, JSON payload, ແລະ QTM ID" : "Supports signed URL, JSON payload, and QTM ID"}
            </Text>
          </View>
          <View style={styles.scanButton} accessibilityRole="button">
            <Ionicons name="scan" size={20} color="#ffffff" />
            <Text style={styles.scanButtonText}>
              {lo ? "ເປີດກ້ອງ" : "Open camera"}
            </Text>
          </View>
        </Pressable>
        <Text style={[styles.scanHelpText, { color: colors.textMuted }]}>
          {lo
            ? "ກົດປຸ່ມ ເປີດກ້ອງ ເພື່ອສະແກນ QR; ຖ້າກ້ອງໃຊ້ບໍ່ໄດ້ ໃຫ້ປ້ອນ QTM ID ດ້ານລຸ່ມ"
            : "Tap Open camera to scan. If camera is unavailable, enter the QTM id below."}
        </Text>

        <View style={styles.manualRow}>
          <View
            style={[
              styles.manualInputWrap,
              {
                backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#ffffff",
                borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)",
              },
            ]}
          >
            <Ionicons name="keypad-outline" size={16} color={colors.textMuted} />
            <TextInput
              ref={scanInputRef}
              value={manualCode}
              onChangeText={setManualCode}
              placeholder={lo ? "QTM-2026-001 ຫຼື /verify/token" : "QTM-2026-001 or /verify/token"}
              placeholderTextColor={colors.textMuted}
              style={[styles.manualInput, { color: colors.text }]}
              returnKeyType="search"
              autoCapitalize="characters"
              onSubmitEditing={() => resolveQr(manualCode)}
            />
          </View>
          <Pressable
            onPress={() => resolveQr(manualCode)}
            disabled={loading || !manualCode.trim()}
            style={({ pressed }) => [
              styles.lookupButton,
              {
                backgroundColor: PRIMARY,
                opacity: loading || !manualCode.trim() ? 0.45 : pressed ? 0.85 : 1,
              },
            ]}
          >
            <Ionicons name={loading ? "sync" : "search"} size={17} color="#ffffff" />
          </Pressable>
        </View>

        {resolved ? (
          <>
            <ManifestDossierCard
              bundle={resolved.bundle}
              lo={lo}
              isDark={isDark}
              colors={colors}
            />

            <View
              style={[
                styles.observationCard,
                {
                  backgroundColor: isDark ? "rgba(255,255,255,0.055)" : "#ffffff",
                  borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.08)",
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {lo ? "ຂໍ້ມູນກວດພົບໜ້າດ່ານ" : "Observed at checkpoint"}
              </Text>
              <View style={styles.fieldGrid}>
                <View style={styles.field}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
                    {lo ? "ນ້ຳໜັກຊັ່ງຈິງ" : "Actual weight"}
                  </Text>
                  <TextInput
                    value={actualWeight}
                    onChangeText={setActualWeight}
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="decimal-pad"
                    style={[
                      styles.fieldInput,
                      {
                        color: colors.text,
                        borderColor: colors.divider,
                        backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#f8fafc",
                      },
                    ]}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
                    {lo ? "ທະບຽນທີ່ເຫັນ" : "Plate seen"}
                  </Text>
                  <TextInput
                    value={plateSeen}
                    onChangeText={setPlateSeen}
                    placeholder={lo ? "ປ້າຍທະບຽນ" : "Vehicle plate"}
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="characters"
                    style={[
                      styles.fieldInput,
                      {
                        color: colors.text,
                        borderColor: colors.divider,
                        backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#f8fafc",
                      },
                    ]}
                  />
                </View>
              </View>
            </View>

            <InspectionChecklistForm
              template={resolved.template}
              answers={answers}
              onChange={updateAnswer}
              lo={lo}
              isDark={isDark}
              colors={colors}
            />

            <View
              style={[
                styles.submitCard,
                {
                  backgroundColor: isDark ? "rgba(255,255,255,0.055)" : "#ffffff",
                  borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.08)",
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {lo ? "ສະຫຼຸບຜົນການກວດ" : "Inspection result"}
              </Text>
              <View style={styles.resultRow}>
                {(["pass", "hold", "fail"] as InspectionResult[]).map((result) => {
                  const active = finalResult === result;
                  const color =
                    result === "pass" ? "#059669" : result === "fail" ? "#dc2626" : "#d97706";
                  return (
                    <Pressable
                      key={result}
                      onPress={() => {
                        haptic();
                        setInspectionResult(result);
                      }}
                      style={[
                        styles.resultButton,
                        {
                          borderColor: active ? color : colors.divider,
                          backgroundColor: active ? `${color}18` : "transparent",
                        },
                      ]}
                    >
                      <Text style={[styles.resultButtonText, { color: active ? color : colors.textMuted }]}>
                        {resultCopy(result, lo)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {blockingFailure ? (
                <Text style={styles.blockingText}>
                  {lo
                    ? "ມີລາຍການສຳຄັນທີ່ບໍ່ຜ່ານ — ຜົນລວມຈະເປັນ Fail"
                    : "A blocking item failed. Final result is forced to Fail."}
                </Text>
              ) : null}
              <TextInput
                value={notes}
                onChangeText={setNotes}
                multiline
                placeholder={lo ? "ບັນທຶກລວມ / ເຫດຜົນຖ້າບໍ່ຜ່ານ" : "Overall note / failure reason"}
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.notesInput,
                  {
                    color: colors.text,
                    borderColor: colors.divider,
                    backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#f8fafc",
                  },
                ]}
              />
              {!submitting && missingRequired.length > 0 ? (
                <View style={styles.submitHint}>
                  <Ionicons name="alert-circle" size={16} color="#d97706" />
                  <Text style={styles.submitHintText}>
                    {lo
                      ? `ຍັງເຫຼືອ ${missingRequired.length} ຂໍ້ທີ່ຕ້ອງກວດ (ເລືອກ "ຜ່ານ" ຫຼື "ບໍ່ຜ່ານ"): ${missingRequired.slice(0, 3).join(", ")}${missingRequired.length > 3 ? "…" : ""}`
                      : `${missingRequired.length} required item(s) left — mark Pass or Fail: ${missingRequired.slice(0, 3).join(", ")}${missingRequired.length > 3 ? "…" : ""}`}
                  </Text>
                </View>
              ) : null}
              {!submitting && missingRequired.length === 0 && needsFailNote ? (
                <View style={styles.submitHint}>
                  <Ionicons name="alert-circle" size={16} color="#dc2626" />
                  <Text style={[styles.submitHintText, { color: "#dc2626" }]}>
                    {lo
                      ? "ການກວດບໍ່ຜ່ານ ຕ້ອງລະບຸເຫດຜົນໃນຊ່ອງບັນທຶກລວມຂ້າງເທິງ"
                      : "A failed inspection requires a note above."}
                  </Text>
                </View>
              ) : null}
              <Pressable
                onPress={submitInspection}
                disabled={!canSubmit}
                style={({ pressed }) => [
                  styles.submitButton,
                  { opacity: !canSubmit ? 0.45 : pressed ? 0.88 : 1 },
                ]}
              >
                <Ionicons name={submitting ? "sync" : "cloud-upload"} size={18} color="#ffffff" />
                <Text style={styles.submitButtonText}>
                  {submitting
                    ? lo ? "ກຳລັງບັນທຶກ..." : "Saving..."
                    : lo ? "ບັນທຶກຜົນການກວດ" : "Submit inspection"}
                </Text>
              </Pressable>
            </View>
          </>
        ) : (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: isDark ? "rgba(255,255,255,0.045)" : "#ffffff",
                borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)",
              },
            ]}
          >
            <Ionicons name="scan-circle-outline" size={46} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              {lo ? "ລໍຖ້າສະແກນ Manifest" : "Waiting for manifest scan"}
            </Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              {lo
                ? "ສະແກນ QR ຈາກໜ້າ Transport Manifest ຫຼື ປ້ອນ QTM ID"
                : "Scan the QR from Transport Manifest, or enter a QTM id."}
            </Text>
          </View>
        )}
      </ScrollView>

      <Modal
        visible={scannerOpen}
        animationType="slide"
        onRequestClose={() => setScannerOpen(false)}
      >
        <View style={styles.scannerRoot}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={scannerOpen ? onBarcodeScanned : undefined}
          />
          <View style={[styles.scannerHeader, { paddingTop: insets.top + 12 }]}>
            <Pressable
              onPress={() => setScannerOpen(false)}
              style={styles.scannerClose}
              hitSlop={10}
            >
              <Ionicons name="close" size={24} color="#ffffff" />
            </Pressable>
            <Text style={styles.scannerTitle}>
              {lo ? "ສະແກນ QR Manifest" : "Scan Manifest QR"}
            </Text>
            <View style={{ width: 40 }} />
          </View>
          <View style={styles.scannerReticleWrap} pointerEvents="none">
            <View style={styles.scannerReticle}>
              <View style={[styles.reticleCorner, styles.reticleTL]} />
              <View style={[styles.reticleCorner, styles.reticleTR]} />
              <View style={[styles.reticleCorner, styles.reticleBL]} />
              <View style={[styles.reticleCorner, styles.reticleBR]} />
            </View>
            <Text style={styles.scannerHint}>
              {lo ? "ວາງ QR ໃຫ້ຢູ່ໃນກອບ" : "Align the QR within the frame"}
            </Text>
          </View>
        </View>
      </Modal>

      <InspectionResultSheet
        visible={resultVisible}
        result={savedResult}
        manifestId={resolved?.manifestId}
        lo={lo}
        onClose={() => {
          setResultVisible(false);
          setResolved(null);
          setSavedResult(null);
          setManualCode("");
        }}
      />
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: H_PAD,
    paddingBottom: 12,
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  headerSub: {
    marginTop: 2,
    fontSize: 11,
  },
  content: {
    paddingHorizontal: H_PAD,
    gap: 12,
  },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    padding: 16,
    gap: 14,
  },
  heroLabel: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 11,
    fontWeight: "700",
  },
  heroTitle: {
    marginTop: 4,
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26,
  },
  heroSub: {
    marginTop: 6,
    color: "rgba(255,255,255,0.86)",
    fontSize: 12,
    lineHeight: 18,
  },
  heroIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  scanCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: "dashed",
  },
  scanIconBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(15,118,110,0.14)",
  },
  scanTitle: {
    fontSize: 14,
    fontWeight: "900",
  },
  scanSub: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 16,
  },
  scanButton: {
    minWidth: 108,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 12,
    backgroundColor: "#0f766e",
  },
  scanButtonText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "900",
  },
  scanHelpText: {
    marginTop: -4,
    paddingHorizontal: 2,
    fontSize: 11,
    lineHeight: 16,
  },
  manualRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  manualInputWrap: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  manualInput: {
    flex: 1,
    fontSize: 13,
  },
  lookupButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  observationCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "900",
  },
  fieldGrid: {
    flexDirection: "row",
    gap: 10,
  },
  field: {
    flex: 1,
    gap: 6,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: "700",
  },
  fieldInput: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  submitCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  resultRow: {
    flexDirection: "row",
    gap: 8,
  },
  resultButton: {
    flex: 1,
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  resultButtonText: {
    fontSize: 13,
    fontWeight: "900",
  },
  blockingText: {
    color: "#dc2626",
    fontSize: 12,
    fontWeight: "800",
    lineHeight: 18,
  },
  submitHint: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    paddingVertical: 2,
  },
  submitHintText: {
    flex: 1,
    color: "#d97706",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 17,
  },
  notesInput: {
    minHeight: 78,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    textAlignVertical: "top",
  },
  submitButton: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: PRIMARY,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  submitButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "900",
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 22,
    alignItems: "center",
  },
  emptyTitle: {
    marginTop: 10,
    fontSize: 15,
    fontWeight: "900",
    textAlign: "center",
  },
  emptySub: {
    marginTop: 5,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  scannerRoot: {
    flex: 1,
    backgroundColor: "#000000",
  },
  scannerHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  scannerClose: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  scannerTitle: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "900",
  },
  scannerReticleWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
  },
  scannerReticle: {
    width: 240,
    height: 240,
    position: "relative",
  },
  reticleCorner: {
    position: "absolute",
    width: 42,
    height: 42,
    borderColor: "#ffffff",
  },
  reticleTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 12,
  },
  reticleTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 12,
  },
  reticleBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 12,
  },
  reticleBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 12,
  },
  scannerHint: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.42)",
    overflow: "hidden",
  },
});

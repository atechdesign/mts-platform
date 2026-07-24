import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LaoText as Text } from "@/components/LaoText";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import {
  ApprovalApiError,
  type ApprovalDocType,
  type OtpChannel,
  confirmApprovalOtp,
  getCurrentApprovalContact,
  requestApprovalOtp,
} from "@/lib/approval-otp";

interface ApprovalOtpSheetProps {
  visible: boolean;
  docType: ApprovalDocType;
  entityId: string;
  stepIndex: number;
  itemLabel: string;
  itemSubtitle?: string;
  onApproved: (updatedDoc: any) => void;
  onClose: () => void;
}

interface ContactProfile {
  email: string;
  phone: string;
}

const RESEND_COOLDOWN = 60;
const OTP_DIGIT_COUNT = 6;

function errorLabel(
  code: string,
  lo: boolean,
  attemptsLeft?: number,
  serverMessage?: string,
): string {
  const map: Record<string, { lo: string; en: string }> = {
    signature_not_enrolled: {
      lo: "ທ່ານຍັງບໍ່ມີລາຍເຊັນໃນລະບົບ",
      en: "You have not enrolled a signature yet",
    },
    no_delivery_channel: {
      lo: "ບັນຊີນີ້ບໍ່ມີຊ່ອງທາງນີ້ສຳລັບ OTP",
      en: "This account does not have that OTP delivery channel",
    },
    invalid_channel: {
      lo: "ຊ່ອງທາງ OTP ບໍ່ຖືກຕ້ອງ",
      en: "Invalid OTP delivery channel",
    },
    otp_cooldown: {
      lo: "ຫາກໍສົ່ງ OTP ໄປແລ້ວ",
      en: "OTP was just sent",
    },
    otp_expired: {
      lo: "ລະຫັດ OTP ໝົດອາຍຸ",
      en: "OTP has expired",
    },
    otp_no_challenge: {
      lo: "ບໍ່ພົບ OTP ທີ່ກຳລັງໃຊ້ງານ",
      en: "No active OTP found",
    },
    otp_too_many_attempts: {
      lo: "ໃສ່ OTP ຜິດຫຼາຍເກີນໄປ",
      en: "Too many wrong OTP attempts",
    },
    taxris_unpaid: {
      lo: "ຕ້ອງຊຳລະ TaxRIS ໃຫ້ສຳເລັດກ່ອນອອກໃບອະນຸຍາດ",
      en: "TaxRIS payment must be completed before issuing the permit",
    },
    not_awaiting: {
      lo: "ໃບນີ້ບໍ່ໄດ້ຢູ່ສະຖານະລໍຖ້າອະນຸມັດ/ອອກໃບແລ້ວ",
      en: "This document is not waiting for approval or permit issuing",
    },
    not_found: {
      lo: "ບໍ່ພົບເອກະສານນີ້",
      en: "Document not found",
    },
    step_already_completed: {
      lo: "ຂັ້ນຕອນນີ້ອະນຸມັດແລ້ວ",
      en: "This step has already been approved",
    },
    step_not_active: {
      lo: "ຂັ້ນຕອນນີ້ຍັງບໍ່ແມ່ນຂັ້ນຕອນທີ່ກຳລັງລໍຖ້າ",
      en: "This is not the active approval step",
    },
    not_assigned_approver: {
      lo: "ບັນຊີນີ້ບໍ່ແມ່ນຜູ້ອະນຸມັດຂອງຂັ້ນຕອນນີ້",
      en: "This account is not assigned to approve this step",
    },
  };
  if (code === "otp_invalid") {
    return lo
      ? `OTP ບໍ່ຖືກຕ້ອງ (ເຫຼືອ ${attemptsLeft ?? 0} ຄັ້ງ)`
      : `Wrong OTP (${attemptsLeft ?? 0} attempts left)`;
  }
  const found = map[code];
  return found ? (lo ? found.lo : found.en) : serverMessage || code;
}

export function ApprovalOtpSheet({
  visible,
  docType,
  entityId,
  stepIndex,
  itemLabel,
  itemSubtitle,
  onApproved,
  onClose,
}: ApprovalOtpSheetProps) {
  const insets = useSafeAreaInsets();
  const { language } = useLanguage();
  const { colors, isDark } = useTheme();
  const lo = language === "lo";

  const [loadingContact, setLoadingContact] = useState(false);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<OtpChannel | null>(null);
  const [channel, setChannel] = useState<OtpChannel | null>(null);
  const [contact, setContact] = useState<ContactProfile>({ email: "", phone: "" });
  const [contactDisplay, setContactDisplay] = useState("");
  const [contactMasked, setContactMasked] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notEnrolled, setNotEnrolled] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const otpInputRef = useRef<TextInput>(null);

  const bg = isDark ? "#0d1117" : "#ffffff";
  const fieldBg = isDark ? "rgba(255,255,255,0.05)" : "#f8fafc";
  const border = isDark ? "rgba(255,255,255,0.1)" : "#e2e8f0";
  const activeBg = isDark ? "rgba(127,170,255,0.16)" : "rgba(0,53,189,0.08)";
  const smsPendingLookupLabel = lo
    ? "ໃຊ້ເບີໂທໃນບັນຊີເມື່ອສົ່ງ OTP"
    : "Use account phone when sending OTP";

  const selectedDestination =
    selectedChannel === "sms"
      ? contact.phone
      : selectedChannel === "email"
        ? contact.email
        : "";
  const otpDigits = useMemo(
    () =>
      Array.from(
        { length: OTP_DIGIT_COUNT },
        (_, index) => otp[index] ?? "",
      ),
    [otp],
  );

  const reset = useCallback(() => {
    setLoadingContact(false);
    setSending(false);
    setVerifying(false);
    setSelectedChannel(null);
    setChannel(null);
    setContact({ email: "", phone: "" });
    setContactDisplay("");
    setContactMasked("");
    setDevCode(null);
    setOtp("");
    setComment("");
    setError(null);
    setNotEnrolled(false);
    setResendIn(0);
  }, []);

  const chooseChannel = useCallback(
    (next: OtpChannel) => {
      if (sending || verifying || resendIn > 0) return;
      setSelectedChannel(next);
      setError(null);
      if (channel) {
        setChannel(null);
        setContactDisplay("");
        setContactMasked("");
        setDevCode(null);
        setOtp("");
      }
    },
    [channel, resendIn, sending, verifying],
  );

  const handleOtpChange = useCallback((value: string) => {
    setOtp(value.replace(/[^0-9]/g, "").slice(0, OTP_DIGIT_COUNT));
    setError(null);
  }, []);

  const requestOtp = useCallback(async () => {
    if (!entityId) return;
    if (
      !selectedChannel ||
      (selectedChannel === "email" && !selectedDestination)
    ) {
      setError(
        lo
          ? "ກະລຸນາເລືອກ SMS ຫຼື ອີເມລກ່ອນ"
          : "Choose SMS or email before sending OTP",
      );
      return;
    }

    setSending(true);
    setError(null);
    setDevCode(null);
    setNotEnrolled(false);
    try {
      const result = await requestApprovalOtp({
        docType,
        entityId,
        stepIndex,
        channel: selectedChannel,
        showDevCode: true,
      });
      setChannel(result.channel);
      setContactDisplay(result.contact || selectedDestination);
      setContactMasked(result.contactMasked || "");
      if (result.contact) {
        setContact((current) =>
          result.channel === "sms"
            ? { ...current, phone: result.contact || current.phone }
            : { ...current, email: result.contact || current.email },
        );
      }
      setDevCode(result.devCode ?? null);
      setResendIn(RESEND_COOLDOWN);
    } catch (err) {
      if (err instanceof ApprovalApiError) {
        if (err.info.code === "signature_not_enrolled") setNotEnrolled(true);
        if (err.info.retryAfterSec) setResendIn(err.info.retryAfterSec);
        setError(
          errorLabel(
            err.info.code,
            lo,
            err.info.attemptsLeft,
            err.info.message,
          ),
        );
      } else {
        setError(lo ? "ສົ່ງ OTP ບໍ່ສຳເລັດ" : "Failed to send OTP");
      }
    } finally {
      setSending(false);
    }
  }, [docType, entityId, stepIndex, lo, selectedChannel, selectedDestination]);

  useEffect(() => {
    let cancelled = false;
    if (!visible) {
      reset();
      return () => {
        cancelled = true;
      };
    }

    setLoadingContact(true);
    void getCurrentApprovalContact()
      .then((next) => {
        if (cancelled) return;
        setContact(next);
        if (next.phone && !next.email) {
          setSelectedChannel("sms");
        } else if (!next.phone && next.email) {
          setSelectedChannel("email");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(
            lo
              ? "ບໍ່ສາມາດໂຫຼດເບີໂທ/ອີເມລຂອງທ່ານໄດ້"
              : "Could not load your phone/email",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingContact(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, reset, lo]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resendIn]);

  const submit = useCallback(async () => {
    if (otp.length !== OTP_DIGIT_COUNT || !channel) return;
    setVerifying(true);
    setError(null);
    try {
      const result = await confirmApprovalOtp({
        docType,
        entityId,
        stepIndex,
        otp,
        comment: comment.trim() || undefined,
      });
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      onApproved(result.calc ?? result.permit ?? result);
      onClose();
      Alert.alert(
        lo ? "ສຳເລັດ" : "Success",
        lo ? "ອະນຸມັດ ແລະ ໃສ່ລາຍເຊັນແລ້ວ" : "Approved and signed successfully",
      );
    } catch (err) {
      setOtp("");
      if (err instanceof ApprovalApiError) {
        setError(
          errorLabel(
            err.info.code,
            lo,
            err.info.attemptsLeft,
            err.info.message,
          ),
        );
      } else {
        setError(lo ? "ອະນຸມັດບໍ່ສຳເລັດ" : "Approval failed");
      }
    } finally {
      setVerifying(false);
    }
  }, [otp, channel, docType, entityId, stepIndex, comment, onApproved, onClose, lo]);

  const canSend =
    Boolean(selectedChannel) &&
    (selectedChannel === "sms" || Boolean(selectedDestination)) &&
    !loadingContact &&
    !sending &&
    resendIn <= 0;
  const canSubmit =
    otp.length === OTP_DIGIT_COUNT &&
    Boolean(channel) &&
    !verifying &&
    !sending &&
    !notEnrolled;

  const renderChannelOption = (option: OtpChannel) => {
    const enabled = option === "sms" ? true : Boolean(contact.email);
    const active = selectedChannel === option;
    const value =
      option === "sms"
        ? contact.phone || smsPendingLookupLabel
        : contact.email || (lo ? "ບໍ່ມີອີເມລ" : "No email address");
    const label =
      option === "sms"
        ? lo
          ? "SMS"
          : "SMS"
        : lo
          ? "ອີເມລ"
          : "Email";
    const iconName = option === "sms" ? "phone-portrait-outline" : "mail-outline";

    return (
      <Pressable
        key={option}
        style={({ pressed }) => [
          st.channelCard,
          {
            backgroundColor: active ? activeBg : fieldBg,
            borderColor: active ? colors.primary : border,
            opacity: enabled && !sending && !verifying && resendIn <= 0 ? (pressed ? 0.86 : 1) : 0.55,
          },
        ]}
        disabled={!enabled || sending || verifying || resendIn > 0}
        onPress={() => chooseChannel(option)}
        accessibilityRole="button"
        accessibilityLabel={
          option === "sms"
            ? lo
              ? "ເລືອກສົ່ງ OTP ຜ່ານ SMS"
              : "Send OTP by SMS"
            : lo
              ? "ເລືອກສົ່ງ OTP ຜ່ານອີເມລ"
              : "Send OTP by email"
        }
      >
        <View style={[st.channelIcon, { backgroundColor: active ? colors.primary : colors.primaryMuted }]}>
          <Ionicons name={iconName as any} size={17} color={active ? "#fff" : colors.primary} />
        </View>
        <View style={st.channelTextWrap}>
          <Text style={[st.channelLabel, { color: colors.text }]}>{label}</Text>
          <Text style={[st.channelValue, { color: colors.textSecondary }]} numberOfLines={2}>
            {loadingContact ? (lo ? "ກຳລັງໂຫຼດ..." : "Loading...") : value}
          </Text>
        </View>
      </Pressable>
    );
  };

  const renderOtpSlots = () => (
    <Pressable
      style={st.otpSlotPressable}
      disabled={!channel || verifying}
      onPress={() => otpInputRef.current?.focus()}
      accessibilityRole="button"
      accessibilityLabel={lo ? "ໃສ່ລະຫັດ OTP 6 ຫຼັກ" : "Enter six digit OTP"}
    >
      <TextInput
        ref={otpInputRef}
        style={st.otpHiddenInput}
        value={otp}
        onChangeText={handleOtpChange}
        keyboardType="number-pad"
        maxLength={OTP_DIGIT_COUNT}
        editable={!verifying && Boolean(channel)}
        textContentType="oneTimeCode"
        caretHidden
        contextMenuHidden={false}
      />
      <View style={st.otpSlotsRow} pointerEvents="none">
        {otpDigits.map((digit, index) => {
          const active = Boolean(channel) && otp.length === index && !verifying;
          const filled = Boolean(digit);
          return (
            <View
              key={index}
              style={[
                st.otpSlot,
                {
                  backgroundColor: filled || active ? activeBg : fieldBg,
                  borderColor: active ? colors.primary : border,
                  opacity: channel ? 1 : 0.55,
                },
              ]}
            >
              <Text
                style={[
                  st.otpDigit,
                  { color: filled ? colors.text : colors.textMuted },
                ]}
              >
                {digit}
              </Text>
            </View>
          );
        })}
      </View>
    </Pressable>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={st.backdrop}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={st.scrim} onPress={onClose} />
        <View style={[st.sheet, { backgroundColor: bg, paddingBottom: insets.bottom + 16 }]}>
          <View style={[st.handle, { backgroundColor: isDark ? "#2a2f37" : "#d9e0ea" }]} />
          <View style={st.header}>
            <View style={[st.iconWrap, { backgroundColor: colors.primary }]}>
              <Ionicons name="shield-checkmark" size={28} color="#fff" />
            </View>
            <Text style={[st.title, { color: colors.text }]}>
              {lo ? "ອະນຸມັດ ແລະ ເຊັນດ້ວຍ OTP" : "Approve & Sign with OTP"}
            </Text>
            <Text style={[st.subtitle, { color: colors.textMuted }]} numberOfLines={3}>
              {itemLabel}
              {itemSubtitle ? `\n${itemSubtitle}` : ""}
            </Text>
          </View>

          {notEnrolled ? (
            <View style={[st.notice, { backgroundColor: "#fef3c7", borderColor: "#f59e0b" }]}>
              <Ionicons name="create-outline" size={18} color="#b45309" />
              <Text style={[st.noticeText, { color: "#92400e" }]}>
                {lo
                  ? "ກະລຸນາເພີ່ມລາຍເຊັນກ່ອນອະນຸມັດ"
                  : "Add your signature before approving"}
              </Text>
            </View>
          ) : (
            <>
              <View style={st.channelSection}>
                <Text style={[st.sectionLabel, { color: colors.textMuted }]}>
                  {lo ? "ເລືອກຊ່ອງທາງຮັບ OTP" : "Choose OTP delivery"}
                </Text>
                <View style={st.channelGrid}>
                  {renderChannelOption("sms")}
                  {renderChannelOption("email")}
                </View>
              </View>

              <View style={[st.deliveryBox, { backgroundColor: fieldBg, borderColor: border }]}>
                <Ionicons
                  name={channel === "email" ? "mail-outline" : "phone-portrait-outline"}
                  size={18}
                  color={colors.primary}
                />
                <Text style={[st.deliveryText, { color: colors.textSecondary }]}>
                  {sending
                    ? lo
                      ? "ກຳລັງສົ່ງ OTP..."
                      : "Sending OTP..."
                    : channel
                      ? `${lo ? "ສົ່ງ OTP ໄປທີ່" : "OTP sent to"} ${contactDisplay || contactMasked}`
                      : selectedChannel === "sms"
                        ? lo
                          ? "ຈະສົ່ງ OTP ໄປຫາເບີໂທໃນບັນຊີ"
                          : "OTP will be sent to the phone number on this account"
                        : selectedDestination
                        ? `${lo ? "ຈະສົ່ງ OTP ໄປທີ່" : "OTP will be sent to"} ${selectedDestination}`
                        : lo
                          ? "ເລືອກ SMS ຫຼື ອີເມລກ່ອນ"
                          : "Choose SMS or email first"}
                </Text>
                {sending && <ActivityIndicator size="small" color={colors.primary} />}
              </View>

              {devCode && (
                <View
                  style={[
                    st.devBox,
                    {
                      backgroundColor: isDark
                        ? "rgba(0,53,189,0.14)"
                        : "rgba(0,53,189,0.06)",
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <Ionicons name="keypad-outline" size={16} color={colors.primary} />
                  <Text style={[st.devText, { color: colors.textSecondary }]}>
                    DEV OTP:
                  </Text>
                  <Text style={[st.devCodeText, { color: colors.primary }]}>
                    {devCode}
                  </Text>
                </View>
              )}

              {renderOtpSlots()}

              <TextInput
                style={[st.commentInput, { backgroundColor: fieldBg, borderColor: border, color: colors.text }]}
                value={comment}
                onChangeText={setComment}
                placeholder={lo ? "ໝາຍເຫດ (ທາງເລືອກ)" : "Comment (optional)"}
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                editable={!verifying}
              />
            </>
          )}

          {error && (
            <Text style={st.errorText} numberOfLines={3}>
              {error}
            </Text>
          )}

          <View style={st.actions}>
            {notEnrolled ? (
              <Pressable
                style={[st.primaryBtn, { backgroundColor: colors.primary }]}
                onPress={() => {
                  onClose();
                  router.push("/my-signature" as any);
                }}
                accessibilityRole="button"
              >
                <Ionicons name="create-outline" size={16} color="#fff" />
                <Text style={st.primaryText}>{lo ? "ໄປເພີ່ມລາຍເຊັນ" : "Add Signature"}</Text>
              </Pressable>
            ) : (
              <>
                <Pressable
                  style={[st.secondaryBtn, { borderColor: canSend ? colors.primary : border }]}
                  disabled={!canSend}
                  onPress={() => void requestOtp()}
                  accessibilityRole="button"
                >
                  {sending ? (
                    <ActivityIndicator color={colors.primary} size="small" />
                  ) : (
                    <Text style={[st.secondaryText, { color: canSend ? colors.primary : colors.textMuted }]}>
                      {resendIn > 0
                        ? lo
                          ? `ສົ່ງໃໝ່ (${resendIn}s)`
                          : `Resend (${resendIn}s)`
                        : channel
                          ? lo
                            ? "ສົ່ງ OTP ໃໝ່"
                            : "Resend OTP"
                          : lo
                            ? "ສົ່ງ OTP"
                            : "Send OTP"}
                    </Text>
                  )}
                </Pressable>
                <Pressable
                  style={[st.primaryBtn, { backgroundColor: colors.success, opacity: canSubmit ? 1 : 0.45 }]}
                  disabled={!canSubmit}
                  onPress={submit}
                  accessibilityRole="button"
                >
                  {verifying ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={16} color="#fff" />
                      <Text style={st.primaryText}>{lo ? "ຢືນຢັນ" : "Confirm"}</Text>
                    </>
                  )}
                </Pressable>
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const st = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end" },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.55)" },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 12,
  },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 4 },
  header: { alignItems: "center", gap: 7 },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 18, fontWeight: "800", textAlign: "center" },
  subtitle: { fontSize: 12, lineHeight: 18, textAlign: "center" },
  channelSection: { gap: 8 },
  sectionLabel: { fontSize: 11, fontWeight: "800" },
  channelGrid: { flexDirection: "row", gap: 10 },
  channelCard: {
    flex: 1,
    minHeight: 86,
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  channelIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  channelTextWrap: { flex: 1, minWidth: 0 },
  channelLabel: { fontSize: 13, fontWeight: "900" },
  channelValue: { marginTop: 3, fontSize: 11, lineHeight: 15, fontWeight: "600" },
  deliveryBox: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  deliveryText: { flex: 1, fontSize: 12, fontWeight: "600", lineHeight: 17 },
  devBox: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
  },
  devText: { fontSize: 12, fontWeight: "800" },
  devCodeText: {
    fontSize: 13,
    fontWeight: "900",
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
  },
  otpSlotPressable: {
    minHeight: 58,
    justifyContent: "center",
  },
  otpHiddenInput: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0,
    color: "transparent",
  },
  otpSlotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  otpSlot: {
    width: 52,
    height: 52,
    borderWidth: 1.5,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  otpDigit: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "900",
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  commentInput: {
    minHeight: 74,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  notice: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  noticeText: { flex: 1, fontSize: 13, fontWeight: "700" },
  errorText: { fontSize: 12, color: "#dc2626", textAlign: "center", lineHeight: 17 },
  actions: { flexDirection: "row", gap: 10, marginTop: 2 },
  secondaryBtn: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  secondaryText: { fontSize: 13, fontWeight: "800", textAlign: "center" },
  primaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    flexDirection: "row",
    gap: 6,
  },
  primaryText: { fontSize: 14, fontWeight: "800", color: "#fff" },
});

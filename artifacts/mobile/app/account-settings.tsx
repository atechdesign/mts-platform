import React, { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { readPinData, writePinData } from "@/lib/pin-storage";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Switch,
  Modal,
  TextInput,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { LaoText as Text } from "@/components/LaoText";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;

interface DeviceSession {
  id: string;
  deviceName: string;
  deviceType: "mobile" | "desktop" | "tablet";
  os: string;
  ipAddress: string;
  isCurrent: boolean;
  lastActiveAt: Date;
}

// Fallback when /api/auth/sessions hasn't responded yet.
function currentDeviceSession(): DeviceSession {
  const deviceType: DeviceSession["deviceType"] =
    Platform.OS === "ios" || Platform.OS === "android" ? "mobile" : "desktop";
  return {
    id: "current",
    deviceName: Platform.OS === "ios" ? "iPhone / iPad" : Platform.OS === "android" ? "Android device" : "This device",
    deviceType,
    os: `${Platform.OS} ${Platform.Version ?? ""}`.trim(),
    ipAddress: "—",
    isCurrent: true,
    lastActiveAt: new Date(),
  };
}

function detectDeviceType(name: string | undefined): DeviceSession["deviceType"] {
  const n = (name || "").toLowerCase();
  if (n.includes("ipad") || n.includes("tab")) return "tablet";
  if (n.includes("iphone") || n.includes("android") || n.includes("mobi")) return "mobile";
  return "desktop";
}

function getTimeAgo(date: Date, lang: string): string {
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMins < 1) return lang === "lo" ? "ຫາກໍ" : "Just now";
  if (diffMins < 60) return lang === "lo" ? `${diffMins} ນາທີກ່ອນ` : `${diffMins}m ago`;
  if (diffHours < 24) return lang === "lo" ? `${diffHours} ຊົ່ວໂມງກ່ອນ` : `${diffHours}h ago`;
  if (diffDays < 7) return lang === "lo" ? `${diffDays} ມື້ກ່ອນ` : `${diffDays}d ago`;
  return date.toLocaleDateString();
}

const haptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
  if (Platform.OS !== "web") Haptics.impactAsync(style);
};

export default function AccountSettingsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { colors, isDark } = useTheme();
  const { user, signOut, updateUser } = useAuth();
  const { language } = useLanguage();
  const lo = language === "lo";

  const [pinLogin, setPinLogin] = useState(false);
  const [biometricLogin, setBiometricLogin] = useState(false);
  const [sessions, setSessions] = useState<DeviceSession[]>(() => [currentDeviceSession()]);

  const { data: sessionsRaw } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/auth/sessions"],
    enabled: !!user,
  });
  useEffect(() => {
    const rows = Array.isArray(sessionsRaw) ? sessionsRaw : (sessionsRaw?.data ?? []);
    if (rows.length === 0) return;
    setSessions(rows.map((s: any): DeviceSession => ({
      id: String(s.id),
      deviceName: s.device_name || (s.is_current ? "This device" : "Unknown device"),
      deviceType: detectDeviceType(s.device_name),
      os: s.os || "",
      ipAddress: s.ip_address || "—",
      isCurrent: !!s.is_current,
      lastActiveAt: s.last_active_at ? new Date(s.last_active_at) : new Date(),
    })));
  }, [sessionsRaw]);

  useEffect(() => {
    if (user) {
      const userKey = user.phone || user.email || "";
      if (!userKey) return;
      readPinData(userKey).then(data => {
        if (data) setPinLogin(!!data.enabled);
      }).catch(() => {});
    }
  }, [user]);

  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const [phoneSuccess, setPhoneSuccess] = useState(false);
  const [phoneStep, setPhoneStep] = useState<"enter" | "otp" | "success">("enter");
  const [phoneOtp, setPhoneOtp] = useState(["", "", "", "", "", ""]);
  const [phoneOtpSending, setPhoneOtpSending] = useState(false);
  const [phoneOtpError, setPhoneOtpError] = useState("");
  const [phoneOtpTimer, setPhoneOtpTimer] = useState(0);
  const phoneOtpRefs = [
    React.useRef<TextInput>(null),
    React.useRef<TextInput>(null),
    React.useRef<TextInput>(null),
    React.useRef<TextInput>(null),
    React.useRef<TextInput>(null),
    React.useRef<TextInput>(null),
  ];

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const [showPinModal, setShowPinModal] = useState(false);
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinStep, setPinStep] = useState<"set" | "confirm">("set");
  const [pinSuccess, setPinSuccess] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  const [showLogoutDeviceModal, setShowLogoutDeviceModal] = useState<string | null>(null);
  const [showLogoutAllModal, setShowLogoutAllModal] = useState(false);

  const inputBg = isDark ? "rgba(30,33,50,0.7)" : "rgba(255,255,255,0.5)";
  const inputBorder = isDark ? "rgba(55,60,85,0.5)" : "rgba(0,0,0,0.08)";
  const modalBg = isDark ? "#1a1c30" : "#ffffff";
  const cardBg = isDark ? "rgba(30,33,58,0.8)" : "rgba(255,255,255,0.7)";
  const cardBorder = isDark ? "rgba(55,60,85,0.3)" : "rgba(0,0,0,0.06)";


  const resetPhoneModal = () => {
    setShowPhoneModal(false);
    setNewPhone("");
    setPhoneSuccess(false);
    setPhoneStep("enter");
    setPhoneOtp(["", "", "", "", "", ""]);
    setPhoneOtpSending(false);
    setPhoneOtpError("");
    setPhoneOtpTimer(0);
  };

  useEffect(() => {
    if (phoneOtpTimer <= 0) return;
    const interval = setInterval(() => {
      setPhoneOtpTimer(prev => {
        if (prev <= 1) { clearInterval(interval); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phoneOtpTimer]);

  const handleSendPhoneOtp = () => {
    if (newPhone.length < 8) return;
    setPhoneOtpSending(true);
    setPhoneOtpError("");
    haptic();
    setTimeout(() => {
      setPhoneOtpSending(false);
      setPhoneStep("otp");
      setPhoneOtpTimer(60);
      setTimeout(() => phoneOtpRefs[0]?.current?.focus(), 300);
    }, 800);
  };

  const handleResendPhoneOtp = () => {
    if (phoneOtpTimer > 0) return;
    haptic();
    setPhoneOtp(["", "", "", "", "", ""]);
    setPhoneOtpError("");
    setPhoneOtpTimer(60);
  };

  const handlePhoneOtpChange = (index: number, value: string) => {
    const digit = value.replace(/[^0-9]/g, "");
    const updated = [...phoneOtp];
    updated[index] = digit.slice(-1);
    setPhoneOtp(updated);
    setPhoneOtpError("");

    if (digit && index < 5) {
      phoneOtpRefs[index + 1]?.current?.focus();
    }
  };

  const handlePhoneOtpKeyPress = (index: number, key: string) => {
    if (key === "Backspace" && !phoneOtp[index] && index > 0) {
      const updated = [...phoneOtp];
      updated[index - 1] = "";
      setPhoneOtp(updated);
      phoneOtpRefs[index - 1]?.current?.focus();
    }
  };

  const handleVerifyPhoneOtp = async () => {
    const code = phoneOtp.join("");
    if (code.length < 6) {
      setPhoneOtpError(lo ? "ກະລຸນາປ້ອນລະຫັດ OTP 6 ຕົວ" : "Please enter the 6-digit OTP code");
      return;
    }
    haptic();
    const formattedPhone = "+856 " + newPhone.replace(/^0+/, "");
    await updateUser({ phone: formattedPhone });
    setPhoneStep("success");
  };

  const resetPasswordModal = () => {
    setShowPasswordModal(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setPasswordError("");
    setPasswordSuccess(false);
    setShowCurrentPw(false);
    setShowNewPw(false);
  };

  const resetPinModal = () => {
    setShowPinModal(false);
    setPin("");
    setConfirmPin("");
    setPinStep("set");
    setPinSuccess(false);
  };

  const handleChangePassword = () => {
    if (newPassword.length < 6) {
      setPasswordError(lo ? "ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 6 ຕົວ" : "Password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError(lo ? "ລະຫັດຜ່ານໃໝ່ບໍ່ກົງກັນ" : "New passwords do not match");
      return;
    }
    setPasswordSuccess(true);
    haptic();
  };

  const savePinData = async (enabled: boolean, pinCode?: string) => {
    if (!user) return;
    const userKey = user.phone || user.email || "";
    if (!userKey) return;
    await writePinData(userKey, { enabled, pin: pinCode || "" });
  };

  const handlePinSubmit = () => {
    if (pinStep === "set") {
      if (pin.length === 6) {
        setPinStep("confirm");
      }
    } else {
      if (confirmPin === pin) {
        setPinSuccess(true);
        setPinLogin(true);
        savePinData(true, pin);
        haptic();
      } else {
        setConfirmPin("");
        setPinStep("set");
        setPin("");
      }
    }
  };

  const handleLogoutDevice = (sessionId: string) => {
    setSessions(prev => prev.filter(s => s.id !== sessionId));
    setShowLogoutDeviceModal(null);
    haptic();
  };

  const handleLogoutAll = () => {
    setSessions(prev => prev.filter(s => s.isCurrent));
    setShowLogoutAllModal(false);
    haptic();
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "DELETE") return;
    haptic(Haptics.ImpactFeedbackStyle.Heavy);
    await signOut();
    router.replace("/(auth)/login");
  };

  const securityItems = [
    {
      icon: "create-outline" as const,
      label: lo ? "ລາຍເຊັນ & ຕາປະທັບ" : "Signature & Stamp",
      subtitle: lo ? "ໃຊ້ສຳລັບການອະນຸມັດ OTP ແລະເອກະສານ" : "Used for OTP approvals and documents",
      color: "#2563eb",
      onPress: () => router.push("/my-signature" as any),
    },
    {
      icon: "lock-closed-outline" as const,
      label: lo ? "ປ່ຽນລະຫັດຜ່ານ" : "Change Password",
      subtitle: lo ? "ອັບເດດລະຫັດຜ່ານບັນຊີຂອງທ່ານ" : "Update your account password",
      color: "#3b82f6",
      onPress: () => setShowPasswordModal(true),
    },
    {
      icon: "keypad-outline" as const,
      label: lo ? "ປ່ຽນລະຫັດ PIN" : "Change PIN",
      subtitle: lo ? "ຕັ້ງ ຫຼື ປ່ຽນລະຫັດ PIN 6 ຕົວ" : "Set or change your 6-digit PIN",
      color: "#0891b2",
      onPress: () => setShowPinModal(true),
    },
    {
      icon: "key-outline" as const,
      label: lo ? "ເຂົ້າສູ່ລະບົບດ້ວຍ PIN" : "Login with PIN",
      subtitle: lo ? "ໃຊ້ລະຫັດ PIN ແທນລະຫັດຜ່ານ" : "Use PIN instead of password",
      color: "#14b8a6",
      isToggle: true,
      value: pinLogin,
      onToggle: () => {
        haptic();
        if (!pinLogin) {
          setShowPinModal(true);
        } else {
          setPinLogin(false);
          savePinData(false);
        }
      },
    },
    {
      icon: "finger-print-outline" as const,
      label: lo ? "ໃບໜ້າ ແລະ ລາຍນິ້ວມື" : "Face & Fingerprint",
      subtitle: lo ? "ເຂົ້າສູ່ລະບົບດ້ວຍ Biometric" : "Login with Biometric",
      color: "#f97316",
      isToggle: true,
      value: biometricLogin,
      onToggle: () => {
        setBiometricLogin(!biometricLogin);
        haptic();
      },
    },
    {
      icon: "document-text-outline" as const,
      label: lo ? "ເອກະສານຢືນຢັນຕົວຕົນ" : "Identity Document",
      subtitle: lo ? "ບັດປະຈຳຕົວ" : "ID Card",
      color: "#06b6d4",
      onPress: () => haptic(),
    },
  ];

  return (
    <LinearGradient colors={colors.gradientColors as unknown as [string, string, string]} style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + webTopInset + 6 }]}>
        <Pressable
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}
          onPress={() => { haptic(); router.back(); }}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {lo ? "ຕັ້ງຄ່າບັນຊີ" : "Account Settings"}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + webBottomInset + 40 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.accountCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={styles.accountHeader}>
            <View style={[styles.accountIconBg, { backgroundColor: PRIMARY + "12" }]}>
              <Ionicons name="shield-checkmark" size={28} color={PRIMARY} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.accountName, { color: colors.text }]}>
                {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || "—"}
              </Text>
              <Text style={[styles.accountSub, { color: colors.textMuted }]}>
                {lo ? "ບັນຊີທີ່ຢືນຢັນແລ້ວ" : "Verified Account"}
              </Text>
            </View>
          </View>

          <View style={[styles.accountDivider, { backgroundColor: colors.divider }]} />

          <View style={styles.accountPhoneRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.accountInfoLabel, { color: colors.textMuted }]}>
                {lo ? "ເບີໂທ" : "Phone"}
              </Text>
              <View style={styles.accountInfoValueRow}>
                <Ionicons name="call-outline" size={14} color={PRIMARY} />
                <Text style={[styles.accountInfoValue, { color: colors.text }]}>{user?.phone || "—"}</Text>
              </View>
            </View>
            <Pressable
              style={({ pressed }) => [styles.editPhoneBtn, { backgroundColor: isDark ? "rgba(0,53,189,0.12)" : "rgba(0,53,189,0.06)", borderColor: PRIMARY + "25" }, pressed && { opacity: 0.7 }]}
              onPress={() => { haptic(); setShowPhoneModal(true); }}
            >
              <Ionicons name="create-outline" size={15} color={PRIMARY} />
              <Text style={[styles.editPhoneBtnText, { color: PRIMARY }]}>{lo ? "ປ່ຽນເບີໂທລະສັບ" : "Change Phone"}</Text>
            </Pressable>
          </View>

          <View style={[styles.accountPhoneRow, { marginTop: 14 }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.accountInfoLabel, { color: colors.textMuted }]}>
                {lo ? "ອີເມວ" : "Email"}
              </Text>
              <View style={styles.accountInfoValueRow}>
                <Ionicons name="mail-outline" size={14} color={PRIMARY} />
                <Text style={[styles.accountInfoValue, { color: colors.text }]} numberOfLines={1}>
                  {user?.email || "—"}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
          {lo ? "ຄວາມປອດໄພ" : "Security"}
        </Text>

        <View style={[styles.securityCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          {securityItems.map((item, index) => (
            <Pressable
              key={index}
              style={({ pressed }) => [
                styles.securityItem,
                index < securityItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)" },
                pressed && !item.isToggle && { opacity: 0.7 },
              ]}
              onPress={item.isToggle ? item.onToggle : item.onPress}
            >
              <View style={[styles.securityItemIcon, { backgroundColor: item.color + "15" }]}>
                <Ionicons name={item.icon} size={20} color={item.color} />
              </View>
              <View style={styles.securityItemContent}>
                <Text style={[styles.securityItemLabel, { color: colors.text }]}>{item.label}</Text>
                <Text style={[styles.securityItemSub, { color: colors.textMuted }]}>{item.subtitle}</Text>
              </View>
              {item.isToggle ? (
                <Switch
                  value={item.value}
                  onValueChange={item.onToggle}
                  trackColor={{ false: isDark ? "#374151" : "#e2e8f0", true: PRIMARY }}
                  thumbColor="#fff"
                />
              ) : (
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              )}
            </Pressable>
          ))}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
          {lo ? "ອຸປະກອນທີ່ໃຊ້ງານ" : "Active Devices"}
        </Text>

        <View style={[styles.devicesCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={styles.devicesHeader}>
            <View style={styles.devicesHeaderLeft}>
              <Ionicons name="phone-portrait-outline" size={18} color={PRIMARY} />
              <Text style={[styles.devicesHeaderText, { color: colors.text }]}>
                {lo ? `${sessions.length} ອຸປະກອນ` : `${sessions.length} Devices`}
              </Text>
            </View>
            {sessions.length > 1 && (
              <Pressable
                style={({ pressed }) => [styles.logoutAllBtn, pressed && { opacity: 0.7 }]}
                onPress={() => { haptic(Haptics.ImpactFeedbackStyle.Medium); setShowLogoutAllModal(true); }}
              >
                <Ionicons name="log-out-outline" size={14} color="#ef4444" />
                <Text style={styles.logoutAllText}>{lo ? "ອອກທັງໝົດ" : "Logout All"}</Text>
              </Pressable>
            )}
          </View>

          {sessions.map((session, index) => {
            const deviceIcon = session.deviceType === "mobile" ? "phone-portrait" :
              session.deviceType === "tablet" ? "tablet-portrait" : "desktop-outline";
            return (
              <View
                key={session.id}
                style={[
                  styles.sessionItem,
                  index < sessions.length - 1 && { borderBottomWidth: 1, borderBottomColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)" },
                  session.isCurrent && { backgroundColor: isDark ? "rgba(0,53,189,0.08)" : "rgba(0,53,189,0.04)" },
                ]}
              >
                <View style={[styles.sessionIcon, { backgroundColor: session.isCurrent ? PRIMARY + "15" : (isDark ? "rgba(55,60,85,0.5)" : "rgba(0,0,0,0.05)") }]}>
                  <Ionicons name={deviceIcon as any} size={20} color={session.isCurrent ? PRIMARY : colors.textMuted} />
                </View>
                <View style={styles.sessionInfo}>
                  <View style={styles.sessionNameRow}>
                    <Text style={[styles.sessionName, { color: colors.text }]} numberOfLines={1}>
                      {session.deviceName}
                    </Text>
                    {session.isCurrent && (
                      <View style={styles.currentBadge}>
                        <Text style={styles.currentBadgeText}>{lo ? "ເຄື່ອງນີ້" : "This device"}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.sessionDetail, { color: colors.textMuted }]}>
                    {session.os} · {session.ipAddress}
                  </Text>
                  <Text style={[styles.sessionTime, { color: colors.textMuted }]}>
                    {session.isCurrent ? (lo ? "ກຳລັງໃຊ້ງານ" : "Active now") : getTimeAgo(session.lastActiveAt, language)}
                  </Text>
                </View>
                {!session.isCurrent && (
                  <Pressable
                    style={({ pressed }) => [styles.sessionLogoutBtn, pressed && { opacity: 0.7 }]}
                    onPress={() => { haptic(Haptics.ImpactFeedbackStyle.Medium); setShowLogoutDeviceModal(session.id); }}
                  >
                    <Ionicons name="log-out-outline" size={16} color="#ef4444" />
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>

        <Pressable
          style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.8 }]}
          onPress={() => { haptic(Haptics.ImpactFeedbackStyle.Heavy); setShowDeleteModal(true); }}
        >
          <Ionicons name="trash-outline" size={18} color="#ef4444" />
          <Text style={styles.deleteBtnText}>{lo ? "ລຶບບັນຊີ" : "Delete my account"}</Text>
        </Pressable>
        <Text style={[styles.deleteNote, { color: colors.textMuted }]}>
          {lo ? "ການລຶບບັນຊີຈະລຶບຂໍ້ມູນທັງໝົດຂອງທ່ານອອກຈາກລະບົບ" : "Deleting your account will remove all your data from the system"}
        </Text>
      </ScrollView>

      <Modal visible={showPhoneModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: modalBg }]}>
            <View style={styles.underDevIcon}>
              <Ionicons name="construct-outline" size={36} color="#0035BD" />
            </View>
            <Text style={[styles.modalTitle, { color: colors.text, textAlign: "center" }]}>
              {lo ? "ປ່ຽນເບີໂທ" : "Change Phone"}
            </Text>
            <Text style={[styles.modalSub, { color: colors.textSecondary, textAlign: "center" }]}>
              {lo
                ? "ການປ່ຽນເບີໂທກຳລັງພັດທະນາ — ກະລຸນາຕິດຕໍ່ admin."
                : "Phone change is under development — please contact admin."}
            </Text>
            <Pressable style={styles.modalPrimaryBtn} onPress={resetPhoneModal}>
              <Text style={styles.modalPrimaryBtnText}>{lo ? "ຕົກລົງ" : "OK"}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={showPasswordModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: modalBg }]}>
            <View style={styles.underDevIcon}>
              <Ionicons name="construct-outline" size={36} color="#0035BD" />
            </View>
            <Text style={[styles.modalTitle, { color: colors.text, textAlign: "center" }]}>
              {lo ? "ປ່ຽນລະຫັດຜ່ານ" : "Change Password"}
            </Text>
            <Text style={[styles.modalSub, { color: colors.textSecondary, textAlign: "center" }]}>
              {lo
                ? "ການປ່ຽນລະຫັດຜ່ານກຳລັງພັດທະນາ — ກະລຸນາຕິດຕໍ່ admin."
                : "Password change is under development — please contact admin."}
            </Text>
            <Pressable style={styles.modalPrimaryBtn} onPress={resetPasswordModal}>
              <Text style={styles.modalPrimaryBtnText}>{lo ? "ຕົກລົງ" : "OK"}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={showPinModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: modalBg }]}>
            {pinSuccess ? (
              <View style={styles.modalSuccessView}>
                <View style={[styles.successCircle, { backgroundColor: "rgba(16,185,129,0.1)" }]}>
                  <Ionicons name="checkmark-circle" size={48} color="#10b981" />
                </View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>{lo ? "ຕັ້ງ PIN ສຳເລັດ!" : "PIN Set!"}</Text>
                <Pressable style={styles.modalPrimaryBtn} onPress={resetPinModal}>
                  <Text style={styles.modalPrimaryBtnText}>{lo ? "ຕົກລົງ" : "OK"}</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {pinStep === "set" ? (lo ? "ຕັ້ງລະຫັດ PIN" : "Set PIN") : (lo ? "ຢືນຢັນ PIN" : "Confirm PIN")}
                </Text>
                <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                  {pinStep === "set" ? (lo ? "ປ້ອນ PIN 6 ຕົວ" : "Enter a 6-digit PIN") : (lo ? "ປ້ອນ PIN ອີກຄັ້ງ" : "Re-enter your PIN")}
                </Text>
                <View style={styles.pinDotsRow}>
                  {[0, 1, 2, 3, 4, 5].map(i => {
                    const val = pinStep === "set" ? pin : confirmPin;
                    const filled = i < val.length;
                    return (
                      <View
                        key={i}
                        style={[styles.pinDot, {
                          backgroundColor: filled ? PRIMARY : "transparent",
                          borderColor: filled ? PRIMARY : (isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.15)"),
                        }]}
                      />
                    );
                  })}
                </View>
                <TextInput
                  style={styles.hiddenPinInput}
                  value={pinStep === "set" ? pin : confirmPin}
                  onChangeText={(t) => {
                    const clean = t.replace(/[^0-9]/g, "").slice(0, 6);
                    if (pinStep === "set") setPin(clean);
                    else setConfirmPin(clean);
                  }}
                  keyboardType="number-pad"
                  maxLength={6}
                  autoFocus
                  onSubmitEditing={handlePinSubmit}
                />
                <View style={styles.modalBtnRow}>
                  <Pressable style={[styles.modalCancelBtn, { borderColor: cardBorder }]} onPress={resetPinModal}>
                    <Text style={[styles.modalCancelText, { color: colors.textSecondary }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modalPrimaryBtn, { opacity: (pinStep === "set" ? pin.length : confirmPin.length) < 6 ? 0.4 : 1 }]}
                    onPress={handlePinSubmit}
                    disabled={(pinStep === "set" ? pin.length : confirmPin.length) < 6}
                  >
                    <Text style={styles.modalPrimaryBtnText}>
                      {pinStep === "set" ? (lo ? "ຕໍ່ໄປ" : "Next") : (lo ? "ຢືນຢັນ" : "Confirm")}
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={showDeleteModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: modalBg }]}>
            <View style={styles.deleteIconBg}>
              <Ionicons name="warning" size={36} color="#ef4444" />
            </View>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{lo ? "ລຶບບັນຊີ?" : "Delete Account?"}</Text>
            <Text style={[styles.modalSub, { color: colors.textSecondary, textAlign: "center" }]}>
              {lo ? "ການກະທຳນີ້ບໍ່ສາມາດຍ້ອນຄືນໄດ້\nພິມ DELETE ເພື່ອຢືນຢັນ" : "This action cannot be undone.\nType DELETE to confirm"}
            </Text>
            <View style={[styles.modalInputRow, { backgroundColor: inputBg, borderColor: deleteConfirmText === "DELETE" ? "#ef4444" : inputBorder }]}>
              <TextInput
                style={[styles.modalInputText, { color: colors.text, flex: 1, textAlign: "center" }]}
                value={deleteConfirmText}
                onChangeText={setDeleteConfirmText}
                placeholder="DELETE"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="characters"
              />
            </View>
            <View style={styles.modalBtnRow}>
              <Pressable
                style={[styles.modalCancelBtn, { borderColor: cardBorder }]}
                onPress={() => { setShowDeleteModal(false); setDeleteConfirmText(""); }}
              >
                <Text style={[styles.modalCancelText, { color: colors.textSecondary }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable
                style={[styles.deleteFinalBtn, { opacity: deleteConfirmText === "DELETE" ? 1 : 0.4 }]}
                onPress={handleDeleteAccount}
                disabled={deleteConfirmText !== "DELETE"}
              >
                <Text style={styles.deleteFinalBtnText}>{lo ? "ລຶບບັນຊີ" : "Delete"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!showLogoutDeviceModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: modalBg }]}>
            <Ionicons name="phone-portrait-outline" size={36} color="#ef4444" style={{ alignSelf: "center", marginBottom: 8 }} />
            <Text style={[styles.modalTitle, { color: colors.text, textAlign: "center" }]}>
              {lo ? "ອອກຈາກອຸປະກອນນີ້?" : "Logout from this device?"}
            </Text>
            <Text style={[styles.modalSub, { color: colors.textSecondary, textAlign: "center" }]}>
              {lo ? "ອຸປະກອນນີ້ຈະບໍ່ສາມາດເຂົ້າໃຊ້ບັນຊີຂອງທ່ານໄດ້ອີກ" : "This device will no longer have access to your account"}
            </Text>
            <View style={styles.modalBtnRow}>
              <Pressable style={[styles.modalCancelBtn, { borderColor: cardBorder }]} onPress={() => setShowLogoutDeviceModal(null)}>
                <Text style={[styles.modalCancelText, { color: colors.textSecondary }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable style={styles.deleteFinalBtn} onPress={() => showLogoutDeviceModal && handleLogoutDevice(showLogoutDeviceModal)}>
                <Text style={styles.deleteFinalBtnText}>{lo ? "ອອກ" : "Logout"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showLogoutAllModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: modalBg }]}>
            <Ionicons name="log-out-outline" size={36} color="#ef4444" style={{ alignSelf: "center", marginBottom: 8 }} />
            <Text style={[styles.modalTitle, { color: colors.text, textAlign: "center" }]}>
              {lo ? "ອອກຈາກທຸກອຸປະກອນ?" : "Logout from all devices?"}
            </Text>
            <Text style={[styles.modalSub, { color: colors.textSecondary, textAlign: "center" }]}>
              {lo ? "ທຸກອຸປະກອນຍົກເວັ້ນເຄື່ອງນີ້ຈະຖືກອອກ" : "All devices except this one will be logged out"}
            </Text>
            <View style={styles.modalBtnRow}>
              <Pressable style={[styles.modalCancelBtn, { borderColor: cardBorder }]} onPress={() => setShowLogoutAllModal(false)}>
                <Text style={[styles.modalCancelText, { color: colors.textSecondary }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable style={styles.deleteFinalBtn} onPress={handleLogoutAll}>
                <Text style={styles.deleteFinalBtnText}>{lo ? "ອອກທັງໝົດ" : "Logout All"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  backBtn: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: "700", textAlign: "center" },
  accountCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    marginBottom: 24,
  },
  accountHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  accountIconBg: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  accountName: { fontSize: 18, fontWeight: "700" },
  accountSub: { fontSize: 12, marginTop: 2 },
  accountDivider: { height: 1, marginVertical: 16 },
  accountInfoSection: { marginBottom: 12 },
  accountInfoLabel: { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
  accountInfoValueRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  accountInfoValue: { fontSize: 15, fontWeight: "600" },
  accountPhoneRow: { flexDirection: "row", alignItems: "center" },
  editPhoneBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  editPhoneBtnText: { fontSize: 13, fontWeight: "600" },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 10,
    marginLeft: 4,
  },
  securityCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 24,
  },
  securityItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  securityItemIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  securityItemContent: { flex: 1 },
  securityItemLabel: { fontSize: 14, fontWeight: "600" },
  securityItemSub: { fontSize: 11, marginTop: 2 },
  devicesCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 24,
  },
  devicesHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    paddingBottom: 12,
  },
  devicesHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  devicesHeaderText: { fontSize: 15, fontWeight: "600" },
  logoutAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "rgba(239,68,68,0.08)",
  },
  logoutAllText: { fontSize: 12, fontWeight: "600", color: "#ef4444" },
  sessionItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    paddingHorizontal: 16,
    gap: 12,
  },
  sessionIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  sessionInfo: { flex: 1, gap: 2 },
  sessionNameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sessionName: { fontSize: 14, fontWeight: "600", flexShrink: 1 },
  currentBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(0,53,189,0.12)",
  },
  currentBadgeText: { fontSize: 10, fontWeight: "600", color: "#0035BD" },
  sessionDetail: { fontSize: 11 },
  sessionTime: { fontSize: 10 },
  sessionLogoutBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(239,68,68,0.08)",
  },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "rgba(239,68,68,0.08)",
  },
  deleteBtnText: { fontSize: 15, fontWeight: "600", color: "#ef4444" },
  deleteNote: { fontSize: 12, textAlign: "center", marginTop: 8 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalContent: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 24,
    padding: 24,
    gap: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: "700" },
  modalSub: { fontSize: 13 },
  modalFieldGroup: { gap: 6 },
  modalFieldLabel: { fontSize: 12, fontWeight: "600" },
  modalInputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 48,
    gap: 8,
  },
  modalInputText: { fontSize: 15, flex: 1 },
  phonePrefix: { fontSize: 15, fontWeight: "600" },
  modalBtnRow: { flexDirection: "row", gap: 12, marginTop: 8 },
  modalCancelBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  modalCancelText: { fontSize: 15, fontWeight: "700" },
  modalPrimaryBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 14,
    backgroundColor: "#0035BD",
  },
  modalPrimaryBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
  modalSuccessView: { alignItems: "center", gap: 12 },
  successCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  errorText: { fontSize: 12, color: "#ef4444" },
  pinDotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
    marginVertical: 8,
  },
  pinDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
  },
  hiddenPinInput: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0,
    fontSize: 16,
  },
  deleteIconBg: {
    alignSelf: "center",
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(239,68,68,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  underDevIcon: {
    alignSelf: "center",
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(0,53,189,0.08)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  deleteFinalBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#ef4444",
  },
  deleteFinalBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
  otpHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  otpInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  otpBoxRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginVertical: 4,
  },
  otpBox: {
    flex: 1,
    minWidth: 0,
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    textAlign: "center" as const,
    fontSize: 20,
    fontWeight: "700" as const,
  },
  otpTimerRow: {
    alignItems: "center",
  },
  otpTimerText: {
    fontSize: 13,
  },
  otpResendText: {
    fontSize: 14,
    fontWeight: "600",
  },
  currentPhoneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  currentPhoneLabel: {
    fontSize: 12,
    fontWeight: "500",
  },
  currentPhoneValue: {
    fontSize: 14,
    fontWeight: "600",
  },
});

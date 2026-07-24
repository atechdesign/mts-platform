import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Switch,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { apiRequest } from "@/lib/query-client";
import { ConfirmModal } from "@/components/ConfirmModal";
import Colors from "@/constants/colors";

const PRIMARY = "#0035BD";

function getTimeAgo(date: Date, lang: string): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return lang === "lo" ? "ຫາກໍ" : "Just now";
  if (diffMins < 60) return lang === "lo" ? `${diffMins} ນາທີກ່ອນ` : `${diffMins}m ago`;
  if (diffHours < 24) return lang === "lo" ? `${diffHours} ຊົ່ວໂມງກ່ອນ` : `${diffHours}h ago`;
  if (diffDays < 7) return lang === "lo" ? `${diffDays} ມື້ກ່ອນ` : `${diffDays}d ago`;
  return date.toLocaleDateString();
}

export default function AccountSettingsScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { colors, isDark } = useTheme();
  const { user, login, logout, setPinEnabled, setStoredPin, getStoredPin } = useAuth();
  const { t, language } = useLanguage();

  const [pinLogin, setPinLogin] = useState(false);
  const [biometricLogin, setBiometricLogin] = useState(false);
  const [pinTogglePending, setPinTogglePending] = useState(false);

  React.useEffect(() => {
    if (user) {
      (async () => {
        const stored = await getStoredPin();
        setPinLogin(!!stored);
      })();
    }
  }, [user]);

  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [phoneSuccess, setPhoneSuccess] = useState(false);

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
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
  const [deleteLoading, setDeleteLoading] = useState(false);

  const queryClient = useQueryClient();

  const [logoutSessionId, setLogoutSessionId] = useState<string | null>(null);
  const [logoutAllConfirm, setLogoutAllConfirm] = useState(false);

  const { data: sessions = [], isLoading: sessionsLoading } = useQuery<any[]>({
    queryKey: ["/api/auth/sessions", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const res = await apiRequest("GET", `/api/auth/sessions/${user.id}`);
      return res.json();
    },
    enabled: !!user?.id,
  });

  const deleteSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      await apiRequest("DELETE", `/api/auth/sessions/${sessionId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/sessions", user?.id] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setLogoutSessionId(null);
    },
  });

  const logoutOthersMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id || !user?.sessionId) return;
      await apiRequest("POST", "/api/auth/sessions/logout-others", {
        userId: user.id,
        currentSessionId: user.sessionId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/sessions", user?.id] });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setLogoutAllConfirm(false);
    },
  });

  const inputBg = isDark ? "rgba(30,33,50,0.7)" : "rgba(255,255,255,0.5)";
  const inputBorder = isDark ? "rgba(55,60,85,0.5)" : "rgba(0,0,0,0.08)";
  const modalBg = isDark ? "rgba(20,22,38,0.97)" : "rgba(255,255,255,0.97)";

  const handleChangePhone = async () => {
    if (!newPhone || newPhone.length < 8) {
      setPhoneError(language === "lo" ? "ກະລຸນາປ້ອນເບີໂທໃຫ້ຖືກຕ້ອງ" : "Please enter a valid phone number");
      return;
    }
    setPhoneLoading(true);
    setPhoneError("");
    try {
      const fullNewPhone = "+856 " + newPhone;
      const res = await apiRequest("POST", "/api/auth/change-phone", {
        userId: user?.id,
        newPhone: fullNewPhone,
      });
      const updated = await res.json();
      await login({ ...user!, phone: fullNewPhone });
      setPhoneSuccess(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      const msg = err.message || "";
      if (msg.includes("409")) {
        setPhoneError(language === "lo" ? "ເບີໂທນີ້ຖືກໃຊ້ແລ້ວ" : "This phone number is already in use");
      } else {
        setPhoneError(language === "lo" ? "ເກີດຂໍ້ຜິດພາດ ກະລຸນາລອງໃໝ່" : "An error occurred, please try again");
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    setPhoneLoading(false);
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      setPasswordError(language === "lo" ? "ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 6 ຕົວ" : "Password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError(language === "lo" ? "ລະຫັດຜ່ານໃໝ່ບໍ່ກົງກັນ" : "New passwords do not match");
      return;
    }
    setPasswordLoading(true);
    setPasswordError("");
    try {
      await apiRequest("POST", "/api/auth/change-password", {
        userId: user?.id,
        currentPassword,
        newPassword,
      });
      setPasswordSuccess(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      const msg = err.message || "";
      if (msg.includes("401")) {
        setPasswordError(language === "lo" ? "ລະຫັດຜ່ານປະຈຸບັນບໍ່ຖືກຕ້ອງ" : "Current password is incorrect");
      } else {
        setPasswordError(language === "lo" ? "ເກີດຂໍ້ຜິດພາດ ກະລຸນາລອງໃໝ່" : "An error occurred, please try again");
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    setPasswordLoading(false);
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "DELETE") return;
    setDeleteLoading(true);
    try {
      await apiRequest("POST", "/api/auth/delete-account", { userId: user?.id });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await logout();
    } catch {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    setDeleteLoading(false);
  };

  const resetPhoneModal = () => {
    setShowPhoneModal(false);
    setNewPhone("");
    setPhoneError("");
    setPhoneSuccess(false);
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
    setPinTogglePending(false);
  };

  const accountId = user?.id ? user.id.substring(0, 8).toUpperCase() : "—";

  const menuItems = [
    {
      icon: "lock-closed-outline" as const,
      label: t.profile.changePassword,
      subtitle: language === "lo" ? "ອັບເດດລະຫັດຜ່ານບັນຊີຂອງທ່ານ" : "Update your account password",
      color: "#3b82f6",
      onPress: () => setShowPasswordModal(true),
    },
    {
      icon: "keypad-outline" as const,
      label: language === "lo" ? "ປ່ຽນລະຫັດ PIN" : "Change PIN",
      subtitle: language === "lo" ? "ຕັ້ງ ຫຼື ປ່ຽນລະຫັດ PIN 6 ຕົວ" : "Set or change your 6-digit PIN",
      color: "#8b5cf6",
      onPress: () => setShowPinModal(true),
    },
    {
      icon: "key-outline" as const,
      label: language === "lo" ? "ເຂົ້າສູ່ລະບົບດ້ວຍ PIN" : "Login with PIN",
      subtitle: language === "lo" ? "ໃຊ້ລະຫັດ PIN ແທນລະຫັດຜ່ານ" : "Use PIN instead of password",
      color: "#14b8a6",
      isToggle: true,
      value: pinLogin,
      onToggle: () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (!pinLogin) {
          setPinTogglePending(true);
          setShowPinModal(true);
        } else {
          setPinLogin(false);
          setPinEnabled(false);
        }
      },
    },
    {
      icon: "finger-print-outline" as const,
      label: language === "lo" ? "ໃບໜ້າ ແລະ ລາຍນິ້ວມື" : "Face & Fingerprint",
      subtitle: language === "lo" ? "ເຂົ້າສູ່ລະບົບດ້ວຍ Biometric" : "Login with Biometric",
      color: "#f97316",
      isToggle: true,
      value: biometricLogin,
      onToggle: () => {
        setBiometricLogin(!biometricLogin);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      },
    },
    {
      icon: "document-text-outline" as const,
      label: language === "lo" ? "ເອກະສານຢືນຢັນຕົວຕົນ" : "Identity Document",
      subtitle: user?.docType === "passport" ? (language === "lo" ? "ໜັງສືຜ່ານແດນ" : "Passport") : (language === "lo" ? "ບັດປະຈຳຕົວ" : "ID Card"),
      color: "#06b6d4",
      onPress: () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      },
    },
  ];

  return (
    <GradientBackground>
      <View style={[styles.header, { paddingTop: insets.top + webTopInset + 6 }]}>
        <Pressable
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.7 }]}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.back(); }}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t.profile.accountSettings}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + webBottomInset + 40 }}
        showsVerticalScrollIndicator={false}
      >
        <GlassCard style={styles.accountCard}>
          <View style={styles.accountHeader}>
            <View style={[styles.accountIconBg, { backgroundColor: PRIMARY + "12" }]}>
              <Ionicons name="shield-checkmark" size={28} color={PRIMARY} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.accountName, { color: colors.text }]}>
                {user ? `${user.firstName} ${user.lastName}` : "—"}
              </Text>
              <Text style={[styles.accountSub, { color: colors.textMuted }]}>{language === "lo" ? "ບັນຊີທີ່ຢືນຢັນແລ້ວ" : "Verified Account"}</Text>
            </View>
          </View>

          <View style={[styles.accountDivider, { backgroundColor: colors.divider }]} />

          <View style={styles.accountInfoRow}>
            <View style={styles.accountInfoItem}>
              <Text style={[styles.accountInfoLabel, { color: colors.textMuted }]}>{language === "lo" ? "ບັນຊີເລກທີ" : "Account ID"}</Text>
              <View style={styles.accountInfoValueRow}>
                <Ionicons name="id-card-outline" size={14} color={PRIMARY} />
                <Text style={[styles.accountInfoValue, { color: colors.text }]}>{accountId}</Text>
              </View>
            </View>
          </View>

          <View style={styles.accountInfoRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.accountInfoLabel, { color: colors.textMuted }]}>{t.auth.phone}</Text>
              <View style={styles.accountInfoValueRow}>
                <Ionicons name="call-outline" size={14} color={PRIMARY} />
                <Text style={[styles.accountInfoValue, { color: colors.text }]}>{user?.phone || "—"}</Text>
              </View>
            </View>
            <Pressable
              style={({ pressed }) => [styles.changePhoneBtn, pressed && { opacity: 0.7 }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowPhoneModal(true);
              }}
            >
              <Ionicons name="create-outline" size={16} color={PRIMARY} />
              <Text style={styles.changePhoneBtnText}>{t.common.edit}</Text>
            </Pressable>
          </View>
        </GlassCard>

        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>{t.profile.security}</Text>

        <GlassCard style={styles.menuCard}>
          {menuItems.map((item, index) => (
            <Pressable
              key={index}
              style={({ pressed }) => [
                styles.menuItem,
                index < menuItems.length - 1 && [styles.menuItemBorder, { borderBottomColor: colors.divider }],
                pressed && !item.isToggle && { opacity: 0.7 },
              ]}
              onPress={item.isToggle ? item.onToggle : item.onPress}
            >
              <View style={[styles.menuItemIcon, { backgroundColor: item.color + "15" }]}>
                <Ionicons name={item.icon} size={20} color={item.color} />
              </View>
              <View style={styles.menuItemContent}>
                <Text style={[styles.menuItemLabel, { color: colors.text }]}>{item.label}</Text>
                <Text style={[styles.menuItemSub, { color: colors.textMuted }]}>{item.subtitle}</Text>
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
        </GlassCard>

        <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
          {language === "lo" ? "ອຸປະກອນທີ່ໃຊ້ງານ" : "Active Devices"}
        </Text>

        <GlassCard style={styles.sessionsCard}>
          <View style={styles.sessionsHeader}>
            <View style={styles.sessionsHeaderLeft}>
              <Ionicons name="phone-portrait-outline" size={18} color={PRIMARY} />
              <Text style={[styles.sessionsHeaderText, { color: colors.text }]}>
                {language === "lo" ? `${sessions.length} ອຸປະກອນ` : `${sessions.length} Devices`}
              </Text>
            </View>
            {sessions.length > 1 && (
              <Pressable
                style={({ pressed }) => [styles.logoutAllBtn, pressed && { opacity: 0.7 }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setLogoutAllConfirm(true);
                }}
              >
                <MaterialIcons name="logout" size={14} color="#ef4444" />
                <Text style={styles.logoutAllText}>
                  {language === "lo" ? "ອອກທັງໝົດ" : "Logout All"}
                </Text>
              </Pressable>
            )}
          </View>

          {sessionsLoading ? (
            <View style={styles.sessionsLoading}>
              <ActivityIndicator size="small" color={PRIMARY} />
            </View>
          ) : sessions.length === 0 ? (
            <View style={styles.sessionsEmpty}>
              <Ionicons name="phone-portrait-outline" size={32} color={colors.textMuted} />
              <Text style={[styles.sessionsEmptyText, { color: colors.textMuted }]}>
                {language === "lo" ? "ບໍ່ມີ session ທີ່ເປີດຢູ່" : "No active sessions"}
              </Text>
            </View>
          ) : (
            sessions.map((session: any, index: number) => {
              const isCurrent = session.id === user?.sessionId;
              const deviceIcon = session.deviceType === "mobile" ? "phone-portrait" :
                session.deviceType === "tablet" ? "tablet-portrait" : "desktop-outline";
              const lastActive = session.lastActiveAt ? new Date(session.lastActiveAt) : null;
              const timeAgo = lastActive ? getTimeAgo(lastActive, language) : "";

              return (
                <View
                  key={session.id}
                  style={[
                    styles.sessionItem,
                    index < sessions.length - 1 && [styles.sessionItemBorder, { borderBottomColor: colors.divider }],
                    isCurrent && { backgroundColor: isDark ? "rgba(0,53,189,0.08)" : "rgba(0,53,189,0.04)" },
                  ]}
                >
                  <View style={[styles.sessionIcon, { backgroundColor: isCurrent ? PRIMARY + "15" : (isDark ? "rgba(55,60,85,0.5)" : "rgba(0,0,0,0.05)") }]}>
                    <Ionicons name={deviceIcon as any} size={20} color={isCurrent ? PRIMARY : colors.textMuted} />
                  </View>
                  <View style={styles.sessionInfo}>
                    <View style={styles.sessionNameRow}>
                      <Text style={[styles.sessionName, { color: colors.text }]} numberOfLines={1}>
                        {session.deviceName || "Unknown Device"}
                      </Text>
                      {isCurrent && (
                        <View style={styles.currentBadge}>
                          <Text style={styles.currentBadgeText}>
                            {language === "lo" ? "ເຄື່ອງນີ້" : "This device"}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.sessionDetail, { color: colors.textMuted }]}>
                      {session.os}{session.ipAddress ? ` · ${session.ipAddress}` : ""}
                    </Text>
                    <Text style={[styles.sessionTime, { color: colors.textMuted }]}>
                      {isCurrent
                        ? (language === "lo" ? "ກຳລັງໃຊ້ງານ" : "Active now")
                        : timeAgo}
                    </Text>
                  </View>
                  {!isCurrent && (
                    <Pressable
                      style={({ pressed }) => [styles.sessionLogoutBtn, pressed && { opacity: 0.7 }]}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        setLogoutSessionId(session.id);
                      }}
                    >
                      <MaterialIcons name="logout" size={16} color="#ef4444" />
                    </Pressable>
                  )}
                </View>
              );
            })
          )}
        </GlassCard>

        <Pressable
          style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.8 }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            setShowDeleteModal(true);
          }}
        >
          <Ionicons name="trash-outline" size={18} color="#ef4444" />
          <Text style={styles.deleteBtnText}>{language === "lo" ? "ລຶບບັນຊີ" : "Delete my account"}</Text>
        </Pressable>
        <Text style={[styles.deleteNote, { color: colors.textMuted }]}>
          {language === "lo" ? "ການລຶບບັນຊີຈະລຶບຂໍ້ມູນທັງໝົດຂອງທ່ານອອກຈາກລະບົບ" : "Deleting your account will remove all your data from the system"}
        </Text>
      </ScrollView>

      <Modal visible={showPhoneModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: modalBg }]}>
            {phoneSuccess ? (
              <View style={styles.modalSuccess}>
                <View style={[styles.successCircle, { backgroundColor: "rgba(16,185,129,0.1)" }]}>
                  <Ionicons name="checkmark-circle" size={48} color="#10b981" />
                </View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>{language === "lo" ? "ປ່ຽນເບີໂທສຳເລັດ!" : "Phone Changed Successfully!"}</Text>
                <Text style={[styles.modalSub, { color: colors.textSecondary }]}>{language === "lo" ? "ເບີໂທໃໝ່" : "New phone"}: +856 {newPhone}</Text>
                <Pressable style={[styles.modalPrimaryBtn]} onPress={resetPhoneModal}>
                  <Text style={styles.modalPrimaryBtnText}>{t.common.confirm}</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={[styles.modalTitle, { color: colors.text }]}>{t.profile.changePhone}</Text>
                <Text style={[styles.modalSub, { color: colors.textSecondary }]}>{language === "lo" ? "ປ້ອນເບີໂທໃໝ່ຂອງທ່ານ" : "Enter your new phone number"}</Text>
                <View style={[styles.modalInput, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Text style={[styles.phonePrefix, { color: colors.textMuted }]}>+856</Text>
                  <TextInput
                    style={[styles.modalInputText, { color: colors.text }]}
                    value={newPhone}
                    onChangeText={setNewPhone}
                    placeholder="20XXXXXXXX"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="phone-pad"
                    maxLength={10}
                  />
                </View>
                {phoneError ? (
                  <View style={styles.errorRow}>
                    <Ionicons name="alert-circle" size={14} color="#ef4444" />
                    <Text style={styles.errorText}>{phoneError}</Text>
                  </View>
                ) : null}
                <View style={styles.modalBtnRow}>
                  <Pressable style={[styles.modalSecondaryBtn, { borderColor: colors.divider }]} onPress={resetPhoneModal}>
                    <Text style={[styles.modalSecondaryBtnText, { color: colors.text }]}>{t.common.cancel}</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modalPrimaryBtn, phoneLoading && { opacity: 0.7 }]}
                    onPress={handleChangePhone}
                    disabled={phoneLoading}
                  >
                    {phoneLoading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.modalPrimaryBtnText}>{t.common.save}</Text>}
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={showPasswordModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: modalBg }]}>
            {passwordSuccess ? (
              <View style={styles.modalSuccess}>
                <View style={[styles.successCircle, { backgroundColor: "rgba(16,185,129,0.1)" }]}>
                  <Ionicons name="checkmark-circle" size={48} color="#10b981" />
                </View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>{language === "lo" ? "ປ່ຽນລະຫັດຜ່ານສຳເລັດ!" : "Password Changed Successfully!"}</Text>
                <Pressable style={[styles.modalPrimaryBtn]} onPress={resetPasswordModal}>
                  <Text style={styles.modalPrimaryBtnText}>{t.common.confirm}</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={[styles.modalTitle, { color: colors.text }]}>{t.profile.changePassword}</Text>
                <View style={[styles.modalInput, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Ionicons name="lock-closed-outline" size={16} color={colors.textMuted} />
                  <TextInput
                    style={[styles.modalInputText, { color: colors.text, flex: 1 }]}
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    placeholder={language === "lo" ? "ລະຫັດຜ່ານປະຈຸບັນ" : "Current password"}
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry={!showCurrentPw}
                  />
                  <Pressable onPress={() => setShowCurrentPw(!showCurrentPw)}>
                    <Ionicons name={showCurrentPw ? "eye-off-outline" : "eye-outline"} size={18} color={colors.textMuted} />
                  </Pressable>
                </View>
                <View style={[styles.modalInput, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Ionicons name="lock-open-outline" size={16} color={colors.textMuted} />
                  <TextInput
                    style={[styles.modalInputText, { color: colors.text, flex: 1 }]}
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder={language === "lo" ? "ລະຫັດຜ່ານໃໝ່ (ຢ່າງໜ້ອຍ 6 ຕົວ)" : "New password (min 6 characters)"}
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry={!showNewPw}
                  />
                  <Pressable onPress={() => setShowNewPw(!showNewPw)}>
                    <Ionicons name={showNewPw ? "eye-off-outline" : "eye-outline"} size={18} color={colors.textMuted} />
                  </Pressable>
                </View>
                <View style={[styles.modalInput, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Ionicons name="checkmark-circle-outline" size={16} color={colors.textMuted} />
                  <TextInput
                    style={[styles.modalInputText, { color: colors.text, flex: 1 }]}
                    value={confirmNewPassword}
                    onChangeText={setConfirmNewPassword}
                    placeholder={language === "lo" ? "ຢືນຢັນລະຫັດຜ່ານໃໝ່" : "Confirm new password"}
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry={!showNewPw}
                  />
                </View>
                {passwordError ? (
                  <View style={styles.errorRow}>
                    <Ionicons name="alert-circle" size={14} color="#ef4444" />
                    <Text style={styles.errorText}>{passwordError}</Text>
                  </View>
                ) : null}
                <View style={styles.modalBtnRow}>
                  <Pressable style={[styles.modalSecondaryBtn, { borderColor: colors.divider }]} onPress={resetPasswordModal}>
                    <Text style={[styles.modalSecondaryBtnText, { color: colors.text }]}>{t.common.cancel}</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.modalPrimaryBtn, passwordLoading && { opacity: 0.7 }]}
                    onPress={handleChangePassword}
                    disabled={passwordLoading}
                  >
                    {passwordLoading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.modalPrimaryBtnText}>{t.common.save}</Text>}
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={showPinModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: modalBg }]}>
            {pinSuccess ? (
              <View style={styles.modalSuccess}>
                <View style={[styles.successCircle, { backgroundColor: "rgba(16,185,129,0.1)" }]}>
                  <Ionicons name="checkmark-circle" size={48} color="#10b981" />
                </View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>{language === "lo" ? "ຕັ້ງລະຫັດ PIN ສຳເລັດ!" : "PIN Set Successfully!"}</Text>
                <Pressable style={[styles.modalPrimaryBtn]} onPress={resetPinModal}>
                  <Text style={styles.modalPrimaryBtnText}>{t.common.confirm}</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {pinStep === "set" ? (language === "lo" ? "ຕັ້ງລະຫັດ PIN" : "Set PIN") : (language === "lo" ? "ຢືນຢັນລະຫັດ PIN" : "Confirm PIN")}
                </Text>
                <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                  {pinStep === "set" ? (language === "lo" ? "ປ້ອນລະຫັດ PIN 6 ຕົວເລກ" : "Enter a 6-digit PIN") : (language === "lo" ? "ປ້ອນລະຫັດ PIN ອີກຄັ້ງ" : "Enter PIN again")}
                </Text>
                <View style={styles.pinContainer}>
                  {[0, 1, 2, 3, 4, 5].map((i) => {
                    const val = pinStep === "set" ? pin : confirmPin;
                    return (
                      <View
                        key={i}
                        style={[
                          styles.pinDot,
                          {
                            backgroundColor: val.length > i ? PRIMARY : (isDark ? "rgba(55,60,85,0.5)" : "rgba(0,0,0,0.08)"),
                            borderColor: val.length === i ? PRIMARY : "transparent",
                          },
                        ]}
                      />
                    );
                  })}
                  <TextInput
                    style={styles.overlayPinInput}
                    value={pinStep === "set" ? pin : confirmPin}
                    onChangeText={(val) => {
                      const digits = val.replace(/\D/g, "").substring(0, 6);
                      if (pinStep === "set") {
                        setPin(digits);
                        if (digits.length === 6) {
                          setTimeout(() => setPinStep("confirm"), 300);
                        }
                      } else {
                        setConfirmPin(digits);
                        if (digits.length === 6) {
                          if (digits === pin) {
                            setStoredPin(digits);
                            setPinEnabled(true);
                            setPinLogin(true);
                            setPinSuccess(true);
                            setPinTogglePending(false);
                            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                          } else {
                            setConfirmPin("");
                            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                          }
                        }
                      }
                    }}
                    keyboardType="number-pad"
                    maxLength={6}
                    autoFocus
                    testID="pin-input"
                  />
                </View>
                <View style={styles.modalBtnRow}>
                  <Pressable style={[styles.modalSecondaryBtn, { borderColor: colors.divider }]} onPress={resetPinModal}>
                    <Text style={[styles.modalSecondaryBtnText, { color: colors.text }]}>{t.common.cancel}</Text>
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
            <View style={[styles.deleteIconBg]}>
              <Ionicons name="warning" size={40} color="#ef4444" />
            </View>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{language === "lo" ? "ລຶບບັນຊີ?" : "Delete Account?"}</Text>
            <Text style={[styles.modalSub, { color: colors.textSecondary, textAlign: "center" }]}>
              {language === "lo" ? "ການດຳເນີນການນີ້ບໍ່ສາມາດຍ້ອນກັບໄດ້. ຂໍ້ມູນທັງໝົດຈະຖືກລຶບຖາວອນ." : "This action cannot be undone. All data will be permanently deleted."}
            </Text>
            <Text style={[styles.deleteConfirmLabel, { color: colors.textMuted }]}>
              {language === "lo" ? 'ພິມ "DELETE" ເພື່ອຢືນຢັນ' : 'Type "DELETE" to confirm'}
            </Text>
            <View style={[styles.modalInput, { backgroundColor: inputBg, borderColor: "#ef4444" + "40" }]}>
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
                style={[styles.modalSecondaryBtn, { borderColor: colors.divider }]}
                onPress={() => { setShowDeleteModal(false); setDeleteConfirmText(""); }}
              >
                <Text style={[styles.modalSecondaryBtnText, { color: colors.text }]}>{t.common.cancel}</Text>
              </Pressable>
              <Pressable
                style={[styles.deleteFinalBtn, deleteConfirmText !== "DELETE" && { opacity: 0.4 }]}
                onPress={handleDeleteAccount}
                disabled={deleteConfirmText !== "DELETE" || deleteLoading}
              >
                {deleteLoading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.deleteFinalBtnText}>{language === "lo" ? "ລຶບບັນຊີ" : "Delete Account"}</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <ConfirmModal
        visible={!!logoutSessionId}
        title={language === "lo" ? "ອອກຈາກລະບົບ" : "Logout Device"}
        message={language === "lo" ? "ທ່ານຕ້ອງການອອກຈາກລະບົບອຸປະກອນນີ້ແທ້ບໍ?" : "Are you sure you want to logout this device?"}
        confirmText={language === "lo" ? "ອອກຈາກລະບົບ" : "Logout"}
        cancelText={t.common.cancel}
        type="warning"
        loading={deleteSessionMutation.isPending}
        onConfirm={() => {
          if (logoutSessionId) deleteSessionMutation.mutate(logoutSessionId);
        }}
        onClose={() => setLogoutSessionId(null)}
      />

      <ConfirmModal
        visible={logoutAllConfirm}
        title={language === "lo" ? "ອອກຈາກລະບົບທັງໝົດ" : "Logout All Devices"}
        message={language === "lo" ? "ທ່ານຕ້ອງການອອກຈາກລະບົບທຸກອຸປະກອນອື່ນ (ຍົກເວັ້ນເຄື່ອງນີ້) ແທ້ບໍ?" : "Are you sure you want to logout all other devices?"}
        confirmText={language === "lo" ? "ອອກທັງໝົດ" : "Logout All"}
        cancelText={t.common.cancel}
        type="warning"
        loading={logoutOthersMutation.isPending}
        onConfirm={() => logoutOthersMutation.mutate()}
        onClose={() => setLogoutAllConfirm(false)}
      />
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 20,
    fontFamily: "NotoSansLao_700Bold",
  },
  scroll: { flex: 1 },
  accountCard: {
    padding: 20,
    marginBottom: 24,
  },
  accountHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 16,
  },
  accountIconBg: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  accountName: {
    fontSize: 18,
    fontFamily: "NotoSansLao_700Bold",
  },
  accountSub: {
    fontSize: 12,
    fontFamily: "NotoSansLao_400Regular",
    marginTop: 2,
  },
  accountDivider: {
    height: 1,
    marginBottom: 16,
  },
  accountInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  accountInfoItem: {
    flex: 1,
  },
  accountInfoLabel: {
    fontSize: 11,
    fontFamily: "NotoSansLao_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  accountInfoValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  accountInfoValue: {
    fontSize: 15,
    fontFamily: "NotoSansLao_600SemiBold",
  },
  changePhoneBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "rgba(0,53,189,0.08)",
  },
  changePhoneBtnText: {
    fontSize: 13,
    fontFamily: "NotoSansLao_600SemiBold",
    color: "#0035BD",
  },
  sectionTitle: {
    fontSize: 13,
    fontFamily: "NotoSansLao_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 10,
  },
  menuCard: {
    overflow: "hidden",
    marginBottom: 24,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  menuItemBorder: {
    borderBottomWidth: 1,
  },
  menuItemIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  menuItemContent: {
    flex: 1,
    gap: 1,
  },
  menuItemLabel: {
    fontSize: 15,
    fontFamily: "NotoSansLao_600SemiBold",
  },
  menuItemSub: {
    fontSize: 11,
    fontFamily: "NotoSansLao_400Regular",
  },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "rgba(239,68,68,0.3)",
    backgroundColor: "rgba(239,68,68,0.06)",
  },
  deleteBtnText: {
    fontSize: 15,
    fontFamily: "NotoSansLao_600SemiBold",
    color: "#ef4444",
  },
  deleteNote: {
    fontSize: 11,
    fontFamily: "NotoSansLao_400Regular",
    textAlign: "center",
    marginTop: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  modalContent: {
    borderRadius: 20,
    padding: 24,
    gap: 14,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: "NotoSansLao_700Bold",
    textAlign: "center",
  },
  modalSub: {
    fontSize: 13,
    fontFamily: "NotoSansLao_400Regular",
    textAlign: "center",
  },
  modalInput: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  modalInputText: {
    fontSize: 15,
    fontFamily: "NotoSansLao_500Medium",
    flex: 1,
  },
  phonePrefix: {
    fontSize: 15,
    fontFamily: "NotoSansLao_600SemiBold",
  },
  modalBtnRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  modalSecondaryBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  modalSecondaryBtnText: {
    fontSize: 14,
    fontFamily: "NotoSansLao_600SemiBold",
  },
  modalPrimaryBtn: {
    flex: 1,
    alignSelf: "stretch" as const,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#0035BD",
  },
  modalPrimaryBtnText: {
    fontSize: 14,
    fontFamily: "NotoSansLao_600SemiBold",
    color: "#fff",
  },
  modalSuccess: {
    alignItems: "center",
    gap: 12,
  },
  successCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  errorText: {
    fontSize: 12,
    fontFamily: "NotoSansLao_500Medium",
    color: "#ef4444",
  },
  pinContainer: {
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
  overlayPinInput: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0,
    fontSize: 16,
    fontFamily: "NotoSansLao_400Regular",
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
  deleteConfirmLabel: {
    fontSize: 12,
    fontFamily: "NotoSansLao_500Medium",
    textAlign: "center",
  },
  deleteFinalBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#ef4444",
  },
  deleteFinalBtnText: {
    fontSize: 14,
    fontFamily: "NotoSansLao_600SemiBold",
    color: "#fff",
  },
  sessionsCard: {
    overflow: "hidden",
    marginBottom: 24,
    padding: 0,
  },
  sessionsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    paddingBottom: 12,
  },
  sessionsHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sessionsHeaderText: {
    fontSize: 15,
    fontFamily: "NotoSansLao_600SemiBold",
  },
  logoutAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "rgba(239,68,68,0.08)",
  },
  logoutAllText: {
    fontSize: 12,
    fontFamily: "NotoSansLao_600SemiBold",
    color: "#ef4444",
  },
  sessionsLoading: {
    padding: 30,
    alignItems: "center",
  },
  sessionsEmpty: {
    padding: 30,
    alignItems: "center",
    gap: 8,
  },
  sessionsEmptyText: {
    fontSize: 13,
    fontFamily: "NotoSansLao_400Regular",
  },
  sessionItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    paddingHorizontal: 16,
    gap: 12,
  },
  sessionItemBorder: {
    borderBottomWidth: 1,
  },
  sessionIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  sessionInfo: {
    flex: 1,
    gap: 2,
  },
  sessionNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sessionName: {
    fontSize: 14,
    fontFamily: "NotoSansLao_600SemiBold",
    flexShrink: 1,
  },
  currentBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(0,53,189,0.12)",
  },
  currentBadgeText: {
    fontSize: 10,
    fontFamily: "NotoSansLao_600SemiBold",
    color: "#0035BD",
  },
  sessionDetail: {
    fontSize: 11,
    fontFamily: "NotoSansLao_400Regular",
  },
  sessionTime: {
    fontSize: 10,
    fontFamily: "NotoSansLao_400Regular",
  },
  sessionLogoutBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(239,68,68,0.08)",
  },
});

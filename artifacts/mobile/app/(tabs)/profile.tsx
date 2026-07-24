import React, { useState } from "react";
import {
  View,
  Text as RNText,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Switch,
  Modal,
  TextInput,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { useNotifications } from "@/lib/notification-context";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark, toggleTheme } = useTheme();
  const { user, signOut, updateUser } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const { unreadCount } = useNotifications();

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editProfileImage, setEditProfileImage] = useState<string | null>(null);

  const openEditModal = () => {
    setEditFirstName(user?.firstName || "");
    setEditLastName(user?.lastName || "");
    setEditPhone(user?.phone || "");
    setEditEmail(user?.email || "");
    setEditAddress(user?.address || "");
    setEditProfileImage(user?.profileImage || null);
    setShowEditModal(true);
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const pickProfileImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setEditProfileImage(result.assets[0].uri);
    }
  };

  const saveProfile = async () => {
    await updateUser({
      firstName: editFirstName.trim(),
      lastName: editLastName.trim(),
      phone: editPhone.trim() || undefined,
      email: editEmail.trim() || undefined,
      address: editAddress.trim() || undefined,
      profileImage: editProfileImage || undefined,
    });
    setShowEditModal(false);
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleLogout = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    setLoggingOut(true);
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await signOut();
    setShowLogoutModal(false);
    setLoggingOut(false);
    router.replace("/login");
  };

  const roleLabel =
    user?.role === "company"
      ? (language === "lo" ? "ບັນຊີບໍລິສັດ" : "Company Account")
      : user?.role === "operator"
        ? (language === "lo" ? "ຜູ້ໃຫ້ບໍລິການ" : "Service Provider")
        : user?.role === "designer"
          ? (language === "lo" ? "ຜູ້ອອກແບບ" : "Designer")
          : (language === "lo" ? "ປະຊາຊົນ" : "Citizen");

  const personalInfoItems = [
    { icon: "person-outline" as const, label: language === "lo" ? "ຊື່ ແລະ ນາມສະກຸນ" : "Full Name", value: [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "-" },
    { icon: "call-outline" as const, label: language === "lo" ? "ເບີໂທ" : "Phone", value: user?.phone || "-" },
    { icon: "mail-outline" as const, label: language === "lo" ? "ອີເມວ" : "Email", value: user?.email || "-" },
    { icon: "location-outline" as const, label: language === "lo" ? "ທີ່ຢູ່" : "Address", value: user?.address || "-" },
    { icon: "shield-checkmark-outline" as const, label: language === "lo" ? "ປະເພດບັນຊີ" : "Account Type", value: roleLabel },
  ];

  const settingsItems = [
    { icon: "person-circle-outline" as const, label: language === "lo" ? "ຂໍ້ມູນສ່ວນຕົວ" : "Personal Info", color: PRIMARY, type: "personal" as const },
    { icon: "settings-outline" as const, label: t.profile.accountSettings, color: "#1a5ae8", type: "account" as const },
    { icon: "language-outline" as const, label: t.common.language, color: "#10b981", type: "language" as const },
    { icon: (isDark ? "moon" : "sunny-outline") as any, label: t.profile.darkMode, color: isDark ? "#0891b2" : "#f59e0b", type: "toggle" as const },
    { icon: "notifications-outline" as const, label: t.profile.notifications, color: "#f59e0b", type: "nav" as const },
  ];

  const otherItems = [
    { icon: "help-circle-outline" as const, label: t.profile.help, color: "#64748b", route: "/help" as const },
    { icon: "information-circle-outline" as const, label: t.profile.about, color: "#64748b", route: "/about" as const },
  ];

  return (
    <GradientBackground>
      <View style={[styles.fixedHeader, { paddingTop: insets.top + webTopInset + 16 }]}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerLabel, { color: colors.headerLabel }]}>Mineral Tracking System</Text>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{t.profile.title}</Text>
          </View>
          <Pressable
            style={[styles.notifBtn, { borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,53,189,0.12)", backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)" }]}
            onPress={() => router.push("/notifications")}
          >
            <Ionicons name="notifications-outline" size={22} color={colors.text} />
            {unreadCount > 0 && (
              <View style={{ position: "absolute", top: -4, right: -4, backgroundColor: "#ef4444", borderRadius: 9, minWidth: 18, height: 18, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }}>
                <Text style={{ color: "#fff", fontSize: 10, fontWeight: "700" as const }}>{unreadCount > 99 ? "99+" : unreadCount}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 120, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <GlassCard style={styles.profileCard}>
          <View style={styles.profileContent}>
            <Pressable onPress={openEditModal} style={styles.avatarContainer}>
              {user?.profileImage ? (
                <Image source={{ uri: user.profileImage }} style={[styles.avatarLarge, { borderColor: colors.avatarBorder }]} />
              ) : (
                <View style={[styles.avatarLarge, { backgroundColor: colors.avatarBg, borderColor: colors.avatarBorder }]}>
                  <Ionicons name="person" size={36} color={PRIMARY} />
                </View>
              )}
              <View style={{ position: "absolute", bottom: 0, right: 0, width: 26, height: 26, borderRadius: 13, backgroundColor: PRIMARY, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: isDark ? "#1e2340" : "#f8faff" }}>
                <Ionicons name="pencil" size={12} color="#fff" />
              </View>
            </Pressable>
            <View style={styles.profileInfo}>
              <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || "User"}
              </Text>
              <View style={[styles.roleBadge, { backgroundColor: PRIMARY + "12" }]}>
                <Ionicons name="shield-checkmark" size={12} color={PRIMARY} />
                <Text style={[styles.roleText, { color: PRIMARY }]}>{roleLabel}</Text>
              </View>
              <Pressable
                onPress={openEditModal}
                style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: PRIMARY + "12", alignSelf: "flex-start" }, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name="create-outline" size={13} color={PRIMARY} />
                <Text style={{ fontSize: 12, color: PRIMARY, fontWeight: "600" as const }}>{language === "lo" ? "ແກ້ໄຂໂປຣໄຟລ" : "Edit Profile"}</Text>
              </Pressable>
            </View>
          </View>
        </GlassCard>

        <View style={styles.menuSection}>
          <View style={styles.sectionTitleRow}>
            <View style={[styles.sectionDot, { backgroundColor: "#0891b2" }]} />
            <Text style={[styles.menuSectionTitle, { color: colors.text }]}>
              {language === "lo" ? "ຂໍ້ມູນອົງກອນ" : "Organization Info"}
            </Text>
          </View>
          <GlassCard style={styles.menuCard}>
            {([
              { icon: "business-outline", label: language === "lo" ? "ຊື່ບໍລິສັດ" : "Company Name", value: language === "lo" ? "ລາວ ມາຍນິ່ງ ກໍ ຈຳກັດ" : "Lao Mining Co., Ltd.", color: "#0891b2" },
              { icon: "document-text-outline", label: language === "lo" ? "ເລກທະບຽນ" : "Registration No.", value: "LMC-REG-2024-0042", color: "#1a5ae8" },
              { icon: "receipt-outline", label: language === "lo" ? "ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ" : "Tax ID", value: "TAX-LA-20240042", color: "#f59e0b" },
              { icon: "diamond-outline", label: language === "lo" ? "ປະເພດແຮ່ທາດ" : "Mineral Type", value: language === "lo" ? "ທອງຄຳ, ທອງແດງ" : "Gold, Copper", color: "#d97706" },
              { icon: "card-outline", label: language === "lo" ? "ໃບອະນຸຍາດ" : "License No.", value: "MIN-LIC-2024-007", color: "#10b981" },
              { icon: "shield-checkmark-outline", label: language === "lo" ? "ສະຖານະ" : "License Status", value: language === "lo" ? "ຢືນຢັນແລ້ວ ✓" : "Verified ✓", color: "#059669" },
              { icon: "location-outline", label: language === "lo" ? "ທີ່ຢູ່" : "Address", value: language === "lo" ? "ບ້ານ ສີວິໄລ, ວຽງຈັນ" : "Sivilay Village, Vientiane", color: "#0891b2" },
              { icon: "call-outline", label: language === "lo" ? "ເບີໂທ" : "Phone", value: user?.phone || "+856 20 5555 0001", color: "#0891b2" },
              { icon: "mail-outline", label: language === "lo" ? "ອີເມວ" : "Email", value: user?.email || "company@laomining.com", color: "#0891b2" },
            ] as Array<{ icon: string; label: string; value: string; color: string }>).map((item, i, arr) => (
              <View key={i} style={[styles.infoItem, i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider }]}>
                <View style={[styles.infoIcon, { backgroundColor: item.color + "15" }]}>
                  <Ionicons name={item.icon as any} size={18} color={item.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{item.label}</Text>
                  <Text style={[styles.infoValue, { color: colors.text }]}>{item.value}</Text>
                </View>
              </View>
            ))}
          </GlassCard>
        </View>

        <View style={styles.menuSection}>
          <View style={styles.sectionTitleRow}>
            <View style={styles.sectionDot} />
            <Text style={[styles.menuSectionTitle, { color: colors.text }]}>{t.profile.settings}</Text>
          </View>
          <GlassCard style={styles.menuCard}>
            {settingsItems.map((item, i) => (
              <Pressable
                key={i}
                style={({ pressed }) => [
                  styles.menuItem,
                  i < settingsItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
                  pressed && item.type !== "toggle" && { opacity: 0.7 },
                ]}
                onPress={() => {
                  if (item.type === "toggle") {
                    return;
                  } else if (item.type === "personal") {
                    openEditModal();
                  } else if (item.type === "account") {
                    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push("/account-settings");
                  } else if (item.type === "nav" && item.label === t.profile.notifications) {
                    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push("/notifications");
                  } else if (item.type !== "language") {
                    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }
                }}
              >
                <View style={[styles.menuItemIcon, { backgroundColor: item.color + "18" }]}>
                  <Ionicons name={item.icon} size={20} color={item.color} />
                </View>
                <Text style={[styles.menuItemLabel, { color: colors.text }]}>{item.label}</Text>
                {item.type === "language" ? (
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    <Pressable
                      onPress={() => {
                        setLanguage("lo");
                        if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      }}
                      style={[styles.langBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,53,189,0.08)" }, language === "lo" && styles.langBtnActive]}
                    >
                      <Text style={[styles.langBtnText, { color: colors.textSecondary }, language === "lo" && styles.langBtnTextActive]}>ລາວ</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setLanguage("en");
                        if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      }}
                      style={[styles.langBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,53,189,0.08)" }, language === "en" && styles.langBtnActive]}
                    >
                      <Text style={[styles.langBtnText, { color: colors.textSecondary }, language === "en" && styles.langBtnTextActive]}>EN</Text>
                    </Pressable>
                  </View>
                ) : item.type === "toggle" ? (
                  <Switch
                    value={isDark}
                    onValueChange={() => {
                      toggleTheme();
                      if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                    trackColor={{ false: "#e2e8f0", true: PRIMARY }}
                    thumbColor="#fff"
                  />
                ) : (
                  <Ionicons name="chevron-forward" size={18} color={colors.chevron} />
                )}
              </Pressable>
            ))}
          </GlassCard>
        </View>

        <View style={styles.menuSection}>
          <View style={styles.sectionTitleRow}>
            <View style={styles.sectionDot} />
            <Text style={[styles.menuSectionTitle, { color: colors.text }]}>{language === "lo" ? "ອື່ນໆ" : "More"}</Text>
          </View>
          <GlassCard style={styles.menuCard}>
            {otherItems.map((item, i) => (
              <Pressable
                key={i}
                style={({ pressed }) => [
                  styles.menuItem,
                  i < otherItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
                  pressed && { opacity: 0.7 },
                ]}
                onPress={() => {
                  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push(item.route);
                }}
              >
                <View style={[styles.menuItemIcon, { backgroundColor: item.color + "18" }]}>
                  <Ionicons name={item.icon} size={20} color={item.color} />
                </View>
                <Text style={[styles.menuItemLabel, { color: colors.text }]}>{item.label}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.chevron} />
              </Pressable>
            ))}
          </GlassCard>
        </View>

        <Pressable
          style={({ pressed }) => [styles.logoutStandalone, pressed && { opacity: 0.7 }]}
          onPress={handleLogout}
        >
          <Ionicons name="log-out-outline" size={18} color="#f43f5e" />
          <Text style={styles.logoutStandaloneText}>{language === "lo" ? "ອອກຈາກລະບົບ" : "Sign Out"}</Text>
        </Pressable>

        <Text style={[styles.footerCredit, { color: colors.textMuted }]}>© ກະຊວງການເງິນ</Text>
        <Text style={[styles.version, { color: colors.textMuted }]}>MTS v1.0.0</Text>
      </ScrollView>

      <Modal
        visible={showEditModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEditModal(false)}
      >
        <Pressable style={styles.logoutOverlay} onPress={() => setShowEditModal(false)}>
          <Pressable style={[styles.logoutModal, { backgroundColor: colors.modalBg, borderColor: colors.modalBorder }]} onPress={() => { }}>
            <Pressable onPress={pickProfileImage} style={styles.editAvatarWrapper}>
              {editProfileImage ? (
                <Image source={{ uri: editProfileImage }} style={styles.editAvatarImage} />
              ) : (
                <View style={[styles.editAvatarCircle, { backgroundColor: colors.avatarBg }]}>
                  <Ionicons name="person" size={32} color={PRIMARY} />
                </View>
              )}
              <View style={styles.editAvatarBadge}>
                <Ionicons name="camera" size={12} color="#fff" />
              </View>
            </Pressable>
            <Text style={[styles.logoutTitle, { color: colors.text }]}>
              {language === "lo" ? "ແກ້ໄຂໂປຣໄຟລ" : "Edit Profile"}
            </Text>

            <View style={styles.editFieldsContainer}>
              <View style={styles.editFieldRow}>
                <View style={[styles.editField, { backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.1)" }]}>
                  <Text style={[styles.editFieldLabel, { color: colors.textMuted }]}>{language === "lo" ? "ຊື່" : "First Name"}</Text>
                  <TextInput
                    style={[styles.editFieldInput, { color: colors.text }]}
                    value={editFirstName}
                    onChangeText={setEditFirstName}
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
                <View style={[styles.editField, { backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.1)" }]}>
                  <Text style={[styles.editFieldLabel, { color: colors.textMuted }]}>{language === "lo" ? "ນາມສະກຸນ" : "Last Name"}</Text>
                  <TextInput
                    style={[styles.editFieldInput, { color: colors.text }]}
                    value={editLastName}
                    onChangeText={setEditLastName}
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              </View>
              <View style={[styles.editField, { backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.1)" }]}>
                <Text style={[styles.editFieldLabel, { color: colors.textMuted }]}>{language === "lo" ? "ເບີໂທ" : "Phone"}</Text>
                <TextInput
                  style={[styles.editFieldInput, { color: colors.text }]}
                  value={editPhone}
                  onChangeText={setEditPhone}
                  keyboardType="phone-pad"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={[styles.editField, { backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.1)" }]}>
                <Text style={[styles.editFieldLabel, { color: colors.textMuted }]}>{language === "lo" ? "ອີເມວ" : "Email"}</Text>
                <TextInput
                  style={[styles.editFieldInput, { color: colors.text }]}
                  value={editEmail}
                  onChangeText={setEditEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={[styles.editField, { backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.1)" }]}>
                <Text style={[styles.editFieldLabel, { color: colors.textMuted }]}>{language === "lo" ? "ທີ່ຢູ່" : "Address"}</Text>
                <TextInput
                  style={[styles.editFieldInput, { color: colors.text }]}
                  value={editAddress}
                  onChangeText={setEditAddress}
                  placeholder={language === "lo" ? "ບ້ານ, ເມືອງ, ແຂວງ" : "Village, District, Province"}
                  placeholderTextColor={colors.textMuted}
                  multiline
                />
              </View>
            </View>

            <View style={styles.logoutBtnRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.logoutCancelBtn,
                  { backgroundColor: colors.cancelBtnBg, borderColor: colors.cancelBtnBorder },
                  pressed && { opacity: 0.7, transform: [{ scale: 0.97 }] },
                ]}
                onPress={() => setShowEditModal(false)}
              >
                <Text style={[styles.logoutCancelText, { color: colors.textSecondary }]}>{t.common.cancel}</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.editSaveBtn,
                  pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
                ]}
                onPress={saveProfile}
              >
                <Ionicons name="checkmark" size={18} color="#fff" style={{ marginRight: 4 }} />
                <Text style={styles.logoutConfirmText}>
                  {language === "lo" ? "ບັນທຶກ" : "Save"}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <Pressable
          style={styles.logoutOverlay}
          onPress={() => !loggingOut && setShowLogoutModal(false)}
        >
          <Pressable style={[styles.logoutModal, { backgroundColor: colors.modalBg, borderColor: colors.modalBorder }]} onPress={() => { }}>
            <View style={styles.logoutIconCircle}>
              <View style={styles.logoutIconInner}>
                <Ionicons name="log-out-outline" size={32} color="#ef4444" />
              </View>
            </View>
            <Text style={[styles.logoutTitle, { color: colors.text }]}>
              {language === "lo" ? "ອອກຈາກລະບົບ" : "Sign Out"}
            </Text>
            <Text style={[styles.logoutMessage, { color: colors.textSecondary }]}>
              {language === "lo"
                ? "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການອອກຈາກລະບົບ?\nທ່ານຈະຕ້ອງເຂົ້າສູ່ລະບົບໃໝ່ອີກຄັ້ງ"
                : "Are you sure you want to sign out?\nYou'll need to log in again"}
            </Text>
            <View style={styles.logoutBtnRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.logoutCancelBtn,
                  { backgroundColor: colors.cancelBtnBg, borderColor: colors.cancelBtnBorder },
                  pressed && { opacity: 0.7, transform: [{ scale: 0.97 }] },
                ]}
                onPress={() => {
                  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowLogoutModal(false);
                }}
                disabled={loggingOut}
              >
                <Text style={[styles.logoutCancelText, { color: colors.textSecondary }]}>{t.common.cancel}</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.logoutConfirmBtn,
                  pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
                  loggingOut && { opacity: 0.6 },
                ]}
                onPress={confirmLogout}
                disabled={loggingOut}
              >
                <Ionicons name="log-out-outline" size={18} color="#fff" style={{ marginRight: 6 }} />
                <Text style={styles.logoutConfirmText}>
                  {loggingOut
                    ? (language === "lo" ? "ກຳລັງອອກ..." : "Signing out...")
                    : (language === "lo" ? "ອອກຈາກລະບົບ" : "Sign Out")}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  fixedHeader: { paddingHorizontal: 20, paddingBottom: 12 },
  headerRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  headerLabel: { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 2 },
  headerTitle: { fontSize: 28, fontWeight: "800", marginTop: 4 },
  notifBtn: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  profileCard: { marginBottom: 20, padding: 20 },
  profileContent: { flexDirection: "row", alignItems: "center", gap: 16, marginBottom: 16 },
  avatarContainer: { position: "relative" },
  avatarLarge: { width: 72, height: 72, borderRadius: 18, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  verifiedBadge: { position: "absolute", bottom: 0, right: -2, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  profileInfo: { flex: 1, gap: 4 },
  profileName: { fontSize: 20, fontWeight: "700" },
  profilePhone: { fontSize: 13 },
  roleBadge: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, marginTop: 2 },
  roleText: { fontSize: 11, fontWeight: "600" },
  editProfileBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12 },
  editProfileText: { fontSize: 13, fontWeight: "600" },
  menuSection: { marginBottom: 16 },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  sectionDot: { width: 3, height: 18, backgroundColor: PRIMARY, borderRadius: 2 },
  menuSectionTitle: { fontSize: 16, fontWeight: "700" },
  menuCard: { padding: 0, overflow: "hidden" },
  infoItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  infoIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  infoLabel: { fontSize: 11, marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: "500" },
  menuItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  menuItemIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  menuItemLabel: { flex: 1, fontSize: 15, fontWeight: "500" },
  langBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  langBtnActive: { backgroundColor: PRIMARY },
  langBtnText: { fontSize: 12, fontWeight: "600" },
  langBtnTextActive: { color: "#fff" },
  logoutStandalone: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 32, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: "rgba(244,63,94,0.3)", backgroundColor: "rgba(244,63,94,0.06)", marginHorizontal: 4 },
  logoutStandaloneText: { fontSize: 15, fontWeight: "600", color: "#f43f5e" },
  footerCredit: { textAlign: "center", fontSize: 13, fontWeight: "500", marginTop: 24 },
  version: { textAlign: "center", fontSize: 12, marginTop: 4, marginBottom: 20 },
  logoutOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 24 },
  logoutModal: { borderRadius: 24, padding: 28, width: "100%", maxWidth: 360, alignItems: "center", borderWidth: 1 },
  logoutIconCircle: { width: 80, height: 80, borderRadius: 18, backgroundColor: "rgba(239,68,68,0.1)", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  logoutIconInner: { width: 56, height: 56, borderRadius: 18, backgroundColor: "rgba(239,68,68,0.15)", alignItems: "center", justifyContent: "center" },
  logoutTitle: { fontSize: 20, fontWeight: "700", marginBottom: 8 },
  logoutMessage: { fontSize: 14, textAlign: "center", lineHeight: 20, marginBottom: 24 },
  logoutBtnRow: { flexDirection: "row", gap: 12, width: "100%" },
  logoutCancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, borderWidth: 1, alignItems: "center" },
  logoutCancelText: { fontSize: 15, fontWeight: "600" },
  logoutConfirmBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: "#ef4444", flexDirection: "row", alignItems: "center", justifyContent: "center" },
  logoutConfirmText: { fontSize: 15, fontWeight: "600", color: "#fff" },
  editAvatarWrapper: { alignItems: "center", marginBottom: 12 },
  editAvatarImage: { width: 72, height: 72, borderRadius: 18 },
  editAvatarCircle: { width: 72, height: 72, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  editAvatarBadge: { position: "absolute", bottom: 0, right: 0, width: 24, height: 24, borderRadius: 8, backgroundColor: PRIMARY, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },
  editFieldsContainer: { width: "100%", gap: 10, marginBottom: 20 },
  editFieldRow: { flexDirection: "row", gap: 10 },
  editField: { flex: 1, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10 },
  editFieldLabel: { fontSize: 11, fontWeight: "500", marginBottom: 2 },
  editFieldInput: { fontSize: 15, fontWeight: "500", paddingVertical: 2 },
  editSaveBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: PRIMARY, flexDirection: "row", alignItems: "center", justifyContent: "center" },
});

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
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText as Text } from "@/components/LaoText";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;

export default function AdminProfileScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { user, signOut, updateUser } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const { isDark, toggleTheme, colors } = useTheme();
  const roleLabel =
    user?.role === "superadmin"
      ? (language === "lo" ? "ຜູ້ດູແລລະບົບສູງສຸດ" : "Super Admin")
      : user?.role === "admin"
        ? (language === "lo" ? "ຜູ້ດູແລລະບົບ" : "Admin")
        : (language === "lo" ? "ຜູ້ໃຊ້ລະບົບ" : "System User");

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

  const menuSections = [
    {
      title: t.common.general,
      items: [
        { icon: "person-outline" as const, label: t.profile.editProfile, color: PRIMARY, type: "editProfile" as const },
        { icon: "settings-outline" as const, label: t.profile.accountSettings, color: "#1a5ae8", type: "nav" as const },
        { icon: "language-outline" as const, label: t.common.language, color: "#10b981", type: "language" as const },
        {
          icon: (isDark ? "moon" : "sunny-outline") as any,
          label: t.profile.darkMode,
          color: isDark ? "#0891b2" : "#f59e0b",
          type: "toggle" as const,
        },
      ],
    },
    {
      title: t.common.other,
      items: [
        { icon: "help-circle-outline" as const, label: t.profile.help, color: "#64748b", type: "help" as const },
        { icon: "information-circle-outline" as const, label: t.profile.about, color: "#64748b", type: "about" as const },
      ],
    },
  ];

  return (
    <LinearGradient colors={colors.gradientColors as unknown as [string, string, string]} style={styles.container}>
      <View style={[styles.fixedHeader, { paddingTop: insets.top + webTopInset + 16 }]}>
        <Text style={[styles.headerLabel, { color: colors.headerLabel }]}>{t.admin.superAdmin}</Text>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t.profile.title}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 120, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={styles.profileContent}>
            <View style={styles.avatarContainer}>
              {user?.profileImage ? (
                <Image source={{ uri: user.profileImage }} style={[styles.avatarLarge, { borderColor: colors.avatarBorder }]} />
              ) : (
                <View style={[styles.avatarLarge, { backgroundColor: colors.avatarBg, borderColor: colors.avatarBorder }]}>
                  <Ionicons name="shield-checkmark" size={36} color={PRIMARY} />
                </View>
              )}
              <View style={[styles.verifiedBadge, { backgroundColor: isDark ? "#1e2139" : "#fff" }]}>
                <Ionicons name="checkmark-circle" size={22} color="#3b82f6" />
              </View>
            </View>
            <View style={styles.profileInfo}>
              <Text style={[styles.profileName, { color: colors.text }]}>
                {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Admin"}
              </Text>
              <Text style={[styles.profileRole, { color: colors.headerLabel }]}>{roleLabel}</Text>
              <View style={styles.empCodeBadge}>
                <Ionicons name="id-card-outline" size={12} color={colors.headerLabel} />
                <Text style={[styles.empCodeText, { color: colors.textSecondary }]}>{user?.phone || "admin@mts.gov.la"}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.menuSection}>
          <View style={styles.sectionTitleRow}>
            <View style={[styles.sectionDot, { backgroundColor: PRIMARY }]} />
            <Text style={[styles.menuSectionTitle, { color: colors.text }]}>
              {language === "lo" ? "ຂໍ້ມູນອົງກອນ" : "Organization Info"}
            </Text>
          </View>
          <View style={[styles.menuCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            {([
              { icon: "business-outline", label: language === "lo" ? "ອົງກອນ" : "Organization", value: language === "lo" ? "ກະຊວງໂຍທາທິການ ແລະ ຂົນສົ່ງ" : "Ministry of Public Works & Transport", color: PRIMARY },
              { icon: "shield-checkmark-outline", label: language === "lo" ? "ຕຳແໜ່ງ" : "Role", value: roleLabel, color: "#1a5ae8" },
              { icon: "layers-outline", label: language === "lo" ? "ກົມ" : "Department", value: language === "lo" ? "ກົມຊັບພະຍາກອນແຮ່ທາດ" : "Dept. of Mineral Resources", color: "#0891b2" },
              { icon: "id-card-outline", label: language === "lo" ? "ລະຫັດພະນັກງານ" : "Employee ID", value: `ADM-${(user?.phone || "").slice(-4) || "0001"}`, color: "#d97706" },
              { icon: "key-outline", label: language === "lo" ? "ລະດັບການເຂົ້າເຖິງ" : "Access Level", value: language === "lo" ? "ລະດັບ 5 (ທຸກສິດ)" : "Level 5 (Full Access)", color: "#ef4444" },
              { icon: "call-outline", label: language === "lo" ? "ເບີໂທ" : "Phone", value: user?.phone || "-", color: "#0891b2" },
              { icon: "mail-outline", label: language === "lo" ? "ອີເມວ" : "Email", value: user?.email || "admin@mts.gov.la", color: "#10b981" },
            ] as Array<{ icon: string; label: string; value: string; color: string }>).map((item, i, arr) => (
              <View key={i} style={[styles.orgInfoItem, i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider }]}>
                <View style={[styles.orgInfoIcon, { backgroundColor: item.color + "15" }]}>
                  <Ionicons name={item.icon as any} size={18} color={item.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.orgInfoLabel, { color: colors.textMuted }]}>{item.label}</Text>
                  <Text style={[styles.orgInfoValue, { color: colors.text }]}>{item.value}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {menuSections.map((section, sIndex) => (
          <View key={sIndex} style={styles.menuSection}>
            <Text style={[styles.menuSectionTitle, { color: colors.textMuted }]}>{section.title}</Text>
            <View style={[styles.menuCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              {section.items.map((item, iIndex) => (
                <Pressable
                  key={iIndex}
                  style={({ pressed }) => [
                    styles.menuItem,
                    iIndex < section.items.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
                    pressed && item.type !== "toggle" && { opacity: 0.7 },
                  ]}
                  onPress={() => {
                    if (item.type === "toggle") {
                      return;
                    } else if (item.type === "editProfile") {
                      openEditModal();
                    } else if (item.label === t.profile.accountSettings) {
                      if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push("/account-settings");
                    } else if (item.type === "help") {
                      if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push("/help");
                    } else if (item.type === "about") {
                      if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push("/about");
                    } else {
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
            </View>
          </View>
        ))}

        <Pressable
          style={({ pressed }) => [styles.logoutStandalone, pressed && { opacity: 0.7 }]}
          onPress={handleLogout}
        >
          <Ionicons name="log-out-outline" size={18} color="#f43f5e" />
          <Text style={styles.logoutStandaloneText}>{language === "lo" ? "ອອກຈາກລະບົບ" : "Sign Out"}</Text>
        </Pressable>

        <Text style={[styles.version, { color: colors.textMuted }]}>MTS v1.0.0</Text>
      </ScrollView>

      <Modal
        visible={showEditModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEditModal(false)}
      >
        <Pressable style={styles.logoutOverlay} onPress={() => setShowEditModal(false)}>
          <Pressable style={[styles.logoutModal, { backgroundColor: colors.modalBg, borderColor: colors.modalBorder }]} onPress={() => {}}>
            <Pressable onPress={pickProfileImage} style={styles.editAvatarWrapper}>
              {editProfileImage ? (
                <Image source={{ uri: editProfileImage }} style={styles.editAvatarImage} />
              ) : (
                <View style={[styles.editAvatarCircle, { backgroundColor: colors.avatarBg }]}>
                  <Ionicons name="shield-checkmark" size={32} color={PRIMARY} />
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
          <Pressable style={[styles.logoutModal, { backgroundColor: colors.modalBg, borderColor: colors.modalBorder }]} onPress={() => {}}>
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
                <Text style={[styles.logoutCancelText, { color: colors.textSecondary }]}>
                  {t.common.cancel}
                </Text>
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
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1 },
  fixedHeader: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 6 },
  headerLabel: { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 2 },
  headerTitle: { fontSize: 28, fontWeight: "800", marginTop: 4 },
  profileCard: { borderRadius: 20, padding: 20, marginBottom: 24, borderWidth: 1 },
  profileContent: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatarContainer: { position: "relative" },
  avatarLarge: { width: 72, height: 72, borderRadius: 18, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  verifiedBadge: { position: "absolute", bottom: 0, right: -2, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  profileInfo: { flex: 1, gap: 2 },
  profileName: { fontSize: 20, fontWeight: "700" },
  profileRole: { fontSize: 13, fontWeight: "500" },
  empCodeBadge: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  empCodeText: { fontSize: 12 },
  menuSection: { marginBottom: 16 },
  sectionTitleRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 8, marginBottom: 10 },
  sectionDot: { width: 6, height: 6, borderRadius: 3 },
  menuSectionTitle: { fontSize: 16, fontWeight: "700" as const },
  menuCard: { borderRadius: 16, borderWidth: 1, overflow: "hidden" as const },
  orgInfoItem: { flexDirection: "row" as const, alignItems: "flex-start" as const, paddingVertical: 14, paddingHorizontal: 16, gap: 12 },
  orgInfoIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center" as const, justifyContent: "center" as const },
  orgInfoLabel: { fontSize: 11, fontWeight: "500" as const, marginBottom: 2 },
  orgInfoValue: { fontSize: 14, fontWeight: "600" as const },
  menuItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  menuItemIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  menuItemLabel: { flex: 1, fontSize: 15, fontWeight: "500" },
  langBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  langBtnActive: { backgroundColor: PRIMARY },
  langBtnText: { fontSize: 12, fontWeight: "600" },
  langBtnTextActive: { color: "#fff" },
  logoutStandalone: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 32, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: "rgba(244,63,94,0.3)", backgroundColor: "rgba(244,63,94,0.06)", marginHorizontal: 4 },
  logoutStandaloneText: { fontSize: 15, fontWeight: "600", color: "#f43f5e" },
  version: { textAlign: "center", fontSize: 12, marginTop: 24, marginBottom: 20 },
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
  editAvatarBadge: { position: "absolute", bottom: 0, right: 0, width: 24, height: 24, borderRadius: 12, backgroundColor: PRIMARY, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },
  editFieldsContainer: { width: "100%", gap: 10, marginBottom: 20 },
  editFieldRow: { flexDirection: "row", gap: 10 },
  editField: { flex: 1, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10 },
  editFieldLabel: { fontSize: 11, fontWeight: "500", marginBottom: 2 },
  editFieldInput: { fontSize: 15, fontWeight: "500", paddingVertical: 2 },
  editSaveBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: PRIMARY, flexDirection: "row", alignItems: "center", justifyContent: "center" },
});

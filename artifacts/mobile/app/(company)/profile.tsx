import React, { useState } from "react";
import {
  View,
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
import { LinearGradient } from "expo-linear-gradient";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;

const DEPT_COLORS: Record<string, string> = {
  building_control: "#3b82f6",
  water_authority: "#06b6d4",
  waste_management: "#22c55e",
  road_dept: "#f59e0b",
  urban_planning: "#0891b2",
  finance: "#ef4444",
  transport: "#0ea5e9",
};

const DEPT_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  building_control: "business",
  water_authority: "water",
  waste_management: "trash",
  road_dept: "car",
  urban_planning: "map",
  finance: "cash",
  transport: "bus",
};

const MODULE_MAP: Record<string, string[]> = {
  building_control: ["Construction Permit"],
  water_authority: ["Water Utility"],
  waste_management: ["Garbage Management"],
  road_dept: ["Road & Infrastructure"],
  urban_planning: ["Zoning & Compliance"],
  finance: ["Payment & Fee"],
  transport: ["Vehicle Verification"],
};

const MODULE_MAP_LO: Record<string, string[]> = {
  building_control: ["ໃບອະນຸຍາດປຸກສ້າງ"],
  water_authority: ["ນ້ຳປະປາ"],
  waste_management: ["ການຈັດການຂີ້ເຫຍື້ອ"],
  road_dept: ["ຖະໜົນ ແລະ ພື້ນຖານໂຄງລ່າງ"],
  urban_planning: ["ການຜັງເມືອງ ແລະ ການປະຕິບັດ"],
  finance: ["ການຊຳລະ ແລະ ຄ່າທຳນຽມ"],
  transport: ["ຢືນຢັນລົດ"],
};

const DEPT_KEY_MAP: Record<string, string> = {
  building_control: "buildingControl",
  water_authority: "waterAuthority",
  waste_management: "wasteManagement",
  road_dept: "roadDept",
  urban_planning: "urbanPlanning",
  finance: "finance",
  transport: "transport",
};

export default function OfficerProfileScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark, toggleTheme } = useTheme();
  const { user, signOut, updateUser } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const companyInfo = (user ?? {}) as any;
  const firstKnown = (...values: unknown[]) => {
    for (const value of values) {
      if (typeof value === "string" && value.trim()) return value.trim();
      if (typeof value === "number") return String(value);
    }
    return "-";
  };

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showPersonalInfo, setShowPersonalInfo] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editProfileImage, setEditProfileImage] = useState<string | null>(null);

  const dept = user?.department || "building_control";
  const isCompany = user?.role === "company";
  // Company users don't have a real department — they're the inverse of an
  // officer. Use the brand primary so the chip reads as a unified business
  // entity rather than picking up the building_control palette by default.
  const deptColor = isCompany ? PRIMARY : (DEPT_COLORS[dept] || PRIMARY);
  const deptIcon: keyof typeof Ionicons.glyphMap = isCompany
    ? "business"
    : (DEPT_ICONS[dept] || "business");
  const deptTransKey = DEPT_KEY_MAP[dept] || "buildingControl";
  // Override the chip + org subtitle so the profile reads as a business
  // entity instead of a government department.
  const companyTypeLabel = language === "lo" ? "ບໍລິສັດກໍ່ສ້າງ" : "Construction Company";
  const companyOrgLabel = language === "lo" ? "ທຸລະກິດເອກະຊົນ" : "Private Enterprise";
  const deptName = isCompany ? companyTypeLabel : ((t.officer as any)[deptTransKey] || dept);
  const orgSubtitle = isCompany ? companyOrgLabel : t.officer.ministryName;
  const modules = language === "lo" ? (MODULE_MAP_LO[dept] || []) : (MODULE_MAP[dept] || []);


  const openPersonalInfo = () => {
    setEditFirstName(user?.firstName || "");
    setEditLastName(user?.lastName || "");
    setEditPhone(user?.phone || "");
    setEditEmail(user?.email || "");
    setEditAddress(user?.address || "");
    setEditProfileImage(user?.profileImage || null);
    setIsEditing(false);
    setShowPersonalInfo(true);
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
    setIsEditing(false);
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

  const initials = `${(user?.firstName || "O")[0]}${(user?.lastName || "")[0] || ""}`.toUpperCase();

  const settingsItems = [
    { icon: "person-outline" as const, label: language === "lo" ? "ຂໍ້ມູນສ່ວນຕົວ" : "Personal Info", color: PRIMARY, type: "personalInfo" as const },
    { icon: "settings-outline" as const, label: t.profile.accountSettings, color: "#1a5ae8", type: "account" as const },
    { icon: "language-outline" as const, label: t.common.language, color: "#10b981", type: "language" as const },
    { icon: (isDark ? "moon" : "sunny-outline") as any, label: t.profile.darkMode, color: isDark ? "#0891b2" : "#f59e0b", type: "toggle" as const },
    { icon: "help-circle-outline" as const, label: t.profile.help, color: "#64748b", type: "help" as const },
    { icon: "information-circle-outline" as const, label: t.profile.about, color: "#64748b", type: "about" as const },
  ];

  return (
    <GradientBackground>
      <View style={[styles.fixedHeader, { paddingTop: insets.top + webTopInset + 16 }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t.profile.title}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 120, paddingHorizontal: 20 }}
        showsVerticalScrollIndicator={false}
      >
        <GlassCard style={styles.profileCard}>
          <View style={styles.profileContent}>
            <View style={styles.avatarContainer}>
              {user?.profileImage ? (
                <Image source={{ uri: user.profileImage }} style={[styles.avatarLarge, { borderColor: deptColor }]} />
              ) : (
                <View style={[styles.avatarLarge, { backgroundColor: deptColor + "15", borderColor: deptColor }]}>
                  <Text style={[styles.initialsText, { color: deptColor }]}>{initials}</Text>
                </View>
              )}
              <View style={[styles.verifiedBadge, { backgroundColor: isDark ? "#1e2139" : "#fff" }]}>
                <Ionicons name="shield-checkmark" size={22} color={deptColor} />
              </View>
            </View>
            <View style={styles.profileInfo}>
              <Text style={[styles.profileName, { color: colors.text }]}>
                {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Officer"}
              </Text>
              <View style={[styles.deptChip, { backgroundColor: deptColor + "15" }]}>
                <Ionicons name={deptIcon as any} size={13} color={deptColor} />
                <Text style={[styles.deptChipText, { color: deptColor }]}>{deptName}</Text>
              </View>
              <Text style={[styles.orgName, { color: colors.textMuted }]}>{orgSubtitle}</Text>
            </View>
          </View>
        </GlassCard>

        <View style={styles.menuSection}>
          <View style={styles.sectionTitleRow}>
            <View style={[styles.sectionDot, { backgroundColor: deptColor }]} />
            <Text style={[styles.menuSectionTitle, { color: colors.text }]}>
              {language === "lo" ? "ຂໍ້ມູນອົງກອນ" : "Organization Info"}
            </Text>
          </View>
          {/* Single-card key-value grid — ERP profile pattern. Each row
              holds one or two label/value pairs separated by a hairline.
              Items with `full: true` span the whole row (long values like
              email and phone). All 7 fields fit in ~4 visible rows. */}
          {/* Single menu row — opens the full-screen org-info detail page.
              Same affordance as Personal Info / Account Settings. */}
          <GlassCard style={styles.menuCard}>
            <Pressable
              style={({ pressed }) => [styles.menuItem, { paddingHorizontal: 16 }, pressed && { opacity: 0.6, backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)" }]}
              onPress={() => {
                if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/org-info");
              }}
              hitSlop={4}
            >
              <View style={[styles.menuItemIcon, { backgroundColor: deptColor + "18" }]}>
                <Ionicons name="business-outline" size={20} color={deptColor} />
              </View>
              <Text style={[styles.menuItemLabel, { color: colors.text }]}>
                {language === "lo" ? "ຂໍ້ມູນອົງກອນ" : "Organization Info"}
              </Text>
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </Pressable>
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
                  } else if (item.type === "personalInfo") {
                    openPersonalInfo();
                  } else if (item.type === "account") {
                    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push("/account-settings");
                  } else if (item.type === "help") {
                    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push("/help");
                  } else if (item.type === "about") {
                    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push("/about");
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
        visible={showPersonalInfo}
        animationType="slide"
        onRequestClose={() => setShowPersonalInfo(false)}
      >
        <LinearGradient colors={colors.gradientColors as unknown as [string, string, string]} style={{ flex: 1 }}>
          <View style={[styles.piHeader, { paddingTop: insets.top + webTopInset + 12 }]}>
            <Pressable onPress={() => setShowPersonalInfo(false)} style={styles.piBackBtn}>
              <Ionicons name="arrow-back" size={22} color={colors.text} />
            </Pressable>
            <Text style={[styles.piHeaderTitle, { color: colors.text }]}>
              {language === "lo" ? "ຂໍ້ມູນສ່ວນຕົວ" : "Personal Info"}
            </Text>
            {isEditing ? (
              <Pressable onPress={saveProfile} style={[styles.piEditBtn, { backgroundColor: PRIMARY }]}>
                <Ionicons name="checkmark" size={18} color="#fff" />
                <Text style={styles.piEditBtnTextSave}>{language === "lo" ? "ບັນທຶກ" : "Save"}</Text>
              </Pressable>
            ) : (
              <Pressable onPress={() => setIsEditing(true)} style={[styles.piEditBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,53,189,0.08)" }]}>
                <Ionicons name="create-outline" size={16} color={PRIMARY} />
                <Text style={[styles.piEditBtnText, { color: PRIMARY }]}>{language === "lo" ? "ແກ້ໄຂ" : "Edit"}</Text>
              </Pressable>
            )}
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
            <View style={styles.piAvatarSection}>
              <Pressable onPress={isEditing ? pickProfileImage : undefined} disabled={!isEditing}>
                {(isEditing ? editProfileImage : user?.profileImage) ? (
                  <Image source={{ uri: isEditing ? editProfileImage! : user!.profileImage! }} style={[styles.piAvatarLarge, { borderColor: deptColor }]} />
                ) : (
                  <View style={[styles.piAvatarLarge, { backgroundColor: deptColor + "15", borderColor: deptColor }]}>
                    <Text style={[styles.piAvatarInitials, { color: deptColor }]}>{initials}</Text>
                  </View>
                )}
                {isEditing && (
                  <View style={[styles.piCameraBadge, { backgroundColor: deptColor }]}>
                    <Ionicons name="camera" size={14} color="#fff" />
                  </View>
                )}
              </Pressable>
              <View style={[styles.deptChip, { backgroundColor: deptColor + "15", marginTop: 12 }]}>
                <Ionicons name={deptIcon as any} size={13} color={deptColor} />
                <Text style={[styles.deptChipText, { color: deptColor }]}>{deptName}</Text>
              </View>
            </View>

            <GlassCard style={styles.piCard}>
              <View style={styles.piFieldGroup}>
                <Text style={[styles.piSectionLabel, { color: colors.textMuted }]}>{language === "lo" ? "ຊື່" : "First Name"}</Text>
                {isEditing ? (
                  <TextInput style={[styles.piInput, { color: colors.text, backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.1)" }]} value={editFirstName} onChangeText={setEditFirstName} />
                ) : (
                  <Text style={[styles.piFieldValue, { color: colors.text }]}>{user?.firstName || "-"}</Text>
                )}
              </View>
              <View style={[styles.piDivider, { backgroundColor: colors.divider }]} />
              <View style={styles.piFieldGroup}>
                <Text style={[styles.piSectionLabel, { color: colors.textMuted }]}>{language === "lo" ? "ນາມສະກຸນ" : "Last Name"}</Text>
                {isEditing ? (
                  <TextInput style={[styles.piInput, { color: colors.text, backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.1)" }]} value={editLastName} onChangeText={setEditLastName} />
                ) : (
                  <Text style={[styles.piFieldValue, { color: colors.text }]}>{user?.lastName || "-"}</Text>
                )}
              </View>
            </GlassCard>

            <GlassCard style={styles.piCard}>
              <View style={styles.piFieldGroup}>
                <View style={styles.piFieldRow}>
                  <Ionicons name="call-outline" size={16} color={colors.textMuted} />
                  <Text style={[styles.piSectionLabel, { color: colors.textMuted }]}>{language === "lo" ? "ເບີໂທ" : "Phone"}</Text>
                </View>
                {isEditing ? (
                  <TextInput style={[styles.piInput, { color: colors.text, backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.1)" }]} value={editPhone} onChangeText={setEditPhone} keyboardType="phone-pad" />
                ) : (
                  <Text style={[styles.piFieldValue, { color: colors.text }]}>{user?.phone || "-"}</Text>
                )}
              </View>
              <View style={[styles.piDivider, { backgroundColor: colors.divider }]} />
              <View style={styles.piFieldGroup}>
                <View style={styles.piFieldRow}>
                  <Ionicons name="mail-outline" size={16} color={colors.textMuted} />
                  <Text style={[styles.piSectionLabel, { color: colors.textMuted }]}>{language === "lo" ? "ອີເມວ" : "Email"}</Text>
                </View>
                {isEditing ? (
                  <TextInput style={[styles.piInput, { color: colors.text, backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.1)" }]} value={editEmail} onChangeText={setEditEmail} keyboardType="email-address" autoCapitalize="none" />
                ) : (
                  <Text style={[styles.piFieldValue, { color: colors.text }]}>{user?.email || "-"}</Text>
                )}
              </View>
              <View style={[styles.piDivider, { backgroundColor: colors.divider }]} />
              <View style={styles.piFieldGroup}>
                <View style={styles.piFieldRow}>
                  <Ionicons name="location-outline" size={16} color={colors.textMuted} />
                  <Text style={[styles.piSectionLabel, { color: colors.textMuted }]}>{language === "lo" ? "ທີ່ຢູ່" : "Address"}</Text>
                </View>
                {isEditing ? (
                  <TextInput style={[styles.piInput, { color: colors.text, backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.1)" }]} value={editAddress} onChangeText={setEditAddress} placeholder={language === "lo" ? "ບ້ານ, ເມືອງ, ແຂວງ" : "Village, District, Province"} placeholderTextColor={colors.textMuted} multiline />
                ) : (
                  <Text style={[styles.piFieldValue, { color: colors.text }]}>{user?.address || (language === "lo" ? "ຍັງບໍ່ໄດ້ລະບຸ" : "Not specified")}</Text>
                )}
              </View>
            </GlassCard>

            <GlassCard style={styles.piCard}>
              <View style={styles.piFieldGroup}>
                <View style={styles.piFieldRow}>
                  <Ionicons name="briefcase-outline" size={16} color={colors.textMuted} />
                  <Text style={[styles.piSectionLabel, { color: colors.textMuted }]}>
                    {language === "lo" ? "ຕຳແໜ່ງ" : "Position"}
                  </Text>
                </View>
                <Text style={[styles.piFieldValue, { color: colors.text }]}>
                  {isCompany
                    ? (language === "lo" ? "ຜູ້ຕາງໜ້າບໍລິສັດ" : "Company Representative")
                    : (language === "lo" ? "ເຈົ້າໜ້າທີ່" : "Officer")}
                </Text>
              </View>
              <View style={[styles.piDivider, { backgroundColor: colors.divider }]} />
              <View style={styles.piFieldGroup}>
                <View style={styles.piFieldRow}>
                  <Ionicons name={isCompany ? "business-outline" : (deptIcon as any)} size={16} color={colors.textMuted} />
                  <Text style={[styles.piSectionLabel, { color: colors.textMuted }]}>
                    {isCompany
                      ? (language === "lo" ? "ປະເພດທຸລະກິດ" : "Business Type")
                      : (language === "lo" ? "ກົມ" : "Department")}
                  </Text>
                </View>
                <Text style={[styles.piFieldValue, { color: colors.text }]}>{deptName}</Text>
              </View>
              <View style={[styles.piDivider, { backgroundColor: colors.divider }]} />
              <View style={styles.piFieldGroup}>
                <View style={styles.piFieldRow}>
                  <Ionicons name={isCompany ? "storefront-outline" : "business-outline"} size={16} color={colors.textMuted} />
                  <Text style={[styles.piSectionLabel, { color: colors.textMuted }]}>
                    {isCompany
                      ? (language === "lo" ? "ຊື່ບໍລິສັດ" : "Company Name")
                      : (language === "lo" ? "ອົງກອນ" : "Organization")}
                  </Text>
                </View>
                <Text style={[styles.piFieldValue, { color: colors.text }]}>
                  {isCompany
                    ? `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || "-"
                    : t.officer.ministryName}
                </Text>
              </View>
              {isCompany && (
                <>
                  <View style={[styles.piDivider, { backgroundColor: colors.divider }]} />
                  <View style={styles.piFieldGroup}>
                    <View style={styles.piFieldRow}>
                      <Ionicons name="document-text-outline" size={16} color={colors.textMuted} />
                      <Text style={[styles.piSectionLabel, { color: colors.textMuted }]}>
                        {language === "lo" ? "ເລກທີ່ຜູ້ເສຍພາສີ (TIN)" : "Tax ID (TIN)"}
                      </Text>
                    </View>
                    <Text style={[styles.piFieldValue, { color: colors.text }]}>
                      {firstKnown(companyInfo.companyTin, companyInfo.company_tin, companyInfo.tin, companyInfo.taxId, companyInfo.tax_id)}
                    </Text>
                  </View>
                  <View style={[styles.piDivider, { backgroundColor: colors.divider }]} />
                  <View style={styles.piFieldGroup}>
                    <View style={styles.piFieldRow}>
                      <Ionicons name="shield-checkmark-outline" size={16} color={colors.textMuted} />
                      <Text style={[styles.piSectionLabel, { color: colors.textMuted }]}>
                        {language === "lo" ? "ໃບອະນຸຍາດທຸລະກິດ" : "Business License"}
                      </Text>
                    </View>
                    <Text style={[styles.piFieldValue, { color: colors.text }]}>
                      {firstKnown(companyInfo.businessLicense, companyInfo.business_license, companyInfo.licenseNo, companyInfo.license_no)}
                    </Text>
                  </View>
                </>
              )}
            </GlassCard>
          </ScrollView>
        </LinearGradient>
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
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1 },
  fixedHeader: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 6 },
  headerLabel: { fontSize: 11, fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 2 },
  headerTitle: { fontSize: 28, fontWeight: "800" as const, marginTop: 4 },
  profileCard: { marginBottom: 24 },
  profileContent: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatarContainer: { position: "relative" },
  avatarLarge: { width: 72, height: 72, borderRadius: 18, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  initialsText: { fontSize: 24, fontWeight: "700" as const },
  verifiedBadge: { position: "absolute", bottom: 0, right: -2, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  profileInfo: { flex: 1, gap: 2 },
  profileName: { fontSize: 20, fontWeight: "700" as const },
  deptChip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, alignSelf: "flex-start", marginTop: 4 },
  deptChipText: { fontSize: 12, fontWeight: "600" as const },
  orgName: { fontSize: 11, marginTop: 4 },
  piHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
  piBackBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  piHeaderTitle: { flex: 1, fontSize: 18, fontWeight: "700" as const },
  piEditBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  piEditBtnText: { fontSize: 13, fontWeight: "600" as const },
  piEditBtnTextSave: { fontSize: 13, fontWeight: "600" as const, color: "#fff" },
  piAvatarSection: { alignItems: "center", marginBottom: 20, marginTop: 8 },
  piAvatarLarge: { width: 90, height: 90, borderRadius: 18, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  piAvatarInitials: { fontSize: 32, fontWeight: "700" as const },
  piCameraBadge: { position: "absolute", bottom: 0, right: 0, width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },
  piCard: { marginBottom: 16, padding: 16 },
  piFieldGroup: { paddingVertical: 10 },
  piFieldRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 },
  piSectionLabel: { fontSize: 12, fontWeight: "500" as const, marginBottom: 4 },
  piFieldValue: { fontSize: 16, fontWeight: "500" as const },
  piInput: { fontSize: 15, fontWeight: "500" as const, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  piDivider: { height: 1 },
  menuSection: { marginBottom: 16 },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  sectionDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#0035BD" },
  menuSectionTitle: { fontSize: 16, fontWeight: "700" as const },
  menuCard: { overflow: "hidden" as const },
  // Single-card key-value grid for org info. Hairline dividers between
  // rows + a vertical divider between two halves of a paired row group
  // related fields without adding visual chrome.
  orgInfoCardOuter: { padding: 0, overflow: "hidden" as const },
  orgInfoRow: { flexDirection: "row" as const },
  orgInfoCell: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minWidth: 0,
  },
  orgInfoLabel: { fontSize: 10, fontWeight: "500" as const, marginBottom: 3 },
  orgInfoValue: { fontSize: 13, fontWeight: "700" as const },
  infoItem: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 14, paddingHorizontal: 4, gap: 12 },
  infoIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  infoLabel: { fontSize: 11, fontWeight: "500" as const, marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: "600" as const },
  modulesList: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  moduleBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  moduleText: { fontSize: 12, fontWeight: "600" as const },
  permItem: { flexDirection: "row", alignItems: "center", paddingVertical: 13, paddingHorizontal: 4, gap: 12 },
  permIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  permLabel: { flex: 1, fontSize: 14, fontWeight: "500" as const },
  menuItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 4, paddingVertical: 14, gap: 12 },
  menuItemIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  menuItemLabel: { flex: 1, fontSize: 15, fontWeight: "500" as const },
  langBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  langBtnActive: { backgroundColor: "#0035BD" },
  langBtnText: { fontSize: 12, fontWeight: "600" as const },
  langBtnTextActive: { color: "#fff" },
  logoutStandalone: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 32, paddingVertical: 14, borderRadius: 14, borderWidth: 1, borderColor: "rgba(244,63,94,0.3)", backgroundColor: "rgba(244,63,94,0.06)", marginHorizontal: 4 },
  logoutStandaloneText: { fontSize: 15, fontWeight: "600" as const, color: "#f43f5e" },
  version: { textAlign: "center", fontSize: 12, marginTop: 24, marginBottom: 20 },
  logoutOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 24 },
  logoutModal: { borderRadius: 24, padding: 28, width: "100%", maxWidth: 360, alignItems: "center", borderWidth: 1 },
  logoutIconCircle: { width: 80, height: 80, borderRadius: 18, backgroundColor: "rgba(239,68,68,0.1)", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  logoutIconInner: { width: 56, height: 56, borderRadius: 18, backgroundColor: "rgba(239,68,68,0.15)", alignItems: "center", justifyContent: "center" },
  logoutTitle: { fontSize: 20, fontWeight: "700" as const, marginBottom: 8 },
  logoutMessage: { fontSize: 14, textAlign: "center", lineHeight: 20, marginBottom: 24 },
  logoutBtnRow: { flexDirection: "row", gap: 12, width: "100%" },
  logoutCancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, borderWidth: 1, alignItems: "center" },
  logoutCancelText: { fontSize: 15, fontWeight: "600" as const },
  logoutConfirmBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: "#ef4444", flexDirection: "row", alignItems: "center", justifyContent: "center" },
  logoutConfirmText: { fontSize: 15, fontWeight: "600" as const, color: "#fff" },
});

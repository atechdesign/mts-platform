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
import { useQuery } from "@tanstack/react-query";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useNotifications } from "@/lib/notification-context";
import {
  checkpointCode,
  checkpointDisplayName,
  checkpointStatusLabel,
  isCheckpointOfficerProfile,
  resolveCheckpointForUser,
  unwrapCheckpointRecords,
} from "@/lib/checkpoint-profile";
import Colors from "@/constants/colors";

const OPERATOR_COLOR = "#059669";

const SERVICE_TYPES: Record<string, { lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  waste: { lo: "ເກັບຂີ້ເຫຍື້ອ", en: "Waste Collection", icon: "trash", color: "#22c55e" },
  road: { lo: "ບຳລຸງຮັກສາທາງ", en: "Road Maintenance", icon: "car", color: "#f59e0b" },
  water: { lo: "ນ້ຳປະປາ", en: "Water Supply", icon: "water", color: "#06b6d4" },
  lighting: { lo: "ໄຟຟ້າສາທາລະນະ", en: "Public Lighting", icon: "bulb", color: "#0891b2" },
};

export default function OperatorProfileScreen() {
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

  const serviceType = (user as any)?.serviceType || "waste";
  const svcInfo = SERVICE_TYPES[serviceType] || SERVICE_TYPES.waste;
  const isCheckpointOfficer = isCheckpointOfficerProfile(user);
  const { data: checkpointMasterRaw } = useQuery<any>({
    queryKey: ["/api/master-data/checkpoints", "?activeOnly=1"],
    enabled: isCheckpointOfficer,
  });
  const checkpointRows = unwrapCheckpointRecords(checkpointMasterRaw);
  const assignedCheckpoint = resolveCheckpointForUser(user, checkpointRows);
  const assignedCheckpointName =
    checkpointDisplayName(assignedCheckpoint, language) ||
    (language === "lo" ? "ດ່ານທີ່ກຳນົດ" : "Assigned checkpoint");
  const assignedCheckpointCode =
    checkpointCode(assignedCheckpoint) ||
    String(user?.department ?? "").trim() ||
    (language === "lo" ? "ລໍຖ້າຂໍ້ມູນ" : "Waiting for data");
  const roleLabel = isCheckpointOfficer
    ? language === "lo"
      ? "ເຈົ້າໜ້າທີ່ດ່ານ"
      : "Checkpoint Officer"
    : language === "lo"
      ? "ຜູ້ໃຫ້ບໍລິການ"
      : "Service Provider";
  const companyName = isCheckpointOfficer
    ? assignedCheckpointName
    : (user as any)?.companyName || (language === "lo" ? "ບໍລິສັດ ສະອາດ ຈຳກັດ" : "Saad Cleaning Co., Ltd");

  const initials = `${(user?.firstName || "O")[0]}${(user?.lastName || "")[0] || ""}`.toUpperCase();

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

  const orgInfoItems = isCheckpointOfficer
    ? [
        { icon: "shield-checkmark-outline" as const, label: language === "lo" ? "ດ່ານປະຈຳ" : "Assigned Checkpoint", value: assignedCheckpointName },
        { icon: "barcode-outline" as const, label: language === "lo" ? "ລະຫັດດ່ານ" : "Checkpoint Code", value: assignedCheckpointCode },
        { icon: "business-outline" as const, label: language === "lo" ? "ທະບຽນດ່ານ" : "Checkpoint Registry", value: language === "lo" ? "ຂໍ້ມູນດ່ານກາງ" : "Central checkpoint master data" },
        { icon: "checkmark-circle-outline" as const, label: language === "lo" ? "ສະຖານະດ່ານ" : "Checkpoint Status", value: checkpointStatusLabel(assignedCheckpoint, language) },
        { icon: "person-circle-outline" as const, label: language === "lo" ? "ບົດບາດ" : "Role", value: roleLabel },
        { icon: "call-outline" as const, label: language === "lo" ? "ເບີໂທ" : "Phone", value: user?.phone || (language === "lo" ? "ລໍຖ້າຂໍ້ມູນ" : "Waiting for data") },
        { icon: "mail-outline" as const, label: language === "lo" ? "ອີເມວ" : "Email", value: user?.email || "checkpoint.officer@mts.gov.la" },
      ]
    : [
        { icon: "business-outline" as const, label: language === "lo" ? "ຊື່ບໍລິສັດ" : "Company Name", value: companyName },
        { icon: "document-text-outline" as const, label: language === "lo" ? "ເລກທະບຽນ" : "Registration No.", value: "REG-2024-OP-0042" },
        { icon: "receipt-outline" as const, label: language === "lo" ? "ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ" : "Tax ID", value: "TAX-LA-20240042" },
        { icon: "construct-outline" as const, label: language === "lo" ? "ປະເພດບໍລິການ" : "Service Type", value: language === "lo" ? svcInfo.lo : svcInfo.en },
        { icon: "location-outline" as const, label: language === "lo" ? "ທີ່ຢູ່" : "Address", value: language === "lo" ? "ບ້ານ ໂພນທັນ, ເມືອງ ໄຊເສດຖາ, ນະຄອນຫຼວງວຽງຈັນ" : "Phontan Village, Xaysetha District, Vientiane Capital" },
        { icon: "call-outline" as const, label: language === "lo" ? "ເບີໂທ" : "Phone", value: user?.phone || "+856 20 5555 0001" },
        { icon: "mail-outline" as const, label: language === "lo" ? "ອີເມວ" : "Email", value: user?.email || "operator@mts.gov.la" },
      ];

  const contractItems = isCheckpointOfficer
    ? [
        { icon: "qr-code-outline" as const, label: language === "lo" ? "ການກວດ QR" : "QR Inspection", value: language === "lo" ? "Manifest ແລະ checklist" : "Manifest and checklist", color: OPERATOR_COLOR },
        { icon: "clipboard-outline" as const, label: language === "lo" ? "ແບບຟອມກວດ" : "Checklist Template", value: language === "lo" ? "ໃຊ້ template ກາງ" : "Uses active template", color: "#3b82f6" },
        { icon: "bus-outline" as const, label: language === "lo" ? "ຂໍ້ມູນທີ່ກວດ" : "Inspection Data", value: language === "lo" ? "ລົດ, Manifest, ເອກະສານ" : "Truck, manifest, documents", color: "#0891b2" },
        { icon: "shield-checkmark-outline" as const, label: language === "lo" ? "ສິດເຂົ້າໃຊ້" : "Access", value: language === "lo" ? "ສະແກນ ແລະ ບັນທຶກຜົນ" : "Scan and submit result", color: "#10b981" },
      ]
    : [
        { icon: "document-attach-outline" as const, label: language === "lo" ? "ເລກສັນຍາ" : "Contract No.", value: "CTR-2024-WM-008", color: OPERATOR_COLOR },
        { icon: "business-outline" as const, label: language === "lo" ? "ພະແນກ" : "Department", value: language === "lo" ? "ກົມຈັດການຂີ້ເຫຍື້ອ" : "Waste Management Dept.", color: "#3b82f6" },
        { icon: "calendar-outline" as const, label: language === "lo" ? "ວັນເລີ່ມ" : "Start Date", value: "01/01/2024", color: "#22c55e" },
        { icon: "calendar-outline" as const, label: language === "lo" ? "ວັນສິ້ນສຸດ" : "End Date", value: "31/12/2025", color: "#f59e0b" },
        { icon: "shield-checkmark-outline" as const, label: language === "lo" ? "ສະຖານະ" : "Status", value: language === "lo" ? "ດຳເນີນການ" : "Active", color: "#10b981" },
      ];

  const serviceAreas = isCheckpointOfficer
    ? [
        { province: language === "lo" ? "ດ່ານທີ່ຮັບຜິດຊອບ" : "Responsible Checkpoint", districts: `${assignedCheckpointName} (${assignedCheckpointCode})` },
        { province: language === "lo" ? "ປະເພດວຽກ" : "Duty Scope", districts: language === "lo" ? "ກວດລົດຂົນແຮ່ທາດ ແລະ Manifest QR" : "Inspect mineral transport trucks and manifest QR" },
      ]
    : [
        { province: language === "lo" ? "ນະຄອນຫຼວງວຽງຈັນ" : "Vientiane Capital", districts: language === "lo" ? "ໄຊເສດຖາ, ຈັນທະບູລີ, ສີໂຄດຕະບອງ" : "Xaysetha, Chanthabuly, Sikhotabong" },
        { province: language === "lo" ? "ແຂວງວຽງຈັນ" : "Vientiane Province", districts: language === "lo" ? "ວັງວຽງ, ໂພນໂຮງ" : "Vangvieng, Phonhong" },
      ];

  const teamItems = [
    { icon: "people-outline" as const, label: language === "lo" ? "ພະນັກງານ" : "Staff Count", value: "24", color: OPERATOR_COLOR },
    { icon: "person-add-outline" as const, label: language === "lo" ? "ຈັດການທີມ" : "Manage Team", value: "", color: "#0891b2", isNav: true },
  ];

  const documentItems = isCheckpointOfficer
    ? [
        { icon: "id-card-outline" as const, label: language === "lo" ? "ບັດເຈົ້າໜ້າທີ່" : "Officer ID", status: language === "lo" ? "ຢືນຢັນແລ້ວ" : "Verified", statusColor: "#10b981" },
        { icon: "qr-code-outline" as const, label: language === "lo" ? "ສິດສະແກນ Manifest QR" : "Manifest QR Access", status: language === "lo" ? "ເປີດໃຊ້ງານ" : "Active", statusColor: "#10b981" },
        { icon: "list-outline" as const, label: language === "lo" ? "Checklist Template" : "Checklist Template", status: language === "lo" ? "ພ້ອມໃຊ້ງານ" : "Ready", statusColor: "#10b981" },
      ]
    : [
        { icon: "card-outline" as const, label: language === "lo" ? "ໃບອະນຸຍາດທຸລະກິດ" : "Business License", status: language === "lo" ? "ຢືນຢັນແລ້ວ" : "Verified", statusColor: "#10b981" },
        { icon: "id-card-outline" as const, label: language === "lo" ? "ບັດປະຈຳຕົວ" : "ID Card", status: language === "lo" ? "ຢືນຢັນແລ້ວ" : "Verified", statusColor: "#10b981" },
        { icon: "document-attach-outline" as const, label: language === "lo" ? "ເອກະສານສັນຍາ" : "Contract Documents", status: language === "lo" ? "ລໍຖ້າ" : "Pending", statusColor: "#f59e0b" },
      ];

  const settingsItems = [
    { icon: "person-outline" as const, label: t.profile.personalInfo, color: OPERATOR_COLOR, type: "personalInfo" as const },
    { icon: "settings-outline" as const, label: t.profile.accountSettings, color: "#1a5ae8", type: "account" as const },
    { icon: "language-outline" as const, label: t.common.language, color: "#10b981", type: "language" as const },
    { icon: (isDark ? "moon" : "sunny-outline") as any, label: t.profile.darkMode, color: isDark ? "#0891b2" : "#f59e0b", type: "toggle" as const },
    { icon: "help-circle-outline" as const, label: t.profile.help, color: "#64748b", type: "help" as const },
    { icon: "information-circle-outline" as const, label: t.profile.about, color: "#64748b", type: "about" as const },
  ];

  return (
    <GradientBackground>
      <View style={[styles.fixedHeader, { paddingTop: insets.top + webTopInset + 16 }]}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerLabel, { color: isDark ? "#34d399" : OPERATOR_COLOR }]}>
              {roleLabel.toUpperCase()}
            </Text>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{t.profile.title}</Text>
          </View>
          <Pressable
            style={[styles.notifBtn, { borderColor: isDark ? "rgba(255,255,255,0.12)" : OPERATOR_COLOR + "20", backgroundColor: isDark ? "rgba(255,255,255,0.06)" : OPERATOR_COLOR + "08" }]}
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
            <View style={styles.avatarContainer}>
              {user?.profileImage ? (
                <Image source={{ uri: user.profileImage }} style={[styles.avatarLarge, { borderColor: OPERATOR_COLOR }]} />
              ) : (
                <View style={[styles.avatarLarge, { backgroundColor: OPERATOR_COLOR + "15", borderColor: OPERATOR_COLOR }]}>
                  <Text style={[styles.initialsText, { color: OPERATOR_COLOR }]}>{initials}</Text>
                </View>
              )}
              <View style={[styles.verifiedBadge, { backgroundColor: isDark ? "#1e2139" : "#fff" }]}>
                <Ionicons name="checkmark-circle" size={22} color={OPERATOR_COLOR} />
              </View>
            </View>
            <View style={styles.profileInfo}>
              <Text style={[styles.profileName, { color: colors.text }]}>
                {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Operator"}
              </Text>
              <Text style={[styles.profileDept, { color: colors.textSecondary }]}>{companyName}</Text>
              <View style={{ flexDirection: "row", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
                <View style={[styles.roleBadge, { backgroundColor: OPERATOR_COLOR + "15" }]}>
                  <Ionicons name="construct" size={12} color={OPERATOR_COLOR} />
                  <Text style={[styles.roleText, { color: OPERATOR_COLOR }]}>{roleLabel}</Text>
                </View>
                <View style={[styles.roleBadge, { backgroundColor: svcInfo.color + "15" }]}>
                  <Ionicons name={isCheckpointOfficer ? "location" : svcInfo.icon} size={12} color={svcInfo.color} />
                  <Text style={[styles.roleText, { color: svcInfo.color }]}>{isCheckpointOfficer ? assignedCheckpointCode : language === "lo" ? svcInfo.lo : svcInfo.en}</Text>
                </View>
              </View>
            </View>
          </View>
          <Pressable
            style={[styles.editProfileBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : OPERATOR_COLOR + "0a" }]}
            onPress={openEditModal}
          >
            <Ionicons name="create-outline" size={16} color={OPERATOR_COLOR} />
            <Text style={[styles.editProfileText, { color: OPERATOR_COLOR }]}>{t.profile.editProfile}</Text>
          </Pressable>
        </GlassCard>

        <View style={styles.menuSection}>
          <View style={styles.sectionTitleRow}>
            <View style={[styles.sectionDot, { backgroundColor: OPERATOR_COLOR }]} />
            <Text style={[styles.menuSectionTitle, { color: colors.text }]}>
              {isCheckpointOfficer
                ? language === "lo"
                  ? "ຂໍ້ມູນດ່ານ"
                  : "Checkpoint Info"
                : language === "lo"
                  ? "ຂໍ້ມູນອົງກອນ"
                  : "Organization Info"}
            </Text>
          </View>
          <GlassCard style={styles.menuCard}>
            {orgInfoItems.map((item, i) => (
              <View
                key={i}
                style={[
                  styles.infoItem,
                  i < orgInfoItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
                ]}
              >
                <View style={[styles.infoIcon, { backgroundColor: OPERATOR_COLOR + "12" }]}>
                  <Ionicons name={item.icon} size={18} color={OPERATOR_COLOR} />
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
            <View style={[styles.sectionDot, { backgroundColor: "#3b82f6" }]} />
            <Text style={[styles.menuSectionTitle, { color: colors.text }]}>
              {isCheckpointOfficer
                ? language === "lo"
                  ? "ຂອບເຂດວຽກດ່ານ"
                  : "Checkpoint Duties"
                : language === "lo"
                  ? "ຂໍ້ມູນສັນຍາ"
                  : "Contract Info"}
            </Text>
          </View>
          <GlassCard style={styles.menuCard}>
            {contractItems.map((item, i) => (
              <View
                key={i}
                style={[
                  styles.infoItem,
                  i < contractItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
                ]}
              >
                <View style={[styles.infoIcon, { backgroundColor: item.color + "12" }]}>
                  <Ionicons name={item.icon} size={18} color={item.color} />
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
            <View style={[styles.sectionDot, { backgroundColor: "#06b6d4" }]} />
            <Text style={[styles.menuSectionTitle, { color: colors.text }]}>
              {isCheckpointOfficer
                ? language === "lo"
                  ? "ຂອບເຂດປະຈຳດ່ານ"
                  : "Checkpoint Coverage"
                : language === "lo"
                  ? "ເຂດບໍລິການ"
                  : "Service Area"}
            </Text>
          </View>
          {serviceAreas.map((area, i) => (
            <GlassCard key={i} style={[styles.serviceAreaCard, { borderLeftWidth: 3, borderLeftColor: OPERATOR_COLOR }]}>
              <View style={styles.serviceAreaRow}>
                <View style={[styles.infoIcon, { backgroundColor: OPERATOR_COLOR + "12" }]}>
                  <Ionicons name="map-outline" size={18} color={OPERATOR_COLOR} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.serviceAreaProvince, { color: colors.text }]}>{area.province}</Text>
                  <Text style={[styles.serviceAreaDistricts, { color: colors.textMuted }]}>{area.districts}</Text>
                </View>
              </View>
            </GlassCard>
          ))}
        </View>

        {!isCheckpointOfficer && (
          <View style={styles.menuSection}>
            <View style={styles.sectionTitleRow}>
              <View style={[styles.sectionDot, { backgroundColor: "#0891b2" }]} />
              <Text style={[styles.menuSectionTitle, { color: colors.text }]}>
                {language === "lo" ? "ທີມງານ" : "Team"}
              </Text>
            </View>
            <GlassCard style={styles.menuCard}>
              {teamItems.map((item, i) => (
                <Pressable
                  key={i}
                  style={[
                    styles.infoItem,
                    i < teamItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
                  ]}
                  onPress={() => {
                    if (item.isNav && Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <View style={[styles.infoIcon, { backgroundColor: item.color + "12" }]}>
                    <Ionicons name={item.icon} size={18} color={item.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.infoValue, { color: colors.text }]}>{item.label}</Text>
                    {item.value ? <Text style={[styles.infoLabel, { color: colors.textMuted }]}>{item.value} {language === "lo" ? "ຄົນ" : "people"}</Text> : null}
                  </View>
                  {item.isNav && <Ionicons name="chevron-forward" size={18} color={colors.chevron} />}
                </Pressable>
              ))}
            </GlassCard>
          </View>
        )}

        <View style={styles.menuSection}>
          <View style={styles.sectionTitleRow}>
            <View style={[styles.sectionDot, { backgroundColor: "#f59e0b" }]} />
            <Text style={[styles.menuSectionTitle, { color: colors.text }]}>
              {language === "lo" ? "ເອກະສານ" : "Documents"}
            </Text>
          </View>
          <GlassCard style={styles.menuCard}>
            {documentItems.map((item, i) => (
              <View
                key={i}
                style={[
                  styles.infoItem,
                  i < documentItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
                ]}
              >
                <View style={[styles.infoIcon, { backgroundColor: item.statusColor + "12" }]}>
                  <Ionicons name={item.icon} size={18} color={item.statusColor} />
                </View>
                <Text style={[styles.docLabel, { color: colors.text }]}>{item.label}</Text>
                <View style={[styles.docStatusBadge, { backgroundColor: item.statusColor + "15" }]}>
                  <Ionicons name={item.statusColor === "#10b981" ? "checkmark-circle" : "time"} size={12} color={item.statusColor} />
                  <Text style={[styles.docStatusText, { color: item.statusColor }]}>{item.status}</Text>
                </View>
              </View>
            ))}
          </GlassCard>
        </View>

        <View style={styles.menuSection}>
          <View style={styles.sectionTitleRow}>
            <View style={[styles.sectionDot, { backgroundColor: Colors.primary }]} />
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
                    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push("/personal-info");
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
                      style={[styles.langBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(5,150,105,0.08)" }, language === "lo" && { backgroundColor: OPERATOR_COLOR }]}
                    >
                      <Text style={[styles.langBtnText, { color: colors.textSecondary }, language === "lo" && styles.langBtnTextActive]}>ລາວ</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setLanguage("en");
                        if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      }}
                      style={[styles.langBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(5,150,105,0.08)" }, language === "en" && { backgroundColor: OPERATOR_COLOR }]}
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
                    trackColor={{ false: "#e2e8f0", true: OPERATOR_COLOR }}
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
                <View style={[styles.editAvatarCircle, { backgroundColor: OPERATOR_COLOR + "15" }]}>
                  <Text style={[styles.initialsText, { color: OPERATOR_COLOR }]}>{initials}</Text>
                </View>
              )}
              <View style={[styles.editAvatarBadge, { backgroundColor: OPERATOR_COLOR }]}>
                <Ionicons name="camera" size={12} color="#fff" />
              </View>
            </Pressable>
            <Text style={[styles.logoutTitle, { color: colors.text }]}>
              {language === "lo" ? "ແກ້ໄຂໂປຣໄຟລ" : "Edit Profile"}
            </Text>

            <View style={styles.editFieldsContainer}>
              <View style={styles.editFieldRow}>
                <View style={[styles.editField, { backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(5,150,105,0.1)" }]}>
                  <Text style={[styles.editFieldLabel, { color: colors.textMuted }]}>{language === "lo" ? "ຊື່" : "First Name"}</Text>
                  <TextInput
                    style={[styles.editFieldInput, { color: colors.text }]}
                    value={editFirstName}
                    onChangeText={setEditFirstName}
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
                <View style={[styles.editField, { backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(5,150,105,0.1)" }]}>
                  <Text style={[styles.editFieldLabel, { color: colors.textMuted }]}>{language === "lo" ? "ນາມສະກຸນ" : "Last Name"}</Text>
                  <TextInput
                    style={[styles.editFieldInput, { color: colors.text }]}
                    value={editLastName}
                    onChangeText={setEditLastName}
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              </View>
              <View style={[styles.editField, { backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(5,150,105,0.1)" }]}>
                <Text style={[styles.editFieldLabel, { color: colors.textMuted }]}>{language === "lo" ? "ເບີໂທ" : "Phone"}</Text>
                <TextInput
                  style={[styles.editFieldInput, { color: colors.text }]}
                  value={editPhone}
                  onChangeText={setEditPhone}
                  keyboardType="phone-pad"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={[styles.editField, { backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(5,150,105,0.1)" }]}>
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
              <View style={[styles.editField, { backgroundColor: colors.inputBg, borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(5,150,105,0.1)" }]}>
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
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flex: 1 },
  fixedHeader: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 6 },
  headerRow: { flexDirection: "row", alignItems: "center" },
  headerLabel: { fontSize: 11, fontWeight: "600" as const, textTransform: "uppercase", letterSpacing: 2 },
  headerTitle: { fontSize: 28, fontWeight: "800" as const, marginTop: 4 },
  notifBtn: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  profileCard: { marginBottom: 24 },
  profileContent: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatarContainer: { position: "relative" },
  avatarLarge: { width: 72, height: 72, borderRadius: 18, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  initialsText: { fontSize: 24, fontWeight: "700" as const },
  verifiedBadge: { position: "absolute", bottom: 0, right: -2, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  profileInfo: { flex: 1, gap: 2 },
  profileName: { fontSize: 20, fontWeight: "700" as const },
  profileDept: { fontSize: 13, fontWeight: "500" as const },
  roleBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: "flex-start" },
  roleText: { fontSize: 11, fontWeight: "600" as const },
  editProfileBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 16, paddingVertical: 10, borderRadius: 12 },
  editProfileText: { fontSize: 14, fontWeight: "600" as const },
  menuSection: { marginBottom: 16 },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  sectionDot: { width: 6, height: 6, borderRadius: 3 },
  menuSectionTitle: { fontSize: 16, fontWeight: "700" as const },
  menuCard: { overflow: "hidden" as const },
  infoItem: { flexDirection: "row", alignItems: "flex-start", paddingVertical: 14, paddingHorizontal: 4, gap: 12 },
  infoIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  infoLabel: { fontSize: 11, fontWeight: "500" as const, marginBottom: 2 },
  infoValue: { fontSize: 14, fontWeight: "600" as const },
  serviceAreaCard: { marginBottom: 8 },
  serviceAreaRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  serviceAreaProvince: { fontSize: 14, fontWeight: "600" as const },
  serviceAreaDistricts: { fontSize: 12, fontWeight: "400" as const, marginTop: 2 },
  docLabel: { flex: 1, fontSize: 14, fontWeight: "500" as const },
  docStatusBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  docStatusText: { fontSize: 11, fontWeight: "600" as const },
  menuItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 4, paddingVertical: 14, gap: 12 },
  menuItemIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  menuItemLabel: { flex: 1, fontSize: 15, fontWeight: "500" as const },
  langBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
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
  editAvatarWrapper: { alignItems: "center", marginBottom: 12 },
  editAvatarImage: { width: 72, height: 72, borderRadius: 18 },
  editAvatarCircle: { width: 72, height: 72, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  editAvatarBadge: { position: "absolute", bottom: 0, right: 0, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },
  editFieldsContainer: { width: "100%", gap: 10, marginBottom: 20 },
  editFieldRow: { flexDirection: "row", gap: 10 },
  editField: { flex: 1, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10 },
  editFieldLabel: { fontSize: 11, fontWeight: "500" as const, marginBottom: 2 },
  editFieldInput: { fontSize: 15, fontWeight: "500" as const, paddingVertical: 2 },
  editSaveBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, backgroundColor: "#059669", flexDirection: "row", alignItems: "center", justifyContent: "center" },
});

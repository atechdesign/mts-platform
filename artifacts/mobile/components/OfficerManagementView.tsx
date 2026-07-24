import React, { useState } from "react";
import {
  View,
  StyleSheet,
  Pressable,
  TextInput,
  Modal,
  Platform,
  Alert,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText as Text } from "@/components/LaoText";
import Colors from "@/constants/colors";
import type { OfficerDepartment } from "@/lib/auth-context";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;

type OfficerStatus = "active" | "inactive";
type FilterDept = "all" | OfficerDepartment;
type FilterStatus = "all" | OfficerStatus;

export interface OfficerAccount {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  department: OfficerDepartment;
  status: OfficerStatus;
  joinDate: string;
  profileImage?: string;
}

const DEPT_INFO: Record<OfficerDepartment, { lo: string; en: string; icon: string; color: string; moduleLo: string; moduleEn: string }> = {
  building_control: { lo: "ກະຊວງການເງິນ", en: "Ministry of Finance", icon: "business", color: "#3b82f6", moduleLo: "ໃບອະນຸຍາດກໍ່ສ້າງ", moduleEn: "Construction Permit" },
  water_authority: { lo: "ກົມປະປາ", en: "Water Authority", icon: "water", color: "#06b6d4", moduleLo: "ລະບົບນ້ຳປະປາ", moduleEn: "Water Utility" },
  waste_management: { lo: "ກົມຈັດການຂີ້ເຫຍື້ອ", en: "Waste Management", icon: "trash", color: "#10b981", moduleLo: "ຈັດການຂີ້ເຫຍື້ອ", moduleEn: "Garbage Management" },
  road_dept: { lo: "ກົມທາງ", en: "Road Department", icon: "car", color: "#f59e0b", moduleLo: "ທາງ & ໂຄງລ່າງ", moduleEn: "Road & Infrastructure" },
  urban_planning: { lo: "ກົມຜັງເມືອງ", en: "Urban Planning", icon: "map", color: "#0891b2", moduleLo: "ຜັງເມືອງ & ການປະຕິບັດ", moduleEn: "Zoning & Compliance" },
  finance: { lo: "ຝ່າຍການເງິນ", en: "Finance", icon: "cash", color: "#ef4444", moduleLo: "ການຊຳລະ & ຄ່າທຳນຽມ", moduleEn: "Payment & Fee" },
  transport: { lo: "ກົມຂົນສົ່ງ", en: "Transport Department", icon: "bus", color: "#0f766e", moduleLo: "ການຂົນສົ່ງ & ໃບອະນຸຍາດ", moduleEn: "Transport & Permits" },
};

const ALL_DEPTS: OfficerDepartment[] = ["building_control", "water_authority", "waste_management", "road_dept", "urban_planning", "finance", "transport"];

export const INITIAL_OFFICERS: OfficerAccount[] = [
  { id: "of1", firstName: "ສົມພອນ", lastName: "ແສງສະຫວ່າງ", phone: "+856 20 6001 0001", email: "building@mts.gov.la", department: "building_control", status: "active", joinDate: "2025-06-15" },
  { id: "of2", firstName: "ບຸນມີ", lastName: "ສີສະຫວາດ", phone: "+856 20 6002 0001", email: "water@mts.gov.la", department: "water_authority", status: "active", joinDate: "2025-06-15" },
  { id: "of3", firstName: "ວິໄລ", lastName: "ພົມມະຈັນ", phone: "+856 20 6003 0001", email: "waste@mts.gov.la", department: "waste_management", status: "active", joinDate: "2025-07-01" },
  { id: "of4", firstName: "ຄຳຫຼ້າ", lastName: "ວົງສະພາ", phone: "+856 20 6004 0001", email: "road@mts.gov.la", department: "road_dept", status: "active", joinDate: "2025-07-01" },
  { id: "of5", firstName: "ນ້ອຍ", lastName: "ສີຫາລາດ", phone: "+856 20 6005 0001", email: "planning@mts.gov.la", department: "urban_planning", status: "active", joinDate: "2025-08-01" },
  { id: "of6", firstName: "ມະນີ", lastName: "ລັດຕະນະວົງ", phone: "+856 20 6006 0001", email: "finance@mts.gov.la", department: "finance", status: "inactive", joinDate: "2025-08-15" },
];

interface OfficerManagementViewProps {
  officers: OfficerAccount[];
  setOfficers: React.Dispatch<React.SetStateAction<OfficerAccount[]>>;
}

export function OfficerManagementView({ officers, setOfficers }: OfficerManagementViewProps) {
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const lo = language === "lo";

  const [search, setSearch] = useState("");
  const [filterDept, setFilterDept] = useState<FilterDept>("all");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingOfficer, setEditingOfficer] = useState<OfficerAccount | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [showDeptDropdown, setShowDeptDropdown] = useState(false);
  const [expandedCard, setExpandedCard] = useState<string | null>(null);

  const [formFirst, setFormFirst] = useState("");
  const [formLast, setFormLast] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formDept, setFormDept] = useState<OfficerDepartment>("building_control");
  const [formStatus, setFormStatus] = useState<OfficerStatus>("active");

  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";
  const modalBg = isDark ? "#1a1d35" : "#fff";

  const haptic = (style: any = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== "web") Haptics.impactAsync(style);
  };

  const resetForm = () => {
    setFormFirst("");
    setFormLast("");
    setFormPhone("");
    setFormEmail("");
    setFormDept("building_control");
    setFormStatus("active");
  };

  const filtered = officers.filter(o => {
    if (filterDept !== "all" && o.department !== filterDept) return false;
    if (filterStatus !== "all" && o.status !== filterStatus) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        o.firstName.toLowerCase().includes(q) ||
        o.lastName.toLowerCase().includes(q) ||
        o.phone.includes(q) ||
        o.email.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const deptCounts = ALL_DEPTS.reduce((acc, d) => {
    acc[d] = officers.filter(o => o.department === d).length;
    return acc;
  }, {} as Record<string, number>);

  const activeCount = officers.filter(o => o.status === "active").length;
  const inactiveCount = officers.filter(o => o.status === "inactive").length;

  const openCreate = () => {
    resetForm();
    setEditingOfficer(null);
    setShowCreateModal(true);
    haptic(Haptics.ImpactFeedbackStyle.Medium);
  };

  const openEdit = (officer: OfficerAccount) => {
    setFormFirst(officer.firstName);
    setFormLast(officer.lastName);
    setFormPhone(officer.phone.replace("+856 ", ""));
    setFormEmail(officer.email);
    setFormDept(officer.department);
    setFormStatus(officer.status);
    setEditingOfficer(officer);
    setShowCreateModal(true);
    haptic();
  };

  const saveOfficer = () => {
    if (!formFirst.trim() || !formLast.trim() || !formPhone.trim()) {
      Alert.alert(lo ? "ຂໍ້ມູນບໍ່ຄົບ" : "Incomplete", lo ? "ກະລຸນາປ້ອນຂໍ້ມູນໃຫ້ຄົບ" : "Please fill in all required fields");
      return;
    }
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    if (editingOfficer) {
      setOfficers(prev => prev.map(o =>
        o.id === editingOfficer.id
          ? { ...o, firstName: formFirst.trim(), lastName: formLast.trim(), phone: "+856 " + formPhone.trim(), email: formEmail.trim(), department: formDept, status: formStatus }
          : o
      ));
    } else {
      const newOfficer: OfficerAccount = {
        id: "of" + Date.now().toString(36),
        firstName: formFirst.trim(),
        lastName: formLast.trim(),
        phone: "+856 " + formPhone.trim(),
        email: formEmail.trim(),
        department: formDept,
        status: formStatus,
        joinDate: new Date().toISOString().split("T")[0],
      };
      setOfficers(prev => [...prev, newOfficer]);
    }
    setShowCreateModal(false);
    resetForm();
    setEditingOfficer(null);
  };

  const deleteOfficer = (id: string) => {
    haptic(Haptics.ImpactFeedbackStyle.Heavy);
    setOfficers(prev => prev.filter(o => o.id !== id));
    setShowDeleteConfirm(null);
  };

  const toggleStatus = (id: string) => {
    haptic();
    setOfficers(prev => prev.map(o =>
      o.id === id ? { ...o, status: o.status === "active" ? "inactive" : "active" } : o
    ));
  };

  const statusFilters: { key: FilterStatus; lo: string; en: string }[] = [
    { key: "all", lo: "ທັງໝົດ", en: "All" },
    { key: "active", lo: "ເປີດໃຊ້", en: "Active" },
    { key: "inactive", lo: "ປິດໃຊ້", en: "Inactive" },
  ];

  return (
    <View style={st.container}>
      <View style={st.summaryRow}>
        <View style={[st.summaryCard, { backgroundColor: isDark ? "rgba(59,130,246,0.12)" : "rgba(59,130,246,0.08)" }]}>
          <Ionicons name="people" size={20} color="#3b82f6" />
          <Text style={[st.summaryNum, { color: "#3b82f6" }]}>{officers.length}</Text>
          <Text style={[st.summaryLabel, { color: colors.textMuted }]}>{lo ? "ທັງໝົດ" : "Total"}</Text>
        </View>
        <View style={[st.summaryCard, { backgroundColor: isDark ? "rgba(16,185,129,0.12)" : "rgba(16,185,129,0.08)" }]}>
          <Ionicons name="checkmark-circle" size={20} color="#10b981" />
          <Text style={[st.summaryNum, { color: "#10b981" }]}>{activeCount}</Text>
          <Text style={[st.summaryLabel, { color: colors.textMuted }]}>{lo ? "ເປີດໃຊ້" : "Active"}</Text>
        </View>
        <View style={[st.summaryCard, { backgroundColor: isDark ? "rgba(239,68,68,0.12)" : "rgba(239,68,68,0.08)" }]}>
          <Ionicons name="close-circle" size={20} color="#ef4444" />
          <Text style={[st.summaryNum, { color: "#ef4444" }]}>{formatNumber(inactiveCount)}</Text>
          <Text style={[st.summaryLabel, { color: colors.textMuted }]}>{lo ? "ປິດໃຊ້" : "Inactive"}</Text>
        </View>
        <View style={[st.summaryCard, { backgroundColor: isDark ? "rgba(8,145,178,0.12)" : "rgba(8,145,178,0.08)" }]}>
          <Ionicons name="grid" size={20} color="#0891b2" />
          <Text style={[st.summaryNum, { color: "#0891b2" }]}>6</Text>
          <Text style={[st.summaryLabel, { color: colors.textMuted }]}>{lo ? "ກົມ" : "Depts"}</Text>
        </View>
      </View>

      <View style={[st.searchBar, { backgroundColor: inputBg, borderColor: inputBorder }]}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          style={[st.searchInput, { color: colors.text }]}
          placeholder={lo ? "ຄົ້ນຫາເຈົ້າໜ້າທີ່..." : "Search officers..."}
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search ? (
          <Pressable onPress={() => setSearch("")} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.filterScroll} contentContainerStyle={[st.filterScrollContent, { flexDirection: "row" }]}>
        {statusFilters.map(f => (
          <Pressable
            key={f.key}
            style={[st.filterChip, { backgroundColor: filterStatus === f.key ? PRIMARY : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)"), borderColor: filterStatus === f.key ? PRIMARY : "transparent" }]}
            onPress={() => { setFilterStatus(f.key); haptic(); }}
          >
            <Text style={[st.filterChipText, { color: filterStatus === f.key ? "#fff" : colors.textSecondary }]}>
              {lo ? f.lo : f.en} ({f.key === "all" ? officers.length : f.key === "active" ? activeCount : inactiveCount})
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.filterScroll} contentContainerStyle={[st.filterScrollContent, { flexDirection: "row" }]}>
        <Pressable
          style={[st.deptChip, { backgroundColor: filterDept === "all" ? PRIMARY : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)"), borderColor: filterDept === "all" ? PRIMARY : "transparent" }]}
          onPress={() => { setFilterDept("all"); haptic(); }}
        >
          <Ionicons name="apps" size={14} color={filterDept === "all" ? "#fff" : colors.textMuted} />
          <Text style={[st.deptChipText, { color: filterDept === "all" ? "#fff" : colors.textSecondary }]}>{lo ? "ທຸກກົມ" : "All Depts"}</Text>
        </Pressable>
        {ALL_DEPTS.map(d => {
          const info = DEPT_INFO[d];
          return (
            <Pressable
              key={d}
              style={[st.deptChip, { backgroundColor: filterDept === d ? info.color : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)"), borderColor: filterDept === d ? info.color : "transparent" }]}
              onPress={() => { setFilterDept(d); haptic(); }}
            >
              <Ionicons name={info.icon as any} size={14} color={filterDept === d ? "#fff" : info.color} />
              <Text style={[st.deptChipText, { color: filterDept === d ? "#fff" : colors.textSecondary }]}>
                {lo ? info.lo : info.en} ({formatNumber(deptCounts[d])})
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Pressable
        style={({ pressed }) => [st.createBtn, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
        onPress={openCreate}
      >
        <Ionicons name="person-add" size={20} color="#fff" />
        <Text style={st.createBtnText}>{lo ? "ເພີ່ມເຈົ້າໜ້າທີ່ໃໝ່" : "Add New Officer"}</Text>
      </Pressable>

      {filtered.length === 0 ? (
        <View style={st.emptyState}>
          <Ionicons name="people-outline" size={48} color={colors.textMuted} />
          <Text style={[st.emptyText, { color: colors.textMuted }]}>
            {lo ? "ບໍ່ພົບເຈົ້າໜ້າທີ່" : "No officers found"}
          </Text>
        </View>
      ) : (
        filtered.map(officer => {
          const dept = DEPT_INFO[officer.department];
          const isExpanded = expandedCard === officer.id;
          return (
            <View key={officer.id} style={[st.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <Pressable onPress={() => { setExpandedCard(isExpanded ? null : officer.id); haptic(); }}>
                <View style={st.cardTop}>
                  <View style={[st.avatar, { backgroundColor: dept.color + "15" }]}>
                    <Text style={[st.avatarText, { color: dept.color }]}>{officer.firstName.charAt(0)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[st.cardName, { color: colors.text }]} numberOfLines={1}>
                      {officer.firstName} {officer.lastName}
                    </Text>
                    <View style={st.deptRow}>
                      <Ionicons name={dept.icon as any} size={12} color={dept.color} />
                      <Text style={[st.cardDept, { color: dept.color }]}>{lo ? dept.lo : dept.en}</Text>
                    </View>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 6 }}>
                    <View style={[st.statusPill, { backgroundColor: officer.status === "active" ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)" }]}>
                      <View style={[st.statusDot, { backgroundColor: officer.status === "active" ? "#10b981" : "#ef4444" }]} />
                      <Text style={[st.statusText, { color: officer.status === "active" ? "#10b981" : "#ef4444" }]}>
                        {officer.status === "active" ? (lo ? "ເປີດໃຊ້" : "Active") : (lo ? "ປິດໃຊ້" : "Inactive")}
                      </Text>
                    </View>
                    <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={16} color={colors.textMuted} />
                  </View>
                </View>
              </Pressable>

              <View style={[st.cardInfo, { borderTopColor: colors.divider }]}>
                <View style={st.infoItem}>
                  <Ionicons name="call-outline" size={14} color={colors.textMuted} />
                  <Text style={[st.infoText, { color: colors.textSecondary }]}>{officer.phone}</Text>
                </View>
                <View style={st.infoItem}>
                  <Ionicons name="mail-outline" size={14} color={colors.textMuted} />
                  <Text style={[st.infoText, { color: colors.textSecondary }]} numberOfLines={1}>{officer.email}</Text>
                </View>
              </View>

              <View style={[st.moduleRow, { borderTopColor: colors.divider }]}>
                <Ionicons name="cube-outline" size={14} color={dept.color} />
                <Text style={[st.moduleLabel, { color: colors.textMuted }]}>{lo ? "ໂມດູນ:" : "Module:"}</Text>
                <View style={[st.moduleTag, { backgroundColor: dept.color + "12" }]}>
                  <Text style={[st.moduleTagText, { color: dept.color }]}>{lo ? dept.moduleLo : dept.moduleEn}</Text>
                </View>
              </View>

              {isExpanded && (
                <View style={[st.expandedSection, { borderTopColor: colors.divider }]}>
                  <View style={st.detailRow}>
                    <Text style={[st.detailLabel, { color: colors.textMuted }]}>{lo ? "ວັນທີ່ເຂົ້າ:" : "Joined:"}</Text>
                    <Text style={[st.detailValue, { color: colors.text }]}>{officer.joinDate}</Text>
                  </View>
                  <View style={st.detailRow}>
                    <Text style={[st.detailLabel, { color: colors.textMuted }]}>{lo ? "ບົດບາດ:" : "Role:"}</Text>
                    <View style={[st.roleBadge, { backgroundColor: PRIMARY + "12" }]}>
                      <Ionicons name="shield-checkmark" size={12} color={PRIMARY} />
                      <Text style={[st.roleBadgeText, { color: PRIMARY }]}>{lo ? "ເຈົ້າໜ້າທີ່ກະຊວງ" : "Government Officer"}</Text>
                    </View>
                  </View>
                  <View style={st.detailRow}>
                    <Text style={[st.detailLabel, { color: colors.textMuted }]}>{lo ? "ສິດ:" : "Permissions:"}</Text>
                    <View style={st.permList}>
                      {[
                        lo ? "ກວດສອບຄຳຮ້ອງ" : "Review requests",
                        lo ? "ອະນຸມັດ/ປະຕິເສດ" : "Approve/Reject",
                        lo ? "ອອກໃບອະນຸຍາດ" : "Issue permits",
                        lo ? "ກວດສອບສະຖານທີ່" : "Site inspection",
                      ].map((p, i) => (
                        <View key={i} style={st.permItem}>
                          <Ionicons name="checkmark-circle" size={14} color="#10b981" />
                          <Text style={[st.permText, { color: colors.text }]}>{p}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                </View>
              )}

              <View style={[st.cardActions, { borderTopColor: colors.divider }]}>
                <Pressable
                  style={({ pressed }) => [st.actionBtn, { backgroundColor: officer.status === "active" ? "rgba(16,185,129,0.1)" : "rgba(59,130,246,0.1)" }, pressed && { opacity: 0.7 }]}
                  onPress={() => toggleStatus(officer.id)}
                >
                  <Ionicons name={officer.status === "active" ? "pause-circle" : "play-circle"} size={16} color={officer.status === "active" ? "#10b981" : "#3b82f6"} />
                  <Text style={[st.actionText, { color: officer.status === "active" ? "#10b981" : "#3b82f6" }]}>
                    {officer.status === "active" ? (lo ? "ປິດໃຊ້" : "Disable") : (lo ? "ເປີດໃຊ້" : "Enable")}
                  </Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [st.actionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }, pressed && { opacity: 0.7 }]}
                  onPress={() => openEdit(officer)}
                >
                  <Ionicons name="create-outline" size={16} color={colors.textSecondary} />
                  <Text style={[st.actionText, { color: colors.textSecondary }]}>{lo ? "ແກ້ໄຂ" : "Edit"}</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [st.actionBtn, { backgroundColor: "rgba(239,68,68,0.08)" }, pressed && { opacity: 0.7 }]}
                  onPress={() => { setShowDeleteConfirm(officer.id); haptic(Haptics.ImpactFeedbackStyle.Medium); }}
                >
                  <Ionicons name="trash-outline" size={16} color="#ef4444" />
                  <Text style={[st.actionText, { color: "#ef4444" }]}>{lo ? "ລຶບ" : "Delete"}</Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}

      <Modal visible={showCreateModal} transparent animationType="slide">
        <View style={st.modalOverlay}>
          <View style={[st.modalSheet, { backgroundColor: modalBg }]}>
            <View style={st.modalHandle} />
            <Text style={[st.modalTitle, { color: colors.text }]}>
              {editingOfficer
                ? (lo ? "ແກ້ໄຂເຈົ້າໜ້າທີ່" : "Edit Officer")
                : (lo ? "ເພີ່ມເຈົ້າໜ້າທີ່ໃໝ່" : "Add New Officer")}
            </Text>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 500 }}>
              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ຊື່" : "First Name"} *</Text>
                <TextInput
                  style={[st.formInput, { backgroundColor: inputBg, borderColor: inputBorder, color: colors.text }]}
                  placeholder={lo ? "ປ້ອນຊື່..." : "Enter first name..."}
                  placeholderTextColor={colors.textMuted}
                  value={formFirst}
                  onChangeText={setFormFirst}
                />
              </View>
              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ນາມສະກຸນ" : "Last Name"} *</Text>
                <TextInput
                  style={[st.formInput, { backgroundColor: inputBg, borderColor: inputBorder, color: colors.text }]}
                  placeholder={lo ? "ປ້ອນນາມສະກຸນ..." : "Enter last name..."}
                  placeholderTextColor={colors.textMuted}
                  value={formLast}
                  onChangeText={setFormLast}
                />
              </View>
              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ເບີໂທ" : "Phone"} *</Text>
                <View style={st.phoneRow}>
                  <View style={[st.phonePrefix, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                    <Text style={[st.phonePrefixText, { color: colors.text }]}>+856</Text>
                  </View>
                  <TextInput
                    style={[st.formInput, { flex: 1, backgroundColor: inputBg, borderColor: inputBorder, color: colors.text }]}
                    placeholder="20 XXXX XXXX"
                    placeholderTextColor={colors.textMuted}
                    value={formPhone}
                    onChangeText={setFormPhone}
                    keyboardType="phone-pad"
                  />
                </View>
              </View>
              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ອີເມວ" : "Email"}</Text>
                <TextInput
                  style={[st.formInput, { backgroundColor: inputBg, borderColor: inputBorder, color: colors.text }]}
                  placeholder={lo ? "ປ້ອນອີເມວ..." : "Enter email..."}
                  placeholderTextColor={colors.textMuted}
                  value={formEmail}
                  onChangeText={setFormEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ກົມ/ພະແນກ" : "Department"} *</Text>
                <Pressable
                  style={[st.dropdownBtn, { backgroundColor: inputBg, borderColor: inputBorder }]}
                  onPress={() => setShowDeptDropdown(!showDeptDropdown)}
                >
                  <View style={[st.dropdownDot, { backgroundColor: DEPT_INFO[formDept].color }]} />
                  <Text style={[st.dropdownText, { color: colors.text }]}>
                    {lo ? DEPT_INFO[formDept].lo : DEPT_INFO[formDept].en}
                  </Text>
                  <Ionicons name={showDeptDropdown ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
                </Pressable>
                {showDeptDropdown && (
                  <View style={[st.dropdownList, { backgroundColor: modalBg, borderColor: inputBorder }]}>
                    {ALL_DEPTS.map(d => {
                      const info = DEPT_INFO[d];
                      return (
                        <Pressable
                          key={d}
                          style={[st.dropdownItem, formDept === d && { backgroundColor: PRIMARY + "10" }]}
                          onPress={() => { setFormDept(d); setShowDeptDropdown(false); }}
                        >
                          <View style={[st.dropdownDot, { backgroundColor: info.color }]} />
                          <Ionicons name={info.icon as any} size={16} color={info.color} />
                          <View style={{ flex: 1 }}>
                            <Text style={[st.dropdownItemText, { color: colors.text }]}>{lo ? info.lo : info.en}</Text>
                            <Text style={[st.dropdownItemSub, { color: colors.textMuted }]}>{lo ? info.moduleLo : info.moduleEn}</Text>
                          </View>
                          {formDept === d && <Ionicons name="checkmark" size={18} color={PRIMARY} />}
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ສະຖານະ" : "Status"}</Text>
                <View style={st.statusToggleRow}>
                  <Pressable
                    style={[st.statusToggle, { backgroundColor: formStatus === "active" ? "rgba(16,185,129,0.15)" : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)"), borderColor: formStatus === "active" ? "#10b981" : "transparent" }]}
                    onPress={() => setFormStatus("active")}
                  >
                    <Ionicons name="checkmark-circle" size={18} color={formStatus === "active" ? "#10b981" : colors.textMuted} />
                    <Text style={[st.statusToggleText, { color: formStatus === "active" ? "#10b981" : colors.textMuted }]}>{lo ? "ເປີດໃຊ້" : "Active"}</Text>
                  </Pressable>
                  <Pressable
                    style={[st.statusToggle, { backgroundColor: formStatus === "inactive" ? "rgba(239,68,68,0.15)" : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)"), borderColor: formStatus === "inactive" ? "#ef4444" : "transparent" }]}
                    onPress={() => setFormStatus("inactive")}
                  >
                    <Ionicons name="close-circle" size={18} color={formStatus === "inactive" ? "#ef4444" : colors.textMuted} />
                    <Text style={[st.statusToggleText, { color: formStatus === "inactive" ? "#ef4444" : colors.textMuted }]}>{lo ? "ປິດໃຊ້" : "Inactive"}</Text>
                  </Pressable>
                </View>
              </View>
            </ScrollView>

            <View style={st.modalFooter}>
              <Pressable
                style={[st.modalBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]}
                onPress={() => { setShowCreateModal(false); resetForm(); setEditingOfficer(null); }}
              >
                <Text style={[st.modalBtnText, { color: colors.text }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable
                style={[st.modalBtn, { backgroundColor: PRIMARY }]}
                onPress={saveOfficer}
              >
                <Text style={[st.modalBtnText, { color: "#fff" }]}>{editingOfficer ? (lo ? "ບັນທຶກ" : "Save") : (lo ? "ເພີ່ມ" : "Add")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showDeleteConfirm !== null} transparent animationType="fade">
        <View style={st.modalOverlay}>
          <View style={[st.confirmModal, { backgroundColor: modalBg }]}>
            <Ionicons name="warning" size={40} color="#ef4444" style={{ marginBottom: 12 }} />
            <Text style={[st.confirmTitle, { color: colors.text }]}>{lo ? "ຢືນຢັນການລຶບ" : "Confirm Delete"}</Text>
            <Text style={[st.confirmDesc, { color: colors.textSecondary }]}>
              {lo ? "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບບັນຊີເຈົ້າໜ້າທີ່ນີ້? ການກະທຳນີ້ບໍ່ສາມາດຍ້ອນກັບໄດ້." : "Are you sure you want to delete this officer account? This action cannot be undone."}
            </Text>
            <View style={st.confirmBtns}>
              <Pressable
                style={[st.confirmBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]}
                onPress={() => setShowDeleteConfirm(null)}
              >
                <Text style={[st.confirmBtnText, { color: colors.text }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable
                style={[st.confirmBtn, { backgroundColor: "#ef4444" }]}
                onPress={() => showDeleteConfirm && deleteOfficer(showDeleteConfirm)}
              >
                <Text style={[st.confirmBtnText, { color: "#fff" }]}>{lo ? "ລຶບ" : "Delete"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingTop: 8 },
  summaryRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  summaryCard: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 14, gap: 4 },
  summaryNum: { fontSize: 18, fontWeight: "700" },
  summaryLabel: { fontSize: 10, fontWeight: "500" },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderWidth: 1, marginBottom: 10 },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  filterScroll: { marginBottom: 8 },
  filterScrollContent: { gap: 8, paddingRight: 4 },
  filterChip: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1 },
  filterChipText: { fontSize: 12, fontWeight: "600" },
  deptChip: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1 },
  deptChipText: { fontSize: 11, fontWeight: "600" },
  createBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: Colors.primary, paddingVertical: 13, borderRadius: 14, marginBottom: 14, marginTop: 4 },
  createBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  emptyState: { alignItems: "center", justifyContent: "center", paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 14 },
  card: { borderRadius: 16, borderWidth: 1, marginBottom: 12, overflow: "hidden" },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  avatar: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 18, fontWeight: "700" },
  cardName: { fontSize: 14, fontWeight: "700" },
  deptRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  cardDept: { fontSize: 11, fontWeight: "600" },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 10, fontWeight: "600" },
  cardInfo: { flexDirection: "row", gap: 16, paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 1 },
  infoItem: { flexDirection: "row", alignItems: "center", gap: 5, flex: 1 },
  infoText: { fontSize: 11, flex: 1 },
  moduleRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 1 },
  moduleLabel: { fontSize: 11, fontWeight: "500" },
  moduleTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  moduleTagText: { fontSize: 10, fontWeight: "600" },
  expandedSection: { paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: 1, gap: 10 },
  detailRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  detailLabel: { fontSize: 12, fontWeight: "500", width: 70 },
  detailValue: { fontSize: 12, fontWeight: "600", flex: 1 },
  roleBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  roleBadgeText: { fontSize: 10, fontWeight: "600" },
  permList: { flex: 1, gap: 4 },
  permItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  permText: { fontSize: 11 },
  cardActions: { flexDirection: "row", gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 8, borderRadius: 10 },
  actionText: { fontSize: 11, fontWeight: "600" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%" },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "rgba(128,128,128,0.3)", alignSelf: "center", marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: "700", marginBottom: 16 },
  formGroup: { marginBottom: 14 },
  formLabel: { fontSize: 12, fontWeight: "600", marginBottom: 6 },
  formInput: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  phoneRow: { flexDirection: "row", gap: 8 },
  phonePrefix: { justifyContent: "center", alignItems: "center", paddingHorizontal: 14, minHeight: 46, borderRadius: 14, borderWidth: 1 },
  phonePrefixText: { fontSize: 14, fontWeight: "600" },
  dropdownBtn: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 46, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14 },
  dropdownDot: { width: 8, height: 8, borderRadius: 4 },
  dropdownText: { flex: 1, fontSize: 14, fontWeight: "500" },
  dropdownList: { borderRadius: 14, borderWidth: 1, marginTop: 6, overflow: "hidden" },
  dropdownItem: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 12 },
  dropdownItemText: { fontSize: 13, fontWeight: "600" },
  dropdownItemSub: { fontSize: 10, marginTop: 1 },
  statusToggleRow: { flexDirection: "row", gap: 10 },
  statusToggle: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12, borderRadius: 14, borderWidth: 1.5 },
  statusToggleText: { fontSize: 13, fontWeight: "600" },
  modalFooter: { flexDirection: "row", gap: 12, marginTop: 16 },
  modalBtn: { flex: 1, alignItems: "center", paddingVertical: 14, borderRadius: 14 },
  modalBtnText: { fontSize: 14, fontWeight: "700" },
  confirmModal: { borderRadius: 20, padding: 24, alignItems: "center", margin: 40, marginBottom: "auto", marginTop: "auto" },
  confirmTitle: { fontSize: 18, fontWeight: "700", marginBottom: 8 },
  confirmDesc: { fontSize: 14, textAlign: "center", marginBottom: 20, lineHeight: 22 },
  confirmBtns: { flexDirection: "row", gap: 12, width: "100%" },
  confirmBtn: { flex: 1, alignItems: "center", paddingVertical: 13, borderRadius: 14 },
  confirmBtnText: { fontSize: 14, fontWeight: "600" },
});

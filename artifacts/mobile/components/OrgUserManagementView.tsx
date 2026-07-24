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
  Switch,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText as Text } from "@/components/LaoText";
import Colors from "@/constants/colors";
import type { OfficerAccount } from "@/components/OfficerManagementView";

const PRIMARY = Colors.primary;

export interface OrgUser {
  id: string;
  officerId: string | null;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  password: string;
  status: "active" | "inactive";
  createdAt: string;
}

export const INITIAL_ORG_USERS: OrgUser[] = [
  { id: "ou1", officerId: "of1", firstName: "ສົມພອນ", lastName: "ແສງສະຫວ່າງ", phone: "+856 20 6001 0001", email: "building@mts.gov.la", password: "Officer@123", status: "active", createdAt: "2025-06-15" },
  { id: "ou2", officerId: "of2", firstName: "ບຸນມີ", lastName: "ສີສະຫວາດ", phone: "+856 20 6002 0001", email: "water@mts.gov.la", password: "Officer@123", status: "active", createdAt: "2025-06-15" },
  { id: "ou3", officerId: "of3", firstName: "ວິໄລ", lastName: "ພົມມະຈັນ", phone: "+856 20 6003 0001", email: "waste@mts.gov.la", password: "Officer@123", status: "active", createdAt: "2025-07-01" },
];

interface OrgUserManagementViewProps {
  orgUsers: OrgUser[];
  setOrgUsers: React.Dispatch<React.SetStateAction<OrgUser[]>>;
  officers: OfficerAccount[];
}

export function OrgUserManagementView({ orgUsers, setOrgUsers, officers }: OrgUserManagementViewProps) {
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const lo = language === "lo";

  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<OrgUser | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [expandedCard, setExpandedCard] = useState<string | null>(null);

  const [formOfficerId, setFormOfficerId] = useState<string | null>(null);
  const [formFirst, setFormFirst] = useState("");
  const [formLast, setFormLast] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formStatus, setFormStatus] = useState<"active" | "inactive">("active");
  const [showOfficerDropdown, setShowOfficerDropdown] = useState(false);
  const [officerSearch, setOfficerSearch] = useState("");

  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";
  const modalBg = isDark ? "#1a1d35" : "#fff";

  const haptic = (style: any = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== "web") Haptics.impactAsync(style);
  };

  const resetForm = () => {
    setFormOfficerId(null);
    setFormFirst("");
    setFormLast("");
    setFormPhone("");
    setFormEmail("");
    setFormPassword("");
    setFormStatus("active");
    setOfficerSearch("");
    setShowOfficerDropdown(false);
  };

  const filtered = orgUsers.filter(u => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      u.firstName.toLowerCase().includes(q) ||
      u.lastName.toLowerCase().includes(q) ||
      u.phone.includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  const getOfficerName = (officerId: string | null) => {
    if (!officerId) return lo ? "ບໍ່ມີ" : "None";
    const officer = officers.find(o => o.id === officerId);
    return officer ? `${officer.firstName} ${officer.lastName}` : (lo ? "ບໍ່ມີ" : "None");
  };

  const filteredOfficers = officers.filter(o => {
    if (!officerSearch) return true;
    const q = officerSearch.toLowerCase();
    return (
      o.firstName.toLowerCase().includes(q) ||
      o.lastName.toLowerCase().includes(q) ||
      o.phone.includes(q)
    );
  });

  const openCreate = () => {
    resetForm();
    setEditingUser(null);
    setShowModal(true);
    haptic(Haptics.ImpactFeedbackStyle.Medium);
  };

  const openEdit = (user: OrgUser) => {
    setFormOfficerId(user.officerId);
    setFormFirst(user.firstName);
    setFormLast(user.lastName);
    setFormPhone(user.phone.replace("+856 ", ""));
    setFormEmail(user.email);
    setFormPassword("");
    setFormStatus(user.status);
    setEditingUser(user);
    setShowModal(true);
    haptic();
  };

  const selectOfficer = (officer: OfficerAccount) => {
    setFormOfficerId(officer.id);
    setFormFirst(officer.firstName);
    setFormLast(officer.lastName);
    setFormPhone(officer.phone.replace("+856 ", ""));
    setFormEmail(officer.email);
    setShowOfficerDropdown(false);
    setOfficerSearch("");
    haptic();
  };

  const saveUser = () => {
    if (!formOfficerId) {
      Alert.alert(lo ? "ຂໍ້ມູນບໍ່ຄົບ" : "Incomplete", lo ? "ກະລຸນາເລືອກເຈົ້າໜ້າທີ່" : "Please select an officer");
      return;
    }
    if (!formFirst.trim() || !formLast.trim() || !formPhone.trim()) {
      Alert.alert(lo ? "ຂໍ້ມູນບໍ່ຄົບ" : "Incomplete", lo ? "ກະລຸນາປ້ອນຊື່, ນາມສະກຸນ ແລະ ເບໂທ" : "Please enter name, last name and phone");
      return;
    }
    if (!editingUser && !formPassword.trim()) {
      Alert.alert(lo ? "ຂໍ້ມູນບໍ່ຄົບ" : "Incomplete", lo ? "ກະລຸນາປ້ອນລະຫັດຜ່ານ" : "Please enter a password");
      return;
    }
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    if (editingUser) {
      setOrgUsers(prev => prev.map(u =>
        u.id === editingUser.id
          ? {
              ...u,
              officerId: formOfficerId,
              firstName: formFirst.trim(),
              lastName: formLast.trim(),
              phone: "+856 " + formPhone.trim(),
              email: formEmail.trim(),
              status: formStatus,
              ...(formPassword.trim() ? { password: formPassword.trim() } : {}),
            }
          : u
      ));
    } else {
      const newUser: OrgUser = {
        id: "ou" + Date.now().toString(36),
        officerId: formOfficerId,
        firstName: formFirst.trim(),
        lastName: formLast.trim(),
        phone: "+856 " + formPhone.trim(),
        email: formEmail.trim(),
        password: formPassword.trim(),
        status: formStatus,
        createdAt: new Date().toISOString().split("T")[0],
      };
      setOrgUsers(prev => [...prev, newUser]);
    }
    setShowModal(false);
    resetForm();
    setEditingUser(null);
  };

  const deleteUser = (id: string) => {
    haptic(Haptics.ImpactFeedbackStyle.Heavy);
    setOrgUsers(prev => prev.filter(u => u.id !== id));
    setShowDeleteConfirm(null);
  };

  const toggleStatus = (id: string) => {
    haptic();
    setOrgUsers(prev => prev.map(u =>
      u.id === id ? { ...u, status: u.status === "active" ? "inactive" : "active" } : u
    ));
  };

  const activeCount = orgUsers.filter(u => u.status === "active").length;

  return (
    <View style={st.container}>
      <View style={st.summaryRow}>
        <View style={[st.summaryCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Ionicons name="people" size={20} color={PRIMARY} />
          <Text style={[st.summaryValue, { color: colors.text }]}>{orgUsers.length}</Text>
          <Text style={[st.summaryLabel, { color: colors.textMuted }]}>{lo ? "ທັງໝົດ" : "Total"}</Text>
        </View>
        <View style={[st.summaryCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Ionicons name="checkmark-circle" size={20} color="#10b981" />
          <Text style={[st.summaryValue, { color: colors.text }]}>{activeCount}</Text>
          <Text style={[st.summaryLabel, { color: colors.textMuted }]}>{lo ? "ເປີດໃຊ້" : "Active"}</Text>
        </View>
        <View style={[st.summaryCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Ionicons name="close-circle" size={20} color="#ef4444" />
          <Text style={[st.summaryValue, { color: colors.text }]}>{orgUsers.length - activeCount}</Text>
          <Text style={[st.summaryLabel, { color: colors.textMuted }]}>{lo ? "ປິດໃຊ້" : "Inactive"}</Text>
        </View>
      </View>

      <View style={[st.searchBar, { backgroundColor: inputBg, borderColor: inputBorder }]}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          style={[st.searchInput, { color: colors.text }]}
          placeholder={lo ? "ຄົ້ນຫາຜູ້ໃຊ້..." : "Search users..."}
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search ? <Pressable onPress={() => setSearch("")} hitSlop={8}><Ionicons name="close-circle" size={18} color={colors.textMuted} /></Pressable> : null}
      </View>

      <Pressable
        style={({ pressed }) => [st.createBtn, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
        onPress={openCreate}
      >
        <Ionicons name="add-circle" size={20} color="#fff" />
        <Text style={st.createBtnText}>{lo ? "ເພີ່ມຜູ້ໃຊ້" : "Add User"}</Text>
      </Pressable>

      {filtered.length === 0 ? (
        <View style={st.emptyState}>
          <Ionicons name="people-outline" size={48} color={colors.textMuted} />
          <Text style={[st.emptyText, { color: colors.textMuted }]}>{lo ? "ບໍ່ພົບຜູ້ໃຊ້" : "No users found"}</Text>
        </View>
      ) : (
        filtered.map(user => {
          const isExpanded = expandedCard === user.id;
          const linkedOfficer = user.officerId ? officers.find(o => o.id === user.officerId) : null;
          return (
            <View key={user.id} style={[st.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <Pressable onPress={() => { setExpandedCard(isExpanded ? null : user.id); haptic(); }}>
                <View style={st.cardTop}>
                  <View style={[st.avatar, { backgroundColor: PRIMARY + "15" }]}>
                    <Text style={[st.avatarText, { color: PRIMARY }]}>{user.firstName.charAt(0)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[st.cardName, { color: colors.text }]} numberOfLines={1}>
                      {user.firstName} {user.lastName}
                    </Text>
                    {linkedOfficer && (
                      <View style={st.linkedRow}>
                        <Ionicons name="link" size={11} color="#1a5ae8" />
                        <Text style={[st.linkedText, { color: "#1a5ae8" }]}>{lo ? "ເຊື່ອມເຈົ້າໜ້າທີ່" : "Linked officer"}</Text>
                      </View>
                    )}
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 6 }}>
                    <View style={[st.statusPill, { backgroundColor: user.status === "active" ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)" }]}>
                      <View style={[st.statusDot, { backgroundColor: user.status === "active" ? "#10b981" : "#ef4444" }]} />
                      <Text style={[st.statusText, { color: user.status === "active" ? "#10b981" : "#ef4444" }]}>
                        {user.status === "active" ? (lo ? "ເປີດໃຊ້" : "Active") : (lo ? "ປິດໃຊ້" : "Inactive")}
                      </Text>
                    </View>
                    <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={16} color={colors.textMuted} />
                  </View>
                </View>
              </Pressable>

              <View style={[st.cardInfo, { borderTopColor: colors.divider }]}>
                <View style={st.infoItem}>
                  <Ionicons name="call-outline" size={14} color={colors.textMuted} />
                  <Text style={[st.infoText, { color: colors.textSecondary }]}>{user.phone}</Text>
                </View>
                <View style={st.infoItem}>
                  <Ionicons name="mail-outline" size={14} color={colors.textMuted} />
                  <Text style={[st.infoText, { color: colors.textSecondary }]} numberOfLines={1}>{user.email || "-"}</Text>
                </View>
              </View>

              {isExpanded && (
                <View style={[st.expandedSection, { borderTopColor: colors.divider }]}>
                  <View style={st.detailRow}>
                    <Text style={[st.detailLabel, { color: colors.textMuted }]}>{lo ? "ເຊື່ອມເຈົ້າໜ້າທີ່:" : "Linked Officer:"}</Text>
                    <Text style={[st.detailValue, { color: colors.text }]}>{getOfficerName(user.officerId)}</Text>
                  </View>
                  <View style={st.detailRow}>
                    <Text style={[st.detailLabel, { color: colors.textMuted }]}>{lo ? "ວັນທີ່ສ້າງ:" : "Created:"}</Text>
                    <Text style={[st.detailValue, { color: colors.text }]}>{user.createdAt}</Text>
                  </View>
                </View>
              )}

              <View style={[st.cardActions, { borderTopColor: colors.divider }]}>
                <Pressable
                  style={({ pressed }) => [st.actionBtn, { backgroundColor: user.status === "active" ? "rgba(16,185,129,0.1)" : "rgba(59,130,246,0.1)" }, pressed && { opacity: 0.7 }]}
                  onPress={() => toggleStatus(user.id)}
                >
                  <Ionicons name={user.status === "active" ? "pause-circle" : "play-circle"} size={16} color={user.status === "active" ? "#10b981" : "#3b82f6"} />
                  <Text style={[st.actionText, { color: user.status === "active" ? "#10b981" : "#3b82f6" }]}>
                    {user.status === "active" ? (lo ? "ປິດໃຊ້" : "Disable") : (lo ? "ເປີດໃຊ້" : "Enable")}
                  </Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [st.actionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }, pressed && { opacity: 0.7 }]}
                  onPress={() => openEdit(user)}
                >
                  <Ionicons name="create-outline" size={16} color={colors.textSecondary} />
                  <Text style={[st.actionText, { color: colors.textSecondary }]}>{lo ? "ແກ້ໄຂ" : "Edit"}</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [st.actionBtn, { backgroundColor: "rgba(239,68,68,0.08)" }, pressed && { opacity: 0.7 }]}
                  onPress={() => { setShowDeleteConfirm(user.id); haptic(Haptics.ImpactFeedbackStyle.Medium); }}
                >
                  <Ionicons name="trash-outline" size={16} color="#ef4444" />
                  <Text style={[st.actionText, { color: "#ef4444" }]}>{lo ? "ລຶບ" : "Delete"}</Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}

      <Modal visible={showModal} transparent animationType="slide">
        <View style={st.modalOverlay}>
          <View style={[st.modalSheet, { backgroundColor: modalBg }]}>
            <View style={st.modalTopRow}>
              <Text style={[st.modalTitle, { color: colors.text }]}>
                {editingUser ? (lo ? "ແກ້ໄຂຜູ້ໃຊ້" : "Edit User") : (lo ? "ເພີ່ມຜູ້ໃຊ້" : "Add User")}
              </Text>
              <Pressable onPress={() => { setShowModal(false); setEditingUser(null); resetForm(); }} hitSlop={12} style={[st.closeBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)" }]}>
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 480 }}>
              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ເຊື່ອມຕໍ່ເຈົ້າໜ້າທີ່ (ບັງຄັບ)" : "Link Officer (Required)"}</Text>
                <Pressable
                  style={[st.dropdownBtn, { backgroundColor: inputBg, borderColor: inputBorder }]}
                  onPress={() => { setShowOfficerDropdown(!showOfficerDropdown); haptic(); }}
                >
                  <Ionicons name="person" size={18} color={formOfficerId ? PRIMARY : colors.textMuted} />
                  <Text style={[st.dropdownText, { color: formOfficerId ? colors.text : colors.textMuted, flex: 1 }]} numberOfLines={1}>
                    {formOfficerId ? getOfficerName(formOfficerId) : (lo ? "ເລືອກເຈົ້າໜ້າທີ່..." : "Select officer...")}
                  </Text>
                  <Ionicons name={showOfficerDropdown ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
                </Pressable>
                {showOfficerDropdown && (
                  <View style={[st.dropdownList, { backgroundColor: modalBg, borderColor: inputBorder }]}>
                    <View style={[st.dropdownSearchRow, { borderBottomColor: colors.divider }]}>
                      <Ionicons name="search" size={16} color={colors.textMuted} />
                      <TextInput
                        style={[st.dropdownSearchInput, { color: colors.text }]}
                        placeholder={lo ? "ຄົ້ນຫາເຈົ້າໜ້າທີ່..." : "Search officer..."}
                        placeholderTextColor={colors.textMuted}
                        value={officerSearch}
                        onChangeText={setOfficerSearch}
                        autoFocus
                      />
                    </View>
                    <ScrollView style={{ maxHeight: 180 }} nestedScrollEnabled>
                      {filteredOfficers.length === 0 ? (
                        <View style={st.dropdownEmpty}>
                          <Text style={[st.dropdownEmptyText, { color: colors.textMuted }]}>{lo ? "ບໍ່ພົບເຈົ້າໜ້າທີ່" : "No officers found"}</Text>
                        </View>
                      ) : (
                        filteredOfficers.map(o => (
                          <Pressable
                            key={o.id}
                            style={[st.dropdownItem, formOfficerId === o.id && { backgroundColor: PRIMARY + "10" }]}
                            onPress={() => selectOfficer(o)}
                          >
                            <View style={[st.dropdownAvatar, { backgroundColor: PRIMARY + "12" }]}>
                              <Text style={[st.dropdownAvatarText, { color: PRIMARY }]}>{o.firstName.charAt(0)}</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={[st.dropdownItemName, { color: colors.text }]}>{o.firstName} {o.lastName}</Text>
                              <Text style={[st.dropdownItemSub, { color: colors.textMuted }]}>{o.phone}</Text>
                            </View>
                            {formOfficerId === o.id && <Ionicons name="checkmark-circle" size={20} color={PRIMARY} />}
                          </Pressable>
                        ))
                      )}
                    </ScrollView>
                  </View>
                )}
              </View>

              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ຊື່" : "Name"} *</Text>
                <View style={[st.inputRow, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Ionicons name="person-outline" size={18} color={colors.textMuted} />
                  <TextInput
                    style={[st.formInput, { color: colors.text }]}
                    value={formFirst}
                    onChangeText={setFormFirst}
                    placeholder={lo ? "ປ້ອນຊື່..." : "Enter name..."}
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              </View>

              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ນາມສະກຸນ" : "Last Name"} *</Text>
                <View style={[st.inputRow, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Ionicons name="person-outline" size={18} color={colors.textMuted} />
                  <TextInput
                    style={[st.formInput, { color: colors.text }]}
                    value={formLast}
                    onChangeText={setFormLast}
                    placeholder={lo ? "ປ້ອນນາມສະກຸນ..." : "Enter last name..."}
                    placeholderTextColor={colors.textMuted}
                  />
                </View>
              </View>

              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ເບໂທ" : "Phone"} *</Text>
                <View style={[st.inputRow, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Ionicons name="call-outline" size={18} color={colors.textMuted} />
                  <Text style={[st.phonePrefix, { color: colors.text }]}>+856</Text>
                  <TextInput
                    style={[st.formInput, { color: colors.text }]}
                    value={formPhone}
                    onChangeText={setFormPhone}
                    placeholder="20 XXXX XXXX"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="phone-pad"
                  />
                </View>
              </View>

              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ອີເມລ" : "Email"}</Text>
                <View style={[st.inputRow, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Ionicons name="mail-outline" size={18} color={colors.textMuted} />
                  <TextInput
                    style={[st.formInput, { color: colors.text }]}
                    value={formEmail}
                    onChangeText={setFormEmail}
                    placeholder="user@email.com"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              </View>

              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ລະຫັດຜ່ານ" : "Password"} {editingUser ? "" : "*"}</Text>
                <View style={[st.inputRow, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} />
                  <TextInput
                    style={[st.formInput, { color: colors.text }]}
                    value={formPassword}
                    onChangeText={setFormPassword}
                    placeholder={editingUser ? (lo ? "ປ່ອຍຫວ່າງຖ້າບໍ່ປ່ຽນ" : "Leave blank to keep") : (lo ? "ປ້ອນລະຫັດຜ່ານ..." : "Enter password...")}
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry
                  />
                </View>
              </View>

              <View style={st.formGroup}>
                <Text style={[st.formLabel, { color: colors.textMuted }]}>{lo ? "ສະຖານະ" : "Status"}</Text>
                <View style={st.statusToggleRow}>
                  <Text style={[st.statusToggleLabel, { color: formStatus === "active" ? "#10b981" : "#ef4444" }]}>
                    {formStatus === "active" ? (lo ? "ເປີດໃຊ້" : "Active") : (lo ? "ປິດໃຊ້" : "Inactive")}
                  </Text>
                  <Switch
                    value={formStatus === "active"}
                    onValueChange={(v) => setFormStatus(v ? "active" : "inactive")}
                    trackColor={{ false: "#ef4444", true: "#10b981" }}
                    thumbColor="#fff"
                  />
                </View>
              </View>
            </ScrollView>

            <Pressable
              style={({ pressed }) => [st.saveBtn, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
              onPress={saveUser}
            >
              <Text style={st.saveBtnText}>{editingUser ? (lo ? "ບັນທຶກ" : "Save") : (lo ? "ບັນທຶກ" : "Save")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={showDeleteConfirm !== null} transparent animationType="fade">
        <View style={st.modalOverlay}>
          <View style={[st.confirmModal, { backgroundColor: modalBg }]}>
            <Ionicons name="warning" size={40} color="#ef4444" style={{ marginBottom: 12 }} />
            <Text style={[st.confirmTitle, { color: colors.text }]}>{lo ? "ຢືນຢັນການລຶບ" : "Confirm Delete"}</Text>
            <Text style={[st.confirmDesc, { color: colors.textSecondary }]}>
              {lo ? "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບຜູ້ໃຊ້ນີ້? ການກະທຳນີ້ບໍ່ສາມາດຍ້ອນກັບໄດ້." : "Are you sure you want to delete this user? This action cannot be undone."}
            </Text>
            <View style={st.confirmBtns}>
              <Pressable style={[st.confirmBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]} onPress={() => setShowDeleteConfirm(null)}>
                <Text style={[st.confirmBtnText, { color: colors.text }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable style={[st.confirmBtn, { backgroundColor: "#ef4444" }]} onPress={() => showDeleteConfirm && deleteUser(showDeleteConfirm)}>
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
  summaryRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  summaryCard: { flex: 1, alignItems: "center", paddingVertical: 14, borderRadius: 14, borderWidth: 1, gap: 4 },
  summaryValue: { fontSize: 20, fontWeight: "700" },
  summaryLabel: { fontSize: 11 },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, height: 44, borderRadius: 12, borderWidth: 1, marginBottom: 12 },
  searchInput: { flex: 1, fontSize: 14 },
  createBtn: { backgroundColor: "#0035BD", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 12, marginBottom: 16 },
  createBtnText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  emptyState: { alignItems: "center", paddingVertical: 48, gap: 12 },
  emptyText: { fontSize: 14 },
  card: { borderRadius: 14, borderWidth: 1, marginBottom: 12, overflow: "hidden" },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 18, fontWeight: "700" },
  cardName: { fontSize: 15, fontWeight: "600" },
  linkedRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  linkedText: { fontSize: 11, fontWeight: "500" },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: "600" },
  cardInfo: { flexDirection: "row", paddingHorizontal: 14, paddingVertical: 10, gap: 16, borderTopWidth: 1 },
  infoItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  infoText: { fontSize: 12 },
  expandedSection: { padding: 14, borderTopWidth: 1, gap: 10 },
  detailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  detailLabel: { fontSize: 13 },
  detailValue: { fontSize: 13, fontWeight: "500" },
  cardActions: { flexDirection: "row", borderTopWidth: 1, paddingVertical: 8, paddingHorizontal: 8, gap: 6 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 8, borderRadius: 8 },
  actionText: { fontSize: 12, fontWeight: "500" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: Platform.OS === "web" ? 34 : 20, maxHeight: "90%" },
  modalTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: "700" },
  closeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  formGroup: { marginBottom: 16 },
  formLabel: { fontSize: 13, fontWeight: "500", marginBottom: 6 },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, height: 48, borderRadius: 12, borderWidth: 1 },
  formInput: { flex: 1, fontSize: 14, height: 48 },
  phonePrefix: { fontSize: 14, fontWeight: "600" },
  dropdownBtn: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, height: 48, borderRadius: 12, borderWidth: 1 },
  dropdownText: { fontSize: 14 },
  dropdownList: { borderWidth: 1, borderRadius: 12, marginTop: 6, overflow: "hidden" },
  dropdownSearchRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1 },
  dropdownSearchInput: { flex: 1, fontSize: 13, height: 32 },
  dropdownEmpty: { padding: 16, alignItems: "center" },
  dropdownEmptyText: { fontSize: 13 },
  dropdownItem: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  dropdownAvatar: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  dropdownAvatarText: { fontSize: 14, fontWeight: "600" },
  dropdownItemName: { fontSize: 14, fontWeight: "500" },
  dropdownItemSub: { fontSize: 11, marginTop: 1 },
  statusToggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 },
  statusToggleLabel: { fontSize: 14, fontWeight: "600" },
  saveBtn: { backgroundColor: "#0035BD", alignItems: "center", justifyContent: "center", paddingVertical: 14, borderRadius: 14, marginTop: 8 },
  saveBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  confirmModal: { margin: 20, borderRadius: 20, padding: 24, alignItems: "center" },
  confirmTitle: { fontSize: 18, fontWeight: "700", marginBottom: 8 },
  confirmDesc: { fontSize: 14, textAlign: "center", marginBottom: 20, lineHeight: 20 },
  confirmBtns: { flexDirection: "row", gap: 12, width: "100%" },
  confirmBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  confirmBtnText: { fontSize: 14, fontWeight: "600" },
});

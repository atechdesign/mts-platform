import React, { useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Switch,
  Modal,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText as Text } from "@/components/LaoText";
import Colors from "@/constants/colors";
import { formatNumber } from "@/lib/format";

const PRIMARY = Colors.primary;

interface AppModule {
  id: string;
  name: { lo: string; en: string };
  desc: { lo: string; en: string };
  icon: string;
  color: string;
  enabled: boolean;
}

export interface BusinessUnit {
  id: string;
  orgId: string;
  name: string;
  description: string;
  status: "active" | "inactive";
  modules: string[];
}

export interface Department {
  id: string;
  businessUnitId: string;
  name: string;
  description: string;
  status: "active" | "inactive";
  modules: string[];
}

export interface Division {
  id: string;
  departmentId: string;
  name: string;
  description: string;
  status: "active" | "inactive";
  modules: string[];
}

export type StructureLevel = "ministry" | "business_unit" | "department" | "division";

export interface Position {
  id: string;
  name: string;
  structureLevel: StructureLevel;
  structureId: string;
  isHead: boolean;
  reportToLevel: StructureLevel | "";
  reportToId: string;
  parentPositionId: string;
  maxEmployees: number;
  status: "active" | "inactive";
}

interface OrgOption {
  id: string;
  name: string;
}

const ALL_MODULES: AppModule[] = [
  { id: "permit", name: { lo: "ໃບອະນຸຍາດ", en: "Permits" }, desc: { lo: "ຈັດການການຂໍໃບອະນຸຍາດ", en: "Manage permits" }, icon: "document-text", color: "#3b82f6", enabled: true },
  { id: "inspection", name: { lo: "ກວດກາ", en: "Inspection" }, desc: { lo: "ການກວດກາ", en: "Inspections" }, icon: "search", color: "#10b981", enabled: true },
  { id: "payment", name: { lo: "ຊຳລະເງິນ", en: "Payments" }, desc: { lo: "ການຊຳລະ", en: "Payments" }, icon: "card", color: "#f59e0b", enabled: true },
  { id: "report", name: { lo: "ລາຍງານ", en: "Reports" }, desc: { lo: "ລາຍງານ", en: "Reports" }, icon: "bar-chart", color: "#0891b2", enabled: true },
  { id: "notification", name: { lo: "ແຈ້ງເຕືອນ", en: "Notifications" }, desc: { lo: "ແຈ້ງເຕືອນ", en: "Notifications" }, icon: "notifications", color: "#ef4444", enabled: false },
  { id: "document", name: { lo: "ເອກະສານ", en: "Documents" }, desc: { lo: "ເອກະສານ", en: "Documents" }, icon: "folder", color: "#06b6d4", enabled: true },
  { id: "map", name: { lo: "ແຜນທີ່", en: "Map" }, desc: { lo: "ແຜນທີ່ GIS", en: "GIS Map" }, icon: "map", color: "#84cc16", enabled: false },
  { id: "chat", name: { lo: "ແຊັດ", en: "Chat" }, desc: { lo: "ສື່ສານ", en: "Communication" }, icon: "chatbubbles", color: "#ec4899", enabled: false },
];

export const INITIAL_BUSINESS_UNITS: BusinessUnit[] = [
  { id: "bu1", orgId: "ministry", name: "ກົມສ່ວຍສາອາກອນ", description: "ຄຸ້ມຄອງ ແລະ ຈັດເກັບລາຍຮັບຈາກອາກອນທຸກປະເພດ", status: "active", modules: ["permit", "inspection", "payment", "report", "document"] },
  { id: "bu2", orgId: "ministry", name: "ກົມງານຄັງ", description: "ຄຸ້ມຄອງງົບປະມານ, ການຈ່າຍເງິນ ແລະ ທ້ອງຄັງລັດ", status: "active", modules: ["payment", "report", "document"] },
  { id: "bu3", orgId: "ministry", name: "ກົມພາສີ", description: "ຄຸ້ມຄອງ ແລະ ຈັດເກັບລາຍຮັບຈາກພາສີ ນຳເຂົ້າ-ສົ່ງອອກ", status: "active", modules: ["permit", "payment", "inspection", "report"] },
  { id: "bu4", orgId: "ministry", name: "ກົມນະໂຍບາຍ ແລະ ກົດໝາຍ", description: "ຮ່າງ ແລະ ຄຸ້ມຄອງນະໂຍບາຍ, ກົດໝາຍດ້ານການເງິນ", status: "active", modules: ["document", "report"] },
  { id: "bu5", orgId: "ministry", name: "ກົມຄຸ້ມຄອງຊັບສິນ ແລະ ການລົງທຶນ", description: "ຄຸ້ມຄອງຊັບສິນລັດ ແລະ ສ່ົງເສີມການລົງທຶນ", status: "active", modules: ["permit", "payment", "document"] },
  { id: "bu6", orgId: "ministry", name: "ກົມການຄຸ້ມຄອງຕ່າງປະເທດ", description: "ຄຸ້ມຄອງການເງິນຕ່າງປະເທດ ແລະ ຄວາມຮ່ວມມືສາກົນ", status: "active", modules: ["payment", "report"] },
];

export const INITIAL_DEPARTMENTS: Department[] = [
  { id: "dept1", businessUnitId: "bu1", name: "ພະແນກອາກອນມູນຄ່າເພີ່ມ (VAT)", description: "ຈັດເກັບ ແລະ ຄຸ້ມຄອງອາກອນ VAT ຈາກຜູ້ປະກອບການ", status: "active", modules: ["permit", "payment", "document"] },
  { id: "dept2", businessUnitId: "bu1", name: "ພະແນກອາກອນລາຍໄດ້", description: "ຈັດເກັບ ແລະ ຄຸ້ມຄອງອາກອນລາຍໄດ້ ບຸກຄົນ ແລະ ນິຕິບຸກຄົນ", status: "active", modules: ["payment", "inspection", "report"] },
  { id: "dept3", businessUnitId: "bu2", name: "ພະແນກງົບປະມານ", description: "ຈັດສັນ ແລະ ຕິດຕາມງົບປະມານລັດ", status: "active", modules: ["payment", "report", "document"] },
  { id: "dept4", businessUnitId: "bu2", name: "ພະແນກການຊຳລະຈ່າຍ", description: "ຄຸ້ມຄອງການຈ່າຍເງິນ ແລະ ໂອນເງິນລັດ", status: "active", modules: ["payment", "report"] },
  { id: "dept5", businessUnitId: "bu3", name: "ພະແນກພາສີ ນຳເຂົ້າ-ສົ່ງອອກ", description: "ຄຸ້ມຄອງ ແລະ ຈັດເກັບພາສີສິນຄ້ານຳເຂົ້າ-ສົ່ງອອກ", status: "active", modules: ["permit", "inspection", "payment"] },
  { id: "dept6", businessUnitId: "bu3", name: "ພະແນກຄຸ້ມຄອງດ່ານ", description: "ກວດກາ ແລະ ຄຸ້ມຄອງດ່ານ ແລະ ຈຸດຜ່ານແດນ", status: "active", modules: ["inspection", "report"] },
  { id: "dept7", businessUnitId: "bu4", name: "ພະແນກກົດໝາຍ ແລະ ສັນຍາ", description: "ຮ່າງ ແລະ ກວດສອບກົດໝາຍ, ລະບຽບ ແລະ ສັນຍາການເງິນ", status: "active", modules: ["document"] },
  { id: "dept8", businessUnitId: "bu5", name: "ພະແນກທະບຽນຊັບສິນ", description: "ຂຶ້ນທະບຽນ ແລະ ຕີລາຄາຊັບສິນລັດ", status: "active", modules: ["permit", "payment", "document"] },
];

export const INITIAL_DIVISIONS: Division[] = [
  { id: "div1", departmentId: "dept1", name: "ໜ່ວຍງານລົງທະບຽນ VAT", description: "ດຳເນີນການລົງທະບຽນ VAT ໃຫ້ຜູ້ປະກອບການ", status: "active", modules: ["permit", "document"] },
  { id: "div2", departmentId: "dept1", name: "ໜ່ວຍງານກວດສອບ VAT", description: "ກວດສອບ ແລະ ຄຳນວນ VAT ຂອງຜູ້ປະກອບການ", status: "active", modules: ["inspection", "payment", "report"] },
  { id: "div3", departmentId: "dept2", name: "ໜ່ວຍງານອາກອນຜູ້ປະກອບການ", description: "ຈັດເກັບອາກອນລາຍໄດ້ຈາກນິຕິບຸກຄົນ ແລະ ວິສາຫະກິດ", status: "active", modules: ["payment", "report"] },
  { id: "div4", departmentId: "dept2", name: "ໜ່ວຍງານອາກອນບຸກຄົນ", description: "ຈັດເກັບ ແລະ ຕິດຕາມອາກອນລາຍໄດ້ບຸກຄົນ", status: "active", modules: ["payment", "document"] },
  { id: "div5", departmentId: "dept3", name: "ໜ່ວຍງານຈັດສັນງົບ", description: "ຈັດສັນ ແລະ ຕິດຕາມການໃຊ້ງົບປະມານ", status: "active", modules: ["payment", "report"] },
  { id: "div6", departmentId: "dept4", name: "ໜ່ວຍງານໂອນເງິນລັດ", description: "ດຳເນີນການໂອນ ແລະ ຈ່າຍເງິນຂອງລັດ", status: "active", modules: ["payment"] },
  { id: "div7", departmentId: "dept5", name: "ໜ່ວຍງານດ່ານ ແລະ ຄຸ້ມຄອງສິນຄ້າ", description: "ກວດກາ ແລະ ຈັດເກັບພາສີ ທີ່ຈຸດດ່ານ", status: "active", modules: ["inspection", "payment"] },
  { id: "div8", departmentId: "dept6", name: "ໜ່ວຍງານຄຸ້ມຄອງຜ່ານແດນ", description: "ຄຸ້ມຄອງຈຸດຜ່ານແດນ ແລະ ສິນຄ້າ", status: "active", modules: ["inspection", "report"] },
  { id: "div9", departmentId: "dept8", name: "ໜ່ວຍງານທະບຽນຊັບສິນ", description: "ຂຶ້ນທະບຽນ ແລະ ຕິດຕາມຊັບສິນລັດ", status: "active", modules: ["permit", "document"] },
];

export const INITIAL_POSITIONS: Position[] = [
  { id: "pos1", name: "ຫົວໜ້າກົມສ່ວຍສາອາກອນ", structureLevel: "business_unit", structureId: "bu1", isHead: true, reportToLevel: "ministry", reportToId: "", parentPositionId: "", maxEmployees: 1, status: "active" },
  { id: "pos2", name: "ຮອງຫົວໜ້າກົມສ່ວຍສາອາກອນ", structureLevel: "business_unit", structureId: "bu1", isHead: false, reportToLevel: "business_unit", reportToId: "bu1", parentPositionId: "pos1", maxEmployees: 3, status: "active" },
  { id: "pos3", name: "ຫົວໜ້າພະແນກ VAT", structureLevel: "department", structureId: "dept1", isHead: true, reportToLevel: "business_unit", reportToId: "bu1", parentPositionId: "pos1", maxEmployees: 1, status: "active" },
  { id: "pos4", name: "ຮອງຫົວໜ້າພະແນກ VAT", structureLevel: "department", structureId: "dept1", isHead: false, reportToLevel: "department", reportToId: "dept1", parentPositionId: "pos3", maxEmployees: 2, status: "active" },
  { id: "pos5", name: "ຫົວໜ້າໜ່ວຍງານລົງທະບຽນ VAT", structureLevel: "division", structureId: "div1", isHead: true, reportToLevel: "department", reportToId: "dept1", parentPositionId: "pos3", maxEmployees: 1, status: "active" },
  { id: "pos6", name: "ນັກວິຊາການການເງິນ", structureLevel: "division", structureId: "div1", isHead: false, reportToLevel: "division", reportToId: "div1", parentPositionId: "pos5", maxEmployees: 8, status: "active" },
  { id: "pos7", name: "ຫົວໜ້າກົມງານຄັງ", structureLevel: "business_unit", structureId: "bu2", isHead: true, reportToLevel: "ministry", reportToId: "", parentPositionId: "", maxEmployees: 1, status: "active" },
  { id: "pos8", name: "ຮອງຫົວໜ້າກົມງານຄັງ", structureLevel: "business_unit", structureId: "bu2", isHead: false, reportToLevel: "business_unit", reportToId: "bu2", parentPositionId: "pos7", maxEmployees: 2, status: "active" },
  { id: "pos9", name: "ຫົວໜ້າພະແນກງົບປະມານ", structureLevel: "department", structureId: "dept3", isHead: true, reportToLevel: "business_unit", reportToId: "bu2", parentPositionId: "pos7", maxEmployees: 1, status: "active" },
  { id: "pos10", name: "ຫົວໜ້າກົມພາສີ", structureLevel: "business_unit", structureId: "bu3", isHead: true, reportToLevel: "ministry", reportToId: "", parentPositionId: "", maxEmployees: 1, status: "active" },
  { id: "pos11", name: "ຫົວໜ້າພະແນກພາສີ ນຳເຂົ້າ-ສົ່ງອອກ", structureLevel: "department", structureId: "dept5", isHead: true, reportToLevel: "business_unit", reportToId: "bu3", parentPositionId: "pos10", maxEmployees: 1, status: "active" },
  { id: "pos12", name: "ເຈົ້າໜ້າທີ່ພາສີ", structureLevel: "division", structureId: "div7", isHead: false, reportToLevel: "department", reportToId: "dept5", parentPositionId: "pos11", maxEmployees: 20, status: "active" },
];

interface ParentWithModules {
  id: string;
  name: string;
  modules: string[];
}

interface EntityFormModalProps {
  visible: boolean;
  isEditing: boolean;
  entityType: "business" | "department" | "division";
  parentOptions: { id: string; name: string }[];
  parentId: string;
  setParentId: (id: string) => void;
  name: string;
  setName: (n: string) => void;
  description: string;
  setDescription: (d: string) => void;
  selectedModules: string[];
  toggleModule: (id: string) => void;
  onSave: () => void;
  onClose: () => void;
  parentWithModules?: ParentWithModules[];
}

function EntityFormModal({ visible, isEditing, entityType, parentOptions, parentId, setParentId, name, setName, description, setDescription, selectedModules, toggleModule, onSave, onClose, parentWithModules }: EntityFormModalProps) {
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const lo = language === "lo";
  const [showParentDropdown, setShowParentDropdown] = useState(false);
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";
  const modalBg = isDark ? "#1a1d35" : "#fff";

  const parentLabel: Record<string, { lo: string; en: string }> = {
    business: { lo: "ເລືອກອົງກອນ", en: "Select Organization" },
    department: { lo: "ເລືອກຫົວໜ່ວຍທຸລະກິດ", en: "Select Business Unit" },
    division: { lo: "ເລືອກພະແນກ", en: "Select Department" },
  };

  const titleLabel: Record<string, { lo: string; en: string }> = {
    business: { lo: isEditing ? "ແກ້ໄຂຫົວໜ່ວຍທຸລະກິດ" : "ເພີ່ມຫົວໜ່ວຍທຸລະກິດ", en: isEditing ? "Edit Business Unit" : "Add Business Unit" },
    department: { lo: isEditing ? "ແກ້ໄຂພະແນກ" : "ເພີ່ມພະແນກ", en: isEditing ? "Edit Department" : "Add Department" },
    division: { lo: isEditing ? "ແກ້ໄຂພາກສ່ວນ" : "ເພີ່ມພາກສ່ວນ", en: isEditing ? "Edit Division" : "Add Division" },
  };

  const nameLabel: Record<string, { lo: string; en: string }> = {
    business: { lo: "ຊື່ຫົວໜ່ວຍທຸລະກິດ", en: "Business Unit Name" },
    department: { lo: "ຊື່ພະແນກ", en: "Department Name" },
    division: { lo: "ຊື່ພາກສ່ວນ", en: "Division Name" },
  };

  const selectedParent = parentOptions.find(p => p.id === parentId);
  const activeParentWithMods = parentId && parentWithModules ? parentWithModules.find(p => p.id === parentId) : undefined;

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={s.modalOverlay}>
        <View style={[s.modalSheet, { backgroundColor: modalBg }]}>
          <View style={s.modalHandle} />
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
            <Text style={[s.modalTitle, { color: colors.text }]}>{lo ? titleLabel[entityType].lo : titleLabel[entityType].en}</Text>

            <View style={s.formGroup}>
              <Text style={[s.formLabel, { color: colors.textSecondary }]}>{lo ? parentLabel[entityType].lo : parentLabel[entityType].en}</Text>
              <Pressable style={[s.dropdownBtn, { backgroundColor: inputBg, borderColor: inputBorder }]} onPress={() => setShowParentDropdown(!showParentDropdown)}>
                <Text style={[s.dropdownBtnText, { color: selectedParent ? colors.text : colors.textMuted }]}>{selectedParent ? selectedParent.name : (lo ? "ກະລຸນາເລືອກ..." : "Please select...")}</Text>
                <Ionicons name={showParentDropdown ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
              </Pressable>
              {showParentDropdown && (
                <View style={[s.dropdownList, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
                    {parentOptions.map(p => (
                      <Pressable key={p.id} style={[s.dropdownItem, { borderBottomColor: colors.divider }]} onPress={() => { setParentId(p.id); setShowParentDropdown(false); }}>
                        <Text style={[s.dropdownItemText, { color: colors.text }]}>{p.name}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>

            <View style={s.formGroup}>
              <Text style={[s.formLabel, { color: colors.textSecondary }]}>{lo ? nameLabel[entityType].lo : nameLabel[entityType].en}</Text>
              <TextInput style={[s.formInput, { backgroundColor: inputBg, borderColor: inputBorder, color: colors.text }]} value={name} onChangeText={setName} placeholder={lo ? "ປ້ອນຊື່..." : "Enter name..."} placeholderTextColor={colors.textMuted} />
            </View>

            <View style={s.formGroup}>
              <Text style={[s.formLabel, { color: colors.textSecondary }]}>{lo ? "ລາຍລະອຽດ" : "Description"}</Text>
              <TextInput style={[s.formInput, { backgroundColor: inputBg, borderColor: inputBorder, color: colors.text, minHeight: 70, textAlignVertical: "top" }]} value={description} onChangeText={setDescription} placeholder={lo ? "ປ້ອນລາຍລະອຽດ..." : "Enter description..."} placeholderTextColor={colors.textMuted} multiline />
            </View>

            <View style={s.formGroup}>
              <Text style={[s.formLabel, { color: colors.textSecondary }]}>{lo ? "ໂມດູນທີ່ສາມາດໃຊ້ງານໄດ້" : "Available Modules"}</Text>
              {entityType !== "business" && activeParentWithMods && (
                <View style={[s.parentModuleHint, { backgroundColor: isDark ? "rgba(0,53,189,0.12)" : "rgba(0,53,189,0.06)", borderColor: isDark ? "rgba(0,53,189,0.25)" : "rgba(0,53,189,0.12)" }]}>
                  <Ionicons name="business" size={14} color={PRIMARY} />
                  <Text style={[s.parentModuleHintText, { color: isDark ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.55)" }]}>
                    {entityType === "department"
                      ? (lo ? `ກົມ: ${activeParentWithMods.name}` : `Dept: ${activeParentWithMods.name}`)
                      : (lo ? `ພະແນກ: ${activeParentWithMods.name}` : `Section: ${activeParentWithMods.name}`)}
                  </Text>
                </View>
              )}
              {ALL_MODULES.map(mod => {
                const parentMods = activeParentWithMods?.modules;
                const inParent = !parentMods || parentMods.includes(mod.id);
                const notInParent = entityType !== "business" && parentMods && !parentMods.includes(mod.id);
                return (
                  <View key={mod.id} style={[s.moduleToggleRow, { borderBottomColor: colors.divider, opacity: notInParent ? 0.4 : 1 }]}>
                    <View style={[s.moduleToggleIcon, { backgroundColor: mod.color + "15" }]}>
                      <Ionicons name={mod.icon as any} size={18} color={mod.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.moduleToggleName, { color: colors.text }]}>{mod.name[language]}</Text>
                      {entityType !== "business" && parentMods && (
                        <Text style={{ fontSize: 11, color: inParent ? "#10b981" : colors.textMuted, marginTop: 1 }}>
                          {inParent
                            ? (lo ? "ໃນກົມ" : "In dept.")
                            : (lo ? "ບໍ່ຢູ່ໃນກົມ" : "Not in dept.")}
                        </Text>
                      )}
                    </View>
                    <Switch
                      value={selectedModules.includes(mod.id)}
                      onValueChange={() => toggleModule(mod.id)}
                      trackColor={{ false: isDark ? "#333" : "#ddd", true: PRIMARY + "80" }}
                      thumbColor={selectedModules.includes(mod.id) ? PRIMARY : isDark ? "#666" : "#ccc"}
                    />
                  </View>
                );
              })}
            </View>
          </ScrollView>
          <View style={s.modalFooter}>
            <Pressable style={[s.modalBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]} onPress={onClose}>
              <Text style={[s.modalBtnText, { color: colors.text }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
            </Pressable>
            <Pressable style={[s.modalBtn, { backgroundColor: PRIMARY }]} onPress={onSave}>
              <Text style={[s.modalBtnText, { color: "#fff" }]}>{isEditing ? (lo ? "ບັນທຶກ" : "Save") : (lo ? "ເພີ່ມ" : "Add")}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

interface EntityListViewProps<T> {
  items: T[];
  entityType: "business" | "department" | "division";
  getParentName: (item: T) => string;
  onEdit: (item: T) => void;
  onDelete: (id: string) => void;
  onToggleStatus: (id: string) => void;
  onCreate: () => void;
  searchValue: string;
  setSearchValue: (v: string) => void;
  getItemName: (item: T) => string;
  getItemDesc: (item: T) => string;
  getItemId: (item: T) => string;
  getItemStatus: (item: T) => "active" | "inactive";
  getItemModules: (item: T) => string[];
}

function EntityListView<T>({ items, entityType, getParentName, onEdit, onDelete, onToggleStatus, onCreate, searchValue, setSearchValue, getItemName, getItemDesc, getItemId, getItemStatus, getItemModules }: EntityListViewProps<T>) {
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const lo = language === "lo";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const modalBg = isDark ? "#1a1d35" : "#fff";

  const haptic = () => { if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); };

  const createLabel: Record<string, { lo: string; en: string }> = {
    business: { lo: "ເພີ່ມຫົວໜ່ວຍທຸລະກິດ", en: "Add Business Unit" },
    department: { lo: "ເພີ່ມພະແນກ", en: "Add Department" },
    division: { lo: "ເພີ່ມພາກສ່ວນ", en: "Add Division" },
  };

  const searchLabel: Record<string, { lo: string; en: string }> = {
    business: { lo: "ຄົ້ນຫາຫົວໜ່ວຍ...", en: "Search units..." },
    department: { lo: "ຄົ້ນຫາພະແນກ...", en: "Search departments..." },
    division: { lo: "ຄົ້ນຫາພາກສ່ວນ...", en: "Search divisions..." },
  };

  const emptyLabel: Record<string, { lo: string; en: string }> = {
    business: { lo: "ບໍ່ພົບຫົວໜ່ວຍທຸລະກິດ", en: "No business units found" },
    department: { lo: "ບໍ່ພົບພະແນກ", en: "No departments found" },
    division: { lo: "ບໍ່ພົບພາກສ່ວນ", en: "No divisions found" },
  };

  const iconMap: Record<string, string> = { business: "briefcase", department: "business", division: "layers" };

  const filtered = items.filter(item => {
    if (!searchValue) return true;
    return getItemName(item).toLowerCase().includes(searchValue.toLowerCase());
  });

  const activeCount = items.filter(i => getItemStatus(i) === "active").length;
  const inactiveCount = items.filter(i => getItemStatus(i) === "inactive").length;

  return (
    <View style={s.tabContent}>
      <View style={[s.entityStats, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <View style={s.entityStatItem}>
          <Text style={[s.entityStatNum, { color: PRIMARY }]}>{items.length}</Text>
          <Text style={[s.entityStatLabel, { color: colors.textMuted }]}>{lo ? "ທັງໝົດ" : "Total"}</Text>
        </View>
        <View style={[s.entityStatDivider, { backgroundColor: colors.divider }]} />
        <View style={s.entityStatItem}>
          <Text style={[s.entityStatNum, { color: "#10b981" }]}>{activeCount}</Text>
          <Text style={[s.entityStatLabel, { color: colors.textMuted }]}>{lo ? "ເປີດໃຊ້" : "Active"}</Text>
        </View>
        <View style={[s.entityStatDivider, { backgroundColor: colors.divider }]} />
        <View style={s.entityStatItem}>
          <Text style={[s.entityStatNum, { color: colors.textMuted }]}>{formatNumber(inactiveCount)}</Text>
          <Text style={[s.entityStatLabel, { color: colors.textMuted }]}>{lo ? "ປິດ" : "Inactive"}</Text>
        </View>
      </View>

      <View style={[s.searchBar, { backgroundColor: inputBg, borderColor: inputBorder }]}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput style={[s.searchInput, { color: colors.text }]} placeholder={lo ? searchLabel[entityType].lo : searchLabel[entityType].en} placeholderTextColor={colors.textMuted} value={searchValue} onChangeText={setSearchValue} />
        {searchValue ? <Pressable onPress={() => setSearchValue("")} hitSlop={8}><Ionicons name="close-circle" size={18} color={colors.textMuted} /></Pressable> : null}
      </View>

      <Pressable style={({ pressed }) => [s.createBtn, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]} onPress={() => { haptic(); onCreate(); }}>
        <Ionicons name="add-circle" size={20} color="#fff" />
        <Text style={s.createBtnText}>{lo ? createLabel[entityType].lo : createLabel[entityType].en}</Text>
      </Pressable>

      {filtered.length === 0 ? (
        <View style={s.emptyState}>
          <Ionicons name={(iconMap[entityType] + "-outline") as any} size={48} color={colors.textMuted} />
          <Text style={[s.emptyText, { color: colors.textMuted }]}>{lo ? emptyLabel[entityType].lo : emptyLabel[entityType].en}</Text>
        </View>
      ) : (
        filtered.map((item) => {
          const itemId = getItemId(item);
          const itemStatus = getItemStatus(item);
          const itemModules = getItemModules(item);
          return (
            <View key={itemId} style={[s.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <View style={s.cardHeader}>
                <View style={[s.entityIcon, { backgroundColor: isDark ? "rgba(0,53,189,0.15)" : "rgba(0,53,189,0.08)" }]}>
                  <Ionicons name={iconMap[entityType] as any} size={22} color={PRIMARY} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.cardTitle, { color: colors.text }]}>{getItemName(item)}</Text>
                  <Text style={[s.cardSubtitle, { color: colors.textSecondary }]}>{getParentName(item)}</Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <View style={[s.statusBadge, { backgroundColor: itemStatus === "active" ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)" }]}>
                    <View style={[s.statusDot, { backgroundColor: itemStatus === "active" ? "#10b981" : "#ef4444" }]} />
                    <Text style={[s.statusBadgeText, { color: itemStatus === "active" ? "#10b981" : "#ef4444" }]}>{itemStatus === "active" ? (lo ? "ເປີດໃຊ້" : "Active") : (lo ? "ປິດ" : "Inactive")}</Text>
                  </View>
                </View>
              </View>
              {getItemDesc(item) ? (
                <Text style={[s.cardDesc, { color: colors.textSecondary }]}>{getItemDesc(item)}</Text>
              ) : null}
              {itemModules.length > 0 && (
                <View style={s.moduleTags}>
                  {itemModules.map(modId => {
                    const mod = ALL_MODULES.find(m => m.id === modId);
                    if (!mod) return null;
                    return (
                      <View key={modId} style={[s.moduleTag, { backgroundColor: mod.color + "15" }]}>
                        <Ionicons name={mod.icon as any} size={10} color={mod.color} />
                        <Text style={[s.moduleTagText, { color: mod.color }]}>{mod.name[language]}</Text>
                      </View>
                    );
                  })}
                </View>
              )}
              <View style={s.cardActions}>
                <Pressable style={[s.actionBtn, { backgroundColor: itemStatus === "active" ? (isDark ? "rgba(245,158,11,0.15)" : "rgba(245,158,11,0.08)") : (isDark ? "rgba(16,185,129,0.15)" : "rgba(16,185,129,0.08)") }]} onPress={() => { haptic(); onToggleStatus(itemId); }}>
                  <Ionicons name={itemStatus === "active" ? "pause-circle-outline" : "play-circle-outline"} size={16} color={itemStatus === "active" ? "#f59e0b" : "#10b981"} />
                  <Text style={[s.actionBtnText, { color: itemStatus === "active" ? "#f59e0b" : "#10b981" }]}>{itemStatus === "active" ? (lo ? "ປິດໃຊ້" : "Disable") : (lo ? "ເປີດໃຊ້" : "Enable")}</Text>
                </Pressable>
                <Pressable style={[s.actionBtn, { backgroundColor: isDark ? "rgba(59,130,246,0.15)" : "rgba(59,130,246,0.08)" }]} onPress={() => { haptic(); onEdit(item); }}>
                  <Ionicons name="create-outline" size={16} color="#3b82f6" />
                  <Text style={[s.actionBtnText, { color: "#3b82f6" }]}>{lo ? "ແກ້ໄຂ" : "Edit"}</Text>
                </Pressable>
                <Pressable style={[s.actionBtn, { backgroundColor: isDark ? "rgba(239,68,68,0.15)" : "rgba(239,68,68,0.08)" }]} onPress={() => { haptic(); setDeleteConfirm(itemId); }}>
                  <Ionicons name="trash-outline" size={16} color="#ef4444" />
                  <Text style={[s.actionBtnText, { color: "#ef4444" }]}>{lo ? "ລຶບ" : "Delete"}</Text>
                </Pressable>
              </View>
            </View>
          );
        })
      )}

      <Modal visible={deleteConfirm !== null} transparent animationType="fade">
        <View style={s.modalOverlay}>
          <View style={[s.confirmModal, { backgroundColor: modalBg }]}>
            <Ionicons name="warning" size={40} color="#ef4444" style={{ marginBottom: 12 }} />
            <Text style={[s.confirmTitle, { color: colors.text }]}>{lo ? "ຢືນຢັນການລຶບ" : "Confirm Delete"}</Text>
            <Text style={[s.confirmDesc, { color: colors.textSecondary }]}>{lo ? "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບລາຍການນີ້?" : "Are you sure you want to delete this item?"}</Text>
            <View style={s.confirmBtns}>
              <Pressable style={[s.confirmBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]} onPress={() => setDeleteConfirm(null)}>
                <Text style={[s.confirmBtnText, { color: colors.text }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable style={[s.confirmBtn, { backgroundColor: "#ef4444" }]} onPress={() => { if (deleteConfirm) { onDelete(deleteConfirm); setDeleteConfirm(null); } }}>
                <Text style={[s.confirmBtnText, { color: "#fff" }]}>{lo ? "ລຶບ" : "Delete"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

interface BusinessUnitsViewProps {
  businessUnits: BusinessUnit[];
  setBusinessUnits: React.Dispatch<React.SetStateAction<BusinessUnit[]>>;
  orgs: OrgOption[];
}

export function BusinessUnitsView({ businessUnits, setBusinessUnits, orgs }: BusinessUnitsViewProps) {
  const { language } = useLanguage();
  const lo = language === "lo";
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<BusinessUnit | null>(null);
  const [formParent, setFormParent] = useState("");
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formModules, setFormModules] = useState<string[]>([]);

  const resetForm = () => { setFormParent(""); setFormName(""); setFormDesc(""); setFormModules([]); setEditing(null); };
  const openCreate = () => { resetForm(); setShowModal(true); };
  const openEdit = (item: BusinessUnit) => { setEditing(item); setFormParent(item.orgId); setFormName(item.name); setFormDesc(item.description); setFormModules([...item.modules]); setShowModal(true); };
  const toggleModule = (id: string) => { setFormModules(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]); };
  const onSave = () => {
    if (!formName.trim() || !formParent) return;
    if (editing) {
      setBusinessUnits(prev => prev.map(bu => bu.id === editing.id ? { ...bu, orgId: formParent, name: formName.trim(), description: formDesc.trim(), modules: formModules } : bu));
    } else {
      setBusinessUnits(prev => [...prev, { id: "bu_" + Date.now(), orgId: formParent, name: formName.trim(), description: formDesc.trim(), status: "active", modules: formModules }]);
    }
    resetForm(); setShowModal(false);
  };
  const onDelete = (id: string) => { setBusinessUnits(prev => prev.filter(bu => bu.id !== id)); };
  const onToggle = (id: string) => { setBusinessUnits(prev => prev.map(bu => bu.id === id ? { ...bu, status: bu.status === "active" ? "inactive" : "active" } : bu)); };

  return (
    <>
      <EntityListView
        items={businessUnits}
        entityType="business"
        getParentName={(item) => orgs.find(o => o.id === item.orgId)?.name || "-"}
        onEdit={openEdit}
        onDelete={onDelete}
        onToggleStatus={onToggle}
        onCreate={openCreate}
        searchValue={search}
        setSearchValue={setSearch}
        getItemName={(item) => item.name}
        getItemDesc={(item) => item.description}
        getItemId={(item) => item.id}
        getItemStatus={(item) => item.status}
        getItemModules={(item) => item.modules}
      />
      <EntityFormModal
        visible={showModal}
        isEditing={!!editing}
        entityType="business"
        parentOptions={orgs}
        parentId={formParent}
        setParentId={setFormParent}
        name={formName}
        setName={setFormName}
        description={formDesc}
        setDescription={setFormDesc}
        selectedModules={formModules}
        toggleModule={toggleModule}
        onSave={onSave}
        onClose={() => { setShowModal(false); resetForm(); }}
      />
    </>
  );
}

interface DepartmentsViewProps {
  departments: Department[];
  setDepartments: React.Dispatch<React.SetStateAction<Department[]>>;
  businessUnits: BusinessUnit[];
}

export function DepartmentsView({ departments, setDepartments, businessUnits }: DepartmentsViewProps) {
  const { language } = useLanguage();
  const lo = language === "lo";
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [formParent, setFormParent] = useState("");
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formModules, setFormModules] = useState<string[]>([]);

  const parentOptions = businessUnits.map(bu => ({ id: bu.id, name: bu.name }));
  const resetForm = () => { setFormParent(""); setFormName(""); setFormDesc(""); setFormModules([]); setEditing(null); };
  const openCreate = () => { resetForm(); setShowModal(true); };
  const openEdit = (item: Department) => { setEditing(item); setFormParent(item.businessUnitId); setFormName(item.name); setFormDesc(item.description); setFormModules([...item.modules]); setShowModal(true); };
  const toggleModule = (id: string) => { setFormModules(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]); };
  const onSave = () => {
    if (!formName.trim() || !formParent) return;
    if (editing) {
      setDepartments(prev => prev.map(d => d.id === editing.id ? { ...d, businessUnitId: formParent, name: formName.trim(), description: formDesc.trim(), modules: formModules } : d));
    } else {
      setDepartments(prev => [...prev, { id: "dept_" + Date.now(), businessUnitId: formParent, name: formName.trim(), description: formDesc.trim(), status: "active", modules: formModules }]);
    }
    resetForm(); setShowModal(false);
  };
  const onDelete = (id: string) => { setDepartments(prev => prev.filter(d => d.id !== id)); };
  const onToggle = (id: string) => { setDepartments(prev => prev.map(d => d.id === id ? { ...d, status: d.status === "active" ? "inactive" : "active" } : d)); };

  return (
    <>
      <EntityListView
        items={departments}
        entityType="department"
        getParentName={(item) => businessUnits.find(bu => bu.id === item.businessUnitId)?.name || "-"}
        onEdit={openEdit}
        onDelete={onDelete}
        onToggleStatus={onToggle}
        onCreate={openCreate}
        searchValue={search}
        setSearchValue={setSearch}
        getItemName={(item) => item.name}
        getItemDesc={(item) => item.description}
        getItemId={(item) => item.id}
        getItemStatus={(item) => item.status}
        getItemModules={(item) => item.modules}
      />
      <EntityFormModal
        visible={showModal}
        isEditing={!!editing}
        entityType="department"
        parentOptions={parentOptions}
        parentId={formParent}
        setParentId={setFormParent}
        name={formName}
        setName={setFormName}
        description={formDesc}
        setDescription={setFormDesc}
        selectedModules={formModules}
        toggleModule={toggleModule}
        onSave={onSave}
        onClose={() => { setShowModal(false); resetForm(); }}
        parentWithModules={businessUnits.map(bu => ({ id: bu.id, name: bu.name, modules: bu.modules }))}
      />
    </>
  );
}

interface DivisionsViewProps {
  divisions: Division[];
  setDivisions: React.Dispatch<React.SetStateAction<Division[]>>;
  departments: Department[];
}

export function DivisionsView({ divisions, setDivisions, departments }: DivisionsViewProps) {
  const { language } = useLanguage();
  const lo = language === "lo";
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Division | null>(null);
  const [formParent, setFormParent] = useState("");
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formModules, setFormModules] = useState<string[]>([]);

  const parentOptions = departments.map(d => ({ id: d.id, name: d.name }));
  const resetForm = () => { setFormParent(""); setFormName(""); setFormDesc(""); setFormModules([]); setEditing(null); };
  const openCreate = () => { resetForm(); setShowModal(true); };
  const openEdit = (item: Division) => { setEditing(item); setFormParent(item.departmentId); setFormName(item.name); setFormDesc(item.description); setFormModules([...item.modules]); setShowModal(true); };
  const toggleModule = (id: string) => { setFormModules(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]); };
  const onSave = () => {
    if (!formName.trim() || !formParent) return;
    if (editing) {
      setDivisions(prev => prev.map(d => d.id === editing.id ? { ...d, departmentId: formParent, name: formName.trim(), description: formDesc.trim(), modules: formModules } : d));
    } else {
      setDivisions(prev => [...prev, { id: "div_" + Date.now(), departmentId: formParent, name: formName.trim(), description: formDesc.trim(), status: "active", modules: formModules }]);
    }
    resetForm(); setShowModal(false);
  };
  const onDelete = (id: string) => { setDivisions(prev => prev.filter(d => d.id !== id)); };
  const onToggle = (id: string) => { setDivisions(prev => prev.map(d => d.id === id ? { ...d, status: d.status === "active" ? "inactive" : "active" } : d)); };

  return (
    <>
      <EntityListView
        items={divisions}
        entityType="division"
        getParentName={(item) => departments.find(d => d.id === item.departmentId)?.name || "-"}
        onEdit={openEdit}
        onDelete={onDelete}
        onToggleStatus={onToggle}
        onCreate={openCreate}
        searchValue={search}
        setSearchValue={setSearch}
        getItemName={(item) => item.name}
        getItemDesc={(item) => item.description}
        getItemId={(item) => item.id}
        getItemStatus={(item) => item.status}
        getItemModules={(item) => item.modules}
      />
      <EntityFormModal
        visible={showModal}
        isEditing={!!editing}
        entityType="division"
        parentOptions={parentOptions}
        parentId={formParent}
        setParentId={setFormParent}
        name={formName}
        setName={setFormName}
        description={formDesc}
        setDescription={setFormDesc}
        selectedModules={formModules}
        toggleModule={toggleModule}
        onSave={onSave}
        parentWithModules={departments.map(d => ({ id: d.id, name: d.name, modules: d.modules }))}
        onClose={() => { setShowModal(false); resetForm(); }}
      />
    </>
  );
}

interface PositionsViewProps {
  positions: Position[];
  setPositions: React.Dispatch<React.SetStateAction<Position[]>>;
  businessUnits: BusinessUnit[];
  departments: Department[];
  divisions: Division[];
}

const STRUCTURE_LEVELS: { id: StructureLevel; lo: string; en: string }[] = [
  { id: "ministry", lo: "ກະຊວງ", en: "Ministry" },
  { id: "business_unit", lo: "ກົມ", en: "Business Unit" },
  { id: "department", lo: "ພະແນກ", en: "Department" },
  { id: "division", lo: "ພາກສ່ວນ", en: "Division" },
];

export function PositionsView({ positions, setPositions, businessUnits, departments, divisions }: PositionsViewProps) {
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const lo = language === "lo";
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Position | null>(null);

  const [formName, setFormName] = useState("");
  const [formStructureLevel, setFormStructureLevel] = useState<StructureLevel | "">("");
  const [formStructureId, setFormStructureId] = useState("");
  const [formIsHead, setFormIsHead] = useState(false);
  const [formReportToLevel, setFormReportToLevel] = useState<StructureLevel | "">("");
  const [formReportToId, setFormReportToId] = useState("");
  const [formParentPositionId, setFormParentPositionId] = useState("");
  const [formMaxEmployees, setFormMaxEmployees] = useState("1");

  const [showLevelDrop, setShowLevelDrop] = useState(false);
  const [showStructureDrop, setShowStructureDrop] = useState(false);
  const [showReportLevelDrop, setShowReportLevelDrop] = useState(false);
  const [showReportToDrop, setShowReportToDrop] = useState(false);
  const [showParentDrop, setShowParentDrop] = useState(false);

  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";
  const modalBg = isDark ? "#1a1d35" : "#fff";

  const haptic = () => { if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };

  const resetForm = () => {
    setFormName(""); setFormStructureLevel(""); setFormStructureId("");
    setFormIsHead(false); setFormReportToLevel(""); setFormReportToId("");
    setFormParentPositionId(""); setFormMaxEmployees("1"); setEditing(null);
    setShowLevelDrop(false); setShowStructureDrop(false); setShowReportLevelDrop(false);
    setShowReportToDrop(false); setShowParentDrop(false);
  };

  const openCreate = () => { resetForm(); setShowModal(true); };

  const openEdit = (item: Position) => {
    setEditing(item);
    setFormName(item.name);
    setFormStructureLevel(item.structureLevel);
    setFormStructureId(item.structureId);
    setFormIsHead(item.isHead);
    setFormReportToLevel(item.reportToLevel);
    setFormReportToId(item.reportToId);
    setFormParentPositionId(item.parentPositionId);
    setFormMaxEmployees(String(item.maxEmployees));
    setShowModal(true);
  };

  const onSave = () => {
    if (!formName.trim() || !formStructureLevel) return;
    if (formStructureLevel !== "ministry" && !formStructureId) return;
    haptic();
    if (editing) {
      setPositions(prev => prev.map(p => p.id === editing.id ? {
        ...p, name: formName.trim(), structureLevel: formStructureLevel as StructureLevel,
        structureId: formStructureId, isHead: formIsHead,
        reportToLevel: formReportToLevel, reportToId: formReportToId,
        parentPositionId: formParentPositionId,
        maxEmployees: parseInt(formMaxEmployees) || 1,
      } : p));
    } else {
      setPositions(prev => [...prev, {
        id: "pos_" + Date.now(), name: formName.trim(),
        structureLevel: formStructureLevel as StructureLevel,
        structureId: formStructureId, isHead: formIsHead,
        reportToLevel: formReportToLevel, reportToId: formReportToId,
        parentPositionId: formParentPositionId,
        maxEmployees: parseInt(formMaxEmployees) || 1,
        status: "active",
      }]);
    }
    resetForm(); setShowModal(false);
  };

  const onDelete = (id: string) => { haptic(); setPositions(prev => prev.filter(p => p.id !== id)); };
  const onToggle = (id: string) => { haptic(); setPositions(prev => prev.map(p => p.id === id ? { ...p, status: p.status === "active" ? "inactive" : "active" } : p)); };

  const getStructureOptions = (level: StructureLevel | ""): { id: string; name: string }[] => {
    if (level === "ministry") return [{ id: "", name: lo ? "ກະຊວງ" : "Ministry" }];
    if (level === "business_unit") return businessUnits.map(bu => ({ id: bu.id, name: bu.name }));
    if (level === "department") return departments.map(d => ({ id: d.id, name: d.name }));
    if (level === "division") return divisions.map(d => ({ id: d.id, name: d.name }));
    return [];
  };

  const getStructureName = (level: StructureLevel | "", id: string): string => {
    if (level === "ministry") return lo ? "ກະຊວງ" : "Ministry";
    if (level === "business_unit") return businessUnits.find(bu => bu.id === id)?.name || "-";
    if (level === "department") return departments.find(d => d.id === id)?.name || "-";
    if (level === "division") return divisions.find(d => d.id === id)?.name || "-";
    return "-";
  };

  const getLevelLabel = (level: StructureLevel | ""): string => {
    const found = STRUCTURE_LEVELS.find(l => l.id === level);
    return found ? (lo ? found.lo : found.en) : "-";
  };

  const filtered = positions.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  const structureOpts = getStructureOptions(formStructureLevel);
  const reportToOpts = getStructureOptions(formReportToLevel);
  const parentPosOpts = positions.filter(p => !editing || p.id !== editing.id);

  const renderDropdown = (
    label: string,
    value: string,
    showDrop: boolean,
    setShowDrop: (v: boolean) => void,
    options: { id: string; name: string }[],
    onSelect: (id: string) => void,
    placeholder: string,
  ) => (
    <View style={s.formGroup}>
      <Text style={[s.formLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Pressable style={[s.dropdownBtn, { backgroundColor: inputBg, borderColor: inputBorder }]} onPress={() => setShowDrop(!showDrop)}>
        <Text style={[s.dropdownBtnText, { color: value ? colors.text : colors.textMuted }]}>{value || placeholder}</Text>
        <Ionicons name={showDrop ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
      </Pressable>
      {showDrop && (
        <View style={[s.dropdownList, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled>
            {options.map(opt => (
              <Pressable key={opt.id || "root"} style={[s.dropdownItem, { borderBottomColor: colors.divider }]} onPress={() => { onSelect(opt.id); setShowDrop(false); }}>
                <Text style={[s.dropdownItemText, { color: colors.text }]}>{opt.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );

  return (
    <>
      <View style={s.tabContent}>
        <View style={[s.searchBar, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={[s.searchInput, { color: colors.text }]}
            value={search}
            onChangeText={setSearch}
            placeholder={lo ? "ຊອກຫາຕຳແໜ່ງ..." : "Search positions..."}
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <Pressable style={s.createBtn} onPress={openCreate}>
          <Ionicons name="add-circle" size={20} color="#fff" />
          <Text style={s.createBtnText}>{lo ? "ເພີ່ມຕຳແໜ່ງ" : "Add Position"}</Text>
        </Pressable>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
          {filtered.map(pos => (
            <View key={pos.id} style={[s.card, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <View style={s.cardHeader}>
                <View style={[s.entityIcon, { backgroundColor: "#10b98115" }]}>
                  <Ionicons name="ribbon" size={18} color="#10b981" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.cardTitle, { color: colors.text }]}>{pos.name}</Text>
                  <Text style={[s.cardSubtitle, { color: colors.textMuted }]}>
                    {getLevelLabel(pos.structureLevel)} - {getStructureName(pos.structureLevel, pos.structureId)}
                  </Text>
                </View>
                <View style={[s.statusBadge, { backgroundColor: pos.status === "active" ? "#10b98115" : "#ef444415" }]}>
                  <View style={[s.statusDot, { backgroundColor: pos.status === "active" ? "#10b981" : "#ef4444" }]} />
                  <Text style={[s.statusBadgeText, { color: pos.status === "active" ? "#10b981" : "#ef4444" }]}>
                    {pos.status === "active" ? (lo ? "ເປີດ" : "Active") : (lo ? "ປິດ" : "Inactive")}
                  </Text>
                </View>
              </View>
              <View style={s.positionMeta}>
                {pos.isHead && (
                  <View style={[s.metaTag, { backgroundColor: PRIMARY + "12" }]}>
                    <Ionicons name="star" size={11} color={PRIMARY} />
                    <Text style={[s.metaTagText, { color: PRIMARY }]}>{lo ? "ຫົວໜ້າ" : "Head"}</Text>
                  </View>
                )}
                <View style={[s.metaTag, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]}>
                  <Ionicons name="people" size={11} color={colors.textMuted} />
                  <Text style={[s.metaTagText, { color: colors.textMuted }]}>{lo ? `ສູງສຸດ ${formatNumber(pos.maxEmployees)} ຄົນ` : `Max ${formatNumber(pos.maxEmployees)}`}</Text>
                </View>
                {pos.parentPositionId && (
                  <View style={[s.metaTag, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]}>
                    <Ionicons name="arrow-up" size={11} color={colors.textMuted} />
                    <Text style={[s.metaTagText, { color: colors.textMuted }]}>{positions.find(p => p.id === pos.parentPositionId)?.name || "-"}</Text>
                  </View>
                )}
              </View>
              <View style={s.cardActions}>
                <Pressable style={[s.actionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]} onPress={() => openEdit(pos)}>
                  <Ionicons name="create" size={16} color={PRIMARY} />
                </Pressable>
                <Pressable style={[s.actionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]} onPress={() => onToggle(pos.id)}>
                  <Ionicons name={pos.status === "active" ? "pause" : "play"} size={16} color="#f59e0b" />
                </Pressable>
                <Pressable style={[s.actionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]} onPress={() => onDelete(pos.id)}>
                  <Ionicons name="trash" size={16} color="#ef4444" />
                </Pressable>
              </View>
            </View>
          ))}
          {filtered.length === 0 && (
            <View style={s.emptyState}>
              <Ionicons name="ribbon-outline" size={48} color={colors.textMuted} />
              <Text style={[s.emptyText, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຕຳແໜ່ງ" : "No positions found"}</Text>
            </View>
          )}
        </ScrollView>
      </View>

      <Modal visible={showModal} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={[s.modalSheet, { backgroundColor: modalBg }]}>
            <View style={s.modalHandle} />
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
              <Text style={[s.modalTitle, { color: colors.text }]}>
                {editing ? (lo ? "ແກ້ໄຂຕຳແໜ່ງ" : "Edit Position") : (lo ? "ເພີ່ມຕຳແໜ່ງ" : "Add Position")}
              </Text>

              <View style={s.formGroup}>
                <Text style={[s.formLabel, { color: colors.textSecondary }]}>
                  {lo ? "ຊື່ຕຳແໜ່ງ" : "Position Name"} <Text style={{ color: "#ef4444" }}>*</Text>
                </Text>
                <TextInput
                  style={[s.formInput, { backgroundColor: inputBg, borderColor: inputBorder, color: colors.text }]}
                  value={formName}
                  onChangeText={setFormName}
                  placeholder={lo ? "ປ້ອນຊື່ຕຳແໜ່ງ..." : "Enter position name..."}
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              {renderDropdown(
                lo ? "ລະດັບໂຄງສ້າງ" : "Structure Level",
                formStructureLevel ? getLevelLabel(formStructureLevel) : "",
                showLevelDrop,
                setShowLevelDrop,
                STRUCTURE_LEVELS.map(l => ({ id: l.id, name: lo ? l.lo : l.en })),
                (id) => { setFormStructureLevel(id as StructureLevel); setFormStructureId(""); },
                lo ? "ເລືອກລະດັບໂຄງສ້າງ" : "Select structure level"
              )}

              {formStructureLevel && formStructureLevel !== "ministry" && renderDropdown(
                lo ? "ເລືອກໜ່ວຍງານ" : "Select Unit",
                formStructureId ? getStructureName(formStructureLevel, formStructureId) : "",
                showStructureDrop,
                setShowStructureDrop,
                structureOpts,
                (id) => setFormStructureId(id),
                lo ? "ເລືອກໜ່ວຍງານ..." : "Select unit..."
              )}

              <View style={s.formGroup}>
                <View style={s.switchRow}>
                  <Text style={[s.formLabel, { color: colors.textSecondary, marginBottom: 0, flex: 1 }]}>
                    {lo ? "ເປັນຫົວໜ້າໂຄງສ້າງ?" : "Is Head of Structure?"}
                  </Text>
                  <Switch
                    value={formIsHead}
                    onValueChange={setFormIsHead}
                    trackColor={{ false: isDark ? "#333" : "#ddd", true: PRIMARY + "80" }}
                    thumbColor={formIsHead ? PRIMARY : isDark ? "#666" : "#ccc"}
                  />
                </View>
              </View>

              {renderDropdown(
                lo ? "ລາຍງານຫາ (ລະດັບໂຄງສ້າງ)" : "Report To (Structure Level)",
                formReportToLevel ? getLevelLabel(formReportToLevel) : "",
                showReportLevelDrop,
                setShowReportLevelDrop,
                STRUCTURE_LEVELS.map(l => ({ id: l.id, name: lo ? l.lo : l.en })),
                (id) => { setFormReportToLevel(id as StructureLevel); setFormReportToId(""); },
                lo ? "ເລືອກລະດັບໂຄງສ້າງ" : "Select structure level"
              )}

              {formReportToLevel && formReportToLevel !== "ministry" && renderDropdown(
                lo ? "ລາຍງານຫາ (ໜ່ວຍງານ)" : "Report To (Unit)",
                formReportToId ? getStructureName(formReportToLevel, formReportToId) : "",
                showReportToDrop,
                setShowReportToDrop,
                reportToOpts,
                (id) => setFormReportToId(id),
                lo ? "ເລືອກໜ່ວຍງານ..." : "Select unit..."
              )}

              {renderDropdown(
                lo ? "ຕຳແໜ່ງແມ່" : "Parent Position",
                formParentPositionId ? (parentPosOpts.find(p => p.id === formParentPositionId)?.name || "") : "",
                showParentDrop,
                setShowParentDrop,
                [{ id: "", name: lo ? "ບໍ່ມີ (ລະດັບສູງສຸດ)" : "None (Top level)" }, ...parentPosOpts.map(p => ({ id: p.id, name: p.name }))],
                (id) => setFormParentPositionId(id),
                lo ? "ເລືອກຕຳແໜ່ງແມ່" : "Select parent position"
              )}

              <View style={s.formGroup}>
                <Text style={[s.formLabel, { color: colors.textSecondary }]}>{lo ? "ຈຳນວນພະນັກງານສູງສຸດ" : "Max Employees"}</Text>
                <TextInput
                  style={[s.formInput, { backgroundColor: inputBg, borderColor: inputBorder, color: colors.text }]}
                  value={formMaxEmployees}
                  onChangeText={setFormMaxEmployees}
                  placeholder={lo ? "ປ້ອນຈຳນວນ..." : "Enter number..."}
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                />
              </View>
            </ScrollView>
            <View style={s.modalFooter}>
              <Pressable style={[s.modalBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]} onPress={() => { setShowModal(false); resetForm(); }}>
                <Text style={[s.modalBtnText, { color: colors.text }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable
                style={[s.modalBtn, { backgroundColor: PRIMARY, opacity: formName.trim() && formStructureLevel && (formStructureLevel === "ministry" || formStructureId) ? 1 : 0.4 }]}
                onPress={onSave}
                disabled={!formName.trim() || !formStructureLevel || (formStructureLevel !== "ministry" && !formStructureId)}
              >
                <Text style={[s.modalBtnText, { color: "#fff" }]}>{editing ? (lo ? "ບັນທຶກ" : "Save") : (lo ? "ເພີ່ມ" : "Add")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  tabContent: { paddingHorizontal: 20, paddingTop: 8 },
  entityStats: { flexDirection: "row", borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 16 },
  entityStatItem: { flex: 1, alignItems: "center" },
  entityStatNum: { fontSize: 24, fontWeight: "800" },
  entityStatLabel: { fontSize: 11, marginTop: 2 },
  entityStatDivider: { width: 1, marginHorizontal: 12 },
  searchBar: { flexDirection: "row", alignItems: "center", borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, gap: 10, marginBottom: 12 },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 12 },
  createBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: PRIMARY, borderRadius: 14, paddingVertical: 13, marginBottom: 16 },
  createBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  emptyState: { alignItems: "center", paddingTop: 40, gap: 12 },
  emptyText: { fontSize: 14 },
  card: { borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 12 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardTitle: { fontSize: 14, fontWeight: "700" },
  cardSubtitle: { fontSize: 11, marginTop: 2 },
  cardDesc: { fontSize: 12, marginTop: 8, lineHeight: 18 },
  cardActions: { flexDirection: "row", gap: 6, marginTop: 12 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 9, borderRadius: 10 },
  actionBtnText: { fontSize: 11, fontWeight: "600" },
  entityIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusBadgeText: { fontSize: 11, fontWeight: "600" },
  moduleTags: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 10 },
  moduleTag: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  moduleTagText: { fontSize: 9, fontWeight: "600" },
  moduleToggleRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1 },
  moduleToggleIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  moduleToggleName: { fontSize: 13, fontWeight: "500" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%" },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "rgba(128,128,128,0.3)", alignSelf: "center", marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: "700", marginBottom: 16 },
  modalFooter: { flexDirection: "row", gap: 12, marginTop: 16 },
  modalBtn: { flex: 1, alignItems: "center", paddingVertical: 14, borderRadius: 14 },
  modalBtnText: { fontSize: 14, fontWeight: "700" },
  formGroup: { marginBottom: 14 },
  formLabel: { fontSize: 12, fontWeight: "600", marginBottom: 6 },
  formInput: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  dropdownBtn: { flexDirection: "row", alignItems: "center", minHeight: 46, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14 },
  dropdownBtnText: { flex: 1, fontSize: 14, fontWeight: "500" },
  dropdownList: { borderRadius: 14, borderWidth: 1, marginTop: 6, overflow: "hidden" },
  dropdownItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 13, borderBottomWidth: 1 },
  dropdownItemText: { fontSize: 14, fontWeight: "500" },
  confirmModal: { borderRadius: 20, padding: 24, alignItems: "center", margin: 40, marginBottom: "auto", marginTop: "auto" },
  confirmTitle: { fontSize: 18, fontWeight: "700", marginBottom: 8 },
  confirmDesc: { fontSize: 14, textAlign: "center", marginBottom: 20 },
  confirmBtns: { flexDirection: "row", gap: 12, width: "100%" },
  confirmBtn: { flex: 1, alignItems: "center", paddingVertical: 13, borderRadius: 14 },
  confirmBtnText: { fontSize: 14, fontWeight: "600" },
  parentModuleHint: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, borderWidth: 1, marginBottom: 8 },
  parentModuleHintText: { fontSize: 12, fontWeight: "500", flex: 1 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  positionMeta: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  metaTag: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  metaTagText: { fontSize: 11, fontWeight: "500" },
});

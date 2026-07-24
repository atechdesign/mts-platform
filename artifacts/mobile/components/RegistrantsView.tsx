import React, { useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText as Text } from "@/components/LaoText";
import Colors from "@/constants/colors";
import type { BusinessUnit, Department, Division } from "@/components/MasterDataViews";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;

type ApprovalStatus = "approved" | "pending" | "rejected";
type RegistrantType = "citizen" | "company";
type RegistrantTab = "citizen" | "company";

export interface Registrant {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  role: "citizen" | "company" | "designer" | "operator";
  approvalStatus: ApprovalStatus;
  registrantType: RegistrantType;
  source: "publicwork" | "lvis";
  registeredAt: string;
  orgId: string | null;
  businessUnitId: string | null;
  departmentId: string | null;
  divisionId: string | null;
  companyName?: string;
  companyNameEn?: string;
  licenseNumber?: string;
  taxId?: string;
  legalStructure?: string;
  businessTypes?: string;
  serviceScopes?: string;
  companyPhone?: string;
  companyEmail?: string;
  companyAddress?: string;
  serviceType?: "waste" | "road" | "water" | "lighting";
}

interface OrgOption {
  id: string;
  name: string;
}

export const INITIAL_REGISTRANTS: Registrant[] = [
  { id: "r1", firstName: "ບຸນມີ", lastName: "ແສງຈັນ", phone: "+856 20 1234 5678", email: "bounmi@gmail.com", role: "citizen", approvalStatus: "approved", registrantType: "citizen", source: "publicwork", registeredAt: "2026-02-20", orgId: null, businessUnitId: null, departmentId: null, divisionId: null },
  { id: "r2", firstName: "ກັນຍາ", lastName: "ສຸວັນນະ", phone: "+856 20 3333 4444", email: "kanya@gmail.com", role: "citizen", approvalStatus: "approved", registrantType: "citizen", source: "publicwork", registeredAt: "2026-02-22", orgId: null, businessUnitId: null, departmentId: null, divisionId: null },
  { id: "r3", firstName: "ສົມພອນ", lastName: "ວິໄລວົງ", phone: "+856 20 5566 7788", email: "somphon@gmail.com", role: "citizen", approvalStatus: "approved", registrantType: "citizen", source: "publicwork", registeredAt: "2026-02-18", orgId: null, businessUnitId: null, departmentId: null, divisionId: null },
  { id: "r4", firstName: "ນາງ ວັນດີ", lastName: "ພົມມະສອນ", phone: "+856 20 9988 7766", email: "wandee@gmail.com", role: "citizen", approvalStatus: "approved", registrantType: "citizen", source: "publicwork", registeredAt: "2026-02-24", orgId: null, businessUnitId: null, departmentId: null, divisionId: null },
  { id: "r5", firstName: "ລາວ ກໍ່ສ້າງ", lastName: "ຈຳກັດ", phone: "+856 20 5555 1234", email: "info@laoconstruct.la", role: "company", approvalStatus: "pending", registrantType: "company", source: "publicwork", registeredAt: "2026-02-19", orgId: null, businessUnitId: null, departmentId: null, divisionId: null, companyName: "ບໍລິສັດ ລາວ ກໍ່ສ້າງ ຈຳກັດ", companyNameEn: "Lao Construction Co., Ltd.", licenseNumber: "LC-2025-001", taxId: "TAX-001234", legalStructure: "llc", businessTypes: "construction,consulting", companyPhone: "+856 21 555 1234", companyEmail: "info@laoconstruct.la", companyAddress: "ຖະໜົນ ໄກສອນ, ບ້ານ ໂພນຕ້ອງ, ນະຄອນຫຼວງວຽງຈັນ" },
  { id: "r6", firstName: "ວຽງຈັນ ດີໄຊນ໌", lastName: "ກຸ່ມ", phone: "+856 20 6666 7777", email: "info@vtdesign.la", role: "company", approvalStatus: "pending", registrantType: "company", source: "publicwork", registeredAt: "2026-02-21", orgId: null, businessUnitId: null, departmentId: null, divisionId: null, companyName: "ບໍລິສັດ ວຽງຈັນ ດີໄຊນ໌ ກຸ່ມ", companyNameEn: "Vientiane Design Group", licenseNumber: "VD-2025-015", taxId: "TAX-005678", legalStructure: "llc", businessTypes: "design,consulting", companyPhone: "+856 21 666 7777", companyEmail: "info@vtdesign.la", companyAddress: "ຖະໜົນ ສາມແສນໄທ, ບ້ານ ສີສະຫວາດ, ນະຄອນຫຼວງວຽງຈັນ" },
  { id: "r7", firstName: "ສີສະຫວາດ", lastName: "ວົງສະຫວັນ", phone: "+856 20 7777 8888", email: "sisavath@design.la", role: "designer", approvalStatus: "pending", registrantType: "company", source: "publicwork", registeredAt: "2026-02-23", orgId: null, businessUnitId: null, departmentId: null, divisionId: null, companyName: "ຫ້ອງອອກແບບ ສີສະຫວາດ", companyNameEn: "Sisavath Design Studio", licenseNumber: "DS-2025-042", taxId: "TAX-009876", legalStructure: "sole_prop", businessTypes: "design", companyPhone: "+856 20 7777 8888", companyEmail: "sisavath@design.la" },
  { id: "r8", firstName: "ແກ້ວ", lastName: "ພູທອນ", phone: "+856 20 2222 3333", email: "kaew@design.la", role: "designer", approvalStatus: "rejected", registrantType: "company", source: "publicwork", registeredAt: "2026-02-15", orgId: null, businessUnitId: null, departmentId: null, divisionId: null, companyName: "ຫ້ອງອອກແບບ ແກ້ວ", companyNameEn: "Kaew Design Office", licenseNumber: "DS-2025-038", taxId: "TAX-003456", legalStructure: "sole_prop", businessTypes: "design", companyPhone: "+856 20 2222 3333", companyEmail: "kaew@design.la" },
  { id: "r9", firstName: "ທອງ ກໍ່ສ້າງ", lastName: "ມະຫາຊົນ", phone: "+856 20 8899 1122", email: "info@thongcon.la", role: "company", approvalStatus: "pending", registrantType: "company", source: "publicwork", registeredAt: "2026-02-25", orgId: null, businessUnitId: null, departmentId: null, divisionId: null, companyName: "ບໍລິສັດ ທອງ ກໍ່ສ້າງ ມະຫາຊົນ", companyNameEn: "Thong Construction Public Co., Ltd.", licenseNumber: "TC-2026-003", taxId: "TAX-007890", legalStructure: "plc", businessTypes: "construction", companyPhone: "+856 21 889 1122", companyEmail: "info@thongcon.la", companyAddress: "ຖະໜົນ ທ່າເດື່ອ, ບ້ານ ໂນນສະຫວ່າງ, ນະຄອນຫຼວງວຽງຈັນ" },
  { id: "r10", firstName: "ສະອາດ ນະຄອນ", lastName: "ຈຳກັດ", phone: "+856 20 4444 5555", email: "info@saadnkh.la", role: "operator", approvalStatus: "pending", registrantType: "company", source: "publicwork", registeredAt: "2026-02-26", orgId: null, businessUnitId: null, departmentId: null, divisionId: null, companyName: "ບໍລິສັດ ສະອາດ ນະຄອນ ຈຳກັດ", companyNameEn: "Saad Nakhon Co., Ltd.", licenseNumber: "OP-2026-001", serviceType: "waste", taxId: "TAX-004567", legalStructure: "llc", businessTypes: "waste_management", companyPhone: "+856 21 444 5555", companyEmail: "info@saadnkh.la" },
  { id: "r11", firstName: "ລາວ ໄຟຟ້າ", lastName: "ບໍລິການ", phone: "+856 20 3344 5566", email: "info@laolight.la", role: "operator", approvalStatus: "pending", registrantType: "company", source: "publicwork", registeredAt: "2026-02-27", orgId: null, businessUnitId: null, departmentId: null, divisionId: null, companyName: "ບໍລິສັດ ລາວ ໄຟຟ້າ ບໍລິການ", companyNameEn: "Lao Lighting Services Co., Ltd.", licenseNumber: "OP-2026-002", serviceType: "lighting", taxId: "TAX-005566", legalStructure: "llc", businessTypes: "lighting", companyPhone: "+856 21 334 5566", companyEmail: "info@laolight.la" },
  { id: "r12", firstName: "ນ້ຳສະອາດ", lastName: "ວຽງຈັນ", phone: "+856 20 6677 8899", email: "info@namvte.la", role: "operator", approvalStatus: "pending", registrantType: "company", source: "publicwork", registeredAt: "2026-02-28", orgId: null, businessUnitId: null, departmentId: null, divisionId: null, companyName: "ລັດວິສາຫະກິດ ນ້ຳສະອາດ ວຽງຈັນ", companyNameEn: "Vientiane Water Supply State Enterprise", licenseNumber: "OP-2026-003", serviceType: "water", taxId: "TAX-006789", legalStructure: "state_enterprise", businessTypes: "water_supply", companyPhone: "+856 21 667 8899", companyEmail: "info@namvte.la" },
];

interface RegistrantsViewProps {
  registrants: Registrant[];
  setRegistrants: React.Dispatch<React.SetStateAction<Registrant[]>>;
  orgs: OrgOption[];
  businessUnits: BusinessUnit[];
  departments: Department[];
  divisions: Division[];
}

export function RegistrantsView({ registrants, setRegistrants, orgs, businessUnits, departments, divisions }: RegistrantsViewProps) {
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const lo = language === "lo";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";
  const modalBg = isDark ? "#1a1d35" : "#fff";

  const [activeTab, setActiveTab] = useState<RegistrantTab>("company");
  const [search, setSearch] = useState("");
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedRegistrant, setSelectedRegistrant] = useState<Registrant | null>(null);
  const [assignOrgId, setAssignOrgId] = useState<string | null>(null);
  const [assignBUId, setAssignBUId] = useState<string | null>(null);
  const [assignDeptId, setAssignDeptId] = useState<string | null>(null);
  const [assignDivId, setAssignDivId] = useState<string | null>(null);
  const [showOrgDropdown, setShowOrgDropdown] = useState(false);
  const [showBUDropdown, setShowBUDropdown] = useState(false);
  const [showDeptDropdown, setShowDeptDropdown] = useState(false);
  const [showDivDropdown, setShowDivDropdown] = useState(false);
  const [showRejectConfirm, setShowRejectConfirm] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");

  const haptic = (style: any = Haptics.ImpactFeedbackStyle.Medium) => {
    if (Platform.OS !== "web") Haptics.impactAsync(style);
  };

  const getRoleLabel = (role: string) => {
    if (role === "citizen") return lo ? "ຜູ້ໃຊ້ທົ່ວໄປ" : "General User";
    if (role === "company") return lo ? "ບໍລິສັດ" : "Company";
    if (role === "operator") return lo ? "ຜູ້ໃຫ້ບໍລິການ" : "Operator";
    return lo ? "ຜູ້ອອກແບບ" : "Designer";
  };
  const getRoleColor = (role: string) => {
    if (role === "citizen") return PRIMARY;
    if (role === "company") return "#0891b2";
    if (role === "operator") return "#059669";
    return "#0891b2";
  };
  const getServiceLabel = (st?: string) => {
    if (st === "waste") return lo ? "ເກັບຂີ້ເຫຍື້ອ" : "Waste Collection";
    if (st === "road") return lo ? "ບຳລຸງຖະໜົນ" : "Road Maintenance";
    if (st === "water") return lo ? "ລະບົບນ້ຳ" : "Water System";
    if (st === "lighting") return lo ? "ໄຟສາທາລະນະ" : "Public Lighting";
    return "";
  };
  const getLegalLabel = (val?: string) => {
    if (val === "llc") return lo ? "ບໍລິສັດຈຳກັດ (LLC)" : "LLC";
    if (val === "plc") return lo ? "ບໍລິສັດມະຫາຊົນ" : "Public Ltd.";
    if (val === "sole_prop") return lo ? "ກິດຈະການສ່ວນບຸກຄົນ" : "Sole Proprietor";
    if (val === "state_enterprise") return lo ? "ລັດວິສາຫະກິດ" : "State Enterprise";
    if (val === "partnership") return lo ? "ຫຸ້ນສ່ວນ" : "Partnership";
    if (val === "joint_venture") return lo ? "ຮ່ວມທຶນ" : "Joint Venture";
    if (val === "foreign_branch") return lo ? "ສາຂາຕ່າງປະເທດ" : "Foreign Branch";
    return val || "-";
  };

  const citizenRegistrants = registrants.filter(r => r.registrantType === "citizen");
  const companyRegistrants = registrants.filter(r => r.registrantType === "company");

  const currentList = activeTab === "citizen" ? citizenRegistrants : companyRegistrants;
  const filtered = currentList.filter(r => {
    if (!search) return true;
    const searchLower = search.toLowerCase();
    const fullName = `${r.firstName} ${r.lastName}`.toLowerCase();
    return fullName.includes(searchLower) || r.email.toLowerCase().includes(searchLower) || r.phone.includes(search) || (r.companyName || "").toLowerCase().includes(searchLower);
  });

  const pendingCompanyCount = companyRegistrants.filter(r => r.approvalStatus === "pending").length;
  const pendingFiltered = filtered.filter(r => r.approvalStatus === "pending");
  const approvedFiltered = filtered.filter(r => r.approvalStatus === "approved");
  const rejectedFiltered = filtered.filter(r => r.approvalStatus === "rejected");

  const filteredBUs = assignOrgId ? businessUnits.filter(bu => bu.orgId === assignOrgId) : businessUnits;
  const filteredDepts = assignBUId ? departments.filter(d => d.businessUnitId === assignBUId) : departments;
  const filteredDivs = assignDeptId ? divisions.filter(d => d.departmentId === assignDeptId) : divisions;

  const openApprovalModal = (reg: Registrant) => {
    haptic();
    setSelectedRegistrant(reg);
    setAssignOrgId(reg.orgId);
    setAssignBUId(reg.businessUnitId);
    setAssignDeptId(reg.departmentId);
    setAssignDivId(reg.divisionId);
    setShowOrgDropdown(false);
    setShowBUDropdown(false);
    setShowDeptDropdown(false);
    setShowDivDropdown(false);
    setShowApprovalModal(true);
  };

  const closeApprovalModal = () => {
    setShowApprovalModal(false);
    setSelectedRegistrant(null);
    setAssignOrgId(null);
    setAssignBUId(null);
    setAssignDeptId(null);
    setAssignDivId(null);
  };

  const openDetailModal = (reg: Registrant) => {
    haptic();
    setSelectedRegistrant(reg);
    setShowDetailModal(true);
  };

  const handleApprove = () => {
    if (!selectedRegistrant) return;
    haptic();
    setRegistrants(prev => prev.map(r => r.id === selectedRegistrant.id ? {
      ...r,
      approvalStatus: "approved" as ApprovalStatus,
      orgId: assignOrgId,
      businessUnitId: assignBUId,
      departmentId: assignDeptId,
      divisionId: assignDivId,
    } : r));
    closeApprovalModal();
  };

  const handleReject = (regId: string) => {
    haptic();
    setRegistrants(prev => prev.map(r => r.id === regId ? { ...r, approvalStatus: "rejected" as ApprovalStatus } : r));
    setShowRejectConfirm(null);
  };

  const selectOrg = (id: string) => { setAssignOrgId(id); setAssignBUId(null); setAssignDeptId(null); setAssignDivId(null); setShowOrgDropdown(false); };
  const selectBU = (id: string) => { setAssignBUId(id); setAssignDeptId(null); setAssignDivId(null); setShowBUDropdown(false); };
  const selectDept = (id: string) => { setAssignDeptId(id); setAssignDivId(null); setShowDeptDropdown(false); };
  const selectDiv = (id: string) => { setAssignDivId(id); setShowDivDropdown(false); };

  const renderCompanyInfoSection = (reg: Registrant) => (
    <View style={{ marginTop: 8, gap: 8 }}>
      {reg.companyName && (
        <View style={[s.infoRow, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <View style={s.infoRowIcon}><Ionicons name="business" size={14} color={PRIMARY} /></View>
          <View style={{ flex: 1 }}>
            <Text style={[s.infoRowLabel, { color: colors.textMuted }]}>{lo ? "ຊື່ບໍລິສັດ" : "Company Name"}</Text>
            <Text style={[s.infoRowValue, { color: colors.text }]}>{reg.companyName}</Text>
            {reg.companyNameEn && <Text style={[s.infoRowValueSub, { color: colors.textSecondary }]}>{reg.companyNameEn}</Text>}
          </View>
        </View>
      )}
      <View style={{ flexDirection: "row", gap: 8 }}>
        {reg.licenseNumber && (
          <View style={[s.infoRow, { backgroundColor: inputBg, borderColor: inputBorder, flex: 1 }]}>
            <View style={s.infoRowIcon}><Ionicons name="document-text" size={14} color="#f59e0b" /></View>
            <View style={{ flex: 1 }}>
              <Text style={[s.infoRowLabel, { color: colors.textMuted }]}>{lo ? "ເລກທະບຽນ" : "License"}</Text>
              <Text style={[s.infoRowValue, { color: colors.text }]}>{reg.licenseNumber}</Text>
            </View>
          </View>
        )}
        {reg.taxId && (
          <View style={[s.infoRow, { backgroundColor: inputBg, borderColor: inputBorder, flex: 1 }]}>
            <View style={s.infoRowIcon}><Ionicons name="receipt" size={14} color="#10b981" /></View>
            <View style={{ flex: 1 }}>
              <Text style={[s.infoRowLabel, { color: colors.textMuted }]}>{lo ? "ເລກອາກອນ" : "Tax ID"}</Text>
              <Text style={[s.infoRowValue, { color: colors.text }]}>{reg.taxId}</Text>
            </View>
          </View>
        )}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {reg.legalStructure && (
          <View style={[s.infoRow, { backgroundColor: inputBg, borderColor: inputBorder, flex: 1 }]}>
            <View style={s.infoRowIcon}><Ionicons name="shield" size={14} color="#1a5ae8" /></View>
            <View style={{ flex: 1 }}>
              <Text style={[s.infoRowLabel, { color: colors.textMuted }]}>{lo ? "ປະເພດນິຕິບຸກຄົນ" : "Legal Type"}</Text>
              <Text style={[s.infoRowValue, { color: colors.text }]}>{getLegalLabel(reg.legalStructure)}</Text>
            </View>
          </View>
        )}
        {reg.role === "operator" && reg.serviceType && (
          <View style={[s.infoRow, { backgroundColor: inputBg, borderColor: inputBorder, flex: 1 }]}>
            <View style={s.infoRowIcon}><Ionicons name="construct" size={14} color="#059669" /></View>
            <View style={{ flex: 1 }}>
              <Text style={[s.infoRowLabel, { color: colors.textMuted }]}>{lo ? "ປະເພດບໍລິການ" : "Service"}</Text>
              <Text style={[s.infoRowValue, { color: colors.text }]}>{getServiceLabel(reg.serviceType)}</Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );

  const renderCitizenCard = (reg: Registrant) => (
    <View key={reg.id} style={[s.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
      <View style={s.cardHeader}>
        <View style={[s.avatar, { backgroundColor: PRIMARY + "15" }]}>
          <Text style={[s.avatarText, { color: PRIMARY }]}>{reg.firstName.charAt(0)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.cardTitle, { color: colors.text }]}>{reg.firstName} {reg.lastName}</Text>
          <Text style={[s.cardSubtitle, { color: colors.textSecondary }]}>{reg.phone}</Text>
          {reg.email && <Text style={[s.cardSubtitle, { color: colors.textSecondary }]}>{reg.email}</Text>}
        </View>
        <View style={{ alignItems: "flex-end", gap: 4 }}>
          <View style={[s.approvedPill]}>
            <Ionicons name="checkmark-circle" size={14} color="#10b981" />
            <Text style={s.approvedPillText}>{lo ? "ອະນຸມັດອັດຕະໂນມັດ" : "Auto-approved"}</Text>
          </View>
        </View>
      </View>
      <View style={[s.metaRow, { borderTopColor: colors.divider }]}>
        <View style={s.metaItem}>
          <Ionicons name="calendar-outline" size={13} color={colors.textMuted} />
          <Text style={[s.metaText, { color: colors.textMuted }]}>{reg.registeredAt}</Text>
        </View>
        <View style={[s.roleBadge, { backgroundColor: PRIMARY + "12" }]}>
          <Text style={[s.roleBadgeText, { color: PRIMARY }]}>{lo ? "ຜູ້ໃຊ້ທົ່ວໄປ" : "General User"}</Text>
        </View>
      </View>
    </View>
  );

  const renderCompanyCard = (reg: Registrant) => {
    const isPending = reg.approvalStatus === "pending";
    const isRejected = reg.approvalStatus === "rejected";
    const isApproved = reg.approvalStatus === "approved";
    return (
      <View key={reg.id} style={[s.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <View style={s.cardHeader}>
          <View style={[s.avatar, { backgroundColor: getRoleColor(reg.role) + "15" }]}>
            <Ionicons name="business" size={20} color={getRoleColor(reg.role)} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[s.cardTitle, { color: colors.text }]}>{reg.companyName || `${reg.firstName} ${reg.lastName}`}</Text>
            {reg.companyNameEn && <Text style={[s.cardSubtitle, { color: colors.textSecondary }]}>{reg.companyNameEn}</Text>}
            <Text style={[s.cardSubtitle, { color: colors.textSecondary, marginTop: 2 }]}>{reg.phone} | {reg.email}</Text>
          </View>
          <View style={{ alignItems: "flex-end", gap: 4 }}>
            <View style={[s.roleBadge, { backgroundColor: getRoleColor(reg.role) + "15" }]}>
              <Text style={[s.roleBadgeText, { color: getRoleColor(reg.role) }]}>{getRoleLabel(reg.role)}</Text>
            </View>
            {reg.licenseNumber && (
              <Text style={[s.licenseText, { color: colors.textMuted }]}>{reg.licenseNumber}</Text>
            )}
          </View>
        </View>

        {renderCompanyInfoSection(reg)}

        <View style={[s.metaRow, { borderTopColor: colors.divider }]}>
          <View style={s.metaItem}>
            <Ionicons name="calendar-outline" size={13} color={colors.textMuted} />
            <Text style={[s.metaText, { color: colors.textMuted }]}>{reg.registeredAt}</Text>
          </View>
          {isApproved && (
            <View style={[s.assignedBadge, { backgroundColor: isDark ? "rgba(16,185,129,0.15)" : "rgba(16,185,129,0.08)" }]}>
              <Ionicons name="checkmark-circle" size={12} color="#10b981" />
              <Text style={[s.assignedText, { color: "#10b981" }]}>{lo ? "ອະນຸມັດແລ້ວ" : "Approved"}</Text>
            </View>
          )}
          {isRejected && (
            <View style={[s.assignedBadge, { backgroundColor: isDark ? "rgba(239,68,68,0.15)" : "rgba(239,68,68,0.08)" }]}>
              <Ionicons name="close-circle" size={12} color="#ef4444" />
              <Text style={[s.assignedText, { color: "#ef4444" }]}>{lo ? "ປະຕິເສດ" : "Rejected"}</Text>
            </View>
          )}
        </View>

        {isPending && (
          <View style={s.actionRow}>
            <Pressable style={[s.detailBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]} onPress={() => openDetailModal(reg)}>
              <Ionicons name="eye-outline" size={16} color={PRIMARY} />
              <Text style={[s.detailBtnText, { color: PRIMARY }]}>{lo ? "ກວດຂໍ້ມູນ" : "Review"}</Text>
            </Pressable>
            <Pressable style={[s.approveBtn, { backgroundColor: "#10b981" }]} onPress={() => openApprovalModal(reg)}>
              <Ionicons name="checkmark-circle" size={16} color="#fff" />
              <Text style={s.approveBtnText}>{lo ? "ອະນຸມັດ" : "Approve"}</Text>
            </Pressable>
            <Pressable style={[s.rejectBtn, { backgroundColor: isDark ? "rgba(239,68,68,0.15)" : "rgba(239,68,68,0.08)" }]} onPress={() => setShowRejectConfirm(reg.id)}>
              <Ionicons name="close-circle" size={16} color="#ef4444" />
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  const renderDropdown = (
    label: string, value: string | null, options: { id: string; name: string }[],
    isOpen: boolean, setOpen: (b: boolean) => void, onSelect: (id: string) => void,
    placeholder: string, disabled?: boolean
  ) => {
    const selected = options.find(o => o.id === value);
    return (
      <View style={s.formGroup}>
        <Text style={[s.formLabel, { color: colors.textSecondary }]}>{label}</Text>
        <Pressable style={[s.dropdownBtn, { backgroundColor: inputBg, borderColor: inputBorder, opacity: disabled ? 0.5 : 1 }]} onPress={() => { if (!disabled) setOpen(!isOpen); }} disabled={disabled}>
          <Text style={[s.dropdownBtnText, { color: selected ? colors.text : colors.textMuted }]}>{selected ? selected.name : placeholder}</Text>
          <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
        </Pressable>
        {isOpen && options.length > 0 && (
          <View style={[s.dropdownList, { backgroundColor: isDark ? "#1e2145" : "#fff", borderColor: inputBorder }]}>
            <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
              {options.map(opt => (
                <Pressable key={opt.id} style={[s.dropdownItem, { borderBottomColor: colors.divider }]} onPress={() => onSelect(opt.id)}>
                  <Text style={[s.dropdownItemText, { color: colors.text }]}>{opt.name}</Text>
                  {value === opt.id && <Ionicons name="checkmark" size={16} color={PRIMARY} />}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}
        {isOpen && options.length === 0 && (
          <View style={[s.dropdownList, { backgroundColor: isDark ? "#1e2145" : "#fff", borderColor: inputBorder, padding: 14 }]}>
            <Text style={[s.dropdownItemText, { color: colors.textMuted, textAlign: "center" }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No items available"}</Text>
          </View>
        )}
      </View>
    );
  };

  const renderDetailRow = (icon: string, color: string, label: string, value?: string) => {
    if (!value) return null;
    return (
      <View style={[s.detailInfoRow, { backgroundColor: inputBg, borderColor: inputBorder }]}>
        <View style={[s.detailInfoIcon, { backgroundColor: color + "15" }]}><Ionicons name={icon as any} size={14} color={color} /></View>
        <View style={{ flex: 1 }}>
          <Text style={[s.detailInfoLabel, { color: colors.textMuted }]}>{label}</Text>
          <Text style={[s.detailInfoValue, { color: colors.text }]}>{value}</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={s.tabContent}>
      <View style={[s.tabBar, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <Pressable style={[s.tab, activeTab === "citizen" && { backgroundColor: PRIMARY }]} onPress={() => { setActiveTab("citizen"); haptic(Haptics.ImpactFeedbackStyle.Light); }}>
          <Ionicons name="person" size={16} color={activeTab === "citizen" ? "#fff" : colors.textMuted} />
          <Text style={[s.tabText, { color: activeTab === "citizen" ? "#fff" : colors.textMuted }]}>{lo ? "ຜູ້ໃຊ້ທົ່ວໄປ" : "General Users"}</Text>
          <View style={[s.tabBadge, { backgroundColor: activeTab === "citizen" ? "#fff" : (isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)") }]}>
            <Text style={[s.tabBadgeText, { color: activeTab === "citizen" ? PRIMARY : colors.textMuted }]}>{citizenRegistrants.length}</Text>
          </View>
        </Pressable>
        <Pressable style={[s.tab, activeTab === "company" && { backgroundColor: PRIMARY }]} onPress={() => { setActiveTab("company"); haptic(Haptics.ImpactFeedbackStyle.Light); }}>
          <Ionicons name="business" size={16} color={activeTab === "company" ? "#fff" : colors.textMuted} />
          <Text style={[s.tabText, { color: activeTab === "company" ? "#fff" : colors.textMuted }]}>{lo ? "ບໍລິສັດ / ນິຕິບຸກຄົນ" : "Companies"}</Text>
          {pendingCompanyCount > 0 && (
            <View style={[s.tabBadge, { backgroundColor: activeTab === "company" ? "#fff" : "#ef4444" }]}>
              <Text style={[s.tabBadgeText, { color: activeTab === "company" ? PRIMARY : "#fff" }]}>{formatNumber(pendingCompanyCount)}</Text>
            </View>
          )}
        </Pressable>
      </View>

      <View style={[s.statsRow, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        {activeTab === "citizen" ? (
          <View style={[s.statItem, { flex: 1 }]}>
            <Text style={[s.statNum, { color: "#10b981" }]}>{citizenRegistrants.length}</Text>
            <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ລົງທະບຽນແລ້ວ" : "Registered"}</Text>
          </View>
        ) : (
          <>
            <View style={s.statItem}>
              <Text style={[s.statNum, { color: "#f59e0b" }]}>{currentList.filter(r => r.approvalStatus === "pending").length}</Text>
              <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ລໍຖ້າ" : "Pending"}</Text>
            </View>
            <View style={[s.statDivider, { backgroundColor: colors.divider }]} />
            <View style={s.statItem}>
              <Text style={[s.statNum, { color: "#10b981" }]}>{currentList.filter(r => r.approvalStatus === "approved").length}</Text>
              <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ອະນຸມັດ" : "Approved"}</Text>
            </View>
            <View style={[s.statDivider, { backgroundColor: colors.divider }]} />
            <View style={s.statItem}>
              <Text style={[s.statNum, { color: "#ef4444" }]}>{currentList.filter(r => r.approvalStatus === "rejected").length}</Text>
              <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ປະຕິເສດ" : "Rejected"}</Text>
            </View>
          </>
        )}
      </View>

      <View style={[s.searchBar, { backgroundColor: inputBg, borderColor: inputBorder }]}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput style={[s.searchInput, { color: colors.text }]} placeholder={lo ? "ຄົ້ນຫາຜູ້ລົງທະບຽນ..." : "Search registrants..."} placeholderTextColor={colors.textMuted} value={search} onChangeText={setSearch} />
        {search ? <Pressable onPress={() => setSearch("")} hitSlop={8}><Ionicons name="close-circle" size={18} color={colors.textMuted} /></Pressable> : null}
      </View>

      {activeTab === "citizen" ? (
        <>
          {filtered.length > 0 ? (
            <>
              <Text style={[s.sectionLabel, { color: colors.textMuted }]}>{lo ? "ຜູ້ໃຊ້ທົ່ວໄປທີ່ລົງທະບຽນ" : "REGISTERED CITIZENS"} ({filtered.length})</Text>
              {filtered.map(renderCitizenCard)}
            </>
          ) : (
            <View style={s.emptyState}>
              <Ionicons name="person-outline" size={48} color={colors.textMuted} />
              <Text style={[s.emptyText, { color: colors.textMuted }]}>{lo ? "ຍັງບໍ່ມີຜູ້ລົງທະບຽນ" : "No citizen registrations"}</Text>
            </View>
          )}
        </>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }} contentContainerStyle={{ flexDirection: "row", gap: 8 }}>
            {([
              { key: "all" as const, lo: "ທັງໝົດ", en: "All", count: filtered.length, color: PRIMARY },
              { key: "pending" as const, lo: "ລໍຖ້າອະນຸມັດ", en: "Pending", count: pendingFiltered.length, color: "#f59e0b" },
              { key: "approved" as const, lo: "ອະນຸມັດແລ້ວ", en: "Approved", count: approvedFiltered.length, color: "#10b981" },
              { key: "rejected" as const, lo: "ປະຕິເສດ", en: "Rejected", count: rejectedFiltered.length, color: "#ef4444" },
            ]).map((chip) => {
              const isActive = statusFilter === chip.key;
              return (
                <Pressable
                  key={chip.key}
                  style={[s.filterChip, { backgroundColor: isActive ? chip.color : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)"), borderColor: isActive ? chip.color : (isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)") }]}
                  onPress={() => { setStatusFilter(chip.key); haptic(Haptics.ImpactFeedbackStyle.Light); }}
                >
                  <Text style={[s.filterChipText, { color: isActive ? "#fff" : colors.textSecondary }]}>{lo ? chip.lo : chip.en}</Text>
                  <View style={[s.filterChipBadge, { backgroundColor: isActive ? "rgba(255,255,255,0.25)" : (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)") }]}>
                    <Text style={[s.filterChipBadgeText, { color: isActive ? "#fff" : colors.textMuted }]}>{formatNumber(chip.count)}</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {(() => {
            const displayList = statusFilter === "all" ? filtered : filtered.filter(r => r.approvalStatus === statusFilter);
            if (displayList.length === 0) {
              return (
                <View style={s.emptyState}>
                  <Ionicons name="checkmark-done-circle-outline" size={48} color={colors.textMuted} />
                  <Text style={[s.emptyText, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No registrations found"}</Text>
                </View>
              );
            }
            if (statusFilter === "all") {
              return (
                <>
                  {pendingFiltered.length > 0 && (
                    <>
                      <Text style={[s.sectionLabel, { color: "#f59e0b" }]}>{lo ? "ລໍຖ້າອະນຸມັດ" : "PENDING APPROVAL"} ({pendingFiltered.length})</Text>
                      {pendingFiltered.map(renderCompanyCard)}
                    </>
                  )}
                  {approvedFiltered.length > 0 && (
                    <>
                      <Text style={[s.sectionLabel, { color: "#10b981", marginTop: pendingFiltered.length > 0 ? 20 : 0 }]}>{lo ? "ອະນຸມັດແລ້ວ" : "APPROVED"} ({approvedFiltered.length})</Text>
                      {approvedFiltered.map(renderCompanyCard)}
                    </>
                  )}
                  {rejectedFiltered.length > 0 && (
                    <>
                      <Text style={[s.sectionLabel, { color: "#ef4444", marginTop: 20 }]}>{lo ? "ປະຕິເສດ" : "REJECTED"} ({rejectedFiltered.length})</Text>
                      {rejectedFiltered.map(renderCompanyCard)}
                    </>
                  )}
                </>
              );
            }
            return displayList.map(renderCompanyCard);
          })()}
        </>
      )}

      <Modal visible={showDetailModal && selectedRegistrant !== null} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <ScrollView style={[s.modalSheet, { backgroundColor: modalBg, maxHeight: "90%", borderTopLeftRadius: 24, borderTopRightRadius: 24 }]} contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
            <View style={s.modalHandle} />
            <Text style={[s.modalTitle, { color: colors.text }]}>{lo ? "ຂໍ້ມູນບໍລິສັດ / ນິຕິບຸກຄົນ" : "Company / Legal Entity Details"}</Text>

            {selectedRegistrant && (
              <View style={{ gap: 10 }}>
                <View style={[s.detailHeader, { backgroundColor: getRoleColor(selectedRegistrant.role) + "08", borderColor: getRoleColor(selectedRegistrant.role) + "20" }]}>
                  <View style={[s.avatar, { backgroundColor: getRoleColor(selectedRegistrant.role) + "15", width: 48, height: 48, borderRadius: 24 }]}>
                    <Ionicons name="business" size={22} color={getRoleColor(selectedRegistrant.role)} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.detailHeaderName, { color: colors.text }]}>{selectedRegistrant.companyName || `${selectedRegistrant.firstName} ${selectedRegistrant.lastName}`}</Text>
                    {selectedRegistrant.companyNameEn && <Text style={[s.detailHeaderSub, { color: colors.textSecondary }]}>{selectedRegistrant.companyNameEn}</Text>}
                  </View>
                  <View style={[s.roleBadge, { backgroundColor: getRoleColor(selectedRegistrant.role) + "15" }]}>
                    <Text style={[s.roleBadgeText, { color: getRoleColor(selectedRegistrant.role) }]}>{getRoleLabel(selectedRegistrant.role)}</Text>
                  </View>
                </View>

                <Text style={[s.detailSectionTitle, { color: colors.text }]}>{lo ? "ຂໍ້ມູນທົ່ວໄປ" : "General Info"}</Text>
                {renderDetailRow("document-text", "#f59e0b", lo ? "ເລກທະບຽນ" : "License Number", selectedRegistrant.licenseNumber)}
                {renderDetailRow("receipt", "#10b981", lo ? "ເລກອາກອນ" : "Tax ID", selectedRegistrant.taxId)}
                {renderDetailRow("shield", "#1a5ae8", lo ? "ປະເພດນິຕິບຸກຄົນ" : "Legal Structure", getLegalLabel(selectedRegistrant.legalStructure))}
                {renderDetailRow("briefcase", "#0891b2", lo ? "ປະເພດທຸລະກິດ" : "Business Types", selectedRegistrant.businessTypes?.split(",").join(", "))}

                <Text style={[s.detailSectionTitle, { color: colors.text, marginTop: 8 }]}>{lo ? "ຂໍ້ມູນຕິດຕໍ່" : "Contact Info"}</Text>
                {renderDetailRow("person", PRIMARY, lo ? "ຜູ້ຕິດຕໍ່" : "Contact Person", `${selectedRegistrant.firstName} ${selectedRegistrant.lastName}`)}
                {renderDetailRow("call", "#0891b2", lo ? "ເບີໂທ" : "Phone", selectedRegistrant.companyPhone || selectedRegistrant.phone)}
                {renderDetailRow("mail", "#ec4899", lo ? "ອີເມວ" : "Email", selectedRegistrant.companyEmail || selectedRegistrant.email)}
                {renderDetailRow("location", "#ef4444", lo ? "ທີ່ຢູ່" : "Address", selectedRegistrant.companyAddress)}
                {renderDetailRow("calendar", "#f59e0b", lo ? "ວັນລົງທະບຽນ" : "Registered", selectedRegistrant.registeredAt)}

                {selectedRegistrant.role === "operator" && selectedRegistrant.serviceType && (
                  <>
                    <Text style={[s.detailSectionTitle, { color: colors.text, marginTop: 8 }]}>{lo ? "ປະເພດບໍລິການ" : "Service Type"}</Text>
                    {renderDetailRow("construct", "#059669", lo ? "ບໍລິການ" : "Service", getServiceLabel(selectedRegistrant.serviceType))}
                  </>
                )}
              </View>
            )}

            <View style={[s.modalFooter, { marginTop: 20 }]}>
              <Pressable style={[s.modalBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]} onPress={() => { setShowDetailModal(false); setSelectedRegistrant(null); }}>
                <Text style={[s.modalBtnText, { color: colors.text }]}>{lo ? "ປິດ" : "Close"}</Text>
              </Pressable>
              {selectedRegistrant?.approvalStatus === "pending" && (
                <>
                  <Pressable style={[s.modalBtn, { backgroundColor: "#ef4444" }]} onPress={() => { setShowDetailModal(false); if (selectedRegistrant) setShowRejectConfirm(selectedRegistrant.id); }}>
                    <Ionicons name="close-circle" size={16} color="#fff" style={{ marginRight: 4 }} />
                    <Text style={[s.modalBtnText, { color: "#fff" }]}>{lo ? "ປະຕິເສດ" : "Reject"}</Text>
                  </Pressable>
                  <Pressable style={[s.modalBtn, { backgroundColor: "#10b981" }]} onPress={() => { setShowDetailModal(false); if (selectedRegistrant) openApprovalModal(selectedRegistrant); }}>
                    <Ionicons name="checkmark-circle" size={16} color="#fff" style={{ marginRight: 4 }} />
                    <Text style={[s.modalBtnText, { color: "#fff" }]}>{lo ? "ອະນຸມັດ" : "Approve"}</Text>
                  </Pressable>
                </>
              )}
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={showApprovalModal} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={[s.modalSheet, { backgroundColor: modalBg }]}>
            <View style={s.modalHandle} />
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 540 }}>
              <Text style={[s.modalTitle, { color: colors.text }]}>{lo ? "ອະນຸມັດ & ມອບໝາຍ" : "Approve & Assign"}</Text>

              {selectedRegistrant && (
                <View style={[s.regInfoCard, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <View style={s.regInfoRow}>
                    <View style={[s.regInfoAvatar, { backgroundColor: getRoleColor(selectedRegistrant.role) + "15" }]}>
                      <Ionicons name="business" size={20} color={getRoleColor(selectedRegistrant.role)} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.regInfoName, { color: colors.text }]}>{selectedRegistrant.companyName || `${selectedRegistrant.firstName} ${selectedRegistrant.lastName}`}</Text>
                      <Text style={[s.regInfoDetail, { color: colors.textSecondary }]}>{selectedRegistrant.phone}</Text>
                    </View>
                    <View style={[s.roleBadge, { backgroundColor: getRoleColor(selectedRegistrant.role) + "15" }]}>
                      <Text style={[s.roleBadgeText, { color: getRoleColor(selectedRegistrant.role) }]}>{getRoleLabel(selectedRegistrant.role)}</Text>
                    </View>
                  </View>
                </View>
              )}

              <Text style={[s.assignSectionTitle, { color: colors.text }]}>{lo ? "ມອບໝາຍໃຫ້" : "Assign To"}</Text>

              {renderDropdown(lo ? "ອົງກອນ" : "Organization", assignOrgId, orgs, showOrgDropdown,
                (b) => { setShowOrgDropdown(b); setShowBUDropdown(false); setShowDeptDropdown(false); setShowDivDropdown(false); },
                selectOrg, lo ? "ເລືອກອົງກອນ..." : "Select organization..."
              )}
              {renderDropdown(lo ? "ຫົວໜ່ວຍທຸລະກິດ" : "Business Unit", assignBUId, filteredBUs.map(bu => ({ id: bu.id, name: bu.name })), showBUDropdown,
                (b) => { setShowBUDropdown(b); setShowOrgDropdown(false); setShowDeptDropdown(false); setShowDivDropdown(false); },
                selectBU, lo ? "ເລືອກຫົວໜ່ວຍ..." : "Select unit...", !assignOrgId
              )}
              {renderDropdown(lo ? "ພະແນກ" : "Department", assignDeptId, filteredDepts.map(d => ({ id: d.id, name: d.name })), showDeptDropdown,
                (b) => { setShowDeptDropdown(b); setShowOrgDropdown(false); setShowBUDropdown(false); setShowDivDropdown(false); },
                selectDept, lo ? "ເລືອກພະແນກ..." : "Select department...", !assignBUId
              )}
              {renderDropdown(lo ? "ພາກສ່ວນ" : "Division", assignDivId, filteredDivs.map(d => ({ id: d.id, name: d.name })), showDivDropdown,
                (b) => { setShowDivDropdown(b); setShowOrgDropdown(false); setShowBUDropdown(false); setShowDeptDropdown(false); },
                selectDiv, lo ? "ເລືອກພາກສ່ວນ..." : "Select division...", !assignDeptId
              )}
            </ScrollView>

            <View style={s.modalFooter}>
              <Pressable style={[s.modalBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]} onPress={closeApprovalModal}>
                <Text style={[s.modalBtnText, { color: colors.text }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable style={[s.modalBtn, { backgroundColor: "#10b981" }]} onPress={handleApprove}>
                <Ionicons name="checkmark-circle" size={18} color="#fff" style={{ marginRight: 6 }} />
                <Text style={[s.modalBtnText, { color: "#fff" }]}>{lo ? "ອະນຸມັດ" : "Approve"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showRejectConfirm !== null} transparent animationType="fade">
        <View style={[s.modalOverlay, { justifyContent: "center" }]}>
          <View style={[s.confirmModal, { backgroundColor: modalBg }]}>
            <View style={s.confirmIcon}>
              <Ionicons name="close-circle" size={28} color="#ef4444" />
            </View>
            <Text style={[s.confirmTitle, { color: colors.text }]}>{lo ? "ປະຕິເສດການລົງທະບຽນ?" : "Reject Registration?"}</Text>
            <Text style={[s.confirmDesc, { color: colors.textSecondary }]}>{lo ? "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການປະຕິເສດຜູ້ລົງທະບຽນນີ້?" : "Are you sure you want to reject this registration?"}</Text>
            <View style={s.confirmBtns}>
              <Pressable style={[s.confirmBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]} onPress={() => setShowRejectConfirm(null)}>
                <Text style={[s.confirmBtnTextStyle, { color: colors.text }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable style={[s.confirmBtn, { backgroundColor: "#ef4444" }]} onPress={() => showRejectConfirm && handleReject(showRejectConfirm)}>
                <Text style={[s.confirmBtnTextStyle, { color: "#fff" }]}>{lo ? "ປະຕິເສດ" : "Reject"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  tabContent: { paddingHorizontal: 20, paddingTop: 8 },
  tabBar: { flexDirection: "row", borderRadius: 14, padding: 4, borderWidth: 1, marginBottom: 14, gap: 4 },
  tab: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11, borderRadius: 11 },
  tabText: { fontSize: 13, fontWeight: "700" },
  tabBadge: { minWidth: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 },
  tabBadgeText: { fontSize: 10, fontWeight: "800" },
  statsRow: { flexDirection: "row", borderRadius: 14, padding: 14, borderWidth: 1, marginBottom: 14 },
  statItem: { flex: 1, alignItems: "center" },
  statNum: { fontSize: 22, fontWeight: "800" },
  statLabel: { fontSize: 11, marginTop: 2 },
  statDivider: { width: 1, marginHorizontal: 8 },
  searchBar: { flexDirection: "row", alignItems: "center", borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, gap: 10, marginBottom: 14 },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 12 },
  sectionLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.8, marginBottom: 10, textTransform: "uppercase" },
  card: { borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 12 },
  cardHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  cardTitle: { fontSize: 14, fontWeight: "700" },
  cardSubtitle: { fontSize: 12, marginTop: 1 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 17, fontWeight: "700" },
  roleBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  roleBadgeText: { fontSize: 10, fontWeight: "700" },
  licenseText: { fontSize: 9, fontWeight: "600", marginTop: 2 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10, paddingTop: 10, borderTopWidth: 1 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 11, fontWeight: "500" },
  assignedBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginLeft: "auto" },
  assignedText: { fontSize: 10, fontWeight: "600" },
  approvedPill: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(16,185,129,0.1)", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  approvedPillText: { fontSize: 10, fontWeight: "600", color: "#10b981" },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  detailBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12 },
  detailBtnText: { fontSize: 12, fontWeight: "700" },
  approveBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12 },
  approveBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  rejectBtn: { paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 10, borderRadius: 12 },
  filterChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1 },
  filterChipText: { fontSize: 13, fontWeight: "600" },
  filterChipBadge: { minWidth: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  filterChipBadgeText: { fontSize: 10, fontWeight: "800" },
  emptyState: { alignItems: "center", paddingTop: 40, gap: 12 },
  emptyText: { fontSize: 14 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, borderWidth: 1, padding: 10 },
  infoRowIcon: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  infoRowLabel: { fontSize: 10, fontWeight: "600" },
  infoRowValue: { fontSize: 12, fontWeight: "600", marginTop: 1 },
  infoRowValueSub: { fontSize: 11, marginTop: 1 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%" },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "rgba(128,128,128,0.3)", alignSelf: "center", marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: "700", marginBottom: 16 },
  regInfoCard: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 16 },
  regInfoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  regInfoAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  regInfoName: { fontSize: 15, fontWeight: "700" },
  regInfoDetail: { fontSize: 12, marginTop: 2 },
  assignSectionTitle: { fontSize: 14, fontWeight: "700", marginBottom: 14 },
  formGroup: { marginBottom: 14 },
  formLabel: { fontSize: 12, fontWeight: "600", marginBottom: 6 },
  dropdownBtn: { flexDirection: "row", alignItems: "center", minHeight: 46, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14 },
  dropdownBtnText: { flex: 1, fontSize: 14, fontWeight: "500" },
  dropdownList: { borderRadius: 14, borderWidth: 1, marginTop: 6, overflow: "hidden" },
  dropdownItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 13, borderBottomWidth: 1 },
  dropdownItemText: { fontSize: 14, fontWeight: "500" },
  modalFooter: { flexDirection: "row", gap: 12, marginTop: 16 },
  modalBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 14, borderRadius: 14 },
  modalBtnText: { fontSize: 14, fontWeight: "700" },
  detailHeader: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, borderWidth: 1, padding: 14 },
  detailHeaderName: { fontSize: 16, fontWeight: "700" },
  detailHeaderSub: { fontSize: 13, marginTop: 2 },
  detailSectionTitle: { fontSize: 13, fontWeight: "700", marginTop: 12, marginBottom: 8 },
  detailInfoRow: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 6 },
  detailInfoIcon: { width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  detailInfoLabel: { fontSize: 10, fontWeight: "600" },
  detailInfoValue: { fontSize: 13, fontWeight: "600", marginTop: 1 },
  confirmModal: { borderRadius: 20, padding: 24, alignItems: "center", margin: 40 },
  confirmIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(239,68,68,0.1)", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  confirmTitle: { fontSize: 18, fontWeight: "700", marginBottom: 8 },
  confirmDesc: { fontSize: 14, textAlign: "center", lineHeight: 20, marginBottom: 20 },
  confirmBtns: { flexDirection: "row", gap: 12, width: "100%" },
  confirmBtn: { flex: 1, alignItems: "center", paddingVertical: 13, borderRadius: 14 },
  confirmBtnTextStyle: { fontSize: 14, fontWeight: "600" },
});

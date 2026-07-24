import React, { useState } from "react";
import {
  View,
  StyleSheet,
  Pressable,
  TextInput,
  Modal,
  ScrollView,
  Platform,
  Switch,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText as Text } from "@/components/LaoText";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;

type StepAction = "approve" | "cc" | "acknowledge";

interface ConditionRule {
  field: string;
  operator: string;
  value: string;
}

interface WorkflowStep {
  id: string;
  order: number;
  assignee: string;
  assigneeRole: string;
  action: StepAction;
  condition: string;
  conditionEnabled: boolean;
  conditionRules: ConditionRule[];
  conditionLogic: "all" | "any";
  timeLimit?: number;
  timeLimitUnit?: "hours" | "days";
}

interface WorkflowProcess {
  id: string;
  name: string;
  processType: string;
  steps: WorkflowStep[];
  status: "active" | "draft";
  createdAt: string;
  description?: string;
}

const PROCESS_TYPES = [
  { key: "construction_permit", lo: "ຂໍອະນຸຍາດປຸກສ້າງ", en: "Construction Permit", icon: "construct" as const, color: "#3b82f6" },
  { key: "document_incoming", lo: "ເອກະສານຂາເຂົ້າ", en: "Incoming Document", icon: "mail" as const, color: "#10b981" },
  { key: "document_outgoing", lo: "ເອກະສານຂາອອກ", en: "Outgoing Document", icon: "send" as const, color: "#1a5ae8" },
  { key: "new_registration", lo: "ການອອກທະບຽນໃໝ່", en: "New Registration", icon: "document-text" as const, color: "#f59e0b" },
  { key: "registration_renewal", lo: "ການຕໍ່ທະບຽນ", en: "Registration Renewal", icon: "refresh-circle" as const, color: "#0891b2" },
  { key: "water_connection", lo: "ຂໍເຊື່ອມຕໍ່ນ້ຳປະປາ", en: "Water Connection", icon: "water" as const, color: "#06b6d4" },
  { key: "road_excavation", lo: "ຂໍອະນຸຍາດຂຸດເຈາະຖະໜົນ", en: "Road Excavation Permit", icon: "car" as const, color: "#ef4444" },
  { key: "waste_disposal", lo: "ຂໍອະນຸຍາດກຳຈັດສິ່ງເສດເຫຼືອ", en: "Waste Disposal Permit", icon: "trash" as const, color: "#84cc16" },
  { key: "zoning_change", lo: "ຂໍປ່ຽນແປງເຂດຜັງເມືອງ", en: "Zoning Change Request", icon: "map" as const, color: "#f97316" },
  { key: "building_inspection", lo: "ຂໍກວດກາອາຄານ", en: "Building Inspection", icon: "search" as const, color: "#ec4899" },
  { key: "budget_approval", lo: "ການອະນຸມັດງົບປະມານ", en: "Budget Approval", icon: "cash" as const, color: "#14b8a6" },
  { key: "leave_request", lo: "ການຂໍລາພັກ", en: "Leave Request", icon: "calendar" as const, color: "#a855f7" },
  { key: "procurement", lo: "ການຈັດຊື້ຈັດຈ້າງ", en: "Procurement", icon: "cart" as const, color: "#0ea5e9" },
  { key: "other", lo: "ອື່ນໆ (ກຳນົດເອງ)", en: "Other (Custom)", icon: "settings" as const, color: "#6b7280" },
];

const ACTION_TYPES: { key: StepAction; lo: string; en: string; icon: string; color: string }[] = [
  { key: "approve", lo: "ອະນຸມັດ", en: "Approve", icon: "checkmark-circle", color: PRIMARY },
  { key: "cc", lo: "CC (ສຳເນົາ)", en: "CC (Copy)", icon: "people", color: "#0891b2" },
  { key: "acknowledge", lo: "ຮັບຊາບ", en: "Acknowledge", icon: "eye", color: "#f59e0b" },
];

const STAFF_LIST = [
    { id: "s1", name: "ທ່ານ ສົມພອນ", nameEn: "Mr. Somphon", role: "ຫົວໜ້າພະແນກ", roleEn: "Department Head", dept: "ກະຊວງການເງິນ", deptEn: "Ministry of Finance" },
    { id: "s2", name: "ທ່ານ ບຸນມີ", nameEn: "Mr. Bounmi", role: "ຮອງຫົວໜ້າກົມ", roleEn: "Deputy Director", dept: "ກະຊວງການເງິນ", deptEn: "Ministry of Finance" },
    { id: "s3", name: "ທ່ານ ນາງ ຄຳຫຼ້າ", nameEn: "Mrs. Khamla", role: "ວິຊາການ", roleEn: "Technical Officer", dept: "ກົມປະປາ", deptEn: "Water Authority" },
    { id: "s4", name: "ທ່ານ ວິໄລ", nameEn: "Mr. Vilay", role: "ຫົວໜ້າກົມ", roleEn: "Director General", dept: "ກະຊວງ", deptEn: "Ministry" },
    { id: "s5", name: "ທ່ານ ນາງ ມະນີ", nameEn: "Mrs. Manee", role: "ຫົວໜ້າພາກ", roleEn: "Section Head", dept: "ກົມທາງ", deptEn: "Road Dept" },
    { id: "s6", name: "ທ່ານ ພູທອນ", nameEn: "Mr. Phouthone", role: "ຮອງຫົວໜ້າພະແນກ", roleEn: "Deputy Dept Head", dept: "ກົມຈັດການຂີ້ເຫຍື້ອ", deptEn: "Waste Management" },
    { id: "s7", name: "ທ່ານ ສີສະຫວາດ", nameEn: "Mr. Sisavath", role: "ຫົວໜ້າໜ່ວຍ", roleEn: "Unit Head", dept: "ກະຊວງການເງິນ", deptEn: "Ministry of Finance" },
    { id: "s8", name: "ທ່ານ ນາງ ພອນສີ", nameEn: "Mrs. Phonesy", role: "ນິຕິກຳ", roleEn: "Legal Officer", dept: "ກົມນິຕິກຳ", deptEn: "Legal Dept" },
    { id: "s9", name: "ທ່ານ ຄຳຈັນ ວິໄລຮັກ", nameEn: "Mr. Khamchan Vilairak", role: "ເຈົ້າໜ້າທີ່ຮັບ-ກວດກາເອກະສານ", roleEn: "Document Receiver & Inspector", dept: "ພະແນກ ຍທຂ ນະຄອນຫຼວງ", deptEn: "DPWT Vientiane Capital" },
    { id: "s10", name: "ທ່ານ ບຸນມາ ແສງທໍ", nameEn: "Mr. Bounma Saengtho", role: "ຫົວໜ້າຂະແໜງ ເຄຫາ-ຜັງເມືອງ", roleEn: "Dept Head, Housing-Urban Planning", dept: "ພະແນກ ຍທຂ ນະຄອນຫຼວງ", deptEn: "DPWT Vientiane Capital" },
    { id: "s11", name: "ທ່ານ ຖ້າພອນ ຈັນທາ", nameEn: "Mr. Thaphon Chantha", role: "ວິຊາການ ຄົ້ນຄວ້າ", roleEn: "Research Technical Officer", dept: "ພະແນກ ຍທຂ ນະຄອນຫຼວງ", deptEn: "DPWT Vientiane Capital" },
    { id: "s12", name: "ທ່ານ ແສງພະຈັນ ອ່ອນສາ", nameEn: "Mr. Saengphachan Onsa", role: "ຮອງຫົວໜ້າຂະແໜງ ເຄຫາ-ຜັງເມືອງ", roleEn: "Deputy Dept Head, Housing-Urban Planning", dept: "ພະແນກ ຍທຂ ນະຄອນຫຼວງ", deptEn: "DPWT Vientiane Capital" },
    { id: "s13", name: "ທ່ານ ທອງຄຳ ພຸມມະວົງ", nameEn: "Mr. Thongkham Phoummavong", role: "ຫົວໜ້າ ພະແນກ ຍທຂ", roleEn: "Director, DPWT", dept: "ພະແນກ ຍທຂ ນະຄອນຫຼວງ", deptEn: "DPWT Vientiane Capital" },
  ];

const CONDITION_FIELDS = [
  { key: "amount", lo: "ຈຳນວນເງິນ", en: "Amount" },
  { key: "doc_count", lo: "ຈຳນວນເອກະສານ", en: "Document Count" },
  { key: "priority", lo: "ລະດັບຄວາມສຳຄັນ", en: "Priority Level" },
  { key: "area_size", lo: "ຂະໜາດພື້ນທີ່", en: "Area Size" },
  { key: "building_floors", lo: "ຈຳນວນຊັ້ນ", en: "Number of Floors" },
  { key: "department", lo: "ພະແນກ", en: "Department" },
  { key: "requester_type", lo: "ປະເພດຜູ້ຂໍ", en: "Requester Type" },
];

const CONDITION_OPERATORS = [
  { key: "eq", lo: "ເທົ່າກັບ", en: "Equal to", symbol: "=" },
  { key: "gt", lo: "ຫຼາຍກວ່າ", en: "Greater than", symbol: ">" },
  { key: "lt", lo: "ໜ້ອຍກວ່າ", en: "Less than", symbol: "<" },
  { key: "gte", lo: "ຫຼາຍກວ່າ ຫຼື ເທົ່າກັບ", en: "Greater or equal", symbol: ">=" },
  { key: "lte", lo: "ໜ້ອຍກວ່າ ຫຼື ເທົ່າກັບ", en: "Less or equal", symbol: "<=" },
  { key: "contains", lo: "ມີຄ່າ", en: "Contains", symbol: "~" },
];

const INITIAL_WORKFLOWS: WorkflowProcess[] = [
    {
      id: "wf1",
      name: "ການອະນຸມັດໃບອະນຸຍາດປຸກສ້າງ",
      processType: "construction_permit",
      status: "active",
      createdAt: "2025-12-01",
      description: "ຂັ້ນຕອນການອະນຸມັດໃບອະນຸຍາດປຸກສ້າງ 6 ຂັ້ນຕອນ ຂອງພະແນກ ຍທຂ ນະຄອນຫຼວງ",
      steps: [
        { id: "st1", order: 1, assignee: "s9", assigneeRole: "ເຈົ້າໜ້າທີ່ຮັບ-ກວດກາເອກະສານ", action: "acknowledge", condition: "ຮັບ ແລະ ກວດກາເອກະສານ", conditionEnabled: false, conditionRules: [], conditionLogic: "all", timeLimit: 1, timeLimitUnit: "days" },
        { id: "st2", order: 2, assignee: "s10", assigneeRole: "ຫົວໜ້າຂະແໜງ ເຄຫາ-ຜັງເມືອງ", action: "approve", condition: "ອະນຸມັດ ແລະ ມອບໝາຍວິຊາການ", conditionEnabled: false, conditionRules: [], conditionLogic: "all", timeLimit: 2, timeLimitUnit: "days" },
        { id: "st3", order: 3, assignee: "s11", assigneeRole: "ວິຊາການ ຄົ້ນຄວ້າ", action: "approve", condition: "ຄົ້ນຄວ້າ ແລະ ມີຄຳເຫັນ (OCR ສະແກນ)", conditionEnabled: false, conditionRules: [], conditionLogic: "all", timeLimit: 5, timeLimitUnit: "days" },
        { id: "st4", order: 4, assignee: "s12", assigneeRole: "ຮອງຫົວໜ້າຂະແໜງ ເຄຫາ-ຜັງເມືອງ", action: "approve", condition: "ອະນຸມັດລະດັບຮອງຫົວໜ້າຂະແໜງ", conditionEnabled: false, conditionRules: [], conditionLogic: "all", timeLimit: 2, timeLimitUnit: "days" },
        { id: "st5", order: 5, assignee: "s10", assigneeRole: "ຫົວໜ້າຂະແໜງ ເຄຫາ-ຜັງເມືອງ", action: "approve", condition: "ອະນຸມັດຂັ້ນສຸດທ້າຍ ລະດັບຫົວໜ້າຂະແໜງ", conditionEnabled: false, conditionRules: [], conditionLogic: "all", timeLimit: 2, timeLimitUnit: "days" },
        { id: "st6", order: 6, assignee: "s13", assigneeRole: "ຫົວໜ້າ ພະແນກ ຍທຂ", action: "approve", condition: "ອະນຸມັດ ແລະ ອອກໃບອະນຸຍາດປຸກສ້າງ", conditionEnabled: false, conditionRules: [], conditionLogic: "all", timeLimit: 3, timeLimitUnit: "days" },
      ],
    },
    {
      id: "wf2",
      name: "ເອກະສານຂາເຂົ້າ",
      processType: "document_incoming",
      status: "active",
      createdAt: "2025-12-10",
      description: "ຂັ້ນຕອນການຮັບ ແລະ ກວດສອບເອກະສານຂາເຂົ້າ",
      steps: [
        { id: "st7", order: 1, assignee: "s7", assigneeRole: "ຫົວໜ້າໜ່ວຍ", action: "acknowledge", condition: "ຮັບເອກະສານ", conditionEnabled: false, conditionRules: [], conditionLogic: "all" },
        { id: "st8", order: 2, assignee: "s1", assigneeRole: "ຫົວໜ້າພະແນກ", action: "approve", condition: "", conditionEnabled: false, conditionRules: [], conditionLogic: "all" },
        { id: "st9", order: 3, assignee: "s8", assigneeRole: "ນິຕິກຳ", action: "cc", condition: "", conditionEnabled: false, conditionRules: [], conditionLogic: "all" },
      ],
    },
  ];

interface Props {
  workflows?: WorkflowProcess[];
  setWorkflows?: (wfs: WorkflowProcess[]) => void;
}

export { INITIAL_WORKFLOWS, type WorkflowProcess };

export default function WorkflowApprovalView({ workflows: externalWorkflows, setWorkflows: externalSetWorkflows }: Props) {
  const { language } = useLanguage();
  const { isDark } = useTheme();
  const lo = language === "lo";

  const colors = {
    text: isDark ? "#f9fafb" : "#111827",
    textSecondary: isDark ? "#9ca3af" : "#6b7280",
    textMuted: isDark ? "#6b7280" : "#9ca3af",
    card: isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.85)",
    cardBorder: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
    divider: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)",
    inputBg: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.03)",
    inputBorder: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)",
    modalBg: isDark ? "#1f2937" : "#ffffff",
    chipBg: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
  };

  const [localWorkflows, setLocalWorkflows] = useState<WorkflowProcess[]>(INITIAL_WORKFLOWS);
  const workflows = externalWorkflows || localWorkflows;
  const setWorkflows = externalSetWorkflows || setLocalWorkflows;

  const [showCreate, setShowCreate] = useState(false);
  const [editingWorkflow, setEditingWorkflow] = useState<WorkflowProcess | null>(null);
  const [wfName, setWfName] = useState("");
  const [wfDescription, setWfDescription] = useState("");
  const [wfType, setWfType] = useState("");
  const [wfSteps, setWfSteps] = useState<WorkflowStep[]>([]);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [showStaffPicker, setShowStaffPicker] = useState<number | null>(null);
  const [staffSearchQuery, setStaffSearchQuery] = useState("");
  const [showConditionModal, setShowConditionModal] = useState(false);
  const [conditionStepIdx, setConditionStepIdx] = useState<number | null>(null);
  const [stepCondition, setStepCondition] = useState("");
  const [conditionRules, setConditionRules] = useState<ConditionRule[]>([]);
  const [conditionLogic, setConditionLogic] = useState<"all" | "any">("all");
  const [showFieldPicker, setShowFieldPicker] = useState<number | null>(null);
  const [showOperatorPicker, setShowOperatorPicker] = useState<number | null>(null);
  const [expandedWf, setExpandedWf] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [showTimeLimitModal, setShowTimeLimitModal] = useState<number | null>(null);
  const [timeLimitValue, setTimeLimitValue] = useState("");
  const [timeLimitUnit, setTimeLimitUnit] = useState<"hours" | "days">("days");
  const [filterType, setFilterType] = useState("all");

  const haptic = (style?: Haptics.ImpactFeedbackStyle) => {
    if (Platform.OS !== "web") Haptics.impactAsync(style || Haptics.ImpactFeedbackStyle.Light);
  };

  const genId = () => Date.now().toString() + Math.random().toString(36).substr(2, 9);

  const resetForm = () => {
    setWfName("");
    setWfDescription("");
    setWfType("");
    setWfSteps([]);
    setEditingWorkflow(null);
    setShowTypeDropdown(false);
    setShowStaffPicker(null);
    setStaffSearchQuery("");
  };

  const openCreate = () => {
    resetForm();
    setShowCreate(true);
    haptic();
  };

  const openEdit = (wf: WorkflowProcess) => {
    setEditingWorkflow(wf);
    setWfName(wf.name);
    setWfDescription(wf.description || "");
    setWfType(wf.processType);
    setWfSteps([...wf.steps]);
    setShowCreate(true);
    haptic();
  };

  const addStep = () => {
    haptic();
    const newStep: WorkflowStep = {
      id: genId(),
      order: wfSteps.length + 1,
      assignee: "",
      assigneeRole: "",
      action: "approve",
      condition: "",
      conditionEnabled: false,
      conditionRules: [],
      conditionLogic: "all",
    };
    setWfSteps([...wfSteps, newStep]);
  };

  const removeStep = (idx: number) => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    const updated = wfSteps.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i + 1 }));
    setWfSteps(updated);
  };

  const updateStepAction = (idx: number, action: StepAction) => {
    haptic();
    const updated = [...wfSteps];
    updated[idx] = { ...updated[idx], action };
    setWfSteps(updated);
  };

  const assignStaff = (stepIdx: number, staffId: string) => {
    const staff = STAFF_LIST.find(s => s.id === staffId);
    if (!staff) return;
    haptic();
    const updated = [...wfSteps];
    updated[stepIdx] = { ...updated[stepIdx], assignee: staffId, assigneeRole: "" };
    setWfSteps(updated);
    setShowStaffPicker(null);
    setStaffSearchQuery("");
  };

  const openCondition = (idx: number) => {
    setConditionStepIdx(idx);
    setStepCondition(wfSteps[idx].condition);
    setConditionRules(wfSteps[idx].conditionRules?.length ? [...wfSteps[idx].conditionRules] : []);
    setConditionLogic(wfSteps[idx].conditionLogic || "all");
    setShowConditionModal(true);
    haptic();
  };

  const addConditionRule = () => {
    setConditionRules([...conditionRules, { field: "", operator: "eq", value: "" }]);
    haptic();
  };

  const removeConditionRule = (idx: number) => {
    setConditionRules(conditionRules.filter((_, i) => i !== idx));
    haptic();
  };

  const updateConditionRule = (idx: number, updates: Partial<ConditionRule>) => {
    const updated = [...conditionRules];
    updated[idx] = { ...updated[idx], ...updates };
    setConditionRules(updated);
  };

  const saveCondition = () => {
    if (conditionStepIdx === null) return;
    const validRules = conditionRules.filter(r => r.field && r.operator && r.value.trim());
    const updated = [...wfSteps];
    updated[conditionStepIdx] = {
      ...updated[conditionStepIdx],
      condition: stepCondition.trim(),
      conditionEnabled: validRules.length > 0 || !!stepCondition.trim(),
      conditionRules: validRules,
      conditionLogic: conditionLogic,
    };
    setWfSteps(updated);
    setShowConditionModal(false);
    setConditionStepIdx(null);
    setStepCondition("");
    setConditionRules([]);
  };

  const openTimeLimit = (idx: number) => {
    setShowTimeLimitModal(idx);
    setTimeLimitValue(wfSteps[idx].timeLimit?.toString() || "");
    setTimeLimitUnit(wfSteps[idx].timeLimitUnit || "days");
    haptic();
  };

  const saveTimeLimit = () => {
    if (showTimeLimitModal === null) return;
    const updated = [...wfSteps];
    const val = parseInt(timeLimitValue, 10);
    if (val > 0) {
      updated[showTimeLimitModal] = { ...updated[showTimeLimitModal], timeLimit: val, timeLimitUnit: timeLimitUnit };
    } else {
      updated[showTimeLimitModal] = { ...updated[showTimeLimitModal], timeLimit: undefined, timeLimitUnit: undefined };
    }
    setWfSteps(updated);
    setShowTimeLimitModal(null);
  };

  const moveStep = (fromIdx: number, direction: "up" | "down") => {
    const toIdx = direction === "up" ? fromIdx - 1 : fromIdx + 1;
    if (toIdx < 0 || toIdx >= wfSteps.length) return;
    haptic();
    const updated = [...wfSteps];
    [updated[fromIdx], updated[toIdx]] = [updated[toIdx], updated[fromIdx]];
    setWfSteps(updated.map((s, i) => ({ ...s, order: i + 1 })));
  };

  const duplicateStep = (idx: number) => {
    haptic();
    const step = wfSteps[idx];
    const newStep = { ...step, id: genId(), order: idx + 2, assignee: "", assigneeRole: "" };
    const updated = [...wfSteps];
    updated.splice(idx + 1, 0, newStep);
    setWfSteps(updated.map((s, i) => ({ ...s, order: i + 1 })));
  };

  const saveWorkflow = () => {
    if (!wfName.trim() || !wfType) return;
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    if (editingWorkflow) {
      setWorkflows(workflows.map(wf =>
        wf.id === editingWorkflow.id
          ? { ...wf, name: wfName.trim(), description: wfDescription.trim(), processType: wfType, steps: wfSteps }
          : wf
      ));
    } else {
      const newWf: WorkflowProcess = {
        id: genId(),
        name: wfName.trim(),
        description: wfDescription.trim(),
        processType: wfType,
        steps: wfSteps,
        status: "draft",
        createdAt: new Date().toISOString().split("T")[0],
      };
      setWorkflows([newWf, ...workflows]);
    }
    setShowCreate(false);
    resetForm();
  };

  const deleteWorkflow = (id: string) => {
    haptic(Haptics.ImpactFeedbackStyle.Heavy);
    setWorkflows(workflows.filter(wf => wf.id !== id));
    setShowDeleteConfirm(null);
  };

  const toggleStatus = (id: string) => {
    haptic();
    setWorkflows(workflows.map(wf =>
      wf.id === id ? { ...wf, status: wf.status === "active" ? "draft" : "active" } : wf
    ));
  };

  const getProcessInfo = (key: string) => {
    return PROCESS_TYPES.find(p => p.key === key);
  };

  const getProcessLabel = (key: string) => {
    const pt = getProcessInfo(key);
    return pt ? (lo ? pt.lo : pt.en) : key;
  };

  const getStaffName = (id: string) => {
    const staff = STAFF_LIST.find(s => s.id === id);
    return staff ? (lo ? staff.name : staff.nameEn) : (lo ? "ຍັງບໍ່ມອບໝາຍ" : "Unassigned");
  };

  const getStaffRole = (id: string) => {
    const staff = STAFF_LIST.find(s => s.id === id);
    return staff ? (lo ? staff.role : staff.roleEn) : "";
  };

  const getActionInfo = (action: StepAction) => ACTION_TYPES.find(a => a.key === action) || ACTION_TYPES[0];

  const filteredWorkflows = filterType === "all" ? workflows : workflows.filter(wf => wf.processType === filterType);

  const filteredStaff = staffSearchQuery
    ? STAFF_LIST.filter(s =>
        s.name.includes(staffSearchQuery) ||
        s.nameEn.toLowerCase().includes(staffSearchQuery.toLowerCase()) ||
        s.role.includes(staffSearchQuery) ||
        s.roleEn.toLowerCase().includes(staffSearchQuery.toLowerCase())
      )
    : STAFF_LIST;

  return (
    <View style={st.container}>
      <View style={st.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[st.sectionTitle, { color: colors.text }]}>{lo ? "ຈັດການ Workflow ອະນຸມັດ" : "Approval Workflow Management"}</Text>
          <Text style={[st.sectionSub, { color: colors.textSecondary }]}>{lo ? `${workflows.length} workflow ທັງໝົດ` : `${workflows.length} total workflows`}</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.filterRow} contentContainerStyle={[st.filterRowContent, { flexDirection: "row" }]}>
        <Pressable
          style={[st.filterChip, { backgroundColor: colors.chipBg }, filterType === "all" && { backgroundColor: PRIMARY }]}
          onPress={() => { setFilterType("all"); haptic(); }}
        >
          <Text style={[st.filterChipText, { color: filterType === "all" ? "#fff" : colors.textSecondary }]}>{lo ? "ທັງໝົດ" : "All"}</Text>
        </Pressable>
        {PROCESS_TYPES.slice(0, -1).map(pt => (
          <Pressable
            key={pt.key}
            style={[st.filterChip, { backgroundColor: colors.chipBg }, filterType === pt.key && { backgroundColor: pt.color }]}
            onPress={() => { setFilterType(filterType === pt.key ? "all" : pt.key); haptic(); }}
          >
            <Ionicons name={pt.icon as any} size={14} color={filterType === pt.key ? "#fff" : colors.textMuted} />
            <Text style={[st.filterChipText, { color: filterType === pt.key ? "#fff" : colors.textSecondary }]}>{lo ? pt.lo : pt.en}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Pressable style={({ pressed }) => [st.createBtn, pressed && { opacity: 0.85 }]} onPress={openCreate}>
        <Ionicons name="add-circle" size={20} color="#fff" />
        <Text style={st.createBtnText}>{lo ? "ສ້າງ Workflow Process ໃໝ່" : "Create New Workflow Process"}</Text>
      </Pressable>

      {filteredWorkflows.length === 0 ? (
        <View style={st.emptyState}>
          <Ionicons name="git-network-outline" size={48} color={colors.textMuted} />
          <Text style={[st.emptyText, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີ Workflow" : "No workflows yet"}</Text>
        </View>
      ) : (
        filteredWorkflows.map((wf) => {
          const isExpanded = expandedWf === wf.id;
          const processInfo = getProcessInfo(wf.processType);
          const pColor = processInfo?.color || PRIMARY;
          return (
            <View key={wf.id} style={[st.wfCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <Pressable onPress={() => { setExpandedWf(isExpanded ? null : wf.id); haptic(); }} style={st.wfCardHeader}>
                <View style={[st.wfIcon, { backgroundColor: pColor + "15" }]}>
                  <Ionicons name={(processInfo?.icon || "git-network") as any} size={22} color={pColor} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[st.wfName, { color: colors.text }]} numberOfLines={1}>{wf.name}</Text>
                  <Text style={[st.wfType, { color: colors.textSecondary }]}>{getProcessLabel(wf.processType)}</Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <View style={[st.statusPill, { backgroundColor: wf.status === "active" ? "rgba(16,185,129,0.1)" : "rgba(245,158,11,0.1)" }]}>
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: wf.status === "active" ? "#10b981" : "#f59e0b" }} />
                    <Text style={[st.statusText, { color: wf.status === "active" ? "#10b981" : "#f59e0b" }]}>{wf.status === "active" ? (lo ? "ເປີດໃຊ້" : "Active") : (lo ? "ຮ່າງ" : "Draft")}</Text>
                  </View>
                  <Text style={[st.stepCount, { color: colors.textMuted }]}>{wf.steps.length} {lo ? "ຂັ້ນຕອນ" : "steps"}</Text>
                </View>
                <Ionicons name={isExpanded ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} style={{ marginLeft: 4 }} />
              </Pressable>

              {isExpanded && (
                <View style={[st.wfExpandedContent, { borderTopColor: colors.divider }]}>
                  {wf.description ? (
                    <Text style={[st.wfDescription, { color: colors.textSecondary }]}>{wf.description}</Text>
                  ) : null}

                  {wf.steps.map((step, idx) => {
                    const actionInfo = getActionInfo(step.action);
                    return (
                      <View key={step.id} style={st.stepRowWrap}>
                        <View style={[st.stepRow, { borderColor: colors.divider }]}>
                          <View style={[st.stepNumber, { backgroundColor: actionInfo.color + "15" }]}>
                            <Text style={[st.stepNumberText, { color: actionInfo.color }]}>{step.order}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[st.stepAssignee, { color: colors.text }]}>{getStaffName(step.assignee)}</Text>
                            <Text style={[st.stepRole, { color: colors.textSecondary }]}>{getStaffRole(step.assignee)}</Text>
                            {step.condition ? <Text style={[st.stepCondition, { color: colors.textMuted }]}>{step.condition}</Text> : null}
                            {step.timeLimit ? (
                              <View style={st.timeBadgeInline}>
                                <Ionicons name="time-outline" size={10} color={colors.textMuted} />
                                <Text style={[st.timeBadgeInlineText, { color: colors.textMuted }]}>{step.timeLimit} {step.timeLimitUnit === "hours" ? (lo ? "ຊົ່ວໂມງ" : "hrs") : (lo ? "ມື້" : "days")}</Text>
                              </View>
                            ) : null}
                          </View>
                          <View style={[st.actionBadge, { backgroundColor: actionInfo.color + "12" }]}>
                            <Ionicons name={actionInfo.icon as any} size={12} color={actionInfo.color} />
                            <Text style={[st.actionBadgeText, { color: actionInfo.color }]}>{lo ? actionInfo.lo : actionInfo.en}</Text>
                          </View>
                        </View>
                        {idx < wf.steps.length - 1 && (
                          <View style={st.stepConnectorWrap}>
                            <View style={[st.stepConnectorLine, { backgroundColor: colors.divider }]} />
                            <Ionicons name="arrow-down" size={14} color={colors.textMuted} />
                            <View style={[st.stepConnectorLine, { backgroundColor: colors.divider }]} />
                          </View>
                        )}
                      </View>
                    );
                  })}

                  <View style={[st.wfActions, { borderTopColor: colors.divider }]}>
                    <Pressable style={({ pressed }) => [st.wfActionBtn, { backgroundColor: PRIMARY + "10" }, pressed && { opacity: 0.7 }]} onPress={() => openEdit(wf)}>
                      <Ionicons name="create-outline" size={16} color={PRIMARY} />
                      <Text style={[st.wfActionText, { color: PRIMARY }]}>{lo ? "ແກ້ໄຂ" : "Edit"}</Text>
                    </Pressable>
                    <Pressable style={({ pressed }) => [st.wfActionBtn, { backgroundColor: wf.status === "active" ? "rgba(245,158,11,0.1)" : "rgba(16,185,129,0.1)" }, pressed && { opacity: 0.7 }]} onPress={() => toggleStatus(wf.id)}>
                      <Ionicons name={wf.status === "active" ? "pause-circle" : "play-circle"} size={16} color={wf.status === "active" ? "#f59e0b" : "#10b981"} />
                      <Text style={[st.wfActionText, { color: wf.status === "active" ? "#f59e0b" : "#10b981" }]}>{wf.status === "active" ? (lo ? "ຢຸດໃຊ້" : "Deactivate") : (lo ? "ເປີດໃຊ້" : "Activate")}</Text>
                    </Pressable>
                    <Pressable style={({ pressed }) => [st.wfActionBtn, { backgroundColor: "rgba(239,68,68,0.08)" }, pressed && { opacity: 0.7 }]} onPress={() => setShowDeleteConfirm(wf.id)}>
                      <Ionicons name="trash-outline" size={16} color="#ef4444" />
                      <Text style={[st.wfActionText, { color: "#ef4444" }]}>{lo ? "ລຶບ" : "Delete"}</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          );
        })
      )}

      <Modal visible={showCreate} transparent animationType="slide">
        <View style={st.modalOverlay}>
          <View style={[st.modalContent, { backgroundColor: colors.modalBg }]}>
            <View style={st.modalHeader}>
              <Text style={[st.modalTitle, { color: colors.text }]}>{editingWorkflow ? (lo ? "ແກ້ໄຂ Workflow" : "Edit Workflow") : (lo ? "ສ້າງ Workflow Process ໃໝ່" : "Create New Workflow Process")}</Text>
              <Pressable onPress={() => { setShowCreate(false); resetForm(); }} hitSlop={12}>
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </Pressable>
            </View>

            <ScrollView style={st.modalScroll} showsVerticalScrollIndicator={false}>
              <Text style={[st.fieldLabel, { color: colors.textSecondary }]}>{lo ? "ຊື່ Workflow" : "Workflow Name"}</Text>
              <TextInput
                style={[st.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
                value={wfName}
                onChangeText={setWfName}
                placeholder={lo ? "ຕົວຢ່າງ: ອະນຸມັດໃບອະນຸຍາດກໍ່ສ້າງ" : "e.g. Construction Permit Approval"}
                placeholderTextColor={colors.textMuted}
              />

              <Text style={[st.fieldLabel, { color: colors.textSecondary, marginTop: 14 }]}>{lo ? "ລາຍລະອຽດ" : "Description"}</Text>
              <TextInput
                style={[st.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text, minHeight: 60, textAlignVertical: "top" }]}
                value={wfDescription}
                onChangeText={setWfDescription}
                placeholder={lo ? "ອະທິບາຍຂັ້ນຕອນ..." : "Describe the workflow..."}
                placeholderTextColor={colors.textMuted}
                multiline
              />

              <Text style={[st.fieldLabel, { color: colors.textSecondary, marginTop: 14 }]}>{lo ? "ປະເພດ Process" : "Process Type"}</Text>
              <Pressable
                style={[st.dropdown, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder }]}
                onPress={() => { setShowTypeDropdown(!showTypeDropdown); haptic(); }}
              >
                {wfType ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View style={[st.typeIconSmall, { backgroundColor: (getProcessInfo(wfType)?.color || PRIMARY) + "15" }]}>
                      <Ionicons name={(getProcessInfo(wfType)?.icon || "settings") as any} size={14} color={getProcessInfo(wfType)?.color || PRIMARY} />
                    </View>
                    <Text style={[st.dropdownText, { color: colors.text }]}>{getProcessLabel(wfType)}</Text>
                  </View>
                ) : (
                  <Text style={[st.dropdownText, { color: colors.textMuted }]}>{lo ? "ເລືອກປະເພດ" : "Select process type"}</Text>
                )}
                <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
              </Pressable>
              {showTypeDropdown && (
                <View style={[st.dropdownList, { backgroundColor: colors.modalBg, borderColor: colors.cardBorder }]}>
                  <ScrollView style={{ maxHeight: 300 }} nestedScrollEnabled>
                    {PROCESS_TYPES.map(pt => (
                      <Pressable key={pt.key} style={[st.dropdownItem, wfType === pt.key && { backgroundColor: pt.color + "10" }]} onPress={() => { setWfType(pt.key); setShowTypeDropdown(false); haptic(); }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                          <View style={[st.typeIconSmall, { backgroundColor: pt.color + "15" }]}>
                            <Ionicons name={pt.icon as any} size={14} color={pt.color} />
                          </View>
                          <Text style={[st.dropdownItemText, { color: wfType === pt.key ? pt.color : colors.text }]}>{lo ? pt.lo : pt.en}</Text>
                        </View>
                        {wfType === pt.key && <Ionicons name="checkmark" size={16} color={pt.color} />}
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              )}

              <View style={st.stepsHeader}>
                <View>
                  <Text style={[st.fieldLabel, { color: colors.textSecondary, marginTop: 0, marginBottom: 0 }]}>{lo ? "ຂັ້ນຕອນ Approval" : "Approval Steps"}</Text>
                  <Text style={[st.stepsSubLabel, { color: colors.textMuted }]}>{lo ? `${wfSteps.length} ຂັ້ນຕອນ` : `${wfSteps.length} steps`}</Text>
                </View>
                <Pressable style={({ pressed }) => [st.addStepBtn, pressed && { opacity: 0.8 }]} onPress={addStep}>
                  <Ionicons name="add" size={16} color="#fff" />
                  <Text style={st.addStepBtnText}>{lo ? "ເພີ່ມຂັ້ນຕອນ" : "Add Step"}</Text>
                </Pressable>
              </View>

              {wfSteps.length === 0 ? (
                <View style={[st.emptySteps, { borderColor: colors.cardBorder }]}>
                  <Ionicons name="git-network-outline" size={32} color={colors.textMuted} />
                  <Text style={[st.emptyStepsText, { color: colors.textMuted }]}>{lo ? 'ກົດ "ເພີ່ມຂັ້ນຕອນ" ເພື່ອເລີ່ມສ້າງ' : 'Click "Add Step" to start building'}</Text>
                </View>
              ) : (
                wfSteps.map((step, idx) => {
                  const actionInfo = getActionInfo(step.action);
                  return (
                    <View key={step.id}>
                      <View style={[st.editStepCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                        <View style={st.editStepHeader}>
                          <View style={st.editStepLeft}>
                            <View style={[st.editStepNum, { backgroundColor: actionInfo.color + "15" }]}>
                              <Text style={[st.editStepNumText, { color: actionInfo.color }]}>{idx + 1}</Text>
                            </View>
                            <Text style={[st.editStepTitle, { color: colors.text }]}>{lo ? `ຂັ້ນຕອນ ${idx + 1}` : `Step ${idx + 1}`}</Text>
                          </View>
                          <View style={st.editStepActions}>
                            <Pressable onPress={() => moveStep(idx, "up")} disabled={idx === 0} style={{ opacity: idx === 0 ? 0.3 : 1 }} hitSlop={8}>
                              <Ionicons name="arrow-up" size={18} color={colors.textMuted} />
                            </Pressable>
                            <Pressable onPress={() => moveStep(idx, "down")} disabled={idx === wfSteps.length - 1} style={{ opacity: idx === wfSteps.length - 1 ? 0.3 : 1 }} hitSlop={8}>
                              <Ionicons name="arrow-down" size={18} color={colors.textMuted} />
                            </Pressable>
                            <Pressable onPress={() => duplicateStep(idx)} hitSlop={8}>
                              <Ionicons name="copy-outline" size={18} color={colors.textMuted} />
                            </Pressable>
                            <Pressable onPress={() => removeStep(idx)} hitSlop={8}>
                              <Ionicons name="trash-outline" size={18} color="#ef4444" />
                            </Pressable>
                          </View>
                        </View>

                        <Text style={[st.stepFieldLabel, { color: colors.textMuted }]}>{lo ? "ມອບໝາຍໃຫ້" : "Assign to"}</Text>
                        <Pressable
                          style={[st.dropdown, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, marginBottom: 10 }]}
                          onPress={() => { setShowStaffPicker(showStaffPicker === idx ? null : idx); setStaffSearchQuery(""); haptic(); }}
                        >
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                            {step.assignee ? (
                              <View style={[st.staffAvatar, { backgroundColor: PRIMARY + "15" }]}>
                                <Text style={[st.staffAvatarText, { color: PRIMARY }]}>{getStaffName(step.assignee).charAt(0)}</Text>
                              </View>
                            ) : null}
                            <View>
                              <Text style={[st.dropdownText, { color: step.assignee ? colors.text : colors.textMuted }]}>
                                {step.assignee ? getStaffName(step.assignee) : (lo ? "ເລືອກພະນັກງານ" : "Select staff")}
                              </Text>
                              {step.assignee ? <Text style={[st.staffRoleText, { color: colors.textSecondary }]}>{getStaffRole(step.assignee)}</Text> : null}
                            </View>
                          </View>
                          <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
                        </Pressable>
                        {showStaffPicker === idx && (
                          <View style={[st.staffList, { backgroundColor: colors.modalBg, borderColor: colors.cardBorder }]}>
                            <View style={{ paddingHorizontal: 10, paddingTop: 8, paddingBottom: 4 }}>
                              <TextInput
                                style={[st.searchInput, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
                                value={staffSearchQuery}
                                onChangeText={setStaffSearchQuery}
                                placeholder={lo ? "ຄົ້ນຫາພະນັກງານ..." : "Search staff..."}
                                placeholderTextColor={colors.textMuted}
                              />
                            </View>
                            <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled>
                              {filteredStaff.map(staff => (
                                <Pressable key={staff.id} style={[st.staffItem, step.assignee === staff.id && { backgroundColor: PRIMARY + "08" }]} onPress={() => assignStaff(idx, staff.id)}>
                                  <View style={[st.staffAvatar, { backgroundColor: PRIMARY + "15" }]}>
                                    <Text style={[st.staffAvatarText, { color: PRIMARY }]}>{(lo ? staff.name : staff.nameEn).charAt(0)}</Text>
                                  </View>
                                  <View style={{ flex: 1 }}>
                                    <Text style={[st.staffItemName, { color: colors.text }]}>{lo ? staff.name : staff.nameEn}</Text>
                                    <Text style={[st.staffItemRole, { color: colors.textSecondary }]}>{lo ? staff.role : staff.roleEn}</Text>
                                    <Text style={[st.staffItemDept, { color: colors.textMuted }]}>{lo ? staff.dept : staff.deptEn}</Text>
                                  </View>
                                  {step.assignee === staff.id && <Ionicons name="checkmark-circle" size={18} color={PRIMARY} />}
                                </Pressable>
                              ))}
                            </ScrollView>
                          </View>
                        )}

                        <Text style={[st.stepFieldLabel, { color: colors.textMuted }]}>{lo ? "ປະເພດການກະທຳ" : "Action Type"}</Text>
                        <View style={st.actionToggle}>
                          {ACTION_TYPES.map(at => (
                            <Pressable
                              key={at.key}
                              style={[st.actionToggleBtn, { backgroundColor: colors.chipBg }, step.action === at.key && { backgroundColor: at.color }]}
                              onPress={() => updateStepAction(idx, at.key)}
                            >
                              <Ionicons name={at.icon as any} size={14} color={step.action === at.key ? "#fff" : colors.textMuted} />
                              <Text style={[st.actionToggleText, { color: step.action === at.key ? "#fff" : colors.textMuted }]}>{lo ? at.lo : at.en}</Text>
                            </Pressable>
                          ))}
                        </View>

                        <View style={st.stepExtras}>
                          <Pressable style={[st.extraBtn, { borderColor: colors.cardBorder }]} onPress={() => openCondition(idx)}>
                            <Ionicons name="git-branch-outline" size={15} color={step.conditionEnabled || step.condition ? PRIMARY : colors.textMuted} />
                            <Text style={[st.extraBtnText, { color: step.conditionEnabled || step.condition ? PRIMARY : colors.textMuted }]}>
                              {step.condition || (lo ? "ເງື່ອນໄຂ" : "Condition")}
                            </Text>
                          </Pressable>
                          <Pressable style={[st.extraBtn, { borderColor: colors.cardBorder }]} onPress={() => openTimeLimit(idx)}>
                            <Ionicons name="time-outline" size={15} color={step.timeLimit ? "#f59e0b" : colors.textMuted} />
                            <Text style={[st.extraBtnText, { color: step.timeLimit ? "#f59e0b" : colors.textMuted }]}>
                              {step.timeLimit ? `${step.timeLimit} ${step.timeLimitUnit === "hours" ? (lo ? "ຊມ" : "hrs") : (lo ? "ມື້" : "days")}` : (lo ? "ກຳນົດເວລາ" : "Time limit")}
                            </Text>
                          </Pressable>
                        </View>
                      </View>

                      {idx < wfSteps.length - 1 && (
                        <View style={st.editStepConnector}>
                          <View style={[st.connectorLine, { backgroundColor: colors.divider }]} />
                          <Ionicons name="arrow-down" size={16} color={colors.textMuted} />
                          <View style={[st.connectorLine, { backgroundColor: colors.divider }]} />
                        </View>
                      )}
                    </View>
                  );
                })
              )}

              <View style={{ height: 100 }} />
            </ScrollView>

            <View style={[st.modalFooter, { borderTopColor: colors.divider }]}>
              <Pressable style={[st.cancelBtn, { borderColor: colors.cardBorder }]} onPress={() => { setShowCreate(false); resetForm(); }}>
                <Text style={[st.cancelBtnText, { color: colors.textSecondary }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable
                style={[st.saveBtn, { opacity: (!wfName.trim() || !wfType) ? 0.5 : 1 }]}
                onPress={saveWorkflow}
                disabled={!wfName.trim() || !wfType}
              >
                <Ionicons name="checkmark" size={18} color="#fff" />
                <Text style={st.saveBtnText}>{editingWorkflow ? (lo ? "ບັນທຶກ" : "Save") : (lo ? "ສ້າງ" : "Create")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showConditionModal} transparent animationType="fade">
        <View style={st.modalOverlay}>
          <View style={[st.conditionModal, { backgroundColor: colors.modalBg }]}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <Text style={[st.modalTitle, { color: colors.text }]}>{lo ? "ກຳນົດເງື່ອນໄຂ" : "Set Condition"}</Text>
              <Pressable onPress={() => { setShowConditionModal(false); setStepCondition(""); setConditionRules([]); }} hitSlop={12}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 400 }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
              <Text style={[st.condFieldLabel, { color: colors.textSecondary }]}>{lo ? "ຄຳອະທິບາຍເງື່ອນໄຂ" : "Condition Description"}</Text>
              <TextInput
                style={[st.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text }]}
                value={stepCondition}
                onChangeText={setStepCondition}
                placeholder={lo ? "ຕົວຢ່າງ: ເອກະສານຄົບຖ້ວນ" : "e.g. All documents complete"}
                placeholderTextColor={colors.textMuted}
              />

              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 18, marginBottom: 10 }}>
                <Text style={[st.condFieldLabel, { color: colors.textSecondary, marginBottom: 0 }]}>{lo ? "ກົດລະບຽບ (Condition Rules)" : "Condition Rules"}</Text>
                <Pressable style={[st.addRuleBtn, { backgroundColor: PRIMARY + "10" }]} onPress={addConditionRule}>
                  <Ionicons name="add" size={14} color={PRIMARY} />
                  <Text style={[st.addRuleBtnText, { color: PRIMARY }]}>{lo ? "ເພີ່ມ" : "Add"}</Text>
                </Pressable>
              </View>

              {conditionRules.length > 0 && (
                <View style={[st.logicToggle, { borderColor: colors.cardBorder }]}>
                  <Text style={[st.logicLabel, { color: colors.textSecondary }]}>{lo ? "ເງື່ອນໄຂ:" : "Logic:"}</Text>
                  <Pressable
                    style={[st.logicBtn, { backgroundColor: colors.chipBg }, conditionLogic === "all" && { backgroundColor: PRIMARY }]}
                    onPress={() => { setConditionLogic("all"); haptic(); }}
                  >
                    <Text style={[st.logicBtnText, { color: conditionLogic === "all" ? "#fff" : colors.textMuted }]}>AND</Text>
                  </Pressable>
                  <Pressable
                    style={[st.logicBtn, { backgroundColor: colors.chipBg }, conditionLogic === "any" && { backgroundColor: "#f59e0b" }]}
                    onPress={() => { setConditionLogic("any"); haptic(); }}
                  >
                    <Text style={[st.logicBtnText, { color: conditionLogic === "any" ? "#fff" : colors.textMuted }]}>OR</Text>
                  </Pressable>
                </View>
              )}

              {conditionRules.map((rule, rIdx) => (
                <View key={rIdx} style={[st.ruleCard, { backgroundColor: colors.inputBg, borderColor: colors.cardBorder }]}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <Text style={[st.ruleLabel, { color: colors.textSecondary }]}>{lo ? `ກົດ ${rIdx + 1}` : `Rule ${rIdx + 1}`}</Text>
                    <Pressable onPress={() => removeConditionRule(rIdx)} hitSlop={8}>
                      <Ionicons name="close-circle" size={18} color="#ef4444" />
                    </Pressable>
                  </View>

                  <Pressable
                    style={[st.ruleDropdown, { borderColor: colors.inputBorder }]}
                    onPress={() => { setShowFieldPicker(showFieldPicker === rIdx ? null : rIdx); setShowOperatorPicker(null); haptic(); }}
                  >
                    <Text style={[st.ruleDropdownText, { color: rule.field ? colors.text : colors.textMuted }]}>
                      {rule.field ? (CONDITION_FIELDS.find(f => f.key === rule.field)?.[lo ? "lo" : "en"] || rule.field) : (lo ? "ເລືອກ Field" : "Select Field")}
                    </Text>
                    <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
                  </Pressable>
                  {showFieldPicker === rIdx && (
                    <View style={[st.rulePickerList, { backgroundColor: colors.modalBg, borderColor: colors.cardBorder }]}>
                      {CONDITION_FIELDS.map(f => (
                        <Pressable key={f.key} style={st.rulePickerItem} onPress={() => { updateConditionRule(rIdx, { field: f.key }); setShowFieldPicker(null); haptic(); }}>
                          <Text style={[st.rulePickerItemText, { color: rule.field === f.key ? PRIMARY : colors.text }]}>{lo ? f.lo : f.en}</Text>
                        </Pressable>
                      ))}
                    </View>
                  )}

                  <Pressable
                    style={[st.ruleDropdown, { borderColor: colors.inputBorder, marginTop: 6 }]}
                    onPress={() => { setShowOperatorPicker(showOperatorPicker === rIdx ? null : rIdx); setShowFieldPicker(null); haptic(); }}
                  >
                    <Text style={[st.ruleDropdownText, { color: rule.operator ? colors.text : colors.textMuted }]}>
                      {CONDITION_OPERATORS.find(o => o.key === rule.operator)?.[lo ? "lo" : "en"] || (lo ? "ເລືອກ Operator" : "Select Operator")}
                    </Text>
                    <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
                  </Pressable>
                  {showOperatorPicker === rIdx && (
                    <View style={[st.rulePickerList, { backgroundColor: colors.modalBg, borderColor: colors.cardBorder }]}>
                      {CONDITION_OPERATORS.map(o => (
                        <Pressable key={o.key} style={st.rulePickerItem} onPress={() => { updateConditionRule(rIdx, { operator: o.key }); setShowOperatorPicker(null); haptic(); }}>
                          <Text style={[st.rulePickerItemText, { color: rule.operator === o.key ? PRIMARY : colors.text }]}>{o.symbol} {lo ? o.lo : o.en}</Text>
                        </Pressable>
                      ))}
                    </View>
                  )}

                  <TextInput
                    style={[st.ruleValueInput, { backgroundColor: colors.modalBg, borderColor: colors.inputBorder, color: colors.text, marginTop: 6 }]}
                    value={rule.value}
                    onChangeText={(v) => updateConditionRule(rIdx, { value: v })}
                    placeholder={lo ? "ຄ່າ..." : "Value..."}
                    placeholderTextColor={colors.textMuted}
                  />

                  {rIdx < conditionRules.length - 1 && (
                    <View style={st.ruleLogicDivider}>
                      <View style={[st.ruleLogicLine, { backgroundColor: colors.divider }]} />
                      <View style={[st.ruleLogicPill, { backgroundColor: conditionLogic === "all" ? PRIMARY + "15" : "#f59e0b15" }]}>
                        <Text style={{ fontSize: 10, fontWeight: "700" as const, color: conditionLogic === "all" ? PRIMARY : "#f59e0b" }}>{conditionLogic === "all" ? "AND" : "OR"}</Text>
                      </View>
                      <View style={[st.ruleLogicLine, { backgroundColor: colors.divider }]} />
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>

            <View style={st.conditionBtns}>
              <Pressable style={[st.cancelBtn, { borderColor: colors.cardBorder, flex: 1 }]} onPress={() => { setShowConditionModal(false); setStepCondition(""); setConditionRules([]); }}>
                <Text style={[st.cancelBtnText, { color: colors.textSecondary }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable style={[st.saveBtn, { flex: 1 }]} onPress={saveCondition}>
                <Text style={st.saveBtnText}>{lo ? "ບັນທຶກ" : "Save"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showTimeLimitModal !== null} transparent animationType="fade">
        <View style={st.modalOverlay}>
          <View style={[st.conditionModal, { backgroundColor: colors.modalBg }]}>
            <Text style={[st.modalTitle, { color: colors.text, marginBottom: 12 }]}>{lo ? "ກຳນົດເວລາ" : "Set Time Limit"}</Text>
            <Text style={[st.condFieldLabel, { color: colors.textSecondary }]}>{lo ? "ໄລຍະເວລາ" : "Duration"}</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                style={[st.input, { backgroundColor: colors.inputBg, borderColor: colors.inputBorder, color: colors.text, flex: 1 }]}
                value={timeLimitValue}
                onChangeText={setTimeLimitValue}
                placeholder={lo ? "ຈຳນວນ" : "Number"}
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
              />
              <View style={[st.unitToggle, { borderColor: colors.cardBorder }]}>
                <Pressable
                  style={[st.unitBtn, timeLimitUnit === "hours" && { backgroundColor: PRIMARY }]}
                  onPress={() => { setTimeLimitUnit("hours"); haptic(); }}
                >
                  <Text style={[st.unitBtnText, { color: timeLimitUnit === "hours" ? "#fff" : colors.textMuted }]}>{lo ? "ຊມ" : "Hours"}</Text>
                </Pressable>
                <Pressable
                  style={[st.unitBtn, timeLimitUnit === "days" && { backgroundColor: PRIMARY }]}
                  onPress={() => { setTimeLimitUnit("days"); haptic(); }}
                >
                  <Text style={[st.unitBtnText, { color: timeLimitUnit === "days" ? "#fff" : colors.textMuted }]}>{lo ? "ມື້" : "Days"}</Text>
                </Pressable>
              </View>
            </View>
            <View style={st.conditionBtns}>
              <Pressable style={[st.cancelBtn, { borderColor: colors.cardBorder, flex: 1 }]} onPress={() => setShowTimeLimitModal(null)}>
                <Text style={[st.cancelBtnText, { color: colors.textSecondary }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable style={[st.saveBtn, { flex: 1 }]} onPress={saveTimeLimit}>
                <Text style={st.saveBtnText}>{lo ? "ບັນທຶກ" : "Save"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showDeleteConfirm !== null} transparent animationType="fade">
        <View style={st.modalOverlay}>
          <View style={[st.conditionModal, { backgroundColor: colors.modalBg }]}>
            <Ionicons name="warning" size={40} color="#ef4444" style={{ alignSelf: "center", marginBottom: 12 }} />
            <Text style={[st.modalTitle, { color: colors.text, textAlign: "center" }]}>{lo ? "ຢືນຢັນການລຶບ" : "Confirm Delete"}</Text>
            <Text style={[st.deleteDesc, { color: colors.textSecondary }]}>{lo ? "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບ Workflow ນີ້?" : "Are you sure you want to delete this workflow?"}</Text>
            <View style={st.conditionBtns}>
              <Pressable style={[st.cancelBtn, { borderColor: colors.cardBorder, flex: 1 }]} onPress={() => setShowDeleteConfirm(null)}>
                <Text style={[st.cancelBtnText, { color: colors.textSecondary }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable style={[st.deleteConfirmBtn, { flex: 1 }]} onPress={() => showDeleteConfirm && deleteWorkflow(showDeleteConfirm)}>
                <Ionicons name="trash" size={16} color="#fff" />
                <Text style={st.saveBtnText}>{lo ? "ລຶບ" : "Delete"}</Text>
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
  headerRow: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: "700" },
  sectionSub: { fontSize: 12, marginTop: 2 },
  filterRow: { marginBottom: 12, maxHeight: 36 },
  filterRowContent: { gap: 6, paddingRight: 20 },
  filterChip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: "rgba(0,0,0,0.04)" },
  filterChipText: { fontSize: 11, fontWeight: "600" },
  createBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: PRIMARY, paddingVertical: 13, borderRadius: 14, marginBottom: 16 },
  createBtnText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  emptyState: { alignItems: "center", paddingVertical: 40, gap: 12 },
  emptyText: { fontSize: 14 },
  wfCard: { borderRadius: 14, borderWidth: 1, marginBottom: 12, overflow: "hidden" },
  wfCardHeader: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  wfIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  wfName: { fontSize: 14, fontWeight: "700" },
  wfType: { fontSize: 11, marginTop: 2 },
  wfDescription: { fontSize: 12, lineHeight: 18, marginBottom: 12 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  statusText: { fontSize: 10, fontWeight: "600" },
  stepCount: { fontSize: 10 },
  wfExpandedContent: { borderTopWidth: 1, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 },
  stepRowWrap: { marginBottom: 2 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  stepNumber: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  stepNumberText: { fontSize: 12, fontWeight: "700" },
  stepAssignee: { fontSize: 13, fontWeight: "600" },
  stepRole: { fontSize: 11, marginTop: 1 },
  stepCondition: { fontSize: 10, marginTop: 3, fontStyle: "italic" as const },
  timeBadgeInline: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 3 },
  timeBadgeInlineText: { fontSize: 10 },
  actionBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  actionBadgeText: { fontSize: 10, fontWeight: "600" },
  stepConnectorWrap: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 2, paddingLeft: 14 },
  stepConnectorLine: { height: 1, width: 20 },
  wfActions: { flexDirection: "row", gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(0,0,0,0.04)" },
  wfActionBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, flex: 1, justifyContent: "center" },
  wfActionText: { fontSize: 11, fontWeight: "600" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "92%", minHeight: "70%" },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 },
  modalTitle: { fontSize: 18, fontWeight: "700" },
  modalScroll: { paddingHorizontal: 20, flex: 1 },
  fieldLabel: { fontSize: 13, fontWeight: "600", marginBottom: 6 },
  stepsSubLabel: { fontSize: 11, marginTop: 2 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  dropdown: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  dropdownText: { fontSize: 14 },
  dropdownList: { borderWidth: 1, borderRadius: 12, marginTop: 4, overflow: "hidden" },
  dropdownItem: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 11 },
  dropdownItemText: { fontSize: 13 },
  typeIconSmall: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  stepsHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 20, marginBottom: 12 },
  addStepBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: PRIMARY, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  addStepBtnText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  emptySteps: { borderWidth: 1, borderStyle: "dashed" as const, borderRadius: 14, alignItems: "center", paddingVertical: 30, gap: 8 },
  emptyStepsText: { fontSize: 12 },
  editStepCard: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 4 },
  editStepHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  editStepLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  editStepNum: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  editStepNumText: { fontSize: 12, fontWeight: "700" },
  editStepTitle: { fontSize: 14, fontWeight: "600" },
  editStepActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepFieldLabel: { fontSize: 11, fontWeight: "600", marginBottom: 4, marginTop: 6 },
  staffAvatar: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  staffAvatarText: { fontSize: 12, fontWeight: "700" },
  staffRoleText: { fontSize: 10, marginTop: 1 },
  staffList: { borderWidth: 1, borderRadius: 12, marginBottom: 8, overflow: "hidden" },
  staffItem: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  staffItemName: { fontSize: 13, fontWeight: "600" },
  staffItemRole: { fontSize: 11 },
  staffItemDept: { fontSize: 10, marginTop: 1 },
  searchInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13 },
  actionToggle: { flexDirection: "row", gap: 6, marginBottom: 10 },
  actionToggleBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 9, borderRadius: 10, backgroundColor: "rgba(0,0,0,0.04)" },
  actionToggleText: { fontSize: 11, fontWeight: "600" },
  stepExtras: { flexDirection: "row", gap: 8 },
  extraBtn: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, borderStyle: "dashed" as const, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  extraBtnText: { fontSize: 11, flex: 1 },
  editStepConnector: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 2 },
  connectorLine: { height: 1, flex: 1 },
  modalFooter: { flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingVertical: 14, borderTopWidth: 1 },
  cancelBtn: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 12, borderWidth: 1 },
  cancelBtnText: { fontSize: 14, fontWeight: "600" },
  saveBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: PRIMARY, paddingVertical: 12, borderRadius: 12 },
  saveBtnText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  conditionModal: { marginHorizontal: 20, borderRadius: 20, padding: 20, maxHeight: "80%" },
  condFieldLabel: { fontSize: 12, fontWeight: "600", marginBottom: 6 },
  addRuleBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  addRuleBtnText: { fontSize: 11, fontWeight: "600" },
  logicToggle: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  logicLabel: { fontSize: 12, fontWeight: "600", marginRight: 4 },
  logicBtn: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 8, backgroundColor: "rgba(0,0,0,0.04)" },
  logicBtnText: { fontSize: 11, fontWeight: "700" },
  ruleCard: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 8 },
  ruleLabel: { fontSize: 11, fontWeight: "600" },
  ruleDropdown: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  ruleDropdownText: { fontSize: 12 },
  rulePickerList: { borderWidth: 1, borderRadius: 8, marginTop: 4, overflow: "hidden" },
  rulePickerItem: { paddingHorizontal: 10, paddingVertical: 8 },
  rulePickerItemText: { fontSize: 12 },
  ruleValueInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12 },
  ruleLogicDivider: { flexDirection: "row", alignItems: "center", marginVertical: 4, gap: 6 },
  ruleLogicLine: { height: 1, flex: 1 },
  ruleLogicPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  unitToggle: { flexDirection: "row", borderWidth: 1, borderRadius: 12, overflow: "hidden" },
  unitBtn: { paddingHorizontal: 16, paddingVertical: 12 },
  unitBtnText: { fontSize: 13, fontWeight: "600" },
  conditionBtns: { flexDirection: "row", gap: 10, marginTop: 16 },
  deleteDesc: { fontSize: 13, textAlign: "center" as const, marginTop: 4, marginBottom: 8 },
  deleteConfirmBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: "#ef4444", paddingVertical: 12, borderRadius: 12 },
});

import React, { useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Switch,
  Modal,
  TextInput,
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

export interface ServiceItem {
  id: string;
  name: { lo: string; en: string };
  audience: "citizen" | "company" | "staff" | "dealer";
}

export interface FeatureFlag {
  id: string;
  name: { lo: string; en: string };
  enabled: boolean;
}

export interface WorkflowRule {
  id: string;
  name: { lo: string; en: string };
  value: string;
}

export interface ModuleClient {
  lvis: boolean;
  publicwork: boolean;
}

export interface EnhancedModule {
  id: string;
  name: { lo: string; en: string };
  desc: { lo: string; en: string };
  icon: string;
  color: string;
  enabled: boolean;
  clients: ModuleClient;
  groupId: string;
  system: "mts" | "lvis";
  services: ServiceItem[];
  featureFlags: FeatureFlag[];
  workflowRules: WorkflowRule[];
}

export interface ModuleGroup {
  id: string;
  name: { lo: string; en: string };
  dept: { lo: string; en: string };
  icon: string;
  color: string;
  system: "mts" | "lvis";
}

export const MODULE_GROUPS: ModuleGroup[] = [
  { id: "construction", system: "mts", name: { lo: "ບໍລິການດ້ານກໍ່ສ້າງ ແລະ ອາຄານ", en: "Construction & Building Services" }, dept: { lo: "ກະຊວງການເງິນ", en: "Ministry of Finance" }, icon: "construct", color: "#f59e0b" },
  { id: "water", system: "mts", name: { lo: "ບໍລິການດ້ານນ້ຳປະປາ", en: "Water Utility Services" }, dept: { lo: "ກົມປະປາ", en: "Dept. of Water Supply" }, icon: "water", color: "#3b82f6" },
  { id: "waste", system: "mts", name: { lo: "ບໍລິການດ້ານຂີ້ເຫຍື້ອ ແລະ ສິ່ງແວດລ້ອມ", en: "Waste & Environment Services" }, dept: { lo: "ກົມຈັດການຂີ້ເຫຍື້ອ / ສິ່ງແວດລ້ອມເມືອງ", en: "Waste Management / Urban Environment" }, icon: "leaf", color: "#10b981" },
  { id: "road", system: "mts", name: { lo: "ບໍລິການດ້ານຖະໜົນ ແລະ ພື້ນຖານໂຄງລ່າງ", en: "Road & Infrastructure Services" }, dept: { lo: "ກົມທາງ / ພື້ນຖານໂຄງລ່າງ", en: "Dept. of Roads / Infrastructure" }, icon: "car", color: "#0891b2" },
  { id: "project", system: "mts", name: { lo: "ບໍລິການສຳລັບບໍລິສັດ/ຜູ້ພັດທະນາໂຄງການ", en: "Project Development Services" }, dept: { lo: "ສຳລັບບໍລິສັດ ແລະ ຜູ້ພັດທະນາ", en: "For Companies & Developers" }, icon: "business", color: "#ec4899" },
  { id: "pw_payment", system: "mts", name: { lo: "ບໍລິການຊຳລະເງິນກາງ", en: "Central Payment Services" }, dept: { lo: "ລະບົບຊຳລະເງິນຂ້າມໂມດູນ", en: "Cross-Module Payment System" }, icon: "card", color: "#f59e0b" },
  { id: "complaint", system: "mts", name: { lo: "ບໍລິການແຈ້ງເຫດ/ຮ້ອງທຸກກາງ", en: "Public Complaint Center" }, dept: { lo: "ສູນຮັບແຈ້ງບັນຫາ ແລະ ຮ້ອງທຸກ", en: "Central Issue & Complaint Center" }, icon: "megaphone", color: "#ef4444" },
  { id: "consultant", system: "mts", name: { lo: "ບໍລິການທີ່ປຶກສາ", en: "Consulting Services" }, dept: { lo: "ກົມໂຍທາທິການ / ກົມຜັງເມືອງ / ກົມທາງ", en: "MTS Revenue Dept / Urban Planning / Roads" }, icon: "school", color: "#0891b2" },
  { id: "vehicle_reg", system: "lvis", name: { lo: "ລົດ & ທະບຽນ", en: "Vehicle & Registration" }, dept: { lo: "ກົມຂົນສົ່ງທາງບົກ", en: "Dept. of Land Transport" }, icon: "car-sport", color: "#3b82f6" },
  { id: "driver_license", system: "lvis", name: { lo: "ໃບຂັບຂີ່", en: "Driver's License" }, dept: { lo: "ກົມຂົນສົ່ງທາງບົກ", en: "Dept. of Land Transport" }, icon: "card", color: "#10b981" },
  { id: "inspection_fee", system: "lvis", name: { lo: "ກວດກາ & ຄ່າທຳນຽມ", en: "Inspection & Fees" }, dept: { lo: "ພະແນກກວດກາຍານພາຫະນະ", en: "Vehicle Inspection Division" }, icon: "clipboard", color: "#f59e0b" },
  { id: "buy_sell", system: "lvis", name: { lo: "ຊື້–ຂາຍ & ເອກະສານ", en: "Buy-Sell & Documents" }, dept: { lo: "ການຊື້ຂາຍ ແລະ ເອກະສານລົດ", en: "Vehicle Trading & Documentation" }, icon: "swap-horizontal", color: "#ec4899" },
  { id: "vehicle_service", system: "lvis", name: { lo: "ບໍລິການລົດ", en: "Vehicle Services" }, dept: { lo: "ປະກັນໄພ, ສ້ອມແປງ, ຊ່ວຍເຫຼືອ", en: "Insurance, Repair, Roadside Assistance" }, icon: "build", color: "#0891b2" },
  { id: "incident_report", system: "lvis", name: { lo: "ແຈ້ງເຫດ & ລາຍງານ", en: "Incident & Reports" }, dept: { lo: "ແຈ້ງອຸບັດເຫດ ແລະ ລົດຫາຍ", en: "Accidents & Stolen Vehicles" }, icon: "warning", color: "#ef4444" },
  { id: "appointment", system: "lvis", name: { lo: "ການນັດໝາຍ", en: "Appointments" }, dept: { lo: "ຈອງຄິວກວດກາ ແລະ ສອບ", en: "Booking Inspection & Testing" }, icon: "calendar", color: "#06b6d4" },
  { id: "lvis_payment", system: "lvis", name: { lo: "Payment Center", en: "Payment Center" }, dept: { lo: "ຊຳລະຄ່າທຸກບໍລິການ", en: "Pay All Services" }, icon: "wallet", color: "#f59e0b" },
  { id: "my_garage", system: "lvis", name: { lo: "My Garage", en: "My Garage" }, dept: { lo: "ລົດຂອງຂ້ອຍ, ໃບຂັບຂີ່, ເອກະສານ", en: "My Vehicles, License, Digital Docs" }, icon: "home", color: "#1a5ae8" },
];

export const INITIAL_ENHANCED_MODULES: EnhancedModule[] = [
  {
    id: "construction_permit", groupId: "construction", system: "mts",
    name: { lo: "ໃບອະນຸຍາດປຸກສ້າງ", en: "Construction Permit" },
    desc: { lo: "ຂໍອະນຸຍາດປຸກສ້າງ, ດັດແປງ, ລື້ຖອນອາຄານ", en: "Building, modification, and demolition permits" },
    icon: "document-text", color: "#f59e0b", enabled: true,
    clients: { lvis: true, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍອະນຸຍາດປຸກສ້າງອາຄານ", en: "Building construction permit" }, audience: "citizen" },
      { id: "s2", name: { lo: "ຂໍອະນຸຍາດດັດແປງ/ຕໍ່ເຕີມ", en: "Modification/extension permit" }, audience: "citizen" },
      { id: "s3", name: { lo: "ຂໍລື້ຖອນອາຄານ", en: "Building demolition request" }, audience: "citizen" },
      { id: "s4", name: { lo: "ກວດສອບສະຖານະຄຳຮ້ອງ", en: "Check application status" }, audience: "citizen" },
      { id: "s5", name: { lo: "ຈັດການໂຄງການກໍ່ສ້າງ", en: "Manage construction projects" }, audience: "company" },
      { id: "s6", name: { lo: "ຍື່ນແບບແຜນກໍ່ສ້າງ", en: "Submit building plans" }, audience: "company" },
      { id: "s7", name: { lo: "ອະນຸມັດ ແລະ ກວດກາ", en: "Approve and inspect" }, audience: "staff" },
    ],
    featureFlags: [
      { id: "auto_assign", name: { lo: "ມອບໝາຍອັດຕະໂນມັດ", en: "Auto-assign reviewer" }, enabled: true },
      { id: "digital_cert", name: { lo: "ໃບຢັ້ງຢືນດິຈິຕອນ", en: "Digital certificate" }, enabled: false },
    ],
    workflowRules: [
      { id: "max_review_days", name: { lo: "ມື້ກວດສອບສູງສຸດ", en: "Max review days" }, value: "14" },
      { id: "processing_days", name: { lo: "ມື້ດຳເນີນການ", en: "Processing days" }, value: "7" },
    ],
  },
  {
    id: "building_inspection", groupId: "construction", system: "mts",
    name: { lo: "ກວດກາອາຄານ", en: "Building Inspection" },
    desc: { lo: "ກວດສອບວິສະວະກຳ, ກວດກາດ້ານຄວາມປອດໄພ, ສຸລະສາດ", en: "Engineering inspection, safety checks, sanitation" },
    icon: "shield-checkmark", color: "#f59e0b", enabled: true,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍກວດກາອາຄານ", en: "Request building inspection" }, audience: "citizen" },
      { id: "s2", name: { lo: "ລາຍງານຄວາມຜິດປົກກະຕິ", en: "Report structural issues" }, audience: "citizen" },
      { id: "s3", name: { lo: "ດຳເນີນການກວດກາ", en: "Perform inspections" }, audience: "staff" },
    ],
    featureFlags: [
      { id: "photo_required", name: { lo: "ບັງຄັບແນບຮູບ", en: "Photo required" }, enabled: true },
    ],
    workflowRules: [
      { id: "inspection_days", name: { lo: "ມື້ກວດກາ", en: "Inspection days" }, value: "5" },
    ],
  },
  {
    id: "designer_license", groupId: "construction", system: "mts",
    name: { lo: "ໃບອະນຸຍາດອອກແບບ", en: "Designer License" },
    desc: { lo: "ອອກໃບອະນຸຍາດສຳລັບຜູ້ອອກແບບ/ວິສະວະກອນ", en: "License issuance for designers/engineers" },
    icon: "pencil", color: "#f59e0b", enabled: true,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍໃບອະນຸຍາດອອກແບບ", en: "Apply for designer license" }, audience: "citizen" },
      { id: "s2", name: { lo: "ຕໍ່ໃບອະນຸຍາດ", en: "Renew license" }, audience: "citizen" },
      { id: "s3", name: { lo: "ອະນຸມັດໃບອະນຸຍາດ", en: "Approve licenses" }, audience: "staff" },
    ],
    featureFlags: [
      { id: "digital_license", name: { lo: "ໃບອະນຸຍາດດິຈິຕອນ", en: "Digital license" }, enabled: true },
    ],
    workflowRules: [
      { id: "review_days", name: { lo: "ມື້ກວດສອບ", en: "Review days" }, value: "10" },
    ],
  },
  {
    id: "water_utility", groupId: "water", system: "mts",
    name: { lo: "ນ້ຳປະປາ", en: "Water Utility" },
    desc: { lo: "ຂໍນ້ຳປະປາ, ຊຳລະຄ່ານ້ຳ, ແຈ້ງບັນຫາ", en: "Water supply, billing, issue reporting" },
    icon: "water", color: "#3b82f6", enabled: true,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍເຊື່ອມນ້ຳປະປາ", en: "Request water connection" }, audience: "citizen" },
      { id: "s2", name: { lo: "ຊຳລະຄ່ານ້ຳປະປາ", en: "Pay water bill" }, audience: "citizen" },
      { id: "s3", name: { lo: "ແຈ້ງນ້ຳບໍ່ໄຫຼ / ທໍ່ແຕກ", en: "Report water outage / pipe burst" }, audience: "citizen" },
      { id: "s4", name: { lo: "ກວດສອບມິເຕີ / ຈັດການລູກຄ້າ", en: "Manage meters / customers" }, audience: "staff" },
    ],
    featureFlags: [
      { id: "online_payment", name: { lo: "ຊຳລະອອນລາຍ", en: "Online payment" }, enabled: true },
      { id: "auto_billing", name: { lo: "ຄິດໄລ່ອັດຕະໂນມັດ", en: "Auto billing" }, enabled: true },
    ],
    workflowRules: [
      { id: "connection_days", name: { lo: "ມື້ເຊື່ອມຕໍ່", en: "Connection days" }, value: "7" },
    ],
  },
  {
    id: "water_quality", groupId: "water", system: "mts",
    name: { lo: "ຄຸນນະພາບນ້ຳ", en: "Water Quality" },
    desc: { lo: "ກວດສອບຄຸນນະພາບນ້ຳ, ລາຍງານ", en: "Water quality testing and reporting" },
    icon: "flask", color: "#3b82f6", enabled: true,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍກວດສອບຄຸນນະພາບນ້ຳ", en: "Request water quality test" }, audience: "citizen" },
      { id: "s2", name: { lo: "ເບິ່ງຜົນກວດສອບ", en: "View test results" }, audience: "citizen" },
      { id: "s3", name: { lo: "ດຳເນີນການກວດສອບ", en: "Perform quality tests" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [
      { id: "test_days", name: { lo: "ມື້ກວດສອບ", en: "Testing days" }, value: "3" },
    ],
  },
  {
    id: "garbage_collection", groupId: "waste", system: "mts",
    name: { lo: "ເກັບຂີ້ເຫຍື້ອ", en: "Garbage Collection" },
    desc: { lo: "ເກັບຂີ້ເຫຍື້ອ, ຊຳລະຄ່າ, ແຈ້ງບັນຫາ", en: "Waste collection, billing, complaints" },
    icon: "trash", color: "#10b981", enabled: true,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ສະໝັກບໍລິການເກັບຂີ້ເຫຍື້ອ", en: "Subscribe to collection service" }, audience: "citizen" },
      { id: "s2", name: { lo: "ຊຳລະຄ່າບໍລິການ", en: "Pay service fee" }, audience: "citizen" },
      { id: "s3", name: { lo: "ແຈ້ງບັນຫາ / ຂໍເກັບພິເສດ", en: "Report issue / request special pickup" }, audience: "citizen" },
      { id: "s4", name: { lo: "ຈັດການເສັ້ນທາງເກັບ", en: "Manage collection routes" }, audience: "staff" },
    ],
    featureFlags: [
      { id: "special_pickup", name: { lo: "ບໍລິການເກັບພິເສດ", en: "Special pickup service" }, enabled: true },
    ],
    workflowRules: [],
  },
  {
    id: "environmental_report", groupId: "waste", system: "mts",
    name: { lo: "ລາຍງານສິ່ງແວດລ້ອມ", en: "Environmental Report" },
    desc: { lo: "ແຈ້ງບັນຫາສິ່ງແວດລ້ອມ, ມົນລະພິດ", en: "Report environmental issues, pollution" },
    icon: "earth", color: "#10b981", enabled: false,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ແຈ້ງບັນຫາສິ່ງແວດລ້ອມ", en: "Report environmental issue" }, audience: "citizen" },
      { id: "s2", name: { lo: "ຕິດຕາມສະຖານະ", en: "Track status" }, audience: "citizen" },
      { id: "s3", name: { lo: "ດຳເນີນການ", en: "Process reports" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "road_permit", groupId: "road", system: "mts",
    name: { lo: "ໃບອະນຸຍາດຖະໜົນ", en: "Road Permit" },
    desc: { lo: "ຂໍອະນຸຍາດໃຊ້ທາງ, ຂຸດຖະໜົນ, ວາງທໍ່", en: "Road usage, excavation, pipe laying permits" },
    icon: "map", color: "#0891b2", enabled: true,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍອະນຸຍາດຂຸດຖະໜົນ", en: "Road excavation permit" }, audience: "citizen" },
      { id: "s2", name: { lo: "ຂໍອະນຸຍາດວາງທໍ່/ສາຍ", en: "Pipe/cable laying permit" }, audience: "company" },
      { id: "s3", name: { lo: "ອະນຸມັດ ແລະ ຕິດຕາມ", en: "Approve and monitor" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [
      { id: "permit_days", name: { lo: "ມື້ອະນຸມັດ", en: "Approval days" }, value: "10" },
    ],
  },
  {
    id: "road_maintenance", groupId: "road", system: "mts",
    name: { lo: "ສ້ອມແປງຖະໜົນ", en: "Road Maintenance" },
    desc: { lo: "ແຈ້ງຖະໜົນເປ່ເພ, ສ້ອມແປງ, ບຳລຸງຮັກສາ", en: "Report damage, repairs, maintenance" },
    icon: "hammer", color: "#0891b2", enabled: true,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ແຈ້ງຖະໜົນເປ່ເພ", en: "Report road damage" }, audience: "citizen" },
      { id: "s2", name: { lo: "ຕິດຕາມການສ້ອມແປງ", en: "Track repair progress" }, audience: "citizen" },
      { id: "s3", name: { lo: "ຈັດການການສ້ອມແປງ", en: "Manage repairs" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "project_registration", groupId: "project", system: "mts",
    name: { lo: "ລົງທະບຽນໂຄງການ", en: "Project Registration" },
    desc: { lo: "ລົງທະບຽນໂຄງການພັດທະນາ, ຕິດຕາມ", en: "Register development projects, track progress" },
    icon: "folder-open", color: "#ec4899", enabled: true,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ລົງທະບຽນໂຄງການໃໝ່", en: "Register new project" }, audience: "company" },
      { id: "s2", name: { lo: "ອັບເດດຄວາມຄືບໜ້າ", en: "Update progress" }, audience: "company" },
      { id: "s3", name: { lo: "ກວດສອບ ແລະ ອະນຸມັດ", en: "Review and approve" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [
      { id: "review_days", name: { lo: "ມື້ກວດສອບ", en: "Review days" }, value: "14" },
    ],
  },
  {
    id: "pw_payment_module", groupId: "pw_payment", system: "mts",
    name: { lo: "ຊຳລະເງິນກາງ", en: "Central Payment" },
    desc: { lo: "ຊຳລະຄ່າບໍລິການທັງໝົດ, ປະຫວັດການຊຳລະ", en: "Pay all service fees, payment history" },
    icon: "card", color: "#f59e0b", enabled: true,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຊຳລະຄ່າບໍລິການ", en: "Pay service fees" }, audience: "citizen" },
      { id: "s2", name: { lo: "ເບິ່ງປະຫວັດການຊຳລະ", en: "View payment history" }, audience: "citizen" },
      { id: "s3", name: { lo: "ຈັດການການຊຳລະ", en: "Manage payments" }, audience: "staff" },
    ],
    featureFlags: [
      { id: "qr_payment", name: { lo: "ຊຳລະຜ່ານ QR", en: "QR payment" }, enabled: true },
    ],
    workflowRules: [],
  },
  {
    id: "complaint_center", groupId: "complaint", system: "mts",
    name: { lo: "ສູນຮ້ອງທຸກ", en: "Complaint Center" },
    desc: { lo: "ແຈ້ງບັນຫາ, ຮ້ອງທຸກ, ຕິດຕາມສະຖານະ", en: "Report issues, complaints, track status" },
    icon: "chatbubble-ellipses", color: "#ef4444", enabled: true,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ແຈ້ງບັນຫາ/ຮ້ອງທຸກ", en: "File complaint" }, audience: "citizen" },
      { id: "s2", name: { lo: "ຕິດຕາມສະຖານະ", en: "Track status" }, audience: "citizen" },
      { id: "s3", name: { lo: "ຈັດການ ແລະ ຕອບກັບ", en: "Manage and respond" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [
      { id: "response_days", name: { lo: "ມື້ຕອບກັບ", en: "Response days" }, value: "3" },
    ],
  },
  {
    id: "consulting_construction", groupId: "consultant", system: "mts",
    name: { lo: "ທີ່ປຶກສາກໍ່ສ້າງ", en: "Construction Consulting" },
    desc: { lo: "ບໍລິການທີ່ປຶກສາດ້ານກໍ່ສ້າງ", en: "Construction consulting services" },
    icon: "school", color: "#0891b2", enabled: true,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍຄຳປຶກສາ", en: "Request consultation" }, audience: "citizen" },
      { id: "s2", name: { lo: "ໃຫ້ຄຳປຶກສາ", en: "Provide consultation" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "consulting_design", groupId: "consultant", system: "mts",
    name: { lo: "ທີ່ປຶກສາອອກແບບ/ສະຖາປັດ", en: "Design/Architecture Consulting" },
    desc: { lo: "ບໍລິການທີ່ປຶກສາດ້ານການອອກແບບ ແລະ ສະຖາປັດຕະຍະກຳ", en: "Design and architecture consulting services" },
    icon: "color-palette", color: "#0891b2", enabled: true,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍຄຳປຶກສາການອອກແບບ", en: "Request design consultation" }, audience: "citizen" },
      { id: "s2", name: { lo: "ໃຫ້ຄຳປຶກສາ", en: "Provide consultation" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "consulting_structural", groupId: "consultant", system: "mts",
    name: { lo: "ທີ່ປຶກສາວິສະວະກຳໂຄງສ້າງ", en: "Structural Engineering Consulting" },
    desc: { lo: "ບໍລິການທີ່ປຶກສາດ້ານວິສະວະກຳໂຄງສ້າງ", en: "Structural engineering consulting services" },
    icon: "layers", color: "#0891b2", enabled: false,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍຄຳປຶກສາ", en: "Request consultation" }, audience: "citizen" },
      { id: "s2", name: { lo: "ໃຫ້ຄຳປຶກສາ", en: "Provide consultation" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "consulting_environmental", groupId: "consultant", system: "mts",
    name: { lo: "ທີ່ປຶກສາຜົນກະທົບສິ່ງແວດລ້ອມ", en: "Environmental Impact Consulting" },
    desc: { lo: "ບໍລິການທີ່ປຶກສາດ້ານຜົນກະທົບສິ່ງແວດລ້ອມ", en: "Environmental impact consulting services" },
    icon: "leaf", color: "#0891b2", enabled: false,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍການປະເມີນ", en: "Request assessment" }, audience: "company" },
      { id: "s2", name: { lo: "ດຳເນີນການປະເມີນ", en: "Conduct assessment" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "consulting_road", groupId: "consultant", system: "mts",
    name: { lo: "ທີ່ປຶກສາຖະໜົນ/ພື້ນຖານໂຄງລ່າງ", en: "Road/Infrastructure Consulting" },
    desc: { lo: "ບໍລິການທີ່ປຶກສາດ້ານຖະໜົນ ແລະ ພື້ນຖານໂຄງລ່າງ", en: "Road and infrastructure consulting services" },
    icon: "git-merge", color: "#0891b2", enabled: false,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍຄຳປຶກສາ", en: "Request consultation" }, audience: "company" },
      { id: "s2", name: { lo: "ໃຫ້ຄຳປຶກສາ", en: "Provide consultation" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "consulting_survey", groupId: "consultant", system: "mts",
    name: { lo: "ທີ່ປຶກສາສຳຫຼວດ/ແຜນທີ່", en: "Survey/Mapping Consulting" },
    desc: { lo: "ບໍລິການທີ່ປຶກສາດ້ານການສຳຫຼວດ ແລະ ແຜນທີ່", en: "Survey and mapping consulting services" },
    icon: "navigate", color: "#0891b2", enabled: false,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍການສຳຫຼວດ", en: "Request survey" }, audience: "company" },
      { id: "s2", name: { lo: "ດຳເນີນການສຳຫຼວດ", en: "Conduct survey" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "consulting_water", groupId: "consultant", system: "mts",
    name: { lo: "ທີ່ປຶກສານ້ຳປະປາ/ລະບາຍນ້ຳ", en: "Water Supply/Drainage Consulting" },
    desc: { lo: "ບໍລິການທີ່ປຶກສາດ້ານນ້ຳປະປາ ແລະ ລະບາຍນ້ຳ", en: "Water supply and drainage consulting services" },
    icon: "water", color: "#0891b2", enabled: false,
    clients: { lvis: false, publicwork: true },
    services: [
      { id: "s1", name: { lo: "ຂໍຄຳປຶກສາ", en: "Request consultation" }, audience: "company" },
      { id: "s2", name: { lo: "ໃຫ້ຄຳປຶກສາ", en: "Provide consultation" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_reg_renew", groupId: "vehicle_reg", system: "lvis",
    name: { lo: "ຕໍ່ທະບຽນອັດ", en: "Registration Renewal" },
    desc: { lo: "ຕໍ່ທະບຽນອັດປະຈຳປີ", en: "Annual vehicle registration renewal" },
    icon: "refresh", color: "#3b82f6", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຕໍ່ທະບຽນລົດ", en: "Renew registration" }, audience: "citizen" },
      { id: "s2", name: { lo: "ກວດສອບສະຖານະ", en: "Check renewal status" }, audience: "citizen" },
      { id: "s3", name: { lo: "ຊຳລະຄ່າຕໍ່ທະບຽນ", en: "Pay renewal fees" }, audience: "citizen" },
      { id: "s4", name: { lo: "ອະນຸມັດການຕໍ່ທະບຽນ", en: "Approve renewals" }, audience: "staff" },
    ],
    featureFlags: [
      { id: "auto_reminder", name: { lo: "ແຈ້ງເຕືອນອັດຕະໂນມັດ", en: "Auto reminder" }, enabled: true },
    ],
    workflowRules: [
      { id: "renewal_window", name: { lo: "ໄລຍະຕໍ່ທະບຽນ (ມື້)", en: "Renewal window (days)" }, value: "30" },
    ],
  },
  {
    id: "lvis_new_plate", groupId: "vehicle_reg", system: "lvis",
    name: { lo: "ອອກປ້າຍໃໝ່", en: "New License Plate" },
    desc: { lo: "ຂໍອອກປ້າຍທະບຽນໃໝ່ ທີ່ ທົດແທນ", en: "Request new or replacement license plates" },
    icon: "pricetag", color: "#3b82f6", enabled: false,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຂໍປ້າຍທະບຽນໃໝ່", en: "Request new plate" }, audience: "citizen" },
      { id: "s2", name: { lo: "ຂໍເລກສວຍ/ເລກມຸງຄຸນ", en: "Request special/lucky number" }, audience: "citizen" },
      { id: "s3", name: { lo: "ຈັດການປ້າຍ", en: "Manage plates" }, audience: "staff" },
    ],
    featureFlags: [
      { id: "lucky_number", name: { lo: "ລະບົບເລກສວຍ/ປະມູນ", en: "Lucky number auction" }, enabled: true },
    ],
    workflowRules: [
      { id: "process_days", name: { lo: "ມື້ດຳເນີນການ", en: "Processing days" }, value: "7" },
    ],
  },
  {
    id: "lvis_reg_status", groupId: "vehicle_reg", system: "lvis",
    name: { lo: "ກວດສອບສຖານະທະບຽນ", en: "Check Registration Status" },
    desc: { lo: "ກວດສອບສຖານະທະບຽນລົດ", en: "Check vehicle registration status" },
    icon: "search", color: "#3b82f6", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ກວດສອບສະຖານະ", en: "Check status" }, audience: "citizen" },
      { id: "s2", name: { lo: "ກວດສອບປະຫວັດ", en: "View history" }, audience: "citizen" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_new_license", groupId: "driver_license", system: "lvis",
    name: { lo: "ຂໍໃບຂັບຂີ່ໃໝ່", en: "New Driver's License" },
    desc: { lo: "ສະໝັກ ແລະ ສອບເສັງໃບຂັບຂີ່ໃໝ່", en: "Apply and test for new driver's license" },
    icon: "card", color: "#10b981", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຂໍໃບຂັບຂີ່ໃໝ່", en: "Apply for new license" }, audience: "citizen" },
      { id: "s2", name: { lo: "ສອບເສັງ", en: "Take test" }, audience: "citizen" },
      { id: "s3", name: { lo: "ອະນຸມັດ", en: "Approve" }, audience: "staff" },
    ],
    featureFlags: [
      { id: "digital_license", name: { lo: "ໃບຂັບຂີ່ດິຈິຕອນ", en: "Digital license" }, enabled: true },
    ],
    workflowRules: [
      { id: "test_validity_days", name: { lo: "ອາຍຸການສອບ (ມື້)", en: "Test validity (days)" }, value: "30" },
    ],
  },
  {
    id: "lvis_renew_license", groupId: "driver_license", system: "lvis",
    name: { lo: "ຕໍ່ອາຍຸ", en: "License Renewal" },
    desc: { lo: "ຕໍ່ອາຍຸໃບຂັບຂີ່ທີ່ໝົດອາຍຸ", en: "Renew expired driver's license" },
    icon: "refresh-circle", color: "#10b981", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຕໍ່ໃບຂັບຂີ່", en: "Renew license" }, audience: "citizen" },
      { id: "s2", name: { lo: "ຊຳລະຄ່າທຳນຽມ", en: "Pay fees" }, audience: "citizen" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_change_type", groupId: "driver_license", system: "lvis",
    name: { lo: "ປ່ຽນປະເພດ", en: "Change License Type" },
    desc: { lo: "ປ່ຽນປະເພດໃບຂັບຂີ່", en: "Change driver's license category" },
    icon: "swap-horizontal", color: "#10b981", enabled: false,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຂໍປ່ຽນປະເພດ", en: "Request type change" }, audience: "citizen" },
      { id: "s2", name: { lo: "ສອບເສັງເພີ່ມ", en: "Additional test" }, audience: "citizen" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_check_points", groupId: "driver_license", system: "lvis",
    name: { lo: "ກວດສອບຄະແນນ", en: "Check Points" },
    desc: { lo: "ກວດສອບຄະແນນໃບຂັບຂີ່", en: "Check driver's license demerit points" },
    icon: "analytics", color: "#10b981", enabled: false,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ກວດຄະແນນ", en: "Check points" }, audience: "citizen" },
      { id: "s2", name: { lo: "ປະຫວັດການຫັກຄະແນນ", en: "Point history" }, audience: "citizen" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_annual_inspect", groupId: "inspection_fee", system: "lvis",
    name: { lo: "ກວດກາປະຈຳປີ", en: "Annual Inspection" },
    desc: { lo: "ກວດກາສະພາບລົດປະຈຳປີ", en: "Annual vehicle condition inspection" },
    icon: "checkmark-done-circle", color: "#f59e0b", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ນັດກວດກາລົດ", en: "Book inspection" }, audience: "citizen" },
      { id: "s2", name: { lo: "ກວດສອບຜົນກວດ", en: "View results" }, audience: "citizen" },
      { id: "s3", name: { lo: "ດຳເນີນການກວດກາ", en: "Perform inspection" }, audience: "staff" },
    ],
    featureFlags: [
      { id: "emission_test", name: { lo: "ກວດປ່ອຍອາຍ", en: "Emission test" }, enabled: true },
    ],
    workflowRules: [],
  },
  {
    id: "lvis_pay_fines", groupId: "inspection_fee", system: "lvis",
    name: { lo: "ຊຳລະຄ່າປັບ", en: "Pay Fines" },
    desc: { lo: "ຊຳລະຄ່າປັບ ແລະ ກວດສອບໃບສັ່ງ", en: "Pay fines and check violation notices" },
    icon: "wallet", color: "#f59e0b", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຊຳລະຄ່າປັບ", en: "Pay fines" }, audience: "citizen" },
      { id: "s2", name: { lo: "ກວດສອບໃບສັ່ງ", en: "Check notices" }, audience: "citizen" },
    ],
    featureFlags: [
      { id: "qr_payment", name: { lo: "ຊຳລະ QR", en: "QR payment" }, enabled: true },
    ],
    workflowRules: [],
  },
  {
    id: "lvis_outstanding", groupId: "inspection_fee", system: "lvis",
    name: { lo: "ກວດສອບຄ່າຄ້າງຊຳລະ", en: "Check Outstanding Fees" },
    desc: { lo: "ກວດສອບຄ່າທຳນຽມທີ່ຄ້າງຊຳລະ", en: "Check outstanding fees and dues" },
    icon: "alert-circle", color: "#f59e0b", enabled: false,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ກວດຄ່າຄ້າງ", en: "Check outstanding" }, audience: "citizen" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_auction", groupId: "buy_sell", system: "lvis",
    name: { lo: "ປະມູນຂາຍ", en: "Vehicle Auction" },
    desc: { lo: "ປະມູນຂາຍລົດ ທີ່ ປ້າຍທະບຽນ", en: "Auction vehicles and license plates" },
    icon: "trending-up", color: "#ec4899", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ປະກາດຂາຍລົດ", en: "List vehicle" }, audience: "citizen" },
      { id: "s2", name: { lo: "ເຂົ້າຮ່ວມປະມູນ", en: "Join auction" }, audience: "citizen" },
      { id: "s3", name: { lo: "ກວດສອບ ແລະ ອະນຸມັດ", en: "Verify and approve" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_history_check", groupId: "buy_sell", system: "lvis",
    name: { lo: "ກວດປະຫວັດລົດ", en: "Vehicle History Check" },
    desc: { lo: "ກວດປະຫວັດປະທິບັດການຂອງລົດ ແລະ ເອນແນ", en: "Check vehicle ownership and accident history" },
    icon: "document-text", color: "#ec4899", enabled: false,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ກວດປະຫວັດ", en: "Check history" }, audience: "citizen" },
    ],
    featureFlags: [
      { id: "identity_verify", name: { lo: "ຢືນຢັນຕົວຕົນ", en: "Identity verification" }, enabled: true },
    ],
    workflowRules: [],
  },
  {
    id: "lvis_doc_copy", groupId: "buy_sell", system: "lvis",
    name: { lo: "ຂໍເອກະສານສຳເນົາ", en: "Request Document Copy" },
    desc: { lo: "ຂໍເອກະສານສຳເນົາທຸກປະເພດ", en: "Request copies of all document types" },
    icon: "copy", color: "#ec4899", enabled: false,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຂໍເອກະສານ", en: "Request document" }, audience: "citizen" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_insurance", groupId: "vehicle_service", system: "lvis",
    name: { lo: "ປະກັນໄພ", en: "Insurance" },
    desc: { lo: "ຊື້ປະກັນໄພ ແລະ ຕໍ່ປະກັນໄພລົດ", en: "Buy and renew vehicle insurance" },
    icon: "shield-checkmark", color: "#f97316", enabled: false,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຊື້ປະກັນໄພ", en: "Buy insurance" }, audience: "citizen" },
      { id: "s2", name: { lo: "ຕໍ່ປະກັນໄພ", en: "Renew insurance" }, audience: "citizen" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_repair", groupId: "vehicle_service", system: "lvis",
    name: { lo: "ບໍລິການສ້ອມ", en: "Repair Services" },
    desc: { lo: "ຄົ້ນຫາສູນສ້ອມແປງ ແລະ ນັດໝາຍບໍລິການ", en: "Find repair centers and book services" },
    icon: "build", color: "#f97316", enabled: false,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຄົ້ນຫາສູນສ້ອມ", en: "Find repair center" }, audience: "citizen" },
      { id: "s2", name: { lo: "ນັດໝາຍ", en: "Book appointment" }, audience: "citizen" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_roadside", groupId: "vehicle_service", system: "lvis",
    name: { lo: "ບໍລິການຊ່ວຍເຫຼືອ", en: "Roadside Assistance" },
    desc: { lo: "ແຈ້ງຂໍລາກລົດ ແລະ ບໍລິການສຸກເສີນ", en: "Request towing and emergency roadside help" },
    icon: "call", color: "#f97316", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຂໍຄວາມຊ່ວຍເຫຼືອ", en: "Request assistance" }, audience: "citizen" },
      { id: "s2", name: { lo: "ແຈ້ງລາກລົດ", en: "Request tow" }, audience: "citizen" },
    ],
    featureFlags: [
      { id: "roadside_assist", name: { lo: "ຊ່ວຍເຫຼືອຂ້າງທາງ", en: "Roadside assistance" }, enabled: true },
    ],
    workflowRules: [],
  },
  {
    id: "lvis_accident", groupId: "incident_report", system: "lvis",
    name: { lo: "ແຈ້ງອຸບັດເຫດ", en: "Report Accident" },
    desc: { lo: "ແຈ້ງອຸບັດເຫດ ແລະ ບັນທຶກຂໍ້ມູນ", en: "Report accidents and record details" },
    icon: "warning", color: "#ef4444", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ແຈ້ງອຸບັດເຫດ", en: "Report accident" }, audience: "citizen" },
      { id: "s2", name: { lo: "ດຳເນີນການ", en: "Process report" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_theft", groupId: "incident_report", system: "lvis",
    name: { lo: "ແຈ້ງລັກທາຍ", en: "Report Theft" },
    desc: { lo: "ແຈ້ງລົດຖືກລັກ ແລະ ຕິດຕາມ", en: "Report stolen vehicle and track" },
    icon: "alert-circle", color: "#ef4444", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ແຈ້ງລົດຖືກລັກ", en: "Report stolen vehicle" }, audience: "citizen" },
      { id: "s2", name: { lo: "ດຳເນີນການ", en: "Process report" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_track_incident", groupId: "incident_report", system: "lvis",
    name: { lo: "ຕິດຕາມສະຖານະ", en: "Track Status" },
    desc: { lo: "ຕິດຕາມສະຖານະການແຈ້ງເຫດ", en: "Track incident report status" },
    icon: "navigate", color: "#ef4444", enabled: false,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຕິດຕາມສະຖານະ", en: "Track status" }, audience: "citizen" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_book_inspect", groupId: "appointment", system: "lvis",
    name: { lo: "ຈອງຄິວກວດກາ", en: "Book Inspection" },
    desc: { lo: "ຈອງຄິວກວດກາລົດລ່ວງໜ້າ", en: "Book vehicle inspection in advance" },
    icon: "calendar", color: "#06b6d4", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຈອງຄິວກວດກາ", en: "Book inspection" }, audience: "citizen" },
      { id: "s2", name: { lo: "ຈັດການຄິວ", en: "Manage queue" }, audience: "staff" },
    ],
    featureFlags: [],
    workflowRules: [
      { id: "max_daily_slots", name: { lo: "ຈຳນວນຄິວຕໍ່ມື້", en: "Max daily slots" }, value: "50" },
    ],
  },
  {
    id: "lvis_book_test", groupId: "appointment", system: "lvis",
    name: { lo: "ຈອງຄິວສອບ", en: "Book Test" },
    desc: { lo: "ຈອງຄິວສອບເສັງໃບຂັບຂີ່", en: "Book driver's license test appointment" },
    icon: "create", color: "#06b6d4", enabled: false,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຈອງຄິວສອບ", en: "Book test" }, audience: "citizen" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_track_queue", groupId: "appointment", system: "lvis",
    name: { lo: "ຕິດຕາມຄິວ", en: "Track Queue" },
    desc: { lo: "ຕິດຕາມລຳດັບຄິວ ແລະ ເວລານັດ", en: "Track queue position and appointment time" },
    icon: "time", color: "#06b6d4", enabled: false,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຕິດຕາມຄິວ", en: "Track queue" }, audience: "citizen" },
    ],
    featureFlags: [],
    workflowRules: [],
  },
  {
    id: "lvis_payment", groupId: "lvis_payment", system: "lvis",
    name: { lo: "Payment Center", en: "Payment Center" },
    desc: { lo: "ຊຳລະຄ່າທຸກບໍລິການ L-VIS", en: "Pay all L-VIS service fees" },
    icon: "wallet", color: "#f59e0b", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ຊຳລະຄ່າບໍລິການ", en: "Pay service fees" }, audience: "citizen" },
      { id: "s2", name: { lo: "ເບິ່ງໃບບິນ", en: "View invoices" }, audience: "citizen" },
      { id: "s3", name: { lo: "ຈັດການການຊຳລະ", en: "Manage payments" }, audience: "staff" },
    ],
    featureFlags: [
      { id: "qr_payment", name: { lo: "ຊຳລະ QR", en: "QR payment" }, enabled: true },
    ],
    workflowRules: [],
  },
  {
    id: "lvis_garage", groupId: "my_garage", system: "lvis",
    name: { lo: "My Garage", en: "My Garage" },
    desc: { lo: "ລົດຂອງຂ້ອຍ, ໃບຂັບຂີ່, ເອກະສານດິຈິຕອນ", en: "My vehicles, license, digital documents" },
    icon: "home", color: "#1a5ae8", enabled: true,
    clients: { lvis: true, publicwork: false },
    services: [
      { id: "s1", name: { lo: "ເບິ່ງລົດຂອງຂ້ອຍ", en: "View my vehicles" }, audience: "citizen" },
      { id: "s2", name: { lo: "ເບິ່ງໃບຂັບຂີ່", en: "View license" }, audience: "citizen" },
      { id: "s3", name: { lo: "ເບິ່ງເອກະສານ", en: "View documents" }, audience: "citizen" },
    ],
    featureFlags: [
      { id: "digital_docs", name: { lo: "ເອກະສານດິຈິຕອນ", en: "Digital documents" }, enabled: true },
    ],
    workflowRules: [],
  },
];

const AUDIENCE_CONFIG: Record<string, { lo: string; en: string; icon: string; color: string }> = {
  citizen: { lo: "ຜູ້ໃຊ້ທົ່ວໄປ", en: "General Users", icon: "people", color: "#3b82f6" },
  company: { lo: "ບໍລິສັດ", en: "Companies", icon: "business", color: "#ec4899" },
  staff: { lo: "ພະນັກງານລັດ", en: "Gov. Staff", icon: "shield", color: "#10b981" },
  dealer: { lo: "ຜູ້ຈຳໜ່າຍລົດ", en: "Dealers", icon: "storefront", color: "#f59e0b" },
};

interface ModuleManagementViewProps {
  modules: EnhancedModule[];
  setModules: React.Dispatch<React.SetStateAction<EnhancedModule[]>>;
  userRole: "superadmin" | "admin";
}

export function ModuleManagementView({ modules, setModules, userRole }: ModuleManagementViewProps) {
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const lo = language === "lo";
  const isSuperadmin = userRole === "superadmin";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";
  const modalBg = isDark ? "#1a1d35" : "#fff";

  const [search, setSearch] = useState("");
  const [settingsModule, setSettingsModule] = useState<EnhancedModule | null>(null);
  const [settingsTab, setSettingsTab] = useState<"services" | "flags" | "workflow">("services");

  const haptic = (style: any = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== "web") Haptics.impactAsync(style);
  };

  const toggleEnabled = (id: string) => {
    haptic();
    setModules(prev => prev.map(m => {
      if (m.id !== id) return m;
      const newEnabled = !m.enabled;
      return { ...m, enabled: newEnabled, clients: newEnabled ? m.clients : { lvis: false, publicwork: false } };
    }));
  };

  const toggleClient = (moduleId: string, client: "lvis" | "publicwork") => {
    haptic();
    setModules(prev => prev.map(m => {
      if (m.id !== moduleId) return m;
      const newClients = { ...m.clients, [client]: !m.clients[client] };
      const anyEnabled = newClients.lvis || newClients.publicwork;
      return { ...m, clients: newClients, enabled: anyEnabled };
    }));
  };

  const toggleFeatureFlag = (flagId: string) => {
    if (!settingsModule) return;
    haptic();
    const updated = {
      ...settingsModule,
      featureFlags: settingsModule.featureFlags.map(f => f.id === flagId ? { ...f, enabled: !f.enabled } : f),
    };
    setSettingsModule(updated);
    setModules(prev => prev.map(m => m.id === updated.id ? updated : m));
  };

  const updateWorkflowRule = (ruleId: string, value: string) => {
    if (!settingsModule) return;
    const updated = {
      ...settingsModule,
      workflowRules: settingsModule.workflowRules.map(r => r.id === ruleId ? { ...r, value } : r),
    };
    setSettingsModule(updated);
    setModules(prev => prev.map(m => m.id === updated.id ? updated : m));
  };

  const enableAll = () => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    setModules(prev => prev.map(m => ({ ...m, enabled: true, clients: { lvis: true, publicwork: true } })));
  };

  const disableAll = () => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    setModules(prev => prev.map(m => ({ ...m, enabled: false, clients: { lvis: false, publicwork: false } })));
  };

  const enabledCount = modules.filter(m => m.enabled).length;
  const totalServices = modules.reduce((sum, m) => sum + m.services.length, 0);

  const filtered = modules.filter(m => {
    if (!search) return true;
    return m.name.lo.includes(search) || m.name.en.toLowerCase().includes(search.toLowerCase());
  });

  const groupForModule = (mod: EnhancedModule) => MODULE_GROUPS.find(g => g.id === mod.groupId);

  const cardBg = isDark ? "rgba(255,255,255,0.06)" : "#fff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

  return (
    <View style={s.container}>
      <View style={s.sectionHeader}>
        <View style={[s.sectionIconWrap, { backgroundColor: isDark ? "rgba(8,145,178,0.15)" : "rgba(8,145,178,0.08)" }]}>
          <Ionicons name="apps" size={22} color="#0891b2" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.sectionTitle, { color: colors.text }]}>{lo ? "ຈັດການໂມດູນ" : "Module Management"}</Text>
          <Text style={[s.sectionSubtitle, { color: colors.textSecondary }]}>{lo ? "ເປີດ/ປິດ ແລະ ຕັ້ງຄ່າໂມດູນລະບົບ" : "Enable/disable and configure system modules"}</Text>
        </View>
      </View>

      <View style={s.statsRow}>
        <View style={[s.statCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={[s.statIconCircle, { backgroundColor: isDark ? "rgba(0,53,189,0.15)" : "#e8eeff" }]}>
            <Ionicons name="apps" size={22} color={PRIMARY} />
          </View>
          <Text style={[s.statNum, { color: colors.text }]}>{formatNumber(enabledCount)}/{modules.length}</Text>
          <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ໂມດູນເປີດ" : "Modules On"}</Text>
        </View>
        <View style={[s.statCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={[s.statIconCircle, { backgroundColor: isDark ? "rgba(16,185,129,0.15)" : "#e6faf2" }]}>
            <Ionicons name="layers" size={22} color="#10b981" />
          </View>
          <Text style={[s.statNum, { color: colors.text }]}>{formatNumber(totalServices)}</Text>
          <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ບໍລິການ" : "Services"}</Text>
        </View>
        <View style={[s.statCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={[s.statIconCircle, { backgroundColor: enabledCount > 0 ? (isDark ? "rgba(16,185,129,0.15)" : "#e6faf2") : (isDark ? "rgba(239,68,68,0.15)" : "#fde8e8") }]}>
            <Ionicons name={enabledCount > 0 ? "checkmark-circle" : "close-circle"} size={22} color={enabledCount > 0 ? "#10b981" : "#ef4444"} />
          </View>
          <Text style={[s.statNum, { color: colors.text }]}>{enabledCount > 0 ? (lo ? "ເປີດ" : "On") : (lo ? "ປິດ" : "Off")}</Text>
          <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ສະຖານະ" : "Status"}</Text>
        </View>
      </View>

      {isSuperadmin && (
        <View style={s.bulkActions}>
          <Pressable
            style={[s.bulkBtn, { backgroundColor: isDark ? "rgba(16,185,129,0.15)" : "#e6faf2" }]}
            onPress={enableAll}
          >
            <Ionicons name="checkmark-circle" size={18} color="#10b981" />
            <Text style={[s.bulkBtnText, { color: "#10b981" }]}>{lo ? "ເປີດທັງໝົດ" : "Enable All"}</Text>
          </Pressable>
          <Pressable
            style={[s.bulkBtn, { backgroundColor: isDark ? "rgba(239,68,68,0.15)" : "#fde8e8" }]}
            onPress={disableAll}
          >
            <Ionicons name="close-circle" size={18} color="#ef4444" />
            <Text style={[s.bulkBtnText, { color: "#ef4444" }]}>{lo ? "ປິດທັງໝົດ" : "Disable All"}</Text>
          </Pressable>
        </View>
      )}

      <View style={[s.searchBar, { backgroundColor: inputBg, borderColor: inputBorder }]}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput style={[s.searchInput, { color: colors.text }]} placeholder={lo ? "ຄົ້ນຫາໂມດູນ..." : "Search modules..."} placeholderTextColor={colors.textMuted} value={search} onChangeText={setSearch} />
        {search ? <Pressable onPress={() => setSearch("")} hitSlop={8}><Ionicons name="close-circle" size={18} color={colors.textMuted} /></Pressable> : null}
      </View>

      {filtered.map((mod) => {
        const group = groupForModule(mod);
        return (
          <Pressable
            key={mod.id}
            style={[s.moduleCard, { backgroundColor: cardBg, borderColor: cardBorder }]}
            onPress={() => { haptic(Haptics.ImpactFeedbackStyle.Medium); setSettingsModule(mod); setSettingsTab("services"); }}
          >
            <View style={[s.accentBar, { backgroundColor: mod.color }]} />
            <View style={s.moduleContent}>
              <View style={s.moduleTop}>
                <View style={[s.moduleIconWrap, { backgroundColor: mod.color + "12" }]}>
                  <Ionicons name={mod.icon as any} size={22} color={mod.color} />
                </View>
                <View style={s.moduleTitleArea}>
                  <Text style={[s.moduleName, { color: colors.text }]}>{mod.name[language]}</Text>
                  <Text style={[s.moduleDesc, { color: colors.textSecondary }]} numberOfLines={1}>{mod.desc[language]}</Text>
                </View>
                <Switch
                  value={mod.enabled}
                  onValueChange={() => toggleEnabled(mod.id)}
                  trackColor={{ false: isDark ? "#333" : "#ddd", true: PRIMARY + "80" }}
                  thumbColor={mod.enabled ? PRIMARY : isDark ? "#666" : "#ccc"}
                />
              </View>

              <View style={s.moduleTags}>
                {group && (
                  <View style={[s.tag, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f0f4ff" }]}>
                    <Ionicons name="business-outline" size={11} color={colors.textMuted} />
                    <Text style={[s.tagText, { color: colors.textMuted }]} numberOfLines={1}>{group.dept[language]}</Text>
                  </View>
                )}
                <View style={[s.tag, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f0f4ff" }]}>
                  <Ionicons name="list-outline" size={11} color={colors.textMuted} />
                  <Text style={[s.tagText, { color: colors.textMuted }]}>{mod.services.length} {lo ? "ບໍລິການ" : "services"}</Text>
                </View>
              </View>

              <Text style={[s.statusText, { color: mod.enabled ? "#10b981" : "#ef4444" }]}>
                {mod.enabled ? (lo ? "● ກຳລັງໃຫ້ບໍລິການ" : "● Currently active") : (lo ? "● ປິດການໃຊ້ງານ" : "● Disabled")}
              </Text>
            </View>
          </Pressable>
        );
      })}

      <Modal visible={settingsModule !== null} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={[s.modalSheet, { backgroundColor: modalBg }]}>
            <View style={s.modalHandle} />
            {settingsModule && (
              <>
                <View style={s.settingsHeader}>
                  <View style={[s.settingsIcon, { backgroundColor: settingsModule.color + "15" }]}>
                    <Ionicons name={settingsModule.icon as any} size={24} color={settingsModule.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.settingsTitle, { color: colors.text }]}>{settingsModule.name[language]}</Text>
                    <Text style={[s.settingsDesc, { color: colors.textSecondary }]}>{settingsModule.desc[language]}</Text>
                  </View>
                  <Pressable onPress={() => setSettingsModule(null)} hitSlop={12}>
                    <Ionicons name="close-circle" size={26} color={colors.textMuted} />
                  </Pressable>
                </View>

                <View style={[s.clientSection, { borderTopColor: colors.divider, borderBottomColor: colors.divider }]}>
                  <Text style={[s.clientLabel, { color: colors.textMuted }]}>{lo ? "ສະແດງໃນ:" : "Visible in:"}</Text>
                  <View style={s.clientRow}>
                    <Pressable style={[s.clientChip, { backgroundColor: settingsModule.clients.publicwork ? (isDark ? "rgba(59,130,246,0.2)" : "rgba(59,130,246,0.1)") : (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"), borderColor: settingsModule.clients.publicwork ? "#3b82f6" : "transparent" }]} onPress={() => toggleClient(settingsModule.id, "publicwork")}>
                      <Ionicons name="phone-portrait" size={13} color={settingsModule.clients.publicwork ? "#3b82f6" : colors.textMuted} />
                      <Text style={[s.clientChipText, { color: settingsModule.clients.publicwork ? "#3b82f6" : colors.textMuted }]}>MTS</Text>
                      <View style={[s.checkBox, { backgroundColor: settingsModule.clients.publicwork ? "#3b82f6" : "transparent", borderColor: settingsModule.clients.publicwork ? "#3b82f6" : (isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.15)") }]}>
                        {settingsModule.clients.publicwork && <Ionicons name="checkmark" size={10} color="#fff" />}
                      </View>
                    </Pressable>
                  </View>
                </View>

                <View style={[s.settingsTabs, { borderBottomColor: colors.divider }]}>
                  <Pressable style={[s.settingsTabBtn, settingsTab === "services" && { borderBottomColor: PRIMARY, borderBottomWidth: 2 }]} onPress={() => { setSettingsTab("services"); haptic(); }}>
                    <Ionicons name="list" size={15} color={settingsTab === "services" ? PRIMARY : colors.textMuted} />
                    <Text style={[s.settingsTabText, { color: settingsTab === "services" ? PRIMARY : colors.textMuted }]}>{lo ? "ບໍລິການ" : "Services"}</Text>
                  </Pressable>
                  <Pressable style={[s.settingsTabBtn, settingsTab === "flags" && { borderBottomColor: PRIMARY, borderBottomWidth: 2 }]} onPress={() => { setSettingsTab("flags"); haptic(); }}>
                    <Ionicons name="flag" size={15} color={settingsTab === "flags" ? PRIMARY : colors.textMuted} />
                    <Text style={[s.settingsTabText, { color: settingsTab === "flags" ? PRIMARY : colors.textMuted }]}>{lo ? "ຟີເຈີ" : "Flags"}</Text>
                  </Pressable>
                  <Pressable style={[s.settingsTabBtn, settingsTab === "workflow" && { borderBottomColor: PRIMARY, borderBottomWidth: 2 }]} onPress={() => { setSettingsTab("workflow"); haptic(); }}>
                    <Ionicons name="git-branch" size={15} color={settingsTab === "workflow" ? PRIMARY : colors.textMuted} />
                    <Text style={[s.settingsTabText, { color: settingsTab === "workflow" ? PRIMARY : colors.textMuted }]}>{lo ? "ກົດລະບຽບ" : "Rules"}</Text>
                  </Pressable>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }}>
                  {settingsTab === "services" ? (
                    <View style={s.settingsContent}>
                      {(["citizen", "dealer", "company", "staff"] as const).map((aud) => {
                        const items = settingsModule.services.filter(sv => sv.audience === aud);
                        if (items.length === 0) return null;
                        const cfg = AUDIENCE_CONFIG[aud];
                        return (
                          <View key={aud} style={s.serviceGroup}>
                            <View style={s.serviceGroupHeader}>
                              <View style={[s.serviceGroupIcon, { backgroundColor: cfg.color + "15" }]}>
                                <Ionicons name={cfg.icon as any} size={14} color={cfg.color} />
                              </View>
                              <Text style={[s.serviceGroupTitle, { color: cfg.color }]}>{cfg[language]}</Text>
                              <View style={[s.serviceGroupBadge, { backgroundColor: cfg.color + "15" }]}>
                                <Text style={[s.serviceGroupBadgeText, { color: cfg.color }]}>{items.length}</Text>
                              </View>
                            </View>
                            {items.map((sv) => (
                              <View key={sv.id} style={[s.serviceRow, { borderBottomColor: colors.divider }]}>
                                <View style={[s.serviceDot, { backgroundColor: cfg.color }]} />
                                <Text style={[s.serviceText, { color: colors.text }]}>{sv.name[language]}</Text>
                              </View>
                            ))}
                          </View>
                        );
                      })}
                    </View>
                  ) : settingsTab === "flags" ? (
                    <View style={s.settingsContent}>
                      {settingsModule.featureFlags.length === 0 ? (
                        <View style={s.emptySettings}>
                          <Ionicons name="flag-outline" size={36} color={colors.textMuted} />
                          <Text style={[s.emptyText, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີ Feature Flags" : "No feature flags configured"}</Text>
                        </View>
                      ) : settingsModule.featureFlags.map((flag) => (
                        <View key={flag.id} style={[s.settingsRow, { borderBottomColor: colors.divider }]}>
                          <View style={{ flex: 1 }}>
                            <Text style={[s.settingsRowName, { color: colors.text }]}>{flag.name[language]}</Text>
                            <View style={[s.settingsStatusLabel, { backgroundColor: flag.enabled ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)" }]}>
                              <View style={[s.statusDot, { backgroundColor: flag.enabled ? "#10b981" : "#ef4444" }]} />
                              <Text style={{ fontSize: 9, fontWeight: "600" as const, color: flag.enabled ? "#10b981" : "#ef4444" }}>
                                {flag.enabled ? (lo ? "ເປີດ" : "ON") : (lo ? "ປິດ" : "OFF")}
                              </Text>
                            </View>
                          </View>
                          <Switch
                            value={flag.enabled}
                            onValueChange={() => toggleFeatureFlag(flag.id)}
                            trackColor={{ false: isDark ? "#333" : "#ddd", true: PRIMARY + "80" }}
                            thumbColor={flag.enabled ? PRIMARY : isDark ? "#666" : "#ccc"}
                          />
                        </View>
                      ))}
                    </View>
                  ) : (
                    <View style={s.settingsContent}>
                      {settingsModule.workflowRules.length === 0 ? (
                        <View style={s.emptySettings}>
                          <Ionicons name="git-branch-outline" size={36} color={colors.textMuted} />
                          <Text style={[s.emptyText, { color: colors.textMuted }]}>{lo ? "ບໍ່ມີ Workflow Rules" : "No workflow rules configured"}</Text>
                        </View>
                      ) : settingsModule.workflowRules.map((rule) => (
                        <View key={rule.id} style={[s.workflowRow, { borderBottomColor: colors.divider }]}>
                          <Text style={[s.workflowName, { color: colors.text }]}>{rule.name[language]}</Text>
                          <TextInput
                            style={[s.workflowInput, { backgroundColor: inputBg, borderColor: inputBorder, color: colors.text }]}
                            value={rule.value}
                            onChangeText={(v) => updateWorkflowRule(rule.id, v)}
                            keyboardType="numeric"
                            selectTextOnFocus
                          />
                        </View>
                      ))}
                    </View>
                  )}
                </ScrollView>

                <View style={s.modalFooter}>
                  <Pressable style={[s.modalBtn, { backgroundColor: PRIMARY }]} onPress={() => setSettingsModule(null)}>
                    <Ionicons name="checkmark-circle" size={18} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={[s.modalBtnText, { color: "#fff" }]}>{lo ? "ບັນທຶກ & ປິດ" : "Save & Close"}</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { paddingTop: 4 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  sectionIconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  sectionTitle: { fontSize: 18, fontWeight: "700" as const },
  sectionSubtitle: { fontSize: 13, marginTop: 2 },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  statCard: { flex: 1, alignItems: "center", paddingVertical: 16, borderRadius: 16, borderWidth: 1, ...Platform.select({ ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 }, android: { elevation: 2 } }) },
  statIconCircle: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  statNum: { fontSize: 18, fontWeight: "800" as const },
  statLabel: { fontSize: 11, fontWeight: "500" as const, marginTop: 2 },
  bulkActions: { flexDirection: "row", gap: 10, marginBottom: 14 },
  bulkBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12, borderRadius: 14 },
  bulkBtnText: { fontSize: 13, fontWeight: "700" as const },
  searchBar: { flexDirection: "row", alignItems: "center", borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, gap: 10, marginBottom: 14 },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 12 },
  moduleCard: { flexDirection: "row", borderRadius: 16, borderWidth: 1, marginBottom: 12, overflow: "hidden", ...Platform.select({ ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8 }, android: { elevation: 2 } }) },
  accentBar: { width: 5, borderTopLeftRadius: 16, borderBottomLeftRadius: 16 },
  moduleContent: { flex: 1, padding: 14 },
  moduleTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  moduleIconWrap: { width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  moduleTitleArea: { flex: 1 },
  moduleName: { fontSize: 14, fontWeight: "700" as const },
  moduleDesc: { fontSize: 12, marginTop: 2 },
  moduleTags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  tag: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  tagText: { fontSize: 11, fontWeight: "500" as const },
  statusText: { fontSize: 12, fontWeight: "600" as const, marginTop: 8 },
  clientSection: { paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, marginBottom: 8 },
  clientLabel: { fontSize: 11, fontWeight: "600" as const, marginBottom: 8 },
  clientRow: { flexDirection: "row", gap: 6 },
  clientChip: { flex: 1, flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1 },
  clientChipText: { flex: 1, fontSize: 11, fontWeight: "600" as const },
  checkBox: { width: 18, height: 18, borderRadius: 5, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%" },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "rgba(128,128,128,0.3)", alignSelf: "center", marginBottom: 16 },
  settingsHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  settingsIcon: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  settingsTitle: { fontSize: 17, fontWeight: "700" as const },
  settingsDesc: { fontSize: 12, marginTop: 2 },
  settingsTabs: { flexDirection: "row", borderBottomWidth: 1, marginBottom: 4 },
  settingsTabBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingVertical: 11 },
  settingsTabText: { fontSize: 12, fontWeight: "600" as const },
  settingsContent: { paddingTop: 8 },
  settingsRow: { flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, gap: 12 },
  settingsRowName: { fontSize: 13, fontWeight: "600" as const },
  settingsStatusLabel: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, alignSelf: "flex-start", marginTop: 4 },
  serviceGroup: { marginBottom: 14 },
  serviceGroupHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  serviceGroupIcon: { width: 26, height: 26, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  serviceGroupTitle: { fontSize: 12, fontWeight: "700" as const, flex: 1 },
  serviceGroupBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  serviceGroupBadgeText: { fontSize: 10, fontWeight: "700" as const },
  serviceRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, paddingLeft: 6, borderBottomWidth: 0.5 },
  serviceDot: { width: 5, height: 5, borderRadius: 3 },
  serviceText: { fontSize: 13, flex: 1 },
  workflowRow: { paddingVertical: 14, borderBottomWidth: 1 },
  workflowName: { fontSize: 13, fontWeight: "600" as const, marginBottom: 8 },
  workflowInput: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, fontWeight: "600" as const },
  emptySettings: { alignItems: "center", paddingVertical: 30, gap: 10 },
  emptyText: { fontSize: 13 },
  modalFooter: { marginTop: 16 },
  modalBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 14, borderRadius: 14 },
  modalBtnText: { fontSize: 14, fontWeight: "700" as const },
});

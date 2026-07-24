import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text as RNText,
  StyleSheet,
  TextInput,
  Pressable,
  Platform,
  KeyboardAvoidingView,
  Keyboard,
  ScrollView,
  Animated,
  Image,
  ActivityIndicator,
  Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import Svg, { Circle } from "react-native-svg";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { usePolicy } from "@/lib/policy-context";
import { LaoText as Text } from "@/components/LaoText";
import DatePickerModal from "@/components/DatePickerModal";

const PRIMARY = "#0035BD";
const COMPANY_COLOR = "#1fd3e0";

type Gender = "male" | "female" | "other" | "";
type UserType = "citizen" | "company" | "";
type DocType = "id_card" | "passport";

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { t, language } = useLanguage();
  const { signUp } = useAuth();
  const { isDark, colors } = useTheme();
  const { policy, terms } = usePolicy();

  const [showPolicyModal, setShowPolicyModal] = useState<"policy" | "terms" | null>(null);
  const [previewImageUri, setPreviewImageUri] = useState<string | null>(null);

  const [step, setStep] = useState(1);
  // Registration is now company-only — government users are pre-provisioned
  // and don't self-register. Skipping the user-type picker collapses the
  // flow to a clean 3-step shape (business info → OTP → admin login).
  const [userType, setUserType] = useState<UserType>("company");

  const totalSteps = 3;

  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const otpRefs = useRef<(TextInput | null)[]>([]);
  // OTP channel pick — phone vs email — backs the radio rows on Step 2.
  const [otpChannel, setOtpChannel] = useState<"phone" | "email">("phone");

  // System-login admin block (Step 3) — extends the legacy admin* state with
  // a position field plus a list of optional assistants matching the
  // multi-card UI from the desktop comp.
  type AssistantRow = {
    id: string;
    firstName: string;
    lastName: string;
    position: string;
    email: string;
    phone: string;
    avatar: string | null;
  };
  const [assistants, setAssistants] = useState<AssistantRow[]>([]);
  const [coordinatorFirstName, setCoordinatorFirstName] = useState("");
  const [coordinatorLastName, setCoordinatorLastName] = useState("");
  const [coordinatorPhone, setCoordinatorPhone] = useState("");
  const [coordinatorAddress, setCoordinatorAddress] = useState("");
  const [ownerAddress, setOwnerAddress] = useState("");
  const [enterpriseVerified, setEnterpriseVerified] = useState(false);
  // Step 3 admin needs separate first/last name inputs — `adminFullName`
  // holds the first name, `adminLastNameSplit` the last name. Original
  // `adminFullName` was a single combined string in the legacy flow.
  const [adminLastNameSplit, setAdminLastNameSplit] = useState("");

  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState<Gender>("");
  const [citizenAddress, setCitizenAddress] = useState("");

  const [companyName, setCompanyName] = useState("");
  const [companyRegNumber, setCompanyRegNumber] = useState("");
  const [businessTypes, setBusinessTypes] = useState<string[]>([]);
  const [representativeName, setRepresentativeName] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [companyEmail, setCompanyEmail] = useState("");
  const [companyPhone, setCompanyPhone] = useState("");
  const [taxId, setTaxId] = useState("");

  const [docType, setDocType] = useState<DocType>("id_card");
  const [isDigitalId, setIsDigitalId] = useState(false);
  const [docFrontImage, setDocFrontImage] = useState<string | null>(null);
  const [docFrontFileName, setDocFrontFileName] = useState<string | null>(null);
  const [docFrontFileSize, setDocFrontFileSize] = useState<number | null>(null);
  const [docBackImage, setDocBackImage] = useState<string | null>(null);
  const [docBackFileName, setDocBackFileName] = useState<string | null>(null);
  const [docBackFileSize, setDocBackFileSize] = useState<number | null>(null);
  const [docNumber, setDocNumber] = useState("");
  const [docExpiryDate, setDocExpiryDate] = useState("");
  const [docIssueDate, setDocIssueDate] = useState("");
  const [showExpiryPicker, setShowExpiryPicker] = useState(false);
  const [showIssuePicker, setShowIssuePicker] = useState(false);
  const [companyDocImage, setCompanyDocImage] = useState<string | null>(null);

  const [companyNameEn, setCompanyNameEn] = useState("");
  const [registrationDate, setRegistrationDate] = useState("");
  const [registrationCountry, setRegistrationCountry] = useState("la");
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [companyLogo, setCompanyLogo] = useState<string | null>(null);
  const [companyProvince, setCompanyProvince] = useState("");
  const [companyDistrict, setCompanyDistrict] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [legalStructure, setLegalStructure] = useState("");
  const [showLegalDropdown, setShowLegalDropdown] = useState(false);
  const [serviceScopes, setServiceScopes] = useState<string[]>([]);
  const [companyRegDoc, setCompanyRegDoc] = useState<string | null>(null);
  const [businessLicenseDoc, setBusinessLicenseDoc] = useState<string | null>(null);
  const [authorizationDoc, setAuthorizationDoc] = useState<string | null>(null);
  const [taxDocument, setTaxDocument] = useState<string | null>(null);
  const [govContractDoc, setGovContractDoc] = useState<string | null>(null);
  const [adminFullName, setAdminFullName] = useState("");
  const [adminPosition, setAdminPosition] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminIdCardImage, setAdminIdCardImage] = useState<string | null>(null);
  const [showRegistrationDatePicker, setShowRegistrationDatePicker] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [acceptPolicy, setAcceptPolicy] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [showConfirmation, setShowConfirmation] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registerError, setRegisterError] = useState("");

  const progressAnim = useRef(new Animated.Value(1)).current;

  const textColor = colors.text;
  const textSecondary = colors.textSecondary;
  const textMuted = colors.textMuted;
  const inputBg = isDark ? "rgba(255,255,255,0.08)" : "#f8fafc";
  const inputBorder = isDark ? "rgba(255,255,255,0.12)" : "#e2e8f0";
  const panelBg = isDark ? "rgba(30,33,58,0.85)" : "#ffffff";
  const panelBorder = isDark ? "rgba(255,255,255,0.1)" : "#f1f5f9";
  const confirmCardBg = isDark ? "rgba(30,33,58,0.6)" : "#f8fafc";
  const confirmCardBorder = isDark ? "rgba(255,255,255,0.1)" : "#e2e8f0";
  const credentialValueBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)";
  const bottomBarBg = isDark ? "rgba(15,18,37,0.95)" : "rgba(255,255,255,0.9)";
  const bottomBarBorder = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)";

  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardWillShow", () => setKeyboardVisible(true));
    const hide = Keyboard.addListener("keyboardWillHide", () => setKeyboardVisible(false));
    const showDid = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hideDid = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); showDid.remove(); hideDid.remove(); };
  }, []);
  const hintBg = isDark ? "rgba(0,53,189,0.12)" : "rgba(0,53,189,0.04)";
  const hintBorder = isDark ? "rgba(0,53,189,0.2)" : "rgba(0,53,189,0.1)";
  const otpBadgeBg = isDark ? "rgba(0,53,189,0.15)" : "rgba(0,53,189,0.05)";
  const otpBadgeBorder = isDark ? "rgba(0,53,189,0.25)" : "rgba(0,53,189,0.12)";
  const passwordRuleBg = isDark ? "rgba(0,53,189,0.12)" : "rgba(0,53,189,0.04)";
  const avatarPlaceholderBg = isDark ? "rgba(0,53,189,0.15)" : "rgba(0,53,189,0.06)";
  const credentialBoxBg = isDark ? "rgba(0,53,189,0.15)" : "rgba(0,53,189,0.06)";
  const credentialBoxBorder = isDark ? "rgba(0,53,189,0.25)" : "rgba(0,53,189,0.15)";

  const haptic = (style: any) => {
    if (Platform.OS !== "web") Haptics.impactAsync(style);
  };

  const animateStep = (newStep: number) => {
    Animated.timing(progressAnim, {
      toValue: newStep,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  const goNext = () => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    if (step < totalSteps) {
      const next = step + 1;
      setStep(next);
      animateStep(next);
    } else {
      setShowConfirmation(true);
    }
  };

  const goBack = () => {
    haptic(Haptics.ImpactFeedbackStyle.Light);
    if (showConfirmation) {
      setShowConfirmation(false);
      return;
    }
    // OTP screen: if we're in the digit-entry phase, back goes to channel
    // selection instead of bouncing all the way to Step 1.
    if (step === 2 && otpSent && !otpVerified) {
      setOtpSent(false);
      setOtp(["", "", "", "", "", ""]);
      return;
    }
    if (step > 1) {
      const prev = step - 1;
      setStep(prev);
      animateStep(prev);
    } else {
      router.back();
    }
  };

  const sendOtp = () => {
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setOtpSent(true);
  };

  const handleOtpChange = (text: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = text;
    setOtp(newOtp);
    if (text && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (key: string, index: number) => {
    if (key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const pickImage = async (setter: (uri: string | null) => void, aspect: [number, number] = [4, 3]) => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect,
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      setter(result.assets[0].uri);
    }
  };

  const pickDocFile = async (
    setUri: (uri: string | null) => void,
    setName: (name: string | null) => void,
    setSize: (size: number | null) => void,
  ) => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setUri(asset.uri);
      const uriParts = asset.uri.split("/");
      setName(asset.fileName || uriParts[uriParts.length - 1] || "document.png");
      setSize(asset.fileSize || null);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDateDisplay = (dateStr: string) => {
    if (!dateStr) return "";
    return dateStr;
  };

  const generateDateOptions = () => {
    const options: string[] = [];
    const now = new Date();
    for (let y = now.getFullYear(); y <= now.getFullYear() + 15; y++) {
      for (let m = 1; m <= 12; m++) {
        options.push(`${y}-${String(m).padStart(2, "0")}`);
      }
    }
    return options;
  };

  const generatePastDateOptions = () => {
    const options: string[] = [];
    const now = new Date();
    for (let y = now.getFullYear(); y >= now.getFullYear() - 20; y--) {
      for (let m = 12; m >= 1; m--) {
        options.push(`${y}-${String(m).padStart(2, "0")}`);
      }
    }
    return options;
  };

  // Phone shown on the success popup. For company in the new flow, the
  // admin form no longer collects a phone field — fall back to the owner
  // phone collected in Step 1.
  const fullPhone = userType === "company"
    ? "+856 " + (adminPhone || phone || coordinatorPhone)
    : "+856 " + phone;

  const handleRegister = async () => {
    setLoading(true);
    setRegisterError("");
    try {
      // adminFullName now stores just the first name (split into two fields
      // in the new Step 3); the last name is in adminLastNameSplit. Fall
      // back to the old split-on-space behaviour for any legacy entries.
      const regFirstName = userType === "company"
        ? (adminFullName.trim() || companyName)
        : firstName;
      const regLastName = userType === "company"
        ? (adminLastNameSplit.trim() || adminFullName.split(" ").slice(1).join(" ") || "")
        : lastName;
      const extraFields: Record<string, string> = {};
      if (userType === "company") {
        extraFields.companyName = companyName;
        extraFields.companyNameEn = companyNameEn;
        extraFields.licenseNumber = companyRegNumber;
        extraFields.taxId = taxId;
        extraFields.legalStructure = legalStructure;
        extraFields.registrationDate = registrationDate;
        extraFields.registrationCountry = selectedCountry ? (selectedCountry.en) : registrationCountry;
        extraFields.companyAddress = companyAddress;
        extraFields.companyProvince = companyProvince;
        extraFields.companyDistrict = companyDistrict;
        extraFields.companyPhone = companyPhone;
        extraFields.companyEmail = companyEmail;
        extraFields.companyWebsite = companyWebsite;
        extraFields.businessTypes = businessTypes.join(",");
        extraFields.serviceScopes = serviceScopes.join(",");
        extraFields.adminFullName = adminFullName;
        extraFields.adminPosition = adminPosition;
        extraFields.adminPhone = adminPhone;
        extraFields.adminEmail = adminEmail;
      }
      const result = await signUp({
        phone: fullPhone,
        firstName: regFirstName,
        lastName: regLastName,
        password,
        role: userType as any,
        ...extraFields,
      });
      if (result.success) {
        if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setRegistered(true);
      } else {
        if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        if (result.error === "account_exists") {
          setRegisterError(language === "lo" ? "ເບີໂທນີ້ລົງທະບຽນແລ້ວ" : "This phone number is already registered");
        } else {
          setRegisterError(language === "lo" ? "ເກີດຂໍ້ຜິດພາດ ກະລຸນາລອງໃໝ່" : "An error occurred, please try again");
        }
      }
    } catch {
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setRegisterError(language === "lo" ? "ເກີດຂໍ້ຜິດພາດ ກະລຸນາລອງໃໝ່" : "An error occurred, please try again");
    }
    setLoading(false);
  };

  const canProceedStep1 = userType !== "";
  const canProceedStep3Citizen = firstName.trim() && lastName.trim() && gender !== "";
  const canProceedStep5 = password.length >= 6 && password === confirmPassword && acceptPolicy && acceptTerms;

  const canProceedCompanyStep2 = companyName.trim() && companyNameEn.trim() && companyRegNumber.trim() && taxId.trim() && companyPhone.trim() && companyEmail.trim();
  const canProceedCompanyStep3 = legalStructure !== "" && businessTypes.length > 0 && serviceScopes.length > 0;
  const canProceedCompanyStep5 = adminFullName.trim() && adminPosition.trim() && adminPhone.trim() && password.length >= 6 && password === confirmPassword && acceptPolicy && acceptTerms;

  const genderOptions: { value: Gender; label: string; icon: string }[] = [
    { value: "male", label: t.auth.male, icon: "male" },
    { value: "female", label: t.auth.female, icon: "female" },
    { value: "other", label: language === "lo" ? "ອື່ນໆ" : "Other", icon: "transgender" },
  ];

  const allBusinessTypes: { value: string; label: { lo: string; en: string }; icon: string; group: string }[] = [
    { value: "construction_contractor", label: { lo: "ຮັບເໝົາກໍ່ສ້າງ", en: "Construction Contractor" }, icon: "construct", group: "construction" },
    { value: "project_development", label: { lo: "ພັດທະນາໂຄງການ", en: "Project Development" }, icon: "business", group: "construction" },
    { value: "civil_engineering", label: { lo: "ງານໂຍທາ / ຖະໜົນ / ຂົວ", en: "Civil / Roads / Bridges" }, icon: "git-merge", group: "construction" },
    { value: "architecture", label: { lo: "ສະຖາປັດຕະຍະກຳ", en: "Architecture" }, icon: "color-palette", group: "design" },
    { value: "engineering", label: { lo: "ວິສະວະກຳ", en: "Engineering" }, icon: "cog", group: "design" },
    { value: "consulting", label: { lo: "ທີ່ປຶກສາ", en: "Consulting" }, icon: "chatbubbles", group: "design" },
    { value: "waste_collection", label: { lo: "ເກັບຂີ້ເຫຍື້ອ", en: "Waste Collection" }, icon: "trash", group: "operator" },
    { value: "road_maintenance", label: { lo: "ບຳລຸງຮັກສາຖະໜົນ", en: "Road Maintenance" }, icon: "hammer", group: "operator" },
    { value: "water_pipes", label: { lo: "ລະບົບນ້ຳ / ທໍ່", en: "Water / Pipes" }, icon: "water", group: "operator" },
    { value: "public_lighting", label: { lo: "ໄຟສາທາລະນະ", en: "Public Lighting" }, icon: "bulb", group: "operator" },
    { value: "freight", label: { lo: "ຂົນສົ່ງສິນຄ້າ", en: "Freight" }, icon: "cube", group: "transport" },
    { value: "public_transport", label: { lo: "ຂົນສົ່ງສາທາລະນະ", en: "Public Transport" }, icon: "bus", group: "transport" },
    { value: "logistics", label: { lo: "ໂລຈິສຕິກ", en: "Logistics" }, icon: "navigate", group: "transport" },
  ];

  const businessGroupLabels: Record<string, { lo: string; en: string }> = {
    construction: { lo: "ກໍ່ສ້າງ", en: "Construction" },
    design: { lo: "ອອກແບບ", en: "Design" },
    operator: { lo: "ຜູ້ໃຫ້ບໍລິການ", en: "Service Provider" },
    transport: { lo: "ຂົນສົ່ງ", en: "Transport" },
  };

  const legalStructureOptions = [
    { value: "llc", lo: "ບໍລິສັດຈຳກັດ (LLC)", en: "Limited Liability Company (LLC)" },
    { value: "plc", lo: "ບໍລິສັດຈຳກັດมະຫາຊົນ", en: "Public Limited Company" },
    { value: "partnership", lo: "ຫ້າງຫຸ້ນສ່ວນ", en: "Partnership" },
    { value: "state_enterprise", lo: "ວິສາຫະກິດລັດ", en: "State Enterprise" },
    { value: "joint_venture", lo: "ບໍລິສັດຮ່ວມທຶນ", en: "Joint Venture" },
    { value: "foreign_branch", lo: "ສາຂາບໍລິສັດຕ່າງປະເທດ", en: "Foreign Branch" },
    { value: "nonprofit", lo: "ອົງການບໍ່ຫາກຳໄລ", en: "Non-profit Organization" },
  ];

  const serviceScopeOptions = [
    { value: "roads", lo: "ຖະໜົນ", en: "Roads", icon: "car-outline" },
    { value: "water_supply", lo: "ນ້ຳປະປາ", en: "Water Supply", icon: "water-outline" },
    { value: "waste_management", lo: "ການຈັດການຂີ້ເຫຍື້ອ", en: "Waste Management", icon: "trash-outline" },
    { value: "construction_permit", lo: "ໃບອະນຸຍາດກໍ່ສ້າງ", en: "Construction Permit", icon: "construct-outline" },
    { value: "transport", lo: "ຂົນສົ່ງ", en: "Transport", icon: "bus-outline" },
    { value: "urban_planning", lo: "ຜັງເມືອງ", en: "Urban Planning", icon: "map-outline" },
  ];

  const countryOptions: { value: string; flag: string; lo: string; en: string }[] = [
    { value: "la", flag: "\u{1F1F1}\u{1F1E6}", lo: "ລາວ", en: "Laos" },
    { value: "th", flag: "\u{1F1F9}\u{1F1ED}", lo: "ໄທ", en: "Thailand" },
    { value: "vn", flag: "\u{1F1FB}\u{1F1F3}", lo: "ຫວຽດນາມ", en: "Vietnam" },
    { value: "cn", flag: "\u{1F1E8}\u{1F1F3}", lo: "ຈີນ", en: "China" },
    { value: "kh", flag: "\u{1F1F0}\u{1F1ED}", lo: "ກຳປູເຈຍ", en: "Cambodia" },
    { value: "mm", flag: "\u{1F1F2}\u{1F1F2}", lo: "ມຽນມາ", en: "Myanmar" },
    { value: "jp", flag: "\u{1F1EF}\u{1F1F5}", lo: "ຍີ່ປຸ່ນ", en: "Japan" },
    { value: "kr", flag: "\u{1F1F0}\u{1F1F7}", lo: "ເກົາຫຼີໃຕ້", en: "South Korea" },
    { value: "sg", flag: "\u{1F1F8}\u{1F1EC}", lo: "ສິງກະໂປ", en: "Singapore" },
    { value: "my", flag: "\u{1F1F2}\u{1F1FE}", lo: "ມາເລເຊຍ", en: "Malaysia" },
    { value: "au", flag: "\u{1F1E6}\u{1F1FA}", lo: "ອົດສະຕຣາລີ", en: "Australia" },
    { value: "us", flag: "\u{1F1FA}\u{1F1F8}", lo: "ສະຫະລັດ", en: "United States" },
    { value: "gb", flag: "\u{1F1EC}\u{1F1E7}", lo: "ອັງກິດ", en: "United Kingdom" },
    { value: "fr", flag: "\u{1F1EB}\u{1F1F7}", lo: "ຝຣັ່ງ", en: "France" },
    { value: "de", flag: "\u{1F1E9}\u{1F1EA}", lo: "ເຢຍລະມັນ", en: "Germany" },
    { value: "in", flag: "\u{1F1EE}\u{1F1F3}", lo: "ອິນເດຍ", en: "India" },
  ];

  const selectedCountry = countryOptions.find(c => c.value === registrationCountry);

  const toggleBusinessType = (val: string) => {
    setBusinessTypes(prev => prev.includes(val) ? prev.filter(v => v !== val) : [...prev, val]);
    haptic(Haptics.ImpactFeedbackStyle.Light);
  };

  const toggleServiceScope = (val: string) => {
    setServiceScopes(prev => prev.includes(val) ? prev.filter(v => v !== val) : [...prev, val]);
    haptic(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleVerifyOtp = () => {
    if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setOtpVerified(true);
    setTimeout(() => {
      const next = step + 1;
      setStep(next);
      animateStep(next);
    }, 400);
  };

  const getTypeLabel = () => {
    if (userType === "citizen") return language === "lo" ? "ຜູ້ໃຊ້ທົ່ວໄປ" : "General User";
    return language === "lo" ? "ບໍລິສັດ / ນິຕິບຸກຄົນ" : "Company / Legal Entity";
  };

  const getTypeColor = () => {
    // Registration is company-only now — drop the cyan COMPANY_COLOR and
    // use the MTS primary blue everywhere (step indicator, success avatar,
    // user-type chip if it ever re-renders). Keeps the brand consistent.
    return PRIMARY;
  };

  const displayName = () => {
    if (userType === "company") return companyName || adminFullName;
    return `${firstName} ${lastName}`.trim() || "-";
  };

  const needsApproval = userType === "company";

  const renderSuccessPopup = () => (
    <Modal visible={registered} animationType="fade" transparent>
      <View style={styles.successOverlay}>
        <View style={[styles.successPopup, { backgroundColor: isDark ? "#1a1d35" : "#fff" }]}>
          <View style={[styles.successIconCircle, { backgroundColor: "#10b981" }]}>
            <Ionicons name="checkmark" size={36} color="#fff" />
          </View>
          <Text style={[styles.successPopupTitle, { color: textColor }]}>
            {language === "lo" ? "ລົງທະບຽນສຳເລັດ!" : "Registration Successful!"}
          </Text>

          <View style={styles.successUserInfo}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={styles.successPopupAvatar} />
            ) : (
              <View style={[styles.successPopupAvatar, { backgroundColor: getTypeColor() + "15", alignItems: "center", justifyContent: "center" }]}>
                <Ionicons name={userType === "company" ? "business" : "person"} size={22} color={getTypeColor()} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <View style={[styles.typeBadgeSmall, { backgroundColor: getTypeColor() + "12", alignSelf: "flex-start", marginBottom: 3 }]}>
                <Text style={[styles.typeBadgeSmallText, { color: getTypeColor() }]}>{getTypeLabel()}</Text>
              </View>
              <Text style={[styles.successPopupName, { color: textColor }]}>{displayName()}</Text>
              <Text style={[styles.successPopupPhone, { color: textSecondary }]}>{fullPhone}</Text>
            </View>
          </View>

          {needsApproval ? (
            <View style={[styles.successNoticeBox, { backgroundColor: isDark ? "rgba(245,158,11,0.1)" : "rgba(245,158,11,0.06)", borderColor: isDark ? "rgba(245,158,11,0.2)" : "rgba(245,158,11,0.15)" }]}>
              <Ionicons name="time" size={20} color="#f59e0b" style={{ marginTop: 1 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.successNoticeTitle, { color: isDark ? "#fbbf24" : "#b45309" }]}>
                  {language === "lo" ? "ລໍຖ້າການອະນຸມັດ" : "Pending Approval"}
                </Text>
                <Text style={[styles.successNoticeText, { color: isDark ? "rgba(255,255,255,0.7)" : "rgba(0,0,0,0.55)" }]}>
                  {language === "lo"
                    ? "ພະນັກງານຈະກວດສອບເອກະສານ ແລະ ອະນຸມັດພາຍໃນ 24 ຊົ່ວໂມງ (ໂມງລັດຖະການ)"
                    : "Staff will verify your documents and approve within 24 hours (business hours)"}
                </Text>
              </View>
            </View>
          ) : (
            <Text style={[styles.successReadyText, { color: textSecondary }]}>
              {language === "lo" ? "ບັນຊີຂອງທ່ານພ້ອມໃຊ້ງານແລ້ວ" : "Your account is ready to use"}
            </Text>
          )}

          <Pressable
            style={({ pressed }) => [styles.primaryBtn, { width: "100%", marginTop: 20 }, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
            onPress={() => { haptic(Haptics.ImpactFeedbackStyle.Medium); router.replace("/(auth)/login"); }}
            testID="go-login-btn"
          >
            <Ionicons name="log-in-outline" size={20} color="#fff" />
            <Text style={styles.primaryBtnText}>{language === "lo" ? "ເຂົ້າສູ່ລະບົບ" : "Login"}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );

  const renderCircularStep = () => {
    const displayStep = showConfirmation ? totalSteps : step;
    const progress = displayStep / totalSteps;
    const size = 40;
    const strokeWidth = 3;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference * (1 - progress);

    return (
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Svg width={size} height={size} style={{ position: "absolute" }}>
          <Circle cx={size / 2} cy={size / 2} r={radius} stroke="rgba(0,0,0,0.08)" strokeWidth={strokeWidth} fill="none" />
          <Circle cx={size / 2} cy={size / 2} r={radius} stroke={showConfirmation ? "#10b981" : getTypeColor()} strokeWidth={strokeWidth} fill="none" strokeDasharray={`${circumference}`} strokeDashoffset={strokeDashoffset} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        </Svg>
        <Text style={{ fontSize: 12, fontWeight: "600", color: textColor }}>{displayStep}/{totalSteps}</Text>
      </View>
    );
  };

  const renderStep1UserType = () => {
    const lo = language === "lo";
    const types: { key: UserType; icon: any; color: string; lo: string; en: string; goalLo: string; goalEn: string; featuresLo: string[]; featuresEn: string[] }[] = [
      {
        key: "citizen", icon: "person", color: PRIMARY,
        lo: "ຜູ້ໃຊ້ທົ່ວໄປ", en: "General User",
        goalLo: "ເຂົ້າໃຊ້ບໍລິການທຸກຢ່າງຂອງ MTS",
        goalEn: "Access all services of MTS",
        featuresLo: ["ຂໍອະນຸຍາດປຸກສ້າງ", "ບໍລິການນ້ຳປະປາ", "ບໍລິການຂີ້ເຫຍື້ອ", "ທະບຽນລົດ / ຊື້ຂາຍປ້າຍ", "ໃບຂັບຂີ່ / ກວດເຕັກນິກ", "ປະກັນໄພ / ແຈ້ງເຫດ", "ຈອງຄິວ / E-Wallet", "ບໍລິການທີ່ປຶກສາ"],
        featuresEn: ["Building permits", "Water supply service", "Waste collection", "Vehicle registration / Plates", "Driver's license / Inspection", "Insurance / Incident reports", "Queue booking / E-Wallet", "Consulting services"],
      },
      {
        key: "company", icon: "business", color: COMPANY_COLOR,
        lo: "ບໍລິສັດ / ນິຕິບຸກຄົນ", en: "Company / Legal Entity",
        goalLo: "ຈັດການທຸລະກິດ ແລະ ບໍລິການຂອງບໍລິສັດຜ່ານລະບົບກະຊວງ",
        goalEn: "Manage your business operations and services through the ministry system",
        featuresLo: ["ຂໍໃບອະນຸຍາດກໍ່ສ້າງ / ພັດທະນາໂຄງການ", "ຮັບ-ສົ່ງເອກະສານ ແລະ ສັນຍາກັບໜ່ວຍງານລັດ", "ຈັດການໃບອະນຸຍາດ ແລະ ສະຖານະການອະນຸມັດ", "ບໍລິການນ້ຳ / ຂີ້ເຫຍື້ອ / ຖະໜົນ / ຂົນສົ່ງ", "ຕິດຕາມໂຄງການ ແລະ ລາຍງານ", "ຈັດການພະນັກງານ ແລະ ຜູ້ໃຊ້ໃນອົງກອນ"],
        featuresEn: ["Apply for construction / development permits", "Submit & receive documents and government contracts", "Manage permits and approval statuses", "Water / Waste / Roads / Transport services", "Track projects and reports", "Manage staff and organization users"],
      },
    ];

    return (
      <View style={styles.stepContent}>
        <View style={styles.stepHeader}>
          <Text style={[styles.stepTitle, { color: textColor }]}>{lo ? "ເລືອກປະເພດຜູ້ໃຊ້ງານ" : "Choose User Type"}</Text>
          <Text style={[styles.stepSubtitle, { color: textSecondary }]}>{lo ? "ກະລຸນາເລືອກປະເພດບັນຊີຂອງທ່ານເພື່ອລົງທະບຽນ" : "Please select your account type to register"}</Text>
        </View>

        {types.map((tp) => {
          const sel = userType === tp.key;
          const features = lo ? tp.featuresLo : tp.featuresEn;
          return (
            <Pressable
              key={tp.key}
              style={[styles.typeCard, { backgroundColor: sel ? tp.color + "08" : inputBg, borderColor: sel ? tp.color : inputBorder }, sel && { borderWidth: 2 }]}
              onPress={() => { setUserType(tp.key as UserType); haptic(Haptics.ImpactFeedbackStyle.Light); }}
              testID={`user-type-${tp.key}`}
            >
              {sel && <Ionicons name="checkmark-circle" size={22} color={tp.color} style={styles.typeCheckIcon} />}
              <View style={styles.typeCardHeader}>
                <View style={[styles.typeIconLarge, { backgroundColor: sel ? tp.color + "18" : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)") }]}>
                  <Ionicons name={tp.icon} size={22} color={sel ? tp.color : textMuted} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.typeNameBold, { color: sel ? tp.color : textColor }]}>{lo ? tp.lo : tp.en}</Text>
                </View>
              </View>
              {sel && (
                <View style={[styles.typeFeaturesBox, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)", borderColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]}>
                  {features.map((feat, idx) => (
                    <View key={idx} style={styles.typeFeatureRow}>
                      <Ionicons name="checkmark-circle" size={14} color={tp.color} style={{ marginTop: 1 }} />
                      <Text style={[styles.typeFeatureText, { color: textColor }]}>{feat}</Text>
                    </View>
                  ))}
                </View>
              )}
            </Pressable>
          );
        })}

        <Pressable
          style={({ pressed }) => [styles.primaryBtn, !canProceedStep1 && styles.btnDisabled, pressed && !!canProceedStep1 && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
          onPress={goNext}
          disabled={!canProceedStep1}
          testID="continue-step1"
        >
          <Text style={styles.primaryBtnText}>{lo ? "ດຳເນີນການຕໍ່" : "Continue"}</Text>
        </Pressable>

        <View style={styles.step1Footer}>
          <Text style={[styles.step1FooterText, { color: textSecondary }]}>
            {lo ? "ມີບັນຊີແລ້ວ ? " : "Already have an account? "}
            <Text style={styles.step1FooterLink} onPress={() => router.back()}>{lo ? "ເຂົ້າສູ່ລະບົບ" : "Login"}</Text>
          </Text>
        </View>
      </View>
    );
  };

  const renderStep2Phone = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: textColor }]}>{language === "lo" ? "ຢືນຢັນເບີໂທລະສັບ" : "Verify Phone Number"}</Text>
        <Text style={[styles.stepSubtitle, { color: textSecondary }]}>{language === "lo" ? "ປ້ອນເບີໂທລະສັບເພື່ອຮັບລະຫັດ OTP" : "Enter your phone number to receive OTP"}</Text>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ເບີໂທ" : "Phone"}</Text>
        <View style={styles.inputRow}>
          <View style={[styles.countryCode, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <Text style={[styles.countryCodeText, { color: textColor }]}>+856</Text>
          </View>
          <View style={[styles.phoneInput, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput
              style={[styles.input, { color: textColor }]}
              placeholder="20 XXXX XXXX"
              placeholderTextColor={textMuted}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              testID="reg-phone"
            />
          </View>
        </View>
      </View>

      <View style={[styles.hintBox, { backgroundColor: hintBg, borderColor: hintBorder }]}>
        <Ionicons name="information-circle-outline" size={16} color={PRIMARY} style={{ marginTop: 1 }} />
        <Text style={[styles.hintText, { color: textSecondary }]}>
          {language === "lo" ? "ລະຫັດ OTP ຈະຖືກສົ່ງໄປທາງ SMS" : "An OTP code will be sent via SMS"}
        </Text>
      </View>

      <Pressable
        style={({ pressed }) => [styles.sendOtpBtn, phone.length < 8 && styles.btnDisabled, pressed && phone.length >= 8 && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
        onPress={sendOtp}
        disabled={phone.length < 8}
        testID="send-otp-btn"
      >
        <Ionicons name="paper-plane-outline" size={16} color="#fff" />
        <Text style={styles.sendOtpBtnText}>{language === "lo" ? "ສົ່ງລະຫັດ OTP" : "Send OTP"}</Text>
      </Pressable>
    </View>
  );

  const renderStep2Otp = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: textColor }]}>{language === "lo" ? "ຢືນຢັນລະຫັດ OTP" : "Verify OTP"}</Text>
        <Text style={[styles.stepSubtitle, { color: textSecondary }]}>{language === "lo" ? "ປ້ອນລະຫັດ 6 ຫຼັກ" : "Enter the 6-digit code"}</Text>
      </View>

      <View style={[styles.otpPhoneBadge, { backgroundColor: otpBadgeBg, borderColor: otpBadgeBorder }]}>
        <Ionicons name="call-outline" size={16} color={PRIMARY} />
        <Text style={[styles.otpPhoneText, { color: textColor }]}>+856 {phone}</Text>
        <Pressable onPress={() => { setOtpSent(false); setOtp(["", "", "", "", "", ""]); }} hitSlop={8}>
          <Text style={[styles.otpChangeText, { color: PRIMARY }]}>{language === "lo" ? "ແກ້ໄຂ" : "Change"}</Text>
        </Pressable>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ລະຫັດ OTP (6 ຫຼັກ)" : "OTP Code (6 digits)"}</Text>
        <View style={styles.otpRow}>
          {otp.map((digit, i) => (
            <TextInput
              key={i}
              ref={(ref) => { otpRefs.current[i] = ref; }}
              style={[styles.otpBox, { backgroundColor: inputBg, borderColor: digit ? PRIMARY : inputBorder, color: textColor }]}
              value={digit}
              onChangeText={(txt) => handleOtpChange(txt.slice(-1), i)}
              onKeyPress={({ nativeEvent }) => handleOtpKeyPress(nativeEvent.key, i)}
              keyboardType="number-pad"
              maxLength={1}
              textAlign="center"
              testID={`otp-${i}`}
            />
          ))}
        </View>
      </View>

      <Pressable
        style={({ pressed }) => [styles.sendOtpBtn, otp.join("").length < 6 && styles.btnDisabled, pressed && otp.join("").length === 6 && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
        onPress={handleVerifyOtp}
        disabled={otp.join("").length < 6}
        testID="verify-otp-btn"
      >
        <Ionicons name="checkmark-circle-outline" size={16} color="#fff" />
        <Text style={styles.sendOtpBtnText}>{language === "lo" ? "ຢືນຢັນ" : "Verify"}</Text>
      </Pressable>

      <Pressable onPress={sendOtp} style={styles.resendRow}>
        <Ionicons name="refresh-outline" size={14} color={PRIMARY} />
        <Text style={styles.resendText}>{language === "lo" ? "ສົ່ງລະຫັດອີກຄັ້ງ" : "Resend code"}</Text>
      </Pressable>
    </View>
  );

  const renderUserTypeChip = () => {
    const color = getTypeColor();
    const label = getTypeLabel();
    const icon = userType === "company" ? "business" : "person";
    return (
      <View style={[styles.userTypeChip, { backgroundColor: color + "12", borderColor: color + "30" }]}>
        <Ionicons name={icon as any} size={14} color={color} />
        <Text style={[styles.userTypeChipText, { color }]}>{label}</Text>
      </View>
    );
  };

  const renderStep3Citizen = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: textColor }]}>{language === "lo" ? "ຂໍ້ມູນສ່ວນຕົວ" : "Personal Information"}</Text>
        <Text style={[styles.stepSubtitle, { color: textSecondary }]}>{language === "lo" ? "ກະລຸນາປ້ອນຂໍ້ມູນຂອງທ່ານ" : "Please enter your personal details"}</Text>
      </View>

      {renderUserTypeChip()}

      <Pressable style={styles.avatarPicker} onPress={() => pickImage(setProfileImage, [1, 1])}>
        {profileImage ? (
          <Image source={{ uri: profileImage }} style={styles.avatarImage} />
        ) : (
          <View style={[styles.avatarPlaceholder, { backgroundColor: avatarPlaceholderBg }]}>
            <Ionicons name="camera" size={28} color={textMuted} />
          </View>
        )}
        <View style={[styles.avatarBadge, { borderColor: isDark ? "#1a1640" : "#fff" }]}>
          <Ionicons name="add" size={14} color="#fff" />
        </View>
        <Text style={[styles.avatarLabel, { color: textSecondary }]}>{language === "lo" ? "ອັບໂຫຼດຮູບ" : "Upload Photo"}</Text>
      </Pressable>

      <View style={styles.nameRow}>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>{t.auth.firstName}</Text>
          <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ຊື່" : "First name"} placeholderTextColor={textMuted} value={firstName} onChangeText={setFirstName} testID="reg-firstname" />
          </View>
        </View>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>{t.auth.lastName}</Text>
          <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ນາມສະກຸນ" : "Last name"} placeholderTextColor={textMuted} value={lastName} onChangeText={setLastName} testID="reg-lastname" />
          </View>
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{t.auth.gender}</Text>
        <View style={styles.genderRow}>
          {genderOptions.map((g) => (
            <Pressable
              key={g.value}
              style={[styles.genderOption, { backgroundColor: inputBg, borderColor: gender === g.value ? PRIMARY : inputBorder }, gender === g.value && { borderWidth: 2 }]}
              onPress={() => { setGender(g.value); haptic(Haptics.ImpactFeedbackStyle.Light); }}
            >
              <Ionicons name={g.icon as any} size={18} color={gender === g.value ? PRIMARY : textMuted} />
              <Text style={[styles.genderText, { color: gender === g.value ? PRIMARY : textColor }]}>{g.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ທີ່ຢູ່" : "Address"}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="location-outline" size={18} color={textMuted} style={styles.inputIcon} />
          <TextInput
            style={[styles.input, { color: textColor }]}
            placeholder={language === "lo" ? "ບ້ານ, ເມືອງ, ແຂວງ (ບໍ່ບັງຄັບ)" : "Village, District, Province (optional)"}
            placeholderTextColor={textMuted}
            value={citizenAddress}
            onChangeText={setCitizenAddress}
          />
        </View>
      </View>
    </View>
  );

  const renderCompanyStep2BasicInfo = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: textColor }]}>{language === "lo" ? "ຂໍ້ມູນພື້ນຖານອົງກອນ" : "Basic Organization Info"}</Text>
        <Text style={[styles.stepSubtitle, { color: textSecondary }]}>{language === "lo" ? "ກະລຸນາປ້ອນຂໍ້ມູນບໍລິສັດຂອງທ່ານ" : "Please enter your company details"}</Text>
      </View>

      {renderUserTypeChip()}

      <Pressable style={styles.avatarPicker} onPress={() => pickImage(setCompanyLogo, [1, 1])}>
        {companyLogo ? (
          <Image source={{ uri: companyLogo }} style={styles.avatarImage} />
        ) : (
          <View style={[styles.avatarPlaceholder, { backgroundColor: COMPANY_COLOR + "12" }]}>
            <Ionicons name="business" size={28} color={COMPANY_COLOR} />
          </View>
        )}
        <View style={[styles.avatarBadge, { borderColor: isDark ? "#1a1640" : "#fff", backgroundColor: COMPANY_COLOR }]}>
          <Ionicons name="add" size={14} color="#fff" />
        </View>
        <Text style={[styles.avatarLabel, { color: textSecondary }]}>{language === "lo" ? "ໂລໂກ້ບໍລິສັດ" : "Company Logo"}</Text>
      </Pressable>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ຊື່ບໍລິສັດ (ລາວ) *" : "Company Name (Lao) *"}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="business-outline" size={20} color={textMuted} style={styles.inputIcon} />
          <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ປ້ອນຊື່ບໍລິສັດ" : "Enter company name"} placeholderTextColor={textMuted} value={companyName} onChangeText={setCompanyName} />
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ຊື່ບໍລິສັດ (ອັງກິດ) *" : "Company Name (English) *"}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="globe-outline" size={20} color={textMuted} style={styles.inputIcon} />
          <TextInput style={[styles.input, { color: textColor }]} placeholder="Company name in English" placeholderTextColor={textMuted} value={companyNameEn} onChangeText={setCompanyNameEn} />
        </View>
      </View>

      <View style={styles.nameRow}>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ເລກທະບຽນວິສາຫະກິດ *" : "Reg. Number *"}</Text>
          <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <Ionicons name="document-text-outline" size={18} color={textMuted} style={styles.inputIcon} />
            <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ເລກທະບຽນ" : "Reg #"} placeholderTextColor={textMuted} value={companyRegNumber} onChangeText={setCompanyRegNumber} />
          </View>
        </View>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ *" : "Tax ID *"}</Text>
          <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <Ionicons name="receipt-outline" size={18} color={textMuted} style={styles.inputIcon} />
            <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ເລກອາກອນ" : "Tax ID"} placeholderTextColor={textMuted} value={taxId} onChangeText={setTaxId} />
          </View>
        </View>
      </View>

      <View style={styles.nameRow}>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ວັນທີຈົດທະບຽນ" : "Registration Date"}</Text>
          <Pressable
            style={[styles.datePickerBtn, { backgroundColor: inputBg, borderColor: inputBorder }]}
            onPress={() => setShowRegistrationDatePicker(true)}
          >
            <Ionicons name="calendar-outline" size={18} color={textMuted} />
            <Text style={[styles.datePickerText, { color: registrationDate ? textColor : textMuted }]}>
              {registrationDate || (language === "lo" ? "ເລືອກວັນທີ" : "Select date")}
            </Text>
          </Pressable>
        </View>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ປະເທດທີ່ຈົດທະບຽນ" : "Registration Country"}</Text>
          <Pressable
            style={[styles.dropdownTrigger, { backgroundColor: inputBg, borderColor: showCountryDropdown ? COMPANY_COLOR : inputBorder }]}
            onPress={() => { setShowCountryDropdown(!showCountryDropdown); haptic(Haptics.ImpactFeedbackStyle.Light); }}
          >
            <RNText style={{ fontSize: 20, marginRight: 8 }}>{selectedCountry?.flag || "\u{1F1F1}\u{1F1E6}"}</RNText>
            <Text style={[{ flex: 1, fontSize: 14, color: textColor }]}>{selectedCountry ? (language === "lo" ? selectedCountry.lo : selectedCountry.en) : ""}</Text>
            <Ionicons name={showCountryDropdown ? "chevron-up" : "chevron-down"} size={18} color={textMuted} />
          </Pressable>
          {showCountryDropdown && (
            <ScrollView style={[styles.dropdownList, { backgroundColor: isDark ? "rgba(30,33,58,0.95)" : "#fff", borderColor: inputBorder, maxHeight: 200 }]} nestedScrollEnabled>
              {countryOptions.map((c) => {
                const sel = registrationCountry === c.value;
                return (
                  <Pressable
                    key={c.value}
                    style={[styles.dropdownItem, sel && { backgroundColor: COMPANY_COLOR + "10" }]}
                    onPress={() => { setRegistrationCountry(c.value); setShowCountryDropdown(false); haptic(Haptics.ImpactFeedbackStyle.Light); }}
                  >
                    <RNText style={{ fontSize: 20, marginRight: 10 }}>{c.flag}</RNText>
                    <Text style={[{ flex: 1, fontSize: 14, color: sel ? COMPANY_COLOR : textColor }]}>{language === "lo" ? c.lo : c.en}</Text>
                    {sel && <Ionicons name="checkmark" size={18} color={COMPANY_COLOR} />}
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>
      </View>

      <View style={[styles.sectionDivider, { borderBottomColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}>
        <Text style={[styles.sectionDividerText, { color: textSecondary }]}>{language === "lo" ? "ທີ່ຢູ່ ແລະ ການຕິດຕໍ່" : "Address & Contact"}</Text>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ທີ່ຢູ່ບໍລິສັດ" : "Company Address"}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder, alignItems: "center" }]}>
          <Ionicons name="location-outline" size={20} color={textMuted} style={styles.inputIcon} />
          <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ທີ່ຢູ່ (ບໍ່ບັງຄັບ)" : "Address (optional)"} placeholderTextColor={textMuted} value={companyAddress} onChangeText={setCompanyAddress} />
        </View>
      </View>

      <View style={styles.nameRow}>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ແຂວງ" : "Province"}</Text>
          <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ແຂວງ" : "Province"} placeholderTextColor={textMuted} value={companyProvince} onChangeText={setCompanyProvince} />
          </View>
        </View>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ເມືອງ" : "District"}</Text>
          <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ເມືອງ" : "District"} placeholderTextColor={textMuted} value={companyDistrict} onChangeText={setCompanyDistrict} />
          </View>
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ເບີໂທບໍລິສັດ *" : "Company Phone *"}</Text>
        <View style={styles.inputRow}>
          <View style={[styles.countryCode, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <Text style={[styles.countryCodeText, { color: textColor }]}>+856</Text>
          </View>
          <View style={[styles.phoneInput, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput style={[styles.input, { color: textColor }]} placeholder="20 XXXX XXXX" placeholderTextColor={textMuted} value={companyPhone} onChangeText={setCompanyPhone} keyboardType="phone-pad" />
          </View>
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>Email *</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="mail-outline" size={18} color={textMuted} style={styles.inputIcon} />
          <TextInput style={[styles.input, { color: textColor }]} placeholder="company@email.com" placeholderTextColor={textMuted} value={companyEmail} onChangeText={setCompanyEmail} keyboardType="email-address" autoCapitalize="none" />
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ເວັບໄຊ (ບໍ່ບັງຄັບ)" : "Website (optional)"}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="link-outline" size={20} color={textMuted} style={styles.inputIcon} />
          <TextInput style={[styles.input, { color: textColor }]} placeholder="www.example.com" placeholderTextColor={textMuted} value={companyWebsite} onChangeText={setCompanyWebsite} autoCapitalize="none" />
        </View>
      </View>

      <DatePickerModal
        visible={showRegistrationDatePicker}
        onClose={() => setShowRegistrationDatePicker(false)}
        onSelect={(dateStr) => setRegistrationDate(dateStr)}
        value={registrationDate}
        mode="full"
        minYear={1950}
        maxYear={new Date().getFullYear()}
      />
    </View>
  );

  const renderCompanyStep3LegalAndBusiness = () => {
    const selectedOption = legalStructureOptions.find(o => o.value === legalStructure);
    const groups = ["construction", "design", "operator", "transport"];
    return (
      <View style={styles.stepContent}>
        <View style={styles.stepHeader}>
          <Text style={[styles.stepTitle, { color: textColor }]}>{language === "lo" ? "ປະເພດອົງກອນ ແລະ ທຸລະກິດ" : "Organization & Business Type"}</Text>
          <Text style={[styles.stepSubtitle, { color: textSecondary }]}>{language === "lo" ? "ກຳນົດປະເພດນິຕິບຸກຄົນ, ທຸລະກິດ ແລະ ຂອບເຂດບໍລິການ" : "Define legal structure, business type and service scope"}</Text>
        </View>

        {renderUserTypeChip()}

        <View style={[styles.companyFormSection, { backgroundColor: isDark ? "rgba(31,211,224,0.04)" : "rgba(31,211,224,0.03)", borderColor: isDark ? "rgba(31,211,224,0.12)" : "rgba(31,211,224,0.08)" }]}>
          <View style={styles.companyFormSectionHeader}>
            <View style={[styles.companyFormSectionIcon, { backgroundColor: COMPANY_COLOR + "15" }]}>
              <Ionicons name="briefcase" size={16} color={COMPANY_COLOR} />
            </View>
            <Text style={[styles.companyFormSectionTitle, { color: textColor }]}>{language === "lo" ? "ປະເພດນິຕິບຸກຄົນ" : "Legal Structure"}</Text>
          </View>

          <Pressable
            style={[styles.dropdownTrigger, { backgroundColor: inputBg, borderColor: showLegalDropdown ? COMPANY_COLOR : inputBorder }]}
            onPress={() => { setShowLegalDropdown(!showLegalDropdown); haptic(Haptics.ImpactFeedbackStyle.Light); }}
          >
            <Ionicons name="briefcase-outline" size={20} color={legalStructure ? COMPANY_COLOR : textMuted} style={styles.inputIcon} />
            <Text style={[styles.dropdownTriggerText, { color: legalStructure ? textColor : textMuted }]}>
              {selectedOption ? (language === "lo" ? selectedOption.lo : selectedOption.en) : (language === "lo" ? "ເລືອກປະເພດນິຕິບຸກຄົນ" : "Select legal structure")}
            </Text>
            <Ionicons name={showLegalDropdown ? "chevron-up" : "chevron-down"} size={20} color={textMuted} />
          </Pressable>

          {showLegalDropdown && (
            <View style={[styles.dropdownList, { backgroundColor: isDark ? "rgba(30,33,58,0.95)" : "rgba(255,255,255,0.95)", borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)" }]}>
              {legalStructureOptions.map((opt) => {
                const sel = legalStructure === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    style={[styles.dropdownItem, sel && { backgroundColor: COMPANY_COLOR + "10" }]}
                    onPress={() => { setLegalStructure(opt.value); setShowLegalDropdown(false); haptic(Haptics.ImpactFeedbackStyle.Light); }}
                  >
                    <View style={[styles.radioCircle, { borderColor: sel ? COMPANY_COLOR : textMuted }]}>
                      {sel && <View style={[styles.radioInner, { backgroundColor: COMPANY_COLOR }]} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.dropdownItemText, { color: sel ? COMPANY_COLOR : textColor }]}>{language === "lo" ? opt.lo : opt.en}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        <View style={[styles.companyFormSection, { backgroundColor: isDark ? "rgba(31,211,224,0.04)" : "rgba(31,211,224,0.03)", borderColor: isDark ? "rgba(31,211,224,0.12)" : "rgba(31,211,224,0.08)" }]}>
          <View style={styles.companyFormSectionHeader}>
            <View style={[styles.companyFormSectionIcon, { backgroundColor: COMPANY_COLOR + "15" }]}>
              <Ionicons name="construct" size={16} color={COMPANY_COLOR} />
            </View>
            <Text style={[styles.companyFormSectionTitle, { color: textColor }]}>{language === "lo" ? "ປະເພດທຸລະກິດ" : "Business Category"}</Text>
            <View style={[styles.companyBadge, { backgroundColor: COMPANY_COLOR + "12" }]}>
              <Text style={[styles.companyBadgeText, { color: COMPANY_COLOR }]}>{language === "lo" ? "ເລືອກຫຼາຍໄດ້" : "Multi-select"}</Text>
            </View>
          </View>

          {groups.map((group) => {
            const items = allBusinessTypes.filter(bt => bt.group === group);
            const groupLabel = businessGroupLabels[group];
            return (
              <View key={group} style={{ marginBottom: 12 }}>
                <Text style={[styles.companyGroupLabel, { color: COMPANY_COLOR }]}>{language === "lo" ? groupLabel.lo : groupLabel.en}</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {items.map((bt) => {
                    const sel = businessTypes.includes(bt.value);
                    return (
                      <Pressable
                        key={bt.value}
                        style={[styles.companyChip, { backgroundColor: sel ? COMPANY_COLOR + "12" : inputBg, borderColor: sel ? COMPANY_COLOR : inputBorder }, sel && { borderWidth: 2 }]}
                        onPress={() => toggleBusinessType(bt.value)}
                      >
                        <Ionicons name={bt.icon as any} size={15} color={sel ? COMPANY_COLOR : textMuted} />
                        <Text style={[styles.companyChipText, { color: sel ? COMPANY_COLOR : textColor }]}>{bt.label[language]}</Text>
                        {sel && <Ionicons name="checkmark-circle" size={13} color={COMPANY_COLOR} />}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>

        <View style={[styles.companyFormSection, { backgroundColor: isDark ? "rgba(31,211,224,0.04)" : "rgba(31,211,224,0.03)", borderColor: isDark ? "rgba(31,211,224,0.12)" : "rgba(31,211,224,0.08)" }]}>
          <View style={styles.companyFormSectionHeader}>
            <View style={[styles.companyFormSectionIcon, { backgroundColor: COMPANY_COLOR + "15" }]}>
              <Ionicons name="apps" size={16} color={COMPANY_COLOR} />
            </View>
            <Text style={[styles.companyFormSectionTitle, { color: textColor }]}>{language === "lo" ? "ຂອບເຂດບໍລິການ" : "Service Scope"}</Text>
            <View style={[styles.companyBadge, { backgroundColor: COMPANY_COLOR + "12" }]}>
              <Text style={[styles.companyBadgeText, { color: COMPANY_COLOR }]}>{language === "lo" ? "ເລືອກຫຼາຍໄດ້" : "Multi-select"}</Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {serviceScopeOptions.map((sc) => {
              const sel = serviceScopes.includes(sc.value);
              return (
                <Pressable
                  key={sc.value}
                  style={[styles.companyChip, { backgroundColor: sel ? COMPANY_COLOR + "12" : inputBg, borderColor: sel ? COMPANY_COLOR : inputBorder }, sel && { borderWidth: 2 }]}
                  onPress={() => toggleServiceScope(sc.value)}
                >
                  <Ionicons name={sc.icon as any} size={15} color={sel ? COMPANY_COLOR : textMuted} />
                  <Text style={[styles.companyChipText, { color: sel ? COMPANY_COLOR : textColor }]}>{language === "lo" ? sc.lo : sc.en}</Text>
                  {sel && <Ionicons name="checkmark-circle" size={13} color={COMPANY_COLOR} />}
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.hintBox, { backgroundColor: COMPANY_COLOR + "06", borderColor: COMPANY_COLOR + "15", marginTop: 12 }]}>
            <Ionicons name="information-circle-outline" size={16} color={COMPANY_COLOR} style={{ marginTop: 1 }} />
            <Text style={[styles.hintText, { color: textSecondary }]}>
              {language === "lo" ? "ກຳນົດໂມດູນທີ່ຈະເປີດໃຫ້ບໍລິສັດໃຊ້" : "Determines modules available to the company"}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderCompanyStep4Documents = () => {
    const docItems = [
      { label: { lo: "ໃບທະບຽນບໍລິສັດ", en: "Company Registration Certificate" }, state: companyRegDoc, setter: setCompanyRegDoc },
      { label: { lo: "ໃບອະນຸຍາດປະກອບກິດຈະການ", en: "Business License" }, state: businessLicenseDoc, setter: setBusinessLicenseDoc },
      { label: { lo: "ໜັງສືແຕ່ງຕັ້ງຜູ້ມີອຳນາດລົງນາມ", en: "Authorization Letter" }, state: authorizationDoc, setter: setAuthorizationDoc },
      { label: { lo: "ເອກະສານພາສີ", en: "Tax Document" }, state: taxDocument, setter: setTaxDocument },
      { label: { lo: "ສັນຍາກັບໜ່ວຍງານລັດ (ຖ້າມີ)", en: "Government Contract (if any)" }, state: govContractDoc, setter: setGovContractDoc },
    ];

    return (
      <View style={styles.stepContent}>
        <View style={styles.stepHeader}>
          <Text style={[styles.stepTitle, { color: textColor }]}>{language === "lo" ? "ອັບໂຫຼດເອກະສານ" : "Upload Documents"}</Text>
          <Text style={[styles.stepSubtitle, { color: textSecondary }]}>{language === "lo" ? "ອັບໂຫຼດເອກະສານປະກອບການລົງທະບຽນ" : "Upload supporting registration documents"}</Text>
        </View>

        {renderUserTypeChip()}

        {docItems.map((doc, idx) => (
          <View key={idx} style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? doc.label.lo : doc.label.en}</Text>
            {doc.state ? (
              <View style={[styles.docUploadBoxFull, { borderColor: COMPANY_COLOR, position: "relative" }]}>
                <Image source={{ uri: doc.state }} style={styles.docImageFull} />
                <Pressable
                  style={[styles.docDeleteBtn, { backgroundColor: "rgba(239,68,68,0.9)" }]}
                  onPress={() => { doc.setter(null); haptic(Haptics.ImpactFeedbackStyle.Light); }}
                >
                  <Ionicons name="trash-outline" size={16} color="#fff" />
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={[styles.docUploadBoxFull, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#f8fafc", borderColor: isDark ? "rgba(255,255,255,0.12)" : "#e2e8f0" }]}
                onPress={() => pickImage(doc.setter, [4, 3])}
              >
                <Ionicons name="cloud-upload-outline" size={24} color={COMPANY_COLOR} />
                <Text style={[styles.docUploadLabel, { color: textMuted }]}>{language === "lo" ? "ແຕະເພື່ອອັບໂຫຼດ" : "Tap to upload"}</Text>
              </Pressable>
            )}
          </View>
        ))}

        <View style={[styles.hintBox, { backgroundColor: COMPANY_COLOR + "06", borderColor: COMPANY_COLOR + "15" }]}>
          <Ionicons name="shield-checkmark-outline" size={16} color={COMPANY_COLOR} style={{ marginTop: 1 }} />
          <Text style={[styles.hintText, { color: textSecondary }]}>
            {language === "lo" ? "ເອກະສານຂອງທ່ານຈະຖືກເກັບຮັກສາຢ່າງປອດໄພ" : "Your documents will be securely stored"}
          </Text>
        </View>
      </View>
    );
  };

  const renderCompanyStep5Admin = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: textColor }]}>{language === "lo" ? "ຂໍ້ມູນຜູ້ດູແລລະບົບ" : "Organization Admin"}</Text>
        <Text style={[styles.stepSubtitle, { color: textSecondary }]}>{language === "lo" ? "ຕັ້ງຄ່າບັນຊີຜູ້ດູແລລະບົບຂອງອົງກອນ" : "Set up the organization admin account"}</Text>
      </View>

      {renderUserTypeChip()}

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ຊື່ ແລະ ນາມສະກຸນ *" : "Full Name *"}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="person-outline" size={20} color={textMuted} style={styles.inputIcon} />
          <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ຊື່ ແລະ ນາມສະກຸນ" : "Full name"} placeholderTextColor={textMuted} value={adminFullName} onChangeText={setAdminFullName} />
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ຕຳແໜ່ງ *" : "Position *"}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="ribbon-outline" size={20} color={textMuted} style={styles.inputIcon} />
          <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ຕຳແໜ່ງ" : "Position"} placeholderTextColor={textMuted} value={adminPosition} onChangeText={setAdminPosition} />
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ເບີໂທ *" : "Phone *"}</Text>
        <View style={styles.inputRow}>
          <View style={[styles.countryCode, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <Text style={[styles.countryCodeText, { color: textColor }]}>+856</Text>
          </View>
          <View style={[styles.phoneInput, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput style={[styles.input, { color: textColor }]} placeholder="20 XXXX XXXX" placeholderTextColor={textMuted} value={adminPhone} onChangeText={setAdminPhone} keyboardType="phone-pad" />
          </View>
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>Email</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="mail-outline" size={18} color={textMuted} style={styles.inputIcon} />
          <TextInput style={[styles.input, { color: textColor }]} placeholder="admin@email.com" placeholderTextColor={textMuted} value={adminEmail} onChangeText={setAdminEmail} keyboardType="email-address" autoCapitalize="none" />
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ສຳເນົາບັດປະຈຳຕົວ" : "ID Card Copy"}</Text>
        {adminIdCardImage ? (
          <View style={[styles.docUploadBoxFull, { borderColor: COMPANY_COLOR, position: "relative" }]}>
            <Image source={{ uri: adminIdCardImage }} style={styles.docImageFull} />
            <Pressable
              style={[styles.docDeleteBtn, { backgroundColor: "rgba(239,68,68,0.9)" }]}
              onPress={() => { setAdminIdCardImage(null); haptic(Haptics.ImpactFeedbackStyle.Light); }}
            >
              <Ionicons name="trash-outline" size={16} color="#fff" />
            </Pressable>
          </View>
        ) : (
          <Pressable
            style={[styles.docUploadBoxFull, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#f8fafc", borderColor: isDark ? "rgba(255,255,255,0.12)" : "#e2e8f0" }]}
            onPress={() => pickImage(setAdminIdCardImage, [4, 3])}
          >
            <Ionicons name="cloud-upload-outline" size={24} color={COMPANY_COLOR} />
            <Text style={[styles.docUploadLabel, { color: textMuted }]}>{language === "lo" ? "ແຕະເພື່ອອັບໂຫຼດ" : "Tap to upload"}</Text>
          </Pressable>
        )}
      </View>

      <View style={[styles.sectionDivider, { borderBottomColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}>
        <Text style={[styles.sectionDividerText, { color: textSecondary }]}>{language === "lo" ? "ຕັ້ງຄ່າຄວາມປອດໄພ" : "Security Setup"}</Text>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{t.auth.password}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="lock-closed" size={20} color={textMuted} style={styles.inputIcon} />
          <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ຢ່າງໜ້ອຍ 6 ຕົວອັກສອນ" : "At least 6 characters"} placeholderTextColor={textMuted} value={password} onChangeText={setPassword} secureTextEntry={!showPassword} />
          <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
            <Ionicons name={showPassword ? "eye-off" : "eye"} size={20} color={textMuted} />
          </Pressable>
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{t.auth.confirmPassword}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="lock-closed" size={20} color={textMuted} style={styles.inputIcon} />
          <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ປ້ອນລະຫັດຜ່ານອີກຄັ້ງ" : "Enter password again"} placeholderTextColor={textMuted} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry={!showConfirmPassword} />
          <Pressable onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={styles.eyeBtn}>
            <Ionicons name={showConfirmPassword ? "eye-off" : "eye"} size={20} color={textMuted} />
          </Pressable>
        </View>
        {confirmPassword.length > 0 && password !== confirmPassword && (
          <Text style={styles.errorText}>{language === "lo" ? "ລະຫັດຜ່ານບໍ່ກົງກັນ" : "Passwords do not match"}</Text>
        )}
      </View>

      <View style={[styles.passwordRules, { backgroundColor: passwordRuleBg }]}>
        <Text style={[styles.passwordRuleTitle, { color: textColor }]}>{language === "lo" ? "ເງື່ອນໄຂລະຫັດຜ່ານ:" : "Password requirements:"}</Text>
        <View style={styles.ruleRow}>
          <Ionicons name={password.length >= 6 ? "checkmark-circle" : "ellipse-outline"} size={16} color={password.length >= 6 ? "#10b981" : textMuted} />
          <Text style={[styles.ruleText, { color: password.length >= 6 ? "#10b981" : textMuted }]}>{language === "lo" ? "ຢ່າງໜ້ອຍ 6 ຕົວອັກສອນ" : "At least 6 characters"}</Text>
        </View>
        <View style={styles.ruleRow}>
          <Ionicons name={/[A-Z]/.test(password) ? "checkmark-circle" : "ellipse-outline"} size={16} color={/[A-Z]/.test(password) ? "#10b981" : textMuted} />
          <Text style={[styles.ruleText, { color: /[A-Z]/.test(password) ? "#10b981" : textMuted }]}>{language === "lo" ? "ມີຕົວພິມໃຫຍ່ 1 ຕົວ" : "At least 1 uppercase letter"}</Text>
        </View>
        <View style={styles.ruleRow}>
          <Ionicons name={/[0-9]/.test(password) ? "checkmark-circle" : "ellipse-outline"} size={16} color={/[0-9]/.test(password) ? "#10b981" : textMuted} />
          <Text style={[styles.ruleText, { color: /[0-9]/.test(password) ? "#10b981" : textMuted }]}>{language === "lo" ? "ມີຕົວເລກ 1 ຕົວ" : "At least 1 number"}</Text>
        </View>
      </View>

      <View style={styles.policySection}>
        <View style={styles.policyRow}>
          <Pressable
            onPress={() => { setAcceptPolicy(!acceptPolicy); if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            hitSlop={8}
          >
            <View style={[styles.policyCheckbox, { borderColor: acceptPolicy ? COMPANY_COLOR : (isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.15)"), backgroundColor: acceptPolicy ? COMPANY_COLOR : "transparent" }]}>
              {acceptPolicy && <Ionicons name="checkmark" size={14} color="#fff" />}
            </View>
          </Pressable>
          <Text style={[styles.policyText, { color: textColor }]}>
            {language === "lo" ? "ຂ້ອຍຍອมຮັບ " : "I accept the "}
            <Text style={[styles.policyLink, { color: COMPANY_COLOR }]} onPress={() => setShowPolicyModal("policy")}>{language === "lo" ? "ນະໂຍບາຍ MTS" : "MTS Policy"}</Text>
          </Text>
        </View>

        <View style={styles.policyRow}>
          <Pressable
            onPress={() => { setAcceptTerms(!acceptTerms); if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            hitSlop={8}
          >
            <View style={[styles.policyCheckbox, { borderColor: acceptTerms ? COMPANY_COLOR : (isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.15)"), backgroundColor: acceptTerms ? COMPANY_COLOR : "transparent" }]}>
              {acceptTerms && <Ionicons name="checkmark" size={14} color="#fff" />}
            </View>
          </Pressable>
          <Text style={[styles.policyText, { color: textColor }]}>
            {language === "lo" ? "ຂ້ອຍຍອມຮັບ " : "I accept the "}
            <Text style={[styles.policyLink, { color: COMPANY_COLOR }]} onPress={() => setShowPolicyModal("terms")}>{language === "lo" ? "ເງື່ອນໄຂການໃຊ້ບໍລິການ" : "Terms of Service"}</Text>
          </Text>
        </View>
      </View>
    </View>
  );

  const renderStep4Documents = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: textColor }]}>{language === "lo" ? "ອັບໂຫຼດເອກະສານ" : "Upload Documents"}</Text>
        <Text style={[styles.stepSubtitle, { color: textSecondary }]}>
          {userType === "company"
            ? (language === "lo" ? "ອັບໂຫຼດໃບທະບຽນບໍລິສັດ ແລະ ເອກະສານຕົວແທນ" : "Upload company registration and representative documents")
            : (language === "lo" ? "ອັບໂຫຼດບັດປະຈຳຕົວ ຫຼື ໜັງສືຜ່ານແດນ" : "Upload ID card or passport")}
        </Text>
      </View>

      {userType === "citizen" && (
        <>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ປະເພດເອກະສານ" : "Document Type"}</Text>
            <View style={[styles.docTypePillRow, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f1f5f9", borderColor: isDark ? "rgba(255,255,255,0.1)" : "#e2e8f0" }]}>
              <Pressable
                style={[styles.docTypePill, docType === "id_card" && [styles.docTypePillActive, { backgroundColor: isDark ? "rgba(0,53,189,0.2)" : "#fff" }]]}
                onPress={() => { setDocType("id_card"); setDocFrontImage(null); setDocBackImage(null); setDocFrontFileName(null); setDocBackFileName(null); setDocFrontFileSize(null); setDocBackFileSize(null); setDocNumber(""); setDocExpiryDate(""); setDocIssueDate(""); haptic(Haptics.ImpactFeedbackStyle.Light); }}
              >
                <Ionicons name="card-outline" size={16} color={docType === "id_card" ? PRIMARY : textMuted} />
                <Text style={[styles.docTypePillText, { color: docType === "id_card" ? PRIMARY : textMuted }]}>{language === "lo" ? "ບັດປະຈຳຕົວ" : "ID Card"}</Text>
              </Pressable>
              <Pressable
                style={[styles.docTypePill, docType === "passport" && [styles.docTypePillActive, { backgroundColor: isDark ? "rgba(0,53,189,0.2)" : "#fff" }]]}
                onPress={() => { setDocType("passport"); setDocFrontImage(null); setDocBackImage(null); setDocFrontFileName(null); setDocBackFileName(null); setDocFrontFileSize(null); setDocBackFileSize(null); setDocNumber(""); setDocExpiryDate(""); setDocIssueDate(""); haptic(Haptics.ImpactFeedbackStyle.Light); }}
              >
                <Ionicons name="book-outline" size={16} color={docType === "passport" ? PRIMARY : textMuted} />
                <Text style={[styles.docTypePillText, { color: docType === "passport" ? PRIMARY : textMuted }]}>{language === "lo" ? "ໜັງສືຜ່ານແດນ" : "Passport"}</Text>
              </Pressable>
            </View>
          </View>

          {docType === "id_card" && (
            <View style={[styles.digitalIdRow, { borderColor: isDark ? "rgba(255,255,255,0.1)" : "#e2e8f0" }]}>
              <Text style={[styles.digitalIdLabel, { color: textColor }]}>{language === "lo" ? "ບັດປະຈຳຕົວດິຈິຕອລ" : "Digital ID"}</Text>
              <Pressable
                onPress={() => { setIsDigitalId(!isDigitalId); haptic(Haptics.ImpactFeedbackStyle.Light); }}
                style={[styles.switchTrack, { backgroundColor: isDigitalId ? PRIMARY : (isDark ? "rgba(255,255,255,0.15)" : "#cbd5e1") }]}
              >
                <Animated.View style={[styles.switchThumb, { transform: [{ translateX: isDigitalId ? 20 : 2 }] }]} />
              </Pressable>
            </View>
          )}

          {isDigitalId ? (
            <View style={[styles.digitalIdInputCard, { backgroundColor: isDark ? "rgba(0,53,189,0.12)" : "rgba(0,53,189,0.05)", borderColor: isDark ? "rgba(0,53,189,0.3)" : "rgba(0,53,189,0.18)" }]}>
              <View style={styles.digitalIdInputHeader}>
                <View style={[styles.digitalIdInputIconBox, { backgroundColor: PRIMARY + "18" }]}>
                  <Ionicons name="shield-checkmark" size={22} color={PRIMARY} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.digitalIdInputTitle, { color: PRIMARY }]}>{language === "lo" ? "ບັດປະຈຳຕົວດິຈິຕອລ" : "Digital ID Card"}</Text>
                  <Text style={[styles.digitalIdInputSubtitle, { color: textMuted }]}>{language === "lo" ? "ລະບົບ Digital ID ກະຊວງພາຍໃນ" : "Ministry of Interior Digital ID System"}</Text>
                </View>
              </View>
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ເລກທີບັດປະຈຳຕົວດິຈິຕອລ" : "Digital ID Card Number"}</Text>
                <View style={[styles.inputContainer, { backgroundColor: isDark ? "rgba(0,53,189,0.08)" : "rgba(0,53,189,0.05)", borderColor: PRIMARY + "40" }]}>
                  <Ionicons name="card-outline" size={18} color={PRIMARY} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: textColor }]}
                    placeholder={language === "lo" ? "ກະລຸນາປ້ອນເລກທີ Digital ID" : "Enter Digital ID number"}
                    placeholderTextColor={textMuted}
                    value={docNumber}
                    onChangeText={setDocNumber}
                    keyboardType="number-pad"
                    maxLength={13}
                  />
                </View>
                <Text style={[styles.digitalIdInputHint, { color: textMuted }]}>
                  {language === "lo" ? "ຕົວຢ່າງ: 1234567890123 (13 ຕົວເລກ)" : "Example: 1234567890123 (13 digits)"}
                </Text>
              </View>
            </View>
          ) : (
            <>
              <Text style={[styles.docSectionTitle, { color: textColor }]}>
                {docType === "id_card" ? (language === "lo" ? "ອັບໂຫຼດບັດປະຈຳຕົວ" : "Upload ID Card") : (language === "lo" ? "ອັບໂຫຼດໜັງສືຜ່ານແດນ" : "Upload Passport")}
              </Text>

              <View style={[styles.photoTipsBox, { backgroundColor: hintBg, borderColor: hintBorder }]}>
                <Ionicons name="information-circle" size={18} color={PRIMARY} style={{ marginTop: 1 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.photoTipsTitle, { color: PRIMARY }]}>{language === "lo" ? "ຄຳແນະນຳໃນການຖ່າຍຮູບ" : "Photo Tips"}</Text>
                  <View style={styles.photoTipsList}>
                    <Text style={[styles.photoTipItem, { color: textSecondary }]}>{language === "lo" ? "• ຮູບພາບຕ້ອງເຫັນຂໍ້ມູນຊັດເຈນ" : "• Photo must be clear and readable"}</Text>
                    <Text style={[styles.photoTipItem, { color: textSecondary }]}>{language === "lo" ? "• ບໍ່ມີແສງສະທ້ອນໃສ່ບັດ" : "• No glare or reflection on card"}</Text>
                    <Text style={[styles.photoTipItem, { color: textSecondary }]}>{language === "lo" ? "• ໃຫ້ເຫັນຂອບບັດທັງ 4 ດ້ານ" : "• All 4 edges of card must be visible"}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: textSecondary }]}>
                  {docType === "id_card" ? (language === "lo" ? "ດ້ານໜ້າ (ID Front Side)" : "Front Side") : (language === "lo" ? "ດ້ານໜ້າ (Passport Front Side)" : "Front Side")}
                </Text>
                <Pressable
                  style={[styles.docUploadAreaNew, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#f8fafc", borderColor: docFrontImage ? PRIMARY : (isDark ? "rgba(255,255,255,0.12)" : "#e2e8f0") }]}
                  onPress={() => pickDocFile(setDocFrontImage, setDocFrontFileName, setDocFrontFileSize)}
                >
                  <View style={[styles.uploadIconBtn, { borderColor: isDark ? "rgba(255,255,255,0.15)" : "#e2e8f0" }]}>
                    <Ionicons name="arrow-up" size={18} color={PRIMARY} />
                  </View>
                  <Text style={[styles.uploadBtnLabel, { color: PRIMARY }]}>{language === "lo" ? "ອັບໂຫຼດ" : "Upload"}</Text>
                  <Text style={[styles.uploadHintText, { color: textMuted }]}>{language === "lo" ? "ສະໜັບສະໜູນໄຟລ : PNG, JPG" : "Supported: PNG, JPG"}</Text>
                </Pressable>
                {docFrontImage && docFrontFileName && (
                  <View style={[styles.fileCard, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f8fafc", borderColor: isDark ? "rgba(255,255,255,0.1)" : "#e2e8f0" }]}>
                    <View style={[styles.fileThumbBox, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#eef2ff" }]}>
                      <Image source={{ uri: docFrontImage }} style={styles.fileThumbImage} />
                    </View>
                    <View style={styles.fileInfoCol}>
                      <Text style={[styles.fileNameText, { color: textColor }]} numberOfLines={1}>{docFrontFileName}</Text>
                      <Text style={[styles.fileSizeText, { color: textMuted }]}>{docFrontFileSize ? formatFileSize(docFrontFileSize) : ""}</Text>
                    </View>
                    <Pressable style={[styles.fileActionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f1f5f9" }]} onPress={() => { setPreviewImageUri(docFrontImage); haptic(Haptics.ImpactFeedbackStyle.Light); }}>
                      <Ionicons name="eye-outline" size={18} color={PRIMARY} />
                    </Pressable>
                    <Pressable style={[styles.fileActionBtn, { backgroundColor: isDark ? "rgba(239,68,68,0.12)" : "#fef2f2" }]} onPress={() => { setDocFrontImage(null); setDocFrontFileName(null); setDocFrontFileSize(null); haptic(Haptics.ImpactFeedbackStyle.Light); }}>
                      <Ionicons name="trash-outline" size={18} color="#ef4444" />
                    </Pressable>
                  </View>
                )}
              </View>

              {(docType === "id_card") && (
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ດ້ານຫຼັງ (ID Back Side)" : "Back Side"}</Text>
                  <Pressable
                    style={[styles.docUploadAreaNew, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#f8fafc", borderColor: docBackImage ? PRIMARY : (isDark ? "rgba(255,255,255,0.12)" : "#e2e8f0") }]}
                    onPress={() => pickDocFile(setDocBackImage, setDocBackFileName, setDocBackFileSize)}
                  >
                    <View style={[styles.uploadIconBtn, { borderColor: isDark ? "rgba(255,255,255,0.15)" : "#e2e8f0" }]}>
                      <Ionicons name="arrow-up" size={18} color={PRIMARY} />
                    </View>
                    <Text style={[styles.uploadBtnLabel, { color: PRIMARY }]}>{language === "lo" ? "ອັບໂຫຼດ" : "Upload"}</Text>
                    <Text style={[styles.uploadHintText, { color: textMuted }]}>{language === "lo" ? "ສະໜັບສະໜູນໄຟລ : PNG, JPG" : "Supported: PNG, JPG"}</Text>
                  </Pressable>
                  {docBackImage && docBackFileName && (
                    <View style={[styles.fileCard, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f8fafc", borderColor: isDark ? "rgba(255,255,255,0.1)" : "#e2e8f0" }]}>
                      <View style={[styles.fileThumbBox, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#eef2ff" }]}>
                        <Image source={{ uri: docBackImage }} style={styles.fileThumbImage} />
                      </View>
                      <View style={styles.fileInfoCol}>
                        <Text style={[styles.fileNameText, { color: textColor }]} numberOfLines={1}>{docBackFileName}</Text>
                        <Text style={[styles.fileSizeText, { color: textMuted }]}>{docBackFileSize ? formatFileSize(docBackFileSize) : ""}</Text>
                      </View>
                      <Pressable style={[styles.fileActionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f1f5f9" }]} onPress={() => { setPreviewImageUri(docBackImage); haptic(Haptics.ImpactFeedbackStyle.Light); }}>
                        <Ionicons name="eye-outline" size={18} color={PRIMARY} />
                      </Pressable>
                      <Pressable style={[styles.fileActionBtn, { backgroundColor: isDark ? "rgba(239,68,68,0.12)" : "#fef2f2" }]} onPress={() => { setDocBackImage(null); setDocBackFileName(null); setDocBackFileSize(null); haptic(Haptics.ImpactFeedbackStyle.Light); }}>
                        <Ionicons name="trash-outline" size={18} color="#ef4444" />
                      </Pressable>
                    </View>
                  )}
                </View>
              )}

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: textSecondary }]}>
                  {docType === "id_card" ? (language === "lo" ? "ບັດປະຈຳຕົວເລກທີ" : "ID Card Number") : (language === "lo" ? "ໜັງສືຜ່ານແດນເລກທີ" : "Passport Number")}
                </Text>
                <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <Ionicons name="document-text-outline" size={18} color={textMuted} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: textColor }]}
                    placeholder={docType === "id_card" ? (language === "lo" ? "ກະລຸນາປ້ອນເລກທີບັດປະຈຳຕົວ" : "Enter ID card number") : (language === "lo" ? "ກະລຸນາປ້ອນເລກທີໜັງສືຜ່ານແດນ" : "Enter passport number")}
                    placeholderTextColor={textMuted}
                    value={docNumber}
                    onChangeText={setDocNumber}
                  />
                </View>
              </View>
            </>
          )}

          {docType === "passport" && (
            <View style={styles.datePickerRow}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ອອກໃຫ້ວັນທີ" : "Issue Date"}</Text>
                <Pressable
                  style={[styles.datePickerBtn, { backgroundColor: inputBg, borderColor: inputBorder }]}
                  onPress={() => { setShowIssuePicker(true); haptic(Haptics.ImpactFeedbackStyle.Light); }}
                >
                  <Ionicons name="calendar-outline" size={18} color={textMuted} />
                  <Text style={[styles.datePickerText, { color: docIssueDate ? textColor : textMuted }]}>
                    {docIssueDate || (language === "lo" ? "ເລືອກວັນທີ" : "Select date")}
                  </Text>
                  <Ionicons name="chevron-down" size={16} color={textMuted} />
                </Pressable>
              </View>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ໝົດອາຍຸວັນທີ" : "Expiry Date"}</Text>
                <Pressable
                  style={[styles.datePickerBtn, { backgroundColor: inputBg, borderColor: inputBorder }]}
                  onPress={() => { setShowExpiryPicker(true); haptic(Haptics.ImpactFeedbackStyle.Light); }}
                >
                  <Ionicons name="calendar-outline" size={18} color={textMuted} />
                  <Text style={[styles.datePickerText, { color: docExpiryDate ? textColor : textMuted }]}>
                    {docExpiryDate || (language === "lo" ? "ເລືອກວັນທີ" : "Select date")}
                  </Text>
                  <Ionicons name="chevron-down" size={16} color={textMuted} />
                </Pressable>
              </View>
            </View>
          )}

          {docType === "id_card" && (
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ໝົດອາຍຸວັນທີ" : "Expiry Date"}</Text>
              <Pressable
                style={[styles.datePickerBtn, { backgroundColor: inputBg, borderColor: inputBorder }]}
                onPress={() => { setShowExpiryPicker(true); haptic(Haptics.ImpactFeedbackStyle.Light); }}
              >
                <Ionicons name="calendar-outline" size={18} color={textMuted} />
                <Text style={[styles.datePickerText, { color: docExpiryDate ? textColor : textMuted }]}>
                  {docExpiryDate || (language === "lo" ? "ເລືອກວັນທີ" : "Select date")}
                </Text>
                <Ionicons name="chevron-down" size={16} color={textMuted} />
              </Pressable>
            </View>
          )}
        </>
      )}

      {userType === "company" && (
        <>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ໃບທະບຽນວິສາຫະກິດ" : "Business Registration"}</Text>
            <Pressable style={[styles.docUploadBoxFull, { backgroundColor: inputBg, borderColor: companyDocImage ? COMPANY_COLOR : inputBorder }]} onPress={() => pickImage(setCompanyDocImage)}>
              {companyDocImage ? (
                <Image source={{ uri: companyDocImage }} style={styles.docImageFull} />
              ) : (
                <>
                  <Ionicons name="cloud-upload-outline" size={32} color={textMuted} />
                  <Text style={[styles.docUploadLabel, { color: textMuted }]}>{language === "lo" ? "ແຕະເພື່ອອັບໂຫຼດ" : "Tap to upload"}</Text>
                </>
              )}
            </Pressable>
          </View>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{language === "lo" ? "ເອກະສານຜູ້ຕາງໜ້າ" : "Representative ID"}</Text>
            <View style={styles.docUploadRow}>
              <Pressable style={[styles.docUploadBox, { backgroundColor: inputBg, borderColor: docFrontImage ? COMPANY_COLOR : inputBorder }]} onPress={() => pickImage(setDocFrontImage)}>
                {docFrontImage ? (
                  <Image source={{ uri: docFrontImage }} style={styles.docImage} />
                ) : (
                  <>
                    <Ionicons name="cloud-upload-outline" size={24} color={textMuted} />
                    <Text style={[styles.docUploadLabel, { color: textMuted }]}>{language === "lo" ? "ດ້ານໜ້າ" : "Front"}</Text>
                  </>
                )}
              </Pressable>
              <Pressable style={[styles.docUploadBox, { backgroundColor: inputBg, borderColor: docBackImage ? COMPANY_COLOR : inputBorder }]} onPress={() => pickImage(setDocBackImage)}>
                {docBackImage ? (
                  <Image source={{ uri: docBackImage }} style={styles.docImage} />
                ) : (
                  <>
                    <Ionicons name="cloud-upload-outline" size={24} color={textMuted} />
                    <Text style={[styles.docUploadLabel, { color: textMuted }]}>{language === "lo" ? "ດ້ານຫຼັງ" : "Back"}</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </>
      )}


      <View style={[styles.hintBox, { backgroundColor: getTypeColor() + "06", borderColor: getTypeColor() + "15" }]}>
        <Ionicons name="shield-checkmark-outline" size={16} color={getTypeColor()} style={{ marginTop: 1 }} />
        <Text style={[styles.hintText, { color: textSecondary }]}>
          {language === "lo" ? "ເອກະສານຂອງທ່ານຈະຖືກເກັບຮັກສາຢ່າງປອດໄພ" : "Your documents will be securely stored"}
        </Text>
      </View>
    </View>
  );

  const renderStep5Password = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: textColor }]}>{language === "lo" ? "ຕັ້ງຄ່າຄວາມປອດໄພ" : "Security Setup"}</Text>
        <Text style={[styles.stepSubtitle, { color: textSecondary }]}>{language === "lo" ? "ຕັ້ງລະຫັດຜ່ານເພື່ອໃຊ້ເຂົ້າລະບົບ" : "Set a password for your account"}</Text>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{t.auth.password}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="lock-closed" size={20} color={textMuted} style={styles.inputIcon} />
          <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ຢ່າງໜ້ອຍ 6 ຕົວອັກສອນ" : "At least 6 characters"} placeholderTextColor={textMuted} value={password} onChangeText={setPassword} secureTextEntry={!showPassword} testID="reg-password" />
          <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
            <Ionicons name={showPassword ? "eye-off" : "eye"} size={20} color={textMuted} />
          </Pressable>
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{t.auth.confirmPassword}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="lock-closed" size={20} color={textMuted} style={styles.inputIcon} />
          <TextInput style={[styles.input, { color: textColor }]} placeholder={language === "lo" ? "ປ້ອນລະຫັດຜ່ານອີກຄັ້ງ" : "Enter password again"} placeholderTextColor={textMuted} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry={!showConfirmPassword} testID="reg-confirm-password" />
          <Pressable onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={styles.eyeBtn}>
            <Ionicons name={showConfirmPassword ? "eye-off" : "eye"} size={20} color={textMuted} />
          </Pressable>
        </View>
        {confirmPassword.length > 0 && password !== confirmPassword && (
          <Text style={styles.errorText}>{language === "lo" ? "ລະຫັດຜ່ານບໍ່ກົງກັນ" : "Passwords do not match"}</Text>
        )}
      </View>

      <View style={[styles.passwordRules, { backgroundColor: passwordRuleBg }]}>
        <Text style={[styles.passwordRuleTitle, { color: textColor }]}>{language === "lo" ? "ເງື່ອນໄຂລະຫັດຜ່ານ:" : "Password requirements:"}</Text>
        <View style={styles.ruleRow}>
          <Ionicons name={password.length >= 6 ? "checkmark-circle" : "ellipse-outline"} size={16} color={password.length >= 6 ? "#10b981" : textMuted} />
          <Text style={[styles.ruleText, { color: password.length >= 6 ? "#10b981" : textMuted }]}>{language === "lo" ? "ຢ່າງໜ້ອຍ 6 ຕົວອັກສອນ" : "At least 6 characters"}</Text>
        </View>
        <View style={styles.ruleRow}>
          <Ionicons name={/[A-Z]/.test(password) ? "checkmark-circle" : "ellipse-outline"} size={16} color={/[A-Z]/.test(password) ? "#10b981" : textMuted} />
          <Text style={[styles.ruleText, { color: /[A-Z]/.test(password) ? "#10b981" : textMuted }]}>{language === "lo" ? "ມີຕົວພິມໃຫຍ່ 1 ຕົວ" : "At least 1 uppercase letter"}</Text>
        </View>
        <View style={styles.ruleRow}>
          <Ionicons name={/[0-9]/.test(password) ? "checkmark-circle" : "ellipse-outline"} size={16} color={/[0-9]/.test(password) ? "#10b981" : textMuted} />
          <Text style={[styles.ruleText, { color: /[0-9]/.test(password) ? "#10b981" : textMuted }]}>{language === "lo" ? "ມີຕົວເລກ 1 ຕົວ" : "At least 1 number"}</Text>
        </View>
      </View>

      <View style={styles.policySection}>
        <View style={styles.policyRow}>
          <Pressable
            onPress={() => { setAcceptPolicy(!acceptPolicy); if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            hitSlop={8}
          >
            <View style={[styles.policyCheckbox, { borderColor: acceptPolicy ? PRIMARY : (isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.15)"), backgroundColor: acceptPolicy ? PRIMARY : "transparent" }]}>
              {acceptPolicy && <Ionicons name="checkmark" size={14} color="#fff" />}
            </View>
          </Pressable>
          <Text style={[styles.policyText, { color: textColor }]}>
            {language === "lo" ? "ຂ້ອຍຍອมຮັບ " : "I accept the "}
            <Text style={styles.policyLink} onPress={() => setShowPolicyModal("policy")}>{language === "lo" ? "ນະໂຍບາຍ MTS" : "MTS Policy"}</Text>
          </Text>
        </View>

        <View style={styles.policyRow}>
          <Pressable
            onPress={() => { setAcceptTerms(!acceptTerms); if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            hitSlop={8}
          >
            <View style={[styles.policyCheckbox, { borderColor: acceptTerms ? PRIMARY : (isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.15)"), backgroundColor: acceptTerms ? PRIMARY : "transparent" }]}>
              {acceptTerms && <Ionicons name="checkmark" size={14} color="#fff" />}
            </View>
          </Pressable>
          <Text style={[styles.policyText, { color: textColor }]}>
            {language === "lo" ? "ຂ້ອຍຍອມຮັບ " : "I accept the "}
            <Text style={styles.policyLink} onPress={() => setShowPolicyModal("terms")}>{language === "lo" ? "ເງື່ອນໄຂການໃຊ້ບໍລິການ" : "Terms of Service"}</Text>
          </Text>
        </View>
      </View>
    </View>
  );

  // ─── New 3-step flow renderers ─────────────────────────────────────────
  // These three functions back the simplified registration flow:
  //   1. Personal & Business Info  (was 3 separate company steps)
  //   2. OTP Verification          (channel pick + 6-digit entry)
  //   3. System Login + Assistants (admin profile + optional helpers)
  // The legacy renderStep* / renderCompanyStep* functions are intentionally
  // left in place as orphans — kept so the diff is reviewable, will be
  // removed in a follow-up pass once the new flow is stable.

  const lo = language === "lo";

  // Helpers shared across the three new screens.
  const sectionCardStyle = {
    backgroundColor: panelBg,
    borderColor: panelBorder,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  } as const;
  const sectionTitleStyle = {
    fontSize: 15,
    fontWeight: "800" as const,
    color: textColor,
    marginBottom: 4,
  };
  const sectionSubtitleStyle = {
    fontSize: 11,
    color: textMuted,
    marginBottom: 14,
  };

  const verifyEnterprise = () => {
    haptic(Haptics.ImpactFeedbackStyle.Light);
    setEnterpriseVerified(true);
  };

  const addAssistant = () => {
    haptic(Haptics.ImpactFeedbackStyle.Light);
    setAssistants(prev => [
      ...prev,
      { id: Math.random().toString(36).slice(2, 9), firstName: "", lastName: "", position: "", email: "", phone: "", avatar: null },
    ]);
  };

  const removeAssistant = (id: string) => {
    haptic(Haptics.ImpactFeedbackStyle.Light);
    setAssistants(prev => prev.filter(a => a.id !== id));
  };

  const updateAssistant = (id: string, patch: Partial<AssistantRow>) => {
    setAssistants(prev => prev.map(a => (a.id === id ? { ...a, ...patch } : a)));
  };

  const renderNewStep1PersonalBusiness = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: textColor }]}>
          {lo ? "ຂໍ້ມູນສ່ວນບຸກຄົນ ແລະ ທຸລະກິດ" : "Personal & Business Info"}
        </Text>
        <Text style={[styles.stepSubtitle, { color: textSecondary }]}>
          {lo ? "ກະລຸນາລະບຸຂໍ້ມູນສ່ວນບຸກຄົນໃຫ້ຄົບຖ້ວນ" : "Please complete your personal details"}
        </Text>
      </View>

      {/* ── Enterprise (Business) Info ─────────────────────────────────── */}
      <View style={sectionCardStyle}>
        <Text style={sectionTitleStyle}>{lo ? "ຂໍ້ມູນວິສາຫະກິດ" : "Business Info"}</Text>
        <Text style={sectionSubtitleStyle}>
          {lo ? "ກະລຸນາລະບຸຂໍ້ມູນວິສາຫະກິດໃຫ້ຄົບຖ້ວນ" : "Please provide your business registration details"}
        </Text>

        {/* Reg number with verify CTA on the right */}
        <Text style={[styles.fieldLabel, { color: textSecondary }]}>
          {lo ? "ເລກປະຈຳວິສາຫະກິດ" : "Enterprise Registration No."} <Text style={{ color: "#ef4444" }}>*</Text>
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={[styles.inputContainer, { flex: 1, backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput
              style={[styles.input, { color: textColor }]}
              placeholder="328287258-0-00"
              placeholderTextColor={textMuted}
              value={companyRegNumber}
              onChangeText={setCompanyRegNumber}
            />
          </View>
          <Pressable
            onPress={verifyEnterprise}
            style={({ pressed }) => [
              {
                backgroundColor: PRIMARY,
                paddingHorizontal: 14,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "row",
                gap: 6,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Ionicons name="search" size={14} color="#ffffff" />
            <Text style={{ color: "#ffffff", fontSize: 11, fontWeight: "800" }}>
              {lo ? "ກວດສອບ" : "Verify"}
            </Text>
          </Pressable>
        </View>

        {/* Verification result table — appears after Verify is tapped */}
        {enterpriseVerified && (
          <View
            style={{
              marginTop: 12,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: inputBorder,
              backgroundColor: inputBg,
              padding: 12,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 10, fontWeight: "600", color: textMuted }}>
                {lo ? "ເລກທະບຽນວິສາຫະກິດ" : "Reg. No."}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: "700", color: textColor }}>{companyRegNumber || "-"}</Text>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
              <Text style={{ fontSize: 10, fontWeight: "600", color: textMuted, flexShrink: 0 }}>
                {lo ? "ຊື່ວິສາຫະກິດ" : "Company"}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: "700", color: textColor, flex: 1, textAlign: "right" }} numberOfLines={2}>
                {companyName || "-"}
              </Text>
            </View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ fontSize: 10, fontWeight: "600", color: textMuted }}>
                {lo ? "ວັນທີ່ຈົດທະບຽນ" : "Reg. Date"}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: "700", color: textColor }}>{registrationDate || "08/08/2022"}</Text>
            </View>
            <View
              style={{
                alignSelf: "flex-end",
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 999,
                backgroundColor: "rgba(5,150,105,0.12)",
              }}
            >
              <Ionicons name="checkmark-circle" size={11} color="#059669" />
              <Text style={{ fontSize: 10, fontWeight: "800", color: "#059669" }}>
                {lo ? "ຢັ້ງຢືນແລ້ວ" : "Verified"}
              </Text>
            </View>
          </View>
        )}

        {/* Phone + email (optional) */}
        <View style={{ marginTop: 14 }}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>
            {lo ? "ເບີໂທທີ່ສາມາດຕິດຕໍ່ໄດ້" : "Contact Phone"} <Text style={{ color: "#ef4444" }}>*</Text>
          </Text>
          <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <Text style={{ color: textColor, fontSize: 13, fontWeight: "700", marginRight: 6 }}>+856</Text>
            <TextInput
              style={[styles.input, { color: textColor }]}
              placeholder={lo ? "20 XXXX XXXX" : "20 XXXX XXXX"}
              placeholderTextColor={textMuted}
              value={companyPhone}
              onChangeText={setCompanyPhone}
              keyboardType="phone-pad"
            />
          </View>
        </View>

        <View style={{ marginTop: 12 }}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>
            {lo ? "ອີເມວ (ຖ້າມີ)" : "Email (optional)"}
          </Text>
          <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput
              style={[styles.input, { color: textColor }]}
              placeholder="company@example.com"
              placeholderTextColor={textMuted}
              value={companyEmail}
              onChangeText={setCompanyEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
        </View>

        {/* Logo uploader (optional) */}
        <View style={{ marginTop: 12 }}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>
            {lo ? "ໂລໂກບໍລິສັດ (ຖ້າມີ)" : "Company Logo (optional)"}
          </Text>
          <Pressable
            onPress={() => pickImage(setCompanyLogo, [1, 1])}
            style={{
              borderWidth: 1.5,
              borderStyle: "dashed",
              borderColor: inputBorder,
              backgroundColor: inputBg,
              borderRadius: 10,
              paddingVertical: 22,
              alignItems: "center",
              gap: 6,
            }}
          >
            {companyLogo ? (
              <Image source={{ uri: companyLogo }} style={{ width: 64, height: 64, borderRadius: 8 }} />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={22} color={textMuted} />
                <Text style={{ fontSize: 11, color: textSecondary, fontWeight: "600" }}>
                  {lo ? "ອັບໂຫຼດໄຟລ໌" : "Upload File"}
                </Text>
                <Text style={{ fontSize: 10, color: textMuted }}>PNG, JPG · max 3 MB</Text>
              </>
            )}
          </Pressable>
        </View>

        {/* Business type — single dropdown to mirror the desktop comp */}
        <View style={{ marginTop: 12 }}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>
            {lo ? "ປະເພດວິສາຫະກິດ" : "Business Type"}
          </Text>
          <Pressable
            onPress={() => setShowLegalDropdown(true)}
            style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder, justifyContent: "space-between" }]}
          >
            <Text style={{ color: legalStructure ? textColor : textMuted, fontSize: 13, flex: 1 }}>
              {legalStructure
                ? (legalStructureOptions.find(o => o.value === legalStructure) as any)?.[language === "lo" ? "lo" : "en"]
                : (lo ? "ກະລຸນາເລືອກປະເພດທຸລະກິດ" : "Select business type")}
            </Text>
            <Ionicons name="chevron-down" size={16} color={textMuted} />
          </Pressable>
          {showLegalDropdown && (
            <View style={[styles.dropdownList, { backgroundColor: isDark ? "rgba(30,33,58,0.95)" : "rgba(255,255,255,0.95)", borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)" }]}>
              {legalStructureOptions.map((opt) => {
                const sel = legalStructure === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    style={[styles.dropdownItem, sel && { backgroundColor: COMPANY_COLOR + "10" }]}
                    onPress={() => { setLegalStructure(opt.value); setShowLegalDropdown(false); haptic(Haptics.ImpactFeedbackStyle.Light); }}
                  >
                    <View style={[styles.radioCircle, { borderColor: sel ? COMPANY_COLOR : textMuted }]}>
                      {sel && <View style={[styles.radioInner, { backgroundColor: COMPANY_COLOR }]} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.dropdownItemText, { color: sel ? COMPANY_COLOR : textColor }]}>{lo ? opt.lo : opt.en}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Business reg doc upload */}
        <View style={{ marginTop: 12 }}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>
            {lo ? "ໃບທະບຽນວິສາຫະກິດ" : "Business Registration Doc"} <Text style={{ color: "#ef4444" }}>*</Text>
          </Text>
          {companyRegDoc ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                padding: 10,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: inputBorder,
                backgroundColor: inputBg,
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  backgroundColor: "rgba(220,38,38,0.12)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="document-text" size={18} color="#dc2626" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: "700", color: textColor }}>
                  {lo ? "ໃບທະບຽນວິສາຫະກິດ.pdf" : "BusinessRegistration.pdf"}
                </Text>
                <Text style={{ fontSize: 10, color: textMuted }}>422 KB</Text>
              </View>
              <Pressable onPress={() => setPreviewImageUri(companyRegDoc)} hitSlop={6}>
                <Ionicons name="eye-outline" size={18} color={PRIMARY} />
              </Pressable>
              <Pressable onPress={() => setCompanyRegDoc(null)} hitSlop={6}>
                <Ionicons name="trash-outline" size={18} color="#dc2626" />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => pickImage(setCompanyRegDoc, [4, 3])}
              style={{
                borderWidth: 1.5,
                borderStyle: "dashed",
                borderColor: inputBorder,
                backgroundColor: inputBg,
                borderRadius: 10,
                paddingVertical: 22,
                alignItems: "center",
                gap: 6,
              }}
            >
              <Ionicons name="cloud-upload-outline" size={22} color={textMuted} />
              <Text style={{ fontSize: 11, color: textSecondary, fontWeight: "600" }}>
                {lo ? "ອັບໂຫຼດໄຟລ໌" : "Upload File"}
              </Text>
              <Text style={{ fontSize: 10, color: textMuted }}>PNG, JPG, PDF · max 3 MB</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* ── Personal Info ──────────────────────────────────────────────── */}
      <View style={sectionCardStyle}>
        <Text style={sectionTitleStyle}>{lo ? "ຂໍ້ມູນສ່ວນບຸກຄົນ" : "Personal Info"}</Text>

        {/* Owner block */}
        <Text style={{ fontSize: 12, fontWeight: "700", color: textColor, marginBottom: 4, marginTop: 4 }}>
          {lo ? "ຂໍ້ມູນເຈົ້າຂອງບໍລິສັດ" : "Owner Information"}
        </Text>
        <Text style={{ fontSize: 10, color: textMuted, marginBottom: 10 }}>
          {lo ? "ກະລຸນາລະບຸເຈົ້າຂອງບໍລິສັດ ທີ່ມີຜົນຄົບຖ້ວນ" : "Provide accurate company owner details"}
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ຊື່" : "First Name"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <TextInput style={[styles.input, { color: textColor }]} value={firstName} onChangeText={setFirstName} placeholder={lo ? "ກະລຸນາປ້ອນຊື່" : "Enter"} placeholderTextColor={textMuted} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ນາມສະກຸນ" : "Last Name"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <TextInput style={[styles.input, { color: textColor }]} value={lastName} onChangeText={setLastName} placeholder={lo ? "ກະລຸນາປ້ອນນາມສະກຸນ" : "Enter"} placeholderTextColor={textMuted} />
            </View>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ເບີໂທຕິດຕໍ່ (ມີສິດ/ສ່ວນຕົວ) ຫຼື WhatsApp" : "Contact / WhatsApp"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <Text style={{ color: textColor, fontSize: 13, fontWeight: "700", marginRight: 6 }}>+856</Text>
              <TextInput style={[styles.input, { color: textColor }]} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="20 XXXX XXXX" placeholderTextColor={textMuted} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ທີ່ຢູ່ປັດຈຸບັນ" : "Address"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <TextInput style={[styles.input, { color: textColor }]} value={ownerAddress} onChangeText={setOwnerAddress} placeholder={lo ? "ກະລຸນາປ້ອນທີ່ຢູ່" : "Enter"} placeholderTextColor={textMuted} />
            </View>
          </View>
        </View>

        {/* Coordinator block */}
        <View style={{ height: 1, backgroundColor: inputBorder, marginVertical: 16 }} />
        <Text style={{ fontSize: 12, fontWeight: "700", color: textColor, marginBottom: 4 }}>
          {lo ? "ຂໍ້ມູນຕິດຕໍ່ຂອງຜູ້ປະສານງານ" : "Coordinator Contact"}
        </Text>
        <Text style={{ fontSize: 10, color: textMuted, marginBottom: 10 }}>
          {lo ? "ກະລຸນາລະບຸຂໍ້ມູນຂອງຜູ້ປະສານງານ" : "Person to coordinate with on this account"}
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ຊື່" : "First Name"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <TextInput style={[styles.input, { color: textColor }]} value={coordinatorFirstName} onChangeText={setCoordinatorFirstName} placeholder={lo ? "ກະລຸນາປ້ອນຊື່" : "Enter"} placeholderTextColor={textMuted} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ນາມສະກຸນ" : "Last Name"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <TextInput style={[styles.input, { color: textColor }]} value={coordinatorLastName} onChangeText={setCoordinatorLastName} placeholder={lo ? "ກະລຸນາປ້ອນນາມສະກຸນ" : "Enter"} placeholderTextColor={textMuted} />
            </View>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ເບີໂທຕິດຕໍ່ ຫຼື WhatsApp" : "Phone / WhatsApp"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <Text style={{ color: textColor, fontSize: 13, fontWeight: "700", marginRight: 6 }}>+856</Text>
              <TextInput style={[styles.input, { color: textColor }]} value={coordinatorPhone} onChangeText={setCoordinatorPhone} keyboardType="phone-pad" placeholder="20 XXXX XXXX" placeholderTextColor={textMuted} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ທີ່ຢູ່ປັດຈຸບັນ" : "Address"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <TextInput style={[styles.input, { color: textColor }]} value={coordinatorAddress} onChangeText={setCoordinatorAddress} placeholder={lo ? "ກະລຸນາປ້ອນທີ່ຢູ່" : "Enter"} placeholderTextColor={textMuted} />
            </View>
          </View>
        </View>

        {/* ID verification — tabs (id_card / passport) */}
        <View style={{ height: 1, backgroundColor: inputBorder, marginVertical: 16 }} />
        <Text style={{ fontSize: 12, fontWeight: "700", color: textColor, marginBottom: 4 }}>
          {lo ? "ເອກະສານຢືນຢັນຕົວຕົນ" : "Identity Verification"} <Text style={{ color: "#ef4444" }}>*</Text>
        </Text>
        <Text style={{ fontSize: 10, color: textMuted, marginBottom: 10 }}>
          {lo ? "ກະລຸນາເລືອກເອກະສານຕົວຕົນ ໂດຍ National ID ຫຼື Passport ຕາມຄວາມສະດວກ" : "Pick a document type: National ID or Passport"}
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {(["id_card", "passport"] as DocType[]).map((dt) => {
            const active = docType === dt;
            return (
              <Pressable
                key={dt}
                onPress={() => { haptic(Haptics.ImpactFeedbackStyle.Light); setDocType(dt); }}
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 10,
                  borderWidth: 1.5,
                  borderColor: active ? PRIMARY : inputBorder,
                  backgroundColor: active ? PRIMARY + "0d" : inputBg,
                }}
              >
                <Ionicons name={dt === "id_card" ? "card-outline" : "document-text-outline"} size={16} color={active ? PRIMARY : textMuted} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: active ? PRIMARY : textColor }}>
                    {dt === "id_card" ? (lo ? "ບັດປະຈຳຕົວ" : "ID Card") : (lo ? "ໜັງສືຜ່ານແດນ" : "Passport")}
                  </Text>
                  <Text style={{ fontSize: 10, color: textMuted, marginTop: 2 }}>
                    {dt === "id_card" ? (lo ? "ກະລຸນາປ້ອນບັດປະຈຳຕົວ" : "Provide ID details") : (lo ? "ກະລຸນາປ້ອນຂໍ້ມູນພາສປໍຣ໌" : "Provide passport details")}
                  </Text>
                </View>
                <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: active ? PRIMARY : inputBorder, alignItems: "center", justifyContent: "center" }}>
                  {active && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: PRIMARY }} />}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 14 }}>
          <Text style={{ fontSize: 12, fontWeight: "700", color: textColor, flex: 1 }}>
            {lo ? "ບັດປະຈຳຕົວດິຈິຕອນ" : "Digital ID"}
          </Text>
          <Pressable
            onPress={() => { haptic(Haptics.ImpactFeedbackStyle.Light); setIsDigitalId(!isDigitalId); }}
            style={{ width: 36, height: 20, borderRadius: 10, padding: 2, backgroundColor: isDigitalId ? PRIMARY : inputBorder }}
          >
            <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: "#ffffff", alignSelf: isDigitalId ? "flex-end" : "flex-start" }} />
          </Pressable>
        </View>

        {/* ID number + expiry */}
        <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ເລກບັດປະຈຳຕົວ" : "ID Number"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <TextInput style={[styles.input, { color: textColor }]} value={docNumber} onChangeText={setDocNumber} placeholder={lo ? "ກະລຸນາປ້ອນເລກບັດ" : "Enter"} placeholderTextColor={textMuted} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ວັນທີໝົດອາຍຸ" : "Expiry Date"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <Pressable onPress={() => setShowExpiryPicker(true)} style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder, justifyContent: "space-between" }]}>
              <Text style={{ color: docExpiryDate ? textColor : textMuted, fontSize: 13, flex: 1 }}>{docExpiryDate || (lo ? "ເລືອກວັນທີ" : "Pick date")}</Text>
              <Ionicons name="calendar-outline" size={14} color={textMuted} />
            </Pressable>
          </View>
        </View>

        {/* ID image upload */}
        <View style={{ marginTop: 12 }}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ໄຟລ໌ບັດປະຈຳຕົວ" : "ID Document"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
          {docFrontImage ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: inputBorder, backgroundColor: inputBg }}>
              <Image source={{ uri: docFrontImage }} style={{ width: 44, height: 44, borderRadius: 6 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: "700", color: textColor }}>{docFrontFileName || "id-card.png"}</Text>
                <Text style={{ fontSize: 10, color: textMuted }}>{docFrontFileSize ? formatFileSize(docFrontFileSize) : "344 KB"}</Text>
              </View>
              <Pressable onPress={() => setPreviewImageUri(docFrontImage)} hitSlop={6}>
                <Ionicons name="eye-outline" size={18} color={PRIMARY} />
              </Pressable>
              <Pressable onPress={() => { setDocFrontImage(null); setDocFrontFileName(null); setDocFrontFileSize(null); }} hitSlop={6}>
                <Ionicons name="trash-outline" size={18} color="#dc2626" />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => pickDocFile(setDocFrontImage, setDocFrontFileName, setDocFrontFileSize)}
              style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: inputBorder, backgroundColor: inputBg, borderRadius: 10, paddingVertical: 22, alignItems: "center", gap: 6 }}
            >
              <Ionicons name="cloud-upload-outline" size={22} color={textMuted} />
              <Text style={{ fontSize: 11, color: textSecondary, fontWeight: "600" }}>{lo ? "ອັບໂຫຼດໄຟລ໌" : "Upload File"}</Text>
              <Text style={{ fontSize: 10, color: textMuted }}>PNG, JPG, PDF · max 3 MB</Text>
            </Pressable>
          )}
        </View>

        {/* Selfie upload */}
        <View style={{ marginTop: 12 }}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ຮູບແບບຍືນຢັນຕົວຕົນ" : "Identity Selfie"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8, padding: 10, borderRadius: 10, backgroundColor: "rgba(0,53,189,0.06)", borderWidth: 1, borderColor: "rgba(0,53,189,0.15)" }}>
            <Ionicons name="information-circle" size={14} color={PRIMARY} />
            <Text style={{ fontSize: 10, color: textSecondary, flex: 1 }}>
              {lo ? "ຖ່າຍຮູບໃບໜ້າພ້ອມຖືບັດປະຈຳຕົວ ແລະ ບັດປະຈຳຕົວຕ້ອງເຫັນທຸກຮູບໃຫ້ຄົບຖ້ວນຊັດເຈນ" : "Hold your ID next to your face — both must be clearly visible"}
            </Text>
          </View>
          {profileImage ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: inputBorder, backgroundColor: inputBg }}>
              <Image source={{ uri: profileImage }} style={{ width: 44, height: 44, borderRadius: 6 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: "700", color: textColor }}>photo.jpg</Text>
                <Text style={{ fontSize: 10, color: textMuted }}>344 KB</Text>
              </View>
              <Pressable onPress={() => setPreviewImageUri(profileImage)} hitSlop={6}>
                <Ionicons name="eye-outline" size={18} color={PRIMARY} />
              </Pressable>
              <Pressable onPress={() => setProfileImage(null)} hitSlop={6}>
                <Ionicons name="trash-outline" size={18} color="#dc2626" />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => pickImage(setProfileImage, [3, 4])}
              style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: inputBorder, backgroundColor: inputBg, borderRadius: 10, paddingVertical: 22, alignItems: "center", gap: 6 }}
            >
              <Ionicons name="cloud-upload-outline" size={22} color={textMuted} />
              <Text style={{ fontSize: 11, color: textSecondary, fontWeight: "600" }}>{lo ? "ອັບໂຫຼດໄຟລ໌" : "Upload File"}</Text>
              <Text style={{ fontSize: 10, color: textMuted }}>PNG, JPG, PDF · max 3 MB</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );

  const renderNewStep2OtpVerification = () => {
    const phoneMask = phone ? `+856 ${phone.slice(0, 2)}***${phone.slice(-3)}` : "+856 20 XXX XXX";
    const emailMask = companyEmail
      ? companyEmail.replace(/^(.{2}).+(@.+)$/, "$1****$2")
      : "ma****@example.com";

    return (
      <View style={styles.stepContent}>
        {/* Decorative hero */}
        <View style={{ borderRadius: 16, overflow: "hidden", marginBottom: 14, height: 120 }}>
          <LinearGradient
            colors={["#0f766e", "#0035BD"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 }}
          >
            <Text style={{ color: "#ffffff", fontSize: 18, fontWeight: "800", textAlign: "center" }}>
              {lo ? "ການຍືນຍັນຂໍ້ມູນ OTP" : "OTP Verification"}
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 12, marginTop: 4, textAlign: "center" }}>
              {lo ? "ກະລຸນາຍືນຍັນຂໍ້ມູນ OTP ໃຫ້ຄົບຖ້ວນ" : "Please complete OTP verification"}
            </Text>
          </LinearGradient>
        </View>

        <View style={sectionCardStyle}>
          {!otpSent ? (
            <>
              {/* Phone icon at top */}
              <View style={{ alignItems: "center", marginBottom: 12 }}>
                <View style={{ width: 56, height: 64, borderRadius: 10, borderWidth: 2, borderColor: "#0f766e", alignItems: "center", justifyContent: "flex-end", paddingBottom: 6 }}>
                  <View style={{ width: 16, height: 2, borderRadius: 1, backgroundColor: "#0f766e" }} />
                </View>
              </View>
              <Text style={{ fontSize: 16, fontWeight: "800", color: textColor, textAlign: "center" }}>
                {lo ? "ຍືນຢັນ OTP" : "OTP Verification"}
              </Text>
              <Text style={{ fontSize: 11, color: textMuted, textAlign: "center", marginTop: 4, marginBottom: 16 }}>
                {lo ? "ກະລຸນາເລືອກຊ່ອງທາງ ໃນການສົ່ງລະຫັດ OTP" : "Pick a channel to receive your OTP code"}
              </Text>

              {/* Phone option */}
              <Pressable
                onPress={() => { haptic(Haptics.ImpactFeedbackStyle.Light); setOtpChannel("phone"); }}
                style={{
                  flexDirection: "row", alignItems: "center", gap: 12,
                  padding: 14, borderRadius: 12,
                  borderWidth: 1.5,
                  borderColor: otpChannel === "phone" ? "#0f766e" : inputBorder,
                  backgroundColor: otpChannel === "phone" ? "rgba(15,118,110,0.06)" : inputBg,
                  marginBottom: 10,
                }}
              >
                <Ionicons name="call-outline" size={18} color={otpChannel === "phone" ? "#0f766e" : textMuted} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: "800", color: textColor }}>
                    {lo ? "ເບີໂທລະສັບ" : "Phone Number"}
                  </Text>
                  <Text style={{ fontSize: 11, color: textMuted, marginTop: 2 }}>
                    {lo ? "ສົ່ງລະຫັດໄປທີ່ເບີໂທ" : "Send code via SMS"} : {phoneMask}
                  </Text>
                </View>
                <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: otpChannel === "phone" ? "#0f766e" : inputBorder, alignItems: "center", justifyContent: "center" }}>
                  {otpChannel === "phone" && <View style={{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: "#0f766e" }} />}
                </View>
              </Pressable>

              {/* Email option */}
              <Pressable
                onPress={() => { haptic(Haptics.ImpactFeedbackStyle.Light); setOtpChannel("email"); }}
                style={{
                  flexDirection: "row", alignItems: "center", gap: 12,
                  padding: 14, borderRadius: 12,
                  borderWidth: 1.5,
                  borderColor: otpChannel === "email" ? "#0f766e" : inputBorder,
                  backgroundColor: otpChannel === "email" ? "rgba(15,118,110,0.06)" : inputBg,
                  marginBottom: 14,
                }}
              >
                <Ionicons name="mail-outline" size={18} color={otpChannel === "email" ? "#0f766e" : textMuted} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: "800", color: textColor }}>
                    {lo ? "ອີເມວ" : "Email"}
                  </Text>
                  <Text style={{ fontSize: 11, color: textMuted, marginTop: 2 }}>
                    {lo ? "ສົ່ງລະຫັດໄປທີ່ອີເມວ" : "Send code via email"} : {emailMask}
                  </Text>
                </View>
                <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: otpChannel === "email" ? "#0f766e" : inputBorder, alignItems: "center", justifyContent: "center" }}>
                  {otpChannel === "email" && <View style={{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: "#0f766e" }} />}
                </View>
              </Pressable>

              {/* Send OTP CTA */}
              <Pressable
                onPress={sendOtp}
                style={({ pressed }) => [
                  { backgroundColor: "#0f766e", paddingVertical: 13, borderRadius: 12, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 6, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Ionicons name="paper-plane-outline" size={16} color="#ffffff" />
                <Text style={{ color: "#ffffff", fontSize: 13, fontWeight: "800" }}>
                  {lo ? "ຮັບລະຫັດ OTP" : "Send OTP"}
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              {/* OTP digit entry */}
              <Text style={{ fontSize: 16, fontWeight: "800", color: textColor, textAlign: "center" }}>
                {lo ? "ປ້ອນລະຫັດ OTP" : "Enter OTP"}
              </Text>
              <Text style={{ fontSize: 11, color: textMuted, textAlign: "center", marginTop: 4, marginBottom: 14 }}>
                {lo ? `ລະຫັດ 6 ຫຼັກໄດ້ສົ່ງໄປ ${otpChannel === "phone" ? phoneMask : emailMask}` : `6-digit code sent to ${otpChannel === "phone" ? phoneMask : emailMask}`}
              </Text>
              <View style={styles.otpRow}>
                {otp.map((digit, i) => (
                  <TextInput
                    key={i}
                    ref={(ref) => { otpRefs.current[i] = ref; }}
                    style={[styles.otpBox, { backgroundColor: inputBg, borderColor: digit ? "#0f766e" : inputBorder, color: textColor }]}
                    value={digit}
                    onChangeText={(txt) => handleOtpChange(txt.slice(-1), i)}
                    onKeyPress={({ nativeEvent }) => handleOtpKeyPress(nativeEvent.key, i)}
                    keyboardType="number-pad"
                    maxLength={1}
                    textAlign="center"
                  />
                ))}
              </View>
              <Pressable
                onPress={handleVerifyOtp}
                disabled={otp.join("").length < 6}
                style={({ pressed }) => [
                  { marginTop: 14, backgroundColor: "#0f766e", paddingVertical: 13, borderRadius: 12, alignItems: "center", flexDirection: "row", justifyContent: "center", gap: 6 },
                  otp.join("").length < 6 && { opacity: 0.4 },
                  pressed && otp.join("").length === 6 && { opacity: 0.85 },
                ]}
              >
                <Ionicons name="checkmark-circle-outline" size={16} color="#ffffff" />
                <Text style={{ color: "#ffffff", fontSize: 13, fontWeight: "800" }}>
                  {lo ? "ຢືນຢັນ" : "Verify"}
                </Text>
              </Pressable>
              <Pressable onPress={sendOtp} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 12 }}>
                <Ionicons name="refresh-outline" size={13} color="#0f766e" />
                <Text style={{ color: "#0f766e", fontSize: 12, fontWeight: "700" }}>
                  {lo ? "ສົ່ງລະຫັດອີກຄັ້ງ" : "Resend code"}
                </Text>
              </Pressable>
              <Pressable onPress={() => { setOtpSent(false); setOtp(["", "", "", "", "", ""]); }} style={{ alignItems: "center", marginTop: 4 }}>
                <Text style={{ color: textMuted, fontSize: 11, fontWeight: "600" }}>
                  {lo ? "← ປ່ຽນຊ່ອງທາງ" : "← Change channel"}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    );
  };

  const renderNewStep3SystemLogin = () => (
    <View style={styles.stepContent}>
      {/* Decorative hero */}
      <View style={{ borderRadius: 16, overflow: "hidden", marginBottom: 14, height: 120 }}>
        <LinearGradient
          colors={["#0f766e", "#0035BD"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 }}
        >
          <Text style={{ color: "#ffffff", fontSize: 18, fontWeight: "800", textAlign: "center" }}>
            {lo ? "ຂໍ້ມູນການເຂົ້າໃຊ້ງານລະບົບ" : "System Login Info"}
          </Text>
          <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 12, marginTop: 4, textAlign: "center" }}>
            {lo ? "ກະລຸນາປ້ອນຂໍ້ມູນການເຂົ້າໃຊ້ງານລະບົບ" : "Provide your system login details"}
          </Text>
        </LinearGradient>
      </View>

      {/* ── Primary admin (system user) ─────────────────────────────────── */}
      <View style={sectionCardStyle}>
        <Text style={sectionTitleStyle}>
          {lo ? "ຂໍ້ມູນຜູ້ໃຊ້ງານລະບົບ" : "System User Info"} <Text style={{ color: "#ef4444" }}>*</Text>
        </Text>

        {/* Avatar */}
        <Pressable
          onPress={() => pickImage(setProfileImage, [1, 1])}
          style={{ alignSelf: "flex-start", marginBottom: 12, alignItems: "center", gap: 4 }}
        >
          <View style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: avatarPlaceholderBg, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: inputBorder }}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={{ width: 64, height: 64, borderRadius: 12 }} />
            ) : (
              <Ionicons name="person" size={26} color={PRIMARY} />
            )}
          </View>
          <Text style={{ fontSize: 10, fontWeight: "600", color: textMuted }}>
            {lo ? "ອັບໂຫຼດຮູບ" : "Upload"}
          </Text>
        </Pressable>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ຊື່" : "First Name"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <TextInput
                style={[styles.input, { color: textColor }]}
                value={adminFullName}
                onChangeText={setAdminFullName}
                placeholder={lo ? "ກະລຸນາປ້ອນຊື່" : "Enter"}
                placeholderTextColor={textMuted}
              />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ນາມສະກຸນ" : "Last Name"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <TextInput
                style={[styles.input, { color: textColor }]}
                value={adminLastNameSplit}
                onChangeText={setAdminLastNameSplit}
                placeholder={lo ? "ກະລຸນາປ້ອນນາມສະກຸນ" : "Enter"}
                placeholderTextColor={textMuted}
              />
            </View>
          </View>
        </View>

        <View style={{ marginTop: 12 }}>
          <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ຕຳແໜ່ງ" : "Position"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
          <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput style={[styles.input, { color: textColor }]} value={adminPosition} onChangeText={setAdminPosition} placeholder={lo ? "ກະລຸນາປ້ອນຕຳແໜ່ງ" : "Enter"} placeholderTextColor={textMuted} />
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ອີເມວ" : "Email"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <TextInput style={[styles.input, { color: textColor }]} value={adminEmail} onChangeText={setAdminEmail} placeholder={lo ? "ກະລຸນາປ້ອນອີເມວ" : "Enter"} placeholderTextColor={textMuted} keyboardType="email-address" autoCapitalize="none" />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ສ້າງລະຫັດຜ່ານ" : "Password"} <Text style={{ color: "#ef4444" }}>*</Text></Text>
            <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
              <TextInput style={[styles.input, { color: textColor, flex: 1 }]} value={password} onChangeText={setPassword} placeholder={lo ? "ກະລຸນາປ້ອນລະຫັດຜ່ານ" : "Enter"} placeholderTextColor={textMuted} secureTextEntry={!showPassword} />
              <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={6}>
                <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={16} color={textMuted} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Password rules */}
        <View style={{ marginTop: 12, gap: 6 }}>
          {[
            { ok: password.length >= 8, lo: "ຕ້ອງມີຢ່າງນ້ອຍ 8 ຕົວອັກສອນ", en: "At least 8 characters" },
            { ok: /[A-Z]/.test(password) && /[a-z]/.test(password), lo: "ຕ້ອງມີຕົວອັກສອນພິມໃຫຍ່ ແລະ ຕົວອັກສອນພິມນ້ອຍ", en: "Upper & lowercase letters" },
            { ok: /[0-9]/.test(password) || /[!@#$%]/.test(password), lo: "ຕ້ອງມີຕົວເລກ ຫຼື ອັກຂະລັກພິເສດ (!@#$%)", en: "Number or special character (!@#$%)" },
          ].map((r, i) => (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name={r.ok ? "checkmark-circle" : "ellipse-outline"} size={12} color={r.ok ? "#059669" : PRIMARY} />
              <Text style={{ fontSize: 11, color: r.ok ? "#059669" : PRIMARY, fontWeight: "600" }}>
                {lo ? r.lo : r.en}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* ── Assistants (optional) ──────────────────────────────────────── */}
      <View style={sectionCardStyle}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
          <View style={{ flex: 1 }}>
            <Text style={sectionTitleStyle}>
              {lo ? "ຂໍ້ມູນຜູ້ຊ່ວຍ (ຖ້າມີ)" : "Assistants (optional)"}
            </Text>
            <Text style={{ fontSize: 10, color: textMuted, marginTop: 2 }}>
              {lo ? "ທ່ານສາມາດປ້ອນຂໍ້ມູນຜູ້ຊ່ວຍໄດ້" : "You may add additional assistants"}
            </Text>
          </View>
          <Pressable
            onPress={addAssistant}
            style={({ pressed }) => [
              { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: "#0f766e", backgroundColor: "rgba(15,118,110,0.08)", opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Ionicons name="add-circle" size={14} color="#0f766e" />
            <Text style={{ color: "#0f766e", fontSize: 11, fontWeight: "800" }}>
              {lo ? "ເພີ່ມຜູ້ຊ່ວຍ" : "Add Assistant"}
            </Text>
          </Pressable>
        </View>

        {assistants.length === 0 ? (
          <View style={{ alignItems: "center", paddingVertical: 20, gap: 6 }}>
            <Ionicons name="people-outline" size={26} color={textMuted} />
            <Text style={{ fontSize: 11, color: textMuted, fontWeight: "600" }}>
              {lo ? "ຍັງບໍ່ມີຜູ້ຊ່ວຍ" : "No assistants yet"}
            </Text>
          </View>
        ) : (
          assistants.map((a, idx) => (
            <View
              key={a.id}
              style={{
                marginTop: 12,
                padding: 12,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: inputBorder,
                backgroundColor: inputBg,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                <Text style={{ fontSize: 12, fontWeight: "800", color: textColor }}>
                  {lo ? `ຜູ້ຊ່ວຍ #${idx + 1}` : `Assistant #${idx + 1}`}
                </Text>
                <Pressable onPress={() => removeAssistant(a.id)} hitSlop={6}>
                  <Ionicons name="trash-outline" size={16} color="#dc2626" />
                </Pressable>
              </View>

              <View style={{ width: 56, height: 56, borderRadius: 10, backgroundColor: avatarPlaceholderBg, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: inputBorder, marginBottom: 12 }}>
                {a.avatar ? <Image source={{ uri: a.avatar }} style={{ width: 56, height: 56, borderRadius: 10 }} /> : <Ionicons name="person" size={22} color={PRIMARY} />}
              </View>

              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ຊື່" : "First Name"}</Text>
                  <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                    <TextInput style={[styles.input, { color: textColor }]} value={a.firstName} onChangeText={(t) => updateAssistant(a.id, { firstName: t })} placeholder={lo ? "ປ້ອນຊື່" : "Enter"} placeholderTextColor={textMuted} />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ນາມສະກຸນ" : "Last Name"}</Text>
                  <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                    <TextInput style={[styles.input, { color: textColor }]} value={a.lastName} onChangeText={(t) => updateAssistant(a.id, { lastName: t })} placeholder={lo ? "ປ້ອນນາມສະກຸນ" : "Enter"} placeholderTextColor={textMuted} />
                  </View>
                </View>
              </View>

              <View style={{ marginTop: 12 }}>
                <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ຕຳແໜ່ງ" : "Position"}</Text>
                <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                  <TextInput style={[styles.input, { color: textColor }]} value={a.position} onChangeText={(t) => updateAssistant(a.id, { position: t })} placeholder={lo ? "ປ້ອນຕຳແໜ່ງ" : "Enter"} placeholderTextColor={textMuted} />
                </View>
              </View>

              <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ອີເມວ" : "Email"}</Text>
                  <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                    <TextInput style={[styles.input, { color: textColor }]} value={a.email} onChangeText={(t) => updateAssistant(a.id, { email: t })} placeholder={lo ? "ປ້ອນອີເມວ" : "Enter"} placeholderTextColor={textMuted} keyboardType="email-address" autoCapitalize="none" />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: textSecondary }]}>{lo ? "ເບີໂທລະສັບ" : "Phone"}</Text>
                  <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                    <Text style={{ color: textColor, fontSize: 12, fontWeight: "700", marginRight: 4 }}>+856</Text>
                    <TextInput style={[styles.input, { color: textColor }]} value={a.phone} onChangeText={(t) => updateAssistant(a.id, { phone: t })} keyboardType="phone-pad" placeholder="20 XXX XXX" placeholderTextColor={textMuted} />
                  </View>
                </View>
              </View>
            </View>
          ))
        )}
      </View>
    </View>
  );

  const renderConfirmation = () => {
    const selectedLegal = legalStructureOptions.find(o => o.value === legalStructure);
    return (
      <View style={styles.stepContent}>
        <View style={styles.stepHeader}>
          <Text style={[styles.stepTitle, { color: textColor }]}>{language === "lo" ? "ຢືນຢັນຂໍ້ມູນ" : "Confirm Information"}</Text>
          <Text style={[styles.stepSubtitle, { color: textSecondary }]}>{language === "lo" ? "ກະລຸນາກວດສອບກ່ອນລົງທະບຽນ" : "Please review before registering"}</Text>
        </View>

        <View style={[styles.confirmCard, { backgroundColor: confirmCardBg, borderColor: confirmCardBorder }]}>
          <View style={styles.confirmRow}>
            {userType === "company" ? (
              companyLogo ? (
                <Image source={{ uri: companyLogo }} style={styles.confirmAvatar} />
              ) : (
                <View style={[styles.confirmAvatar, { backgroundColor: COMPANY_COLOR + "12", alignItems: "center", justifyContent: "center" }]}>
                  <Ionicons name="business" size={24} color={COMPANY_COLOR} />
                </View>
              )
            ) : (
              profileImage ? (
                <Image source={{ uri: profileImage }} style={styles.confirmAvatar} />
              ) : (
                <View style={[styles.confirmAvatar, { backgroundColor: getTypeColor() + "12", alignItems: "center", justifyContent: "center" }]}>
                  <Ionicons name="person" size={24} color={getTypeColor()} />
                </View>
              )
            )}
            <View style={{ flex: 1 }}>
              <Text style={[styles.confirmName, { color: textColor }]}>{displayName()}</Text>
              {userType === "company" && companyNameEn ? (
                <Text style={[styles.confirmPhone, { color: textSecondary }]}>{companyNameEn}</Text>
              ) : (
                <Text style={[styles.confirmPhone, { color: textSecondary }]}>{fullPhone}</Text>
              )}
            </View>
          </View>
        </View>

        <View style={[styles.confirmCard, { backgroundColor: confirmCardBg, borderColor: confirmCardBorder }]}>
          <View style={styles.confirmSection}>
            <Text style={[styles.confirmSectionTitle, { color: textMuted }]}>{language === "lo" ? "ຂໍ້ມູນລົງທະບຽນ" : "Registration Details"}</Text>
            <View style={styles.confirmInfoGrid}>
              <View style={styles.confirmInfoItem}>
                <Ionicons name="people-outline" size={16} color={textMuted} />
                <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ປະເພດ" : "Type"}</Text>
                <Text style={[styles.confirmInfoValue, { color: getTypeColor() }]}>{getTypeLabel()}</Text>
              </View>
              {userType === "citizen" && (
                <View style={styles.confirmInfoItem}>
                  <Ionicons name="person-outline" size={16} color={textMuted} />
                  <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{t.auth.gender}</Text>
                  <Text style={[styles.confirmInfoValue, { color: textColor }]}>
                    {gender === "male" ? t.auth.male : gender === "female" ? t.auth.female : (language === "lo" ? "ອື່ນໆ" : "Other")}
                  </Text>
                </View>
              )}
              {userType === "company" && (
                <>
                  <View style={styles.confirmInfoItem}>
                    <Ionicons name="business-outline" size={16} color={textMuted} />
                    <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ຊື່ບໍລິສັດ" : "Company"}</Text>
                    <Text style={[styles.confirmInfoValue, { color: textColor }]} numberOfLines={2}>{companyName}</Text>
                  </View>
                  <View style={styles.confirmInfoItem}>
                    <Ionicons name="globe-outline" size={16} color={textMuted} />
                    <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ຊື່ (EN)" : "Name (EN)"}</Text>
                    <Text style={[styles.confirmInfoValue, { color: textColor }]}>{companyNameEn}</Text>
                  </View>
                  <View style={styles.confirmInfoItem}>
                    <Ionicons name="document-text-outline" size={16} color={textMuted} />
                    <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ເລກທະບຽນ" : "Reg #"}</Text>
                    <Text style={[styles.confirmInfoValue, { color: textColor }]}>{companyRegNumber}</Text>
                  </View>
                  <View style={styles.confirmInfoItem}>
                    <Ionicons name="receipt-outline" size={16} color={textMuted} />
                    <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ອາກອນ" : "Tax ID"}</Text>
                    <Text style={[styles.confirmInfoValue, { color: textColor }]}>{taxId}</Text>
                  </View>
                  {registrationDate ? (
                    <View style={styles.confirmInfoItem}>
                      <Ionicons name="calendar-outline" size={16} color={textMuted} />
                      <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ວັນທີຈົດ" : "Reg Date"}</Text>
                      <Text style={[styles.confirmInfoValue, { color: textColor }]}>{registrationDate}</Text>
                    </View>
                  ) : null}
                  <View style={styles.confirmInfoItem}>
                    <RNText style={{ fontSize: 16 }}>{selectedCountry?.flag || "\u{1F1F1}\u{1F1E6}"}</RNText>
                    <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ປະເທດ" : "Country"}</Text>
                    <Text style={[styles.confirmInfoValue, { color: textColor }]}>{selectedCountry ? (language === "lo" ? selectedCountry.lo : selectedCountry.en) : registrationCountry}</Text>
                  </View>
                  {selectedLegal ? (
                    <View style={styles.confirmInfoItem}>
                      <Ionicons name="briefcase-outline" size={16} color={textMuted} />
                      <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ນິຕິບຸກຄົນ" : "Legal"}</Text>
                      <Text style={[styles.confirmInfoValue, { color: textColor }]}>{language === "lo" ? selectedLegal.lo : selectedLegal.en}</Text>
                    </View>
                  ) : null}
                  <View style={styles.confirmInfoItem}>
                    <Ionicons name="construct-outline" size={16} color={textMuted} />
                    <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ປະເພດທຸລະກິດ" : "Business"}</Text>
                    <Text style={[styles.confirmInfoValue, { color: textColor }]} numberOfLines={3}>
                      {businessTypes.map(bt => allBusinessTypes.find(a => a.value === bt)?.label[language] || bt).join(", ") || "-"}
                    </Text>
                  </View>
                  <View style={styles.confirmInfoItem}>
                    <Ionicons name="apps-outline" size={16} color={textMuted} />
                    <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ບໍລິການ" : "Services"}</Text>
                    <Text style={[styles.confirmInfoValue, { color: textColor }]} numberOfLines={3}>
                      {serviceScopes.map(sc => {
                        const opt = serviceScopeOptions.find(o => o.value === sc);
                        return opt ? (language === "lo" ? opt.lo : opt.en) : sc;
                      }).join(", ") || "-"}
                    </Text>
                  </View>
                </>
              )}
            </View>
          </View>
        </View>

        {userType === "company" && (companyRegDoc || businessLicenseDoc || authorizationDoc || taxDocument || govContractDoc) && (
          <View style={[styles.confirmCard, { backgroundColor: confirmCardBg, borderColor: confirmCardBorder }]}>
            <Text style={[styles.confirmSectionTitle, { color: textMuted, marginBottom: 8 }]}>{language === "lo" ? "ເອກະສານ" : "Documents"}</Text>
            <View style={styles.confirmDocRow}>
              {companyRegDoc && <Image source={{ uri: companyRegDoc }} style={styles.confirmDocThumb} />}
              {businessLicenseDoc && <Image source={{ uri: businessLicenseDoc }} style={styles.confirmDocThumb} />}
              {authorizationDoc && <Image source={{ uri: authorizationDoc }} style={styles.confirmDocThumb} />}
              {taxDocument && <Image source={{ uri: taxDocument }} style={styles.confirmDocThumb} />}
              {govContractDoc && <Image source={{ uri: govContractDoc }} style={styles.confirmDocThumb} />}
            </View>
          </View>
        )}

        {userType === "company" && (
          <View style={[styles.confirmCard, { backgroundColor: confirmCardBg, borderColor: confirmCardBorder }]}>
            <View style={styles.confirmSection}>
              <Text style={[styles.confirmSectionTitle, { color: textMuted }]}>{language === "lo" ? "ຜູ້ດູແລລະບົບ" : "Admin"}</Text>
              <View style={styles.confirmInfoGrid}>
                <View style={styles.confirmInfoItem}>
                  <Ionicons name="person-outline" size={16} color={textMuted} />
                  <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ຊື່" : "Name"}</Text>
                  <Text style={[styles.confirmInfoValue, { color: textColor }]}>{adminFullName}</Text>
                </View>
                <View style={styles.confirmInfoItem}>
                  <Ionicons name="ribbon-outline" size={16} color={textMuted} />
                  <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ຕຳແໜ່ງ" : "Position"}</Text>
                  <Text style={[styles.confirmInfoValue, { color: textColor }]}>{adminPosition}</Text>
                </View>
                <View style={styles.confirmInfoItem}>
                  <Ionicons name="call-outline" size={16} color={textMuted} />
                  <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>{language === "lo" ? "ເບີໂທ" : "Phone"}</Text>
                  <Text style={[styles.confirmInfoValue, { color: textColor }]}>{adminPhone}</Text>
                </View>
                {adminEmail ? (
                  <View style={styles.confirmInfoItem}>
                    <Ionicons name="mail-outline" size={16} color={textMuted} />
                    <Text style={[styles.confirmInfoLabel, { color: textMuted }]}>Email</Text>
                    <Text style={[styles.confirmInfoValue, { color: textColor }]}>{adminEmail}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>
        )}

        {userType === "citizen" && (docFrontImage || docBackImage || companyDocImage) && (
          <View style={[styles.confirmCard, { backgroundColor: confirmCardBg, borderColor: confirmCardBorder }]}>
            <Text style={[styles.confirmSectionTitle, { color: textMuted, marginBottom: 8 }]}>{language === "lo" ? "ເອກະສານ" : "Documents"}</Text>
            <View style={styles.confirmDocRow}>
              {companyDocImage && <Image source={{ uri: companyDocImage }} style={styles.confirmDocThumb} />}
              {docFrontImage && <Image source={{ uri: docFrontImage }} style={styles.confirmDocThumb} />}
              {docBackImage && <Image source={{ uri: docBackImage }} style={styles.confirmDocThumb} />}
            </View>
          </View>
        )}
      </View>
    );
  };

  // Validation for the new 3-step flow:
  //  step 1 — business + personal info: temporarily unblocked so the flow
  //    can be navigated end-to-end without filling every required field.
  //    Re-enable the field checks below before shipping.
  //  step 2 — OTP: handled inside the step (Send/Verify drives advance)
  //  step 3 — admin login: require admin name + position + email + password
  const canProceedNewStep1 = true;
  // Original gate, kept for reference:
  // const canProceedNewStep1 =
  //   companyRegNumber.trim() &&
  //   companyPhone.trim() &&
  //   firstName.trim() &&
  //   lastName.trim() &&
  //   coordinatorFirstName.trim() &&
  //   coordinatorLastName.trim() &&
  //   docNumber.trim();
  const canProceedNewStep3 =
    adminFullName.trim() &&
    adminLastNameSplit.trim() &&
    adminPosition.trim() &&
    adminEmail.trim() &&
    password.length >= 8 &&
    /[A-Z]/.test(password) && /[a-z]/.test(password) &&
    (/[0-9]/.test(password) || /[!@#$%]/.test(password));

  const getCurrentCanProceed = () => {
    if (step === 1) return !!canProceedNewStep1;
    if (step === 2) return otpVerified;
    if (step === 3) return !!canProceedNewStep3;
    return true;
  };

  // Bottom bar is shown on step 1 and step 3 (form steps). Step 2 has its
  // own internal CTA ("ຮັບລະຫັດ OTP" → "ຢືນຢັນ"), so we suppress the global
  // Next button there to avoid two competing primary actions.
  const showBottomBar = (step === 1 || step === 3 || showConfirmation);

  const renderCurrentStep = () => {
    if (showConfirmation) return renderConfirmation();
    if (step === 1) return renderNewStep1PersonalBusiness();
    if (step === 2) return renderNewStep2OtpVerification();
    if (step === 3) return renderNewStep3SystemLogin();
    return null;
  };

  return (
    <View style={styles.container}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? "#030912" : "#ffffff" }]} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <View style={[styles.topBar, { paddingTop: insets.top + webTopInset + 8 }]}>
          <Pressable onPress={goBack} style={styles.backBtn} hitSlop={12}>
            <Ionicons name="arrow-back" size={22} color={textColor} />
          </Pressable>
          <Text style={[styles.topBarTitle, { color: textColor }]}>{t.auth.register}</Text>
          {renderCircularStep()}
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + webBottomInset + 100 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.glassPanel, { backgroundColor: panelBg, borderColor: panelBorder }]}>
            {renderCurrentStep()}
          </View>
        </ScrollView>

        {showBottomBar && (
        <View style={[styles.bottomBar, {
          paddingBottom: keyboardVisible ? 12 : insets.bottom + webBottomInset + 12,
          backgroundColor: bottomBarBg,
          borderTopColor: bottomBarBorder,
        }]}>
          {registerError ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(239,68,68,0.08)", padding: 10, borderRadius: 12, marginBottom: 6, marginHorizontal: 16 }}>
              <Ionicons name="alert-circle" size={16} color="#ef4444" />
              <Text style={{ fontSize: 13, fontWeight: "500", color: "#ef4444", flex: 1 }}>{registerError}</Text>
            </View>
          ) : null}
          {showConfirmation ? (
            <Pressable
              style={({ pressed }) => [styles.primaryBtn, loading && { opacity: 0.7 }, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
              onPress={handleRegister}
              disabled={loading}
              testID="register-btn"
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                  <Text style={styles.primaryBtnText}>{t.auth.register}</Text>
                </>
              )}
            </Pressable>
          ) : (
            <Pressable
              style={({ pressed }) => [styles.primaryBtn, !getCurrentCanProceed() && styles.btnDisabled, pressed && getCurrentCanProceed() && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
              onPress={goNext}
              disabled={!getCurrentCanProceed()}
              testID="next-btn"
            >
              <Text style={styles.primaryBtnText}>
                {step === totalSteps
                  ? (language === "lo" ? "ສົ່ງຂໍ້ມູນລົງທະບຽນ" : "Submit Registration")
                  : (language === "lo" ? "ຕໍ່ໄປ" : "Next")}
              </Text>
              <Ionicons name="arrow-forward" size={20} color="#fff" />
            </Pressable>
          )}
        </View>
        )}
      </KeyboardAvoidingView>

      {renderSuccessPopup()}

      <Modal visible={!!previewImageUri} animationType="fade" transparent>
        <Pressable style={styles.previewOverlay} onPress={() => setPreviewImageUri(null)}>
          <View style={[styles.previewContainer, { backgroundColor: isDark ? "#1a1d35" : "#fff" }]}>
            <View style={styles.previewHeader}>
              <Text style={[styles.previewTitle, { color: textColor }]}>{language === "lo" ? "ເບິ່ງເອກະສານ" : "Document Preview"}</Text>
              <Pressable onPress={() => setPreviewImageUri(null)} hitSlop={12}>
                <Ionicons name="close-circle" size={28} color={textMuted} />
              </Pressable>
            </View>
            {previewImageUri && (
              <Image source={{ uri: previewImageUri }} style={styles.previewImage} resizeMode="contain" />
            )}
          </View>
        </Pressable>
      </Modal>

      <Modal visible={!!showPolicyModal} animationType="slide" transparent>
        <View style={styles.policyModalOverlay}>
          <View style={[styles.policyModalContainer, { backgroundColor: isDark ? "#1a1d35" : "#fff", paddingTop: insets.top + webTopInset + 12, paddingBottom: insets.bottom + webBottomInset + 20 }]}>
            <View style={[styles.policyModalHeader, { borderBottomColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}>
              <Pressable onPress={() => setShowPolicyModal(null)} hitSlop={12}>
                <Ionicons name="close" size={24} color={textColor} />
              </Pressable>
              <Text style={[styles.policyModalTitle, { color: textColor }]}>
                {showPolicyModal === "policy"
                  ? (language === "lo" ? "ນະໂຍບາຍ MTS" : "MTS Policy")
                  : (language === "lo" ? "ເງື່ອນໄຂການໃຊ້ບໍລິການ" : "Terms of Service")}
              </Text>
              <View style={{ width: 24 }} />
            </View>
            <ScrollView style={styles.policyModalScroll} contentContainerStyle={styles.policyModalContent} showsVerticalScrollIndicator={false}>
              <Text style={[styles.policyModalBody, { color: textColor }]}>
                {showPolicyModal === "policy"
                  ? (language === "lo" ? policy.lo : policy.en)
                  : (language === "lo" ? terms.lo : terms.en)}
              </Text>
              <Text style={[styles.policyModalDate, { color: textMuted }]}>
                {language === "lo" ? "ອັບເດດຫຼ້າສຸດ: " : "Last updated: "}
                {new Date(showPolicyModal === "policy" ? policy.updatedAt : terms.updatedAt).toLocaleDateString(language === "lo" ? "th-TH" : "en-US")}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <DatePickerModal
        visible={showExpiryPicker}
        onClose={() => setShowExpiryPicker(false)}
        onSelect={(dateStr) => { setDocExpiryDate(dateStr); setShowExpiryPicker(false); }}
        value={docExpiryDate}
        mode="full"
        minYear={new Date().getFullYear()}
        maxYear={new Date().getFullYear() + 20}
      />

      <DatePickerModal
        visible={showIssuePicker}
        onClose={() => setShowIssuePicker(false)}
        onSelect={(dateStr) => { setDocIssueDate(dateStr); setShowIssuePicker(false); }}
        value={docIssueDate}
        mode="full"
        minYear={1950}
        maxYear={new Date().getFullYear()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  userTypeChip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 16,
  },
  userTypeChipText: {
    fontSize: 13,
    fontWeight: "600",
  },
  container: { flex: 1 },
  flex: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 8,
    zIndex: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  topBarTitle: { flex: 1, fontSize: 17, fontWeight: "700", textAlign: "center" },
  scrollContent: { paddingHorizontal: 20, paddingTop: 8 },
  glassPanel: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    ...Platform.select({
      ios: { shadowColor: "rgba(0,0,0,0.1)", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 1, shadowRadius: 24 },
      android: { elevation: 4 },
      default: {},
    }),
  },
  stepContent: { gap: 16, alignItems: "stretch" },
  stepHeader: { gap: 4, marginBottom: 4 },
  stepTitle: { fontSize: 22, fontWeight: "700" },
  stepSubtitle: { fontSize: 13, lineHeight: 18 },
  typeCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    position: "relative",
  },
  typeCheckIcon: {
    position: "absolute",
    top: 12,
    right: 12,
    zIndex: 1,
  },
  typeCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  typeIconLarge: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  typeNameBold: { fontSize: 15, fontWeight: "700" },
  typeGoalText: { fontSize: 12, marginTop: 2, lineHeight: 17 },
  typeFeaturesBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
  },
  typeFeatureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  typeFeatureText: { fontSize: 12, lineHeight: 17, flex: 1 },
  step1Footer: { alignItems: "center", marginTop: 8 },
  step1FooterText: { fontSize: 13 },
  step1FooterLink: { color: PRIMARY, fontWeight: "700" },
  fieldGroup: { gap: 6, width: "100%" },
  fieldLabel: { fontSize: 13, fontWeight: "600" },
  inputRow: { flexDirection: "row", gap: 8, width: "100%" },
  countryCode: {
    height: 50,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: "center",
  },
  countryCodeText: { fontSize: 15, fontWeight: "600" },
  phoneInput: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  input: { flex: 1, fontSize: 15, height: 50, padding: 0 },
  inputIcon: { marginRight: 10 },
  eyeBtn: { padding: 4 },
  hintBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  hintText: { flex: 1, fontSize: 12, lineHeight: 17 },
  sendOtpBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: PRIMARY,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  sendOtpBtnText: { fontSize: 15, fontWeight: "600", color: "#fff" },
  btnDisabled: { opacity: 0.4 },
  otpPhoneBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  otpPhoneText: { fontSize: 15, fontWeight: "700", flex: 1 },
  otpChangeText: { fontSize: 14, fontWeight: "700" },
  otpRow: { flexDirection: "row", gap: 8, width: "100%" },
  otpBox: {
    flex: 1,
    minWidth: 0,
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    fontSize: 20,
    fontWeight: "700" as const,
    textAlign: "center" as const,
    paddingHorizontal: 0,
  },
  resendRow: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "center", marginTop: 6 },
  resendText: { fontSize: 12, fontWeight: "600", color: PRIMARY },
  avatarPicker: { alignItems: "center", gap: 6 },
  avatarImage: { width: 80, height: 80, borderRadius: 40 },
  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarBadge: {
    position: "absolute",
    top: 56,
    right: "38%",
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  avatarLabel: { fontSize: 12, fontWeight: "500" },
  nameRow: { flexDirection: "row", gap: 10 },
  genderRow: { flexDirection: "row", gap: 8 },
  genderOption: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
  },
  genderText: { fontSize: 13, fontWeight: "600" },
  specGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  specOption: {
    width: "47%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
  },
  specText: { fontSize: 13, fontWeight: "600" },
  previewOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  previewContainer: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 20,
    overflow: "hidden",
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  previewTitle: { fontSize: 16, fontWeight: "700" },
  previewImage: {
    width: "100%",
    height: 340,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  docTypePillRow: {
    flexDirection: "row",
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  docTypePill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 42,
    borderRadius: 11,
  },
  docTypePillActive: {
    ...Platform.select({
      ios: { shadowColor: "rgba(0,0,0,0.08)", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 6 },
      android: { elevation: 2 },
      default: {},
    }),
  },
  docTypePillText: { fontSize: 13, fontWeight: "600" },
  digitalIdInputCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 16,
    gap: 14,
    marginBottom: 4,
  },
  digitalIdInputHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  digitalIdInputIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  digitalIdInputTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  digitalIdInputSubtitle: {
    fontSize: 11,
    fontWeight: "500",
    marginTop: 2,
  },
  digitalIdInputHint: {
    fontSize: 11,
    fontWeight: "500",
    marginTop: 6,
    marginLeft: 4,
  },
  digitalIdRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
    borderBottomWidth: 1,
    paddingBottom: 12,
  },
  digitalIdLabel: { fontSize: 14, fontWeight: "600" },
  switchTrack: {
    width: 44,
    height: 24,
    borderRadius: 12,
    justifyContent: "center",
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#fff",
    ...Platform.select({
      ios: { shadowColor: "rgba(0,0,0,0.15)", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 3 },
      android: { elevation: 2 },
      default: {},
    }),
  },
  docSectionTitle: { fontSize: 16, fontWeight: "700" },
  photoTipsBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  photoTipsTitle: { fontSize: 13, fontWeight: "700", marginBottom: 6 },
  photoTipsList: { gap: 3 },
  photoTipItem: { fontSize: 12, lineHeight: 17 },
  docUploadAreaNew: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: "dashed",
    gap: 6,
  },
  uploadIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  uploadBtnLabel: { fontSize: 14, fontWeight: "700" },
  uploadHintText: { fontSize: 11 },
  fileCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
    marginTop: 8,
  },
  fileThumbBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  fileThumbImage: { width: 44, height: 44, borderRadius: 10 },
  fileInfoCol: { flex: 1, gap: 2 },
  fileNameText: { fontSize: 13, fontWeight: "600" },
  fileSizeText: { fontSize: 11 },
  fileActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  datePickerRow: { flexDirection: "row", gap: 10 },
  datePickerBtn: {
    flexDirection: "row",
    alignItems: "center",
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    gap: 8,
  },
  datePickerText: { flex: 1, fontSize: 14 },
  dateDropdown: {
    maxHeight: 180,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 4,
  },
  dateOption: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dateOptionText: { fontSize: 14 },
  docTypeRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  docTypeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
  },
  docTypeText: { fontSize: 12, fontWeight: "600" },
  docUploadRow: { flexDirection: "row", gap: 10 },
  docUploadBox: {
    flex: 1,
    height: 100,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    overflow: "hidden",
  },
  docUploadBoxFull: {
    height: 120,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    overflow: "hidden",
  },
  docImage: { width: "100%", height: "100%", borderRadius: 16 },
  docImageFull: { width: "100%", height: "100%", borderRadius: 16 },
  docUploadLabel: { fontSize: 11, fontWeight: "500" },
  errorText: { fontSize: 11, fontWeight: "500", color: "#f43f5e", marginLeft: 4 },
  passwordRules: {
    padding: 14,
    borderRadius: 14,
    gap: 8,
  },
  passwordRuleTitle: { fontSize: 12, fontWeight: "600" },
  ruleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  ruleText: { fontSize: 12 },
  policySection: {
    gap: 14,
    marginTop: 4,
  },
  policyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  policyCheckbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  policyText: {
    fontSize: 13,
    flex: 1,
    lineHeight: 19,
  },
  policyLink: {
    color: PRIMARY,
    fontWeight: "600",
    textDecorationLine: "underline" as const,
  },
  policyModalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  policyModalContainer: { flex: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20, marginTop: 40 },
  policyModalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1 },
  policyModalTitle: { fontSize: 17, fontWeight: "700" },
  policyModalScroll: { flex: 1 },
  policyModalContent: { padding: 20 },
  policyModalBody: { fontSize: 14, lineHeight: 22 },
  policyModalDate: { fontSize: 12, marginTop: 20, textAlign: "right" },
  confirmCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  confirmRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  confirmAvatar: { width: 52, height: 52, borderRadius: 26 },
  confirmName: { fontSize: 17, fontWeight: "700" },
  confirmPhone: { fontSize: 13, marginTop: 2 },
  confirmSection: { gap: 10 },
  confirmSectionTitle: { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 1 },
  confirmInfoGrid: { gap: 10 },
  confirmInfoItem: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  confirmInfoLabel: { fontSize: 12, fontWeight: "500", width: 75 },
  confirmInfoValue: { fontSize: 14, fontWeight: "600", flex: 1 },
  confirmDocRow: { flexDirection: "row", gap: 10 },
  confirmDocThumb: { width: 80, height: 54, borderRadius: 10 },
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  primaryBtn: {
    height: 54,
    borderRadius: 18,
    backgroundColor: PRIMARY,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...Platform.select({
      ios: { shadowColor: PRIMARY, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 20 },
      android: { elevation: 8 },
      default: {},
    }),
  },
  primaryBtnText: { fontSize: 16, fontWeight: "700", color: "#fff" },
  successOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
  },
  successPopup: {
    width: "100%",
    maxWidth: 340,
    borderRadius: 24,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: "center",
  },
  successIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  successPopupTitle: {
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 16,
    textAlign: "center",
  },
  successUserInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    width: "100%",
    marginBottom: 16,
  },
  successPopupAvatar: { width: 44, height: 44, borderRadius: 22 },
  successPopupName: { fontSize: 15, fontWeight: "700" },
  successPopupPhone: { fontSize: 12, marginTop: 1 },
  typeBadgeSmall: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  typeBadgeSmallText: { fontSize: 11, fontWeight: "600" },
  successReadyText: {
    fontSize: 14,
    textAlign: "center",
  },
  successNoticeBox: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    width: "100%",
  },
  successNoticeTitle: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 3,
  },
  successNoticeText: {
    fontSize: 12,
    lineHeight: 18,
  },
  sectionDivider: {
    borderBottomWidth: 1,
    paddingBottom: 4,
    marginTop: 8,
  },
  sectionDividerText: {
    fontSize: 13,
    fontWeight: "700" as const,
    marginBottom: 8,
  },
  dropdownTrigger: {
    flexDirection: "row",
    alignItems: "center",
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: 14,
  },
  dropdownList: {
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 6,
    overflow: "hidden",
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dropdownItemText: {
    fontSize: 14,
    fontWeight: "500" as const,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  docDeleteBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  companyFormSection: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  companyFormSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  companyFormSectionIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  companyFormSectionTitle: {
    fontSize: 15,
    fontWeight: "700" as const,
    flex: 1,
  },
  companyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  companyBadgeText: {
    fontSize: 11,
    fontWeight: "600" as const,
  },
  companyGroupLabel: {
    fontSize: 12,
    fontWeight: "700" as const,
    marginBottom: 6,
  },
  companyChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  companyChipText: {
    fontSize: 13,
    fontWeight: "500" as const,
  },
});

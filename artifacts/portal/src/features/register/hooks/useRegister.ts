"use client";
import { useState, createElement, useRef } from "react";
import Step1 from "@/features/register/components/Step1";
import Step2 from "@/features/register/components/Step2";
import Step3 from "@/features/register/components/Step3";
import { useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { registerService } from "@/features/register/services/registerService";
// step 1
import { BadgeOutlined, ArticleOutlined } from "@mui/icons-material";
import {
  Assistant,
  FILES,
  FileType,
  FormStep1,
  ListTypeInfo,
  StatusRegister,
  UserSignin,
} from "@/shared/types/register";
import {
  notification,
  dialogConfirm,
  formatDateV2,
} from "@/shared/hooks/global";
import { useAppDispatch } from "@/shared/store/index";
import { setStep as setStoreStep } from "@/shared/store/global";
import { GetEnterpriseRecordResult } from "@/shared/types/verifyBusiness";
import { useFileStorage } from "@/shared/hooks/useFileStorage";
import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";

type EnterpriseRecord = GetEnterpriseRecordResult["publicEnterpriseRecord"];

const clean = (value: unknown): string => String(value ?? "").trim();
const fieldText = (field?: { _text?: string } | null): string =>
  clean(field?._text);

function buildEnterpriseAddress(company?: EnterpriseRecord): string {
  const location = company?.enterpriseLocation;
  const street = fieldText(location?.street);
  const village = fieldText(location?.villageNameLao);
  const district = fieldText(location?.districtNameLao);
  const province = fieldText(location?.provinceNameLao);
  const parts = [
    village ? `ບ້ານ ${village}` : "",
    district ? `ເມືອງ ${district}` : "",
    province ? `ແຂວງ ${province}` : "",
  ].filter(Boolean);

  return parts.join(", ") || street;
}

export const useRegister = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [step, setStep] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);

  const {
    saveFilesToIndexedDB,
    loadFilesFromIndexedDB,
    clearAllFilesFromIndexedDB,
    clearFileFromIndexedDB,
  } = useFileStorage();
  const list_steps = [
    { title: t("register.steps.step1.title") },
    { title: t("register.steps.step2.title") },
    { title: t("register.steps.step3.title") },
  ];
  const list_content = [
    {
      title: t("register.content.step1.title"),
      subtitle: t("register.content.step1.subtitle"),
      content: createElement(Step1),
    },
    {
      title: t("register.content.step2.title"),
      subtitle: t("register.content.step2.subtitle"),
      content: createElement(Step2),
    },
    {
      title: t("register.content.step3.title"),
      subtitle: t("register.content.step3.subtitle"),
      content: createElement(Step3),
    },
  ];
  const nextStep = (props: number) => {
    dispatch(setStoreStep(props));
  };
  // step 1
  const list_typeInfo: ListTypeInfo[] = [
    {
      icon: createElement(BadgeOutlined, {
        className: "!text-[24px]",
      }),
      title: t("register.card"),
      description: t("register.card_desc"),
    },
    {
      icon: createElement(ArticleOutlined, {
        className: "!text-[24px]",
      }),
      title: t("register.passport"),
      description: t("register.passport_desc"),
    },
  ];
  const list_genderlo = [
    { name: "ທ່ານ", id: 1 },
    { name: "ນາງ", id: 2 },
  ];
  const list_genderEn = [
    { name: "Mr.", id: 1 },
    { name: "Ms.", id: 2 },
  ];
  const [isCardDialogOpen, setIsCardDialogOpen] = useState<boolean>(false);
  const [form_1, setForm_1] = useState<FormStep1>({
    code_phone: "+856",
    phone: null,
    email: null,
    name: null,
    last_name: null,
    address: null,
    code_phone_contact: "+856",
    phone_contact: null,
    type_info: 1,
    card_no: null,
    card_expired: null,
    passport_no: null,
    passport_startDate: null,
    passport_expired: null,
    logoFiles: [],
    logoFilesPdf: [],
    enterpriseFiles: [],
    enterpriseFilesPdf: [],
    imageFiles: [],
    pdfFiles: [],
    userImageFiles: [],
    userPdfFiles: [],
  });

  // company verify
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [companyInfo, setCompanyInfo] =
    useState<GetEnterpriseRecordResult | null>(null);
  const [dialogVerify, setDialogVerify] = useState<boolean>(false);
  const [notFound, setNotFound] = useState<boolean>(false);

  const searchCompanyId = async () => {
    try {
      setLoading(true);
      setNotFound(false);
      const { data } = await registerService.getBusinessDetail({
        business_id: businessId || "",
      });
      const result = data?.data?.GetEnterpriseRecordResult;
      if (fieldText(result?.publicEnterpriseRecord?.enterpriseId)) {
        setCompanyInfo(result);
      } else {
        notification("warning", t("register.error.cpn.not_found"), 5000);
        setCompanyInfo(null);
        setNotFound(true);
        setLoading(false);
        return;
      }
      setLoading(false);
      setNotFound(false);
    } catch (err) {
      setLoading(false);
      setNotFound(true);
      setCompanyInfo(null);
      console.log(err);
      notification("error", t("register.error.cpn.search_failed"), 5000);
    }
  };

  // Convert Vue ref to React useState
  const [showImageFull, setShowImageFull] = useState<boolean>(false);
  const [showPdfDialog, setShowPdfDialog] = useState<boolean>(false);
  const [imageUrl, setImageUrl] = useState<string>("");
  const [pdfUrl, setPdfUrl] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const enterpriseInputRef = useRef<HTMLInputElement>(null);
  const userInputRef = useRef<HTMLInputElement>(null);

  const handleUploadClick = (type: number) => {
    if (type === 1) {
      logoInputRef.current?.click();
    } else if (type === 2) {
      enterpriseInputRef.current?.click();
    } else if (type === 3) {
      fileInputRef.current?.click();
    } else if (type === 4) {
      userInputRef.current?.click();
    }
  };
  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
    type: number,
  ) => {
    if (type === 1) {
      handleFiles(event.nativeEvent, 1);
    } else if (type === 2) {
      handleFiles(event.nativeEvent, 2);
    } else if (type === 3) {
      handleFiles(event.nativeEvent, 3);
    } else if (type === 4) {
      handleFiles(event.nativeEvent, 4);
    }
  };
  // Configuration map for file type handling - reduces cognitive complexity
  const fileTypeConfig: Record<
    number,
    {
      imageKey: keyof FormStep1;
      pdfKey: keyof FormStep1;
    }
  > = {
    1: { imageKey: "logoFiles", pdfKey: "logoFilesPdf" },
    2: { imageKey: "enterpriseFiles", pdfKey: "enterpriseFilesPdf" },
    3: { imageKey: "imageFiles", pdfKey: "pdfFiles" },
    4: { imageKey: "userImageFiles", pdfKey: "userPdfFiles" },
  };

  const getFileCount = (imageKey: keyof FormStep1, pdfKey: keyof FormStep1) => {
    const imageFiles = form_1[imageKey] as FILES[] | undefined;
    const pdfFiles = form_1[pdfKey] as FILES[] | undefined;
    return (imageFiles?.length ?? 0) + (pdfFiles?.length ?? 0);
  };

  const handleFiles = async (event: Event, type: number) => {
    const target = event.target as HTMLInputElement;
    const files = target.files;
    const limit = 10 * 1024 * 1024;

    if (!files || files.length === 0) return;

    if (limit < files[0].size) {
      await notification(
        "warning",
        t("register.warning.file_size_exceed_10"),
        5000,
      );
      return;
    }

    const config = fileTypeConfig[type];
    if (!config) return;

    const currentCount = getFileCount(config.imageKey, config.pdfKey);
    if (currentCount >= 1) return;

    const newFile = {
      url: URL.createObjectURL(files[0]),
      file: files[0],
    };

    const isImage = files[0].type.startsWith("image/");
    const isPdf = files[0].type === "application/pdf";

    if (!isImage && !isPdf) return;

    const targetKey = isImage ? config.imageKey : config.pdfKey;

    setForm_1((prev) => ({
      ...prev,
      [targetKey]: [...((prev[targetKey] as FILES[]) || []), newFile],
    }));

    target.value = "";
  };

  const delImage = (idx: number, type: number) => {
    if (type === 1) {
      setForm_1((prev) => ({
        ...prev,
        logoFiles: (prev.logoFiles || []).filter((_, index) => index !== idx),
      }));
    } else if (type === 2) {
      setForm_1((prev) => ({
        ...prev,
        enterpriseFiles: (prev.enterpriseFiles || []).filter(
          (_, index) => index !== idx,
        ),
      }));
    } else if (type === 3) {
      setForm_1((prev) => ({
        ...prev,
        imageFiles: (prev.imageFiles || []).filter((_, index) => index !== idx),
      }));
    } else if (type === 4) {
      setForm_1((prev) => ({
        ...prev,
        userImageFiles: (prev.userImageFiles || []).filter(
          (_, index) => index !== idx,
        ),
      }));
    }
  };

  const delPdf = (idx: number, type: number) => {
    if (type === 1) {
      setForm_1((prev) => ({
        ...prev,
        logoFilesPdf: (prev.logoFilesPdf || []).filter(
          (_, index) => index !== idx,
        ),
      }));
    } else if (type === 2) {
      setForm_1((prev) => ({
        ...prev,
        enterpriseFilesPdf: (prev.enterpriseFilesPdf || []).filter(
          (_, index) => index !== idx,
        ),
      }));
    } else if (type === 3) {
      setForm_1((prev) => ({
        ...prev,
        pdfFiles: (prev.pdfFiles || []).filter((_, index) => index !== idx),
      }));
    } else if (type === 4) {
      setForm_1((prev) => ({
        ...prev,
        userPdfFiles: (prev.userPdfFiles || []).filter(
          (_, index) => index !== idx,
        ),
      }));
    }
  };

  const openPDF = (item: FILES) => {
    setPdfUrl(item?.url);
    setShowPdfDialog(true);
  };
  const schema = yup
    .object({
      phone: yup
        .string()
        .nullable()
        .required(t("register.validation.phone.required")),
      email: yup
        .string()
        .nullable()
        .email(t("register.validation.email.invalid")),
      name: yup
        .string()
        .nullable()
        .required(t("register.validation.name.required"))
        .min(1, t("register.validation.name.min"))
        .max(100, t("register.validation.name.max")),
      last_name: yup
        .string()
        .nullable()
        .required(t("register.validation.lastname.required"))
        .min(1, t("register.validation.lastname.min"))
        .max(100, t("register.validation.lastname.max")),
      code_phone_contact: yup
        .string()
        .required(t("register.validation.phone_code.required")),
      phone_contact: yup
        .string()
        .nullable()
        .required(t("register.validation.phone_contact.required"))
        .min(8, t("register.validation.phone_contact.min"))
        .max(15, t("register.validation.phone_contact.max")),
      address: yup
        .string()
        .nonNullable()
        .required(t("register.validation.address.required"))
        .max(500, t("register.validation.address.max")),
      type_info: yup
        .number()
        .required(t("register.validation.type_info.required")),

      // Validate card fields only when type_info === 1
      card_no: yup
        .string()
        .nullable()
        .when("type_info", ([typeInfo], schema) =>
          typeInfo === 1
            ? schema
                .required(t("register.validation.card_no.required"))
                .min(1, t("register.validation.card_no.min"))
                .max(30, t("register.validation.card_no.max"))
            : schema.notRequired(),
        ),
      card_expired: yup
        .date()
        .nullable()
        .when("type_info", ([typeInfo], schema) =>
          typeInfo === 1
            ? schema
                .required(t("register.validation.card_expired.required"))
                .typeError(t("register.validation.card_expired.invalid"))
            : schema.notRequired(),
        ),

      // Validate passport fields only when type_info === 2
      passport_no: yup
        .string()
        .nullable()
        .when("type_info", ([typeInfo], schema) =>
          typeInfo === 2
            ? schema
                .required(t("register.validation.passport_no.required"))
                .min(1, t("register.validation.passport_no.min"))
                .max(30, t("register.validation.passport_no.max"))
            : schema.notRequired(),
        ),
      passport_startDate: yup
        .date()
        .nullable()
        .when("type_info", ([typeInfo], schema) =>
          typeInfo === 2
            ? schema
                .required(t("register.validation.passport_start.required"))
                .typeError(t("register.validation.passport_start.invalid"))
            : schema.notRequired(),
        ),
      passport_expired: yup
        .date()
        .nullable()
        .when("type_info", ([typeInfo], schema) =>
          typeInfo === 2
            ? schema
                .required(t("register.validation.passport_expired.required"))
                .typeError(t("register.validation.passport_expired.invalid"))
            : schema.notRequired(),
        ),
    })
    .required();

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormStep1>({
    resolver: yupResolver(schema as yup.ObjectSchema<FormStep1>),
    defaultValues: form_1,
  });
  // Watch type_info value for dynamic labels
  const typeInfo = useWatch({
    control,
    name: "type_info",
    defaultValue: 1,
  });

  const onNextStep = async (data: FormStep1) => {
    try {
      const verifiedBusinessId =
        fieldText(companyInfo?.publicEnterpriseRecord?.enterpriseId) ||
        fieldText(companyInfo?.publicEnterpriseRecord?.taxRecord?.tin);
      if (!verifiedBusinessId) {
        notification(
          "warning",
          t("register.validation.business_id.required"),
          5000,
        );
        return;
      }
      const registeredPhone = fieldText(
        companyInfo?.publicEnterpriseRecord?.investors?.InvestorRecord
          ?.mobileNumber,
      );
      if (registeredPhone && clean(data.phone) !== registeredPhone) {
        notification(
          "warning",
          t("register.validation.phone.match_business_phone"),
          5000,
        );
        return;
      }
      const enterprise_valid =
        (form_1.enterpriseFiles?.length || 0) +
        (form_1.enterpriseFilesPdf?.length || 0);
      const cardInfo =
        (form_1.imageFiles?.length || 0) + (form_1.pdfFiles?.length || 0);
      const userFile =
        (form_1.userImageFiles?.length || 0) +
        (form_1.userPdfFiles?.length || 0);

      if (!enterprise_valid) {
        notification(
          "warning",
          t("register.validation.enterprise_files.required"),
          5000,
        );
        return;
      }
      if (!cardInfo) {
        notification(
          "warning",
          t("register.validation.card_files.required"),
          5000,
        );
        return;
      }
      if (!userFile) {
        notification("warning", t("register.validation.image.required"), 5000);
        return;
      }
      setLoading(true);
      sessionStorage.setItem("form_step1", JSON.stringify(data));
      sessionStorage.setItem("isCardDialogOpen", isCardDialogOpen ? "1" : "0");
      sessionStorage.setItem("businessInfo", JSON.stringify(companyInfo));
      await saveToIndexedDB();
      setLoading(false);
      await notification(null, t("warning.save.success"), 3000);
      nextStep(1);
    } catch (err) {
      setLoading(false);
      console.log(err);
      notification("error", t("error.not_found"), 5000);
    }
  };

  const saveToIndexedDB = async () => {
    if (form_1.logoFiles?.length) {
      await clearFileFromIndexedDB("logoFiles");
      const list_logo = form_1.logoFiles.map((f) => f.file);
      await saveFilesToIndexedDB("logoFiles", list_logo);
    }
    if (form_1.logoFilesPdf?.length) {
      await clearFileFromIndexedDB("logoFilesPdf");
      const list_logo_pdf = form_1.logoFilesPdf.map((f) => f.file);
      await saveFilesToIndexedDB("logoFilesPdf", list_logo_pdf);
    }

    if (form_1.enterpriseFiles?.length) {
      await clearFileFromIndexedDB("enterpriseFiles");
      const list_enterprise = form_1.enterpriseFiles.map((f) => f.file);
      await saveFilesToIndexedDB("enterpriseFiles", list_enterprise);
    }
    if (form_1.enterpriseFilesPdf?.length) {
      await clearFileFromIndexedDB("enterpriseFilesPdf");
      const list_enterprise_pdf = form_1.enterpriseFilesPdf.map((f) => f.file);
      await saveFilesToIndexedDB("enterpriseFilesPdf", list_enterprise_pdf);
    }

    if (form_1.imageFiles?.length) {
      await clearFileFromIndexedDB("imageStore");
      const list_image = form_1.imageFiles.map((f) => f.file);
      await saveFilesToIndexedDB("imageStore", list_image);
    }
    if (form_1.pdfFiles?.length) {
      await clearFileFromIndexedDB("pdfStore");
      const list_pdf = form_1.pdfFiles.map((f) => f.file);
      await saveFilesToIndexedDB("pdfStore", list_pdf);
    }
    if (form_1.userImageFiles?.length) {
      await clearFileFromIndexedDB("userImageFiles");
      const list_user_image = form_1.userImageFiles.map((f) => f.file);
      await saveFilesToIndexedDB("userImageFiles", list_user_image);
    }
    if (form_1.userPdfFiles?.length) {
      await clearFileFromIndexedDB("userPdfFiles");
      const list_user_pdf = form_1.userPdfFiles.map((f) => f.file);
      await saveFilesToIndexedDB("userPdfFiles", list_user_pdf);
    }
  };
  const getDataFormStep1 = async () => {
    try {
      const form = sessionStorage.getItem("form_step1");
      const businessInfo = sessionStorage.getItem("businessInfo");
      if (form) {
        reset(JSON.parse(form));
        setForm_1(JSON.parse(form));
        await loadFromIndexedDB();
        if (businessInfo) {
          setCompanyInfo(JSON.parse(businessInfo));
        }
      } else {
        clearAllFilesFromIndexedDB();
      }
    } catch (err) {
      console.log(err);
    }
  };
  const loadFromIndexedDB = async () => {
    try {
      const storedLogoFiles = await loadFilesFromIndexedDB("logoFiles");
      setForm_1((prev) => ({
        ...prev,
        logoFiles:
          storedLogoFiles.map((file) => ({
            file,
            url: URL.createObjectURL(file),
          })) || [],
      }));
      const storedLogoPdfFiles = await loadFilesFromIndexedDB("logoFilesPdf");
      setForm_1((prev) => ({
        ...prev,
        logoFilesPdf:
          storedLogoPdfFiles.map((file) => ({
            file,
            url: URL.createObjectURL(file),
          })) || [],
      }));
      const storedEnterpriseFiles =
        await loadFilesFromIndexedDB("enterpriseFiles");
      setForm_1((prev) => ({
        ...prev,
        enterpriseFiles:
          storedEnterpriseFiles.map((file) => ({
            file,
            url: URL.createObjectURL(file),
          })) || [],
      }));
      const storedEnterprisePdfFiles =
        await loadFilesFromIndexedDB("enterpriseFilesPdf");
      setForm_1((prev) => ({
        ...prev,
        enterpriseFilesPdf:
          storedEnterprisePdfFiles.map((file) => ({
            file,
            url: URL.createObjectURL(file),
          })) || [],
      }));

      const storedImageFiles = await loadFilesFromIndexedDB("imageStore");
      setForm_1((prev) => ({
        ...prev,
        imageFiles:
          storedImageFiles.map((file) => ({
            file,
            url: URL.createObjectURL(file),
          })) || [],
      }));
      const storedPDFFiles = await loadFilesFromIndexedDB("pdfStore");
      setForm_1((prev) => ({
        ...prev,
        pdfFiles:
          storedPDFFiles.map((file) => ({
            file,
            url: URL.createObjectURL(file),
          })) || [],
      }));

      const storedUserImageFiles =
        await loadFilesFromIndexedDB("userImageFiles");
      setForm_1((prev) => ({
        ...prev,
        userImageFiles:
          storedUserImageFiles.map((file) => ({
            file,
            url: URL.createObjectURL(file),
          })) || [],
      }));
      const storedUserPDFFiles = await loadFilesFromIndexedDB("userPdfFiles");
      setForm_1((prev) => ({
        ...prev,
        userPdfFiles:
          storedUserPDFFiles.map((file) => ({
            file,
            url: URL.createObjectURL(file),
          })) || [],
      }));
    } catch (err) {
      console.log(err);
    }
  };
  // OTP handling step 2
  const [sentOtp, setSentOtp] = useState<boolean>(false);
  const [inputOtp, setInputOtp] = useState<string[]>(["", "", "", "", "", ""]);
  const [timeOtp, setTimeOtp] = useState<number>(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const otpTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [typeSend, setTypeSend] = useState<number>(1);

  const clearOtpTimer = () => {
    if (otpTimerRef.current) {
      clearInterval(otpTimerRef.current);
      otpTimerRef.current = null;
    }
  };

  const onSetTimeOtp = () => {
    clearOtpTimer(); // Clear existing timer if any
    let total: number = 60;
    otpTimerRef.current = setInterval(() => {
      total -= 1;
      setTimeOtp(total);
      if (total <= 0) {
        clearOtpTimer();
      }
    }, 1000);
  };
  const onSentOTP = async () => {
    try {
      if (loading) return;
      setLoading(true);
      setInputOtp(["", "", "", "", "", ""]);
      // request OTP
      const payload = {
        ...(typeSend === 1
          ? { phone: form_1?.phone_contact || "" }
          : { email: form_1?.email || "" }),
      };
      await registerService.requestOtp(payload);
      setLoading(false);
      await notification(null, t("register.success.otp_send"), null);
      setSentOtp(true);
      onSetTimeOtp();
    } catch (err: any) {
      setLoading(false);
      console.log(err);
      await notification("error", t("register.error.otp_send_failed"), 5000);
    }
  };
  const handleOtpChange = (index: number, value: string) => {
    // Only allow numbers
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...inputOtp];
    newOtp[index] = value.slice(0, 1); // Only take first character
    setInputOtp(newOtp);

    // Auto focus next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    // Handle backspace
    if (e.key === "Backspace" && !inputOtp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };
  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData
      .getData("text")
      .replaceAll(/\D/g, "")
      .slice(0, 6);
    const newOtp = [...inputOtp];

    for (let i = 0; i < 6; i++) {
      newOtp[i] = pastedData[i] || "";
    }

    setInputOtp(newOtp);

    // Focus the next empty input or the last input
    const nextIndex = Math.min(pastedData.length, 5);
    inputRefs.current[nextIndex]?.focus();
  };
  const onConfirmOTP = async () => {
    try {
      const otp = inputOtp.join("");
      if (otp?.length < 6) {
        await notification(
          "warning",
          t("register.validation.otp_length"),
          5000,
        );
        return;
      }
      setLoading(true);
      const patload = {
        otp: otp,
        ...(typeSend === 1
          ? { phone: form_1?.phone_contact || "" }
          : { email: form_1?.email || "" }),
      };
      await registerService.verifyOtp(patload);
      setLoading(false);
      await notification(null, t("register.success.otp_verify"), null);
      sessionStorage.setItem("verify_otp", JSON.stringify(224236));
      sessionStorage.setItem("type_send_otp", JSON.stringify(typeSend));
      sessionStorage.setItem("phone_otp", form_1?.phone_contact || "");
      sessionStorage.setItem("email_otp", form_1?.email || "");
      nextStep(2);
    } catch (err: any) {
      setLoading(false);
      // registerService.call() converts 5xx / network errors into a localized
      // Error (err.message, no response). A 4xx here means the OTP was wrong or
      // expired — the backend sends { error } (not { message }), so reading
      // .message rendered "undefined". Show a localized message instead.
      const message =
        (!err?.response && err?.message) ||
        t("register.error.otp_verify_failed");
      await notification("error", message, 5000);
    }
  };
  const [isOtp, setIsOtp] = useState<boolean>(false);
  const getCheckStep2 = () => {
    const form = sessionStorage.getItem("form_step1");
    const form1 = form ? JSON.parse(form) : null;
    const verify_otp = sessionStorage.getItem("verify_otp");
    const businessInfo = sessionStorage.getItem("businessInfo");
    const phone_otp = sessionStorage.getItem("phone_otp");
    const email_otp = sessionStorage.getItem("email_otp");
    if (form && businessInfo) {
      setForm_1(JSON.parse(form));
      setCompanyInfo(JSON.parse(businessInfo));
      if (verify_otp && Number(verify_otp) === 224236) {
        setIsOtp(true);
      }
      if (form1?.phone_contact !== phone_otp && phone_otp) {
        setIsOtp(false);
      }
      if (form1?.email !== email_otp && email_otp) {
        setIsOtp(false);
      }
      return;
    }
    nextStep(0);
  };

  // step 3
  // list Assistant
  const [userProfile, setUserProfile] = useState<FileType | null>(null);
  const userImageInputRef = useRef<HTMLInputElement | null>(null);

  const handleUserImageClick = () => {
    userImageInputRef.current?.click();
  };
  const handleUserImageChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = event.target.files;
    const limit = 10 * 1024 * 1024;
    if (!files || files.length === 0) return;
    if (limit < files?.[0]?.size) {
      notification("warning", t("register.warning.file_size_exceed_10"), 5000);
      return;
    }
    const newFile = {
      url: URL.createObjectURL(files[0]),
      file: files[0],
    };
    setUserProfile(newFile);
    event.target.value = "";
  };
  const [userSignin, setUserSignin] = useState<UserSignin>({
    name: null,
    lastName: null,
    position: null,
    email: null,
    password: null,
  });
  const schemaStep3 = yup
    .object({
      name: yup
        .string()
        .nullable()
        .required(t("register.validation.name.step3"))
        .min(1, t("register.validation.name.min"))
        .max(100, t("register.validation.name.max")),
      lastName: yup
        .string()
        .nullable()
        .required(t("register.validation.lastname.step3"))
        .min(1, t("register.validation.lastname.min"))
        .max(100, t("register.validation.lastname.max")),
      position: yup
        .string()
        .nullable()
        .required(t("register.validation.position.required"))
        .min(1, t("register.validation.position.min"))
        .max(100, t("register.validation.position.max")),
      email: yup
        .string()
        .nullable()
        .email(t("register.validation.email.invalid")),
      password: yup
        .string()
        .nullable()
        .required(t("register.validation.password.required"))
        .min(8, t("register.validation.password.min"))
        .max(20, t("register.validation.password.max")),
      // ລະຫັດຜ່ານຕ້ອງມີຢ່າງນ້ອຍ 8ຕົວອັກສອນ, ປະກອບດ້ວຍຕົວພິມໃຫຍ່ ແລະ ສັນຍາລັກຢ່າງນ້ອຍ 1ຕົວ
      // .matches(
      //   /^(?=.*[A-Z])(?=.*[!@#$&*]).{8,}$/,
      //   t("register.validation.password.complexity")
      // ),
    })
    .required();
  const {
    control: controlStep3,
    handleSubmit: handleSubmitStep3,
    formState: { errors: errorsStep3 },
  } = useForm<UserSignin>({
    resolver: yupResolver(schemaStep3 as yup.ObjectSchema<UserSignin>),
    defaultValues: userSignin,
  });

  const [listAssistant, setListAssistant] = useState<Assistant[]>([]);
  const [dialogAssistant, setDialogAssistant] = useState<boolean>(false);
  const assistantImageInputRef = useRef<HTMLInputElement | null>(null);
  const [fileImage, setFileImage] = useState<FileType | null>(null);

  const handleAssistantImageClick = () => {
    assistantImageInputRef.current?.click();
  };

  const handleAssistantImageChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = event.target.files;
    const limit = 10 * 1024 * 1024;
    if (!files || files.length === 0) return;
    if (limit < files?.[0]?.size) {
      notification("warning", t("register.warning.file_size_exceed_10"), 5000);
      return;
    }
    const newFile = {
      url: URL.createObjectURL(files[0]),
      file: files[0],
    };
    setFileImage(newFile);
    event.target.value = "";
  };

  const defaultValuesAssistant = {
    name: null,
    lastName: null,
    position: null,
    email: null,
    code_phone: "+856",
    phone: null,
  };
  const schemaStepAssistant = yup
    .object({
      name: yup
        .string()
        .nullable()
        .required(t("register.validation.name.required"))
        .min(1, t("register.validation.name.min"))
        .max(100, t("register.validation.name.max")),
      lastName: yup
        .string()
        .nullable()
        .required(t("register.validation.lastname.required"))
        .min(1, t("register.validation.lastname.min"))
        .max(100, t("register.validation.lastname.max")),
      position: yup
        .string()
        .nullable()
        .required(t("register.validation.position.required"))
        .min(1, t("register.validation.position.min"))
        .max(100, t("register.validation.position.max")),
      email: yup
        .string()
        .nullable()
        .required(t("register.validation.email.required"))
        .email(t("register.validation.email.invalid"))
        .max(100, t("register.validation.email.max")),
      code_phone: yup
        .string()
        .nullable()
        .required(t("register.validation.phone_code.input_required")),
      phone: yup
        .string()
        .nullable()
        .required(t("register.validation.phone.required"))
        .min(8, t("register.validation.phone_contact.min"))
        .max(15, t("register.validation.phone_contact.max")),
    })
    .required();
  const {
    control: controlAssistant,
    handleSubmit: handleSubmitAssistant,
    reset: resetStepAssistant,
  } = useForm<Assistant>({
    resolver: yupResolver(schemaStepAssistant as yup.ObjectSchema<Assistant>),
    defaultValues: defaultValuesAssistant,
  });
  const onAddAssistant = async (data: Assistant) => {
    try {
      if (!fileImage) {
        notification(
          "warning",
          t("register.warning.select_assistant_image"),
          5000,
        );
        return;
      }
      const updatedList = [...listAssistant, { ...data, file: fileImage }];
      setListAssistant(updatedList);
      resetStepAssistant(defaultValuesAssistant);
      setDialogAssistant(false);
      setFileImage(null);
      notification(null, t("register.success.add_assistant"), null);
    } catch (err) {
      console.log(err);
      await notification("error", t("register.error.add_assistant"), 5000);
    }
  };
  const onDeleteAssistant = async (index: number) => {
    try {
      const s = await dialogConfirm(
        t("register.confirm.delete_assistant"),
        t("register.confirm.delete_assistant_message"),
        null,
      );
      if (!s) return;
      const updatedList = listAssistant.filter((_, i) => i !== index);
      setListAssistant(updatedList);
      await notification(null, t("register.success.delete_assistant"), null);
    } catch (err) {
      console.log(err);
      await notification("error", t("register.error.delete_assistant"), 5000);
    }
  };

  // edit assistant
  const [editAssistantIndex, setEditAssistantIndex] = useState<number | null>(
    null,
  );
  const onEditAssistant = (index: number) => {
    const assistant = listAssistant[index];
    resetStepAssistant({
      name: assistant.name,
      lastName: assistant.lastName,
      position: assistant.position,
      email: assistant.email,
      code_phone: assistant.code_phone || "+856",
      phone: assistant.phone,
    });
    if (assistant?.file) {
      setFileImage(
        assistant?.file
          ? {
              url: assistant.file.url,
              file: assistant.file.file,
            }
          : null,
      );
    }
    setEditAssistantIndex(index);
    setDialogAssistant(true);
  };
  const onUpdateAssistant = async (data: Assistant) => {
    try {
      if (editAssistantIndex === null) return;
      if (!fileImage) {
        notification(
          "warning",
          t("register.warning.select_assistant_image"),
          5000,
        );
        return;
      }
      const updatedList = listAssistant.map((item, i) =>
        i === editAssistantIndex ? { ...data, file: fileImage } : item,
      );
      setListAssistant(updatedList);
      resetStepAssistant(defaultValuesAssistant);
      setFileImage(null);
      setEditAssistantIndex(null);
      setDialogAssistant(false);
      notification(null, t("register.success.edit_assistant"), null);
    } catch (err) {
      console.log(err);
      await notification("error", t("register.error.edit_assistant"), 5000);
    }
  };

  const onSubmitStep3 = async (data: UserSignin) => {
    try {
      setLoading(true);
      setUserSignin(data);
      setLoading(false);
      sessionStorage.setItem("register_step", JSON.stringify(3));
      nextStep(3);
    } catch (err) {
      setLoading(false);
      console.log(err);
      notification("error", t("error.not_found"), 5000);
    }
  };

  // step 3 summit
  const getDataSummit = () => {
    getDataFormStep1();
    getCheckStep2();
    const type_send_otp = sessionStorage.getItem("type_send_otp");
    if (type_send_otp) {
      setTypeSend(Number(type_send_otp));
    }
  };

  // Helper to get the first available file from image or PDF arrays
  const getFirstFile = (
    imageFiles?: FILES[] | null,
    pdfFiles?: FILES[] | null,
  ): File | string => {
    return imageFiles?.[0]?.file || pdfFiles?.[0]?.file || "";
  };

  const summitRegister = async (dataForm: UserSignin) => {
    try {
      if (!userProfile?.file) {
        notification(
          "warning",
          t("register.warning.select_assistant_image"),
          5000,
        );
        return;
      }
      const s = await dialogConfirm(
        "ຢືນຢັນຂໍ້ມູນການລົງທະບຽນ",
        "ກວດສອບຂໍ້ມູນຂອງທ່ານໃຫ້ລະອຽດກ່ອນລົງທະບຽນ",
        null,
      );
      if (!s) return;
      setLoading(true);
      const company = companyInfo?.publicEnterpriseRecord;
      const businessAddress = buildEnterpriseAddress(company);
      const formdata = new FormData();

      // Business info
      formdata.append("business_id", company?.enterpriseId?._text || "");
      formdata.append("enterprise_number", company?.enterpriseId?._text || "");
      formdata.append("company_name", company?.enterpriseNameLao?._text || "");
      formdata.append(
        "registered_by",
        company?.representativeGender?._text || "",
      );
      formdata.append(
        "registered_date",
        company?.registrationDate?._text || "",
      );
      formdata.append("status", "Active");
      formdata.append(
        "tax_information_number",
        company?.investors?.InvestorRecord?.cardNumber?._text || "",
      );
      formdata.append(
        "tax_registration_date",
        company?.taxRecord?.lastUpdateDate?._text || "",
      );
      formdata.append("tax_status", company?.taxRecord?.taxStatus?._text || "");
      formdata.append("vat_status", company?.taxRecord?.vatStatus?._text || "");
      formdata.append("address", businessAddress);
      formdata.append(
        "phone_of_business",
        company?.investors?.InvestorRecord?.mobileNumber?._text || "",
      );
      formdata.append("email_of_business", form_1?.email || "");

      // File uploads using helper
      formdata.append(
        "logo_company",
        getFirstFile(form_1.logoFiles, form_1.logoFilesPdf),
      );
      formdata.append(
        "business_id_img",
        getFirstFile(form_1.enterpriseFiles, form_1.enterpriseFilesPdf),
      );

      // Owner info
      formdata.append("first_name_of_owner", form_1?.name || "");
      formdata.append("last_name_of_owner", form_1?.last_name || "");
      formdata.append(
        "phone_of_owner",
        `${form_1?.code_phone}${form_1?.phone}` || "",
      );
      formdata.append("address_of_owner", form_1?.address || "");

      // Identity info - pre-compute values to reduce complexity
      const isIdCard = form_1?.type_info === 1;
      formdata.append("identify_type", isIdCard ? "IDCard" : "Passport");
      formdata.append(
        "identify_code",
        isIdCard ? form_1?.card_no || "" : form_1?.passport_no || "",
      );
      formdata.append(
        "identify_regis",
        isIdCard
          ? formatDateV2(new Date())
          : formatDateV2(form_1?.passport_startDate || ""),
      );
      formdata.append(
        "identify_exp",
        isIdCard
          ? formatDateV2(form_1?.card_expired || "")
          : formatDateV2(form_1?.passport_expired || ""),
      );
      formdata.append(
        "identify_img",
        getFirstFile(form_1.imageFiles, form_1.pdfFiles),
      );
      formdata.append(
        "identify_with_person_img",
        getFirstFile(form_1.userImageFiles, form_1.userPdfFiles),
      );

      // Admin info
      formdata.append("verify_type", typeSend === 1 ? "Phone" : "Email");
      formdata.append("profile_admin_img", form_1.imageFiles?.[0]?.file || "");
      formdata.append("first_name_admin", dataForm?.name || "");
      formdata.append("last_name_admin", dataForm?.lastName || "");
      formdata.append("position_of_admin", dataForm?.position || "");
      formdata.append("email_admin", dataForm?.email || "");
      formdata.append("password_admin", dataForm?.password || "");

      // Assistants
      listAssistant.forEach((assistant, index) => {
        const idx = index + 1;
        formdata.append(`profile_staff_img${idx}`, assistant.file?.file || "");
        formdata.append(`first_name_staff${idx}`, assistant.name || "");
        formdata.append(`last_name_staff${idx}`, assistant.lastName || "");
        formdata.append(`position_of_staff${idx}`, assistant.position || "");
        formdata.append(`email_staff${idx}`, assistant.email || "");
        formdata.append(`password_staff${idx}`, "12345678");
      });

      const { data } = await registerService.submitRegister(formdata);
      setLoading(false);
      await notification(null, t("register.success.register"), null);
      sessionStorage.clear();
      clearAllFilesFromIndexedDB();
      const trackId =
        data?.track_id ??
        data?.data?.track_id ??
        data?.request?.trackId ??
        data?.request?.track_id;
      if (!trackId) throw new Error("MISSING_TRACK_ID");
      globalThis.location.href = `/register/${encodeURIComponent(trackId)}`;
    } catch (err) {
      setLoading(false);
      console.log(err);
      notification("error", t("error.not_found"), 5000);
    }
  };

  // check status register
  const params = useParams();
  const [statusRegister, setStatusRegister] = useState<StatusRegister | null>(
    null,
  );
  const [stepRegis, setStepRegis] = useState<number>(0);
  const getStatusStep = async () => {
    try {
      setLoading(true);
      const { data } = await registerService.getStatusRegister(`${params?.id}`);
      // mts-api returns the body flat (no envelope) — data here IS the body.
      const body = (data?.data ?? data) || null;
      setStatusRegister(body);
      const s = (body?.status || "").toUpperCase();
      if (s === "APPROVED") setStepRegis(1);
      else if (s === "REJECTED") setStepRegis(-1);
      else setStepRegis(0);
      setLoading(false);
    } catch (err) {
      console.log("err", err);
      setLoading(false);
    }
  };

  return {
    notFound,
    typeInfo,
    list_steps,
    step,
    setStep,
    list_content,
    list_typeInfo,
    form_1,
    setForm_1,
    isCardDialogOpen,
    setIsCardDialogOpen,
    list_genderlo,
    list_genderEn,
    // File handling
    showImageFull,
    setShowImageFull,
    showPdfDialog,
    setShowPdfDialog,
    imageUrl,
    setImageUrl,
    pdfUrl,
    setPdfUrl,
    handleFiles,
    delImage,
    delPdf,
    openPDF,
    handleUploadClick,
    fileInputRef,
    logoInputRef,
    enterpriseInputRef,
    userInputRef,
    handleFileChange,
    nextStep,
    // Form validation
    control,
    handleSubmit,
    reset,
    errors,
    onNextStep,
    getDataFormStep1,
    // OTP handling step 2
    typeSend,
    setTypeSend,
    sentOtp,
    setSentOtp,
    inputOtp,
    setInputOtp,
    timeOtp,
    setTimeOtp,
    onSentOTP,
    onConfirmOTP,
    onSetTimeOtp,
    loading,
    inputRefs,
    handleOtpChange,
    handleKeyDown,
    handlePaste,
    getCheckStep2,
    isOtp,
    clearOtpTimer,
    // company verify
    companyInfo,
    setCompanyInfo,
    dialogVerify,
    setDialogVerify,
    businessId,
    setBusinessId,
    searchCompanyId,
    setLoading,
    getDataSummit,
    // step 3
    controlStep3,
    handleSubmitStep3,
    errorsStep3,
    onSubmitStep3,
    userSignin,
    setUserSignin,
    userProfile,
    setUserProfile,
    userImageInputRef,
    handleUserImageClick,
    handleUserImageChange,
    // step 3 add assistant
    controlAssistant,
    handleSubmitAssistant,
    resetStepAssistant,
    onAddAssistant,
    listAssistant,
    onDeleteAssistant,
    dialogAssistant,
    setDialogAssistant,
    assistantImageInputRef,
    handleAssistantImageClick,
    handleAssistantImageChange,
    fileImage,
    setFileImage,
    editAssistantIndex,
    setEditAssistantIndex,
    onEditAssistant,
    onUpdateAssistant,
    schemaStepAssistant,
    defaultValuesAssistant,
    // step 3 summit
    summitRegister,
    // check status register
    params,
    getStatusStep,
    statusRegister,
    stepRegis,
    setStepRegis,
  };
};

import { useForm, useFieldArray } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { step2Schema, Step2FormData } from "../schemas/step2Schema";
import { useAppDispatch, useAppSelector } from "@/shared/store";
import { setDataStep2 } from "@/shared/store/companyverify";
import { notification } from "@/shared/hooks/global";
import { useCompanyVerify } from "./useCompanyVerify";

// ค่าเริ่มต้นสำหรับบัญชีธนาคาร
const defaultBankAccount = {
  bank_name: "",
  account_type: "",
  currency: "LAK",
  account_name: "",
  account_number: "",
};

// ค่าเริ่มต้นสำหรับสำนักงานท้องถิ่น
const defaultLocalOffice = {
  office_name: "",
  address: "",
  country_code: "+856",
  phone: "",
  email: "",
  map_location: "",
};

// ค่าเริ่มต้นสำหรับ form
const defaultValues: Step2FormData = {
  headquarters_address: "",
  website: "",
  country_code: "+856",
  phone: "",
  email: "",
  map_location: "",
  local_offices: [],
  import_export_accounts: [defaultBankAccount],
  guarantee_accounts: [defaultBankAccount],
};

export const useStep2Form = () => {
  const dispatch = useAppDispatch();
  const { dataStep2 } = useAppSelector((state) => state.companyVerify);
  // Initialize form with validation
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting, isValid },
    watch,
    setValue,
    reset,
    trigger,
  } = useForm<Step2FormData>({
    resolver: yupResolver(step2Schema),
    defaultValues: {
      ...defaultValues,
      country_code: "+856",
    },
    mode: "onBlur",
  });

  // Field arrays for dynamic lists
  const {
    fields: localOfficeFields,
    append: appendLocalOffice,
    remove: removeLocalOffice,
  } = useFieldArray({
    control,
    name: "local_offices",
  });

  const {
    fields: importExportAccountFields,
    append: appendImportExportAccount,
    remove: removeImportExportAccount,
  } = useFieldArray({
    control,
    name: "import_export_accounts",
  });

  const {
    fields: guaranteeAccountFields,
    append: appendGuaranteeAccount,
    remove: removeGuaranteeAccount,
  } = useFieldArray({
    control,
    name: "guarantee_accounts",
  });

  // Handlers for adding new items
  const handleAddLocalOffice = () => {
    appendLocalOffice(defaultLocalOffice);
  };

  const handleAddImportExportAccount = () => {
    appendImportExportAccount(defaultBankAccount);
  };

  const handleAddGuaranteeAccount = () => {
    appendGuaranteeAccount(defaultBankAccount);
  };

  // Handlers for removing items
  const handleRemoveLocalOffice = (index: number) => {
    removeLocalOffice(index);
  };

  const handleRemoveImportExportAccount = (index: number) => {
    if (importExportAccountFields.length > 1) {
      removeImportExportAccount(index);
    }
  };

  const handleRemoveGuaranteeAccount = (index: number) => {
    if (guaranteeAccountFields.length > 1) {
      removeGuaranteeAccount(index);
    }
  };
  const { nextStep } = useCompanyVerify();
  const getDataStep2 = () => {
    if (dataStep2) {
      reset({
        ...dataStep2,
      });
    }
  };
  // Submit handler
  const onSubmit = (data: Step2FormData) => {
    dispatch(setDataStep2(data));
    notification("success", "ບັນທຶກຂໍ້ມູນສຳເລັດ", null);
    nextStep(2);
  };

  return {
    getDataStep2,
    // Form control
    control,
    handleSubmit,
    errors,
    isSubmitting,
    isValid,
    watch,
    setValue,
    reset,
    trigger,
    onSubmit,

    // Local offices
    localOfficeFields,
    handleAddLocalOffice,
    handleRemoveLocalOffice,

    // Import/Export accounts
    importExportAccountFields,
    handleAddImportExportAccount,
    handleRemoveImportExportAccount,

    // Guarantee accounts
    guaranteeAccountFields,
    handleAddGuaranteeAccount,
    handleRemoveGuaranteeAccount,
  };
};

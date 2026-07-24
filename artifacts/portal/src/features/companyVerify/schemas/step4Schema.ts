import * as yup from "yup";

// Schema สำหรับเอกสารแต่ละรายการ
const documentSchema = yup.object().shape({
  document_no: yup.string().nullable().required("ກະລຸນາລະບຸເລກທີຂອງເອກະສານ"),
  issue_date: yup.date().nullable().required("ກະລຸນາລະບຸວັນທີອອກເອກະສານ"),
  expiry_date: yup.date().nullable().required("ກະລຸນາລະບຸວັນທີເອກະສານໝົດອາຍຸ"),
  files: yup
    .array()
    .of(
      yup.object().shape({
        file_name: yup.string().required(),
        file_size: yup.number().required(),
        file_type: yup.number().required(),
        file_url: yup.string().required(),
      })
    )
    .min(1, "ກະລຸນາອັບໂຫຼດເອກະສານຢ່າງໜ້ອຍ 1 ໄຟລ໌")
    .max(3, "ສາມາດອັບໂຫຼດໄດ້ບໍ່ເກີນ 3 ໄຟລ໌")
    .default([]),
});

// Schema สำหรับพันธะการชำระเงิน
const obligationSchema = yup.object().shape({
  currency: yup.string().nullable().required("ກະລຸນາເລືອກສະກຸນເງິນ"),
  amount: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນຈຳນວນ")
    .matches(/^\d+(\.\d+)?$/, "ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  payment_condition: yup
    .string()
    .nullable()
    .required("ກະລຸນາເລືອກເງື່ອນໄຂການຊຳລະເງິນ"),
  payment_date: yup.date().nullable().required("ກະລຸນາລະບຸກຳນົດວັນທີຊຳລະເງິນ"),
});

// Schema สำหรับเอกสารสัมปทานพัฒนาบ่อแร่ (มีพันธะเพิ่มเติม)
const concessionDevelopmentDocSchema = yup.object().shape({
  document_no: yup.string().nullable().required("ກະລຸນາລະບຸເລກທີຂອງເອກະສານ"),
  issue_date: yup.date().nullable().required("ກະລຸນາລະບຸວັນທີອອກເອກະສານ"),
  expiry_date: yup.date().nullable().required("ກະລຸນາລະບຸວັນທີເອກະສານໝົດອາຍຸ"),
  files: yup
    .array()
    .of(
      yup.object().shape({
        file_name: yup.string().required(),
        file_size: yup.number().required(),
        file_type: yup.number().required(),
        file_url: yup.string().required(),
      })
    )
    .min(1, "ກະລຸນາອັບໂຫຼດເອກະສານຢ່າງໜ້ອຍ 1 ໄຟລ໌")
    .max(3, "ສາມາດອັບໂຫຼດໄດ້ບໍ່ເກີນ 3 ໄຟລ໌")
    .default([]),
  // พันธะการชำระเงิน
  concession_fee: obligationSchema,
  social_development_fund: obligationSchema,
  local_development_fund: obligationSchema,
  project_management_fund: obligationSchema,
  staff_training_fund: obligationSchema,
  environmental_protection_fund: obligationSchema,
});

// Main Schema สำหรับ Step 4
export const step4Schema = yup.object().shape({
  // เอกสารหมวดที่ 1
  category1: yup.object().shape({
    investment_permit: documentSchema,
    concession_project: documentSchema,
    import_export_certificate: documentSchema,
    bank_account_certificate: documentSchema,
    annual_tax_certificate: documentSchema,
  }),

  // เอกสารหมวดที่ 2
  category2: yup.object().shape({
    exploration_concession: documentSchema,
    exploration_contract: documentSchema,
  }),

  // เอกสารหมวดที่ 3
  category3: yup.object().shape({
    mine_development_concession: concessionDevelopmentDocSchema,
    mining_permit: documentSchema,
    processing_permit: documentSchema,
    trading_permit: documentSchema,
    feasibility_study: documentSchema,
    esia: documentSchema,
  }),
});

export type Step4FormData = yup.InferType<typeof step4Schema>;

// Type alias for common union types
type DateValue = Date | string | null;
type NullableString = string | null;

// Interface สำหรับ form input
export interface DocumentInput {
  document_no: NullableString;
  issue_date: DateValue;
  expiry_date: DateValue;
  files: Array<{
    file_name: string;
    file_size: number;
    file_type: number;
    file_url: string;
  }>;
}

export interface ObligationInput {
  currency: NullableString;
  amount: NullableString;
  payment_condition: NullableString;
  payment_date: DateValue;
}

export interface ConcessionDevelopmentDocInput extends DocumentInput {
  concession_fee: ObligationInput;
  social_development_fund: ObligationInput;
  local_development_fund: ObligationInput;
  project_management_fund: ObligationInput;
  staff_training_fund: ObligationInput;
  environmental_protection_fund: ObligationInput;
}

export interface Step4FormInput {
  category1: {
    investment_permit: DocumentInput;
    concession_project: DocumentInput;
    import_export_certificate: DocumentInput;
    bank_account_certificate: DocumentInput;
    annual_tax_certificate: DocumentInput;
  };
  category2: {
    exploration_concession: DocumentInput;
    exploration_contract: DocumentInput;
  };
  category3: {
    mine_development_concession: ConcessionDevelopmentDocInput;
    mining_permit: DocumentInput;
    processing_permit: DocumentInput;
    trading_permit: DocumentInput;
    feasibility_study: DocumentInput;
    esia: DocumentInput;
  };
}

// Default values
const defaultDocument: DocumentInput = {
  document_no: null,
  issue_date: null,
  expiry_date: null,
  files: [],
};

const defaultObligation: ObligationInput = {
  currency: null,
  amount: null,
  payment_condition: null,
  payment_date: null,
};

const defaultConcessionDevelopmentDoc: ConcessionDevelopmentDocInput = {
  ...defaultDocument,
  concession_fee: defaultObligation,
  social_development_fund: defaultObligation,
  local_development_fund: defaultObligation,
  project_management_fund: defaultObligation,
  staff_training_fund: defaultObligation,
  environmental_protection_fund: defaultObligation,
};

export const step4DefaultValues: Step4FormInput = {
  category1: {
    investment_permit: defaultDocument,
    concession_project: defaultDocument,
    import_export_certificate: defaultDocument,
    bank_account_certificate: defaultDocument,
    annual_tax_certificate: defaultDocument,
  },
  category2: {
    exploration_concession: defaultDocument,
    exploration_contract: defaultDocument,
  },
  category3: {
    mine_development_concession: defaultConcessionDevelopmentDoc,
    mining_permit: defaultDocument,
    processing_permit: defaultDocument,
    trading_permit: defaultDocument,
    feasibility_study: defaultDocument,
    esia: defaultDocument,
  },
};

// Yup schemas for the 8-step Company Verification wizard.
// Ported verbatim from src/features/companyVerify/schemas/* so that field
// names + validation rules stay in sync with the existing backend contract.

import * as yup from "yup";

// ─────────────────── Step 1: User Type ───────────────────

export const step1Schema = yup.object().shape({
  selectType: yup
    .array()
    .of(yup.string().required())
    .min(1, "ກະລຸນາເລືອກປະເພດຜູ້ໃຊ້ງານຢ່າງໜ້ອຍ 1 ລາຍການ")
    .required(),
});

export type Step1FormData = yup.InferType<typeof step1Schema>;

// ─────────────────── Step 2: Address & Banking ───────────────────

const bankAccountSchema = yup.object().shape({
  bank_name: yup.string().nullable().required("ກະລຸນາເລືອກທະນາຄານ"),
  account_type: yup.string().nullable().required("ກະລຸນາເລືອກປະເພດບັນຊີ"),
  account_name: yup.string().nullable().required("ກະລຸນາປ້ອນຊື່ບັນຊີ"),
  currency: yup.string().nullable().required("ກະລຸນາເລືອກສະກຸນເງິນ"),
  account_number: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນເລກບັນຊີ")
    .matches(/^\d+$/, "ເລກບັນຊີຕ້ອງເປັນຕົວເລກເທົ່ານັ້ນ"),
});

const localOfficeSchema = yup.object().shape({
  office_name: yup.string().nullable().required("ກະລຸນາລະບຸຊື່ຫ້ອງການ"),
  address: yup.string().nullable().required("ກະລຸນາລະບຸທີ່ຢູ່ຫ້ອງການ"),
  country_code: yup.string().nullable().required("ກະລຸນາເລືອກລະຫັດປະເທດ"),
  phone: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນເບີໂທ")
    .matches(/^\d+$/, "ເບີໂທຕ້ອງເປັນຕົວເລກເທົ່ານັ້ນ"),
  email: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນອີເມວ")
    .email("ຮູບແບບອີເມວບໍ່ຖືກຕ້ອງ"),
});

export const step2Schema = yup.object().shape({
  // HQ
  headquarters_address: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸທີ່ຢູ່ສຳນັກງານໃຫຍ່"),
  website: yup.string().nullable().defined(),
  country_code: yup.string().nullable().required("ກະລຸນາເລືອກລະຫັດປະເທດ"),
  phone: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນເບີໂທ")
    .matches(/^\d+$/, "ເບີໂທຕ້ອງເປັນຕົວເລກເທົ່ານັ້ນ"),
  email: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນອີເມວ")
    .email("ຮູບແບບອີເມວບໍ່ຖືກຕ້ອງ"),

  // Local offices (optional, dynamic array)
  local_offices: yup.array().of(localOfficeSchema).default([]),

  // Bank accounts — at least 1 of each kind
  import_export_accounts: yup
    .array()
    .of(bankAccountSchema)
    .min(1, "ກະລຸນາເພີ່ມບັນຊີສຳລັບການນຳເຂົ້າ ແລະ ສົ່ງອອກຢ່າງໜ້ອຍ 1 ບັນຊີ")
    .default([]),

  guarantee_accounts: yup
    .array()
    .of(bankAccountSchema)
    .min(1, "ກະລຸນາເພີ່ມບັນຊີສຳລັບເງິນຄ້ຳປະກັນຢ່າງໜ້ອຍ 1 ບັນຊີ")
    .default([]),
});

export type Step2FormData = yup.InferType<typeof step2Schema>;

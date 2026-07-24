import * as yup from "yup";

// Schema สำหรับบัญชีธนาคาร
const bankAccountSchema = yup.object().shape({
  bank_name: yup.string().nullable().required("ກະລຸນາເລືອກທະນາຄານ"),
  account_type: yup.string().nullable().required("ກະລຸນາເລືອກປະເພດບັນຊີ"),
  account_name: yup.string().nullable().required("ກະລຸນາປ້ອນຊື່ບັນຊີ"),
  currency: yup.string().nullable().required("ກະລຸນາເລືອกສະກຸນເງິນ"),
  account_number: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນເລກບັນຊີ")
    .matches(/^\d+$/, "ເລກບັນຊີຕ້ອງເປັນຕົວເລກເທົ່ານັ້ນ"),
});

// Schema สำหรับสำนักงานท้องถิ่น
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
  map_location: yup.string().nullable().required("ກະລຸນາລະບຸແຜນທີ່"),
});

// Main Schema สำหรับ Step 2
export const step2Schema = yup.object().shape({
  // ข้อมูลสำนักงานใหญ่
  headquarters_address: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸທີ່ຢູ່ສຳນັກງານໃຫຍ່"),
  website: yup.string().nullable().required("ກະລຸນາປ້ອນເວັບໄຊທ໌"),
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
  map_location: yup.string().nullable().required("ກະລຸນາລະບຸແຜນທີ່"),

  // สำนักงานท้องถิ่น
  local_offices: yup.array().of(localOfficeSchema).default([]),

  // บัญชีสำหรับการนำเข้าและส่งออก
  import_export_accounts: yup
    .array()
    .of(bankAccountSchema)
    .min(1, "ກະລຸນາເພີ່ມບັນຊີສຳລັບການນຳເຂົ້າ ແລະ ສົ່ງອອກຢ່າງໜ້ອຍ 1 ບັນຊີ")
    .default([]),

  // บัญชีสำหรับเงินค้ำประกัน
  guarantee_accounts: yup
    .array()
    .of(bankAccountSchema)
    .min(1, "ກະລຸນາເພີ່ມບັນຊີສຳລັບເງິນຄ້ຳປະກັນຢ່າງໜ້ອຍ 1 ບັນຊີ")
    .default([]),
});

export type Step2FormData = yup.InferType<typeof step2Schema>;

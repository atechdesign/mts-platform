import * as yup from "yup";
import { Step6FormInput } from "@/shared/types/companyVerify";

// Schema สำหรับข้อมูลระบบ
const systemInfoSchema = yup.object().shape({
  has_system: yup.boolean().required(),
  quantity: yup
    .string()
    .nullable()
    .when("has_system", {
      is: true,
      then: (schema) =>
        schema
          .required("ກະລຸນາລະບຸຈຳນວນ")
          .matches(/^\d+$/, "ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
      otherwise: (schema) => schema.nullable(),
    }),
  details: yup.string().nullable(),
});

// Main Schema สำหรับ Step 6
export const step6Schema = yup.object().shape({
  // ข้อมูลอินเตอร์เน็ต
  has_internet: yup.boolean().required(),
  internet_provider: yup
    .string()
    .nullable()
    .when("has_internet", {
      is: true,
      then: (schema) =>
        schema.required("ກະລຸນາລະບຸບໍລິສັດທີ່ໃຫ້ບໍລິການອິນເຕີເນັດ"),
      otherwise: (schema) => schema.nullable(),
    }),
  internet_remarks: yup.string().nullable(),

  // ระบบ E-gate
  egate_system: systemInfoSchema,

  // ระบบกล้องวงจรปิด CCTV
  cctv_system: systemInfoSchema,

  // ระบบตาชั่ง
  scale_system: systemInfoSchema,
});

export type Step6FormData = yup.InferType<typeof step6Schema>;

// ค่าเริ่มต้นสำหรับระบบ
const defaultSystemInfo = {
  has_system: true,
  quantity: null,
  details: null,
};

// ค่าเริ่มต้นสำหรับฟอร์ม
export const step6DefaultValues: Step6FormInput = {
  has_internet: true,
  internet_provider: null,
  internet_remarks: null,
  egate_system: { ...defaultSystemInfo },
  cctv_system: { ...defaultSystemInfo },
  scale_system: { ...defaultSystemInfo },
};

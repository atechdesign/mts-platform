import * as yup from "yup";
import { Step7FormInput, StaffCategory } from "@/shared/types/companyVerify";

// Schema สำหรับจำนวนพนักงานตามเพศ
const staffGenderCountSchema = yup.object().shape({
  female_count: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນຜູ້ຍິງ")
    .matches(/^\d+$/, "ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  male_count: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນຜູ້ຊາຍ")
    .matches(/^\d+$/, "ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
});

// Schema สำหรับช่วงเงินเดือน
const salaryRangeSchema = yup.object().shape({
  min_salary: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸເງິນເດືອນຕ່ຳສຸດ")
    .matches(/^\d+(\.\d+)?$/, "ເງິນເດືອນຕ້ອງເປັນຕົວເລກ"),
  max_salary: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸເງິນເດືອນສູງສຸດ")
    .matches(/^\d+(\.\d+)?$/, "ເງິນເດືອນຕ້ອງເປັນຕົວເລກ"),
  currency: yup.string().nullable().required("ກະລຸນາເລືອກສະກຸນເງິນ"),
});

// Schema สำหรับพนักงานลาว
const laoStaffInfoSchema = yup.object().shape({
  local_province: staffGenderCountSchema,
  other_province: staffGenderCountSchema,
  salary: salaryRangeSchema,
});

// Schema สำหรับพนักงานต่างชาติ
const foreignStaffInfoSchema = yup.object().shape({
  staff_count: staffGenderCountSchema,
  salary: salaryRangeSchema,
});

// Schema สำหรับหมวดหมู่พนักงาน
const staffCategorySchema = yup.object().shape({
  category_name: yup.string().required(),
  lao_staff: laoStaffInfoSchema,
  foreign_staff: foreignStaffInfoSchema,
});

// Main Schema สำหรับ Step 7
export const step7Schema = yup.object().shape({
  staff_categories: yup
    .array()
    .of(staffCategorySchema)
    .min(1, "ກະລຸນາກອກຂໍ້ມູນພະນັກງານ")
    .default([]),
});

export type Step7FormData = yup.InferType<typeof step7Schema>;

// ค่าเริ่มต้นสำหรับจำนวนพนักงาน
const defaultStaffGenderCount = {
  female_count: null,
  male_count: null,
};

// ค่าเริ่มต้นสำหรับเงินเดือน
const defaultSalaryRange = {
  min_salary: null,
  max_salary: null,
  currency: null,
};

// ค่าเริ่มต้นสำหรับพนักงานลาว
const defaultLaoStaffInfo = {
  local_province: { ...defaultStaffGenderCount },
  other_province: { ...defaultStaffGenderCount },
  salary: { ...defaultSalaryRange },
};

// ค่าเริ่มต้นสำหรับพนักงานต่างชาติ
const defaultForeignStaffInfo = {
  staff_count: { ...defaultStaffGenderCount },
  salary: { ...defaultSalaryRange },
};

// รายชื่อหมวดหมู่พนักงาน
export const STAFF_CATEGORIES = [
  "ພະນັກງານຄຸ້ມຄອງ ແລະ ບໍລິຫານ",
  "ພະນັກງານວິຊາຊີບ ແລະ ພະນັກງານວິຊາການ",
  "ກຳມະກອນ",
  "ກຳມະກອນລາຍວັນ",
];

// ฟังก์ชันสร้าง default category
export const createDefaultStaffCategory = (
  categoryName: string
): StaffCategory => ({
  category_name: categoryName,
  lao_staff: {
    local_province: { ...defaultStaffGenderCount },
    other_province: { ...defaultStaffGenderCount },
    salary: { ...defaultSalaryRange },
  },
  foreign_staff: {
    staff_count: { ...defaultStaffGenderCount },
    salary: { ...defaultSalaryRange },
  },
});

// ค่าเริ่มต้นสำหรับฟอร์ม
export const step7DefaultValues: Step7FormInput = {
  staff_categories: STAFF_CATEGORIES.map((name) =>
    createDefaultStaffCategory(name)
  ),
};

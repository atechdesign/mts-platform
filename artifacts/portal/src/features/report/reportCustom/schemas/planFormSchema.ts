import * as yup from "yup";

// Salary with currency schema
const salaryWithCurrencySchema = yup.object().shape({
  currency: yup.string().required("ກະລຸນາເລືອກສະກຸນເງິນ"),
  value: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນເງິນ"),
});

// Salary info schema
const salarySchema = yup.object().shape({
  minSalary: salaryWithCurrencySchema,
  maxSalary: salaryWithCurrencySchema,
  avgSalary: salaryWithCurrencySchema,
});

// Lao staff schema
const laoStaffSchema = yup.object().shape({
  localFemale: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນຜູ້ຍິງ"),
  localMale: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນຜູ້ຊາຍ"),
  otherFemale: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນຜູ້ຍິງ"),
  otherMale: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນຜູ້ຊາຍ"),
});

// Foreign staff schema
const foreignStaffSchema = yup.object().shape({
  female: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນຜູ້ຍິງ"),
  male: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນຜູ້ຊາຍ"),
});

// Main plan form schema
export const planFormSchema = yup.object().shape({
  name: yup.string().required("ກະລຸນາລະບຸຊື່ລາຍການ"),
  laoStaff: laoStaffSchema,
  laoSalary: salarySchema,
  foreignStaff: foreignStaffSchema,
  foreignSalary: salarySchema,
});

export type PlanFormSchemaData = yup.InferType<typeof planFormSchema>;

export const planFormDefaultValues: PlanFormSchemaData = {
  name: "",
  laoStaff: {
    localFemale: "",
    localMale: "",
    otherFemale: "",
    otherMale: "",
  },
  laoSalary: {
    minSalary: { currency: "LAK", value: "" },
    maxSalary: { currency: "LAK", value: "" },
    avgSalary: { currency: "LAK", value: "" },
  },
  foreignStaff: {
    female: "",
    male: "",
  },
  foreignSalary: {
    minSalary: { currency: "LAK", value: "" },
    maxSalary: { currency: "LAK", value: "" },
    avgSalary: { currency: "LAK", value: "" },
  },
};

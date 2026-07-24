import * as yup from "yup";

export const saleExportFormSchema = yup.object().shape({
  mineralType: yup.string().required("ກະລຸນາເລືອກຊະນິດແຮ່ທາດ"),
  unit: yup.string().required("ກະລຸນາລະບຸຫົວໜ່ວຍ"),
  // ແຜນການຂຸດຄົ້ນ (Mining Plan)
  planQuantity: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນ"),
  planValueLAK: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸມູນຄ່າ"),
  planValueTHB: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸມູນຄ່າ"),
  planValueUSD: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸມູນຄ່າ"),
  // ຂຸດຄົ້ນໄດ້ຕົວຈິງ (Actual Mining)
  actualQuantity: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນ"),
  actualValueLAK: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸມູນຄ່າ"),
  actualValueTHB: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸມູນຄ່າ"),
  actualValueUSD: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸມູນຄ່າ"),
  // ປຽບທຽບແຜນການຂຸດຄົ້ນ (Comparison)
  compareQuantity: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນ"),
  compareValueLAK: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸມູນຄ່າ"),
  compareValueTHB: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸມູນຄ່າ"),
  compareValueUSD: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸມູນຄ່າ"),
  continent: yup.string().required("ກະລຸນາລະບຸຂໍ້ມູນ"),
  country: yup.string().required("ກະລຸນາລະບຸຂໍ້ມູນ"),
  mineralStock: yup.string().required("ກະລຸນາລະບຸຂໍ້ມູນ"),
});

export type SaleExportFormSchemaData = yup.InferType<
  typeof saleExportFormSchema
>;

export const saleExportFormDefaultValues: SaleExportFormSchemaData = {
  mineralType: "",
  unit: "",
  planQuantity: "",
  planValueLAK: "",
  planValueTHB: "",
  planValueUSD: "",
  actualQuantity: "",
  actualValueLAK: "",
  actualValueTHB: "",
  actualValueUSD: "",
  compareQuantity: "",
  compareValueLAK: "",
  compareValueTHB: "",
  compareValueUSD: "",
  continent: "",
  country: "",
  mineralStock: "",
};

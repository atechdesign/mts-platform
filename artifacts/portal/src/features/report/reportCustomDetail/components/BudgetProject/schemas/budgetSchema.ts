import * as yup from "yup";

export const budgetSchema = yup.object().shape({
  currency: yup.string().nullable().required("ກະລຸນາເລືອກສະກຸນເງິນ"),
  monthly_budget: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸງົບປະມານໃນເດືອນນີ້")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  planned_budget: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸງົບປະມານຕາມແຜນການ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  actual_budget: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸງົບປະມານໃຊ້ຈ່າຍຕົວຈິງ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  variance: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຜິດດ່ຽງ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
});

export type BudgetFormData = yup.InferType<typeof budgetSchema>;

export const budgetDefaultValues: BudgetFormData = {
  currency: "LAK",
  monthly_budget: 0,
  planned_budget: 0,
  actual_budget: 0,
  variance: 0,
};

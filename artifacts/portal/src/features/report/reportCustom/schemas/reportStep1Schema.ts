import * as yup from "yup";

export const reportStep1Schema = yup.object().shape({
  // ຂໍ້ມູນລາຍງານ (Report Info)
  report_title: yup.string().required("ກະລຸນາປ້ອນຫົວຂໍ້ການລາຍງານ"),
  report_period_start: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸວັນທີເລີ່ມຕົ້ນ"),
  report_period_end: yup.string().nullable().required("ກະລຸນາລະບຸວັນທີສິ້ນສຸດ"),
  project_description: yup.string().required("ກະລຸນາປ້ອນການສະແດງອອກຂອງໂຄງການ"),

  // ຂໍ້ມູນໂຄງການສຳປະທານ (Concession Project Info)
  concession_project_no: yup.string().required("ກະລຸນາປ້ອນເລກທີໂຄງການສຳປະທານ"),
  concession_project_name: yup.string().required("ກະລຸນາປ້ອນຊື່ໂຄງການສຳປະທານ"),
  concession_area_size: yup.string().required("ກະລຸນາປ້ອນຂະໜາດເນື້ອທີ່ສຳປະທານ"),
  project_duration_start: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸວັນທີເລີ່ມຕົ້ນໂຄງການ"),
  project_duration_end: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸວັນທີສິ້ນສຸດໂຄງການ"),
  concession_location: yup.string().required("ກະລຸນາປ້ອນທີ່ຕັ້ງໂຄງການສຳປະທານ"),
  project_type: yup.string().nullable().required("ກະລຸນາເລືອກປະເພດຂອງໂຄງການ"),
  project_stage: yup
    .string()
    .nullable()
    .required("ກະລຸນາເລືອກຂັ້ນຕອນຂອງໂຄງການ"),

  // ງົບປະມານທີ່ໃຊ້ຈ່າຍໃນໂຄງການ (Project Budget)
  currency: yup.string().nullable().required("ກະລຸນາເລືອກສະກຸນເງິນ"),
  budget_spent_this_month: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value,
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນເງິນ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  planned_budget: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value,
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນເງິນ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  actual_spending: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value,
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນເງິນ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  variance: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value,
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນເງິນ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
});

export type ReportStep1FormData = yup.InferType<typeof reportStep1Schema>;

const getFirstDayOfPreviousMonth = () => {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() - 1);
  return date.toISOString();
};

const getLastDayOfPreviousMonth = () => {
  const date = new Date();
  date.setDate(0);
  return date.toISOString();
};

export const reportStep1DefaultValues: ReportStep1FormData = {
  report_title: "",
  report_period_start: getFirstDayOfPreviousMonth(), // ต้นเดือนของเดือนก่อนหน้า
  report_period_end: getLastDayOfPreviousMonth(), // ปลายเดือนของเดือนก่อนหน้า
  project_description: "",
  concession_project_no: "",
  concession_project_name: "",
  concession_area_size: "",
  project_duration_start: "",
  project_duration_end: "",
  concession_location: "",
  project_type: "",
  project_stage: "",
  currency: "LAK",
  budget_spent_this_month: "",
  planned_budget: "",
  actual_spending: "",
  variance: "",
};

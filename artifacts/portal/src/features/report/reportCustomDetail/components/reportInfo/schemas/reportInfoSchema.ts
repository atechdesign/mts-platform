import * as yup from "yup";

export const reportInfoSchema = yup.object().shape({
  report_title: yup.string().required("ກະລຸນາປ້ອນຫົວຂໍ້ການລາຍງານ"),
  report_start_date: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸວັນທີເລີ່ມຕົ້ນ"),
  report_end_date: yup.string().nullable().required("ກະລຸນາລະບຸວັນທີສິ້ນສຸດ"),
  project_expression: yup.string().required("ກະລຸນາປ້ອນການສະແດງອອກຂອງໂຄງການ"),
});

export type ReportInfoFormData = yup.InferType<typeof reportInfoSchema>;

export const reportInfoDefaultValues: ReportInfoFormData = {
  report_title: "",
  report_start_date: "",
  report_end_date: "",
  project_expression: "",
};

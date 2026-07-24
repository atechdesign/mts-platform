import * as yup from "yup";

export const concessionProjectSchema = yup.object().shape({
  project_number: yup.string().required("ກະລຸນາປ້ອນເລກທີໂຄງການສຳປະທານ"),
  project_name: yup.string().required("ກະລຸນາປ້ອນຊື່ໂຄງການສຳປະທານ"),
  area_size: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາປ້ອນຂະໜາດເນື້ອທີ່ສຳປະທານ")
    .typeError("ຂະໜາດເນື້ອທີ່ຕ້ອງເປັນຕົວເລກ"),
  project_start_date: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸວັນທີເລີ່ມໂຄງການ"),
  project_end_date: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸວັນທີສິ້ນສຸດໂຄງການ"),
  project_location: yup.string().required("ກະລຸນາປ້ອນທີ່ຕັ້ງໂຄງການສຳປະທານ"),
  project_type: yup.string().nullable().required("ກະລຸນາເລືອກປະເພດຂອງໂຄງການ"),
  project_stage: yup
    .string()
    .nullable()
    .required("ກະລຸນາເລືອກຂັ້ນຕອນຂອງໂຄງການ"),
});

export type ConcessionProjectFormData = yup.InferType<
  typeof concessionProjectSchema
>;

export const concessionProjectDefaultValues: ConcessionProjectFormData = {
  project_number: "",
  project_name: "",
  area_size: 0,
  project_start_date: "",
  project_end_date: "",
  project_location: "",
  project_type: "",
  project_stage: "",
};

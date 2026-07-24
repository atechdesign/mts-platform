import * as yup from "yup";

export const incidentsSchema = yup.object().shape({
  event: yup.string().required("ກະລຸນາລະບຸເຫດການທີ່ເກີດຂຶ້ນ"),
  count: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນຄັ້ງທີ່ເກີດຂຶ້ນ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  location: yup.string().required("ກະລຸນາລະບຸສະຖານທີ່ເກີດເຫດ"),
  incident_date: yup.string().nullable().required("ກະລຸນາລະບຸວັນທີເກີດເຫດ"),
  impact: yup.string().required("ກະລຸນາລະບຸຜົນກະທົບ"),
  resolution: yup.string().required("ກະລຸນາລະບຸວິທີແກ້ໄຂ"),
});

export type IncidentsFormData = yup.InferType<typeof incidentsSchema>;

export const incidentsDefaultValues: IncidentsFormData = {
  event: "",
  count: 0,
  location: "",
  incident_date: "",
  impact: "",
  resolution: "",
};

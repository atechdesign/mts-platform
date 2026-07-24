import * as yup from "yup";

export const reportStep2Schema = yup.object().shape({
  // ລາຍລະອຽດການຂຸດຄົ້ນ (Mining Details)
  mineral_quality: yup.string().required("ກະລຸນາປ້ອນຄຸນນະພາບແຮ່ທາດ ສະເລ່ຍ"),
  total_accumulated_mineral: yup
    .string()
    .required("ກະລຸນາປ້ອນປະລິມານສະສົມແຮ່ທ່າດ"),
  total_actual_mined: yup
    .string()
    .required("ກະລຸນາປ້ອນປະລິມານແຮ່ທາດທີ່ຂຸດຄົ້ນໄດ້"),
  total_remaining_mineral: yup
    .string()
    .required("ກະລຸນາປ້ອນປະລິມານແຮ່ທ່າດທີ່ຍັງເຫຼືອ"),

  // ເນື້ອທີ່ການຂຸດຄົ້ນ (Mining Area)
  total_mining_area: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຂໍ້ມູນ"),
  total_mining_zones: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຂໍ້ມູນ"),
  completed_mining_area: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຂໍ້ມູນ"),
  completed_mining_zones: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຂໍ້ມູນ"),
  restored_area: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຂໍ້ມູນ"),
  restored_zones: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຂໍ້ມູນ"),
  remaining_area: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຂໍ້ມູນ"),
  remaining_zones: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຂໍ້ມູນ"),
});

export type ReportStep2FormData = yup.InferType<typeof reportStep2Schema>;

export const reportStep2DefaultValues: ReportStep2FormData = {
  mineral_quality: "",
  total_accumulated_mineral: "",
  total_actual_mined: "",
  total_remaining_mineral: "",
  total_mining_area: "",
  total_mining_zones: "",
  completed_mining_area: "",
  completed_mining_zones: "",
  restored_area: "",
  restored_zones: "",
  remaining_area: "",
  remaining_zones: "",
};

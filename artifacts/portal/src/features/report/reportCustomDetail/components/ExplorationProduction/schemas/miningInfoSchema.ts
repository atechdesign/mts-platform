import * as yup from "yup";

export const miningInfoSchema = yup.object().shape({
  average_quality: yup.string().required("ກະລຸນາປ້ອນຄຸນນະພາບແຮ່ທາດສະເລ່ຍ"),
  cumulative_volume: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸປະລິມານສະສົມແຮ່ທາດ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  actual_mined_volume: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸປະລິມານແຮ່ທາດທີ່ຂຸດຄົ້ນໄດ້ຕົວຈິງ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  remaining_volume: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸປະລິມານແຮ່ທາດທີ່ຍັງເຫຼືອ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
});

export type MiningInfoFormData = yup.InferType<typeof miningInfoSchema>;

export const miningInfoDefaultValues: MiningInfoFormData = {
  average_quality: "",
  cumulative_volume: 0,
  actual_mined_volume: 0,
  remaining_volume: 0,
};

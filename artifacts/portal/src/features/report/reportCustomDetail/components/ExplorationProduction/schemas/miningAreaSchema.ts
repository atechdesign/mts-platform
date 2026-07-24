import * as yup from "yup";

export const miningAreaSchema = yup.object().shape({
  total_area: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸເນື້ອທີ່ການຂຸດຄົ້ນທັງໝົດ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  total_zones: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນເຂດການຂຸດຄົ້ນທັງໝົດ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  completed_area: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸເນື້ອທີ່ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  completed_zones: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນເຂດທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  restored_area: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸເນື້ອທີ່ທີ່ຟື້ນຟູແລ້ວ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  restored_zones: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນເຂດທີ່ຟື້ນຟູແລ້ວ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  remaining_area: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸເນື້ອທີ່ທີ່ຍັງເຫຼືອ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
  remaining_zones: yup
    .number()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນເຂດທີ່ຍັງເຫຼືອ")
    .typeError("ຈຳນວນຕ້ອງເປັນຕົວເລກ"),
});

export type MiningAreaFormData = yup.InferType<typeof miningAreaSchema>;

export const miningAreaDefaultValues: MiningAreaFormData = {
  total_area: 0,
  total_zones: 0,
  completed_area: 0,
  completed_zones: 0,
  restored_area: 0,
  restored_zones: 0,
  remaining_area: 0,
  remaining_zones: 0,
};

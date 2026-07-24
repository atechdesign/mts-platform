import * as yup from "yup";

export const obligationsFormSchema = yup.object().shape({
  description: yup.string().required("ກະລຸນາລະບຸລາຍລະອຽດຂອງພັນທະ"),
  location: yup.string().required("ກະລຸນາລະບຸສະຖານທີ່ມອບ"),
  // ປະຕິບັດພັນທະໃນເດືອນ
  valueLAK: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value,
    )
    .nullable()
    .required("ກະລຸນາລະບຸມູນຄ່າ"),
  valueTHB: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value,
    )
    .nullable()
    .required("ກະລຸນາລະບຸມູນຄ່າ"),
  valueUSD: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value,
    )
    .nullable()
    .required("ກະລຸນາລະບຸມູນຄ່າ"),
  invoiceNumber: yup.string().required("ກະລຸນາລະບຸເລກທີໃບບິນ"),
  invoiceDate: yup.string().required("ກະລຸນາເລືອກວັນທີ"),
  // ບໍ່ໄດ້ປະຕິບັດພັນທະໃນເດືອນ
  notPerformedInfo: yup.string().required("ກະລຸນາລະບຸຂໍ້ມູນ"),
  note: yup.string().required("ກະລຸນາລະບຸໝາຍເຫດ"),
});

export type ObligationsFormSchemaData = yup.InferType<
  typeof obligationsFormSchema
>;

export const obligationsFormDefaultValues: ObligationsFormSchemaData = {
  description: "",
  location: "",
  valueLAK: "",
  valueTHB: "",
  valueUSD: "",
  invoiceNumber: "",
  invoiceDate: new Date().toISOString(),
  notPerformedInfo: "",
  note: "",
};

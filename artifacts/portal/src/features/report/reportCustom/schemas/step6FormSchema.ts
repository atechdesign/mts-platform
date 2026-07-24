import * as yup from "yup";

// Event schema (reusable for environment and accident)
const eventSchema = yup.object().shape({
  event: yup.string().required("ກະລຸນາລະບຸເຫດການທີ່ເກີດຂຶ້ນ"),
  count: yup
    .string()
    .transform((value, originalValue) =>
      String(originalValue).trim() === "" ? null : value,
    )
    .nullable()
    .required("ກະລຸນາລະບຸຈຳນວນຄັ້ງ"),
  location: yup.string().required("ກະລຸນາລະບຸສະຖານທີ່ເກີດເຫດ"),
  date: yup.string().nullable().required("ກະລຸນາເລືອກວັນທີເກີດເຫດ"),
  impact: yup.string().required("ກະລຸນາລະບຸຜົນກະທົບ"),
  solution: yup.string().required("ກະລຸນາລະບຸວິທີແກ້ໄຂ"),
});

// Main Step 6 form schema
export const step6FormSchema = yup.object().shape({
  environment: eventSchema,
  accident: eventSchema,
  suggestion: yup.string().required("ກະລຸນາລະບຸຂໍ້ສະເໜີ"),
});

export type Step6FormSchemaData = yup.InferType<typeof step6FormSchema>;

export const step6FormDefaultValues: Step6FormSchemaData = {
  environment: {
    event: "",
    count: "",
    location: "",
    date: new Date().toISOString(),
    impact: "",
    solution: "",
  },
  accident: {
    event: "",
    count: "",
    location: "",
    date: new Date().toISOString(),
    impact: "",
    solution: "",
  },
  suggestion: "",
};

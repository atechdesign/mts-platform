import * as yup from "yup";
import { Step5FormInput, MiningMachine } from "@/shared/types/companyVerify";

// Schema สำหรับเครื่องจักรขุดค้น
const miningMachineSchema = yup.object().shape({
  machine_name: yup.string().nullable().required("ກະລຸນາປ້ອນຊື່ເຄື່ອງຈັກ"),
  machine_brand: yup.string().nullable().required("ກະລຸນາປ້ອນຍີ່ຫໍ້ເຄື່ອງຈັກ"),
  machine_model: yup.string().nullable().required("ກະລຸນາປ້ອນລຸ້ນເຄື່ອງຈັກ"),
  manufacture_year: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນປີທີ່ຜະລິດ")
    .matches(/^\d{4}$/, "ປີຜະລິດຕ້ອງເປັນຕົວເລກ 4 ຫຼັກ"),
  machine_number: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນໝາຍເລກເຄື່ອງຈັກ"),
  machine_image: yup.string().nullable(),
  documents: yup
    .array()
    .of(
      yup.object().shape({
        file_name: yup.string().required(),
        file_size: yup.number().required(),
        file_type: yup.number().required(),
        file_url: yup.string().required(),
      })
    )
    .min(1, "ກະລຸນາອັບໂຫຼດເອກະສານທີ່ກ່ຽວຂ້ອງຢ່າງໜ້ອຍ 1 ໄຟລ໌")
    .max(3, "ສາມາດອັບໂຫຼດໄດ້ບໍ່ເກີນ 3 ໄຟລ໌")
    .default([]),
});

// Main Schema สำหรับ Step 5
export const step5Schema = yup.object().shape({
  mining_machines: yup
    .array()
    .of(miningMachineSchema)
    .min(1, "ກະລຸນາເພີ່ມຂໍ້ມູນເຄື່ອງຈັກຢ່າງໜ້ອຍ 1 ເຄື່ອງ")
    .default([]),
});

export type Step5FormData = yup.InferType<typeof step5Schema>;

// ค่าเริ่มต้นสำหรับเครื่องจักรใหม่
export const defaultMiningMachine: MiningMachine = {
  machine_name: null,
  machine_brand: null,
  machine_model: null,
  manufacture_year: null,
  machine_number: null,
  machine_image: null,
  documents: [],
};

// ค่าเริ่มต้นสำหรับฟอร์ม
export const step5DefaultValues: Step5FormInput = {
  mining_machines: [defaultMiningMachine],
};

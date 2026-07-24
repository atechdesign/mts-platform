import * as yup from "yup";
import { Step3FormInput } from "@/shared/types/companyVerify";

// Schema สำหรับลานพักแร่ธาตุ (Mineral Stockyard)
const mineralStockyardSchema = yup.object().shape({
  stockyard_name: yup.string().nullable().required("ກະລຸນາປ້ອນຊື່ລານພັກແຮ່ທາດ"),
  stockyard_type: yup
    .string()
    .nullable()
    .required("ກະລຸນາເລືອກປະເພດລານພັກແຮ່ທາດ"),
  stockyard_address: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນທີ່ຕັ້ງລານພັກແຮ່ທາດ"),
  stockyard_location: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນຕຳແໜ່ງທີ່ຕັ້ງ"),
  stockyard_area: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນເນື້ອທີ່ລານພັກແຮ່ທາດ")
    .matches(/^\d+(\.\d+)?$/, "ເນື້ອທີ່ຕ້ອງເປັນຕົວເລກ"),
  stockyard_capacity: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນປະລິມານແຮ່ທາດທີ່ສາມາດຈັດເກັບໄດ້")
    .matches(/^\d+(\.\d+)?$/, "ປະລິມານຕ້ອງເປັນຕົວເລກ"),
  ownership_type: yup
    .string()
    .nullable()
    .required("ກະລຸນາເລືອກລັກສະນະການເປັນເຈົ້າຂອງ"),
  documents: yup
    .array()
    .of(
      yup.object().shape({
        file_name: yup.string().required(),
        file_size: yup.number().required(),
        file_type: yup.number().required(),
        file_url: yup.string().required(),
      }),
    )
    .min(1, "ກະລຸນາອັບໂຫຼດເອກະສານທີ່ກ່ຽວຂ້ອງຢ່າງໜ້ອຍ 1 ໄຟລ໌")
    .max(3, "ສາມາດອັບໂຫຼດໄດ້ບໍ່ເກີນ 3 ໄຟລ໌")
    .default([]),
});

// Main Schema สำหรับ Step 3
export const step3Schema = yup.object().shape({
  // ข้อมูลการลงทุน
  investment_form: yup.string().nullable().required("ກະລຸນາປ້ອນຮູບການລົງທຶນ"),
  registered_capital_currency: yup
    .string()
    .nullable()
    .required("ກະລຸນາເລືອກສະກຸນເງິນ"),
  registered_capital: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນທຶນຈົດທະບຽນ")
    .matches(/^\d+(\.\d+)?$/, "ທຶນຈົດທະບຽນຕ້ອງເປັນຕົວເລກ"),
  enterprise_type: yup.string().nullable().required("ກະລຸນາປ້ອນປະເພດວິສາຫະກິດ"),
  shareholder_country_1: yup.string().nullable().required("ກະລຸນາປ້ອນປະເທດ"),
  shareholder_percentage_1: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນຈຳນວນຖືຫຸ້ນ")
    .matches(/^\d+(\.\d+)?$/, "ເປີເຊັນຕ້ອງເປັນຕົວເລກ")
    .test(
      "max-percentage",
      "ເປີເຊັນຕ້ອງບໍ່ເກີນ 100",
      (value) => !value || Number.parseFloat(value) <= 100,
    ),
  shareholder_country_2: yup.string().nullable().required("ກະລຸນາປ້ອນປະເທດ"),
  shareholder_percentage_2: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນຈຳນວນຖືຫຸ້ນ")
    .matches(/^\d+(\.\d+)?$/, "ເປີເຊັນຕ້ອງເປັນຕົວເລກ")
    .test(
      "max-percentage",
      "ເປີເຊັນຕ້ອງບໍ່ເກີນ 100",
      (value) => !value || Number.parseFloat(value) <= 100,
    ),
  investment_value_currency: yup
    .string()
    .nullable()
    .required("ກະລຸນາເລືອກສະກຸນເງິນ"),
  investment_value: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນມູນຄ່າການລົງທຶນ")
    .matches(/^\d+(\.\d+)?$/, "ມູນຄ່າການລົງທຶນຕ້ອງເປັນຕົວເລກ"),
  investment_license_no: yup
    .string()
    .nullable()
    .required("ກະລຸນາລະບຸໃບອະນຸຍາດລົງທຶນ ເລກທີ"),
  investment_license_date: yup
    .date()
    .nullable()
    .required("ກະລຸນາລະບຸວັນທີໃບອະນຸຍາດລົງທຶນ"),
  project_phase: yup.string().nullable().required("ກະລຸນາລະບຸໄລຍະໂຄງການ"),
  project_type: yup.string().nullable().required("ກະລຸນາລະບຸປະເພດຂອງໂຄງການ"),

  // ข้อมูลโครงการสัมปทาน
  concession_project_no: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນເລກທີໂຄງການສຳປະທານ"),
  concession_project_name: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນຊື່ໂຄງການສຳປະທານ"),
  mineral_type: yup.string().nullable().required("ກະລຸນາເລືອກປະເພດແຮ່ທາດ"),
  concession_area: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນຂະໜາດເນື້ອທີ່ສຳປະທານ"),
  project_start_date: yup
    .date()
    .nullable()
    .required("ກະລຸນາເລືອກວັນທີເລີ່ມຕົ້ນໂຄງການ"),
  project_end_date: yup
    .date()
    .nullable()
    .required("ກະລຸນາເລືອກວັນທີສິ້ນສຸດໂຄງການ")
    .test(
      "is-after-start",
      "ວັນທີສິ້ນສຸດຕ້ອງຫຼັງວັນທີເລີ່ມຕົ້ນ",
      function (value) {
        const { project_start_date } = this.parent;
        if (!project_start_date || !value) return true;
        return new Date(value) > new Date(project_start_date);
      },
    ),
  concession_location: yup
    .string()
    .nullable()
    .required("ກະລຸນາປ້ອນທີ່ຕັ້ງໂຄງການສຳປະທານ"),
  mine_coordinates: yup
    .string()
    .nullable()
    .test(
      "valid-coordinates",
      "ກະລຸນາປ້ອນພິກັດໃນຮູບແບບ: [lng, lat], [lng, lat], ...",
      (value) => {
        if (!value) return true;
        // Match pattern [number, number]
        const regex = /\[([+-]?\d+(?:\.\d*)?),\s*([+-]?\d+(?:\.\d*)?)\]/g;
        let match;
        let hasValidCoords = false;
        while ((match = regex.exec(value)) !== null) {
          const lng = Number.parseFloat(match[1]);
          const lat = Number.parseFloat(match[2]);
          if (Number.isNaN(lng) || Number.isNaN(lat)) return false;
          if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
          hasValidCoords = true;
        }
        return hasValidCoords;
      },
    ),
  concession_polygon_coordinates: yup
    .array()
    .of(
      yup.object().shape({
        lng: yup.number().required(),
        lat: yup.number().required(),
      }),
    )
    .min(3, "ກະລຸນາປັກໝຸດຢ່າງໜ້ອຍ 3 ຈຸດເພື່ອສ້າງ Polygon")
    .default([]),
  concession_documents: yup
    .array()
    .of(
      yup.object().shape({
        file_name: yup.string().required(),
        file_size: yup.number().required(),
        file_type: yup.number().required(),
        file_url: yup.string().required(),
      }),
    )
    .min(1, "ກະລຸນາອັບໂຫຼດເອກະສານທີ່ກ່ຽວຂ້ອງຢ່າງໜ້ອຍ 1 ໄຟລ໌")
    .default([]),

  // ข้อมูลลานพักแร่ธาตุ
  mineral_stockyards: yup
    .array()
    .of(mineralStockyardSchema)
    .min(1, "ກະລຸນາເພີ່ມຂໍ້ມູນລານພັກແຮ່ທາດຢ່າງໜ້ອຍ 1 ລານ")
    .default([]),
});

export type Step3FormData = yup.InferType<typeof step3Schema>;

// ค่าเริ่มต้นสำหรับฟอร์ม
export const step3DefaultValues: Step3FormInput = {
  // ข้อมูลการลงทุน
  investment_form: null,
  registered_capital_currency: null,
  registered_capital: null,
  enterprise_type: null,
  shareholder_country_1: null,
  shareholder_percentage_1: null,
  shareholder_country_2: null,
  shareholder_percentage_2: null,
  investment_value_currency: null,
  investment_value: null,
  investment_license_no: null,
  investment_license_date: null,
  project_phase: null,
  project_type: null,

  // ข้อมูลโครงการสัมปทาน
  concession_project_no: null,
  concession_project_name: null,
  mineral_type: null,
  concession_area: null,
  project_start_date: null,
  project_end_date: null,
  concession_location: null,
  mine_coordinates: null,
  concession_polygon_coordinates: [],
  concession_documents: [],

  // ข้อมูลลานพักแร่ธาตุ
  mineral_stockyards: [
    {
      stockyard_name: null,
      stockyard_type: null,
      stockyard_address: null,
      stockyard_location: null,
      stockyard_area: null,
      stockyard_capacity: null,
      ownership_type: null,
      documents: [],
    },
  ],
};

// ค่าเริ่มต้นสำหรับลานพักแร่ธาตุใหม่
export const defaultMineralStockyard: Step3FormInput["mineral_stockyards"][0] =
  {
    stockyard_name: null,
    stockyard_type: null,
    stockyard_address: null,
    stockyard_location: null,
    stockyard_area: null,
    stockyard_capacity: null,
    ownership_type: null,
    documents: [],
  };

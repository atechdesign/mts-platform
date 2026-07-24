// รายการแร่ทาด
export const MINERAL_TYPES = [
  { id: 1, name: "ແຮ່ເຫຼັກ", nameEn: "Iron Ore" },
  { id: 2, name: "ແຮ່ທອງ", nameEn: "Gold Ore" },
  { id: 3, name: "ແຮ່ທອງແດງ", nameEn: "Copper Ore" },
  { id: 4, name: "ແຮ່ສັງກະສີ", nameEn: "Zinc Ore" },
  { id: 5, name: "ແຮ່ດີບຸກ", nameEn: "Tin Ore" },
  { id: 6, name: "ແຮ່ຕະກົ່ວ", nameEn: "Lead Ore" },
  { id: 7, name: "ແຮ່ບ໋ອກໄຊ", nameEn: "Bauxite" },
  { id: 8, name: "ແຮ່ຖ່ານຫີນ", nameEn: "Coal" },
  { id: 9, name: "ແຮ່ຫີນປູນ", nameEn: "Limestone" },
  { id: 10, name: "ແຮ່ຫີນອ່ອນ", nameEn: "Marble" },
  { id: 11, name: "ແຮ່ຫີນແກຣນິດ", nameEn: "Granite" },
  { id: 12, name: "ແຮ່ຍິບຊຳ", nameEn: "Gypsum" },
  { id: 13, name: "ແຮ່ໂປແຕສ", nameEn: "Potash" },
  { id: 14, name: "ແຮ່ເກືອ", nameEn: "Salt/Rock Salt" },
  { id: 15, name: "ແຮ່ຊາຍ", nameEn: "Sand" },
  { id: 16, name: "ແຮ່ດິນຂາວ", nameEn: "Kaolin/White Clay" },
  { id: 17, name: "ແຮ່ເພັດ", nameEn: "Diamond" },
  { id: 18, name: "ແຮ່ພອຍ", nameEn: "Sapphire" },
  { id: 19, name: "ແຮ່ທັບທິມ", nameEn: "Ruby" },
  { id: 20, name: "ແຮ່ເງິນ", nameEn: "Silver Ore" },
  { id: 21, name: "ອື່ນໆ", nameEn: "Others" },
];
// Constants
export const STOCKYARD_TYPES = [
  { id: "permanent", name: "ລານພັກແຮ່ຖາວອນ" },
  { id: "temporary", name: "ລານພັກແຮ່ຊົ່ວຄາວ" },
  { id: "processing", name: "ລານປຸງແຕ່ງແຮ່" },
  { id: "transit", name: "ລານຂົນສົ່ງ" },
];

export const OWNERSHIP_TYPES = [
  { id: "owned", name: "ເປັນເຈົ້າຂອງ" },
  { id: "leased", name: "ເຊົ່າ" },
  { id: "concession", name: "ສຳປະທານ" },
  { id: "joint_venture", name: "ຮ່ວມທຶນ" },
];

// ຮູບການລົງທຶນ *
export const INVESTMENT_FORMS = [
  {
    name: "ສັນຍາສຳປະທານ",
    name_en: "Concession Agreement",
  },
  {
    name: "ຮ່ວມທຶນ",
    name_en: "Joint Venture (JV)",
  },
  {
    name: "ສັນຍາແບ່ງຜົນຜະລິດ",
    name_en: "Production Sharing Contract (PSC)",
  },
  {
    name: "ສັນຍາໃຫ້ບໍລິການ",
    name_en: "Service Contract",
  },
  {
    name: "ສ້າງ–ບໍລິຫານ–ສົ່ງມອບ",
    name_en: "Build-Operate-Transfer (BOT)",
  },
  {
    name: "ການລົງທຶນ 100% ຂອງບໍລິສັດ",
    name_en: "100% Foreign or Domestic Investment",
  },
  {
    name: "ຮ່ວມມື ລັດ–ເອກະຊົນ",
    name_en: "Public-Private Partnership (PPP)",
  },
];
// business types
export const ENTERPRISE_TYPES = [
  {
    name: "ບໍລິສັດ ຮັບຜິດຊອບຈຳກັດ",
    name_en: "Limited Liability Company (LLC)",
  },
  {
    name: "ບໍລິສັດ ຮ່ວມທຶນ",
    name_en: "Joint Venture Company",
  },
  {
    name: "ບໍລິສັດ ຈຳກັດ (ຄົນດຽວ)",
    name_en: "Sole Limited Company (Single Member LLC)",
  },
  {
    name: "ບໍລິສັດ ຫຸ້ນສ່ວນ",
    name_en: "Partnership Company",
  },
  {
    name: "ວິສາຫະກິດ ແບບເອກະຊົນ",
    name_en: "Sole Proprietorship",
  },
  {
    name: "ບໍລິສັດ ຫຸ້ນສ່ວນຈຳກັດ",
    name_en: "Limited Partnership",
  },
  {
    name: "ວິສາຫະກິດ ຮ່ວມທຶນ ລັດ–ເອກະຊົນ",
    name_en: "Public-Private Partnership (PPP)",
  },
  {
    name: "ຫ້າງຮ່ວມຄ້າ",
    name_en: "General Partnership",
  },
  {
    name: "ວິສາຫະກິດ ຕ່າງປະເທດ 100%",
    name_en: "Wholly Foreign-Owned Enterprise",
  },
  {
    name: "ວິສາຫະກິດ ໃນປະເທດ 100%",
    name_en: "Wholly Domestic-Owned Enterprise",
  },
];
// ປະເພດຂອງໂຄງການ ex:ພັດທະນາ/ກໍ່ສ້າງ
export const PROJECT_TYPE = [
  {
    id: "CONST",
    name: "ໂຄງການກໍ່ສ້າງ ແລະ ພື້ນຖານໂຄງລ່າງ",
    name_en: "Construction & Infrastructure Project",
  },
  {
    id: "ENERGY",
    name: "ໂຄງການພະລັງງານ ແລະ ບໍ່ແຮ່",
    name_en: "Energy & Mining Project",
  },
  {
    id: "AGRI",
    name: "ໂຄງການກະສິກຳ ແລະ ປ່າໄມ້",
    name_en: "Agriculture & Forestry Project",
  },
  {
    id: "TOURISM",
    name: "ໂຄງການບໍລິການ ແລະ ທ່ອງທ່ຽວ",
    name_en: "Service & Tourism Project",
  },
  {
    id: "EDU",
    name: "ໂຄງການການສຶກສາ",
    name_en: "Education Project",
  },
  {
    id: "HEALTH",
    name: "ໂຄງການສາທາລະນະສຸກ",
    name_en: "Public Health Project",
  },
  {
    id: "IT",
    name: "ໂຄງການເຕັກໂນໂລຊີ ແລະ ສື່ສານ",
    name_en: "IT & Telecommunication Project",
  },
  {
    id: "RETAIL",
    name: "ໂຄງການການຄ້າຂາຍຍົກ-ຂາຍຍ່ອຍ",
    name_en: "Wholesale & Retail Project",
  },
  {
    id: "ENV",
    name: "ໂຄງການສິ່ງແວດລ້ອມ",
    name_en: "Environmental Project",
  },
];

export const CURRENCY_LIST = ["LAK", "THB", "USD"];

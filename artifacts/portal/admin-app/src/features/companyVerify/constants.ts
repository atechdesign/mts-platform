// Reference data for the Company Verify wizard. Mirrors src/shared/constants
// but kept self-contained inside admin-app to keep the feature portable.

export interface OptionWithIcon {
  value: string;
  label: string;
  info: string;
}

export const USER_TYPES: OptionWithIcon[] = [
  {
    value: "concession_holder",
    label: "ຜູ້ສຳປະທານບໍ່ແຮ່",
    info: "ບໍລິສັດທີ່ໄດ້ຮັບສຳປະທານບໍ່ແຮ່ ແລະ ດຳເນີນການຂຸດຄົ້ນ ຫຼື ຜະລິດແຮ່ທາດໃນຂອບເຂດ ແລະ ເວລາທີ່ໄດ້ກຳນົດຕາມເງື່ອນໄຂ",
  },
  {
    value: "mine_operator",
    label: "ຜູ້ຂຸດຄົ້ນບໍ່ແຮ່",
    info: "ຜູ້ຂຸດຄົ້ນບໍ່ແຮ່ແມ່ນຜູ້ທີ່ດຳເນີນການຂຸດຄົ້ນ, ຄຸ້ມຄອງ ແລະ ຮັບຜິດຊອບໃນທຸກຂະບວນການປະຈຳວັນ",
  },
  {
    value: "domestic_seller",
    label: "ຜູ້ຈຳໜ່າຍພາຍໃນ",
    info: "ຜູ້ຈຳໜ່າຍພາຍໃນແມ່ນຜູ້ທີ່ດຳເນີນກິດຈະການຊື້ - ຂາຍແຮ່ທາດໃນຈຳນວນຫຼາຍຈາກຜູ້ສຳປະທານບໍ່ແຮ່",
  },
  {
    value: "exporter",
    label: "ຜູ້ສົ່ງອອກແຮ່ທາດ",
    info: "ການສົ່ງອອກແຮ່ທາດແມ່ນຂະບວນການທີ່ບໍລິສັດຂຸດຄົ້ນບໍ່ແຮ່ນຳເອົາແຮ່ທາດທີ່ຂຸດຄົ້ນໄດ້ອອກໄປຂາຍຢູ່ພາຍໃນ ແລະ ຕ່າງປະເທດ",
  },
  {
    value: "processing_plant",
    label: "ໂຮງງານແປຮູບແຮ່ທາດ",
    info: "ຜູ້ດຳເນີນທຸລະກິດປຸງແຕ່ງແຮ່ທາດທີ່ມີຄວາມສາມາດ ແລະ ພື້ນຖານໂຄງຮ່າງໃນການແຍກ-ສະກັດແຮ່ທາດຕາມທີ່ລະບຸໃນສັນຍາສຳປະທານ",
  },
  {
    value: "receiver",
    label: "ຜູ້ຮັບສົ່ງແຮ່ທາດ",
    info: "ຜູ້ດຳເນີນທຸລະກິດຮັບສົ່ງແຮ່ທາດມີລະບົບຂົນສົ່ງທີ່ສາມາດຮອງຮັບການເຄື່ອນຍ້າຍແຮ່ທາດໃນປະລິມານຫຼາຍອອກຈາກບໍ່ແຮ່ສູ່ຕ່າງພາສີ ແລະ ສາງພັກແຮ່ທາດທີ່ກຳນົດ",
  },
  {
    value: "environmental_assessor",
    label: "ຜູ້ປະເມີນຜົນກະທົບທາງສິ່ງແວດລ້ອມ",
    info: "ຜູ້ປະເມີນຜົນກະທົບແຮ່ທາດແມ່ນໃຫ້ບໍລິການດຳເນີນສາທາລະນະກັບຜົນກະທົບ ແລະ ຄວາມສ່ຽງທາງດ້ານສິ່ງແວດລ້ອມ",
  },
];

export interface SimpleOption {
  value: string;
  label: string;
}

export const COUNTRY_CODES: SimpleOption[] = [
  { value: "+856", label: "+856 (ລາວ)" },
  { value: "+66", label: "+66 (ໄທ)" },
  { value: "+86", label: "+86 (ຈີນ)" },
  { value: "+84", label: "+84 (ຫວຽດນາມ)" },
  { value: "+1", label: "+1 (ສະຫະລັດ)" },
];

export const BANK_LIST: SimpleOption[] = [
  { value: "BCEL", label: "BCEL — ທະນາຄານການຄ້າຕ່າງປະເທດລາວ" },
  { value: "LDB", label: "LDB — ທະນາຄານພັດທະນາລາວ" },
  { value: "JDB", label: "JDB — ທະນາຄານຮ່ວມພັດທະນາ" },
  { value: "APB", label: "APB — ທະນາຄານສົ່ງເສີມກະສິກຳ" },
  { value: "STB", label: "STB — ທະນາຄານໄຊງ່ອນເທືອງຕິ້ນ" },
  { value: "ICBC", label: "ICBC — ທະນາຄານອຸດສາຫະກຳ ແລະ ການຄ້າຈີນ" },
];

export const BANK_ACCOUNT_TYPES: SimpleOption[] = [
  { value: "savings", label: "ບັນຊີຝາກປະຢັດ" },
  { value: "current", label: "ບັນຊີກະແສລາຍວັນ" },
  { value: "fixed", label: "ບັນຊີເງິນຝາກປະຈຳ" },
];

export const CURRENCY_LIST: SimpleOption[] = [
  { value: "USD", label: "USD — ໂດລາສະຫະລັດ" },
  { value: "LAK", label: "LAK — ກີບລາວ" },
  { value: "THB", label: "THB — ບາດໄທ" },
  { value: "CNY", label: "CNY — ຢວນຈີນ" },
  { value: "EUR", label: "EUR — ຢູໂຣ" },
];

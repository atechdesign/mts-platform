import { createElement, useState } from "react";
import {
  BANK_LIST,
  BANK_ACCOUNT_TYPES,
  CURRENCY_LIST,
} from "@/shared/constants";

// store
import { useAppDispatch, useAppSelector } from "@/shared/store/index";
import {
  setVerifyStep,
  setSelectType,
} from "@/shared/store/companyverify/index";

// components
import VerifyStep2 from "../components/VerifyStep2";
import VerifyStep3 from "../components/VerifyStep3";
import VerifyStep4 from "../components/VerifyStep4";
import VerifyStep5 from "../components/VerifyStep5";
import VerifyStep6 from "../components/VerifyStep6";
import VerifyStep7 from "../components/VerifyStep7";
import VerifyStep8 from "../components/VerifyStep8";

// types
export const useCompanyVerify = () => {
  // redux
  const dispatch = useAppDispatch();
  const { selectType = [] } = useAppSelector((state) => state.companyVerify);
  const nextStep = (step: number) => {
    dispatch(setVerifyStep(step));
  };

  const [loading, setLoading] = useState<boolean>(false);
  const list_steps: string[] = [
    "ຂໍ້ມູນບໍລິສັດ",
    "ຂໍ້ມູນໂຄງການສຳປະທານ",
    "ເອກະສານສັນຍາ ແລະ ໃບອະນຸຍາດ ",
    "ຂໍ້ມູນກົນຈັກໜັກ",
    "ຂໍ້ມູນອຸປະກອນພາຍໃນໂຄງການ",
    "ແຜນການໃຊ້ງານແຮງງານ",
  ];
  const list_content = [
    // step 2
    {
      title: "ຂໍ້ມູນບໍລິສັດ ແລະ ບັນຊີທະນາຄານ",
      subtitle:
        "ກະລຸນາລະບຸຂໍ້ມູນບໍລິສັດ ແລະ ຂໍ້ມູນບັນຊີທະນາຄານຂອງທ່ານໃຫ້ຄົບຖ້ວນ",
      content: createElement(VerifyStep2),
    },
    // step 3
    {
      title: "ຂໍ້ມູນໂຄງການສຳປະທານ",
      subtitle: "ກະລຸນາລະບຸຂໍ້ມູນໂຄງການ ແລະ ສາງພັກແຮ່ທາດ ໃຫ້ຄົບຖ້ວນ",
      content: createElement(VerifyStep3),
    },
    // step 4
    {
      title: "ຂໍ້ມູນສັນຍາ ແລະ ໃບອະນຸຍາດ (ລວມທັງຂໍ້ມູນການປະຕິບັດພັນທະຕິດພັນ)",
      subtitle: "ກະລຸນາອັບໂຫຼດຂໍ້ມູນສັນຍາ ແລະ ຂໍ້ມູນໃບອະນຸຍາດຂອງທ່ານໃຫ້ຄົບຖ້ວນ",
      content: createElement(VerifyStep4),
    },
    // step 5
    {
      title: "ຂໍ້ມູນກົນຈັກໜັກ",
      subtitle: "ກະລຸນາລະບຸຂໍ້ມູນກົນຈັກໜັກໃຫ້ຄົບຖ້ວນ",
      content: createElement(VerifyStep5),
    },
    // step 6
    {
      title: "ຂໍ້ມູນອຸປະກອນພາຍໃນໂຄງການ",
      subtitle: "ກະລຸນາລະບຸຂໍ້ມູນພາຍໃນໂຄງການຂອງທ່ານໃຫ້ຄົບຖ້ວນ",
      content: createElement(VerifyStep6),
    },
    // step 7
    {
      title: "ຂໍ້ມູນແຜນການໃຊ້ງານແຮງງານ ແລະ ວິຊາການ",
      subtitle:
        "ກະລຸນາລະບຸຂໍ້ມູນແຜນການໃຊ້ແຮງງານ, ວິຊາການ ແລະ ແຜນການຈ່າຍເງິນເດືອນແຮງງານຂອງທ່ານໃຫ້ຄົບຖ້ວນ",
      content: createElement(VerifyStep7),
    },
    // step 8
    {
      title: "ຂໍ້ມູນແຜນການໃຊ້ງານແຮງງານ ແລະ ວິຊາການ",
      subtitle:
        "ກະລຸນາລະບຸຂໍ້ມູນແຜນການໃຊ້ແຮງງານ, ວິຊາການ ແລະ ແຜນການຈ່າຍເງິນເດືອນແຮງງານຂອງທ່ານໃຫ້ຄົບຖ້ວນ",
      content: createElement(VerifyStep8),
    },
  ];
  // stpe 1
  const listType = [
    {
      label: "ຜູ້ສຳປະທານບໍ່ແຮ່",
      info: "ຜູ້ຖືໃບອະນຸຍາດໃນການສຳປະທານເໝືອງແມ່ນຜູ້ທີ່ໄດ້ຮັບສິດຈາກລັດຖະບານໃນການສຳຫຼວດ, ຂຸດຄົ້ນ, ແລະ ຜະລິດ ຜະລິດຕະພັນແຮ່ທາດໃນຂອບເຂດ ແລະ ເວລາທີ່ໄດ້ກຳນົດຕາມເງື່ອນໄຂ.",
      value: 1,
    },
    {
      label: "ຜູ້ຂຸດຄົ້ນບໍ່ແຮ່",
      info: "ຜູ້ຂຸດຄົ້ນບໍ່ແຮ່ແມ່ນຜູ້ທີ່ດຳເນີນການຂຸດຄົ້ນ, ຄຸ້ມຄອງ ແລະ ຮັບຜິດຊອບໃນທຸກຂະບວນການປະຈຳວັນ.",
      value: 2,
    },
    {
      label: "ຜູ້ຈຳໜ່າຍພາຍໃນ",
      info: "ຜູ້ຈຳໜ່າຍພາຍໃນແມ່ນຜູ້ທີ່ດຳເນີນກິດຈະການຊື້ - ຂາຍແຮ່ທາດໃນຈຳນວນຫຼາຍຈາກຜູ້ສຳປະທານບໍ່ແຮ່.",
      value: 3,
    },
    {
      label: "ຜູ້ສົ່ງອອກແຮ່ທາດ",
      info: "ການສົ່ງອອກແຮ່ທາດແມ່ນຂະບວນການທີ່ບໍລິສັດຂຸດຄົ້ນບໍແຮ່ນໍາເອົາແຮ່ທາດທີ່ຂຸດຄົ້ນໄດ້ອອກໄປຂາຍຢູ່ພາຍໃນ ແລະ ຕ່າງປະເທດ",
      value: 4,
    },
    {
      label: "ໂຮງງານແປຮູບແຮ່ທາດ",
      info: "ຜູ້ດຳເນີນທຸລະກິດປຸງແຕ່ງແຮ່ທາດທີ່ມີຄວາມສາມາດ ແລະ ພື້ນຖານໂຄງຮ່າງໃນການແຍກ-ສະກັດແຮ່ທາດຕາມທີ່ລະບຸໃນສັນຍາສຳປະທານ.",
      value: 5,
    },
    {
      label: "ຜູ້ຂົນສົ່ງແຮ່ທາດ",
      info: "ຜູ້ດຳເນີນທຸລະກິດຂົນສົ່ງແຮ່ທາດມີລະບົບຂົນສົ່ງທີ່ສາມາດຮອງຮັບການເຄື່ອນຍ້າຍແຮ່ທາດໃນປະລິມານຫຼາຍອອກຈາກບໍ່ແຮ່ສູ່ດ່ານພາສີ ແລະ ສາງພັກແຮ່ທາດທີ່ກຳນົດ.",
      value: 6,
    },
    {
      label: "ຜູ້ປະເມີນຜົນກະທົບທາງສິ່ງແວດລ້ອມ",
      info: "ຜູ້ປະເມິນຜົນກະທົບແຮ່ທາດແມ່ນໃຫ້ບໍລິການຄຳປຶກສາກ່ຽວກັບຜົນກະທົບ ແລະ ຄວາມສ່ຽງທາງດ້ານສິ່ງແວດລ້ອມ.",
      value: 7,
    },
  ];
  // push type
  const handleSelectType = (value: number) => {
    if (selectType.includes(value)) {
      const newSelectType = selectType.filter((item) => item !== value);
      dispatch(setSelectType(newSelectType));
    } else {
      dispatch(setSelectType([...selectType, value]));
    }
  };

  // step 1 component 2: form bank account & company info

  return {
    BANK_LIST,
    BANK_ACCOUNT_TYPES,
    CURRENCY_LIST,
    list_steps,
    list_content,
    loading,
    setLoading,
    nextStep,
    // step 1
    listType,
    selectType,
    handleSelectType,
    // step 2
  };
};

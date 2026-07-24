import UserIcon from "@/assets/icons/menu/UserIcon";
import WorkIcon from "@/assets/icons/menu/WorkIcon";
import AccountIcon from "@/assets/icons/menu/AccountIcon";
import PassIcon from "@/assets/icons/menu/PassIcon";
import React, { createElement } from "react";
import { LocationSearchingOutlined, MapOutlined } from "@mui/icons-material";
interface BackofficeMenuItem {
  name: string;
  icon: React.ReactNode;
  path: string;
}
// ຂໍ້ມູນສ່ວນບຸກຄົນ ແລະ ບໍລິສັດ
export const backofficeUserAndCompanyMenu: BackofficeMenuItem[] = [
  {
    name: "ຂໍ້ມູນສ່ວນຕົວ",
    icon: createElement(UserIcon),
    path: "/profile",
  },
  {
    name: "ຂໍ້ມູນບໍລິສັດ",
    icon: createElement(WorkIcon),
    path: "/company",
  },
  {
    name: "Digital Map",
    icon: createElement(MapOutlined),
    path: "/digitalMap",
  },
  {
    name: "Map Polygon",
    icon: createElement(LocationSearchingOutlined),
    path: "/mapPolygon",
  },
];

export const backofficeSettingMenu: BackofficeMenuItem[] = [
  {
    name: "ບັນຊີ",
    icon: createElement(AccountIcon),
    path: "/account",
  },
  {
    name: "ປ່ຽນລະຫັດຜ່ານ",
    icon: createElement(PassIcon),
    path: "/change-password",
  },
];

interface BackofficeReportMenuItem {
  name: string;
  path: string;
  children: BackofficeMenuItem[];
}

export const backofficeReportMenu: BackofficeReportMenuItem[] = [
  {
    name: "ລາຍງານປະຈຳວັນ",
    path: "/report/daily",
    children: [
      {
        name: "ລາຍງານບໍລິສັດ",
        icon: "",
        path: "/report/daily/company",
      },
      {
        name: "ລາຍງານການຂຸດຄົ້ນ",
        icon: "",
        path: "/report/daily/inspection",
      },
      {
        name: "ລາຍງານການສົ່ງອອກແຮ່ທາດ",
        icon: "",
        path: "/report/daily/export",
      },
    ],
  },
  {
    name: "ລາຍງານປະຈຳເດືອນ",
    path: "/report/monthly",
    children: [
      {
        name: "ລາຍງານບໍລິສັດ",
        icon: "",
        path: "/report/monthly/company",
      },
      {
        name: "ລາຍງານການຂຸດຄົ້ນ",
        icon: "",
        path: "/report/monthly/inspection",
      },
      {
        name: "ລາຍງານການສົ່ງອອກແຮ່ທາດ",
        icon: "",
        path: "/report/monthly/export",
      },
    ],
  },
  {
    name: "ລາຍງານປະຈຳປີ",
    path: "/report/annual",
    children: [
      {
        name: "ລາຍງານບໍລິສັດ",
        icon: "",
        path: "/report/annual/company",
      },
      {
        name: "ລາຍງານການຂຸດຄົ້ນ",
        icon: "",
        path: "/report/annual/inspection",
      },
      {
        name: "ລາຍງານການສົ່ງອອກແຮ່ທາດ",
        icon: "",
        path: "/report/annual/export",
      },
    ],
  },
];

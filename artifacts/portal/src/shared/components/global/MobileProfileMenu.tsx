"use client";
import React from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Avatar, Box, Button, Typography } from "@mui/material";
import {
  ArrowForward,
  LaptopWindowsRounded,
  PersonOutline,
} from "@mui/icons-material";
import { getImage, logout } from "@/shared/hooks/global";
import { DataUser } from "@/shared/types";
import { roleLabel, isCompanyRole } from "@/shared/utils/roleLabel";

interface MobileProfileMenuProps {
  readonly dataUser: DataUser | null;
}

export default function MobileProfileMenu({
  dataUser,
}: MobileProfileMenuProps) {
  const router = useRouter();
  const { t, i18n } = useTranslation();

  const isCompany = isCompanyRole(dataUser?.role);
  const avatarSrc =
    getImage(
      isCompany
        ? dataUser?.company_detail?.logo_company || dataUser?.profile_img || ""
        : dataUser?.profile_img || ""
    ) || "";
  const companyName = dataUser?.company_detail?.company_name || "";
  const displayName = isCompany && companyName
    ? companyName
    : `${dataUser?.first_name_en || "-"} ${dataUser?.last_name_en || "-"}`;

  return (
    <Box className="!flex !flex-col !items-center !justify-center !bg-slate-50/10 !rounded-lg !w-full !p-2">
      {/* Profile Header */}
      <Box className="flex items-center gap-4 pb-4">
        <Avatar
          sx={{
            width: 64,
            height: 64,
            border: "2px solid",
            borderColor: "divider",
          }}
          alt="User Avatar"
          src={avatarSrc}
        />
        <div>
          <Typography variant="h6" className="!mt-3 !font-bold text-white dark:text-slate-100">
            {displayName}
          </Typography>
          <Typography className="!text-sm text-white dark:text-slate-300">
            {roleLabel(dataUser?.role, i18n.language)}
          </Typography>
        </div>
      </Box>

      {/* Section: ຂໍ້ມູນສ່ວນບຸກຄົນ ແລະ ບໍລິສັດ */}
      <Typography className="!text-xs text-white dark:text-slate-300 !px-2 !mb-2">
        {t("ຂໍ້ມູນສ່ວນບຸກຄົນ ແລະ ບໍລິສັດ")}
      </Typography>

      <Button
        fullWidth
        variant="outlined"
        startIcon={<PersonOutline />}
        className="!justify-start text-white dark:text-slate-100 !border-[#DEDDFF] dark:!border-slate-700 !rounded-xl !px-4 !mb-2 !normal-case"
        onClick={() => {
          router.push("/profile");
        }}
        data-testid="profile-menu-personal-info"
      >
        {t("ຂໍ້ມູນສ່ວນຕົວ")}
      </Button>

      {/* Section: ການຈັດການລະບົບ */}
      <Typography className="!text-xs text-white dark:text-slate-300 !px-2 !mb-2">
        {t("ການຈັດການລະບົບ")}
      </Typography>

      <Button
        fullWidth
        variant="contained"
        startIcon={<LaptopWindowsRounded />}
        endIcon={<ArrowForward />}
        className="!justify-between !bg-white dark:!bg-slate-800 !text-[#4F46E5] dark:!text-indigo-400 !rounded-xl !px-4 !mb-4 !normal-case"
        onClick={() => {
          window.location.href = "/?module=overview";
        }}
        data-testid="profile-menu-go-to-website"
      >
        <span className="flex-1 text-left">{t("ໄປທີ່ໜ້າຈັດການລະບົບ")}</span>
      </Button>

      {/* Logout Button */}
      <Button
        fullWidth
        variant="outlined"
        className="text-white dark:text-slate-100 !border-white dark:!border-slate-700 !rounded-xl !py-2 !px-4 !mb-2 !normal-case"
        data-testid="profile-menu-logout"
        onClick={logout}
      >
        {t("ອອກຈາກລະບົບ")}
      </Button>

      {/* Version */}
      <Typography className="!text-center !text-xs !text-[#9E9E9E] !mt-2">
        Version 1.0.0
      </Typography>
    </Box>
  );
}

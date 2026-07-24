"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Avatar, Box, Button, Popover, Typography } from "@mui/material";
import {
  ArrowForward,
  LaptopWindowsRounded,
  LanguageOutlined,
  PersonOutline,
  BusinessOutlined,
  AccountCircleOutlined,
  LockOutlined,
} from "@mui/icons-material";
import { getImage, logout } from "@/shared/hooks/global";
import { DataUser } from "@/shared/types";
import { roleLabel, isCompanyRole } from "@/shared/utils/roleLabel";

interface ProfileMenuPopoverProps {
  readonly dataUser: DataUser | null;
  readonly variant?: "landing" | "backoffice";
}

export default function ProfileMenuPopover({
  dataUser,
  variant = "landing",
}: ProfileMenuPopoverProps) {
  const router = useRouter();
  const { t, i18n } = useTranslation();

  const [profileAnchorEl, setProfileAnchorEl] = useState<HTMLElement | null>(
    null
  );
  const openProfileMenu = Boolean(profileAnchorEl);

  const handleProfileClick = (event: React.MouseEvent<HTMLElement>) => {
    setProfileAnchorEl(event.currentTarget);
  };

  const handleProfileClose = () => {
    setProfileAnchorEl(null);
  };

  const isCompany = isCompanyRole(dataUser?.role);
  const avatarSrc =
    getImage(
      isCompany
        ? dataUser?.company_detail?.logo_company || dataUser?.profile_img || ""
        : dataUser?.profile_img || ""
    ) || "";
  const companyName = dataUser?.company_detail?.company_name || "";

  return (
    <>
      <Box
        className="flex items-center gap-1 md:gap-2 cursor-pointer hover:opacity-80 transition-opacity"
        onClick={handleProfileClick}
        data-testid="profile-menu-trigger"
      >
        {/* avatar */}
        <Avatar
          sx={{
            height: { xs: "36px", lg: "44px" },
            width: { xs: "36px", lg: "44px" },
          }}
          alt="User Avatar"
          src={avatarSrc}
        />
        <div className="hidden lg:flex flex-col">
          <h6 className="text-md text-white lg:text-[#202020] font-bold">
            {isCompany && companyName
              ? companyName
              : `${dataUser?.first_name_en} ${dataUser?.last_name_en}`}
          </h6>
          <p className="text-xs text-white lg:text-[#616161]">
            {roleLabel(dataUser?.role, i18n.language)}
          </p>
        </div>
      </Box>

      {/* Profile Menu Popover */}
      <Popover
        open={openProfileMenu}
        anchorEl={profileAnchorEl}
        onClose={handleProfileClose}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
        slotProps={{
          paper: {
            sx: {
              borderRadius: "16px",
              boxShadow: "0px 4px 20px rgba(0, 0, 0, 0.1)",
              border: "1px solid #DEDDFF",
              width: "320px",
              p: 2,
              mt: 1,
            },
          },
        }}
        data-testid="profile-menu-popover"
      >
        {/* Profile Header */}
        <Box className="flex flex-col items-center py-4">
          <Avatar
            sx={{
              width: 100,
              height: 100,
              border: "3px solid #DEDDFF",
            }}
            alt="User Avatar"
            src={avatarSrc}
          />
          <Typography variant="h6" className="!mt-3 !font-bold !text-[#202020]">
            {isCompany && companyName
              ? companyName
              : `${dataUser?.first_name_en || "-"} ${dataUser?.last_name_en || "-"}`}
          </Typography>
          <Typography className="!text-sm !text-[#616161]">
            {roleLabel(dataUser?.role, i18n.language) || "-"}
          </Typography>
          {isCompany && companyName && (
            <Typography className="!text-xs !text-[#9E9E9E] !mt-0.5">
              {companyName}
            </Typography>
          )}
        </Box>

        {/* Section: ข้อมูลส่วนบุกคน และ บໍລິສັດ */}
        <Typography className="!text-xs !text-[#9E9E9E] !px-2 !mb-2">
          {t("ຂໍ້ມູນສ່ວນບຸກຄົນ ແລະ ບໍລິສັດ")}
        </Typography>

        <Button
          fullWidth
          variant="outlined"
          startIcon={<PersonOutline />}
          className="!justify-start !text-[#4F46E5] !border-[#DEDDFF] !rounded-xl !py-2 !px-4 !mb-2 !normal-case"
          onClick={() => {
            handleProfileClose();
            router.push("/profile");
          }}
          data-testid="profile-menu-personal-info"
        >
          {t("ຂໍ້ມູນສ່ວນຕົວ")}
        </Button>

        {variant === "backoffice" && (
          <Button
            fullWidth
            variant="outlined"
            startIcon={<BusinessOutlined />}
            className="!justify-start !text-[#4F46E5] !border-[#DEDDFF] !rounded-xl !py-2 !px-4 !mb-4 !normal-case"
            onClick={() => {
              handleProfileClose();
              router.push("/company");
            }}
            data-testid="profile-menu-company-info"
          >
            {t("ຂໍ້ມູນບໍລິສັດ")}
          </Button>
        )}

        {/* Section: ການຈັດການລະບົບ */}
        <Typography className="!text-xs !text-[#9E9E9E] !px-2 !mb-2">
          {t("ການຈັດການລະບົບ")}
        </Typography>

        <Button
          fullWidth
          variant="contained"
          startIcon={
            variant === "landing" ? (
              <LaptopWindowsRounded />
            ) : (
              <LanguageOutlined />
            )
          }
          endIcon={<ArrowForward />}
          className="!justify-between !bg-[#4F46E5] !text-white !rounded-xl !py-2 !px-4 !mb-4 !normal-case"
          onClick={() => {
            handleProfileClose();
            if (variant === "landing") {
              window.location.href = "/?module=overview";
            } else {
              router.push("/");
            }
          }}
          data-testid="profile-menu-go-to-website"
        >
          <span className="flex-1 text-left">
            {variant === "landing"
              ? t("ໄປທີ່ໜ້າຈັດການລະບົບ")
              : t("ໄປທີ່ໜ້າເວັບໄຊ໌")}
          </span>
        </Button>

        {variant === "backoffice" && (
          <>
            {/* Section: ຕັ້ງຄ່າ */}
            <Typography className="!text-xs !text-[#9E9E9E] !px-2 !mb-2">
              {t("ຕັ້ງຄ່າ")}
            </Typography>

            <Button
              fullWidth
              variant="outlined"
              startIcon={<AccountCircleOutlined />}
              className="!justify-start !text-[#4F46E5] !border-[#DEDDFF] !rounded-xl !py-2 !px-4 !mb-2 !normal-case"
              onClick={() => {
                handleProfileClose();
                router.push("/account");
              }}
              data-testid="profile-menu-account"
            >
              {t("ບັນຊີ")}
            </Button>

            <Button
              fullWidth
              variant="outlined"
              startIcon={<LockOutlined />}
              className="!justify-start !text-[#4F46E5] !border-[#DEDDFF] !rounded-xl !py-2 !px-4 !mb-4 !normal-case"
              onClick={() => {
                handleProfileClose();
                router.push("/change-password");
              }}
              data-testid="profile-menu-change-password"
            >
              {t("ປ່ຽນລະຫັດຜ່ານ")}
            </Button>
          </>
        )}

        {/* Logout Button */}
        <Button
          fullWidth
          variant="outlined"
          className="!text-[#EF4444] !border-[#EF4444] !rounded-xl !py-2 !px-4 !mb-2 !normal-case"
          data-testid="profile-menu-logout"
          onClick={() => {
            handleProfileClose();
            logout();
          }}
        >
          {t("ອອກຈາກລະບົບ")}
        </Button>

        {/* Version */}
        <Typography className="!text-center !text-xs !text-[#9E9E9E] !mt-2">
          Version 1.0.0
        </Typography>
      </Popover>
    </>
  );
}

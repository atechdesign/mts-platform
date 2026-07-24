"use client";

import React from "react";
import { useAppSelector } from "@/shared/store/index";
import {
  Avatar,
  Box,
  Card,
  CardContent,
  Chip,
  Typography,
} from "@mui/material";
import {
  EmailOutlined,
  PersonOutline,
  PhoneAndroidOutlined,
  BadgeOutlined,
  AdminPanelSettingsOutlined,
} from "@mui/icons-material";
import { getImage } from "@/shared/hooks/global";
import CardAlertVerify from "@/features/dashboard/components/CardAlertVerify";
import { isCompanyRole, roleLabel } from "@/shared/utils/roleLabel";

export default function ProfilePage() {
  const { dataUser } = useAppSelector((state) => state.global);

  // If data is loading or not present handled gracefully
  if (!dataUser) {
    return (
      <section className="bg-[#FAFAFA] min-h-screen py-10">
        <div className="container max-w-screen-2xl mx-auto p-4">
          <Typography className="text-center text-gray-500">
            ກຳລັງໂຫຼດຂໍ້ມູນ...
          </Typography>
        </div>
      </section>
    );
  }

  const isCompanyAccount = isCompanyRole(dataUser.role);
  const companyName = dataUser.company_detail?.company_name || "";
  const personalName =
    `${dataUser.first_name_en || ""} ${dataUser.last_name_en || ""}`.trim() ||
    dataUser.email;
  const displayName = isCompanyAccount
    ? companyName || personalName
    : personalName;
  const avatarSrc =
    getImage(
      isCompanyAccount
        ? dataUser.company_detail?.logo_company || dataUser.profile_img
        : dataUser.profile_img,
    ) || "/static/images/avatar/default.jpg";
  const profileTitle = isCompanyAccount
    ? "ໂປຣໄຟລ໌ບໍລິສັດ"
    : "ໂປຣໄຟລ໌ຜູ້ໃຊ້";
  const sectionTitle = isCompanyAccount
    ? "ຂໍ້ມູນບໍລິສັດ"
    : "ຂໍ້ມູນສ່ວນຕົວ";
  const primaryLabel = isCompanyAccount
    ? "ຊື່ບໍລິສັດ"
    : "ຊື່ ແລະ ນາມສະກຸນ";
  const emailLabel = isCompanyAccount ? "ອີເມວບັນຊີ" : "ອີເມວ";
  const lastInfoLabel = isCompanyAccount
    ? "ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ"
    : "ບໍລິສັດ";
  const lastInfoValue = isCompanyAccount
    ? dataUser.company_detail?.tax_information_number
    : companyName;

  return (
    <section className="pb-10">
      <div className="container max-w-screen-2xl mx-auto p-4">
        <CardAlertVerify />
        <div className="bg-white dark:bg-slate-800 rounded-[12px] p-4 md:p-6 shadow-register">
          <Typography variant="h5" className="font-bold !mb-4 text-[#111827]">
            {profileTitle}
          </Typography>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Column: Avatar & Basic Info */}
            <div className="lg:col-span-3">
              <Card className="!rounded-[16px] !shadow-none !border !border-[#DEDDFF] dark:border-slate-700 h-full">
                <CardContent className="flex flex-col items-center text-center p-6 space-y-4">
                  <Box className="relative">
                    <Avatar
                      src={avatarSrc}
                      alt={displayName}
                      sx={{
                        width: 120,
                        height: 120,
                        border: "4px solid #fff",
                      }}
                      className="shadow-register"
                    />
                    {/* Status Indicator */}
                    <span className="absolute bottom-1 right-1 w-4 h-4 bg-green-500 border-2 border-white rounded-full"></span>
                  </Box>

                  <Box>
                    <Typography
                      variant="h6"
                      className="font-bold text-gray-800"
                    >
                      {displayName}
                    </Typography>
                    <Chip
                      icon={
                        <AdminPanelSettingsOutlined className="!text-sm !text-primary" />
                      }
                      label={roleLabel(dataUser.role)}
                      color="primary"
                      variant="outlined"
                      size="small"
                      className="!mt-2 !rounded-lg !bg-indigo-50 !border-indigo-100 !text-indigo-600 !font-medium"
                    />
                  </Box>
                </CardContent>
              </Card>
            </div>

            {/* Right Column: Detailed Info */}
            <div className="lg:col-span-9">
              <Card className="!rounded-[16px] !shadow-none !border !border-[#DEDDFF] dark:border-slate-700 h-full">
                <CardContent className="p-6">
                  <Typography
                    variant="h6"
                    className="!font-bold text-[#111827] border-b !border-[#DEDDFF] dark:border-slate-700 pb-2 !mb-4"
                  >
                    {sectionTitle}
                  </Typography>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Full Name */}
                    <div>
                      <InfoItem
                        icon={<PersonOutline className="text-primary" />}
                        label={primaryLabel}
                        value={displayName}
                      />
                    </div>

                    {/* Email */}
                    <div>
                      <InfoItem
                        icon={<EmailOutlined className="text-primary" />}
                        label={emailLabel}
                        value={dataUser.email}
                      />
                    </div>

                    {/* Phone */}
                    <div>
                      <InfoItem
                        icon={<PhoneAndroidOutlined className="text-primary" />}
                        label="ເບີໂທລະສັບ"
                        value={dataUser.phone_main}
                      />
                    </div>
                    {/* Company Name */}
                    <div>
                      <InfoItem
                        icon={<BadgeOutlined className="text-primary" />}
                        label={lastInfoLabel}
                        value={lastInfoValue}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Helper Component for Info Items
function InfoItem({
  icon,
  label,
  value,
}: Readonly<{
  icon: React.ReactNode;
  label: string;
  value?: string | null;
}>) {
  return (
    <Box className="flex items-start gap-4 p-4 rounded-xl hover:bg-gray-50 transition-colors shadow-register hover:border-gray-100">
      <div className="p-2.5 bg-white dark:bg-slate-800 rounded-lg border border-gray-100 shadow-sm text-gray-500">
        {icon}
      </div>
      <Box>
        <Typography variant="caption" className="text-gray-500 block mb-1">
          {label}
        </Typography>
        <Typography
          variant="body1"
          className="font-medium text-gray-900 break-all"
        >
          {value || "-"}
        </Typography>
      </Box>
    </Box>
  );
}

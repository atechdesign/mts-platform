"use client";

import React from "react";
import Link from "next/link";
import { useAppSelector } from "@/shared/store/index";
import {
  Box,
  Button,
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
  VerifiedUserOutlined,
  LockResetOutlined,
} from "@mui/icons-material";

/**
 * Account settings page. Reads the already-loaded user from the global store
 * (the same `dataUser` the profile page + navbar use, sourced from
 * GET /api/v1/auth/profile) — no extra fetch needed. Was previously a
 * ComingSoon placeholder.
 */
export default function AccountPage() {
  const { dataUser } = useAppSelector((state) => state.global);

  if (!dataUser) {
    return (
      <section className="pb-10">
        <div className="container max-w-screen-2xl mx-auto p-4">
          <Typography className="text-center text-gray-500">
            ກຳລັງໂຫຼດຂໍ້ມູນ...
          </Typography>
        </div>
      </section>
    );
  }

  const verifyStatus = dataUser.company_verification_status || "";
  const verifyLabel =
    verifyStatus === "approved"
      ? "ຢືນຢັນແລ້ວ · Verified"
      : verifyStatus === "rejected"
        ? "ຖືກປະຕິເສດ · Rejected"
        : verifyStatus
          ? "ລໍຖ້າການຢືນຢັນ · Pending"
          : "—";

  return (
    <section className="pb-10">
      <div className="container max-w-screen-2xl mx-auto p-4">
        <div className="bg-white dark:bg-slate-800 rounded-[12px] p-4 md:p-6 shadow-register">
          <Typography variant="h5" className="font-bold !mb-1 text-[#111827]">
            ການຕັ້ງຄ່າบัญชี
          </Typography>
          <Typography className="!mb-4 text-gray-500">Account settings</Typography>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Account info */}
            <div className="lg:col-span-8">
              <Card className="!rounded-[16px] !shadow-none !border !border-[#DEDDFF] dark:border-slate-700 h-full">
                <CardContent className="p-6">
                  <Typography
                    variant="h6"
                    className="!font-bold text-[#111827] border-b !border-[#DEDDFF] dark:border-slate-700 pb-2 !mb-4"
                  >
                    ຂໍ້ມູນບັນຊີ
                  </Typography>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <InfoItem
                      icon={<PersonOutline className="text-primary" />}
                      label="ຊື່ ແລະ ນາມສະກຸນ"
                      value={`${dataUser.first_name_en ?? ""} ${dataUser.last_name_en ?? ""}`.trim()}
                    />
                    <InfoItem
                      icon={<EmailOutlined className="text-primary" />}
                      label="ອີເມວ"
                      value={dataUser.email}
                    />
                    <InfoItem
                      icon={<PhoneAndroidOutlined className="text-primary" />}
                      label="ເບີໂທລະສັບ"
                      value={dataUser.phone_main}
                    />
                    <InfoItem
                      icon={<BadgeOutlined className="text-primary" />}
                      label="ບໍລິສັດ"
                      value={dataUser?.company_detail?.company_name}
                    />
                    <InfoItem
                      icon={<AdminPanelSettingsOutlined className="text-primary" />}
                      label="ສິດທິ (Role)"
                      value={dataUser.role}
                    />
                    <InfoItem
                      icon={<VerifiedUserOutlined className="text-primary" />}
                      label="ສະຖານະການຢືນຢັນທຸລະກິດ"
                      value={verifyLabel}
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Security */}
            <div className="lg:col-span-4">
              <Card className="!rounded-[16px] !shadow-none !border !border-[#DEDDFF] dark:border-slate-700 h-full">
                <CardContent className="p-6 flex flex-col gap-4">
                  <Typography
                    variant="h6"
                    className="!font-bold text-[#111827] border-b !border-[#DEDDFF] dark:border-slate-700 pb-2"
                  >
                    ຄວາມປອດໄພ · Security
                  </Typography>
                  <Box className="flex items-center gap-2">
                    <Chip
                      label={verifyLabel}
                      color={verifyStatus === "approved" ? "success" : "default"}
                      variant="outlined"
                      size="small"
                      className="!rounded-lg"
                    />
                  </Box>
                  <Link href="/change-password" className="mt-auto">
                    <Button
                      variant="contained"
                      fullWidth
                      startIcon={<LockResetOutlined />}
                      style={{ borderRadius: 8, height: 46 }}
                      disableElevation
                    >
                      ປ່ຽນລະຫັດຜ່ານ · Change password
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function InfoItem({
  icon,
  label,
  value,
}: Readonly<{
  icon: React.ReactNode;
  label: string;
  value?: string;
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

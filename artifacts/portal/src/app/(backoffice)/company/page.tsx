"use client";

import React, { useEffect, useState } from "react";
import { Box, Typography, Tabs, Tab, Stack, Chip } from "@mui/material";
import Image from "next/image"; // Using existing logo as placeholder
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import LanguageOutlinedIcon from "@mui/icons-material/LanguageOutlined";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";

// components
import CompanyMain from "@/features/company/components/tabCompany/CompanyMain";
import ConcessionMain from "@/features/company/components/tabConcession/ConcessionMain";
import LicenseMain from "@/features/company/components/tabLicense/LicenseInfo";
import HeavyMachineryInfo from "@/features/company/components/tabHeavyMachineryInfo/HeavyMachineryInfo";
import Equipment from "@/features/company/components/tabEquipment/Equipment";
import LaborUtilization from "@/features/company/components/tabLaborutilization/LaborUtilization";
import { useCompanyInfo } from "@/features/company/hook/useCompanyInfo";

// Tab Panel Component
interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel({
  children,
  value,
  index,
  ...other
}: Readonly<TabPanelProps>) {
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`company-tabpanel-${index}`}
      aria-labelledby={`company-tab-${index}`}
      {...other}
    >
      {value === index && <Box className="p-6">{children}</Box>}
    </div>
  );
}

import { useAppSelector } from "@/shared/store/index";
import { getColorStatus, getImage, getTextStatus } from "@/shared/hooks/global";
import CardAlertVerify from "@/features/dashboard/components/CardAlertVerify";
import ApprovalStatusPanel from "@/features/companyVerify/components/ApprovalStatusPanel";

export default function CompanyPage() {
  const [tabValue, setTabValue] = useState(0);
  const { dataUser } = useAppSelector((state) => state.global);
  const { companyData, getCompanyData } = useCompanyInfo();

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const tabLabels = [
    "ຂໍ້ມູນບໍລິສັດ",
    "ຂໍ້ມູນໂຄງການສຳປະທານ",
    "ເອກະສານສັນຍາ ແລະ ໃບອະນຸຍາດ",
    "ຂໍ້ມູນເຄື່ອງຈັກ",
    "ຂໍ້ມູນອຸປະກອນພາຍໃນໂຄງການ",
    "ແຜນການໃຊ້ງານແຮງງານ",
  ];
  useEffect(() => {
    getCompanyData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section>
      <div className="container max-w-screen-2xl mx-auto">
        <Box className="bg-white dark:bg-slate-800 shadow-sm p-4 pb-0 border-b border-[#DEDDFF] dark:border-slate-700">
          {/* Breadcrumbs */}
          <Stack
            direction="row"
            alignItems="center"
            spacing={1}
            className="mb-4 text-[#616161] dark:text-slate-300"
          >
            <Typography className="text-sm cursor-pointer hover:underline text-[#4F46E5]">
              ໜ້າຫຼັກ
            </Typography>
            <NavigateNextIcon fontSize="small" />
            <Typography className="text-sm">{tabLabels[tabValue]}</Typography>
          </Stack>

          {/* Main Header Card */}
          <Box className="overflow-hidden">
            <Box className="p-6 pb-0">
              <Stack
                direction={{ xs: "column", md: "row" }}
                spacing={3}
                alignItems="flex-start"
                justifyContent="space-between"
              >
                <Stack direction="row" spacing={3} alignItems="flex-start">
                  {/* Logo */}
                  <Box className="relative w-24 h-24 md:w-32 md:h-32 flex-shrink-0">
                    <Image
                      src={
                        getImage(
                          dataUser?.company_detail?.logo_company || "",
                        ) || ""
                      }
                      alt="Company Logo"
                      fill
                      className="object-contain"
                    />
                  </Box>

                  {/* Company Info */}
                  <Stack spacing={1}>
                    <Typography
                      variant="h5"
                      className="font-bold text-[#111827] text-xl md:text-2xl"
                    >
                      {dataUser?.company_detail?.company_name || "-"}
                    </Typography>
                    <Typography className="text-[#6B7280] text-sm md:text-base">
                      {dataUser?.company_detail?.company_name || "-"}
                    </Typography>

                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      spacing={{ xs: 1, sm: 3 }}
                      className="pt-2 text-[#4B5563]"
                    >
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <PhoneOutlinedIcon
                          fontSize="small"
                          className="text-[#4F46E5]"
                        />
                        <Typography className="text-sm">
                          {dataUser?.company_detail?.phone_of_business || "-"}
                        </Typography>
                      </Stack>
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <EmailOutlinedIcon
                          fontSize="small"
                          className="text-[#4F46E5]"
                        />
                        <Typography className="text-sm">
                          {dataUser?.company_detail?.email_of_business || "-"}
                        </Typography>
                      </Stack>
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <LanguageOutlinedIcon
                          fontSize="small"
                          className="text-[#4F46E5]"
                        />
                        <Typography className="text-sm">
                          {companyData?.company_verification?.step2?.website ||
                            "-"}
                        </Typography>
                      </Stack>
                    </Stack>
                  </Stack>
                </Stack>

                {/* Status Badge */}
                <Box className="mt-4 md:mt-0 text-end w-full md:w-auto">
                  <Chip
                    label={getTextStatus(
                      companyData?.company_verification?.status || "",
                    )}
                    className={`!font-medium !rounded-lg ${getColorStatus(
                      companyData?.company_verification?.status || "",
                    )}`}
                    sx={{
                      height: "32px",
                      "& .MuiChip-label": {
                        paddingLeft: "8px",
                        paddingRight: "8px",
                      },
                    }}
                  />
                </Box>
              </Stack>
            </Box>

            <CardAlertVerify />

            {/* Per-section approval status with rejection alerts + resubmit */}
            <Box className="mt-4">
              <ApprovalStatusPanel />
            </Box>

            {/* Tabs */}
            <Box className="mt-4">
              <Tabs
                value={tabValue}
                onChange={handleTabChange}
                variant="scrollable"
                scrollButtons="auto"
                aria-label="company tabs"
                sx={{
                  "& .MuiTab-root": {
                    textTransform: "none",
                    fontSize: "14px",
                    fontWeight: 400,
                    color: "#6B7280",
                    minHeight: "48px",
                    padding: "12px 24px",
                  },
                  "& .Mui-selected": {
                    color: "#4F46E5",
                    fontWeight: 500,
                  },
                  "& .MuiTabs-indicator": {
                    backgroundColor: "#4F46E5",
                    height: "3px",
                  },
                }}
              >
                {tabLabels.map((label) => (
                  <Tab key={label} label={label} />
                ))}
              </Tabs>
            </Box>
          </Box>
        </Box>

        {/* Tab Content */}
        <Box className="mt-4">
          <TabPanel value={tabValue} index={0}>
            <CompanyMain />
          </TabPanel>
          <TabPanel value={tabValue} index={1}>
            <ConcessionMain />
          </TabPanel>
          <TabPanel value={tabValue} index={2}>
            <LicenseMain />
          </TabPanel>
          <TabPanel value={tabValue} index={3}>
            <HeavyMachineryInfo />
          </TabPanel>
          <TabPanel value={tabValue} index={4}>
            <Equipment />
          </TabPanel>
          <TabPanel value={tabValue} index={5}>
            <LaborUtilization />
          </TabPanel>
        </Box>
      </div>
    </section>
  );
}

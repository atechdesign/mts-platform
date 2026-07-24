"use client";

import { Button } from "@mui/material";
import { HomeOutlined, SearchOff } from "@mui/icons-material";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";

export default function NotFound() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F8FAFF] via-white to-[#F1F0FFFC] flex items-center justify-center p-4">
      <div className="max-w-2xl w-full text-center">
        {/* 404 Illustration */}
        <div className="relative mb-8">
          <div className="absolute inset-0 flex items-center justify-center opacity-10">
            <SearchOff className="!text-[300px] text-primary" />
          </div>
          <div className="relative">
            <h1 className="text-[120px] md:text-[180px] font-bold text-primary leading-none">
              404
            </h1>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-32 h-32 md:w-40 md:h-40 bg-primary/10 rounded-full animate-pulse" />
            </div>
          </div>
        </div>

        {/* Error Message */}
        <div className="mb-8 space-y-3">
          <h2 className="text-2xl md:text-3xl font-bold text-gray-800">
            {t("ບໍ່ພົບໜ້າທີ່ທ່ານຊອກຫາ")}
          </h2>
          <p className="text-gray-600 text-sm md:text-base max-w-md mx-auto">
            {t(
              "ຂໍອະໄພ, ໜ້າທີ່ທ່ານພະຍາຍາມເຂົ້າເຖິງບໍ່ມີຢູ່ ຫຼື ອາດຈະຖືກຍ້າຍໄປແລ້ວ"
            )}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <Button
            variant="contained"
            color="primary"
            size="large"
            disableElevation
            className="!rounded-lg !px-8"
            startIcon={<HomeOutlined />}
            onClick={() => router.push("/")}
          >
            {t("ກັບໄປໜ້າຫຼັກ")}
          </Button>
          <Button
            variant="outlined"
            size="large"
            className="!rounded-lg !px-8 !border-primary !text-primary"
            onClick={() => router.back()}
          >
            {t("ກັບໄປໜ້າທີ່ແລ້ວ")}
          </Button>
        </div>
      </div>
    </div>
  );
}

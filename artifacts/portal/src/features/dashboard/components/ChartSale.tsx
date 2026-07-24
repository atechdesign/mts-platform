"use client";
import InputSelect from "@/shared/components/global/InputSelect";
import React, { useEffect } from "react";
import { useDaeshboard } from "../hook/useDashboard";
import dynamic from "next/dynamic";
import { useTranslation } from "react-i18next";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });
import { NorthEastRounded } from "@mui/icons-material";
export default function ChatSale() {
  const { t } = useTranslation();
  const {
    saleYear,
    setSaleYear,
    listYear,
    getListYear,
    serieSale,
    chartOptionSale,
  } = useDaeshboard();
  useEffect(() => {
    getListYear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mt-6 bg-white p-4 md:p-6 rounded-lg shadow border border-[#E5E6EA] overflow-hidden">
      <div className="flex justify-between items-center gap-2 mb-4">
        <div className="flex gap-2">
          <h4 className="font-bold text-sm md:text-lg">
            {t("ຍອດຂາຍທັງໝົດ")} (USD)
          </h4>
          <NorthEastRounded className="!text-primary !text-lg !hidden md:!inline-block" />
        </div>
        <div className="w-[150px]">
          <InputSelect
            items={listYear}
            value={saleYear}
            onChange={(value) => setSaleYear(value as string)}
            placeholder="Year to Date"
            data-testid="select-year-sale"
          />
        </div>
      </div>
      <div className="w-full">
        <div className="text-xs flex items-center gap-2">
          <div className="h-4 w-4 bg-primary"></div>
          <p className="text-[#0C0D19]">{t("ຍອດຂາຍທັງໝົດ")}</p>
        </div>
        <Chart
          type="area"
          options={chartOptionSale}
          series={serieSale}
          height={320}
          width="100%"
        />
      </div>
    </div>
  );
}

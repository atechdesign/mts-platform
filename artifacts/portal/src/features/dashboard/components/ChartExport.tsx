"use client";

import InputSelect from "@/shared/components/global/InputSelect";
import { useDaeshboard } from "../hook/useDashboard";
import { useEffect } from "react";
import dynamic from "next/dynamic";
import { useTranslation } from "react-i18next";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function ChatExport() {
  const { t } = useTranslation();
  const {
    exportYear,
    setExportYear,
    listYear,
    getListYear,
    seriesExport,
    chartOptionsExport,
  } = useDaeshboard();
  useEffect(() => {
    getListYear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="mt-6 bg-white p-4 md:p-6 rounded-lg shadow border border-[#E5E6EA]">
      <div className="flex justify-between items-center gap-2 mb-4">
        <h4 className="font-bold text-sm md:text-lg">
          {t("ຍອດສົ່ງອກກ ແລະ ຍອກຂາຍພາຍໃນ")} (USD)
        </h4>
        <div className="w-[150px]">
          <InputSelect
            items={listYear}
            value={exportYear}
            onChange={(value) => setExportYear(value as string)}
            placeholder="Year to Date"
            data-testid="select-year-export"
          />
        </div>
      </div>
      <div>
        <div className="flex items-center gap-6">
          <div className="text-xs flex items-center gap-2">
            <div className="h-4 w-4 bg-primary"></div>
            <p className="text-[#0C0D19]">{t("ສົ່ງອອກ")}</p>
          </div>
          <div className="text-xs flex items-center gap-2">
            <div className="h-4 w-4 bg-[#007AFF]"></div>
            <p className="text-[#0C0D19]">{t("ຂາຍໃນປະເທດ")}</p>
          </div>
        </div>
        <Chart
          type="bar"
          options={chartOptionsExport}
          series={seriesExport}
          height={320}
          width="100%"
        />
      </div>
    </div>
  );
}

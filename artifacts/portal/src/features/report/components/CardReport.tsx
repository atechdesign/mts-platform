"use client";

import { CardReportCustom } from "@/shared/types/report/custom/reportCustom";
import { Chip } from "@mui/material";

export default function CardReport({
  title,
  icon,
  count,
  className,
}: Readonly<CardReportCustom>) {
  return (
    <div>
      <div className="border border-[#DEDDFF] rounded-xl p-3 bg-white hover:translate-y-[-5px] transition-all duration-300 ease-in-out">
        <div className="flex justify-between items-center mb-2">
          {/* <p className="text-[#616161] text-sm md:text-md">{title}</p> */}
          <Chip label={title} className={`${className} !rounded-xl !text-xs`} />
          <div
            className={`rounded-xl flex justify-center items-center h-8 w-8 md:h-10 md:w-10 ${className}`}
          >
            {icon}
          </div>
        </div>
        <div
          className={`rounded-xl flex justify-center items-center h-8 w-8 md:h-10 md:w-10 text-md md:text-lg font-bold ${className}`}
        >
          {count?.toLocaleString()}
        </div>
      </div>
    </div>
  );
}

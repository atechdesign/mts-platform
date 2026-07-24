"use client";

import { formatDateV3 } from "@/shared/hooks/global";
import { CalendarTodayRounded } from "@mui/icons-material";

// icon
import saleIcon from "@/assets/icons/dashboard/sale.svg";
import exportIcon from "@/assets/icons/dashboard/export.svg";
import domesticIcon from "@/assets/icons/dashboard/domestic.svg";
import Image from "next/image";
import { useTranslation } from "react-i18next";
interface CardTodayProps {
  index: number;
  label: string;
  totalUsd?: number;
  totalLak?: number;
}
export default function CardToday(props: Readonly<CardTodayProps>) {
  const { t } = useTranslation();
  const { index, label, totalUsd, totalLak } = props;

  const getCardStyle = (idx: number) => {
    switch (idx) {
      case 1:
        return "border-[#7367F0] bg-gradient-to-b from-[#C4C1FF] to-[#4F46E5]";
      case 2:
        return "border-[#62B2FF] bg-gradient-to-b from-[#B2D9FF] to-[#0078E9]";
      default:
        return "border-[#FFC192] bg-gradient-to-b from-[#FFDBC0] to-[#FE8F3B]";
    }
  };

  const getIcon = (idx: number) => {
    switch (idx) {
      case 1:
        return saleIcon;
      case 2:
        return exportIcon;
      default:
        return domesticIcon;
    }
  };

  return (
    <div>
      <div
        className={`relative w-full p-6 rounded-lg border-b-4 flex justify-between text-white shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden group
            ${getCardStyle(index)}`}
      >
        <div>
          <h6 className="!font-bold text-lg">{label}</h6>
          <h4 className="!font-bold text-2xl my-2">
            ${totalUsd?.toLocaleString() || 0}
          </h4>
          <h6 className="text-lg">LAK : {totalLak?.toLocaleString() || 0}</h6>
        </div>
        <div>
          {index === 1 && (
            <p className="text-sm mb-1">
              <CalendarTodayRounded className="!text-sm" /> {t("ອັບເດດລ່າສຸດ")}
            </p>
          )}
          <p className="text-sm">{formatDateV3(new Date())}</p>
        </div>
        <div className="absolute right-3 bottom-0">
          <Image
            src={getIcon(index)}
            alt={`icon-${label}`}
            width={144}
            height={144}
            className="!h-36 !w-36 transition-transform duration-300 ease-in-out group-hover:scale-110"
            priority={index === 1} // Add priority for LCP image (sale icon)
          />
        </div>
      </div>
    </div>
  );
}

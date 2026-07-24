"use client";

import CardAlertVerify from "@/features/dashboard/components/CardAlertVerify";
import CardToday from "@/features/dashboard/components/CardToday";
import ChartExport from "@/features/dashboard/components/ChartExport";
import ChartSale from "@/features/dashboard/components/ChartSale";
import {
  DashboardProvider,
  useDaeshboard,
} from "@/features/dashboard/hook/useDashboard";
import { useTranslation } from "react-i18next";

export default function Dashboard() {
  // Provider fetches /api/v1/companies/me/dashboard once; the cards + both
  // charts below read the shared result.
  return (
    <DashboardProvider>
      <DashboardContent />
    </DashboardProvider>
  );
}

function DashboardContent() {
  const { t } = useTranslation();
  const { listCardToday } = useDaeshboard();
  return (
    <section>
      <div className="container max-w-screen-2xl mx-auto px-4 my-3 overflow-hidden">
        <p className="text-md text-[#616161] dark:text-slate-300">{t("ພາບລວມ")}</p>
        <h4 className="text-[#202020] dark:text-slate-100 text-lg font-bold mb-4">
          {t("ພາບລວມຂອງລະບົບ")}
        </h4>
        <CardAlertVerify />
        <h2 className="text-2xl font-bold text-[#171717] my-4">
          {t("ສະຫຼຸບວັນນີ້")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {listCardToday.map((item, index) => (
            <div key={item.label}>
              <CardToday
                index={index + 1}
                label={item.label}
                totalUsd={item.totalUsd}
                totalLak={item.totalLak}
              />
            </div>
          ))}
        </div>
        <ChartSale />
        <ChartExport />
      </div>
    </section>
  );
}

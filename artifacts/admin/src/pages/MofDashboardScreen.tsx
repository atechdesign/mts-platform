import { AlertNotificationSection } from "./sections/AlertNotificationSection";
import { EfficiencyRankingSection } from "./sections/EfficiencyRankingSection";
import { HeaderSection } from "./sections/HeaderSection";
import { MainContentSection } from "./sections/MainContentSection";
import { MainDashboardWrapperSection } from "./sections/MainDashboardWrapperSection";
import { MineralRevenueBreakdownSection } from "./sections/MineralRevenueBreakdownSection";

import { RevenueByMineralTypeSection } from "./sections/RevenueByMineralTypeSection";
import { RevenueSummarySection } from "./sections/RevenueSummarySection";

import { RiskAssessmentSection } from "./sections/RiskAssessmentSection";
import { RiskAssessmentWrapperSection } from "./sections/RiskAssessmentWrapperSection";
import { ProvinceRevenueMapSection } from "./sections/ProvinceRevenueMapSection";
import { DebtTrackingSection } from "./sections/DebtTrackingSection";

export const MofDashboardScreen = (): JSX.Element => {
  return (
    <div className="pt-[64px] bg-[#f8faff] dark:bg-[#0f111a]">
      <HeaderSection />
      <main className="flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="flex flex-col gap-4 sm:gap-6 p-3 sm:p-6 pt-[4px] pb-[4px]">
          <AlertNotificationSection />
          <ProvinceRevenueMapSection />
          <MainDashboardWrapperSection />
          <RevenueSummarySection />
          <EfficiencyRankingSection />
          <MineralRevenueBreakdownSection />
          <MainContentSection />
          <RiskAssessmentSection />
          <RiskAssessmentWrapperSection />
          <DebtTrackingSection />
          <RevenueByMineralTypeSection />
        </div>
      </main>
    </div>
  );
};

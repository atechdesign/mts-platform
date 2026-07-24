import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useLanguage } from "@/lib/useLanguage";
import translations, { t } from "@/lib/translations";

export const MainDashboardWrapperSection = (): JSX.Element => {
  const { language } = useLanguage();
  const d = translations.dashboard;

  const metricCards = [
    {
      icon: "/figmaAssets/overlay.svg",
      percentage: "+5.2%",
      percentageColor: "text-emerald-600",
      label: t(d.totalRevenueTarget, language),
      value: "$12.2M",
      bgColor: "bg-white dark:bg-[#1a1d2e]",
      borderColor: "border-slate-200 dark:border-[#2d3348]",
    },
    {
      icon: "/figmaAssets/background-2.svg",
      percentage: "-2.1%",
      percentageColor: "text-red-500",
      label: t(d.revenueCollected, language),
      value: "$8.5M",
      additionalValue: "70%",
      additionalValueColor: "text-[#403aac]",
      bgColor: "bg-white dark:bg-[#1a1d2e]",
      borderColor: "border-slate-200 dark:border-[#2d3348]",
    },
    {
      icon: "/figmaAssets/background.svg",
      percentage: "+1.5%",
      percentageColor: "text-emerald-600",
      label: t(d.outstandingBalance, language),
      value: "$3.7M",
      bgColor: "bg-white dark:bg-[#1a1d2e]",
      borderColor: "border-slate-200 dark:border-[#2d3348]",
    },
    {
      isUrgent: true,
      label: t(d.overdueBalance, language),
      value: "$1.2M",
      bgColor: "bg-mtsprimaryprimary-02",
      borderColor: "border-[#403aac]",
      hasButton: true,
    },
  ];

  const collectionStats = [
    {
      label: language === "lo" ? "ການເກັບມື້ນີ້" : "Today's Collections",
      value: "$142,000",
    },
    {
      label: language === "lo" ? "ສະເລ່ຍລາຍອາທິດ" : "Average Weekly",
      value: "$890,000",
    },
    {
      label: language === "lo" ? "ອັດຕາຄວາມສຳເລັດ" : "Success Rate",
      value: "92%",
      valueColor: "text-emerald-600",
    },
  ];

  return (
    <div className="flex flex-col items-start gap-3 relative self-stretch w-full flex-[0_0_auto]">
      <div className="flex items-start justify-center gap-6 relative self-stretch w-full flex-[0_0_auto]">
        {metricCards.map((card, index) => (
          <Card
            key={index}
            className={`relative flex-1 self-stretch grow ${card.bgColor} rounded-xl border border-solid ${card.borderColor} ${
              card.isUrgent
                ? "shadow-[0px_4px_6px_-4px_#0000001a,0px_10px_15px_-3px_#0000001a] overflow-hidden"
                : "shadow-[0px_1px_2px_#0000000d]"
            }`}
          >
            <CardContent className="p-0 relative h-full min-h-[180px]">
              {card.isUrgent ? (
                <>
                  <div className="flex w-[calc(100%_-_50px)] items-center absolute top-[25px] left-[25px]">
                    <Badge className="bg-[#ffffff33] text-white hover:bg-[#ffffff33] font-normal text-[10px] tracking-[1.00px] leading-[15px]">
                      URGENT
                    </Badge>
                  </div>

                  <div className="flex flex-col w-[calc(100%_-_50px)] items-start absolute top-16 left-[25px]">
                    <div className="relative flex items-center h-5 font-normal text-[#ffffffcc] text-sm tracking-[0] leading-5 whitespace-nowrap">
                      {card.label}
                    </div>
                  </div>

                  <div className="flex w-[calc(100%_-_50px)] items-baseline absolute top-[88px] left-[25px]">
                    <div className="relative flex items-center h-8 font-semibold text-white text-2xl tracking-[0] leading-8 whitespace-nowrap">
                      {card.value}
                    </div>
                  </div>

                  <Button
                    variant="secondary"
                    className="w-[calc(100%_-_50px)] absolute top-[136px] left-[25px] bg-white dark:bg-[#1a1d2e] hover:bg-white dark:bg-[#1a1d2e] text-[#403aac] font-extralight text-xs h-auto py-2"
                  >
                    View Details
                  </Button>

                  <img
                    className="absolute top-px right-px w-[42px] h-[77px]"
                    alt="Decorative"
                    src="/figmaAssets/decorative-background-pattern.svg"
                  />
                </>
              ) : (
                <>
                  <div className="flex w-[calc(100%_-_50px)] items-center justify-between absolute top-[25px] left-[25px]">
                    <img
                      className="relative flex-[0_0_auto]"
                      alt="Icon"
                      src={card.icon}
                    />

                    <div
                      className={`relative flex items-center justify-end h-[15px] font-medium ${card.percentageColor} text-[17px] text-right tracking-[0] leading-5 whitespace-nowrap`}
                    >
                      {card.percentage}
                    </div>
                  </div>

                  <div className="flex flex-col w-[calc(100%_-_50px)] items-start absolute top-[81px] left-[25px]">
                    <div className="relative flex items-center h-5 font-normal text-slate-500 text-sm tracking-[0] leading-5 whitespace-nowrap">
                      {card.label}
                    </div>
                  </div>

                  <div className="flex w-[calc(100%_-_50px)] items-baseline gap-2.5 absolute top-[105px] left-[25px]">
                    <div className="relative flex items-center h-8 font-semibold text-slate-900 dark:text-white text-2xl tracking-[0] leading-8 whitespace-nowrap">
                      {card.value}
                    </div>

                    {card.additionalValue && (
                      <div
                        className={`relative justify-end h-7 font-semibold ${card.additionalValueColor} text-lg text-right leading-7 whitespace-nowrap flex items-center tracking-[0]`}
                      >
                        {card.additionalValue}
                      </div>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex items-start justify-center gap-6 relative self-stretch w-full flex-[0_0_auto]">
        <Card className="flex-1 self-stretch grow bg-white dark:bg-[#1a1d2e] rounded-xl border border-solid border-slate-200 dark:border-[#2d3348] shadow-none dark:bg-[#1a1d2e]">
          <CardContent className="flex flex-col items-start gap-8 p-8">
            <div className="flex items-center justify-between relative self-stretch w-full flex-[0_0_auto]">
              <div className="inline-flex flex-col items-start gap-1 relative flex-[0_0_auto]">
                <div className="relative self-stretch flex-[0_0_auto] flex flex-col items-start w-full">
                  <h2 className="relative flex items-center h-7 font-semibold text-slate-900 dark:text-white text-xl tracking-[0] leading-7 whitespace-nowrap">
                    {t(d.collectionEfficiencyTitle, language)}
                  </h2>
                </div>

                <div className="flex flex-col items-start relative self-stretch w-full flex-[0_0_auto]">
                  <p className="h-5 font-normal text-sm tracking-[0] leading-5 relative flex items-center text-slate-500 whitespace-nowrap">
                    Collection Efficiency Performance Tracker
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-4 relative flex-[0_0_auto]">
                <div className="inline-flex flex-col items-start relative flex-[0_0_auto]">
                  <div className="flex flex-col items-end relative self-stretch w-full flex-[0_0_auto]">
                    <span className="relative flex items-center justify-end h-[15px] font-normal text-slate-400 text-[10px] text-right tracking-[0.50px] leading-[15px] whitespace-nowrap">
                      TARGET
                    </span>
                  </div>

                  <div className="flex flex-col items-end relative self-stretch w-full flex-[0_0_auto]">
                    <span className="relative justify-end h-7 font-semibold text-slate-700 text-lg text-right leading-7 whitespace-nowrap flex items-center tracking-[0]">
                      85%
                    </span>
                  </div>
                </div>

                <div className="relative w-px h-10 bg-slate-200" />

                <div className="inline-flex flex-col items-start relative flex-[0_0_auto]">
                  <div className="flex flex-col items-end relative self-stretch w-full flex-[0_0_auto]">
                    <span className="relative flex items-center justify-end h-[15px] font-normal text-slate-400 text-[10px] text-right tracking-[0.50px] leading-[15px] whitespace-nowrap">
                      CURRENT
                    </span>
                  </div>

                  <div className="flex flex-col items-end relative self-stretch w-full flex-[0_0_auto]">
                    <span className="relative justify-end h-7 font-semibold text-[#403aac] text-lg text-right leading-7 whitespace-nowrap flex items-center tracking-[0]">
                      70%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-start gap-6 relative self-stretch w-full flex-[0_0_auto]">
              <div className="flex flex-col items-start gap-2 pt-1 pb-0 px-0 relative self-stretch w-full flex-[0_0_auto]">
                <div className="flex items-center justify-between relative self-stretch w-full flex-[0_0_auto]">
                  <Badge className="bg-[#403aac1a] hover:bg-[#403aac1a] text-[#403aac] font-medium text-xs rounded-full">
                    IN PROGRESS
                  </Badge>

                  <span className="relative flex items-center justify-end h-4 font-medium text-[#403aac] text-xs text-right tracking-[0] leading-4 whitespace-nowrap">
                    70% Completed
                  </span>
                </div>

                <Progress
                  value={70}
                  className="h-3 bg-slate-100 [&>div]:bg-[#403aac]"
                />

                <div className="relative self-stretch w-full h-4">
                  <div className="flex-col w-[6.12%] items-start top-[-49px] left-[85.87%] flex relative">
                    <div className="flex flex-col items-center relative self-stretch w-full flex-[0_0_auto]">
                      <div className="inline-flex flex-col items-start pt-0 pb-1 px-0 relative flex-[0_0_auto]">
                        <div className="inline-flex flex-col items-start px-1.5 py-0.5 relative flex-[0_0_auto] bg-slate-900 rounded-sm">
                          <span className="items-center h-[15px] font-thin text-white text-[10px] tracking-[0] leading-[15px] whitespace-nowrap flex relative">
                            Target
                          </span>
                        </div>
                      </div>

                      <div className="relative w-0.5 h-6 bg-slate-400 border-l-2 [border-left-style:dashed] border" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-start justify-center gap-4 pt-4 pb-0 px-0 relative self-stretch w-full flex-[0_0_auto] border-t [border-top-style:solid] border-slate-100 dark:border-[#2d3348]">
                {collectionStats.map((stat, index) => (
                  <Card
                    key={index}
                    className="flex-1 grow bg-slate-50 dark:bg-[#0f111a] rounded-lg border-0 shadow-none bg-white dark:bg-[#1a1d2e]"
                  >
                    <CardContent className="flex flex-col items-start gap-1 p-3">
                      <span className="relative flex items-center self-stretch font-normal text-slate-500 text-xs tracking-[0] leading-4">
                        {stat.label}
                      </span>

                      <span
                        className={`relative flex items-center self-stretch font-semibold ${
                          stat.valueColor || "text-slate-900 dark:text-white"
                        } text-lg tracking-[0] leading-7`}
                      >
                        {stat.value}
                      </span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

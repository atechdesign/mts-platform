import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useLanguage } from "@/lib/useLanguage";
import translations, { t } from "@/lib/translations";

export const MainContentSection = (): JSX.Element => {
  const { language } = useLanguage();
  const d = translations.dashboard;

  const mineralProgressData = [
    {
      name: t(d.goldShort, language),
      paid: "1.2T",
      outstanding: "150B",
      paidWidth: "85%",
      outstandingWidth: "15%",
    },
    {
      name: t(d.copperShort, language),
      paid: "850B",
      outstanding: "220B",
      paidWidth: "79%",
      outstandingWidth: "21%",
    },
    {
      name: t(d.tinShort, language),
      paid: "320B",
      outstanding: "45B",
      paidWidth: "88%",
      outstandingWidth: "12%",
      hasMarker: true,
    },
    {
      name: t(d.potashShort, language),
      paid: "180B",
      outstanding: "110B",
      paidWidth: "62%",
      outstandingWidth: "38%",
    },
  ];

  const mineralRankingData = [
    {
      rank: 1,
      name: t(d.goldFull, language),
      revenue: "1.35T",
      subtitle: "USD Equiv.",
      isHighlighted: true,
    },
    {
      rank: 2,
      name: t(d.copperShort, language),
      revenue: "1.07T",
      subtitle: "Total Revenue",
      isHighlighted: false,
    },
    {
      rank: 3,
      name: t(d.tinShort, language),
      revenue: "365B",
      subtitle: "Total Revenue",
      isHighlighted: false,
    },
    {
      rank: 4,
      name: t(d.potashShort, language),
      revenue: "290B",
      subtitle: "Total Revenue",
      isHighlighted: false,
    },
  ];

  return (
    <section className="flex flex-col max-w-screen-xl items-start gap-3 w-full">
      <header className="flex flex-col items-start gap-3 w-full">
        <div className="flex flex-col items-start pl-4 w-full border-l-4 border-blue-800">
          <h1 className="font-bold text-slate-800 text-3xl leading-9">
            {t(d.revenueByMineral, language)}
          </h1>
        </div>

        <p className="font-normal text-mtsneutralneutral-05 text-xl leading-6">
          {t(d.revenueByMineralDesc, language)}
        </p>
      </header>

      <div className="flex flex-col lg:flex-row items-start gap-6 w-full">
        <Card className="flex-1 lg:max-w-[674px] bg-white dark:bg-[#1a1d2e] rounded-xl border-slate-200 dark:border-[#2d3348] shadow-none dark:bg-[#1a1d2e]">
          <CardHeader className="p-6 border-b border-slate-100 dark:border-[#2d3348]">
            <CardTitle className="font-semibold text-slate-700 text-lg leading-7">
              {t(d.paymentByMineral, language)}
            </CardTitle>
          </CardHeader>

          <CardContent className="flex flex-col gap-8 p-6">
            {mineralProgressData.map((mineral, index) => (
              <div key={index} className="flex flex-col gap-2 w-full">
                <div className="flex items-end justify-between w-full">
                  <span className="font-bold text-mtsneutralneutral-05 text-sm leading-5">
                    {mineral.name}
                  </span>

                  <div className="flex items-start gap-6">
                    <div className="flex flex-col items-end">
                      <span className="font-normal text-mtsneutralneutral-05 text-[10px] leading-[15px]">
                        {t(d.paid, language)}
                      </span>
                      <span className="font-thin text-[#3f42b5] text-lg leading-[22.5px]">
                        {mineral.paid}
                      </span>
                    </div>

                    <div className="flex flex-col items-end">
                      <span className="font-normal text-mtsneutralneutral-05 text-[10px] leading-[15px]">
                        {t(d.outstanding, language)}
                      </span>
                      <span className="font-thin text-[#e65f78] text-lg leading-[22.5px]">
                        {mineral.outstanding}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="relative flex h-6 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="bg-[#3f42b5]"
                    style={{ width: mineral.paidWidth }}
                  />
                  <div
                    className="bg-[#e65f78]"
                    style={{ width: mineral.outstandingWidth }}
                  />
                  {mineral.hasMarker && (
                    <div className="absolute top-1/2 left-[78%] -translate-y-1/2 flex items-center justify-center w-6 h-6 bg-slate-700 rounded-full border-2 border-white ">
                      <span className="font-thin text-white text-[10px] leading-[15px]">
                        X
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </CardContent>

          <CardFooter className="flex gap-8 px-6 py-8 bg-slate-50 dark:bg-[#0f111a] border-t border-slate-100 dark:border-[#2d3348]">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-[#3f42b5] rounded-sm" />
              <span className="font-semibold text-slate-600 text-sm leading-5">
                {t(d.amountPaid, language)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-[#e65f78] rounded-sm" />
              <span className="font-semibold text-slate-600 text-sm leading-5">
                {t(d.amountOutstanding, language)}
              </span>
            </div>
          </CardFooter>
        </Card>

        <div className="flex flex-col gap-6 flex-1">
          <Card className="bg-white dark:bg-[#1a1d2e] rounded-xl border-slate-200 dark:border-[#2d3348] shadow-none dark:bg-[#1a1d2e]">
            <CardContent className="flex flex-col gap-6 p-6">
              <div className="flex items-center gap-2">
                <img
                  className="w-5 h-5"
                  alt="Icon"
                  src="/figmaAssets/svg.svg"
                />
                <h2 className="font-thin text-slate-700 text-lg leading-7">
                  {t(d.topMineralRevenue, language)}
                </h2>
              </div>

              <div className="flex flex-col gap-4">
                {mineralRankingData.map((mineral) => (
                  <div
                    key={mineral.rank}
                    className={`flex items-center p-4 rounded-lg border ${
                      mineral.isHighlighted
                        ? "bg-blue-50 border-blue-100"
                        : "bg-white dark:bg-[#1a1d2e] border-slate-100 dark:border-[#2d3348]"
                    }`}
                  >
                    <Badge
                      className={`flex items-center justify-center w-10 h-10 rounded-full ${
                        mineral.isHighlighted
                          ? "bg-blue-600 text-white"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      <span className="font-thin text-base leading-6">
                        {mineral.rank}
                      </span>
                    </Badge>

                    <div className="flex flex-col flex-1 pl-4">
                      <span className="font-bold text-slate-800 text-base leading-6">
                        {mineral.name}
                      </span>
                      <span className="font-thin text-mtsneutralneutral-04 text-sm leading-5">
                        {mineral.subtitle}
                      </span>
                    </div>

                    <div className="flex flex-col items-end">
                      <span
                        className={` font-thin text-xl leading-7 ${
                          mineral.isHighlighted
                            ? "text-[#1d4ed8]"
                            : "text-slate-700"
                        }`}
                      >
                        {mineral.revenue}
                      </span>
                      {mineral.isHighlighted && (
                        <span className="font-thin text-blue-400 text-[10px] leading-[15px]">
                          USD Equiv.
                        </span>
                      )}
                    </div>
                  </div>
                ))}

                <Button
                  variant="outline"
                  className="h-auto py-3 rounded-lg border-dashed border-indigo-600 bg-transparent hover:bg-transparent"
                >
                  <span className="font-medium text-mtsprimaryprimary-01 text-sm leading-5">
                    {t(d.viewAll, language)}
                  </span>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Alert className="bg-amber-50 border-amber-200 rounded-xl">
            <div className="flex items-end gap-3">
              <img
                className="flex-shrink-0 h-[45.5px]"
                alt="Info icon"
                src="/figmaAssets/margin.svg"
              />
              <AlertDescription className="font-normal text-amber-800 text-sm leading-[22.8px] whitespace-pre-line">
                {t(d.infoNote, language)}
              </AlertDescription>
            </div>
          </Alert>
        </div>
      </div>
    </section>
  );
};

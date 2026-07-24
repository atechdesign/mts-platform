import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useLanguage } from "@/lib/useLanguage";
import translations, { t } from "@/lib/translations";

const yAxisLabels = ["10,000M", "8,000M", "6,000M", "4,000M", "2,000M", "0"];

const months = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

const legendItems = [
  { color: "bg-[#403aac]", label: "2024 (Bars)" },
  { color: "bg-emerald-500", label: "2023(Line)", height: "h-0.5" },
  { color: "bg-slate-400", label: "2022(Line)", height: "h-0.5" },
];

const metricCards = [
  {
    title: "TOTAL REVENUE YTD",
    value: "₭ 69,150 M",
    valueColor: "text-[#403aac]",
    change: "+12.5% from 2023",
    changeColor: "text-green-500",
    hasIcon: true,
  },
  {
    title: "HIGHEST MONTH (AUG)",
    value: "₭ 9,400 M",
    valueColor: "text-slate-900 dark:text-white",
    subtitle: "Projected: ₭ 8,500 M",
    hasIcon: false,
  },
  {
    title: "AVERAGE MONTHLY",
    value: "₭ 5,762 M",
    valueColor: "text-slate-900 dark:text-white",
    subtitle: "Current fiscal target met",
    hasIcon: false,
  },
  {
    title: "YEAR-ON-YEAR GROWTH",
    value: "8.4%",
    valueColor: "text-slate-900 dark:text-white",
    subtitle: "Across all revenue streams",
    subtitleColor: "text-[#403aac]",
    hasIcon: false,
  },
];

export const RiskAssessmentSection = (): JSX.Element => {
  const { language } = useLanguage();
  const d = translations.dashboard;

  const years = [
    { value: "2023", label: "2023" },
    { value: "2024", label: "2024" },
    { value: "2025", label: "2025" },
    { value: "2026", label: "2026\n" + t(d.current, language) },
  ];

  return (
    <section className="flex flex-col items-start gap-6 w-full">
      <header className="flex items-end justify-between w-full">
        <div className="flex flex-col max-w-[862px] items-start gap-2">
          <div className="flex flex-col items-start pl-4 w-full border-l-4 border-blue-800">
            <h2 className="font-bold text-slate-800 text-3xl leading-9">
              {t(d.monthlyRevenueTitle, language)}
            </h2>
          </div>
          <p className="font-normal text-mtsneutralneutral-05 text-xl leading-6">
            {t(d.monthlyRevenueDesc, language)}
          </p>
        </div>

        <div className="inline-flex items-start gap-2">
          <Button
            variant="outline"
            className="h-auto gap-2 px-4 py-2 bg-white dark:bg-[#1a1d2e] rounded-lg border border-slate-200 dark:border-[#2d3348]"
          >
            <img
              className="flex-shrink-0"
              alt="Export icon"
              src="/figmaAssets/container-2.svg"
            />
            <span className="font-thin text-slate-900 dark:text-white text-sm">Export PDF</span>
          </Button>

          <Button className="h-auto gap-2 px-4 py-2 bg-[#403aac] rounded-lg hover:bg-[#403aac]/90">
            <img
              className="flex-shrink-0"
              alt="Filter icon"
              src="/figmaAssets/container-6.svg"
            />
            <span className="font-thin text-white text-sm">Filter Data</span>
          </Button>
        </div>
      </header>

      <Card className="w-full bg-white dark:bg-[#1a1d2e] rounded-xl border border-slate-200 dark:border-[#2d3348] shadow-none dark:bg-[#1a1d2e]">
        <CardContent className="flex flex-col items-start gap-6 pt-[30px] pb-8 px-8">
          <div className="flex items-center justify-between w-full pb-4 border-b border-slate-100 dark:border-[#2d3348]">
            <Tabs defaultValue="2026" className="w-auto">
              <TabsList className="h-auto bg-transparent p-0 gap-[30px]">
                {years.map((year) => (
                  <TabsTrigger
                    key={year.value}
                    value={year.value}
                    className="h-auto px-0 pb-2 data-[state=active]:border-b-[5px] data-[state=active]:border-[#403aac] data-[state=active]:shadow-none rounded-none bg-transparent"
                  >
                    <span
                      className={` text-base text-center whitespace-pre-line ${
                        year.value === "2026"
                          ? "font-medium text-[#403aac]"
                          : "font-normal text-mtsneutralneutral-04"
                      }`}
                    >
                      {year.label}
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="flex items-center gap-4 p-1.5 bg-slate-50 dark:bg-[#0f111a] rounded-lg">
              <span className="font-medium text-slate-500 text-xs pl-2">
                SHOW COMPARISON:
              </span>
              <ToggleGroup type="single" defaultValue="line" className="gap-1">
                <ToggleGroupItem
                  value="bar"
                  className="h-auto px-[22px] py-1 bg-white dark:bg-[#1a1d2e] rounded-md shadow-[0px_1px_2px_#0000000d] data-[state=on]:bg-white dark:bg-[#1a1d2e]"
                >
                  <span className="font-medium text-slate-500 text-xs">
                    Bar Only
                  </span>
                </ToggleGroupItem>
                <ToggleGroupItem
                  value="line"
                  className="h-auto px-6 py-1 bg-white dark:bg-[#1a1d2e] rounded-md shadow-[0px_1px_2px_#0000000d] data-[state=on]:bg-white dark:bg-[#1a1d2e]"
                >
                  <span className="font-medium text-[#403aac] text-xs">
                    Line Overlay
                  </span>
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div className="inline-flex items-center gap-4">
              {legendItems.map((item, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div
                    className={`w-[11.45px] ${item.height || "h-3"} ${
                      item.color
                    } rounded-sm`}
                  />
                  <span className="font-normal text-mtsneutralneutral-05 text-xs leading-[15px]">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col h-[450px] w-full pl-16 pr-4">
            <div className="flex flex-col w-16 h-[calc(100%_-_32px)] items-end justify-between pr-4 absolute left-8 top-[111px]">
              {yAxisLabels.map((label, index) => (
                <div key={index} className="flex items-center justify-end">
                  <span className="font-thin text-mtsneutralneutral-05 text-[11px] text-right leading-[16.5px]">
                    {label}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex-1 flex flex-col w-full">
              <img
                className="flex-1 w-full object-contain"
                alt="Revenue chart with bars and lines"
                src="/figmaAssets/grid---bars.svg"
              />

              <div className="flex flex-col h-12 pt-4 w-full">
                <div className="flex items-center justify-between h-8 pl-6 pr-6">
                  {months.map((month, index) => (
                    <div
                      key={index}
                      className="flex flex-col items-center flex-1"
                    >
                      <span className="font-thin text-slate-500 text-[11px] text-center tracking-[0.55px] leading-[16.5px]">
                        {month}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-start justify-center gap-6 pt-3 w-full border-t border-slate-100 dark:border-[#2d3348]">
            {metricCards.map((card, index) => (
              <div
                key={index}
                className="flex flex-col items-start gap-1 p-4 flex-1 bg-slate-50 dark:bg-[#0f111a] rounded-xl"
              >
                <span className="font-thin text-mtsneutralneutral-05 text-xs leading-4">
                  {card.title}
                </span>
                <span
                  className={` font-bold ${card.valueColor} text-2xl leading-8`}
                >
                  {card.value}
                </span>
                {card.hasIcon && (
                  <div className="flex items-center gap-1">
                    <img
                      className="flex-shrink-0"
                      alt="Growth indicator"
                      src="/figmaAssets/container-3.svg"
                    />
                    <span
                      className={` font-thin ${card.changeColor} text-[10px] leading-[15px]`}
                    >
                      {card.change}
                    </span>
                  </div>
                )}
                {card.subtitle && (
                  <span
                    className={` font-normal ${
                      card.subtitleColor || "text-mtsneutralneutral-05"
                    } text-[10px] leading-[15px]`}
                  >
                    {card.subtitle}
                  </span>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </section>
  );
};

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useLanguage } from "@/lib/useLanguage";
import translations, { t } from "@/lib/translations";
import { formatNumber } from "@/lib/utils";


const topPerformers = [
  {
    rank: "01",
    name: "Phu Bia Mining Co., Ltd.",
    category: "Gold, Copper",
    amount: "$18.5M",
    isHighlighted: true,
    rankColor: "text-blue-900",
  },
  {
    rank: "02",
    name: "Xaysomboun Mining State Ent.",
    category: "Gold",
    amount: "$11.2M",
    isHighlighted: false,
    rankColor: "text-slate-500",
  },
  {
    rank: "03",
    name: "Lao Copper Resources",
    category: "Copper",
    amount: "$7.8M",
    isHighlighted: false,
    rankColor: "text-slate-500",
  },
];

const overdueCompanies = [
  {
    rank: "01",
    name: "Thai Mining Solutions Co.",
    category: "Tin • Overdue 45 Days",
    amount: "$420,000",
    isHighlighted: true,
    rankColor: "text-red-600",
    amountColor: "text-red-600",
  },
  {
    rank: "02",
    name: "Northern Coal Exploration",
    category: "Coal • Overdue 32 Days",
    amount: "$280,000",
    isHighlighted: false,
    rankColor: "text-slate-500",
    amountColor: "text-slate-900 dark:text-white",
  },
  {
    rank: "03",
    name: "Vientiane Copper Group",
    category: "Copper • Overdue 12 Days",
    amount: "$215,500",
    isHighlighted: false,
    rankColor: "text-slate-500",
    amountColor: "text-slate-900 dark:text-white",
  },
];

export const EfficiencyRankingSection = (): JSX.Element => {
  const { language } = useLanguage();
  const d = translations.dashboard;
  return (
    <div className="flex items-start justify-center gap-6 w-full">
      <Card className="flex-1 bg-white dark:bg-[#1a1d2e] rounded-2xl border border-slate-100 dark:border-[#2d3348] shadow-none dark:bg-[#1a1d2e]">
        <CardContent className="p-6 flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white text-base leading-6">
              {t(d.topPerformers, language)}
            </h3>
            <Badge className="bg-green-100 text-green-700 hover:bg-green-100 font-bold text-[10px] leading-[15px] h-auto px-2 py-1">
              TOP PERFORMANCE
            </Badge>
          </div>

          <div className="flex flex-col gap-4">
            {topPerformers.map((company, index) => (
              <div
                key={index}
                className={`flex items-center justify-between p-3 rounded-xl ${
                  company.isHighlighted ? "bg-slate-50 dark:bg-[#0f111a]" : ""
                }`}
              >
                <div className="flex items-center gap-4">
                  <span
                    className={` font-bold ${company.rankColor} text-lg leading-7`}
                  >
                    {company.rank}
                  </span>
                  <div className="flex flex-col">
                    <span className="font-bold text-slate-900 dark:text-white text-xs leading-4">
                      {company.name}
                    </span>
                    <span className="font-normal text-slate-500 text-[10px] leading-[15px]">
                      {company.category}
                    </span>
                  </div>
                </div>
                <span className="font-bold text-slate-900 dark:text-white text-base leading-6">
                  {formatNumber(company.amount)}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="flex-1 bg-white dark:bg-[#1a1d2e] rounded-2xl border border-slate-100 dark:border-[#2d3348] shadow-none dark:bg-[#1a1d2e]">
        <CardContent className="p-6 flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white text-base leading-6">
              {t(d.highOutstanding, language)}
            </h3>
            <Badge className="bg-red-100 text-red-700 hover:bg-red-100 font-bold text-[10px] leading-[15px] h-auto px-2 py-1">
              HIGH RISK OVERDUE
            </Badge>
          </div>

          <div className="flex flex-col gap-4">
            {overdueCompanies.map((company, index) => (
              <div
                key={index}
                className={`flex items-center justify-between p-3 rounded-xl ${
                  company.isHighlighted
                    ? "bg-[#fef2f280] border border-red-100"
                    : ""
                }`}
              >
                <div className="flex items-center gap-4">
                  <span
                    className={` font-bold ${company.rankColor} text-lg leading-7`}
                  >
                    {company.rank}
                  </span>
                  <div className="flex flex-col">
                    <span className="font-bold text-slate-900 dark:text-white text-xs leading-4">
                      {company.name}
                    </span>
                    <span className="font-normal text-slate-500 text-[10px] leading-[15px]">
                      {company.category}
                    </span>
                  </div>
                </div>
                <span
                  className={` font-bold ${company.amountColor} text-base leading-6`}
                >
                  {formatNumber(company.amount)}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useLanguage } from "@/lib/useLanguage";
import translations, { t } from "@/lib/translations";

interface ProvinceData {
  name: string;
  amount: string;
  percentage: number;
}

export const MineralRevenueBreakdownSection = (): JSX.Element => {
  const { language } = useLanguage();
  const d = translations.dashboard;

  const provinceData: ProvinceData[] = [
    {
      name: language === "lo" ? "ສະຫວນນະເຂດ" : "Savannakhet",
      amount: "850B LAK",
      percentage: 85,
    },
    {
      name: language === "lo" ? "ວຽງຈນ" : "Vientiane",
      amount: "850B LAK",
      percentage: 63,
    },
    {
      name: language === "lo" ? "ຫວງພະບາງ" : "Luang Prabang",
      amount: "850B LAK",
      percentage: 72,
    },
    {
      name: language === "lo" ? "ຄມວນ" : "Khammouan",
      amount: "850B LAK",
      percentage: 35,
    },
    {
      name: language === "lo" ? "ອດຕະປ" : "Attapeu",
      amount: "850B LAK",
      percentage: 82,
    },
  ];

  const legendItems = [
    { color: "bg-[#403aac]", label: t(d.paidLegend, language) },
    { color: "bg-[#818cf866]", label: t(d.outstandingLegend, language) },
  ];

  return (
    <Card className="w-full border-slate-200 dark:border-[#2d3348] shadow-none bg-white dark:bg-[#1a1d2e]">
      <CardHeader className="p-6 pb-0">
        <div className="flex items-center justify-between w-full">
          <h2 className="font-bold text-slate-800 text-base leading-6">
            {t(d.revByProvince, language)}
          </h2>
          <Button
            variant="link"
            className="h-auto p-0 font-normal text-[#403aac] text-sm leading-5"
          >
            {t(d.viewDetails, language)}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-6 pt-6">
        <div className="flex flex-col gap-5">
          {provinceData.map((province, index) => (
            <div key={index} className="flex items-center gap-4 w-full">
              <div className="w-[125px] flex-shrink-0">
                <span className="font-normal text-slate-600 text-sm leading-5">
                  {province.name}
                </span>
              </div>

              <div className="flex-1 h-8 bg-slate-100 rounded-md overflow-hidden flex items-center">
                <div
                  className="h-full bg-[#403aac] flex items-center px-3"
                  style={{ width: `${province.percentage}%` }}
                >
                  <span className="font-bold text-white text-[10px] leading-[15px] whitespace-nowrap">
                    {province.amount}
                  </span>
                </div>
                <div className="flex-1 h-full bg-[#818cf866]" />
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-6 pt-4 mt-6 border-t border-slate-100 dark:border-[#2d3348]">
          {legendItems.map((item, index) => (
            <div key={index} className="flex items-center gap-2">
              <div className={`w-3 h-3 ${item.color} rounded-sm`} />
              <span className="font-semibold text-slate-800 text-xs leading-4">
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

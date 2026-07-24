import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLanguage } from "@/lib/useLanguage";
import translations, { t } from "@/lib/translations";

export const RevenueByMineralTypeSection = (): JSX.Element => {
  const { language } = useLanguage();
  const d = translations.dashboard;

  const provinceMetrics = [
    {
      name: language === "lo" ? "ນະຄອນຫວງວຽງຈນ" : "Vientiane Capital",
      percentage: "98.4%",
      status: t(d.high, language),
      statusColor: "text-emerald-500",
      statusBg: "bg-green-50",
    },
    {
      name: language === "lo" ? "ແຂວງໄຊຍະບລ" : "Xayabury Province",
      percentage: "96.1%",
      status: t(d.high, language),
      statusColor: "text-emerald-500",
      statusBg: "bg-green-50",
    },
    {
      name: language === "lo" ? "ແຂວງບລຄໄຊ" : "Borikhamxay Province",
      percentage: "92.0%",
      status: t(d.medium, language),
      statusColor: "text-[#403aac]",
      statusBg: "bg-blue-50",
    },
    {
      name: language === "lo" ? "ແຂວງຄມວນ" : "Khammouan Province",
      percentage: "84.5%",
      status: language === "lo" ? "ຕາ" : "Low",
      statusColor: "text-amber-500",
      statusBg: "bg-yellow-50",
    },
  ];

  const efficiencyData = [
    {
      name: language === "lo" ? "ນະຄອນຫວງວຽງຈນ" : "Vientiane Capital",
      percentage: 98.4,
      color: "bg-emerald-500",
    },
    {
      name: language === "lo" ? "ແຂວງໄຊຍະບລ" : "Xayabury Province",
      percentage: 96.1,
      color: "bg-emerald-500 opacity-80",
    },
    {
      name: language === "lo" ? "ແຂວງບລຄໄຊ" : "Borikhamxay Province",
      percentage: 92.0,
      color: "bg-[#403aac]",
    },
    {
      name: language === "lo" ? "ແຂວງຄມວນ" : "Khammouan Province",
      percentage: 84.5,
      color: "bg-amber-500",
    },
    {
      name: language === "lo" ? "ແຂວງອດຕະປ" : "Attapeu Province",
      percentage: 72.8,
      color: "bg-red-500",
    },
  ];

  const performanceRanges = [
    {
      range: t(d.above90, language),
      description: t(d.above90Desc, language),
      color: "text-emerald-500",
    },
    {
      range: t(d.range80_90, language),
      description: t(d.range80_90Desc, language),
      color: "text-amber-500",
    },
    {
      range: t(d.below80, language),
      description: t(d.below80Desc, language),
      color: "text-red-500",
    },
  ];

  const tableData = [
    {
      id: "01",
      province: language === "lo" ? "ນະຄອນຫວງວຽງຈນ" : "Vientiane Capital",
      target: "1,200,000,000",
      actual: "1,180,800,000",
      efficiency: "98.4%",
      efficiencyColor: "text-emerald-500",
      status: "Excellent",
      statusBg: "bg-green-100",
      statusText: "text-green-800",
    },
    {
      id: "02",
      province: language === "lo" ? "ແຂວງໄຊຍະບລ" : "Xayabury Province",
      target: "850,000,000",
      actual: "816,850,000",
      efficiency: "96.1%",
      efficiencyColor: "text-emerald-500",
      status: "Excellent",
      statusBg: "bg-green-100",
      statusText: "text-green-800",
    },
    {
      id: "03",
      province: language === "lo" ? "ແຂວງຄມວນ" : "Khammouan Province",
      target: "1,200,000,000",
      actual: "1,180,800,000",
      efficiency: "84.5%",
      efficiencyColor: "text-amber-500",
      status: "Fair",
      statusBg: "bg-yellow-100",
      statusText: "text-yellow-800",
    },
    {
      id: "04",
      province: language === "lo" ? "ແຂວງອດຕະປ" : "Attapeu Province",
      target: "450,000,000",
      actual: "327,600,000",
      efficiency: "72.8%",
      efficiencyColor: "text-red-500",
      status: "Action Required",
      statusBg: "bg-red-100",
      statusText: "text-red-800",
    },
    {
      id: "05",
      province: language === "lo" ? "ແຂວງບລຄໄຊ" : "Borikhamxay Province",
      target: "600,000,000",
      actual: "552,000,000",
      efficiency: "92.0%",
      efficiencyColor: "text-[#403aac]",
      status: "Good",
      statusBg: "bg-blue-100",
      statusText: "text-blue-800",
    },
  ];

  return (
    <section className="flex flex-col items-start gap-6 w-full">
      <header className="flex flex-col items-start pl-4 w-full border-l-4 border-blue-800">
        <h2 className="font-bold text-slate-800 text-3xl leading-9">
          {t(d.efficiencySummary, language)}
        </h2>
      </header>

      <div className="flex flex-col items-start gap-3 w-full">
        <div className="grid grid-cols-4 gap-6 w-full">
          {provinceMetrics.map((metric, index) => (
            <Card
              key={index}
              className="border-gray-100 shadow-none bg-white dark:bg-[#1a1d2e]"
            >
              <CardContent className="p-6">
                <p className="font-normal text-gray-500 text-sm mb-6">
                  {metric.name}
                </p>
                <div className="flex items-center justify-between">
                  <span className={` font-bold text-2xl ${metric.statusColor}`}>
                    {metric.percentage}
                  </span>
                  <Badge
                    className={`${metric.statusBg} ${metric.statusColor} rounded-full px-3 py-1 h-auto`}
                  >
                    <span className="font-bold">{metric.status}</span>
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-[1.8fr_1fr] gap-6 w-full">
          <Card className="border-gray-100 shadow-none bg-white dark:bg-[#1a1d2e]">
            <CardContent className="p-8">
              <h3 className="font-bold text-slate-800 text-lg mb-8">
                {t(d.efficiencyComparison, language)}
              </h3>
              <div className="flex flex-col gap-6">
                {efficiencyData.map((item, index) => (
                  <div key={index} className="flex flex-col gap-1">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-medium text-slate-600 text-sm">
                        {item.name}
                      </span>
                      <span
                        className={` font-bold text-sm ${efficiencyData[index].color.includes("emerald") ? "text-emerald-500" : efficiencyData[index].color.includes("403aac") ? "text-[#403aac]" : efficiencyData[index].color.includes("amber") ? "text-amber-500" : "text-red-500"}`}
                      >
                        {item.percentage}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-4 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${item.color}`}
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-gray-100 shadow-none bg-white dark:bg-[#1a1d2e]">
            <CardContent className="p-8">
              <h3 className="font-bold text-slate-800 text-xl leading-[32.5px] mb-6">
                {t(d.efficiencyAnalysis, language)}
              </h3>
              <p className="font-normal text-slate-600 text-sm leading-7 mb-6">
                {t(d.efficiencyAnalysisDesc, language)}
              </p>
              <div className="flex flex-col gap-3">
                {performanceRanges.map((range, index) => (
                  <div key={index} className="flex gap-2">
                    <span
                      className={` font-bold text-sm ${range.color} whitespace-nowrap`}
                    >
                      {range.range}
                    </span>
                    <span className="font-normal text-slate-600 text-xs leading-7">
                      {range.description}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="border-gray-100 w-full shadow-none bg-white dark:bg-[#1a1d2e]">
          <CardContent className="p-0">
            <div className="flex items-center justify-between p-6 border-b">
              <h3 className="font-bold text-slate-800 text-lg">
                {t(d.detailByProvince, language)}
              </h3>
              <Button variant="secondary" className="h-auto gap-2 bg-slate-100">
                <img
                  className="w-4 h-4"
                  alt="Export icon"
                  src="/figmaAssets/svg-graphic.svg"
                />
                <span className="font-bold text-slate-700 text-xs">
                  Export Report (PDF)
                </span>
              </Button>
            </div>

            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50 dark:bg-[#0f111a]">
                  <TableHead className="font-bold text-slate-500 text-xs">
                    {t(d.rank, language)}
                  </TableHead>
                  <TableHead className="font-bold text-slate-500 text-xs">
                    {t(d.province, language)}
                  </TableHead>
                  <TableHead className="text-right font-bold text-slate-500 text-xs">
                    {t(d.revenueTarget, language)}
                  </TableHead>
                  <TableHead className="text-right font-bold text-slate-500 text-xs">
                    {t(d.actualCollected, language)}
                  </TableHead>
                  <TableHead className="text-center font-bold text-slate-500 text-xs">
                    {t(d.efficiencyPct, language)}
                  </TableHead>
                  <TableHead className="font-bold text-slate-500 text-xs">
                    {t(d.status, language)}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tableData.map((row, index) => (
                  <TableRow key={index}>
                    <TableCell className="font-normal text-slate-600 text-sm">
                      {row.id}
                    </TableCell>
                    <TableCell className="font-medium text-slate-800 text-sm">
                      {row.province}
                    </TableCell>
                    <TableCell className="text-right font-normal text-slate-600 text-sm">
                      {row.target}
                    </TableCell>
                    <TableCell className="text-right font-normal text-slate-600 text-sm">
                      {row.actual}
                    </TableCell>
                    <TableCell
                      className={`text-center font-bold text-sm ${row.efficiencyColor}`}
                    >
                      {row.efficiency}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={`${row.statusBg} ${row.statusText} h-auto`}
                      >
                        <span className="font-medium text-xs">
                          {row.status}
                        </span>
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-[#0f111a]/50 border-t">
              <span className="font-medium text-slate-500 text-xs">
                Showing 1-4 of 124 companies
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled
                  className="h-auto px-3 py-1 opacity-50"
                >
                  <span className="font-bold text-xs">Prev</span>
                </Button>
                <Button size="sm" className="h-auto px-3 py-1 bg-[#403aac]">
                  <span className="font-bold text-xs">1</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-auto px-3 py-1"
                >
                  <span className="font-bold text-xs">2</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-auto px-3 py-1"
                >
                  <span className="font-bold text-xs">Next</span>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};

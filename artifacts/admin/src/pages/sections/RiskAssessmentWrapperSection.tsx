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
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { useLanguage } from "@/lib/useLanguage";
import translations, { t } from "@/lib/translations";

const summaryCards = [
  {
    label: "TOTAL",
    value: "124",
    bgColor: "bg-white dark:bg-[#1a1d2e]",
    borderColor: "border-slate-200 dark:border-[#2d3348]",
    labelColor: "text-slate-500",
    valueColor: "text-slate-900 dark:text-white",
  },
  {
    label: "HIGH",
    value: "12",
    bgColor: "bg-red-50",
    borderColor: "border-red-100",
    labelColor: "text-red-600",
    valueColor: "text-red-700",
  },
  {
    label: "MEDIUM",
    value: "34",
    bgColor: "bg-orange-50",
    borderColor: "border-orange-100",
    labelColor: "text-orange-600",
    valueColor: "text-orange-700",
  },
  {
    label: "LOW",
    value: "78",
    bgColor: "bg-green-50",
    borderColor: "border-green-100",
    labelColor: "text-green-600",
    valueColor: "text-green-700",
  },
];

const riskLegendItems = [
  { color: "bg-red-500", label: "High Risk" },
  { color: "bg-orange-500", label: "Medium Risk" },
  { color: "bg-green-500", label: "Low Risk" },
];

const donutData = [
  { name: "High Risk", value: 12, color: "#ef4444" },
  { name: "Medium Risk", value: 34, color: "#f97316" },
  { name: "Low Risk", value: 78, color: "#22c55e" },
];

const tableData = [
  {
    id: "#MIN-042",
    companyName: "Thai Mining Solutions Co.",
    mineral: "Tin",
    outstanding: "$420,000",
    overdue: "45 Days",
    overdueColor: "text-red-600",
    riskStatus: "HIGH RISK",
    riskBgColor: "bg-red-100",
    riskBorderColor: "border-red-200",
    riskDotColor: "bg-red-600",
    riskTextColor: "text-red-700",
  },
  {
    id: "#MIN-042",
    companyName: "Vientiane Copper Group",
    mineral: "Copper",
    outstanding: "$215,500",
    overdue: "12 Days",
    overdueColor: "text-slate-600",
    riskStatus: "MEDIUM RISK",
    riskBgColor: "bg-orange-100",
    riskBorderColor: "border-orange-200",
    riskDotColor: "bg-orange-600",
    riskTextColor: "text-orange-700",
  },
  {
    id: "#MIN-042",
    companyName: "Mekong Resources PLC",
    mineral: "Gold",
    outstanding: "$112,000",
    overdue: "32 Days",
    overdueColor: "text-red-600",
    riskStatus: "HIGH RISK",
    riskBgColor: "bg-red-100",
    riskBorderColor: "border-red-200",
    riskDotColor: "bg-red-600",
    riskTextColor: "text-red-700",
  },
  {
    id: "#MIN-042",
    companyName: "Sino-Thai Mineral Exp.",
    mineral: "Tin",
    outstanding: "$84,300",
    overdue: "$84,300",
    overdueColor: "text-slate-900 dark:text-white",
    riskStatus: "LOW RISK",
    riskBgColor: "bg-green-100",
    riskBorderColor: "border-green-200",
    riskDotColor: "bg-green-600",
    riskTextColor: "text-green-700",
  },
];

export const RiskAssessmentWrapperSection = (): JSX.Element => {
  const { language } = useLanguage();
  const dd = translations.dashboard;
  return (
    <section className="flex flex-col gap-3 w-full">
      <div className="flex items-center justify-between w-full">
        <div className="flex flex-col gap-2 flex-1">
          <div className="flex flex-col pl-4 border-l-4 border-blue-800">
            <h1 className="font-bold text-slate-800 text-3xl leading-9">
              {t(dd.riskReportTitle, language)}
            </h1>
          </div>
          <p className="font-normal text-slate-500 text-lg leading-6">
            {t(dd.riskReportDesc, language)}
          </p>
        </div>

        <div className="flex items-start gap-4">
          {summaryCards.map((card, index) => (
            <Card
              key={index}
              className={`${card.bgColor} ${card.borderColor} shadow-[0px_1px_2px_#0000000d]`}
            >
              <CardContent className="flex flex-col gap-1 p-4">
                <span
                  className={` font-bold ${card.labelColor} text-xs leading-4`}
                >
                  {card.label}
                </span>
                <span
                  className={` font-bold ${card.valueColor} text-2xl leading-8`}
                >
                  {card.value}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="flex gap-6 w-full">
        <Card className="flex-none w-[471px] border-slate-200 dark:border-[#2d3348] shadow-none bg-white dark:bg-[#1a1d2e]">
          <CardContent className="flex flex-col gap-2.5 p-8">
            <div className="flex flex-col">
              <div className="pb-6">
                <h3 className="font-bold text-slate-500 text-sm tracking-[0.70px] leading-5">
                  RISK DISTRIBUTION
                </h3>
              </div>

              <div className="flex items-center gap-[25px]">
                <div className="flex w-48 h-48 items-center justify-center relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                        dataKey="value"
                        startAngle={90}
                        endAngle={-270}
                        strokeWidth={0}
                      >
                        {donutData.map((entry, i) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex flex-col items-center justify-center absolute inset-0 pointer-events-none">
                    <span className="font-bold text-slate-900 dark:text-white text-3xl leading-9">
                      124
                    </span>
                    <span className="font-bold text-slate-500 text-[10px] tracking-[1.00px] leading-[15px]">
                      COMPANIES
                    </span>
                  </div>
                </div>

                <div className="flex flex-col justify-center gap-[20.96px]">
                  {riskLegendItems.map((item, index) => (
                    <div key={index} className="flex items-center gap-[9.67px]">
                      <div
                        className={`w-[12.9px] h-[12.9px] ${item.color} rounded-full`}
                      />
                      <span className="font-medium text-slate-900 dark:text-white text-[19.3px] leading-[25.8px]">
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="flex-1 bg-[#403aac] border-none overflow-hidden shadow-none">
          <CardContent className="p-8 relative">
            <div className="absolute -top-20 -right-20 w-64 h-64 bg-[#ffffff1a] rounded-full blur-[32px]" />

            <div className="relative flex flex-col gap-6">
              <Badge className="w-fit bg-[#ffffff33] hover:bg-[#ffffff33] border-none h-auto px-3 py-1">
                <span className="font-bold text-white text-xs tracking-[0.60px] leading-4">
                  AI INSIGHT
                </span>
              </Badge>

              <h2 className="font-bold text-white text-2xl leading-8">
                {t(dd.monthlyRiskSummary, language)}
              </h2>

              <p className="font-normal text-white text-base leading-[26px] max-w-lg whitespace-pre-line">
                {t(dd.riskInsight, language)}
              </p>

              <div className="flex gap-4">
                <Button className="bg-white dark:bg-[#1a1d2e] hover:bg-white/90 text-[#403aac] h-auto px-6 py-[11px]">
                  <span className="font-bold text-sm leading-5">
                    Export Report
                  </span>
                </Button>
                <Button
                  variant="outline"
                  className="border-[#ffffff4c] bg-transparent hover:bg-white/10 text-white h-auto px-6 py-2.5"
                >
                  <span className="font-bold text-sm leading-5">
                    View Details
                  </span>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-slate-200 dark:border-[#2d3348] overflow-hidden shadow-none bg-white dark:bg-[#1a1d2e]">
        <CardContent className="p-0">
          <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-[#2d3348]">
            <h2 className="font-bold text-slate-900 dark:text-white text-xl tracking-[-0.50px] leading-7">
              {t(dd.urgentFollowUp, language)}
            </h2>

            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="bg-slate-100 hover:bg-slate-200 h-auto px-4 py-2 gap-2"
              >
                <img
                  className="flex-shrink-0"
                  alt="Filter"
                  src="/figmaAssets/container-1.svg"
                />
                <span className="font-medium text-slate-900 dark:text-white text-sm leading-5">
                  Filter
                </span>
              </Button>
              <Button className="bg-[#403aac] hover:bg-[#403aac]/90 h-auto px-4 py-2 gap-2 shadow-[0px_1px_2px_#0000000d]">
                <img
                  className="flex-shrink-0"
                  alt="Create"
                  src="/figmaAssets/container-4.svg"
                />
                <span className="font-medium text-white text-sm leading-5">
                  Create Task
                </span>
              </Button>
            </div>
          </div>

          <Table>
            <TableHeader className="bg-slate-50 dark:bg-[#0f111a]">
              <TableRow>
                <TableHead className="w-[175px] font-bold text-slate-500 text-[11px] tracking-[0.55px]">
                  ID
                </TableHead>
                <TableHead className="font-bold text-slate-500 text-[11px] tracking-[0.55px]">
                  COMPANY NAME
                </TableHead>
                <TableHead className="w-[101.59px] font-bold text-slate-500 text-[11px] tracking-[0.55px]">
                  MINERAL
                </TableHead>
                <TableHead className="w-[134.39px] font-bold text-slate-500 text-[11px] tracking-[0.55px]">
                  OUTSTANDING
                </TableHead>
                <TableHead className="w-[104.77px] text-center font-bold text-slate-500 text-[11px] tracking-[0.55px]">
                  OVERDUE
                </TableHead>
                <TableHead className="w-[155.45px] font-bold text-slate-500 text-[11px] tracking-[0.55px]">
                  AI RISK STATUS
                </TableHead>
                <TableHead className="w-[122.06px] text-right font-bold text-slate-500 text-[11px] tracking-[0.55px]">
                  ACTION
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableData.map((row, index) => (
                <TableRow key={index}>
                  <TableCell className="font-normal text-slate-500 text-sm leading-5">
                    {row.id}
                  </TableCell>
                  <TableCell className="font-bold text-slate-900 dark:text-white text-sm leading-5">
                    {row.companyName}
                  </TableCell>
                  <TableCell className="font-normal text-slate-600 text-sm leading-5">
                    {row.mineral}
                  </TableCell>
                  <TableCell className="font-bold text-slate-900 dark:text-white text-sm leading-5">
                    {row.outstanding}
                  </TableCell>
                  <TableCell
                    className={`text-center font-bold ${row.overdueColor} text-sm leading-5`}
                  >
                    {row.overdue}
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={`${row.riskBgColor} hover:${row.riskBgColor} border ${row.riskBorderColor} h-auto px-3 py-1 gap-1.5`}
                    >
                      <div
                        className={`w-1.5 h-1.5 ${row.riskDotColor} rounded-full`}
                      />
                      <span
                        className={` font-bold ${row.riskTextColor} text-[10px] tracking-[0.25px]`}
                      >
                        {row.riskStatus}
                      </span>
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <img
                      className="inline-block"
                      alt="Actions"
                      src="/figmaAssets/data.svg"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex items-center justify-between p-4 bg-[#f8fafc80] border-t border-slate-200 dark:border-[#2d3348]">
            <span className="font-medium text-slate-500 text-xs leading-4">
              Showing 1-4 of 124 companies
            </span>

            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled
                className="h-auto px-3 py-1 border-slate-300 opacity-50"
              >
                <span className="font-bold text-slate-900 dark:text-white text-xs leading-4">
                  Prev
                </span>
              </Button>
              <Button className="bg-[#403aac] hover:bg-[#403aac]/90 h-auto px-3 py-[5px] shadow-[0px_1px_2px_#0000000d]">
                <span className="font-bold text-white text-xs leading-4">
                  1
                </span>
              </Button>
              <Button
                variant="outline"
                className="h-auto px-3 py-1 border-slate-300"
              >
                <span className="font-bold text-slate-900 dark:text-white text-xs leading-4">
                  2
                </span>
              </Button>
              <Button
                variant="outline"
                className="h-auto px-3 py-1 border-slate-300"
              >
                <span className="font-bold text-slate-900 dark:text-white text-xs leading-4">
                  Next
                </span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </section>
  );
};

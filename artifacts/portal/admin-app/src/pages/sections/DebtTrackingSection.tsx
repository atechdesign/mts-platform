import { Badge } from "@admin/components/ui/badge";
import { Card, CardContent } from "@admin/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@admin/components/ui/table";
import {
  DollarSign,
  AlertTriangle,
  CheckCircle,
  Building2,
  Car,
  Shield,
  Wrench,
} from "lucide-react";
import { useLanguage } from "@admin/lib/useLanguage";
import translations, { t } from "@admin/lib/translations";
import { formatNumber } from "@admin/lib/utils";


export const DebtTrackingSection = (): JSX.Element => {
  const { language } = useLanguage();
  const d = translations.dashboard;

  const kpiData = [
    {
      label: t(d.totalDebt, language),
      value: "₭ 12,450,000,000",
      icon: DollarSign,
      color: "text-indigo-600",
      bgColor: "bg-indigo-50 dark:bg-indigo-950/30",
      iconBg: "bg-indigo-100 dark:bg-indigo-900/50",
    },
    {
      label: t(d.outstandingDebt, language),
      value: "₭ 4,820,000,000",
      icon: AlertTriangle,
      color: "text-amber-600",
      bgColor: "bg-amber-50 dark:bg-amber-950/30",
      iconBg: "bg-amber-100 dark:bg-amber-900/50",
    },
    {
      label: t(d.paidDebt, language),
      value: "₭ 7,630,000,000",
      icon: CheckCircle,
      color: "text-emerald-600",
      bgColor: "bg-emerald-50 dark:bg-emerald-950/30",
      iconBg: "bg-emerald-100 dark:bg-emerald-900/50",
    },
    {
      label: t(d.companiesWithDebt, language),
      value: "14",
      icon: Building2,
      color: "text-red-600",
      bgColor: "bg-red-50 dark:bg-red-950/30",
      iconBg: "bg-red-100 dark:bg-red-900/50",
    },
  ];

  const debtRecords = [
    {
      id: 1,
      company:
        language === "lo"
          ? "ບໍລິສັດ ລາວທອງຄຳ ຈຳກັດ"
          : "Lao Gold Mining Co., Ltd.",
      debtType: t(d.debtTypeResource, language),
      amount: "₭ 1,250,000,000",
      dueDate: "15/01/2026",
      status: "overdue",
    },
    {
      id: 2,
      company:
        language === "lo"
          ? "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ ຈຳກັດ"
          : "Phu Bia Mining Co., Ltd.",
      debtType: t(d.debtTypeTax, language),
      amount: "₭ 890,000,000",
      dueDate: "28/02/2026",
      status: "pending",
    },
    {
      id: 3,
      company:
        language === "lo"
          ? "ບໍລິສັດ ໄຊສົມບູນ ມາຍນິ້ງ ຈຳກັດ"
          : "Xaysomboun Mining Co., Ltd.",
      debtType: t(d.debtTypeAnnual, language),
      amount: "₭ 320,000,000",
      dueDate: "10/12/2025",
      status: "paid",
    },
    {
      id: 4,
      company:
        language === "lo" ? "ບໍລິສັດ ລາວ ໂກນສາກ ຈຳກັດ" : "Lao Consak Co., Ltd.",
      debtType: t(d.debtTypeInsurance, language),
      amount: "₭ 450,000,000",
      dueDate: "05/03/2026",
      status: "pending",
    },
    {
      id: 5,
      company:
        language === "lo"
          ? "ບໍລິສັດ ວຽງຈັນ ຄອບເປີ ກຣຸບ ຈຳກັດ"
          : "Vientiane Copper Group Co., Ltd.",
      debtType: t(d.debtTypeResource, language),
      amount: "₭ 780,000,000",
      dueDate: "20/11/2025",
      status: "overdue",
    },
    {
      id: 6,
      company:
        language === "lo"
          ? "ບໍລິສັດ ນອດເທີນ ໂຄລ ຈຳກັດ"
          : "Northern Coal Co., Ltd.",
      debtType: t(d.debtTypeTechnical, language),
      amount: "₭ 125,000,000",
      dueDate: "18/02/2026",
      status: "paid",
    },
    {
      id: 7,
      company:
        language === "lo"
          ? "ບໍລິສັດ ໄທ ມາຍນິ້ງ ໂຊລູຊັນ ຈຳກັດ"
          : "Thai Mining Solutions Co., Ltd.",
      debtType: t(d.debtTypeTax, language),
      amount: "₭ 560,000,000",
      dueDate: "01/01/2026",
      status: "overdue",
    },
    {
      id: 8,
      company:
        language === "lo"
          ? "ບໍລິສັດ ສະຫວັນ ກອນສະໂຕ ຈຳກັດ"
          : "Savannakhet Consoto Co., Ltd.",
      debtType: t(d.debtTypeAnnual, language),
      amount: "₭ 210,000,000",
      dueDate: "15/03/2026",
      status: "pending",
    },
    {
      id: 9,
      company:
        language === "lo"
          ? "ບໍລິສັດ ຫຼວງພະບາງ ມິນເນີຣອນ ຈຳກັດ"
          : "Luang Prabang Minerals Co., Ltd.",
      debtType: t(d.debtTypeResource, language),
      amount: "₭ 940,000,000",
      dueDate: "22/12/2025",
      status: "overdue",
    },
    {
      id: 10,
      company:
        language === "lo"
          ? "ບໍລິສັດ ຈຳປາສັກ ແອກໂປ ຈຳກັດ"
          : "Champasak Export Co., Ltd.",
      debtType: t(d.debtTypeInsurance, language),
      amount: "₭ 185,000,000",
      dueDate: "30/01/2026",
      status: "paid",
    },
    {
      id: 11,
      company:
        language === "lo"
          ? "ບໍລິສັດ ເຊກອງ ມາຍນິ້ງ ຈຳກັດ"
          : "Sekong Mining Co., Ltd.",
      debtType: t(d.debtTypeTechnical, language),
      amount: "₭ 95,000,000",
      dueDate: "12/02/2026",
      status: "pending",
    },
    {
      id: 12,
      company:
        language === "lo"
          ? "ບໍລິສັດ ບໍ່ແຕນ ກຣຸບ ຈຳກັດ"
          : "Boten Group Co., Ltd.",
      debtType: t(d.debtTypeTax, language),
      amount: "₭ 670,000,000",
      dueDate: "08/11/2025",
      status: "overdue",
    },
  ];

  const statusConfig: Record<string, { label: string; className: string }> = {
    pending: {
      label: t(d.statusPending, language),
      className:
        "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
    },
    paid: {
      label: t(d.statusPaid, language),
      className:
        "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
    },
    overdue: {
      label: t(d.statusOverdue, language),
      className: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
    },
  };

  const subSections = [
    {
      icon: Car,
      title: t(d.subVehicleTax, language),
      description: t(d.subVehicleTaxDesc, language),
      total: "₭ 3,200,000,000",
      pending: "₭ 1,150,000,000",
      integrationLabel: t(d.subCustoms, language),
      integrationStatus: t(d.subConnected, language),
      integrationConnected: true,
    },
    {
      icon: Shield,
      title: t(d.subAnnualInsurance, language),
      description: t(d.subAnnualInsuranceDesc, language),
      total: "₭ 2,800,000,000",
      pending: "₭ 980,000,000",
      integrationLabel: t(d.subTransport, language),
      integrationStatus: t(d.subDeveloping, language),
      integrationConnected: false,
    },
    {
      icon: Wrench,
      title: t(d.subTechnical, language),
      description: t(d.subTechnicalDesc, language),
      total: "₭ 1,450,000,000",
      pending: "₭ 520,000,000",
      integrationLabel: "L-VIS System",
      integrationStatus: t(d.subPlanned, language),
      integrationConnected: false,
    },
  ];

  return (
    <section
      className="flex flex-col gap-6 w-full"
      data-testid="section-debt-tracking"
    >
      <div className="flex flex-col items-start pl-4 w-full border-l-4 border-indigo-600">
        <h2
          className="font-bold text-slate-800 dark:text-slate-100 text-2xl sm:text-3xl tracking-[0] leading-9"
          data-testid="text-debt-tracking-title"
        >
          {t(d.debtTitle, language)}
        </h2>
        <p className="font-normal text-slate-500 dark:text-slate-400 text-base tracking-[0] leading-6 mt-1">
          {t(d.debtDesc, language)}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiData.map((kpi, index) => (
          <Card
            key={index}
            className={`${kpi.bgColor} rounded-xl border-0`}
            data-testid={`card-debt-kpi-${index}`}
          >
            <CardContent className="p-4 flex items-center gap-4">
              <div className={`${kpi.iconBg} p-3 rounded-xl`}>
                <kpi.icon className={`w-5 h-5 ${kpi.color}`} />
              </div>
              <div className="flex flex-col">
                <span className="font-normal text-slate-500 dark:text-slate-400 text-xs leading-4">
                  {kpi.label}
                </span>
                <span className={` font-bold ${kpi.color} text-lg leading-7`}>
                  {kpi.value}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 shadow-none"
        data-testid="card-debt-table"
      >
        <CardContent className="p-0">
          <div className="p-4 pb-2 flex items-center justify-between gap-2 flex-wrap">
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base leading-6">
              {t(d.allDebtRecords, language)}
            </h3>
            <Badge className="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 font-bold text-[10px] leading-[15px] h-auto px-2 py-1">
              {debtRecords.length} {t(d.items, language)}
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <Table data-testid="table-debt-records">
              <TableHeader>
                <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                  <TableHead className="font-bold text-slate-600 dark:text-slate-300 text-xs">
                    #
                  </TableHead>
                  <TableHead className="font-bold text-slate-600 dark:text-slate-300 text-xs">
                    {t(d.company, language)}
                  </TableHead>
                  <TableHead className="font-bold text-slate-600 dark:text-slate-300 text-xs">
                    {t(d.debtType, language)}
                  </TableHead>
                  <TableHead className="font-bold text-slate-600 dark:text-slate-300 text-xs text-right">
                    {t(d.amount, language)}
                  </TableHead>
                  <TableHead className="font-bold text-slate-600 dark:text-slate-300 text-xs">
                    {t(d.dueDate, language)}
                  </TableHead>
                  <TableHead className="font-bold text-slate-600 dark:text-slate-300 text-xs">
                    {t(d.status, language)}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {debtRecords.map((record) => {
                  const status = statusConfig[record.status];
                  return (
                    <TableRow
                      key={record.id}
                      className="border-b border-slate-50 dark:border-slate-800"
                      data-testid={`row-debt-${record.id}`}
                    >
                      <TableCell className="font-bold text-slate-400 dark:text-slate-500 text-xs">
                        {String(record.id).padStart(2, "0")}
                      </TableCell>
                      <TableCell className="font-medium text-slate-800 dark:text-slate-200 text-xs">
                        {record.company}
                      </TableCell>
                      <TableCell className="font-normal text-slate-500 dark:text-slate-400 text-xs">
                        {record.debtType}
                      </TableCell>
                      <TableCell className="font-bold text-slate-800 dark:text-slate-200 text-xs text-right">
                        {formatNumber(record.amount)}
                      </TableCell>
                      <TableCell className="font-normal text-slate-500 dark:text-slate-400 text-xs">
                        {record.dueDate}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={`${status.className} font-bold text-[10px] leading-[15px] h-auto px-2 py-0.5`}
                          data-testid={`badge-debt-status-${record.id}`}
                        >
                          {status.label}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {subSections.map((sub, index) => (
          <Card
            key={index}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 shadow-none"
            data-testid={`card-debt-subsection-${index}`}
          >
            <CardContent className="p-5 flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <div className="bg-indigo-50 dark:bg-indigo-950/30 p-2.5 rounded-xl">
                  <sub.icon className="w-5 h-5 text-indigo-600" />
                </div>
                <div className="flex flex-col flex-1 min-w-0">
                  <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm leading-5">
                    {sub.title}
                  </h4>
                  <p className="font-normal text-slate-400 dark:text-slate-500 text-[11px] leading-4 mt-0.5">
                    {sub.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-normal text-slate-500 dark:text-slate-400 text-xs">
                    {t(d.totalAmount, language)}
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                    {formatNumber(sub.total)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-normal text-slate-500 dark:text-slate-400 text-xs">
                    {t(d.outstandingAmount, language)}
                  </span>
                  <span className="font-bold text-amber-600 text-sm">
                    {sub.pending}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="font-normal text-slate-400 dark:text-slate-500 text-[11px]">
                  {sub.integrationLabel}
                </span>
                <Badge
                  className={`${
                    sub.integrationConnected
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                      : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                  } font-bold text-[10px] leading-[15px] h-auto px-2 py-0.5`}
                  data-testid={`badge-integration-${index}`}
                >
                  {sub.integrationStatus}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
};

import { useState, useMemo } from "react";
import { formatNumber } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FileCheckIcon,
  PackageIcon,
  DollarSignIcon,
  LandmarkIcon,
  SearchIcon,
  PlusIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  TrendingUpIcon,
  FilterIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { useQuery } from "@tanstack/react-query";
import { normalizeSearchText } from "@/lib/searchText";

const KPI_CARDS = [
  {
    id: "total-permits",
    label: "ໃບອະນຸຍາດທັງໝົດ",
    value: 1042,
    change: "+7.2%",
    up: true,
    icon: FileCheckIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "export-volume",
    label: "ປະລິມານສົ່ງອອກ",
    value: 348500,
    change: "+11.4%",
    up: true,
    icon: PackageIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
    unit: "ໂຕນ",
  },
  {
    id: "export-value",
    label: "ມູນຄ່າສົ່ງອອກ",
    value: 285600000,
    change: "+9.8%",
    up: true,
    icon: DollarSignIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
    format: "dollar",
  },
  {
    id: "open-checkpoints",
    label: "ດ່ານທີ່ເປີດ",
    value: 4,
    change: "",
    up: true,
    icon: LandmarkIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];

const PERMIT_DATA = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    mineral: "ທອງຄຳ",
    quantity: "4,500 kg",
    price: "$285,000,000",
    country: "ຈີນ",
    checkpoint: "ດ່ານບໍ່ແຕນ",
    date: "2025-12-15",
    status: "ອະນຸມັດ",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    mineral: "ທອງແດງ",
    quantity: "12,500 ໂຕນ",
    price: "$105,375,000",
    country: "ຫວຽດນາມ",
    checkpoint: "ດ່ານລາວບາວ",
    date: "2025-12-14",
    status: "ອະນຸມັດ",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    mineral: "ທອງຄຳ/ທອງແດງ",
    quantity: "8,200 ໂຕນ",
    price: "$78,500,000",
    country: "ຈີນ",
    checkpoint: "ດ່ານບໍ່ແຕນ",
    date: "2025-12-13",
    status: "ລໍຖ້າ",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    mineral: "ແຮ່ດີບຸກ",
    quantity: "3,800 ໂຕນ",
    price: "$109,440,000",
    country: "ໄທ",
    checkpoint: "ດ່ານສະຫວັນນະເຂດ",
    date: "2025-12-12",
    status: "ປະຕິເສດ",
  },
  {
    id: 5,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: "45,000 ໂຕນ",
    price: "$5,085,000",
    country: "ຈີນ",
    checkpoint: "ທ່າເຮືອທ່າແຂກ",
    date: "2025-12-11",
    status: "ອະນຸມັດ",
  },
  {
    id: 6,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    mineral: "ຖ່ານຫີນ",
    quantity: "28,000 ໂຕນ",
    price: "$3,780,000",
    country: "ຫວຽດນາມ",
    checkpoint: "ດ່ານລາວບາວ",
    date: "2025-12-10",
    status: "ອະນຸມັດ",
  },
  {
    id: 7,
    company: "ບໍລິສັດ ທອງຄຳ ເຊໂປນ",
    mineral: "ທອງຄຳ",
    quantity: "2,100 kg",
    price: "$133,350,000",
    country: "ໄທ",
    checkpoint: "ດ່ານສະຫວັນນະເຂດ",
    date: "2025-12-09",
    status: "ລໍຖ້າ",
  },
  {
    id: 8,
    company: "ບໍລິສັດ ບໍແຮ່ ສະຫວັນ",
    mineral: "ທອງແດງ",
    quantity: "9,600 ໂຕນ",
    price: "$80,880,000",
    country: "ຈີນ",
    checkpoint: "ດ່ານບໍ່ແຕນ",
    date: "2025-12-08",
    status: "ອະນຸມັດ",
  },
  {
    id: 9,
    company: "ບໍລິສັດ ຄຳເຄືອ ການຂຸດຄົ້ນ",
    mineral: "ຖ່ານຫີນ",
    quantity: "35,000 ໂຕນ",
    price: "$4,725,000",
    country: "ຈີນ",
    checkpoint: "ທ່າເຮືອທ່າແຂກ",
    date: "2025-12-07",
    status: "ອະນຸມັດ",
  },
  {
    id: 10,
    company: "ບໍລິສັດ ວຽງຈັນ ມາຍນິ້ງ",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: "22,000 ໂຕນ",
    price: "$2,486,000",
    country: "ຫວຽດນາມ",
    checkpoint: "ດ່ານລາວບາວ",
    date: "2025-12-06",
    status: "ລໍຖ້າ",
  },
  {
    id: 11,
    company: "ບໍລິສັດ ອາຊຽນ ແຮ່ທາດ",
    mineral: "ແຮ່ດີບຸກ",
    quantity: "1,500 ໂຕນ",
    price: "$43,200,000",
    country: "ໄທ",
    checkpoint: "ດ່ານສະຫວັນນະເຂດ",
    date: "2025-12-05",
    status: "ອະນຸມັດ",
  },
  {
    id: 12,
    company: "ບໍລິສັດ ພູຄຳ ໂກນ",
    mineral: "ທອງຄຳ",
    quantity: "1,800 kg",
    price: "$114,300,000",
    country: "ຈີນ",
    checkpoint: "ດ່ານບໍ່ແຕນ",
    date: "2025-12-04",
    status: "ອະນຸມັດ",
  },
];

const CHECKPOINT_DATA = [
  {
    id: 1,
    name: "ດ່ານບໍ່ແຕນ",
    province: "ບໍ່ແຕນ",
    country: "ຈີນ",
    type: "ດ່ານບົກ",
    status: "ເປີດ",
    volume: "125,400 ໂຕນ",
    permits: 342,
  },
  {
    id: 2,
    name: "ດ່ານລາວບາວ",
    province: "ສະຫວັນນະເຂດ",
    country: "ຫວຽດນາມ",
    type: "ດ່ານບົກ",
    status: "ເປີດ",
    volume: "89,200 ໂຕນ",
    permits: 256,
  },
  {
    id: 3,
    name: "ດ່ານສະຫວັນນະເຂດ",
    province: "ສະຫວັນນະເຂດ",
    country: "ໄທ",
    type: "ດ່ານບົກ",
    status: "ເປີດ",
    volume: "72,500 ໂຕນ",
    permits: 198,
  },
  {
    id: 4,
    name: "ທ່າເຮືອທ່າແຂກ",
    province: "ຄຳມ່ວນ",
    country: "ຫຼາຍປະເທດ",
    type: "ທ່າເຮືອ",
    status: "ເປີດ",
    volume: "61,400 ໂຕນ",
    permits: 246,
  },
];

const DOCUMENT_DATA = [
  {
    id: 1,
    docNo: "EXP-2025-0842",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    type: "ໃບອະນຸຍາດສົ່ງອອກ",
    date: "2025-12-15",
    status: "ສົມບູນ",
  },
  {
    id: 2,
    docNo: "EXP-2025-0841",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    type: "ໃບຢັ້ງຢືນແຫຼ່ງກຳເນີດ",
    date: "2025-12-14",
    status: "ສົມບູນ",
  },
  {
    id: 3,
    docNo: "EXP-2025-0840",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    type: "ໃບອະນຸຍາດສົ່ງອອກ",
    date: "2025-12-13",
    status: "ລໍຖ້າ",
  },
  {
    id: 4,
    docNo: "EXP-2025-0839",
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    type: "ໃບກວດກາຄຸນນະພາບ",
    date: "2025-12-12",
    status: "ສົມບູນ",
  },
  {
    id: 5,
    docNo: "EXP-2025-0838",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    type: "ໃບອະນຸຍາດສົ່ງອອກ",
    date: "2025-12-11",
    status: "ລໍຖ້າ",
  },
  {
    id: 6,
    docNo: "EXP-2025-0837",
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    type: "ໃບຢັ້ງຢືນແຫຼ່ງກຳເນີດ",
    date: "2025-12-10",
    status: "ສົມບູນ",
  },
  {
    id: 7,
    docNo: "EXP-2025-0836",
    company: "ບໍລິສັດ ທອງຄຳ ເຊໂປນ",
    type: "ໃບກວດກາຄຸນນະພາບ",
    date: "2025-12-09",
    status: "ລໍຖ້າ",
  },
  {
    id: 8,
    docNo: "EXP-2025-0835",
    company: "ບໍລິສັດ ບໍແຮ່ ສະຫວັນ",
    type: "ໃບອະນຸຍາດສົ່ງອອກ",
    date: "2025-12-08",
    status: "ສົມບູນ",
  },
];

type TabType = "permits" | "checkpoints" | "documents";

export const ExportControlPage = (): JSX.Element => {
  const { data: exportResponse, isLoading } = useQuery<any>({
    queryKey: ["/api/permits/export-control"],
  });

  const PERMIT_DATA_DB: typeof PERMIT_DATA = exportResponse?.data?.PERMIT_DATA || PERMIT_DATA;
  const CHECKPOINT_DATA_DB: typeof CHECKPOINT_DATA =
    exportResponse?.data?.CHECKPOINT_DATA || CHECKPOINT_DATA;
  const DOCUMENT_DATA_DB: typeof DOCUMENT_DATA = exportResponse?.data?.DOCUMENT_DATA || DOCUMENT_DATA;

  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "lo";
  const [activeTab, setActiveTab] = useState<TabType>("permits");
  const [searchQuery, setSearchQuery] = useState("");
  const [mineralFilter, setMineralFilter] = useState("all");
  const [countryFilter, setCountryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [tablePage, setTablePage] = useState(0);
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);
  const [pg3, setPg3] = useState(1);

  const pageSize = 8;

  const filteredPermits = useMemo(() => {
    return PERMIT_DATA_DB.filter((row) => {
      const matchesSearch =
        !searchQuery ||
        normalizeSearchText(row.company).includes(normalizeSearchText(searchQuery)) ||
        normalizeSearchText(row.mineral).includes(normalizeSearchText(searchQuery)) ||
        normalizeSearchText(row.checkpoint).includes(normalizeSearchText(searchQuery));
      const matchesMineral =
        mineralFilter === "all" || row.mineral === mineralFilter;
      const matchesCountry =
        countryFilter === "all" || row.country === countryFilter;
      const matchesStatus =
        statusFilter === "all" || row.status === statusFilter;
      return matchesSearch && matchesMineral && matchesCountry && matchesStatus;
    });
  }, [searchQuery, mineralFilter, countryFilter, statusFilter]);

  const pagedPermits = useMemo(() => {
    const start = tablePage * pageSize;
    return filteredPermits.slice(start, start + pageSize);
  }, [filteredPermits, tablePage]);

  const totalPages = Math.ceil(filteredPermits.length / pageSize);

  const filteredDocuments = useMemo(() => {
    if (!searchQuery) return DOCUMENT_DATA_DB;
    return DOCUMENT_DATA_DB.filter(
      (d) =>
        normalizeSearchText(d.company).includes(normalizeSearchText(searchQuery)) ||
        normalizeSearchText(d.docNo).includes(normalizeSearchText(searchQuery)),
    );
  }, [searchQuery]);

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "ອະນຸມັດ":
      case "ສົມບູນ":
      case "ເປີດ":
        return "bg-[#dcfce7] text-[#16a34a]";
      case "ລໍຖ້າ":
        return "bg-[#fff7ed] text-[#ea580c]";
      case "ປະຕິເສດ":
        return "bg-[#fef2f2] text-[#dc2626]";
      default:
        return "bg-[#f1f5f9] text-[#64748b]";
    }
  };

  const tabs: { key: TabType; label: string }[] = [
    { key: "permits", label: "ໃບອະນຸຍາດສົ່ງອອກ" },
    { key: "checkpoints", label: "ດ່ານຊາຍແດນ" },
    { key: "documents", label: "ເອກະສານ" },
  ];

  return (
    <div className="pt-[64px] bg-[#f8faff] dark:bg-[#0f111a]">
      <header className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col items-start gap-3 pb-3 px-6 w-full bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="flex flex-col items-start gap-1.5 w-full mt-4 mb-4">
          <nav
            className="flex items-center w-full"
            data-testid="breadcrumb-export-control"
          >
            <div className="inline-flex items-center gap-1.5">
              <span className="text-base text-[#64748b] dark:text-[#94a3b8]">
                ການດຳເນີນງານ
              </span>
              <span className="text-[#64748b] dark:text-[#94a3b8]">/</span>
              <span className="text-base text-[#4f46e5]">
                ການຄວບຄຸມການສົ່ງອອກ
              </span>
            </div>
          </nav>
          <h1
            className="font-semibold text-[#202020] dark:text-[#e2e8f0] text-2xl"
            data-testid="text-page-title"
          >
            ການຄວບຄຸມການສົ່ງອອກ
          </h1>
          <p className="text-sm text-[#64748b] mt-0.5 ">
            {language === "lo"
              ? "ຄວບຄຸມ ແລະ ອະນຸມັດການສົ່ງອອກແຮ່ທາດ ຕາມໂຄຕ້າ ແລະ ກົດໝາຍ"
              : "Control and approve mineral exports within quota limits and regulations"}
          </p>
        </div>
      </header>

      <main className="flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="flex flex-col gap-6 p-6 pt-1 pb-4">
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            data-testid="kpi-cards-export"
          >
            {KPI_CARDS.map((card) => (
              <Card
                key={card.id}
                className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-4 shadow-none"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className={`${card.color} rounded-lg p-2.5`}>
                    <card.icon className={`size-5 ${card.iconColor}`} />
                  </div>
                  {card.change && (
                    <div className="flex items-center gap-1 text-xs font-semibold text-[#16a34a]">
                      <TrendingUpIcon className="size-3.5" />
                      {card.change}
                    </div>
                  )}
                </div>
                <p className="font-bold text-[#202020] dark:text-[#e2e8f0] text-2xl">
                  {card.format === "dollar"
                    ? `$${(card.value / 1000000).toFixed(1)}M`
                    : card.value.toLocaleString()}
                  {card.unit && (
                    <span className="text-sm font-normal text-[#64748b] dark:text-[#94a3b8] ml-1">
                      {card.unit}
                    </span>
                  )}
                </p>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                  {card.label}
                </p>
              </Card>
            ))}
          </div>

          <Card
            className="bg-white dark:bg-[#1e2033] border border-[#e2e8f0] dark:border-[#2a2d45] rounded-xl p-5 shadow-none"
            data-testid="card-export-tabs"
          >
            <div className="flex items-center justify-between gap-4 mb-5 flex-wrap">
              <div
                className="flex items-center gap-1"
                data-testid="tabs-export"
              >
                {tabs.map((tab) => (
                  <Button
                    key={tab.key}
                    variant={activeTab === tab.key ? "default" : "ghost"}
                    className={
                      activeTab === tab.key ? "bg-[#4f46e5] text-white" : ""
                    }
                    onClick={() => {
                      setActiveTab(tab.key);
                      setTablePage(0);
                    }}
                    data-testid={`tab-${tab.key}`}
                  >
                    <span className="text-sm">{tab.label}</span>
                  </Button>
                ))}
              </div>
              {activeTab === "permits" && (
                <Button
                  className="bg-[#4f46e5] text-white"
                  data-testid="button-add-permit"
                >
                  <PlusIcon className="size-4 mr-1.5" />
                  <span className="text-sm">ເພີ່ມໃບອະນຸຍາດ</span>
                </Button>
              )}
            </div>

            {activeTab === "permits" && (
              <>
                <div
                  className="flex items-center gap-3 mb-4 flex-wrap"
                  data-testid="filters-export"
                >
                  <div className="relative flex-1 min-w-[200px]">
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                    <Input
                      placeholder="ຄົ້ນຫາບໍລິສັດ, ແຮ່ທາດ, ດ່ານ..."
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setTablePage(0);
                      }}
                      className="pl-10 text-sm"
                      data-testid="input-search"
                    />
                  </div>
                  <Select
                    value={mineralFilter}
                    onValueChange={(v) => {
                      setMineralFilter(v);
                      setTablePage(0);
                    }}
                  >
                    <SelectTrigger
                      className="w-[160px]"
                      data-testid="select-mineral-filter"
                    >
                      <FilterIcon className="size-3.5 mr-1.5 text-[#94a3b8]" />
                      <SelectValue placeholder="ແຮ່ທາດ" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">ທຸກແຮ່ທາດ</SelectItem>
                      <SelectItem value="ທອງຄຳ">ທອງຄຳ</SelectItem>
                      <SelectItem value="ທອງແດງ">ທອງແດງ</SelectItem>
                      <SelectItem value="ແຮ່ເຫຼັກ">ແຮ່ເຫຼັກ</SelectItem>
                      <SelectItem value="ຖ່ານຫີນ">ຖ່ານຫີນ</SelectItem>
                      <SelectItem value="ແຮ່ດີບຸກ">ແຮ່ດີບຸກ</SelectItem>
                      <SelectItem value="ທອງຄຳ/ທອງແດງ">ທອງຄຳ/ທອງແດງ</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select
                    value={countryFilter}
                    onValueChange={(v) => {
                      setCountryFilter(v);
                      setTablePage(0);
                    }}
                  >
                    <SelectTrigger
                      className="w-[160px]"
                      data-testid="select-country-filter"
                    >
                      <SelectValue placeholder="ປະເທດ" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">ທຸກປະເທດ</SelectItem>
                      <SelectItem value="ຈີນ">ຈີນ</SelectItem>
                      <SelectItem value="ຫວຽດນາມ">ຫວຽດນາມ</SelectItem>
                      <SelectItem value="ໄທ">ໄທ</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select
                    value={statusFilter}
                    onValueChange={(v) => {
                      setStatusFilter(v);
                      setTablePage(0);
                    }}
                  >
                    <SelectTrigger
                      className="w-[160px]"
                      data-testid="select-status-filter"
                    >
                      <SelectValue placeholder="ສະຖານະ" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">ທຸກສະຖານະ</SelectItem>
                      <SelectItem value="ອະນຸມັດ">ອະນຸມັດ</SelectItem>
                      <SelectItem value="ລໍຖ້າ">ລໍຖ້າ</SelectItem>
                      <SelectItem value="ປະຕິເສດ">ປະຕິເສດ</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full" data-testid="table-export-permits">
                    <thead>
                      <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d45]">
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          #
                        </th>
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ບໍລິສັດ
                        </th>
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ແຮ່ທາດ
                        </th>
                        <th className="px-4 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ປະລິມານ
                        </th>
                        <th className="px-4 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ລາຄາ
                        </th>
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ປະເທດ
                        </th>
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ດ່ານ/ທ່າເຮືອ
                        </th>
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ວັນທີ
                        </th>
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ສະຖານະ
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedPermits
                        .slice((pg1 - 1) * 10, pg1 * 10)
                        .map((row, idx) => (
                          <tr
                            key={row.id}
                            className="border-b border-[#f1f5f9] dark:border-[#1e2033] last:border-b-0"
                            data-testid={`row-permit-${row.id}`}
                          >
                            <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                              {tablePage * pageSize + idx + 1}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                              {row.company}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                              {row.mineral}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold text-right">
                              {formatNumber(row.quantity)}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold text-right">
                              {formatNumber(row.price)}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                              {row.country}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                              {row.checkpoint}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                              {row.date}
                            </td>
                            <td className="px-4 py-3">
                              <Badge
                                className={`text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate ${getStatusBadgeClass(row.status)}`}
                                data-testid={`badge-status-${row.id}`}
                              >
                                {row.status}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-[#e2e8f0] dark:border-[#2a2d45] flex-wrap">
                    <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                      ໜ້າ {tablePage + 1} / {totalPages} (
                      {formatNumber(filteredPermits.length)} ລາຍການ)
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={tablePage === 0}
                        onClick={() => setTablePage((p) => Math.max(0, p - 1))}
                        data-testid="button-prev-page"
                      >
                        <ChevronLeftIcon className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={tablePage >= totalPages - 1}
                        onClick={() =>
                          setTablePage((p) => Math.min(totalPages - 1, p + 1))
                        }
                        data-testid="button-next-page"
                      >
                        <ChevronRightIcon className="size-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}

            {activeTab === "checkpoints" && (
              <div className="overflow-x-auto">
                <table className="w-full" data-testid="table-checkpoints">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d45]">
                      <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        #
                      </th>
                      <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ຊື່ດ່ານ
                      </th>
                      <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ແຂວງ
                      </th>
                      <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ປະເທດຊາຍແດນ
                      </th>
                      <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ປະເພດ
                      </th>
                      <th className="px-4 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ປະລິມານ
                      </th>
                      <th className="px-4 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ໃບອະນຸຍາດ
                      </th>
                      <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                        ສະຖານະ
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {CHECKPOINT_DATA_DB.slice((pg2 - 1) * 10, pg2 * 10).map(
                      (row, idx) => (
                        <tr
                          key={row.id}
                          className="border-b border-[#f1f5f9] dark:border-[#1e2033] last:border-b-0"
                          data-testid={`row-checkpoint-${row.id}`}
                        >
                          <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                            {row.name}
                          </td>
                          <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            {row.province}
                          </td>
                          <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            {row.country}
                          </td>
                          <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                            {row.type}
                          </td>
                          <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold text-right">
                            {formatNumber(row.volume)}
                          </td>
                          <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold text-right">
                            {row.permits}
                          </td>
                          <td className="px-4 py-3">
                            <Badge
                              className={`text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate ${getStatusBadgeClass(row.status)}`}
                              data-testid={`badge-checkpoint-status-${row.id}`}
                            >
                              {row.status}
                            </Badge>
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === "documents" && (
              <>
                <div className="flex items-center gap-3 mb-4 flex-wrap">
                  <div className="relative flex-1 min-w-[200px]">
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                    <Input
                      placeholder="ຄົ້ນຫາເລກເອກະສານ, ບໍລິສັດ..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10 text-sm"
                      data-testid="input-search-documents"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full" data-testid="table-documents">
                    <thead>
                      <tr className="border-b border-[#e2e8f0] dark:border-[#2a2d45]">
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          #
                        </th>
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ເລກເອກະສານ
                        </th>
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ບໍລິສັດ
                        </th>
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ປະເພດເອກະສານ
                        </th>
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ວັນທີ
                        </th>
                        <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                          ສະຖານະ
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDocuments
                        .slice((pg3 - 1) * 10, pg3 * 10)
                        .map((row, idx) => (
                          <tr
                            key={row.id}
                            className="border-b border-[#f1f5f9] dark:border-[#1e2033] last:border-b-0"
                            data-testid={`row-document-${row.id}`}
                          >
                            <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#4f46e5] font-medium">
                              {row.docNo}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                              {row.company}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                              {row.type}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                              {row.date}
                            </td>
                            <td className="px-4 py-3">
                              <Badge
                                className={`text-xs font-normal px-2 py-0.5 no-default-hover-elevate no-default-active-elevate ${getStatusBadgeClass(row.status)}`}
                                data-testid={`badge-doc-status-${row.id}`}
                              >
                                {row.status}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
};

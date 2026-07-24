import { useState, useMemo, useRef, useEffect } from "react";
import { formatNumber } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  DollarSignIcon,
  ShoppingCartIcon,
  GlobeIcon,
  BarChart3Icon,
  SearchIcon,
  FilterIcon,
  PlusIcon,
  CalendarIcon,
  UsersIcon,
  ArrowUpDownIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";

const salesRecords = [
  {
    id: 1,
    seller: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    mineral: "ທອງຄຳ",
    quantity: 850,
    unit: "kg",
    price: 62500,
    buyer: "China Gold International",
    date: "2025-03-01",
    country: "ຈີນ",
    type: "ສົ່ງອອກ",
  },
  {
    id: 2,
    seller: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    mineral: "ທອງແດງ",
    quantity: 12500,
    unit: "ໂຕນ",
    price: 8430,
    buyer: "Vietnam Copper Corp",
    date: "2025-03-01",
    country: "ຫວຽດນາມ",
    type: "ສົ່ງອອກ",
  },
  {
    id: 3,
    seller: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    mineral: "ທອງຄຳ",
    quantity: 620,
    unit: "kg",
    price: 63200,
    buyer: "Thai Precious Metals Ltd",
    date: "2025-02-28",
    country: "ໄທ",
    type: "ສົ່ງອອກ",
  },
  {
    id: 4,
    seller: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: 45000,
    unit: "ໂຕນ",
    price: 112,
    buyer: "Kunming Steel Group",
    date: "2025-02-27",
    country: "ຈີນ",
    type: "ສົ່ງອອກ",
  },
  {
    id: 5,
    seller: "ບໍລິສັດ ຄຳເຟືອງ",
    mineral: "ທອງຄຳ",
    quantity: 380,
    unit: "kg",
    price: 61800,
    buyer: "Hanoi Gold Trading",
    date: "2025-02-26",
    country: "ຫວຽດນາມ",
    type: "ສົ່ງອອກ",
  },
  {
    id: 6,
    seller: "ລາວ ມິເນີລາວ ກຣຸບ",
    mineral: "ຖ່ານຫີນ",
    quantity: 28000,
    unit: "ໂຕນ",
    price: 135,
    buyer: "ບໍລິສັດ ໄຟຟ້າລາວ",
    date: "2025-02-25",
    country: "ລາວ",
    type: "ພາຍໃນ",
  },
  {
    id: 7,
    seller: "ບໍລິສັດ ຊັບພະຍາກອນ",
    mineral: "ຫີນກາວ",
    quantity: 15600,
    unit: "ໂຕນ",
    price: 45,
    buyer: "ບໍລິສັດ ຊີມັງລາວ",
    date: "2025-02-24",
    country: "ລາວ",
    type: "ພາຍໃນ",
  },
  {
    id: 8,
    seller: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    mineral: "ແຮ່ດີບຸກ",
    quantity: 3200,
    unit: "ໂຕນ",
    price: 28800,
    buyer: "Yunnan Tin Co Ltd",
    date: "2025-02-23",
    country: "ຈີນ",
    type: "ສົ່ງອອກ",
  },
  {
    id: 9,
    seller: "ບໍລິສັດ ທອງຄຳລາວ",
    mineral: "ທອງຄຳ",
    quantity: 450,
    unit: "kg",
    price: 62100,
    buyer: "Bangkok Gold Exchange",
    date: "2025-02-22",
    country: "ໄທ",
    type: "ສົ່ງອອກ",
  },
  {
    id: 10,
    seller: "ບໍລິສັດ ແຮ່ທາດສະອາດ",
    mineral: "ຊີມັງ",
    quantity: 22000,
    unit: "ໂຕນ",
    price: 85,
    buyer: "ບໍລິສັດ ກໍ່ສ້າງລາວ",
    date: "2025-02-21",
    country: "ລາວ",
    type: "ພາຍໃນ",
  },
  {
    id: 11,
    seller: "ບໍລິສັດ ພູຄຳ ມາຍນິ້ງ",
    mineral: "ທອງແດງ",
    quantity: 8900,
    unit: "ໂຕນ",
    price: 8250,
    buyer: "Guangdong Metals Import",
    date: "2025-02-20",
    country: "ຈີນ",
    type: "ສົ່ງອອກ",
  },
  {
    id: 12,
    seller: "ບໍລິສັດ ນາກາຍ ມິເນີລາວ",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: 32000,
    unit: "ໂຕນ",
    price: 108,
    buyer: "Vietnam Steel Corporation",
    date: "2025-02-19",
    country: "ຫວຽດນາມ",
    type: "ສົ່ງອອກ",
  },
];

const buyersData = [
  {
    id: 1,
    name: "China Gold International",
    country: "ຈີນ",
    mineral: "ທອງຄຳ",
    totalVolume: "1,470 kg",
    totalValue: "$91,875,000",
    transactions: 5,
  },
  {
    id: 2,
    name: "Kunming Steel Group",
    country: "ຈີນ",
    mineral: "ແຮ່ເຫຼັກ",
    totalVolume: "125,000 ໂຕນ",
    totalValue: "$14,000,000",
    transactions: 8,
  },
  {
    id: 3,
    name: "Vietnam Copper Corp",
    country: "ຫວຽດນາມ",
    mineral: "ທອງແດງ",
    totalVolume: "35,000 ໂຕນ",
    totalValue: "$295,050,000",
    transactions: 6,
  },
  {
    id: 4,
    name: "Thai Precious Metals Ltd",
    country: "ໄທ",
    mineral: "ທອງຄຳ",
    totalVolume: "980 kg",
    totalValue: "$61,936,000",
    transactions: 4,
  },
  {
    id: 5,
    name: "Yunnan Tin Co Ltd",
    country: "ຈີນ",
    mineral: "ແຮ່ດີບຸກ",
    totalVolume: "8,500 ໂຕນ",
    totalValue: "$244,800,000",
    transactions: 3,
  },
  {
    id: 6,
    name: "Hanoi Gold Trading",
    country: "ຫວຽດນາມ",
    mineral: "ທອງຄຳ",
    totalVolume: "720 kg",
    totalValue: "$44,496,000",
    transactions: 3,
  },
  {
    id: 7,
    name: "Guangdong Metals Import",
    country: "ຈີນ",
    mineral: "ທອງແດງ",
    totalVolume: "22,000 ໂຕນ",
    totalValue: "$181,500,000",
    transactions: 5,
  },
  {
    id: 8,
    name: "Bangkok Gold Exchange",
    country: "ໄທ",
    mineral: "ທອງຄຳ",
    totalVolume: "650 kg",
    totalValue: "$40,365,000",
    transactions: 2,
  },
  {
    id: 9,
    name: "Vietnam Steel Corporation",
    country: "ຫວຽດນາມ",
    mineral: "ແຮ່ເຫຼັກ",
    totalVolume: "85,000 ໂຕນ",
    totalValue: "$9,180,000",
    transactions: 4,
  },
  {
    id: 10,
    name: "ບໍລິສັດ ໄຟຟ້າລາວ",
    country: "ລາວ",
    mineral: "ຖ່ານຫີນ",
    totalVolume: "68,000 ໂຕນ",
    totalValue: "$9,180,000",
    transactions: 6,
  },
];

const pricesData = [
  {
    mineral: "ທອງຄຳ (Gold)",
    unit: "$/kg",
    currentPrice: 62500,
    previousPrice: 58900,
    change: "+6.1%",
    up: true,
  },
  {
    mineral: "ທອງແດງ (Copper)",
    unit: "$/ໂຕນ",
    currentPrice: 8430,
    previousPrice: 8150,
    change: "+3.4%",
    up: true,
  },
  {
    mineral: "ແຮ່ເຫຼັກ (Iron Ore)",
    unit: "$/ໂຕນ",
    currentPrice: 112,
    previousPrice: 118,
    change: "-5.1%",
    up: false,
  },
  {
    mineral: "ຖ່ານຫີນ (Coal)",
    unit: "$/ໂຕນ",
    currentPrice: 135,
    previousPrice: 128,
    change: "+5.5%",
    up: true,
  },
  {
    mineral: "ແຮ່ດີບຸກ (Tin)",
    unit: "$/ໂຕນ",
    currentPrice: 28800,
    previousPrice: 27200,
    change: "+5.9%",
    up: true,
  },
  {
    mineral: "ຫີນກາວ (Limestone)",
    unit: "$/ໂຕນ",
    currentPrice: 45,
    previousPrice: 43,
    change: "+4.7%",
    up: true,
  },
  {
    mineral: "ຊີມັງ (Cement)",
    unit: "$/ໂຕນ",
    currentPrice: 85,
    previousPrice: 82,
    change: "+3.7%",
    up: true,
  },
];

const TABS = [
  { id: "records", label: "ບັນທຶກການຂາຍ" },
  { id: "buyers", label: "ຜູ້ຊື້" },
  { id: "prices", label: "ລາຄາ" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const MINERAL_FILTERS = [
  "ທັງໝົດ",
  "ທອງຄຳ",
  "ທອງແດງ",
  "ແຮ່ເຫຼັກ",
  "ຖ່ານຫີນ",
  "ແຮ່ດີບຸກ",
  "ຫີນກາວ",
  "ຊີມັງ",
];
const TYPE_FILTERS = ["ທັງໝົດ", "ສົ່ງອອກ", "ພາຍໃນ"];

const kpiCards = [
  {
    id: "total-sales",
    label: "ຍອດຂາຍລວມ",
    value: "$485,250,000",
    change: "+9.2%",
    up: true,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
    icon: DollarSignIcon,
  },
  {
    id: "export-sales",
    label: "ຍອດສົ່ງອອກ",
    value: "$412,680,000",
    change: "+11.5%",
    up: true,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
    icon: GlobeIcon,
  },
  {
    id: "domestic-sales",
    label: "ຍອດຂາຍພາຍໃນ",
    value: "$72,570,000",
    change: "+3.8%",
    up: true,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
    icon: ShoppingCartIcon,
  },
  {
    id: "transactions-count",
    label: "ຈຳນວນທຸລະກຳ",
    value: "1,284",
    change: "+7.1%",
    up: true,
    color: "bg-[#faf5ff]",
    iconColor: "text-[#7c3aed]",
    icon: BarChart3Icon,
  },
];

const SM_PAGE_SIZE = 8;

export const SalesMonitoringPage = (): JSX.Element => {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "lo";
  const isLo = language === "lo";
  const [activeTab, setActiveTab] = useState<TabId>("records");
  const [searchQuery, setSearchQuery] = useState("");
  const [mineralFilter, setMineralFilter] = useState("ທັງໝົດ");
  const [typeFilter, setTypeFilter] = useState("ທັງໝົດ");
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);
  const [pg3, setPg3] = useState(1);
  const [colVis1, setColVis1] = useState({
    price: true,
    buyer: true,
    country: true,
    type: true,
    date: true,
  });
  const [showColSet1, setShowColSet1] = useState(false);
  const colSet1Ref = useRef<HTMLDivElement>(null);
  const [colVis2, setColVis2] = useState({
    quantity: true,
    value: true,
    country: true,
  });
  const [showColSet2, setShowColSet2] = useState(false);
  const colSet2Ref = useRef<HTMLDivElement>(null);
  const [colVis3, setColVis3] = useState({ unit: true, pctChange: true });
  const [showColSet3, setShowColSet3] = useState(false);
  const colSet3Ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSet1Ref.current && !colSet1Ref.current.contains(e.target as Node))
        setShowColSet1(false);
    };
    if (showColSet1) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet1]);
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSet2Ref.current && !colSet2Ref.current.contains(e.target as Node))
        setShowColSet2(false);
    };
    if (showColSet2) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet2]);
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSet3Ref.current && !colSet3Ref.current.contains(e.target as Node))
        setShowColSet3(false);
    };
    if (showColSet3) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet3]);

  const filteredRecords = useMemo(() => {
    return salesRecords.filter((r) => {
      const matchesSearch =
        !searchQuery ||
        normalizeSearchText(r.seller).includes(normalizeSearchText(searchQuery)) ||
        normalizeSearchText(r.buyer).includes(normalizeSearchText(searchQuery)) ||
        r.mineral.includes(searchQuery);
      const matchesMineral =
        mineralFilter === "ທັງໝົດ" || r.mineral === mineralFilter;
      const matchesType = typeFilter === "ທັງໝົດ" || r.type === typeFilter;
      return matchesSearch && matchesMineral && matchesType;
    });
  }, [searchQuery, mineralFilter, typeFilter]);

  const filteredBuyers = useMemo(() => {
    return buyersData.filter((b) => {
      const matchesSearch =
        !searchQuery ||
        normalizeSearchText(b.name).includes(normalizeSearchText(searchQuery)) ||
        b.country.includes(searchQuery);
      return matchesSearch;
    });
  }, [searchQuery]);

  return (
    <div className="pt-[64px] bg-[#f8faff] dark:bg-[#0f111a]">
      <header
        className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col items-start gap-3 pb-3 px-6 w-full bg-[#f8faff] dark:bg-[#0f111a]"
        data-testid="header-sales-monitoring"
      >
        <div className="flex flex-col items-start gap-1.5 w-full mt-4 mb-4">
          <nav
            className="flex items-center w-full"
            data-testid="breadcrumb-sales"
          >
            <div className="inline-flex items-center gap-1.5">
              <span className="text-base text-[#64748b] dark:text-[#94a3b8]">
                ການດຳເນີນງານ
              </span>
              <span className="text-[#64748b] dark:text-[#94a3b8]">/</span>
              <span className="text-base text-[#4f46e5] font-medium">
                ການຕິດຕາມການຂາຍ
              </span>
            </div>
          </nav>
          <div className="flex items-center gap-3 w-full flex-wrap">
            <div className="flex-1">
              <h1
                className="flex items-center font-semibold text-[#202020] dark:text-[#e2e8f0] text-2xl"
                data-testid="text-page-title"
              >
                ການຕິດຕາມການຂາຍແຮ່
              </h1>
              <p className="text-sm text-[#64748b] mt-0.5 ">
                {language === "lo"
                  ? "ຕິດຕາມ ແລະ ບັນທຶກການຂາຍແຮ່ທາດທຸກລາຍການຈາກທຸກໂຄງການ"
                  : "Monitor and record all mineral sales transactions across all projects"}
              </p>
            </div>
            <Button data-testid="button-add-sale" size="default">
              <PlusIcon className="size-4 mr-1.5" />
              <span className="">{isLo ? "ເພີ່ມບັນທຶກການຂາຍ" : "Add Sale Record"}</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="flex flex-col gap-6 p-6 pt-1 pb-4">
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            data-testid="section-kpi-cards"
          >
            {kpiCards.map((card) => (
              <Card
                key={card.id}
                className="border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-xl p-4 bg-white dark:bg-[#1e1e2e] shadow-none"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between mb-3 gap-2">
                  <div className={`${card.color} rounded-lg p-2.5`}>
                    <card.icon className={`size-5 ${card.iconColor}`} />
                  </div>
                  <div
                    className={`flex items-center gap-1 text-xs font-semibold ${card.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  >
                    {card.up ? (
                      <TrendingUpIcon className="size-3.5" />
                    ) : (
                      <TrendingDownIcon className="size-3.5" />
                    )}
                    {card.change}
                  </div>
                </div>
                <p
                  className="font-bold text-[#202020] dark:text-[#e2e8f0] text-2xl"
                  data-testid={`text-kpi-value-${card.id}`}
                >
                  {card.value}
                </p>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                  {card.label}
                </p>
              </Card>
            ))}
          </div>

          <Card
            className="border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-xl bg-white dark:bg-[#1e1e2e] shadow-none"
            data-testid="section-tabs"
          >
            <div className="flex items-center gap-1 border-b border-[#e2e8f0] dark:border-[#2e2e3e] px-5 pt-4">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors ${
                    activeTab === tab.id
                      ? "text-[#4f46e5] border-b-2 border-[#4f46e5] bg-[#eef2ff] dark:bg-[#4f46e5]/10"
                      : "text-[#64748b] dark:text-[#94a3b8] hover-elevate"
                  }`}
                  data-testid={`tab-${tab.id}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-5">
              <div className="flex items-center gap-3 mb-5 flex-wrap">
                <div className="relative flex-1 min-w-[200px]">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#64748b] dark:text-[#94a3b8]" />
                  <Input
                    placeholder="ຄົ້ນຫາ..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPg1(1);
                      setPg2(1);
                      setPg3(1);
                    }}
                    className="pl-9 bg-[#f8faff] dark:bg-[#0f111a] border-[#e2e8f0] dark:border-[#2e2e3e] "
                    data-testid="input-search"
                  />
                </div>
                {activeTab === "records" && (
                  <div className="relative" ref={colSet1Ref}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2e2e3e] text-[#64748b]"
                      onClick={() => setShowColSet1((p) => !p)}
                    >
                      <SlidersHorizontalIcon className="size-4" />
                      <span className="hidden sm:inline ">{isLo ? "ຖັນ" : "Columns"}</span>
                    </Button>
                    {showColSet1 && (
                      <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1e1e2e] border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-xl z-50 py-2 shadow-lg">
                        {(
                          ["price", "buyer", "country", "type", "date"] as const
                        ).map((key) => (
                          <button
                            key={key}
                            onClick={() =>
                              setColVis1((p) => ({ ...p, [key]: !p[key] }))
                            }
                            className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                          >
                            <span className="text-sm text-[#1e293b] dark:text-white ">
                              {
                                {
                                  price: "ລາຄາ",
                                  buyer: "ຜູ້ຊື້",
                                  country: "ປະເທດ",
                                  type: "ປະເພດ",
                                  date: "ວັນທີ",
                                }[key]
                              }
                            </span>
                            <div
                              className={`w-4 h-4 rounded border flex items-center justify-center ${colVis1[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                            >
                              {colVis1[key] && (
                                <span className="text-white text-[10px] font-bold">
                                  ✓
                                </span>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {activeTab === "buyers" && (
                  <div className="relative" ref={colSet2Ref}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2e2e3e] text-[#64748b]"
                      onClick={() => setShowColSet2((p) => !p)}
                    >
                      <SlidersHorizontalIcon className="size-4" />
                      <span className="hidden sm:inline ">{isLo ? "ຖັນ" : "Columns"}</span>
                    </Button>
                    {showColSet2 && (
                      <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1e1e2e] border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-xl z-50 py-2 shadow-lg">
                        {(["quantity", "value", "country"] as const).map(
                          (key) => (
                            <button
                              key={key}
                              onClick={() =>
                                setColVis2((p) => ({ ...p, [key]: !p[key] }))
                              }
                              className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                            >
                              <span className="text-sm text-[#1e293b] dark:text-white ">
                                {
                                  {
                                    quantity: "ປະລິມານ",
                                    value: "ມູນຄ່າ",
                                    country: "ປະເທດ",
                                  }[key]
                                }
                              </span>
                              <div
                                className={`w-4 h-4 rounded border flex items-center justify-center ${colVis2[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                              >
                                {colVis2[key] && (
                                  <span className="text-white text-[10px] font-bold">
                                    ✓
                                  </span>
                                )}
                              </div>
                            </button>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                )}
                {activeTab === "prices" && (
                  <div className="relative" ref={colSet3Ref}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2e2e3e] text-[#64748b]"
                      onClick={() => setShowColSet3((p) => !p)}
                    >
                      <SlidersHorizontalIcon className="size-4" />
                      <span className="hidden sm:inline ">{isLo ? "ຖັນ" : "Columns"}</span>
                    </Button>
                    {showColSet3 && (
                      <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1e1e2e] border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-xl z-50 py-2 shadow-lg">
                        {(["unit", "pctChange"] as const).map((key) => (
                          <button
                            key={key}
                            onClick={() =>
                              setColVis3((p) => ({ ...p, [key]: !p[key] }))
                            }
                            className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                          >
                            <span className="text-sm text-[#1e293b] dark:text-white ">
                              {{ unit: "ຫົວໜ່ວຍ", pctChange: "ປ່ຽນ%" }[key]}
                            </span>
                            <div
                              className={`w-4 h-4 rounded border flex items-center justify-center ${colVis3[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                            >
                              {colVis3[key] && (
                                <span className="text-white text-[10px] font-bold">
                                  ✓
                                </span>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {activeTab === "records" && (
                  <>
                    <div className="flex items-center gap-1.5 bg-white dark:bg-[#1e1e2e] border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-lg px-3 py-1.5">
                      <FilterIcon className="size-4 text-[#64748b] dark:text-[#94a3b8]" />
                      <select
                        className="bg-transparent text-sm text-[#202020] dark:text-[#e2e8f0] outline-none cursor-pointer"
                        value={mineralFilter}
                        onChange={(e) => setMineralFilter(e.target.value)}
                        data-testid="select-mineral-filter"
                      >
                        {MINERAL_FILTERS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-1.5 bg-white dark:bg-[#1e1e2e] border border-[#e2e8f0] dark:border-[#2e2e3e] rounded-lg px-3 py-1.5">
                      <ArrowUpDownIcon className="size-4 text-[#64748b] dark:text-[#94a3b8]" />
                      <select
                        className="bg-transparent text-sm text-[#202020] dark:text-[#e2e8f0] outline-none cursor-pointer"
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value)}
                        data-testid="select-type-filter"
                      >
                        {TYPE_FILTERS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>

              {activeTab === "records" && (
                <div>
                  <div className="overflow-x-auto">
                    <table className="w-full" data-testid="table-sales-records">
                      <thead>
                        <tr className="border-b border-[#e2e8f0] dark:border-[#2e2e3e] bg-[#f8fafc] dark:bg-[#141625]">
                          <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs w-10">
                            ລຳດັບ
                          </th>
                          <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                            ບໍລິສັດຂາຍ
                          </th>
                          <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                            ແຮ່ທາດ
                          </th>
                          <th className="px-4 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                            ປະລິມານ
                          </th>
                          {colVis1.price && (
                            <th className="px-4 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                              ລາຄາ
                            </th>
                          )}
                          {colVis1.buyer && (
                            <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                              ຜູ້ຊື້
                            </th>
                          )}
                          {colVis1.country && (
                            <th className="px-4 py-3 text-left font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                              ປະເທດ
                            </th>
                          )}
                          {colVis1.type && (
                            <th className="px-4 py-3 text-center font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                              ປະເພດ
                            </th>
                          )}
                          {colVis1.date && (
                            <th className="px-4 py-3 text-right font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                              ວັນທີ
                            </th>
                          )}
                          <th className="px-4 py-3 text-center font-normal text-[#64748b] dark:text-[#94a3b8] text-xs">
                            ຈັດການ
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredRecords
                          .slice((pg1 - 1) * SM_PAGE_SIZE, pg1 * SM_PAGE_SIZE)
                          .map((row, i) => (
                            <tr
                              key={row.id}
                              className="border-b border-[#f1f5f9] dark:border-[#1e1e2e] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                              data-testid={`row-sale-${row.id}`}
                            >
                              <td className="px-4 py-3 text-[#94a3b8] text-xs">
                                {(pg1 - 1) * SM_PAGE_SIZE + i + 1}
                              </td>
                              <td className="px-4 py-3 font-medium text-sm text-[#202020] dark:text-[#e2e8f0]">
                                {row.seller}
                              </td>
                              <td className="px-4 py-3">
                                <Badge className="bg-[#eef2ff] text-[#4f46e5] text-xs font-normal px-2 py-0.5">
                                  {row.mineral}
                                </Badge>
                              </td>
                              <td className="px-4 py-3 text-right text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
                                {row.quantity.toLocaleString()} {row.unit}
                              </td>
                              {colVis1.price && (
                                <td className="px-4 py-3 text-right text-sm text-[#202020] dark:text-[#e2e8f0]">
                                  ${row.price.toLocaleString()}
                                </td>
                              )}
                              {colVis1.buyer && (
                                <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0]">
                                  {row.buyer}
                                </td>
                              )}
                              {colVis1.country && (
                                <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                                  {row.country}
                                </td>
                              )}
                              {colVis1.type && (
                                <td className="px-4 py-3 text-center">
                                  <Badge
                                    className={`text-xs font-normal px-2 py-0.5 ${row.type === "ສົ່ງອອກ" ? "bg-[#dcfce7] text-[#16a34a]" : "bg-[#fff7ed] text-[#ea580c]"}`}
                                  >
                                    {row.type}
                                  </Badge>
                                </td>
                              )}
                              {colVis1.date && (
                                <td className="px-4 py-3 text-right text-sm text-[#64748b] dark:text-[#94a3b8]">
                                  {row.date}
                                </td>
                              )}
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-center gap-1">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                                  >
                                    <EyeIcon className="w-3 h-3" />
                                    <span className="">{isLo ? "ເບິ່ງ" : "View"}</span>
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                                  >
                                    <PencilIcon className="w-3 h-3" />
                                    <span className="">{isLo ? "ແກ້ໄຂ" : "Edit"}</span>
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                                  >
                                    <Trash2Icon className="w-3 h-3" />
                                    <span className="">{isLo ? "ລຶບ" : "Delete"}</span>
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                    {filteredRecords.length === 0 && (
                      <div
                        className="text-center py-8 text-sm text-[#64748b]"
                        data-testid="text-no-results"
                      >
                        ບໍ່ພົບຂໍ້ມູນ
                      </div>
                    )}
                  </div>
                  <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2e2e3e] flex flex-col sm:flex-row items-center justify-between gap-3">
                    <span className="text-sm text-[#64748b]">{`ສະແດງ ${filteredRecords.length > 0 ? (pg1 - 1) * SM_PAGE_SIZE + 1 : 0}–${Math.min(pg1 * SM_PAGE_SIZE, filteredRecords.length)} ຈາກ ${formatNumber(filteredRecords.length)} ລາຍການ`}</span>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                        disabled={pg1 === 1}
                        onClick={() => setPg1((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeftIcon className="w-4 h-4" />
                      </Button>
                      {Array.from(
                        {
                          length: Math.max(
                            1,
                            Math.ceil(filteredRecords.length / SM_PAGE_SIZE),
                          ),
                        },
                        (_, i) => i + 1,
                      ).map((pg) => (
                        <Button
                          key={pg}
                          variant={pg === pg1 ? "default" : "outline"}
                          size="icon"
                          className={`size-8 rounded-lg text-xs ${pg === pg1 ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                          onClick={() => setPg1(pg)}
                        >
                          {pg}
                        </Button>
                      ))}
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                        disabled={
                          pg1 ===
                          Math.max(
                            1,
                            Math.ceil(filteredRecords.length / SM_PAGE_SIZE),
                          )
                        }
                        onClick={() =>
                          setPg1((p) =>
                            Math.min(
                              Math.max(
                                1,
                                Math.ceil(
                                  filteredRecords.length / SM_PAGE_SIZE,
                                ),
                              ),
                              p + 1,
                            ),
                          )
                        }
                      >
                        <ChevronRightIcon className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "buyers" && (
                <div>
                  <div className="overflow-x-auto">
                    <table className="w-full" data-testid="table-buyers">
                      <thead>
                        <tr className="border-b border-[#e2e8f0] dark:border-[#2e2e3e] bg-[#f8fafc] dark:bg-[#141625]">
                          <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs w-10">
                            ລຳດັບ
                          </th>
                          <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs">
                            ຜູ້ຊື້
                          </th>
                          {colVis2.country && (
                            <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs">
                              ປະເທດ
                            </th>
                          )}
                          <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs">
                            ແຮ່ທາດ
                          </th>
                          {colVis2.quantity && (
                            <th className="px-4 py-3 text-right font-normal text-[#64748b] text-xs">
                              ປະລິມານ
                            </th>
                          )}
                          {colVis2.value && (
                            <th className="px-4 py-3 text-right font-normal text-[#64748b] text-xs">
                              ມູນຄ່າ
                            </th>
                          )}
                          <th className="px-4 py-3 text-right font-normal text-[#64748b] text-xs">
                            ທຸລະກຳ
                          </th>
                          <th className="px-4 py-3 text-center font-normal text-[#64748b] text-xs">
                            ຈັດການ
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBuyers
                          .slice((pg2 - 1) * SM_PAGE_SIZE, pg2 * SM_PAGE_SIZE)
                          .map((buyer, i) => (
                            <tr
                              key={buyer.id}
                              className="border-b border-[#f1f5f9] dark:border-[#1e1e2e] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                              data-testid={`row-buyer-${buyer.id}`}
                            >
                              <td className="px-4 py-3 text-[#94a3b8] text-xs">
                                {(pg2 - 1) * SM_PAGE_SIZE + i + 1}
                              </td>
                              <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                                {buyer.name}
                              </td>
                              {colVis2.country && (
                                <td className="px-4 py-3">
                                  <Badge className="bg-[#f0fdf4] text-[#16a34a] text-xs font-normal px-2 py-0.5">
                                    {buyer.country}
                                  </Badge>
                                </td>
                              )}
                              <td className="px-4 py-3">
                                <Badge className="bg-[#eef2ff] text-[#4f46e5] text-xs font-normal px-2 py-0.5">
                                  {buyer.mineral}
                                </Badge>
                              </td>
                              {colVis2.quantity && (
                                <td className="px-4 py-3 text-right text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
                                  {formatNumber(buyer.totalVolume)}
                                </td>
                              )}
                              {colVis2.value && (
                                <td className="px-4 py-3 text-right text-sm font-semibold text-[#4f46e5]">
                                  {formatNumber(buyer.totalValue)}
                                </td>
                              )}
                              <td className="px-4 py-3 text-right text-sm text-[#64748b]">
                                {buyer.transactions}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-center gap-1">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                                  >
                                    <EyeIcon className="w-3 h-3" />
                                    <span className="">{isLo ? "ເບິ່ງ" : "View"}</span>
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                                  >
                                    <PencilIcon className="w-3 h-3" />
                                    <span className="">{isLo ? "ແກ້ໄຂ" : "Edit"}</span>
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                                  >
                                    <Trash2Icon className="w-3 h-3" />
                                    <span className="">{isLo ? "ລຶບ" : "Delete"}</span>
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                    {filteredBuyers.length === 0 && (
                      <div
                        className="text-center py-8 text-sm text-[#64748b]"
                        data-testid="text-no-buyers"
                      >
                        ບໍ່ພົບຂໍ້ມູນ
                      </div>
                    )}
                  </div>
                  <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2e2e3e] flex flex-col sm:flex-row items-center justify-between gap-3">
                    <span className="text-sm text-[#64748b]">{`ສະແດງ ${filteredBuyers.length > 0 ? (pg2 - 1) * SM_PAGE_SIZE + 1 : 0}–${Math.min(pg2 * SM_PAGE_SIZE, filteredBuyers.length)} ຈາກ ${formatNumber(filteredBuyers.length)} ລາຍການ`}</span>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                        disabled={pg2 === 1}
                        onClick={() => setPg2((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeftIcon className="w-4 h-4" />
                      </Button>
                      {Array.from(
                        {
                          length: Math.max(
                            1,
                            Math.ceil(filteredBuyers.length / SM_PAGE_SIZE),
                          ),
                        },
                        (_, i) => i + 1,
                      ).map((pg) => (
                        <Button
                          key={pg}
                          variant={pg === pg2 ? "default" : "outline"}
                          size="icon"
                          className={`size-8 rounded-lg text-xs ${pg === pg2 ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                          onClick={() => setPg2(pg)}
                        >
                          {pg}
                        </Button>
                      ))}
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                        disabled={
                          pg2 ===
                          Math.max(
                            1,
                            Math.ceil(filteredBuyers.length / SM_PAGE_SIZE),
                          )
                        }
                        onClick={() =>
                          setPg2((p) =>
                            Math.min(
                              Math.max(
                                1,
                                Math.ceil(filteredBuyers.length / SM_PAGE_SIZE),
                              ),
                              p + 1,
                            ),
                          )
                        }
                      >
                        <ChevronRightIcon className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "prices" && (
                <div>
                  <div className="overflow-x-auto">
                    <table className="w-full" data-testid="table-prices">
                      <thead>
                        <tr className="border-b border-[#e2e8f0] dark:border-[#2e2e3e] bg-[#f8fafc] dark:bg-[#141625]">
                          <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs w-10">
                            ລຳດັບ
                          </th>
                          <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs">
                            ແຮ່ທາດ
                          </th>
                          {colVis3.unit && (
                            <th className="px-4 py-3 text-left font-normal text-[#64748b] text-xs">
                              ຫົວໜ່ວຍ
                            </th>
                          )}
                          <th className="px-4 py-3 text-right font-normal text-[#64748b] text-xs">
                            ລາຄາປັດຈຸບັນ
                          </th>
                          <th className="px-4 py-3 text-right font-normal text-[#64748b] text-xs">
                            ລາຄາກ່ອນ
                          </th>
                          {colVis3.pctChange && (
                            <th className="px-4 py-3 text-right font-normal text-[#64748b] text-xs">
                              ການປ່ຽນແປງ
                            </th>
                          )}
                          <th className="px-4 py-3 text-center font-normal text-[#64748b] text-xs">
                            ຈັດການ
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {pricesData
                          .slice((pg3 - 1) * SM_PAGE_SIZE, pg3 * SM_PAGE_SIZE)
                          .map((price, i) => (
                            <tr
                              key={i}
                              className="border-b border-[#f1f5f9] dark:border-[#1e1e2e] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"
                              data-testid={`row-price-${i}`}
                            >
                              <td className="px-4 py-3 text-[#94a3b8] text-xs">
                                {(pg3 - 1) * SM_PAGE_SIZE + i + 1}
                              </td>
                              <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                                {price.mineral}
                              </td>
                              {colVis3.unit && (
                                <td className="px-4 py-3 text-sm text-[#64748b]">
                                  {price.unit}
                                </td>
                              )}
                              <td className="px-4 py-3 text-right text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
                                ${price.currentPrice.toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right text-sm text-[#64748b]">
                                ${price.previousPrice.toLocaleString()}
                              </td>
                              {colVis3.pctChange && (
                                <td className="px-4 py-3 text-right">
                                  <div
                                    className={`inline-flex items-center gap-1 text-sm font-semibold ${price.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                                  >
                                    {price.up ? (
                                      <TrendingUpIcon className="size-3.5" />
                                    ) : (
                                      <TrendingDownIcon className="size-3.5" />
                                    )}
                                    {formatNumber(price.change)}
                                  </div>
                                </td>
                              )}
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-center gap-1">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                                  >
                                    <EyeIcon className="w-3 h-3" />
                                    <span className="">{isLo ? "ເບິ່ງ" : "View"}</span>
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                                  >
                                    <PencilIcon className="w-3 h-3" />
                                    <span className="">{isLo ? "ແກ້ໄຂ" : "Edit"}</span>
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                                  >
                                    <Trash2Icon className="w-3 h-3" />
                                    <span className="">{isLo ? "ລຶບ" : "Delete"}</span>
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2e2e3e] flex flex-col sm:flex-row items-center justify-between gap-3">
                    <span className="text-sm text-[#64748b]">{`ສະແດງ ${pricesData.length > 0 ? (pg3 - 1) * SM_PAGE_SIZE + 1 : 0}–${Math.min(pg3 * SM_PAGE_SIZE, pricesData.length)} ຈາກ ${formatNumber(pricesData.length)} ລາຍການ`}</span>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                        disabled={pg3 === 1}
                        onClick={() => setPg3((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeftIcon className="w-4 h-4" />
                      </Button>
                      {Array.from(
                        {
                          length: Math.max(
                            1,
                            Math.ceil(pricesData.length / SM_PAGE_SIZE),
                          ),
                        },
                        (_, i) => i + 1,
                      ).map((pg) => (
                        <Button
                          key={pg}
                          variant={pg === pg3 ? "default" : "outline"}
                          size="icon"
                          className={`size-8 rounded-lg text-xs ${pg === pg3 ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                          onClick={() => setPg3(pg)}
                        >
                          {pg}
                        </Button>
                      ))}
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                        disabled={
                          pg3 ===
                          Math.max(
                            1,
                            Math.ceil(pricesData.length / SM_PAGE_SIZE),
                          )
                        }
                        onClick={() =>
                          setPg3((p) =>
                            Math.min(
                              Math.max(
                                1,
                                Math.ceil(pricesData.length / SM_PAGE_SIZE),
                              ),
                              p + 1,
                            ),
                          )
                        }
                      >
                        <ChevronRightIcon className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
};

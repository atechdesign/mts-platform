import { useState, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";
import {
  LandmarkIcon,
  PackageIcon,
  DollarSignIcon,
  SearchIcon,
  MapPinIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const i18n = {
  pageTitle: { lo: "ດ່ານສົ່ງອອກ", en: "Export Checkpoints" },
  pageDesc: {
    lo: "ຈັດການດ່ານກວດກາ ແລະ ຈຸດກວດ QR ສຳລັບການສົ່ງອອກແຮ່ທາດ",
    en: "Manage export checkpoints and QR verification points for mineral exports",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbMaps: { lo: "ແຜນທີ່ດິຈິຕອນ", en: "Digital Maps" },
  breadcrumbCurrent: { lo: "ດ່ານສົ່ງອອກ", en: "Export Checkpoints" },
  totalCheckpoints: { lo: "ດ່ານທັງໝົດ", en: "Total Checkpoints" },
  openCheckpoints: { lo: "ດ່ານເປີດ", en: "Open Checkpoints" },
  totalVolume: { lo: "ປະລິມານລວມ", en: "Total Volume" },
  totalValue: { lo: "ມູນຄ່າລວມ", en: "Total Value" },
  searchPlaceholder: { lo: "ຄົ້ນຫາດ່ານ...", en: "Search checkpoints..." },
  checkpointDetails: { lo: "ລາຍລະອຽດດ່ານ", en: "Checkpoint Details" },
  volumeByCheckpoint: { lo: "ປະລິມານຕາມດ່ານ", en: "Volume by Checkpoint" },
  name: { lo: "ຊື່ດ່ານ", en: "Checkpoint Name" },
  province: { lo: "ແຂວງ", en: "Province" },
  country: { lo: "ປະເທດ", en: "Country" },
  type: { lo: "ປະເພດ", en: "Type" },
  volume: { lo: "ປະລິມານ", en: "Volume" },
  permits: { lo: "ໃບອະນຸຍາດ", en: "Permits" },
  status: { lo: "ສະຖານະ", en: "Status" },
  open: { lo: "ເປີດ", en: "Open" },
  closed: { lo: "ປິດ", en: "Closed" },
  ton: { lo: "ໂຕນ", en: "Tons" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const checkpointData = [
  {
    id: 1,
    name: "ດ່ານບໍ່ແຕນ",
    province: "ບໍ່ແຕນ",
    country: "ຈີນ",
    type: "ດ່ານບົກ",
    status: "open",
    volume: 125400,
    permits: 342,
    value: 89500000,
  },
  {
    id: 2,
    name: "ດ່ານລາວບາວ",
    province: "ສະຫວັນນະເຂດ",
    country: "ຫວຽດນາມ",
    type: "ດ່ານບົກ",
    status: "open",
    volume: 89200,
    permits: 256,
    value: 62400000,
  },
  {
    id: 3,
    name: "ດ່ານສະຫວັນນະເຂດ",
    province: "ສະຫວັນນະເຂດ",
    country: "ໄທ",
    type: "ດ່ານບົກ",
    status: "open",
    volume: 72500,
    permits: 198,
    value: 51200000,
  },
  {
    id: 4,
    name: "ທ່າເຮືອທ່າແຂກ",
    province: "ຄຳມ່ວນ",
    country: "ຫຼາຍປະເທດ",
    type: "ທ່າເຮືອ",
    status: "open",
    volume: 61400,
    permits: 246,
    value: 43800000,
  },
  {
    id: 5,
    name: "ດ່ານນ້ຳພາວ",
    province: "ຜົ້ງສາລີ",
    country: "ຈີນ",
    type: "ດ່ານບົກ",
    status: "closed",
    volume: 0,
    permits: 0,
    value: 0,
  },
];

const chartData = checkpointData
  .filter((c) => c.volume > 0)
  .map((c) => ({
    name: c.name.replace("ດ່ານ", "").replace("ທ່າເຮືອ", ""),
    volume: c.volume,
  }));

const kpiCards = [
  {
    id: "total",
    labelKey: "totalCheckpoints" as const,
    value: "5",
    icon: LandmarkIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "open",
    labelKey: "openCheckpoints" as const,
    value: "4",
    icon: MapPinIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "volume",
    labelKey: "totalVolume" as const,
    value: "348,500",
    icon: PackageIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "value",
    labelKey: "totalValue" as const,
    value: "$246.9M",
    icon: DollarSignIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];

const EC_PAGE_SIZE = 8;

export default function ExportCheckpointsPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    country: true,
    type: true,
    volume: true,
    permits: true,
    status: true,
  });
  const [showColSet, setShowColSet] = useState(false);
  const colSetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSetRef.current && !colSetRef.current.contains(e.target as Node))
        setShowColSet(false);
    };
    if (showColSet) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet]);

  const filtered = checkpointData.filter(
    (c) =>
      normalizeSearchText(c.name).includes(normalizeSearchText(search)) ||
      normalizeSearchText(c.province).includes(normalizeSearchText(search)) ||
      normalizeSearchText(c.country).includes(normalizeSearchText(search)),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / EC_PAGE_SIZE));
  const paged = filtered.slice((page - 1) * EC_PAGE_SIZE, page * EC_PAGE_SIZE);

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-export-checkpoints"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-export-checkpoints"
        >
          <span>{t(i18n.breadcrumbHome, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{t(i18n.breadcrumbMaps, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(i18n.breadcrumbCurrent, language)}
          </span>
        </div>

        <h1
          className="text-2xl font-bold text-[#1e293b] dark:text-white"
          data-testid="text-page-title"
        >
          {t(i18n.pageTitle, language)}
        </h1>
        <p className="text-sm text-[#64748b] mt-0.5 ">
          {t(i18n.pageDesc, language)}
        </p>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((card) => (
            <Card
              key={card.id}
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
              data-testid={`card-kpi-${card.id}`}
            >
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-md ${card.color}`}>
                  <card.icon className={`w-5 h-5 ${card.iconColor}`} />
                </div>
                <div>
                  <p className="text-xs text-[#64748b]">
                    {t(i18n[card.labelKey], language)}
                  </p>
                  <p className="text-xl font-bold text-[#1e293b] dark:text-white">
                    {card.value}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div
            className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
            data-testid="card-checkpoint-list"
          >
            <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
              <h2 className="font-semibold text-[#1e293b] dark:text-white flex-1">
                {t(i18n.checkpointDetails, language)} ({filtered.length})
              </h2>
              <div className="relative">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                <input
                  className="pl-9 pr-3 h-9 w-52 border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg text-sm bg-white dark:bg-[#1a1d2e] focus:outline-none"
                  placeholder={t(i18n.searchPlaceholder, language)}
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  data-testid="input-search"
                />
              </div>
              <div className="relative" ref={colSetRef}>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                  onClick={() => setShowColSet((p) => !p)}
                >
                  <SlidersHorizontalIcon className="size-4" />
                  <span className="hidden sm:inline ">{isLo ? "ຖັນ" : "Columns"}</span>
                </Button>
                {showColSet && (
                  <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                    {(
                      [
                        "country",
                        "type",
                        "volume",
                        "permits",
                        "status",
                      ] as const
                    ).map((key) => (
                      <button
                        key={key}
                        onClick={() =>
                          setColVis((p) => ({ ...p, [key]: !p[key] }))
                        }
                        className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                      >
                        <span className="text-sm text-[#1e293b] dark:text-white ">
                          {
                            {
                              country: "ປະເທດ",
                              type: "ປະເພດ",
                              volume: "ປະລິມານ",
                              permits: "ໃບອະນຸຍາດ",
                              status: "ສະຖານະ",
                            }[key]
                          }
                        </span>
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center ${colVis[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                        >
                          {colVis[key] && (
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
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625]">
                    <th className="text-left py-2 px-3 text-[#64748b] font-normal text-xs w-10">
                      ລຳດັບ
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] font-normal text-xs">
                      {t(i18n.name, language)}
                    </th>
                    <th className="text-left py-2 px-3 text-[#64748b] font-normal text-xs">
                      {t(i18n.province, language)}
                    </th>
                    {colVis.country && (
                      <th className="text-left py-2 px-3 text-[#64748b] font-normal text-xs">
                        {t(i18n.country, language)}
                      </th>
                    )}
                    {colVis.type && (
                      <th className="text-left py-2 px-3 text-[#64748b] font-normal text-xs">
                        {t(i18n.type, language)}
                      </th>
                    )}
                    {colVis.volume && (
                      <th className="text-right py-2 px-3 text-[#64748b] font-normal text-xs">
                        {t(i18n.volume, language)}
                      </th>
                    )}
                    {colVis.permits && (
                      <th className="text-center py-2 px-3 text-[#64748b] font-normal text-xs">
                        {t(i18n.permits, language)}
                      </th>
                    )}
                    {colVis.status && (
                      <th className="text-center py-2 px-3 text-[#64748b] font-normal text-xs">
                        {t(i18n.status, language)}
                      </th>
                    )}
                    <th className="text-center py-2 px-3 text-[#64748b] font-normal text-xs">
                      ຈັດການ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((c, idx) => (
                    <tr
                      key={c.id}
                      className="border-b border-[#f1f5f9] hover:bg-[#f8faff]"
                      data-testid={`row-checkpoint-${c.id}`}
                    >
                      <td className="py-2.5 px-3 text-[#94a3b8] text-xs">
                        {(page - 1) * EC_PAGE_SIZE + idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#1e293b] dark:text-white">
                        {c.name}
                      </td>
                      <td className="py-2.5 px-3 text-[#64748b]">
                        {c.province}
                      </td>
                      {colVis.country && (
                        <td className="py-2.5 px-3 text-[#64748b]">
                          {c.country}
                        </td>
                      )}
                      {colVis.type && (
                        <td className="py-2.5 px-3 text-[#64748b]">{c.type}</td>
                      )}
                      {colVis.volume && (
                        <td className="py-2.5 px-3 text-right text-[#1e293b] dark:text-white">
                          {c.volume.toLocaleString()} {t(i18n.ton, language)}
                        </td>
                      )}
                      {colVis.permits && (
                        <td className="py-2.5 px-3 text-center text-[#64748b]">
                          {formatNumber(c.permits)}
                        </td>
                      )}
                      {colVis.status && (
                        <td className="py-2.5 px-3 text-center">
                          <Badge
                            variant={
                              c.status === "open" ? "default" : "secondary"
                            }
                            className="text-xs"
                          >
                            {c.status === "open"
                              ? t(i18n.open, language)
                              : t(i18n.closed, language)}
                          </Badge>
                        </td>
                      )}
                      <td className="py-2.5 px-3">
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
            <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-sm text-[#64748b]">{`ສະແດງ ${filtered.length > 0 ? (page - 1) * EC_PAGE_SIZE + 1 : 0}–${Math.min(page * EC_PAGE_SIZE, filtered.length)} ຈາກ ${formatNumber(filtered.length)} ລາຍການ`}</span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeftIcon className="w-4 h-4" />
                </Button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (pg) => (
                    <Button
                      key={pg}
                      variant={pg === page ? "default" : "outline"}
                      size="icon"
                      className={`size-8 rounded-lg text-xs ${pg === page ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                      onClick={() => setPage(pg)}
                    >
                      {pg}
                    </Button>
                  ),
                )}
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <ChevronRightIcon className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="card-volume-chart"
          >
            <h2 className="font-semibold text-[#1e293b] dark:text-white mb-4">
              {t(i18n.volumeByCheckpoint, language)}
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
                />
                <Tooltip
                  formatter={(v: number) => v.toLocaleString() + " tons"}
                />
                <Bar dataKey="volume" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
      </div>
    </div>
  );
}

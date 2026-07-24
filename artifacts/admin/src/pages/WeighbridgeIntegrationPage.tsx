import { useState, useMemo } from "react";
import {
  ScaleIcon,
  ChevronRightIcon,
  SearchIcon,
  RefreshCwIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  WifiIcon,
  WifiOffIcon,
  TruckIcon,
  ClockIcon,
  ActivityIcon,
  BarChart2Icon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import { useQuery } from "@tanstack/react-query";
import { getWimSites, getWimStats } from "@/lib/wimApi";

const MOCK_SCALES = [
  { id: 1, name: "WIM ດ່ານ 13N (km45)", location: "ເສັ້ນທາງ 13 ເໜືອ", status: "online", brand: "Kistler Lineas", capacity: "80 ໂຕນ", accuracy: "±0.5%", lastCalibration: "2026-03-15", nextCalibration: "2026-09-15", todayCount: 142, todayOverweight: 8, avgWeight: 28.4, uptime: 99.7 },
  { id: 2, name: "WIM ດ່ານ 9 (km22)", location: "ເສັ້ນທາງ 9 ສະຫວັນນະເຂດ", status: "online", brand: "IRD iSINC", capacity: "60 ໂຕນ", accuracy: "±1.0%", lastCalibration: "2026-02-20", nextCalibration: "2026-08-20", todayCount: 87, todayOverweight: 3, avgWeight: 22.1, uptime: 98.2 },
  { id: 3, name: "ຊັ່ງບໍ່ແຮ່ Alpha", location: "ໂຄງການ ພູເບ້ຍ, ວຽງຈັນ", status: "online", brand: "Mettler Toledo", capacity: "100 ໂຕນ", accuracy: "±0.1%", lastCalibration: "2026-04-01", nextCalibration: "2026-10-01", todayCount: 56, todayOverweight: 0, avgWeight: 34.8, uptime: 100 },
  { id: 4, name: "ຊັ່ງບໍ່ແຮ່ Beta", location: "ໂຄງການ ຄຳມ່ວນ", status: "warning", brand: "Avery Weigh-Tronix", capacity: "80 ໂຕນ", accuracy: "±0.5%", lastCalibration: "2025-11-10", nextCalibration: "2026-05-10", todayCount: 34, todayOverweight: 2, avgWeight: 26.3, uptime: 94.5 },
  { id: 5, name: "WIM ທ່ານາແພ້ວ", location: "ດ່ານນາແພ້ວ, ຄຳມ່ວນ", status: "offline", brand: "Intercomp", capacity: "60 ໂຕນ", accuracy: "±1.5%", lastCalibration: "2025-09-20", nextCalibration: "2026-03-20", todayCount: 0, todayOverweight: 0, avgWeight: 0, uptime: 0 },
];

const MOCK_LOGS = [
  { id: 1, time: "14:32:05", plate: "ນວ 1234", scaleId: 1, gross: 42.8, tare: 14.2, net: 28.6, limit: 30, status: "normal", mineral: "ຄຳ", permit: "EP-2026-0451" },
  { id: 2, time: "14:28:41", plate: "ວຽງ 5678", scaleId: 1, gross: 51.2, tare: 13.8, net: 37.4, limit: 30, status: "overweight", mineral: "ທອງແດງ", permit: "EP-2026-0449" },
  { id: 3, time: "14:15:22", plate: "ສວ 9012", scaleId: 2, gross: 38.5, tare: 15.0, net: 23.5, limit: 30, status: "normal", mineral: "ເຫຼັກ", permit: "EP-2026-0445" },
  { id: 4, time: "13:58:10", plate: "ຄຳ 3456", scaleId: 3, gross: 48.9, tare: 14.5, net: 34.4, limit: 35, status: "normal", mineral: "ຄຳ", permit: "EP-2026-0442" },
  { id: 5, time: "13:42:33", plate: "ສກ 2345", scaleId: 1, gross: 55.1, tare: 13.9, net: 41.2, limit: 30, status: "overweight", mineral: "ບົວໄຊ", permit: "EP-2026-0440" },
  { id: 6, time: "13:30:18", plate: "ວຽງ 7890", scaleId: 2, gross: 35.2, tare: 14.0, net: 21.2, limit: 30, status: "normal", mineral: "ຍິບຊັ່ມ", permit: "EP-2026-0438" },
  { id: 7, time: "12:55:47", plate: "ນວ 4567", scaleId: 3, gross: 46.3, tare: 15.2, net: 31.1, limit: 35, status: "normal", mineral: "ເຫຼັກ", permit: "EP-2026-0435" },
  { id: 8, time: "12:40:05", plate: "ຄຳ 8901", scaleId: 4, gross: 43.7, tare: 14.8, net: 28.9, limit: 30, status: "normal", mineral: "ຄຳ", permit: "EP-2026-0432" },
];

export function WeighbridgeIntegrationPage() {
  const { language: lang } = useLanguage();
  const [search, setSearch] = useState("");
  const [logFilter, setLogFilter] = useState("all");

  // Live data from the real WIM scale (NR13S KM228) — it replaces the first
  // card so the network view shows one genuinely connected, live station
  // alongside the planned network.
  const { data: wimSites } = useQuery({
    queryKey: ["wim", "sites"],
    queryFn: getWimSites,
    refetchInterval: 60_000,
  });
  const { data: wimStats } = useQuery({
    queryKey: ["wim", "stats"],
    queryFn: getWimStats,
    refetchInterval: 60_000,
  });
  const scales = useMemo(() => {
    const site = wimSites?.[0];
    if (!site) return MOCK_SCALES;
    const real = {
      ...MOCK_SCALES[0],
      name: `WIM ${site.name}`,
      location: `${site.city}, ${site.province}`,
      status: site.hostOnline ? "online" : "offline",
      todayCount: wimStats?.day.total ?? MOCK_SCALES[0].todayCount,
      todayOverweight: wimStats?.day.overrun ?? MOCK_SCALES[0].todayOverweight,
      uptime: site.hostOnline ? 99.9 : 0,
    };
    return [real, ...MOCK_SCALES.slice(1)];
  }, [wimSites, wimStats]);

  const stats = {
    totalToday: MOCK_LOGS.length,
    totalWeight: MOCK_LOGS.reduce((s, l) => s + l.net, 0),
    overweight: MOCK_LOGS.filter((l) => l.status === "overweight").length,
    scalesOnline: scales.filter((s) => s.status === "online").length,
    scalesTotal: MOCK_SCALES.length,
  };

  const filteredLogs = useMemo(() => {
    let data = MOCK_LOGS;
    if (logFilter === "overweight") data = data.filter((l) => l.status === "overweight");
    if (logFilter === "normal") data = data.filter((l) => l.status === "normal");
    if (search.trim()) {
      const q = normalizeSearchText(search);
      data = data.filter((l) => normalizeSearchText(l.plate).includes(q) || normalizeSearchText(l.permit).includes(q));
    }
    return data;
  }, [search, logFilter]);

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="px-4 sm:px-6 py-5 space-y-5">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span>ໜ້າຫຼັກ</span>
          <ChevronRightIcon className="w-3.5 h-3.5" />
          <span className="text-[#4f46e5] font-medium">{lang === "lo" ? "ເຊື່ອມຕໍ່ຊິງຊັ່ງ" : "Weighbridge Integration"}</span>
        </nav>

        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white">{lang === "lo" ? "ເຊື່ອມຕໍ່ຊິງຊັ່ງ" : "Weighbridge Integration"}</h1>
            <p className="text-sm text-[#64748b] mt-0.5">{lang === "lo" ? "ຕິດຕາມ ແລະ ຄຸ້ມຄອງລະບົບຊິງຊັ່ງ WIM ທັງໝົດ" : "Monitor and manage all WIM weighbridge systems"}</p>
          </div>
          <Button className="bg-[#4f46e5] text-white rounded-xl gap-2 text-sm">
            <RefreshCwIcon className="size-4" /> {lang === "lo" ? "ຣີເຟຣສ" : "Refresh"}
          </Button>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: lang === "lo" ? "ຊັ່ງມື້ນີ້" : "Weighed Today", value: stats.totalToday, icon: TruckIcon, color: "#4f46e5", bg: "#eeedff" },
            { label: lang === "lo" ? "ນ້ຳໜັກລວມ (ໂຕນ)" : "Total Weight (t)", value: stats.totalWeight.toFixed(1), icon: ScaleIcon, color: "#059669", bg: "#ecfdf5" },
            { label: lang === "lo" ? "ນ້ຳໜັກເກີນ" : "Overweight", value: stats.overweight, icon: AlertTriangleIcon, color: "#ef4444", bg: "#fef2f2" },
            { label: lang === "lo" ? "ຊິງຊັ່ງອອນລາຍ" : "Scales Online", value: `${stats.scalesOnline}/${stats.scalesTotal}`, icon: WifiIcon, color: "#10b981", bg: "#ecfdf5" },
          ].map((c) => (
            <div key={c.label} className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="p-2 rounded-lg" style={{ backgroundColor: c.bg }}><c.icon className="size-4" style={{ color: c.color }} /></div>
                <span className="text-2xl font-bold" style={{ color: c.color }}>{c.value}</span>
              </div>
              <p className="text-xs text-[#64748b]">{c.label}</p>
            </div>
          ))}
        </div>

        {/* Scale Cards */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5">
          <h3 className="text-base font-bold text-[#202020] dark:text-white mb-4 flex items-center gap-2">
            <ScaleIcon className="size-4 text-[#4f46e5]" />
            {lang === "lo" ? "ຊິງຊັ່ງທັງໝົດ" : "All Weighbridges"}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {scales.map((s) => (
              <div key={s.id} className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-sm font-semibold text-[#202020] dark:text-white">{s.name}</p>
                    <p className="text-[10px] text-[#94a3b8] mt-0.5">{s.location}</p>
                  </div>
                  <div className={`w-2.5 h-2.5 rounded-full mt-1 ${s.status === "online" ? "bg-[#10b981]" : s.status === "warning" ? "bg-[#f59e0b]" : "bg-[#94a3b8]"}`} />
                </div>
                <div className="grid grid-cols-2 gap-y-2 text-[11px] mb-3">
                  <div><p className="text-[#94a3b8]">{lang === "lo" ? "ยี่ห้อ" : "Brand"}</p><p className="font-medium text-[#202020] dark:text-white">{s.brand}</p></div>
                  <div><p className="text-[#94a3b8]">{lang === "lo" ? "ຄວາມຈຸ" : "Capacity"}</p><p className="font-medium text-[#202020] dark:text-white">{s.capacity}</p></div>
                  <div><p className="text-[#94a3b8]">{lang === "lo" ? "ຊັ່ງມື້ນີ້" : "Today"}</p><p className="font-medium text-[#202020] dark:text-white">{s.todayCount} ຄັ້ງ</p></div>
                  <div><p className="text-[#94a3b8]">{lang === "lo" ? "ນ້ຳໜັກເກີນ" : "Overweight"}</p><p className="font-medium text-[#ef4444]">{s.todayOverweight}</p></div>
                  <div><p className="text-[#94a3b8]">{lang === "lo" ? "ຄວາມແມ່ນ" : "Accuracy"}</p><p className="font-medium text-[#202020] dark:text-white">{s.accuracy}</p></div>
                  <div><p className="text-[#94a3b8]">Uptime</p><p className="font-medium text-[#202020] dark:text-white">{s.uptime}%</p></div>
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#94a3b8] border-t border-[#f1f5f9] dark:border-[#2d3348] pt-2">
                  <span>{lang === "lo" ? "ກວດສອບຫຼ້າສຸດ" : "Last Cal"}: {s.lastCalibration}</span>
                  <span>{lang === "lo" ? "ກວດສອບຕໍ່ໄປ" : "Next Cal"}: {s.nextCalibration}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Weight Logs */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
            <h3 className="text-base font-bold text-[#202020] dark:text-white flex items-center gap-2">
              <BarChart2Icon className="size-4 text-[#059669]" />
              {lang === "lo" ? "ບັນທຶກການຊັ່ງ" : "Weight Logs"}
            </h3>
            <div className="flex items-center gap-2">
              <div className="relative">
                <SearchIcon className="size-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={lang === "lo" ? "ຄົ້ນຫາປ້າຍ/permit..." : "Search plate/permit..."} className="h-9 pl-9 pr-3 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-white dark:bg-[#0f111a] dark:border-[#2d3348] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 w-52" />
              </div>
              <div className="flex gap-1">
                {["all", "normal", "overweight"].map((s) => (
                  <button key={s} onClick={() => setLogFilter(s)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${logFilter === s ? "bg-[#4f46e5] text-white" : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b]"}`}>
                    {s === "all" ? (lang === "lo" ? "ທັງໝົດ" : "All") : s === "normal" ? (lang === "lo" ? "ປົກກະຕິ" : "Normal") : (lang === "lo" ? "ນ້ຳໜັກເກີນ" : "Overweight")}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full" style={{ minWidth: 800 }}>
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  {[lang === "lo" ? "ເວລາ" : "Time", lang === "lo" ? "ປ້າຍ" : "Plate", lang === "lo" ? "ແຮ່ທາດ" : "Mineral", "Gross (t)", "Tare (t)", "Net (t)", lang === "lo" ? "ຈຳກັດ" : "Limit", lang === "lo" ? "ສະຖານະ" : "Status", "E-Permit"].map((h) => (
                    <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#94a3b8]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((l) => (
                  <tr key={l.id} className="border-b border-[#f1f5f9] dark:border-[#1e2130] hover:bg-[#f8faff] dark:hover:bg-[#1e2130] transition-colors">
                    <td className="px-3 py-3 text-sm font-mono text-[#64748b]">{l.time}</td>
                    <td className="px-3 py-3 text-sm font-semibold text-[#202020] dark:text-white">{l.plate}</td>
                    <td className="px-3 py-3"><Badge className="bg-[#f1f5f9] hover:bg-[#f1f5f9] text-[#475569] text-[10px] rounded px-1.5">{l.mineral}</Badge></td>
                    <td className="px-3 py-3 text-sm font-mono text-[#202020] dark:text-white">{l.gross.toFixed(1)}</td>
                    <td className="px-3 py-3 text-sm font-mono text-[#94a3b8]">{l.tare.toFixed(1)}</td>
                    <td className="px-3 py-3 text-sm font-mono font-bold text-[#202020] dark:text-white">{l.net.toFixed(1)}</td>
                    <td className="px-3 py-3 text-sm font-mono text-[#64748b]">{l.limit}</td>
                    <td className="px-3 py-3">
                      {l.status === "overweight" ? (
                        <Badge className="bg-[#fef2f2] hover:bg-[#fef2f2] text-[#ef4444] text-[10px] rounded-full px-2 gap-1">
                          <AlertTriangleIcon className="size-3" /> +{(l.net - l.limit).toFixed(1)}t
                        </Badge>
                      ) : (
                        <Badge className="bg-[#ecfdf5] hover:bg-[#ecfdf5] text-[#10b981] text-[10px] rounded-full px-2 gap-1">
                          <CheckCircleIcon className="size-3" /> {lang === "lo" ? "ປົກກະຕິ" : "OK"}
                        </Badge>
                      )}
                    </td>
                    <td className="px-3 py-3 text-xs font-mono text-[#4f46e5]">{l.permit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WeighbridgeIntegrationPage;

import { useState, useMemo } from "react";
import {
  SatelliteIcon,
  SignalIcon,
  TruckIcon,
  MapPinIcon,
  ChevronRightIcon,
  SearchIcon,
  RefreshCwIcon,
  WifiIcon,
  WifiOffIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  ClockIcon,
  ActivityIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";

const MOCK_GPS_PROVIDERS = [
  { id: 1, name: "Teletrac Navman", type: "ผู้ให้บริການ GPS", status: "connected", vehicles: 48, lastSync: "2 ນາທີກ່ອນ", apiKey: "TNV-***-8F2A", protocol: "REST API", frequency: "30s" },
  { id: 2, name: "Teltonika FMB920", type: "ອຸປະກອນ GPS", status: "connected", vehicles: 32, lastSync: "45 ວິນາທີກ່ອນ", apiKey: "TLK-***-3D1B", protocol: "TCP/IP", frequency: "15s" },
  { id: 3, name: "Queclink GV300", type: "ອຸປະກອນ GPS", status: "warning", vehicles: 12, lastSync: "18 ນາທີກ່ອນ", apiKey: "QCL-***-7E4C", protocol: "UDP", frequency: "60s" },
  { id: 4, name: "Starlink IoT", type: "ດາວທຽມ", status: "disconnected", vehicles: 0, lastSync: "2 ຊົ່ວໂມງກ່ອນ", apiKey: "SLK-***-9A0F", protocol: "MQTT", frequency: "120s" },
];

const MOCK_VEHICLES = [
  { id: "V001", plate: "ນວ 1234", driver: "ທ. ສົມຈັນ", lat: 18.012, lng: 102.635, speed: 45, status: "moving", provider: "Teletrac Navman", lastUpdate: "30s ກ່ອນ", mineral: "ຄຳ", fuel: 72 },
  { id: "V002", plate: "ວຽງ 5678", driver: "ນ. ບຸນມີ", lat: 17.984, lng: 102.612, speed: 0, status: "stopped", provider: "Teltonika FMB920", lastUpdate: "1m ກ່ອນ", mineral: "ທອງແດງ", fuel: 45 },
  { id: "V003", plate: "ສວ 9012", driver: "ທ. ພອນ", lat: 18.245, lng: 103.012, speed: 62, status: "moving", provider: "Teletrac Navman", lastUpdate: "15s ກ່ອນ", mineral: "ເຫຼັກ", fuel: 88 },
  { id: "V004", plate: "ຄຳ 3456", driver: "ທ. ແສງ", lat: 17.856, lng: 102.789, speed: 0, status: "offline", provider: "Queclink GV300", lastUpdate: "22m ກ່ອນ", mineral: "ຄຳ", fuel: 15 },
  { id: "V005", plate: "ວຽງ 7890", driver: "ນ. ມະນີ", lat: 18.134, lng: 102.456, speed: 38, status: "moving", provider: "Teltonika FMB920", lastUpdate: "10s ກ່ອນ", mineral: "ຍິບຊັ່ມ", fuel: 63 },
  { id: "V006", plate: "ສກ 2345", driver: "ທ. ວັນນາ", lat: 16.558, lng: 104.742, speed: 55, status: "moving", provider: "Teletrac Navman", lastUpdate: "5s ກ່ອນ", mineral: "ບົວໄຊ", fuel: 91 },
];

const statusColor: Record<string, string> = { connected: "#10b981", warning: "#f59e0b", disconnected: "#ef4444" };
const vStatusColor: Record<string, string> = { moving: "#10b981", stopped: "#f59e0b", offline: "#94a3b8" };

export function GpsIntegrationPage() {
  const { language: lang } = useLanguage();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filteredVehicles = useMemo(() => {
    let data = MOCK_VEHICLES;
    if (statusFilter !== "all") data = data.filter((v) => v.status === statusFilter);
    if (search.trim()) {
      const q = normalizeSearchText(search);
      data = data.filter((v) => normalizeSearchText(v.plate).includes(q) || normalizeSearchText(v.driver).includes(q));
    }
    return data;
  }, [search, statusFilter]);

  const stats = {
    total: MOCK_VEHICLES.length,
    moving: MOCK_VEHICLES.filter((v) => v.status === "moving").length,
    stopped: MOCK_VEHICLES.filter((v) => v.status === "stopped").length,
    offline: MOCK_VEHICLES.filter((v) => v.status === "offline").length,
  };

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="px-4 sm:px-6 py-5 space-y-5">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span>ໜ້າຫຼັກ</span>
          <ChevronRightIcon className="w-3.5 h-3.5" />
          <span className="text-[#4f46e5] font-medium">{lang === "lo" ? "ເຊື່ອມຕໍ່ GPS" : "GPS Integration"}</span>
        </nav>

        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white">{lang === "lo" ? "ເຊື່ອມຕໍ່ GPS" : "GPS Integration"}</h1>
            <p className="text-sm text-[#64748b] mt-0.5">{lang === "lo" ? "ເຊື່ອມຕໍ່ ແລະ ຕິດຕາມຂໍ້ມູນ GPS ຈາກຜູ້ໃຫ້ບໍລິການ" : "Connect and monitor GPS data from providers"}</p>
          </div>
          <Button className="bg-[#4f46e5] text-white rounded-xl gap-2 text-sm">
            <RefreshCwIcon className="size-4" /> {lang === "lo" ? "Sync ທັງໝົດ" : "Sync All"}
          </Button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: lang === "lo" ? "ພາຫະນະທັງໝົດ" : "Total Vehicles", value: stats.total, icon: TruckIcon, color: "#4f46e5", bg: "#eeedff" },
            { label: lang === "lo" ? "ກຳລັງເຄື່ອນທີ່" : "Moving", value: stats.moving, icon: ActivityIcon, color: "#10b981", bg: "#ecfdf5" },
            { label: lang === "lo" ? "ຢຸດ" : "Stopped", value: stats.stopped, icon: ClockIcon, color: "#f59e0b", bg: "#fffbeb" },
            { label: lang === "lo" ? "ອອບໄລ" : "Offline", value: stats.offline, icon: WifiOffIcon, color: "#94a3b8", bg: "#f8fafc" },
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

        {/* GPS Providers */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5">
          <h3 className="text-base font-bold text-[#202020] dark:text-white mb-4 flex items-center gap-2">
            <SatelliteIcon className="size-4 text-[#4f46e5]" />
            {lang === "lo" ? "ຜູ້ໃຫ້ບໍລິການ GPS" : "GPS Providers"}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MOCK_GPS_PROVIDERS.map((p) => (
              <div key={p.id} className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4 hover:shadow-sm transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-sm font-semibold text-[#202020] dark:text-white">{p.name}</p>
                    <p className="text-[10px] text-[#94a3b8] mt-0.5">{p.type} | {p.protocol}</p>
                  </div>
                  <Badge className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${p.status === "connected" ? "bg-[#ecfdf5] text-[#10b981]" : p.status === "warning" ? "bg-[#fffbeb] text-[#f59e0b]" : "bg-[#fef2f2] text-[#ef4444]"}`}>
                    {p.status === "connected" ? (lang === "lo" ? "ເຊື່ອມຕໍ່ແລ້ວ" : "Connected") : p.status === "warning" ? (lang === "lo" ? "ເຕືອນ" : "Warning") : (lang === "lo" ? "ຂາດການເຊື່ອມຕໍ່" : "Disconnected")}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div><p className="text-[#94a3b8]">{lang === "lo" ? "ພາຫະນະ" : "Vehicles"}</p><p className="font-semibold text-[#202020] dark:text-white">{p.vehicles}</p></div>
                  <div><p className="text-[#94a3b8]">{lang === "lo" ? "ຄວາມຖີ່" : "Frequency"}</p><p className="font-semibold text-[#202020] dark:text-white">{p.frequency}</p></div>
                  <div><p className="text-[#94a3b8]">{lang === "lo" ? "Sync ຫຼ້າສຸດ" : "Last Sync"}</p><p className="font-semibold text-[#202020] dark:text-white">{p.lastSync}</p></div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <div className="flex-1 h-1.5 bg-[#f1f5f9] dark:bg-[#2d3348] rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: p.status === "connected" ? "100%" : p.status === "warning" ? "60%" : "0%", backgroundColor: statusColor[p.status] }} />
                  </div>
                  <span className="text-[10px] text-[#94a3b8]">{p.apiKey}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Vehicle Table */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
            <h3 className="text-base font-bold text-[#202020] dark:text-white flex items-center gap-2">
              <MapPinIcon className="size-4 text-[#059669]" />
              {lang === "lo" ? "ຕຳແໜ່ງພາຫະນະ" : "Vehicle Positions"}
            </h3>
            <div className="flex items-center gap-2">
              <div className="relative">
                <SearchIcon className="size-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={lang === "lo" ? "ຄົ້ນຫາ..." : "Search..."} className="h-9 pl-9 pr-3 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-white dark:bg-[#0f111a] dark:border-[#2d3348] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 w-48" />
              </div>
              <div className="flex gap-1">
                {["all", "moving", "stopped", "offline"].map((s) => (
                  <button key={s} onClick={() => setStatusFilter(s)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${statusFilter === s ? "bg-[#4f46e5] text-white" : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b] hover:bg-[#e2e8f0]"}`}>
                    {s === "all" ? (lang === "lo" ? "ທັງໝົດ" : "All") : s === "moving" ? (lang === "lo" ? "ເຄື່ອນທີ່" : "Moving") : s === "stopped" ? (lang === "lo" ? "ຢຸດ" : "Stopped") : (lang === "lo" ? "ອອບໄລ" : "Offline")}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full" style={{ minWidth: 700 }}>
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  {[lang === "lo" ? "ປ້າຍ" : "Plate", lang === "lo" ? "ຄົນຂັບ" : "Driver", lang === "lo" ? "ສະຖານະ" : "Status", lang === "lo" ? "ຄວາມໄວ" : "Speed", lang === "lo" ? "ແຮ່ທາດ" : "Mineral", lang === "lo" ? "ນ້ຳມັນ" : "Fuel", lang === "lo" ? "ຜູ້ໃຫ້ບໍລິການ" : "Provider", lang === "lo" ? "ອັບເດດ" : "Updated"].map((h) => (
                    <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#94a3b8]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredVehicles.map((v) => (
                  <tr key={v.id} className="border-b border-[#f1f5f9] dark:border-[#1e2130] hover:bg-[#f8faff] dark:hover:bg-[#1e2130] transition-colors">
                    <td className="px-3 py-3 text-sm font-mono font-semibold text-[#202020] dark:text-white">{v.plate}</td>
                    <td className="px-3 py-3 text-sm text-[#202020] dark:text-white">{v.driver}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: vStatusColor[v.status] }} />
                        <span className="text-xs" style={{ color: vStatusColor[v.status] }}>{v.status}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-sm font-mono text-[#202020] dark:text-white">{v.speed} km/h</td>
                    <td className="px-3 py-3"><Badge className="bg-[#f1f5f9] hover:bg-[#f1f5f9] text-[#475569] text-[10px] rounded px-1.5">{v.mineral}</Badge></td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-[#f1f5f9] dark:bg-[#2d3348] rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${v.fuel}%`, backgroundColor: v.fuel > 50 ? "#10b981" : v.fuel > 20 ? "#f59e0b" : "#ef4444" }} />
                        </div>
                        <span className="text-[10px] text-[#64748b]">{v.fuel}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-[#64748b]">{v.provider}</td>
                    <td className="px-3 py-3 text-xs text-[#94a3b8]">{v.lastUpdate}</td>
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

export default GpsIntegrationPage;

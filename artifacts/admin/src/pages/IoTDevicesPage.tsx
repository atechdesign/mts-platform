import { useState, useMemo } from "react";
import {
  CpuIcon,
  ChevronRightIcon,
  SearchIcon,
  WifiIcon,
  WifiOffIcon,
  AlertTriangleIcon,
  ThermometerIcon,
  BatteryMediumIcon,
  SignalIcon,
  ActivityIcon,
  RefreshCwIcon,
  MapPinIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";

type DeviceType = "scale" | "camera" | "wim" | "gps" | "sensor";
type DeviceStatus = "online" | "warning" | "offline";

interface IoTDevice {
  id: string;
  name: string;
  type: DeviceType;
  status: DeviceStatus;
  location: string;
  province: string;
  ip: string;
  firmware: string;
  signal: number;
  temp: number;
  battery: number;
  uptime: string;
  lastSeen: string;
  dataRate: string;
}

const MOCK_DEVICES: IoTDevice[] = [
  { id: "IOT-001", name: "ຊິງຊັ່ງ Alpha", type: "scale", status: "online", location: "ໂຄງການ ພູເບ້ຍ", province: "ວຽງຈັນ", ip: "192.168.1.101", firmware: "v3.2.1", signal: 95, temp: 38, battery: 100, uptime: "45d 12h", lastSeen: "2s ກ່ອນ", dataRate: "2.4 Mbps" },
  { id: "IOT-002", name: "ຊິງຊັ່ງ Beta", type: "scale", status: "online", location: "ໂຄງການ ຄຳມ່ວນ", province: "ຄຳມ່ວນ", ip: "192.168.1.102", firmware: "v3.2.1", signal: 88, temp: 42, battery: 100, uptime: "30d 8h", lastSeen: "5s ກ່ອນ", dataRate: "1.8 Mbps" },
  { id: "IOT-003", name: "ANPR ວຽງຈັນເໜືອ", type: "camera", status: "online", location: "ດ່ານ ເໜືອ", province: "ວຽງຈັນ", ip: "192.168.2.10", firmware: "v2.1.0", signal: 92, temp: 35, battery: 100, uptime: "60d 4h", lastSeen: "1s ກ່ອນ", dataRate: "5.2 Mbps" },
  { id: "IOT-004", name: "ANPR ສະຫວັນນະເຂດ", type: "camera", status: "warning", location: "ດ່ານ ສະຫວັນ", province: "ສະຫວັນນະເຂດ", ip: "192.168.2.11", firmware: "v2.0.8", signal: 45, temp: 55, battery: 100, uptime: "12d 6h", lastSeen: "3m ກ່ອນ", dataRate: "0.8 Mbps" },
  { id: "IOT-005", name: "ANPR ທ່ານາແລ້ງ", type: "camera", status: "online", location: "ດ່ານ ທ່ານາແລ້ງ", province: "ວຽງຈັນ", ip: "192.168.2.12", firmware: "v2.1.0", signal: 97, temp: 33, battery: 100, uptime: "90d 1h", lastSeen: "1s ກ່ອນ", dataRate: "4.8 Mbps" },
  { id: "IOT-006", name: "WIM ເສັ້ນ 13N km45", type: "wim", status: "online", location: "ເສັ້ນທາງ 13 ເໜືອ", province: "ວຽງຈັນ", ip: "192.168.3.20", firmware: "v4.0.2", signal: 90, temp: 40, battery: 100, uptime: "55d 18h", lastSeen: "10s ກ່ອນ", dataRate: "1.2 Mbps" },
  { id: "IOT-007", name: "WIM ເສັ້ນ 9 km22", type: "wim", status: "online", location: "ເສັ້ນທາງ 9", province: "ສະຫວັນນະເຂດ", ip: "192.168.3.21", firmware: "v4.0.2", signal: 82, temp: 44, battery: 100, uptime: "40d 2h", lastSeen: "8s ກ່ອນ", dataRate: "1.1 Mbps" },
  { id: "IOT-008", name: "GPS Tracker T1", type: "gps", status: "online", location: "ລົດ ນວ 1234", province: "ວຽງຈັນ", ip: "—", firmware: "v1.5.3", signal: 78, temp: 32, battery: 85, uptime: "120d", lastSeen: "30s ກ່ອນ", dataRate: "56 Kbps" },
  { id: "IOT-009", name: "GPS Tracker T2", type: "gps", status: "offline", location: "ລົດ ຄຳ 3456", province: "ຄຳມ່ວນ", ip: "—", firmware: "v1.5.3", signal: 0, temp: 0, battery: 12, uptime: "—", lastSeen: "2h ກ່ອນ", dataRate: "—" },
  { id: "IOT-010", name: "ເຊັນເຊີ ຄວາມຊຸ່ມ S1", type: "sensor", status: "online", location: "ບໍ່ ພູເບ້ຍ", province: "ວຽງຈັນ", ip: "192.168.4.50", firmware: "v1.0.4", signal: 70, temp: 28, battery: 62, uptime: "25d 14h", lastSeen: "1m ກ່ອນ", dataRate: "12 Kbps" },
  { id: "IOT-011", name: "ເຊັນເຊີ ຝຸ່ນ PM2.5", type: "sensor", status: "warning", location: "ບໍ່ ຄຳມ່ວນ", province: "ຄຳມ່ວນ", ip: "192.168.4.51", firmware: "v1.0.3", signal: 35, temp: 48, battery: 28, uptime: "8d 3h", lastSeen: "5m ກ່ອນ", dataRate: "8 Kbps" },
  { id: "IOT-012", name: "ເຊັນເຊີ ນ້ຳ W1", type: "sensor", status: "offline", location: "ແມ່ນ້ຳ ຫ້ວຍຊາຍ", province: "ຊຽງຂວາງ", ip: "192.168.4.52", firmware: "v1.0.2", signal: 0, temp: 0, battery: 0, uptime: "—", lastSeen: "5d ກ່ອນ", dataRate: "—" },
];

const TYPE_LABELS: Record<DeviceType, { lo: string; en: string; color: string; bg: string }> = {
  scale: { lo: "ຊິງຊັ່ງ IoT", en: "IoT Scale", color: "#4f46e5", bg: "#eeedff" },
  camera: { lo: "ກ້ອງ ANPR", en: "ANPR Camera", color: "#059669", bg: "#ecfdf5" },
  wim: { lo: "WIM Sensor", en: "WIM Sensor", color: "#d97706", bg: "#fffbeb" },
  gps: { lo: "GPS Tracker", en: "GPS Tracker", color: "#0891b2", bg: "#ecfeff" },
  sensor: { lo: "ເຊັນເຊີ", en: "Sensor", color: "#7c3aed", bg: "#f5f3ff" },
};

function SignalBars({ level }: { level: number }) {
  const bars = level > 80 ? 4 : level > 60 ? 3 : level > 30 ? 2 : level > 0 ? 1 : 0;
  return (
    <div className="flex items-end gap-[2px] h-3.5">
      {[1, 2, 3, 4].map((b) => (
        <div key={b} className={`w-[3px] rounded-sm ${b <= bars ? "bg-[#10b981]" : "bg-[#e2e8f0] dark:bg-[#2d3348]"}`} style={{ height: `${b * 25}%` }} />
      ))}
    </div>
  );
}

export function IoTDevicesPage() {
  const { language: lang } = useLanguage();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<DeviceType | "all">("all");
  const [statusFilter, setStatusFilter] = useState<DeviceStatus | "all">("all");

  const stats = {
    total: MOCK_DEVICES.length,
    online: MOCK_DEVICES.filter((d) => d.status === "online").length,
    warning: MOCK_DEVICES.filter((d) => d.status === "warning").length,
    offline: MOCK_DEVICES.filter((d) => d.status === "offline").length,
  };

  const filtered = useMemo(() => {
    let data = MOCK_DEVICES;
    if (typeFilter !== "all") data = data.filter((d) => d.type === typeFilter);
    if (statusFilter !== "all") data = data.filter((d) => d.status === statusFilter);
    if (search.trim()) {
      const q = normalizeSearchText(search);
      data = data.filter((d) => normalizeSearchText(d.name).includes(q) || normalizeSearchText(d.id).includes(q) || normalizeSearchText(d.location).includes(q));
    }
    return data;
  }, [search, typeFilter, statusFilter]);

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="px-4 sm:px-6 py-5 space-y-5">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span>ໜ້າຫຼັກ</span>
          <ChevronRightIcon className="w-3.5 h-3.5" />
          <span className="text-[#4f46e5] font-medium">{lang === "lo" ? "ອຸປະກອນ IoT" : "IoT Devices"}</span>
        </nav>

        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white">{lang === "lo" ? "ອຸປະກອນ IoT" : "IoT Devices"}</h1>
            <p className="text-sm text-[#64748b] mt-0.5">{lang === "lo" ? "ຄຸ້ມຄອງ ແລະ ຕິດຕາມອຸປະກອນ IoT ທັງໝົດໃນລະບົບ" : "Manage and monitor all IoT devices in the system"}</p>
          </div>
          <Button className="bg-[#4f46e5] text-white rounded-xl gap-2 text-sm">
            <RefreshCwIcon className="size-4" /> {lang === "lo" ? "ສະແກນ" : "Scan"}
          </Button>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: lang === "lo" ? "ອຸປະກອນທັງໝົດ" : "Total Devices", value: stats.total, icon: CpuIcon, color: "#4f46e5", bg: "#eeedff" },
            { label: lang === "lo" ? "ອອນລາຍ" : "Online", value: stats.online, icon: WifiIcon, color: "#10b981", bg: "#ecfdf5" },
            { label: lang === "lo" ? "ເຕືອນ" : "Warning", value: stats.warning, icon: AlertTriangleIcon, color: "#f59e0b", bg: "#fffbeb" },
            { label: lang === "lo" ? "ອອບໄລ" : "Offline", value: stats.offline, icon: WifiOffIcon, color: "#ef4444", bg: "#fef2f2" },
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

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <SearchIcon className="size-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={lang === "lo" ? "ຄົ້ນຫາອຸປະກອນ..." : "Search devices..."} className="h-9 pl-9 pr-3 text-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg bg-white dark:bg-[#0f111a] dark:border-[#2d3348] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 w-56" />
          </div>
          <div className="flex gap-1">
            {(["all", "scale", "camera", "wim", "gps", "sensor"] as const).map((t) => (
              <button key={t} onClick={() => setTypeFilter(t)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${typeFilter === t ? "bg-[#4f46e5] text-white" : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b]"}`}>
                {t === "all" ? (lang === "lo" ? "ທັງໝົດ" : "All") : (lang === "lo" ? TYPE_LABELS[t]?.lo : TYPE_LABELS[t]?.en)}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            {(["all", "online", "warning", "offline"] as const).map((s) => (
              <button key={s} onClick={() => setStatusFilter(s)} className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${statusFilter === s ? "bg-[#4f46e5] text-white" : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#64748b]"}`}>
                {s === "all" ? (lang === "lo" ? "ທຸກສະຖານະ" : "All") : s === "online" ? "Online" : s === "warning" ? "Warning" : "Offline"}
              </button>
            ))}
          </div>
        </div>

        {/* Device Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((d) => {
            const t = TYPE_LABELS[d.type];
            return (
              <div key={d.id} className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg" style={{ backgroundColor: t.bg }}>
                      <CpuIcon className="size-4" style={{ color: t.color }} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#202020] dark:text-white">{d.name}</p>
                      <p className="text-[10px] text-[#94a3b8]">{d.id} | {lang === "lo" ? t.lo : t.en}</p>
                    </div>
                  </div>
                  <div className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${d.status === "online" ? "bg-[#ecfdf5] text-[#10b981]" : d.status === "warning" ? "bg-[#fffbeb] text-[#f59e0b]" : "bg-[#f1f5f9] text-[#94a3b8]"}`}>
                    {d.status}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 mb-3">
                  <MapPinIcon className="size-3 text-[#94a3b8]" />
                  <span className="text-[11px] text-[#64748b]">{d.location}, {d.province}</span>
                </div>

                <div className="grid grid-cols-4 gap-2 mb-3">
                  <div className="text-center">
                    <SignalBars level={d.signal} />
                    <p className="text-[9px] text-[#94a3b8] mt-0.5">{d.signal}%</p>
                  </div>
                  <div className="text-center">
                    <ThermometerIcon className={`size-3.5 mx-auto ${d.temp > 50 ? "text-[#ef4444]" : d.temp > 40 ? "text-[#f59e0b]" : "text-[#10b981]"}`} />
                    <p className="text-[9px] text-[#94a3b8] mt-0.5">{d.temp || "—"}°C</p>
                  </div>
                  <div className="text-center">
                    <BatteryMediumIcon className={`size-3.5 mx-auto ${d.battery > 50 ? "text-[#10b981]" : d.battery > 20 ? "text-[#f59e0b]" : "text-[#ef4444]"}`} />
                    <p className="text-[9px] text-[#94a3b8] mt-0.5">{d.battery}%</p>
                  </div>
                  <div className="text-center">
                    <ActivityIcon className="size-3.5 mx-auto text-[#4f46e5]" />
                    <p className="text-[9px] text-[#94a3b8] mt-0.5">{d.dataRate}</p>
                  </div>
                </div>

                <div className="border-t border-[#f1f5f9] dark:border-[#2d3348] pt-2 flex items-center justify-between text-[10px] text-[#94a3b8]">
                  <span>IP: {d.ip}</span>
                  <span>FW: {d.firmware}</span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#94a3b8] mt-1">
                  <span>Uptime: {d.uptime}</span>
                  <span>{lang === "lo" ? "ເຫັນຫຼ້າສຸດ" : "Seen"}: {d.lastSeen}</span>
                </div>
              </div>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-[#94a3b8]">
            <CpuIcon className="size-10 mb-3 opacity-30" />
            <p className="text-sm">{lang === "lo" ? "ບໍ່ພົບອຸປະກອນ" : "No devices found"}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default IoTDevicesPage;

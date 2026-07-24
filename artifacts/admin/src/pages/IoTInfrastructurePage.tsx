import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  WifiIcon, WifiOffIcon, CameraIcon, RadioIcon, ScaleIcon, AlertTriangleIcon,
  CheckCircle2Icon, RefreshCwIcon, ActivityIcon, ZapIcon, BatteryFullIcon,
  SignalIcon, ThermometerIcon, ServerIcon, BrainCircuitIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";

const font = "font-['Noto_Sans_Lao','Inter',sans-serif]";

type DeviceStatus = "online" | "offline" | "warning";
type DeviceType = "scale" | "anpr" | "wim";

interface Device {
  id: string; type: DeviceType; name: string; nameLo: string; location: string; locationLo: string;
  status: DeviceStatus; lastSeen: string; signal: number; temp: number; battery: number; dataRate: string; uptime: string;
}

const DEVICES: Device[] = [
  { id: "SC-001", type: "scale", name: "Mine Scale Alpha", nameLo: "ຊິງຊັ່ງ ໜ້າບໍ່ A", location: "Vientiane Mine, Gate 1", locationLo: "ໜ້າບໍ່ ວຽງຈັນ, ປ 1", status: "online", lastSeen: "2s ago", signal: 98, temp: 32, battery: 100, dataRate: "1.2 KB/s", uptime: "14d 6h" },
  { id: "SC-002", type: "scale", name: "Mine Scale Beta", nameLo: "ຊິງຊັ່ງ ໜ້າບໍ່ B", location: "Vientiane Mine, Gate 2", locationLo: "ໜ້າບໍ່ ວຽງຈັນ, ປ 2", status: "online", lastSeen: "4s ago", signal: 95, temp: 34, battery: 100, dataRate: "1.0 KB/s", uptime: "14d 6h" },
  { id: "SC-003", type: "scale", name: "Phu Bia Scale", nameLo: "ຊິງຊັ່ງ ພູເບ້ຍ", location: "Phu Bia Mine, Gate 1", locationLo: "ບໍ່ ພູເບ້ຍ, ປ 1", status: "warning", lastSeen: "45s ago", signal: 61, temp: 48, battery: 72, dataRate: "0.3 KB/s", uptime: "3d 2h" },
  { id: "SC-004", type: "scale", name: "Khammouane Scale", nameLo: "ຊິງຊັ່ງ ຄຳມ່ວນ", location: "Khammouane Mine, Gate 1", locationLo: "ບໍ່ ຄຳມ່ວນ, ປ 1", status: "offline", lastSeen: "12m ago", signal: 0, temp: 0, battery: 15, dataRate: "—", uptime: "—" },
  { id: "AN-001", type: "anpr", name: "ANPR Cam — VTE North", nameLo: "ກ້ອງ ANPR ວຽງຈັນ ເໜືອ", location: "Vientiane North Checkpoint", locationLo: "ດ່ານ ວຽງຈັນ ເໜືອ", status: "online", lastSeen: "1s ago", signal: 99, temp: 41, battery: 100, dataRate: "48 KB/s", uptime: "30d 0h" },
  { id: "AN-002", type: "anpr", name: "ANPR Cam — Savannakhet", nameLo: "ກ້ອງ ANPR ສະຫວັນ", location: "Savannakhet Border Gate", locationLo: "ດ່ານ ສະຫວັນນະເຂດ", status: "online", lastSeen: "2s ago", signal: 94, temp: 45, battery: 100, dataRate: "52 KB/s", uptime: "22d 14h" },
  { id: "AN-003", type: "anpr", name: "ANPR Cam — Thanaleng", nameLo: "ກ້ອງ ANPR ທ່ານາແລ້ງ", location: "Thanaleng Border Gate", locationLo: "ດ່ານ ທ່ານາແລ້ງ", status: "online", lastSeen: "3s ago", signal: 91, temp: 44, battery: 100, dataRate: "38 KB/s", uptime: "18d 9h" },
  { id: "AN-004", type: "anpr", name: "ANPR Cam — Na Phao", nameLo: "ກ້ອງ ANPR ນາເພົ້າ", location: "Na Phao Border Gate", locationLo: "ດ່ານ ນາເພົ້າ", status: "warning", lastSeen: "3m ago", signal: 44, temp: 52, battery: 61, dataRate: "4 KB/s", uptime: "2d 1h" },
  { id: "WM-001", type: "wim", name: "WIM Sensor — Route 13N km 45", nameLo: "WIM ສາຍ 13 ເໜືອ km 45", location: "Route 13 North, km 45", locationLo: "ສາຍ 13 ເໜືອ, km 45", status: "online", lastSeen: "1s ago", signal: 97, temp: 38, battery: 100, dataRate: "2.8 KB/s", uptime: "60d 0h" },
  { id: "WM-002", type: "wim", name: "WIM Sensor — Route 9 km 22", nameLo: "WIM ສາຍ 9 km 22", location: "Route 9 East, km 22", locationLo: "ສາຍ 9 ຕາເວັນອອກ, km 22", status: "online", lastSeen: "2s ago", signal: 93, temp: 40, battery: 100, dataRate: "2.5 KB/s", uptime: "45d 12h" },
  { id: "WM-003", type: "wim", name: "WIM Sensor — Route 1 km 88", nameLo: "WIM ສາຍ 1 km 88", location: "Route 1, km 88", locationLo: "ສາຍ 1, km 88", status: "warning", lastSeen: "8m ago", signal: 55, temp: 56, battery: 44, dataRate: "0.8 KB/s", uptime: "5d 3h" },
  { id: "WM-004", type: "wim", name: "WIM Sensor — Attapeu Rd", nameLo: "WIM ໂຮດ ອັດຕະປື", location: "Attapeu Road, km 12", locationLo: "ໂຮດ ອັດຕະປື, km 12", status: "offline", lastSeen: "2h ago", signal: 0, temp: 0, battery: 8, dataRate: "—", uptime: "—" },
];

const TYPE_META: Record<DeviceType, { lo: string; en: string; icon: any; color: string; bg: string }> = {
  scale: { lo: "ຊິງຊັ່ງ IoT", en: "IoT Scale", icon: ScaleIcon, color: "#4f46e5", bg: "bg-[#eef2ff]" },
  anpr: { lo: "ກ້ອງ ANPR", en: "ANPR Camera", icon: CameraIcon, color: "#0891b2", bg: "bg-[#ecfeff]" },
  wim: { lo: "ເຊັນເຊີ WIM", en: "WIM Sensor", icon: RadioIcon, color: "#7c3aed", bg: "bg-[#f5f3ff]" },
};

function StatusPill({ status, lo }: { status: DeviceStatus; lo: boolean }) {
  if (status === "online") return <Badge className={`gap-1 text-[10px] px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#16a34a] font-bold ${font}`}><span className="w-1.5 h-1.5 rounded-full bg-[#16a34a] animate-pulse inline-block" />{lo ? "ອອນລາຍ" : "Online"}</Badge>;
  if (status === "warning") return <Badge className={`gap-1 text-[10px] px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-bold ${font}`}><AlertTriangleIcon className="w-2.5 h-2.5" />{lo ? "ເຕືອນ" : "Warning"}</Badge>;
  return <Badge className={`gap-1 text-[10px] px-2 py-0.5 rounded-full bg-[#fef2f2] text-[#dc2626] font-bold ${font}`}><WifiOffIcon className="w-2.5 h-2.5" />{lo ? "ອອຟລາຍ" : "Offline"}</Badge>;
}

function SignalBar({ value }: { value: number }) {
  const color = value >= 80 ? "#16a34a" : value >= 50 ? "#d97706" : "#dc2626";
  return (
    <div className="flex items-end gap-0.5 h-4">
      {[25, 50, 75, 100].map((t, i) => (
        <div key={i} className="w-1.5 rounded-sm" style={{ height: `${(i + 1) * 4}px`, backgroundColor: value >= t ? color : "#e2e8f0" }} />
      ))}
    </div>
  );
}

export default function IoTInfrastructurePage() {
  const { language } = useLanguage();
  const lo = language === "lo";
  const [filter, setFilter] = useState<"all" | DeviceType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | DeviceStatus>("all");
  const [tick, setTick] = useState(0);

  useEffect(() => { const t = setInterval(() => setTick(p => p + 1), 5000); return () => clearInterval(t); }, []);

  const devices = DEVICES.filter(d => {
    if (filter !== "all" && d.type !== filter) return false;
    if (statusFilter !== "all" && d.status !== statusFilter) return false;
    return true;
  });

  const online = DEVICES.filter(d => d.status === "online").length;
  const warning = DEVICES.filter(d => d.status === "warning").length;
  const offline = DEVICES.filter(d => d.status === "offline").length;

  const kpis = [
    { lo: "ອຸປະກອນທັງໝົດ", en: "Total Devices", val: DEVICES.length.toString(), icon: ServerIcon, color: "#4f46e5", bg: "bg-[#eef2ff]" },
    { lo: "ອອນລາຍ", en: "Online", val: online.toString(), icon: CheckCircle2Icon, color: "#16a34a", bg: "bg-[#f0fdf4]" },
    { lo: "ເຕືອນ", en: "Warning", val: warning.toString(), icon: AlertTriangleIcon, color: "#d97706", bg: "bg-[#fef3c7]" },
    { lo: "ອອຟລາຍ", en: "Offline", val: offline.toString(), icon: WifiOffIcon, color: "#dc2626", bg: "bg-[#fef2f2]" },
  ];

  return (
    <div className={`flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] ${font}`}>
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{lo ? "ໜ້າຫຼັກ" : "Home"}</span><span className="mx-2">&gt;</span>
          <span className="text-[#4f46e5] font-medium">{lo ? "ສຸຂະພາບ IoT Infrastructure" : "IoT Infrastructure Health"}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#4f46e5] flex items-center justify-center"><ActivityIcon className="w-4 h-4 text-white" /></div>
            <div>
              <h1 className={`font-bold text-[#202020] dark:text-white text-lg ${font}`}>{lo ? "ສຸຂະພາບ IoT Infrastructure" : "IoT Infrastructure Health"}</h1>
              <p className={`text-[10px] text-[#94a3b8] ${font}`}>{lo ? "ຕິດຕາມສະຖານະ Online/Offline ຂອງ ຊິງຊັ່ງ, ກ້ອງ ANPR, ເຊັນເຊີ WIM" : "Live status of Mine Scales, ANPR Cameras, and WIM Sensors"}</p>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f0fdf4] border border-[#bbf7d0]">
              <div className="w-2 h-2 rounded-full bg-[#16a34a] animate-pulse" />
              <span className={`text-[10px] text-[#16a34a] font-bold ${font}`}>LIVE DATA</span>
            </div>
            <Button variant="outline" size="sm" className={`gap-1.5 text-xs ${font}`} onClick={() => setTick(p => p + 1)}>
              <RefreshCwIcon className="w-3.5 h-3.5" />{lo ? "ໂຫຼດໃໝ່" : "Refresh"}
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        {/* KPI cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpis.map(k => { const I = k.icon; return (
            <Card key={k.en} className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
              <div className="flex items-center justify-between">
                <div><p className={`text-[10px] text-[#64748b] ${font}`}>{lo ? k.lo : k.en}</p><p className={`text-2xl font-extrabold mt-0.5 ${font}`} style={{ color: k.color }}>{k.val}</p></div>
                <div className={`w-9 h-9 rounded-xl ${k.bg} flex items-center justify-center`}><I className="w-4.5 h-4.5" style={{ color: k.color }} /></div>
              </div>
            </Card>
          ); })}
        </div>

        {/* AI alert banner if offline/warning */}
        {(warning > 0 || offline > 0) && (
          <div className="flex items-start gap-3 p-3 rounded-xl bg-orange-50 dark:bg-orange-900/10 border border-orange-200 dark:border-orange-800">
            <BrainCircuitIcon className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
            <div>
              <p className={`text-xs font-bold text-orange-700 ${font}`}>{lo ? "AI ກວດພົບ ອຸປະກອນ ມີບັນຫາ" : "AI Infrastructure Alert"}</p>
              <p className={`text-[10px] text-orange-600 ${font}`}>
                {lo
                  ? `${warning} ອຸປະກອນ ເຕືອນ, ${offline} ອຸປະກອນ ອອຟລາຍ — ຂໍ້ມູນທີ່ສົ່ງອາດບໍ່ໃຊ່ Live Data`
                  : `${warning} devices in warning, ${offline} offline — transmitted data may not be live. Verify readings before approval.`}
              </p>
            </div>
          </div>
        )}

        {/* Device type tabs */}
        <div className="flex items-center gap-2 flex-wrap">
          {([
            { id: "all", lo: "ທຸກອຸປະກອນ", en: "All Devices" },
            { id: "scale", lo: "ຊິງຊັ່ງ IoT", en: "IoT Scales" },
            { id: "anpr", lo: "ກ້ອງ ANPR", en: "ANPR Cameras" },
            { id: "wim", lo: "ເຊັນເຊີ WIM", en: "WIM Sensors" },
          ] as const).map(t => (
            <button key={t.id} onClick={() => setFilter(t.id)} className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${font} ${filter === t.id ? "bg-[#4f46e5] text-white border-[#4f46e5]" : "bg-white dark:bg-[#1a1d2e] text-[#64748b] border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#4f46e5]"}`}>
              {lo ? t.lo : t.en}
            </button>
          ))}
          <div className="flex items-center gap-1.5 ml-auto">
            {(["all","online","warning","offline"] as const).map(s => (
              <button key={s} onClick={() => setStatusFilter(s)} className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-colors ${font} ${statusFilter === s ? "bg-[#1e293b] text-white border-[#1e293b]" : "bg-white dark:bg-[#1a1d2e] text-[#64748b] border-[#e2e8f0] dark:border-[#2d3348]"}`}>
                {s === "all" ? (lo ? "ທຸກ" : "All") : s === "online" ? (lo ? "ອອນ" : "Online") : s === "warning" ? (lo ? "ເຕືອນ" : "Warn") : (lo ? "ອອຟ" : "Off")}
              </button>
            ))}
          </div>
        </div>

        {/* Device grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {devices.map(d => {
            const meta = TYPE_META[d.type];
            const Icon = meta.icon;
            const isOff = d.status === "offline";
            return (
              <Card key={d.id} className={`shadow-none border rounded-xl overflow-hidden ${d.status === "offline" ? "border-[#fca5a5] dark:border-[#7f1d1d]/40 opacity-75" : d.status === "warning" ? "border-orange-300 dark:border-orange-700/40" : "border-[#e2e8f0] dark:border-[#2d3348]"}`}>
                <div className={`flex items-center gap-3 px-4 py-3 border-b ${d.status === "offline" ? "border-[#fef2f2] dark:border-[#7f1d1d]/20 bg-[#fef2f2]/30 dark:bg-[#7f1d1d]/10" : d.status === "warning" ? "border-orange-100 dark:border-orange-800/20 bg-orange-50/50 dark:bg-orange-900/10" : "border-[#e2e8f0] dark:border-[#2d3348]"}`}>
                  <div className={`w-8 h-8 rounded-lg ${meta.bg} flex items-center justify-center shrink-0`}>
                    <Icon className="w-4 h-4" style={{ color: meta.color }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`text-xs font-bold text-[#1e293b] dark:text-white truncate ${font}`}>{lo ? d.nameLo : d.name}</p>
                    <p className={`text-[10px] text-[#94a3b8] truncate ${font}`}>{lo ? d.locationLo : d.location}</p>
                  </div>
                  <StatusPill status={d.status} lo={lo} />
                </div>
                <div className="p-4 grid grid-cols-2 gap-3">
                  <div>
                    <p className={`text-[9px] text-[#94a3b8] uppercase mb-1 ${font}`}>{lo ? "ສັນຍານ" : "Signal"}</p>
                    <div className="flex items-center gap-2">
                      <SignalBar value={d.signal} />
                      <span className={`text-xs font-bold tabular-nums ${d.signal >= 80 ? "text-[#16a34a]" : d.signal >= 50 ? "text-[#d97706]" : "text-[#dc2626]"}`}>{isOff ? "—" : `${d.signal}%`}</span>
                    </div>
                  </div>
                  <div>
                    <p className={`text-[9px] text-[#94a3b8] uppercase mb-1 ${font}`}>{lo ? "ອຸນຫະພູມ" : "Temperature"}</p>
                    <div className="flex items-center gap-1.5">
                      <ThermometerIcon className={`w-3.5 h-3.5 ${d.temp > 50 ? "text-[#dc2626]" : d.temp > 40 ? "text-[#d97706]" : "text-[#64748b]"}`} />
                      <span className={`text-xs font-bold ${d.temp > 50 ? "text-[#dc2626]" : d.temp > 40 ? "text-[#d97706]" : "text-[#64748b]"}`}>{isOff ? "—" : `${d.temp}°C`}</span>
                    </div>
                  </div>
                  <div>
                    <p className={`text-[9px] text-[#94a3b8] uppercase mb-1 ${font}`}>{lo ? "ແບັດ" : "Battery"}</p>
                    <div className="flex items-center gap-1.5">
                      <BatteryFullIcon className={`w-3.5 h-3.5 ${d.battery < 20 ? "text-[#dc2626]" : d.battery < 50 ? "text-[#d97706]" : "text-[#16a34a]"}`} />
                      <span className={`text-xs font-bold ${d.battery < 20 ? "text-[#dc2626]" : d.battery < 50 ? "text-[#d97706]" : "text-[#64748b]"}`}>{isOff ? "—" : `${d.battery}%`}</span>
                    </div>
                  </div>
                  <div>
                    <p className={`text-[9px] text-[#94a3b8] uppercase mb-1 ${font}`}>{lo ? "ອັດຕາຂໍ້ມູນ" : "Data Rate"}</p>
                    <div className="flex items-center gap-1.5">
                      <ZapIcon className="w-3 h-3 text-[#4f46e5]" />
                      <span className={`text-xs font-semibold text-[#4f46e5] ${font}`}>{d.dataRate}</span>
                    </div>
                  </div>
                  <div>
                    <p className={`text-[9px] text-[#94a3b8] uppercase mb-1 ${font}`}>{lo ? "ເຫັນລ່າສຸດ" : "Last Seen"}</p>
                    <p className={`text-xs font-semibold ${d.status === "offline" ? "text-[#dc2626]" : "text-[#64748b]"} ${font}`}>{d.lastSeen}</p>
                  </div>
                  <div>
                    <p className={`text-[9px] text-[#94a3b8] uppercase mb-1 ${font}`}>{lo ? "ໂຕ ID" : "Device ID"}</p>
                    <p className="text-[10px] font-mono font-bold text-[#4f46e5]">{d.id}</p>
                  </div>
                </div>
                <div className={`px-4 py-2 border-t flex items-center justify-between ${d.status === "offline" ? "border-[#fef2f2] dark:border-[#7f1d1d]/20 bg-[#fef2f2]/20" : d.status === "warning" ? "border-orange-100 bg-orange-50/30" : "border-[#f1f5f9] dark:border-[#1e2235]"}`}>
                  <span className={`text-[9px] text-[#94a3b8] uppercase ${font}`}>{lo ? "ເຮັດວຽກຕໍ່ເນື່ອງ" : "Uptime"}</span>
                  <span className={`text-[10px] font-bold ${d.status === "offline" ? "text-[#dc2626]" : "text-[#059669]"} ${font}`}>{d.uptime}</span>
                </div>
              </Card>
            );
          })}
        </div>

        {devices.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <WifiOffIcon className="w-12 h-12 text-[#e2e8f0]" />
            <p className={`text-sm text-[#94a3b8] ${font}`}>{lo ? "ບໍ່ພົບອຸປະກອນ" : "No devices found"}</p>
          </div>
        )}
      </div>
    </div>
  );
}

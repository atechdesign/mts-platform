import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  SatelliteIcon,
  ScaleIcon,
  ShipIcon,
  CpuIcon,
  CheckCircle2Icon,
  XCircleIcon,
  AlertTriangleIcon,
  ClockIcon,
  ArrowRightIcon,
  RefreshCwIcon,
  PlusIcon,
  SettingsIcon,
  ChevronRightIcon,
  ActivityIcon,
  WifiIcon,
  WifiOffIcon,
  LinkIcon,
  ExternalLinkIcon,
  CopyIcon,
  TrashIcon,
  PlayIcon,
  PauseIcon,
  KeyIcon,
} from "lucide-react";

const lb = {
  pageTitle: { lo: "ການເຊື່ອມຕໍ່ຂໍ້ມູນ", en: "Data Integration" },
  pageDesc: {
    lo: "ເຊື່ອມຕໍ່ ແລະ ສົ່ງຂໍ້ມູນລະຫວ່າງລະບົບຕ່າງໆ ເຊັ່ນ GPS, ດ່ານ ແລະ ຖານຂໍ້ມູນກາງ",
    en: "Connect and synchronize data between systems such as GPS, checkpoints and central databases",
  },
  bcHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  bcIntegration: { lo: "ການເຊື່ອມຕໍ່ຂໍ້ມູນ", en: "Data Integration" },
  tabGps: { lo: "ເຊື່ອມຕໍ່ GPS", en: "GPS Integration" },
  tabWeighbridge: { lo: "ເຊື່ອມຕໍ່ຊິງຊັ່ງ", en: "Weighbridge Integration" },
  tabCustoms: { lo: "ເຊື່ອມຕໍ່ພາສີ", en: "Customs Integration" },
  tabIot: { lo: "ອຸປະກອນ IoT", en: "IoT Devices" },
  connected: { lo: "ເຊື່ອມຕໍ່ແລ້ວ", en: "Connected" },
  disconnected: { lo: "ຕັດການເຊື່ອມຕໍ່", en: "Disconnected" },
  error: { lo: "ຜິດພາດ", en: "Error" },
  syncing: { lo: "ກຳລັງ sync", en: "Syncing" },
  lastSync: { lo: "ອັບເດດລ່າສຸດ", en: "Last Sync" },
  endpoint: { lo: "Endpoint URL", en: "Endpoint URL" },
  apiKey: { lo: "API Key", en: "API Key" },
  method: { lo: "ວິທີ", en: "Method" },
  dataFormat: { lo: "ຮູບແບບຂໍ້ມູນ", en: "Data Format" },
  frequency: { lo: "ຄວາມຖີ່", en: "Frequency" },
  addConnection: { lo: "ເພີ່ມການເຊື່ອມຕໍ່", en: "Add Connection" },
  testConnection: { lo: "ທົດສອບ", en: "Test" },
  configure: { lo: "ຕັ້ງຄ່າ", en: "Configure" },
  totalConnections: { lo: "ການເຊື່ອມຕໍ່ທັງໝົດ", en: "Total Connections" },
  activeConnections: { lo: "ເຊື່ອມຕໍ່ຢູ່", en: "Active" },
  failedConnections: { lo: "ຜິດພາດ", en: "Failed" },
  dataVolume: { lo: "ປະລິມານຂໍ້ມູນ", en: "Data Volume" },
  records: { lo: "ລາຍການ", en: "records" },
  perDay: { lo: "ຕໍ່ມື້", en: "/day" },
  viewLogs: { lo: "ເບິ່ງ logs", en: "View Logs" },
  configTitle: { lo: "ຕັ້ງຄ່າການເຊື່ອມຕໍ່", en: "Connection Configuration" },
  webhookUrl: { lo: "Webhook URL", en: "Webhook URL" },
  authType: { lo: "ການພິສູດ", en: "Authentication" },
  requestsToday: { lo: "ຄຳຂໍມື້ນີ້", en: "Requests Today" },
  successRate: { lo: "ອັດຕາສຳເລັດ", en: "Success Rate" },
  avgLatency: { lo: "ຄ່າສະເລ່ຍ latency", en: "Avg Latency" },
  name: { lo: "ຊື່", en: "Name" },
  status: { lo: "ສະຖານະ", en: "Status" },
  type: { lo: "ປະເພດ", en: "Type" },
  provider: { lo: "ຜູ້ໃຫ້ບໍລິການ", en: "Provider" },
  actions: { lo: "ຈັດການ", en: "Actions" },
  recentActivity: { lo: "ກິດຈະກຳລ່າສຸດ", en: "Recent Activity" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const gpsConnections = [
  {
    id: 1,
    name: "MTS GPS Fleet Tracker",
    provider: "Teltonika",
    endpoint: "https://api.teltonika.gps/v2/track",
    apiKey: "tk_live_****8a3f",
    method: "REST API",
    format: "JSON",
    frequency: "30s",
    status: "connected" as const,
    lastSync: "2026-03-13 11:42:30",
    requestsToday: 12450,
    successRate: 99.8,
    avgLatency: "120ms",
    devices: 87,
  },
  {
    id: 2,
    name: "ລົດຂົນສົ່ງ GPS",
    provider: "Queclink",
    endpoint: "https://api.queclink.io/v1/positions",
    apiKey: "ql_****d29b",
    method: "WebSocket",
    format: "Protobuf",
    frequency: "15s",
    status: "connected" as const,
    lastSync: "2026-03-13 11:42:28",
    requestsToday: 24100,
    successRate: 99.5,
    avgLatency: "85ms",
    devices: 142,
  },
  {
    id: 3,
    name: "ສະຖານີ GPS ປະຈຳທີ່",
    provider: "Custom NMEA",
    endpoint: "tcp://192.168.1.50:5000",
    apiKey: "-",
    method: "TCP Socket",
    format: "NMEA 0183",
    frequency: "5s",
    status: "error" as const,
    lastSync: "2026-03-13 09:15:00",
    requestsToday: 0,
    successRate: 0,
    avgLatency: "-",
    devices: 5,
  },
];

const weighbridgeConnections = [
  {
    id: 1,
    name: "WIM ດ່ານພາກເໜືອ",
    provider: "Mettler Toledo",
    endpoint: "https://wim-north.mts.la/api/v1/weights",
    apiKey: "mt_****7f2e",
    method: "REST API",
    format: "JSON",
    frequency: "Real-time",
    status: "connected" as const,
    lastSync: "2026-03-13 11:40:15",
    requestsToday: 342,
    successRate: 100,
    avgLatency: "200ms",
  },
  {
    id: 2,
    name: "WIM ດ່ານພາກໃຕ້",
    provider: "Avery Weigh-Tronix",
    endpoint: "https://wim-south.mts.la/api/v1/weights",
    apiKey: "aw_****e1a4",
    method: "REST API",
    format: "XML",
    frequency: "Real-time",
    status: "connected" as const,
    lastSync: "2026-03-13 11:39:50",
    requestsToday: 278,
    successRate: 99.6,
    avgLatency: "180ms",
  },
  {
    id: 3,
    name: "WIM ດ່ານຕະເວັນອອກ",
    provider: "Rice Lake",
    endpoint: "https://wim-east.mts.la/api/v1/weights",
    apiKey: "rl_****c3b5",
    method: "MQTT",
    format: "JSON",
    frequency: "Real-time",
    status: "disconnected" as const,
    lastSync: "2026-03-12 23:15:00",
    requestsToday: 0,
    successRate: 0,
    avgLatency: "-",
  },
];

const customsConnections = [
  {
    id: 1,
    name: "ລະບົບ ASYCUDA (ພາສີ)",
    provider: "UNCTAD",
    endpoint: "https://asycuda.customs.gov.la/api/v3/declarations",
    apiKey: "asy_****a9d2",
    method: "SOAP/REST",
    format: "XML/JSON",
    frequency: "15min",
    status: "connected" as const,
    lastSync: "2026-03-13 11:30:00",
    requestsToday: 156,
    successRate: 98.7,
    avgLatency: "450ms",
  },
  {
    id: 2,
    name: "ລະບົບ NSW (National Single Window)",
    provider: "MOF-IT",
    endpoint: "https://nsw.mof.gov.la/api/export-permits",
    apiKey: "nsw_****b7c1",
    method: "REST API",
    format: "JSON",
    frequency: "5min",
    status: "connected" as const,
    lastSync: "2026-03-13 11:35:00",
    requestsToday: 89,
    successRate: 99.1,
    avgLatency: "320ms",
  },
  {
    id: 3,
    name: "ລະບົບ TaxRIS (ກົມສ່ວຍສາອາກອນ)",
    provider: "MOF Tax Dept",
    endpoint: "https://taxris.tax.gov.la/api/v2/mining-tax",
    apiKey: "txr_****f5e8",
    method: "REST API",
    format: "JSON",
    frequency: "1hr",
    status: "syncing" as const,
    lastSync: "2026-03-13 11:00:00",
    requestsToday: 24,
    successRate: 95.8,
    avgLatency: "680ms",
  },
];

const iotDevices = [
  {
    id: 1,
    name: "ເຊັນເຊີ Dust PM2.5 - ບໍ່ A",
    type: "Environmental Sensor",
    provider: "Sensirion",
    protocol: "MQTT",
    status: "connected" as const,
    lastData: "2026-03-13 11:42:00",
    battery: "92%",
    signal: "Strong",
  },
  {
    id: 2,
    name: "ເຊັນເຊີນ້ຳໜັກ Conveyor Belt",
    type: "Load Cell",
    provider: "HBM",
    protocol: "Modbus TCP",
    status: "connected" as const,
    lastData: "2026-03-13 11:42:30",
    battery: "N/A",
    signal: "Wired",
  },
  {
    id: 3,
    name: "CCTV AI Camera - Gate 01",
    type: "Smart Camera",
    provider: "Hikvision",
    protocol: "RTSP/API",
    status: "connected" as const,
    lastData: "2026-03-13 11:42:31",
    battery: "N/A",
    signal: "Wired",
  },
  {
    id: 4,
    name: "Water Quality Sensor - River",
    type: "Water Sensor",
    provider: "YSI",
    protocol: "LoRaWAN",
    status: "disconnected" as const,
    lastData: "2026-03-12 18:00:00",
    battery: "15%",
    signal: "Weak",
  },
  {
    id: 5,
    name: "Vibration Sensor - Crusher",
    type: "Vibration",
    provider: "SKF",
    protocol: "BLE Gateway",
    status: "connected" as const,
    lastData: "2026-03-13 11:41:00",
    battery: "78%",
    signal: "Good",
  },
  {
    id: 6,
    name: "Fuel Level Sensor - Tank 3",
    type: "Fuel Sensor",
    provider: "Omnicomm",
    protocol: "CAN Bus",
    status: "error" as const,
    lastData: "2026-03-13 08:30:00",
    battery: "N/A",
    signal: "No Signal",
  },
];

const statusColors = {
  connected:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
  disconnected:
    "bg-gray-100 text-gray-600 dark:bg-gray-800/50 dark:text-gray-400",
  error: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400",
  syncing: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",
};

function StatusBadge({
  status,
  lang,
}: {
  status: "connected" | "disconnected" | "error" | "syncing";
  lang: "lo" | "en";
}) {
  const icons = {
    connected: CheckCircle2Icon,
    disconnected: WifiOffIcon,
    error: XCircleIcon,
    syncing: RefreshCwIcon,
  };
  const labels = {
    connected: lb.connected,
    disconnected: lb.disconnected,
    error: lb.error,
    syncing: lb.syncing,
  };
  const Icon = icons[status];
  return (
    <Badge
      className={`gap-1 text-xs font-medium border-0 ${statusColors[status]}`}
      data-testid={`badge-status-${status}`}
    >
      <Icon
        className={`w-3 h-3 ${status === "syncing" ? "animate-spin" : ""}`}
      />
      {t(labels[status], lang)}
    </Badge>
  );
}

function StatCard({
  title,
  value,
  sub,
  icon: Icon,
  color,
}: {
  title: string;
  value: string;
  sub?: string;
  icon: any;
  color: string;
}) {
  return (
    <Card className="p-4 shadow-none border-0 bg-white dark:bg-[#1a1d2e]">
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${color}`}
        >
          <Icon className="w-5 h-5 text-white" />
        </div>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-xs text-[#64748b] ">{title}</span>
          <span className="text-xl font-bold text-[#1e293b] dark:text-white ">
            {value}
          </span>
          {sub && <span className="text-xs text-[#64748b] ">{sub}</span>}
        </div>
      </div>
    </Card>
  );
}

function ConnectionTable({
  connections,
  lang,
  showDevices,
}: {
  connections: any[];
  lang: "lo" | "en";
  showDevices?: boolean;
}) {
  const [configId, setConfigId] = useState<number | null>(null);
  const configRow = connections.find((c) => c.id === configId);

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm ">
          <thead>
            <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                {t(lb.name, lang)}
              </th>
              <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                {t(lb.provider, lang)}
              </th>
              <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                {t(lb.method, lang)}
              </th>
              <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                {t(lb.status, lang)}
              </th>
              <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                {t(lb.lastSync, lang)}
              </th>
              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                {t(lb.requestsToday, lang)}
              </th>
              <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                {t(lb.successRate, lang)}
              </th>
              <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                {t(lb.actions, lang)}
              </th>
            </tr>
          </thead>
          <tbody>
            {connections.map((c) => (
              <tr
                key={c.id}
                className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                data-testid={`row-conn-${c.id}`}
              >
                <td className="py-3 px-3">
                  <div className="flex flex-col">
                    <span className="text-[#1e293b] dark:text-white font-medium">
                      {c.name}
                    </span>
                    <span className="text-[10px] text-[#94a3b8] font-mono truncate max-w-[200px]">
                      {c.endpoint}
                    </span>
                  </div>
                </td>
                <td className="py-3 px-3 text-[#64748b]">{c.provider}</td>
                <td className="py-3 px-3">
                  <Badge variant="outline" className="text-xs">
                    {c.method || c.protocol}
                  </Badge>
                </td>
                <td className="py-3 px-3 text-center">
                  <StatusBadge status={c.status} lang={lang} />
                </td>
                <td className="py-3 px-3 text-xs text-[#64748b]">
                  {c.lastSync || c.lastData}
                </td>
                <td className="py-3 px-3 text-right font-semibold text-[#1e293b] dark:text-white">
                  {(c.requestsToday || 0).toLocaleString()}
                </td>
                <td className="py-3 px-3 text-right">
                  {c.successRate > 0 ? (
                    <span
                      className={`font-semibold ${c.successRate >= 99 ? "text-emerald-600" : c.successRate >= 95 ? "text-amber-500" : "text-red-500"}`}
                    >
                      {c.successRate}%
                    </span>
                  ) : (
                    <span className="text-[#94a3b8]">-</span>
                  )}
                </td>
                <td className="py-3 px-3 text-center">
                  <div className="flex items-center justify-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-xs gap-1 h-7"
                      onClick={() => setConfigId(c.id)}
                      data-testid={`btn-config-${c.id}`}
                    >
                      <SettingsIcon className="w-3.5 h-3.5" />
                      {t(lb.configure, lang)}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-xs gap-1 h-7"
                      data-testid={`btn-test-${c.id}`}
                    >
                      <PlayIcon className="w-3.5 h-3.5" />
                      {t(lb.testConnection, lang)}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={!!configRow} onOpenChange={() => setConfigId(null)}>
        {configRow && (
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="">{t(lb.configTitle, lang)}</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-4 ">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-semibold text-[#1e293b] dark:text-white">
                    {configRow.name}
                  </h4>
                  <p className="text-xs text-[#94a3b8]">{configRow.provider}</p>
                </div>
                <StatusBadge status={configRow.status} lang={lang} />
              </div>

              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-[#f8fafc] dark:bg-[#16192a]">
                  <label className="text-xs text-[#94a3b8] block mb-1">
                    {t(lb.endpoint, lang)}
                  </label>
                  <div className="flex items-center gap-2">
                    <code className="text-sm text-[#1e293b] dark:text-white flex-1 font-mono break-all">
                      {configRow.endpoint}
                    </code>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 shrink-0"
                      aria-label="Copy"
                    >
                      <CopyIcon className="w-3.5 h-3.5 text-[#94a3b8]" />
                    </Button>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#f8fafc] dark:bg-[#16192a]">
                  <label className="text-xs text-[#94a3b8] block mb-1">
                    {t(lb.apiKey, lang)}
                  </label>
                  <div className="flex items-center gap-2">
                    <code className="text-sm text-[#1e293b] dark:text-white font-mono">
                      {configRow.apiKey}
                    </code>
                    <KeyIcon className="w-3.5 h-3.5 text-[#94a3b8]" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="p-3 rounded-xl bg-[#f8fafc] dark:bg-[#16192a] text-center">
                    <span className="text-[10px] text-[#94a3b8] block">
                      {t(lb.method, lang)}
                    </span>
                    <span className="text-sm font-semibold text-[#1e293b] dark:text-white">
                      {configRow.method || configRow.protocol}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#f8fafc] dark:bg-[#16192a] text-center">
                    <span className="text-[10px] text-[#94a3b8] block">
                      {t(lb.dataFormat, lang)}
                    </span>
                    <span className="text-sm font-semibold text-[#1e293b] dark:text-white">
                      {configRow.format || "-"}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#f8fafc] dark:bg-[#16192a] text-center">
                    <span className="text-[10px] text-[#94a3b8] block">
                      {t(lb.frequency, lang)}
                    </span>
                    <span className="text-sm font-semibold text-[#1e293b] dark:text-white">
                      {configRow.frequency || "-"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="p-3 rounded-xl bg-[#f8fafc] dark:bg-[#16192a] text-center">
                    <span className="text-[10px] text-[#94a3b8] block">
                      {t(lb.requestsToday, lang)}
                    </span>
                    <span className="text-sm font-bold text-[#4f46e5]">
                      {(configRow.requestsToday || 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#f8fafc] dark:bg-[#16192a] text-center">
                    <span className="text-[10px] text-[#94a3b8] block">
                      {t(lb.successRate, lang)}
                    </span>
                    <span
                      className={`text-sm font-bold ${configRow.successRate >= 99 ? "text-emerald-600" : "text-amber-500"}`}
                    >
                      {configRow.successRate}%
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#f8fafc] dark:bg-[#16192a] text-center">
                    <span className="text-[10px] text-[#94a3b8] block">
                      {t(lb.avgLatency, lang)}
                    </span>
                    <span className="text-sm font-bold text-[#1e293b] dark:text-white">
                      {configRow.avgLatency}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <Button className="flex-1 gap-1" data-testid="btn-test-modal">
                  <PlayIcon className="w-4 h-4" />
                  {t(lb.testConnection, lang)}
                </Button>
                <Button
                  variant="outline"
                  className="gap-1"
                  data-testid="btn-view-logs"
                >
                  <ActivityIcon className="w-4 h-4" />
                  {t(lb.viewLogs, lang)}
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

export function DataIntegrationPage() {
  const { language } = useLanguage();
  const [location] = useLocation();
  const defaultTab = useMemo(() => {
    if (location.includes("weighbridge")) return "weighbridge";
    if (location.includes("customs")) return "customs";
    if (location.includes("iot")) return "iot";
    return "gps";
  }, [location]);

  const allConns = [
    ...gpsConnections,
    ...weighbridgeConnections,
    ...customsConnections,
  ];
  const totalActive = allConns.filter((c) => c.status === "connected").length;
  const totalFailed = allConns.filter(
    (c) => c.status === "error" || c.status === "disconnected",
  ).length;
  const totalRequests = allConns.reduce(
    (s, c) => s + (c.requestsToday || 0),
    0,
  );

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="data-integration-page"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
        <nav
          className="flex items-center gap-2 text-sm text-[#64748b] "
          data-testid="breadcrumb-integration"
        >
          <span>{t(lb.bcHome, language)}</span>
          <ChevronRightIcon className="w-3.5 h-3.5" />
          <span className="text-[#4f46e5] font-medium">
            {t(lb.bcIntegration, language)}
          </span>
        </nav>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1
              className="text-2xl font-bold text-[#1e293b] dark:text-white "
              data-testid="text-page-title"
            >
              {t(lb.pageTitle, language)}
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5 ">
              {t(lb.pageDesc, language)}
            </p>
          </div>
          <Button className="gap-1" data-testid="btn-add-connection">
            <PlusIcon className="w-4 h-4" />
            {t(lb.addConnection, language)}
          </Button>
        </div>
      </div>

      <div className="p-3 sm:p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <StatCard
            title={t(lb.totalConnections, language)}
            value={String(allConns.length)}
            sub={`+ ${iotDevices.length} IoT`}
            icon={LinkIcon}
            color="bg-[#4f46e5]"
          />
          <StatCard
            title={t(lb.activeConnections, language)}
            value={String(totalActive)}
            sub={`/ ${allConns.length}`}
            icon={WifiIcon}
            color="bg-emerald-600"
          />
          <StatCard
            title={t(lb.failedConnections, language)}
            value={String(totalFailed)}
            icon={AlertTriangleIcon}
            color="bg-red-500"
          />
          <StatCard
            title={t(lb.dataVolume, language)}
            value={totalRequests.toLocaleString()}
            sub={t(lb.requestsToday, language)}
            icon={ActivityIcon}
            color="bg-[#7c3aed]"
          />
        </div>

        <Tabs defaultValue={defaultTab} key={defaultTab} className="w-full">
          <TabsList
            className="w-full justify-start bg-white dark:bg-[#1a1d2e] rounded-xl p-1 mb-4 gap-1 h-auto flex-wrap border border-[#e2e8f0] dark:border-[#2d3348]"
            data-testid="tabs-integration"
          >
            {[
              {
                v: "gps",
                icon: SatelliteIcon,
                label: lb.tabGps,
                count: gpsConnections.length,
              },
              {
                v: "weighbridge",
                icon: ScaleIcon,
                label: lb.tabWeighbridge,
                count: weighbridgeConnections.length,
              },
              {
                v: "customs",
                icon: ShipIcon,
                label: lb.tabCustoms,
                count: customsConnections.length,
              },
              {
                v: "iot",
                icon: CpuIcon,
                label: lb.tabIot,
                count: iotDevices.length,
              },
            ].map((tab) => (
              <TabsTrigger
                key={tab.v}
                value={tab.v}
                className="rounded-lg px-4 py-2 text-sm gap-2 data-[state=active]:bg-[#4f46e5] data-[state=active]:text-white data-[state=active]:"
                data-testid={`tab-${tab.v}`}
              >
                <tab.icon className="w-4 h-4" />
                {t(tab.label, language)}
                <Badge
                  variant="secondary"
                  className="ml-1 text-[10px] h-5 px-1.5"
                >
                  {tab.count}
                </Badge>
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="gps" className="mt-0">
            <Card
              className="p-4 shadow-none border-0 bg-white dark:bg-[#1a1d2e]"
              data-testid="table-gps"
            >
              <ConnectionTable connections={gpsConnections} lang={language} />
            </Card>
          </TabsContent>

          <TabsContent value="weighbridge" className="mt-0">
            <Card
              className="p-4 shadow-none border-0 bg-white dark:bg-[#1a1d2e]"
              data-testid="table-weighbridge"
            >
              <ConnectionTable
                connections={weighbridgeConnections}
                lang={language}
              />
            </Card>
          </TabsContent>

          <TabsContent value="customs" className="mt-0">
            <Card
              className="p-4 shadow-none border-0 bg-white dark:bg-[#1a1d2e]"
              data-testid="table-customs"
            >
              <ConnectionTable
                connections={customsConnections}
                lang={language}
              />
            </Card>
          </TabsContent>

          <TabsContent value="iot" className="mt-0">
            <Card
              className="p-4 shadow-none border-0 bg-white dark:bg-[#1a1d2e]"
              data-testid="table-iot"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-sm ">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {t(lb.name, language)}
                      </th>
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {t(lb.type, language)}
                      </th>
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {t(lb.provider, language)}
                      </th>
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        Protocol
                      </th>
                      <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {t(lb.status, language)}
                      </th>
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {t(lb.lastSync, language)}
                      </th>
                      <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        Battery
                      </th>
                      <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        Signal
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {iotDevices.map((d) => (
                      <tr
                        key={d.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                        data-testid={`row-iot-${d.id}`}
                      >
                        <td className="py-3 px-3 text-[#1e293b] dark:text-white font-medium">
                          {d.name}
                        </td>
                        <td className="py-3 px-3 text-[#64748b] text-xs">
                          {d.type}
                        </td>
                        <td className="py-3 px-3 text-[#64748b]">
                          {d.provider}
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant="outline" className="text-xs">
                            {d.protocol}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <StatusBadge status={d.status} lang={language} />
                        </td>
                        <td className="py-3 px-3 text-xs text-[#64748b]">
                          {d.lastData}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`text-xs font-medium ${d.battery === "15%" ? "text-red-500" : "text-[#1e293b] dark:text-white"}`}
                          >
                            {d.battery}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <Badge
                            className={`text-xs border-0 ${d.signal === "Strong" || d.signal === "Good" || d.signal === "Wired" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400" : d.signal === "Weak" ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400" : "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400"}`}
                          >
                            {d.signal}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

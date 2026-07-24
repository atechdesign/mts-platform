import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getWimDetections } from "@/lib/wimApi";
import { useLanguage } from "@/lib/useLanguage";
import {
  NavigationIcon,
  ScaleIcon,
  TruckIcon,
  ActivityIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  MapPinIcon,
  GaugeIcon,
  WeightIcon,
  ArrowLeftIcon,
  RefreshCwIcon,
  SignalIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

const font = "font-['Noto_Sans_Lao','Inter',sans-serif]";

const GPS_VEHICLES = [
  {
    plate: "1ກ 8801",
    driver: "ທ. ບຸນມີ ດວງດີ",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    status: "moving",
    speed: 62,
    location: "ແຂວງອຸດົມໄຊ → ວຽງຈັນ",
    mineral: "ທອງຄຳ",
    lastUpdate: "2 ນາທີ",
  },
  {
    plate: "2ກ 3312",
    driver: "ທ. ສົມສັກ ພົມມະ",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    status: "stopped",
    speed: 0,
    location: "ດ່ານສະຫວັນນະເຂດ",
    mineral: "ແຮ່ເຫຼັກ",
    lastUpdate: "15 ນາທີ",
  },
  {
    plate: "3ກ 5567",
    driver: "ທ. ຄຳແສງ ສີດາ",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    status: "moving",
    speed: 55,
    location: "ແຂວງຜົ້ງສາລີ → ຫຼວງນໍ້າທາ",
    mineral: "ຖ່ານຫີນ",
    lastUpdate: "5 ນາທີ",
  },
  {
    plate: "4ກ 1122",
    driver: "ທ. ສຸລິໄຊ ພັດທະນາ",
    company: "ບໍລິສັດ ສະຫວັນ ມາຍນິ້ງ",
    status: "at_wim",
    speed: 0,
    location: "ດ່ານຊັ່ງ WIM ວຽງຈັນ",
    mineral: "ທອງແດງ",
    lastUpdate: "1 ນາທີ",
  },
  {
    plate: "5ກ 7734",
    driver: "ທ. ວິໄລ ສາຍສີ",
    company: "ບໍລິສັດ ວຽງຈັນ ມາຍນິ້ງ",
    status: "moving",
    speed: 70,
    location: "ແຂວງຄຳມ່ວນ → ສາວັນນະເຂດ",
    mineral: "ສັງກະສີ",
    lastUpdate: "8 ນາທີ",
  },
  {
    plate: "6ກ 4488",
    driver: "ນ. ມາລີ ພົງສະຫວັນ",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    status: "alert",
    speed: 0,
    location: "ແຂວງໄຊຍະບູລີ",
    mineral: "ດີບຸກ",
    lastUpdate: "45 ນາທີ",
  },
  {
    plate: "7ກ 9901",
    driver: "ທ. ດາວ ສີລາ",
    company: "ບໍລິສັດ ຈຳປາສັກ ໂກນ",
    status: "moving",
    speed: 48,
    location: "ແຂວງຈຳປາສັກ → ດ່ານວັງເຕົ່າ",
    mineral: "ຄໍາ",
    lastUpdate: "3 ນາທີ",
  },
  {
    plate: "8ກ 2245",
    driver: "ທ. ລໍ ສຸລິວົງ",
    company: "ບໍລิສັດ ເອໄອດີຊີ",
    status: "stopped",
    speed: 0,
    location: "ຄັງສິນຄ້າ ພາກໃຕ້",
    mineral: "ເງິນ",
    lastUpdate: "30 ນາທີ",
  },
];

const WIM_RECORDS = [
  {
    id: "WIM-001",
    plate: "4ກ 1122",
    driver: "ທ. ສຸລິໄຊ ພັດທະນາ",
    company: "ບໍລິສັດ ສະຫວັນ ມາຍນິ້ງ",
    station: "WIM ວຽງຈັນ",
    gross: 28.4,
    tare: 8.0,
    net: 20.4,
    declared: 20.0,
    status: "pass",
    time: "10:23",
  },
  {
    id: "WIM-002",
    plate: "2ກ 3312",
    driver: "ທ. ສົມສັກ ພົມມະ",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    station: "WIM ສາວັນ",
    gross: 35.2,
    tare: 8.2,
    net: 27.0,
    declared: 25.0,
    status: "overweight",
    time: "09:47",
  },
  {
    id: "WIM-003",
    plate: "1ກ 8801",
    driver: "ທ. ບຸນມີ ດວງດີ",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    station: "WIM ບໍ່ເຕັນ",
    gross: 22.6,
    tare: 7.8,
    net: 14.8,
    declared: 15.0,
    status: "pass",
    time: "08:15",
  },
  {
    id: "WIM-004",
    plate: "5ກ 7734",
    driver: "ທ. ວິໄລ ສາຍສີ",
    company: "ບໍລິສັດ ວຽງຈັນ ມາຍນິ້ງ",
    station: "WIM ສາວັນ",
    gross: 31.8,
    tare: 8.1,
    net: 23.7,
    declared: 22.0,
    status: "warning",
    time: "11:05",
  },
  {
    id: "WIM-005",
    plate: "3ກ 5567",
    driver: "ທ. ຄຳແສງ ສີດາ",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    station: "WIM ຫຼວງພະບາງ",
    gross: 19.2,
    tare: 7.5,
    net: 11.7,
    declared: 12.0,
    status: "pass",
    time: "07:30",
  },
];

type GpsStatus = "moving" | "stopped" | "at_wim" | "alert";
type WimStatus = "pass" | "overweight" | "warning";

const GPS_STATUS: Record<GpsStatus, { lo: string; en: string; cls: string }> = {
  moving: { lo: "ກຳລັງແລ່ນ", en: "Moving", cls: "bg-[#dcfce7] text-[#166534]" },
  stopped: { lo: "ຢຸດ", en: "Stopped", cls: "bg-[#f1f5f9] text-[#475569]" },
  at_wim: {
    lo: "ຢູ່ດ່ານຊັ່ງ",
    en: "At WIM",
    cls: "bg-[#dbeafe] text-[#1d4ed8]",
  },
  alert: { lo: "ເຕືອນໄພ", en: "Alert", cls: "bg-[#fee2e2] text-[#991b1b]" },
};

const WIM_STATUS: Record<WimStatus, { lo: string; en: string; cls: string }> = {
  pass: { lo: "ຜ່ານ", en: "Pass", cls: "bg-[#dcfce7] text-[#166534]" },
  overweight: {
    lo: "ນ້ຳໜັກເກີນ",
    en: "Overweight",
    cls: "bg-[#fee2e2] text-[#991b1b]",
  },
  warning: { lo: "ເຕືອນ", en: "Warning", cls: "bg-[#fef3c7] text-[#92400e]" },
};

export default function VehicleTrackingPage() {
  const { data: trackingResponse, isLoading } = useQuery<any>({
    queryKey: ["/api/transport/tracking"],
  });

  const GPS_VEHICLES_DB: typeof GPS_VEHICLES =
    trackingResponse?.data?.GPS_VEHICLES || GPS_VEHICLES;

  // Real WIM weigh-in records from the live NR13S KM228 scale (falls back to the
  // sample rows only if the WIM service is unreachable).
  const { data: wimData } = useQuery({
    queryKey: ["wim", "vehicle-tracking-records"],
    queryFn: () => getWimDetections({ type: "detect", size: 25 }),
    refetchInterval: 60_000,
  });
  const realWimRecords: typeof WIM_RECORDS = useMemo(
    () =>
      (wimData?.items ?? []).map((d, i) => {
        const t = Math.round((d.totalWeight / 1000) * 10) / 10;
        return {
          id: d.detectCode ? d.detectCode.slice(-8) : `WIM-${i + 1}`,
          plate: d.plate,
          driver: "—",
          company: d.road || "—",
          station: d.siteName,
          gross: t,
          tare: 0,
          net: t,
          declared: Math.round((d.limitWeight / 1000) * 10) / 10,
          status: d.overloaded ? "overweight" : "pass",
          time: (d.time || "").slice(11, 16),
        };
      }),
    [wimData],
  );
  const WIM_RECORDS_DB: typeof WIM_RECORDS =
    realWimRecords.length > 0
      ? realWimRecords
      : trackingResponse?.data?.WIM_RECORDS || WIM_RECORDS;

  const { lo } = useLanguage();
  const [tab, setTab] = useState<"gps" | "wim">("gps");
  const [gpsFilter, setGpsFilter] = useState<GpsStatus | "all">("all");

  const moving = GPS_VEHICLES_DB.filter((v) => v.status === "moving").length;
  const stopped = GPS_VEHICLES_DB.filter((v) => v.status === "stopped").length;
  const atWim = GPS_VEHICLES_DB.filter((v) => v.status === "at_wim").length;
  const alerts = GPS_VEHICLES_DB.filter((v) => v.status === "alert").length;
  const wimPass = WIM_RECORDS_DB.filter((r) => r.status === "pass").length;
  const wimOverweight = WIM_RECORDS_DB.filter(
    (r) => r.status === "overweight",
  ).length;

  const filteredGps =
    gpsFilter === "all"
      ? GPS_VEHICLES_DB
      : GPS_VEHICLES_DB.filter((v) => v.status === gpsFilter);

  return (
    <div
      className={`flex flex-col gap-5 px-4 sm:px-6 pt-[82px] pb-6 bg-[#f8faff] dark:bg-[#0f111a] min-h-screen ${font}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Link href="/">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235]"
            >
              <ArrowLeftIcon className="size-4 text-[#64748b]" />
            </Button>
          </Link>
          <div>
            <h1
              className={`text-xl font-bold text-[#202020] dark:text-[#e2e8f0] flex items-center gap-2 ${font}`}
            >
              <TruckIcon className="size-5 text-[#4f46e5]" />
              {lo ? "ຕິດຕາມຍານພາຫະນະ" : "Vehicle Tracking"}
            </h1>
            <p className={`text-xs text-[#94a3b8] mt-0.5 ${font}`}>
              {lo
                ? "GPS ຕິດຕາມສົດ ແລະ ຂໍ້ມູນດ່ານຊັ່ງ WIM"
                : "Live GPS Tracking & WIM Weight Station Data"}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className={`gap-1.5 rounded-[10px] text-xs border-[#e2e8f0] dark:border-[#2d3348] ${font}`}
        >
          <RefreshCwIcon className="size-3.5" />
          {lo ? "ໂຫຼດໃໝ່" : "Refresh"}
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          {
            label: lo ? "ທັງໝົດ" : "Total",
            value: GPS_VEHICLES_DB.length,
            color: "#4f46e5",
            bg: "#eeedff",
          },
          {
            label: lo ? "ກຳລັງແລ່ນ" : "Moving",
            value: moving,
            color: "#16a34a",
            bg: "#dcfce7",
          },
          {
            label: lo ? "ຢຸດ" : "Stopped",
            value: stopped,
            color: "#64748b",
            bg: "#f1f5f9",
          },
          {
            label: lo ? "ດ່ານຊັ່ງ" : "At WIM",
            value: atWim,
            color: "#1d4ed8",
            bg: "#dbeafe",
          },
          {
            label: lo ? "ເຕືອນໄພ" : "Alerts",
            value: alerts,
            color: "#dc2626",
            bg: "#fee2e2",
          },
          {
            label: lo ? "ຊັ່ງຜ່ານ" : "WIM Pass",
            value: wimPass,
            color: "#16a34a",
            bg: "#dcfce7",
          },
          {
            label: lo ? "ນ.ໜ.ເກີນ" : "Overweight",
            value: wimOverweight,
            color: "#dc2626",
            bg: "#fee2e2",
          },
        ].map((kpi, i) => (
          <div
            key={i}
            className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] p-4 flex flex-col gap-1"
          >
            <p className={`text-[11px] text-[#94a3b8] ${font}`}>{kpi.label}</p>
            <div className="flex items-center gap-2">
              <div
                className="size-7 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: kpi.bg }}
              >
                <span
                  className="text-sm font-bold"
                  style={{ color: kpi.color }}
                >
                  {kpi.value}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-[#f1f5f9] dark:bg-[#1e2235] p-1 rounded-[12px] w-fit">
        <button
          onClick={() => setTab("gps")}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-[10px] text-sm transition-all ${font} ${tab === "gps" ? "bg-white dark:bg-[#252840] text-[#4f46e5] font-semibold shadow-sm" : "text-[#64748b] hover:text-[#475569]"}`}
        >
          <NavigationIcon className="size-3.5" />
          {lo ? "GPS ຕິດຕາມ" : "GPS Tracking"}
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${tab === "gps" ? "bg-[#eeedff] text-[#4f46e5]" : "bg-[#e2e8f0] text-[#64748b]"}`}
          >
            {GPS_VEHICLES_DB.length}
          </span>
        </button>
        <button
          onClick={() => setTab("wim")}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-[10px] text-sm transition-all ${font} ${tab === "wim" ? "bg-white dark:bg-[#252840] text-[#0284c7] font-semibold shadow-sm" : "text-[#64748b] hover:text-[#475569]"}`}
        >
          <ScaleIcon className="size-3.5" />
          {lo ? "ດ່ານຊັ່ງ WIM" : "WIM Weigh Station"}
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${tab === "wim" ? "bg-[#dbeafe] text-[#0284c7]" : "bg-[#e2e8f0] text-[#64748b]"}`}
          >
            {WIM_RECORDS_DB.length}
          </span>
        </button>
      </div>

      {/* GPS Tab */}
      {tab === "gps" && (
        <div className="flex flex-col gap-3">
          {/* Status Filter */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", lo ? "ທັງໝົດ" : "All"],
                ["moving", lo ? "ກຳລັງແລ່ນ" : "Moving"],
                ["stopped", lo ? "ຢຸດ" : "Stopped"],
                ["at_wim", lo ? "ດ່ານຊັ່ງ" : "At WIM"],
                ["alert", lo ? "ເຕືອນ" : "Alert"],
              ] as [string, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setGpsFilter(key as typeof gpsFilter)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${font} ${gpsFilter === key ? "bg-[#4f46e5] text-white" : "bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5] hover:text-[#4f46e5]"}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px]">
                <thead>
                  <tr className="border-b border-[#f1f5f9] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#12141f]">
                    {[
                      lo ? "ທະບຽນ" : "Plate",
                      lo ? "ຄົນຂັບ / ບໍລິສັດ" : "Driver / Company",
                      lo ? "ສະຖານທີ່" : "Location",
                      lo ? "ຄວາມໄວ" : "Speed",
                      lo ? "ສິນຄ້າ" : "Mineral",
                      lo ? "ສະຖານະ" : "Status",
                      lo ? "ອັບເດດ" : "Updated",
                    ].map((h) => (
                      <th
                        key={h}
                        className={`px-4 py-3 text-left text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider ${font}`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredGps.map((v, i) => {
                    const st = GPS_STATUS[v.status as GpsStatus];
                    return (
                      <tr
                        key={i}
                        className="border-b border-[#f8faff] dark:border-[#1e2235] hover:bg-[#fafaff] dark:hover:bg-[#1e2235] transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="size-7 bg-[#eeedff] dark:bg-[#1e1b4b]/30 rounded-lg flex items-center justify-center shrink-0">
                              <TruckIcon className="size-3.5 text-[#4f46e5]" />
                            </div>
                            <span
                              className={`text-sm font-bold text-[#202020] dark:text-[#e2e8f0] ${font}`}
                            >
                              {v.plate}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div
                            className={`text-sm text-[#202020] dark:text-[#e2e8f0] ${font}`}
                          >
                            {v.driver}
                          </div>
                          <div className={`text-xs text-[#94a3b8] ${font}`}>
                            {v.company}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <MapPinIcon className="size-3 text-[#94a3b8] shrink-0" />
                            <span
                              className={`text-xs text-[#475569] dark:text-[#94a3b8] ${font}`}
                            >
                              {v.location}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <GaugeIcon className="size-3 text-[#94a3b8]" />
                            <span
                              className={`text-sm font-semibold ${v.speed > 0 ? "text-[#16a34a]" : "text-[#94a3b8]"} ${font}`}
                            >
                              {v.speed} km/h
                            </span>
                          </div>
                        </td>
                        <td
                          className={`px-4 py-3 text-sm text-[#475569] dark:text-[#94a3b8] ${font}`}
                        >
                          {v.mineral}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            className={`${st.cls} px-2 py-0.5 rounded-full text-[11px] font-medium hover:${st.cls} ${font}`}
                          >
                            {lo ? st.lo : st.en}
                          </Badge>
                        </td>
                        <td
                          className={`px-4 py-3 text-xs text-[#94a3b8] ${font}`}
                        >
                          <div className="flex items-center gap-1">
                            <SignalIcon className="size-3" />
                            {v.lastUpdate}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* WIM Tab */}
      {tab === "wim" && (
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] overflow-hidden">
          <div className="px-5 py-3 border-b border-[#f1f5f9] dark:border-[#2d3348] flex items-center gap-2">
            <ScaleIcon className="size-4 text-[#0284c7]" />
            <span
              className={`text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] ${font}`}
            >
              {lo ? "ບັນທຶກດ່ານຊັ່ງ WIM ລ່າສຸດ" : "Latest WIM Weigh Records"}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px]">
              <thead>
                <tr className="border-b border-[#f1f5f9] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#12141f]">
                  {[
                    lo ? "ໝາຍເລກ" : "ID",
                    lo ? "ທະບຽນ / ຄົນຂັບ" : "Plate / Driver",
                    lo ? "ດ່ານຊັ່ງ" : "Station",
                    lo ? "ນ.ໜ.ລວມ" : "Gross (t)",
                    lo ? "ນ.ໜ.ສຸດທິ" : "Net (t)",
                    lo ? "ປະກາດ (t)" : "Declared (t)",
                    lo ? "ເວລາ" : "Time",
                    lo ? "ຜົນ" : "Result",
                  ].map((h) => (
                    <th
                      key={h}
                      className={`px-4 py-3 text-left text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider ${font}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {WIM_RECORDS_DB.map((r, i) => {
                  const st = WIM_STATUS[r.status as WimStatus];
                  const diff = r.net - r.declared;
                  return (
                    <tr
                      key={i}
                      className="border-b border-[#f8faff] dark:border-[#1e2235] hover:bg-[#fafaff] dark:hover:bg-[#1e2235] transition-colors"
                    >
                      <td
                        className={`px-4 py-3 text-xs font-mono text-[#64748b] ${font}`}
                      >
                        {r.id}
                      </td>
                      <td className="px-4 py-3">
                        <div
                          className={`text-sm font-bold text-[#202020] dark:text-[#e2e8f0] ${font}`}
                        >
                          {r.plate}
                        </div>
                        <div className={`text-xs text-[#94a3b8] ${font}`}>
                          {r.driver}
                        </div>
                      </td>
                      <td
                        className={`px-4 py-3 text-xs text-[#475569] dark:text-[#94a3b8] ${font}`}
                      >
                        {r.station}
                      </td>
                      <td
                        className={`px-4 py-3 text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] ${font}`}
                      >
                        {r.gross}
                      </td>
                      <td
                        className={`px-4 py-3 text-sm font-bold text-[#4f46e5] ${font}`}
                      >
                        {r.net}
                      </td>
                      <td
                        className={`px-4 py-3 text-sm text-[#475569] ${font}`}
                      >
                        {r.declared}
                      </td>
                      <td
                        className={`px-4 py-3 text-xs text-[#94a3b8] ${font}`}
                      >
                        {r.time}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-0.5">
                          <Badge
                            className={`${st.cls} px-2 py-0.5 rounded-full text-[11px] font-medium hover:${st.cls} w-fit ${font}`}
                          >
                            {lo ? st.lo : st.en}
                          </Badge>
                          {diff !== 0 && (
                            <span
                              className={`text-[10px] font-medium ${diff > 0 ? "text-[#dc2626]" : "text-[#16a34a]"}`}
                            >
                              {diff > 0 ? "+" : ""}
                              {diff.toFixed(1)}t
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

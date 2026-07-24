import React, { useState } from "react";
import {
  BellRingIcon,
  AlertTriangleIcon,
  AlertCircleIcon,
  InfoIcon,
  CheckCircle2Icon,
  ClockIcon,
  TruckIcon,
  BuildingIcon,
  ShieldAlertIcon,
  ZapIcon,
  RefreshCwIcon,
  XIcon,
  ChevronDownIcon,
  FlagIcon,
} from "lucide-react";
import { formatNumber } from "@/lib/utils";


type AlarmLevel = "critical" | "warning" | "info";

interface Alarm {
  id: string;
  level: AlarmLevel;
  title: string;
  detail: string;
  company?: string;
  module: string;
  time: string;
  resolved: boolean;
  action?: string;
}

const ALARMS: Alarm[] = [
  {
    id: "ALR-001",
    level: "critical",
    title: "ໂຄຕ້າ ດີບຸກ ໃກ້ຈຳກັດ 95%",
    detail:
      "ບ/ສ ລ້ານຊ້າງ ມິເນີລາວ ໃຊ້ໂຄຕ້າ 7,600/8,000 MT (95%). ຕ້ອງລາຍງານພາຍໃນ 24 ຊ/ໂມງ.",
    company: "ບ/ສ ລ້ານຊ້າງ ມິເນີລາວ",
    module: "ໂຄຕ້າ",
    time: "09:15",
    resolved: false,
    action: "ສົ່ງຕໍ່ຫົວໜ້າ",
  },
  {
    id: "ALR-002",
    level: "critical",
    title: "ຂໍ້ມູນ IoT ຂາດ 4 ຈຸດ (ດ່ານ K8)",
    detail:
      "Sensor ທີ່ດ່ານ K8 ຂາດສັນຍານ >6 ຊ/ໂມງ. ມີຄວາມສ່ຽງສູງທີ່ຈະມີການຂົນສົ່ງຜ່ານໂດຍບໍ່ຖືກຕ້ອງ.",
    module: "IoT",
    time: "08:42",
    resolved: false,
    action: "ສົ່ງທີມ ກວດດ່ວນ",
  },
  {
    id: "ALR-003",
    level: "critical",
    title: "ບ/ສ ໂກລດ ສ ລາວ ຄ້າງຊຳລະ 3 ງວດ",
    detail: "ຍອດຄ້າງ $420,000 USD. ເກີນ 90 ວັນ. ຕ້ອງດຳເນີນການຕາມກົດໝາຍ.",
    company: "ບ/ສ ໂກລດ ສ ລາວ ຈຳກັດ",
    module: "ການເງິນ",
    time: "07:30",
    resolved: false,
    action: "ແຈ້ງທີມກົດໝາຍ",
  },
  {
    id: "ALR-004",
    level: "warning",
    title: "ເລກ Tonnage GPS ຕ່ຳກວ່າ Weigh Bridge 22%",
    detail:
      "ຍານພາຫະນະ T-2847 ຂອງ ບ/ສ ພູໄຊ ມາຍນິ້ງ. ຄວາມແຕກຕ່າງ 14.5 MT. ຕ້ອງກວດສອບ.",
    company: "ບ/ສ ພູໄຊ ມາຍນິ້ງ",
    module: "ຂົນສົ່ງ",
    time: "08:20",
    resolved: false,
    action: "ກວດສອບດ່ວນ",
  },
  {
    id: "ALR-005",
    level: "warning",
    title: "ໃບອະນຸຍາດ CP-004 ໃກ້ໝົດ 180 ວັນ",
    detail: "ສຳປະທານ ລ້ານຊ້າງ ມິເນີລາວ ໝົດ 10 ກັນຍາ 2027. ຕ້ອງດຳເນີນຕໍ່ອາຍຸ.",
    company: "ບ/ສ ລ້ານຊ້າງ ມິເນີລາວ",
    module: "ສຳປະທານ",
    time: "07:00",
    resolved: false,
    action: "ດຳເນີນຕໍ່ອາຍຸ",
  },
  {
    id: "ALR-006",
    level: "warning",
    title: "ລາຍງານການຜະລິດ Q1 ຍັງບໍ່ສົ່ງ 3 ບ/ສ",
    detail:
      "ບ/ສ ດາວ ລາວ, ບ/ສ ຊ່ວງຟ້າ, ບ/ສ ໂຮງຈັກ ລາວ ຍັງບໍ່ທັນສົ່ງລາຍງານ Q1 (ໝົດໄລຍະ 15 ມີ.ນ).",
    module: "ການຜະລິດ",
    time: "06:00",
    resolved: false,
    action: "ສົ່ງໃຫ້ ຄະນະ",
  },
  {
    id: "ALR-007",
    level: "warning",
    title: "AI ກວດພົບຄ່າ pH ສິ່ງແວດລ້ອມ ສູງ",
    detail:
      "ຕົວກວດ ENV-12 ທີ່ໂຄງການ CP-002 ວັດຄ່າ pH 8.9 (ເກີນ 8.5). ຕ້ອງຕ້ອງຕ້ອງ.",
    module: "ສິ່ງແວດລ້ອມ",
    time: "10:05",
    resolved: false,
    action: "ສ່ງທີມ EIA",
  },
  {
    id: "ALR-008",
    level: "info",
    title: "ລາຍຮັບຫຼາຍກວ່າເດືອນທີ່ຜ່ານມາ +18.2%",
    detail:
      "ລາຍຮັບວັນທີ 15 ມ.ກ ຮອດ 15 ມີ.ນ 2026: 3,820 ລ້ານ ກີບ. ສູງກວ່າໄຕມາດດຽວກັນ +18.2%.",
    module: "ລາຍຮັບ",
    time: "06:30",
    resolved: false,
    action: "",
  },
  {
    id: "ALR-009",
    level: "info",
    title: "ການສົ່ງອອກ ມ.ກ - ມ.ພ ເກີນແຜນ 12%",
    detail:
      "ປະລິມານສົ່ງອອກ 2 ເດືອນ: 19,850 MT. ເກີນແຜນ 1,920 MT. ຊຸກຍູ້ GDP ເພີ່ມ.",
    module: "ສົ່ງອອກ",
    time: "05:00",
    resolved: true,
    action: "",
  },
  {
    id: "ALR-010",
    level: "info",
    title: "ລົງທະບຽນບ/ສໃໝ່ 3 ບໍລິສັດ ຕ້ອງກວດສອບ",
    detail: "ມີ 3 ບ/ສ ຂໍລົງທະບຽນໃໝ່ ກ/ພ 2026. ຕ້ອງຜ່ານຂັ້ນຕອນ EIA ກ່ອນ.",
    module: "ລົງທະບຽນ",
    time: "Yesterday",
    resolved: false,
    action: "",
  },
];

const levelConfig: Record<
  AlarmLevel,
  {
    label: string;
    icon: React.ElementType;
    color: string;
    bg: string;
    border: string;
    badge: string;
  }
> = {
  critical: {
    label: "ດ່ວນທີ່ສຸດ",
    icon: AlertTriangleIcon,
    color: "text-red-700",
    bg: "bg-red-50",
    border: "border-red-400",
    badge: "bg-red-100 text-red-700",
  },
  warning: {
    label: "ໜ້າກັງວົນ",
    icon: AlertCircleIcon,
    color: "text-orange-700",
    bg: "bg-orange-50",
    border: "border-orange-400",
    badge: "bg-orange-100 text-orange-700",
  },
  info: {
    label: "ວາງແຜນລ່ວງໜ້າ",
    icon: InfoIcon,
    color: "text-blue-700",
    bg: "bg-blue-50",
    border: "border-blue-300",
    badge: "bg-blue-100 text-blue-700",
  },
};

export function OverviewAlarmModule() {
  const [filter, setFilter] = useState<"all" | AlarmLevel>("all");
  const [resolved, setResolved] = useState<Set<string>>(
    new Set(ALARMS.filter((a) => a.resolved).map((a) => a.id)),
  );

  const visible = ALARMS.filter((a) => filter === "all" || a.level === filter);
  const critCount = ALARMS.filter(
    (a) => a.level === "critical" && !resolved.has(a.id),
  ).length;
  const warnCount = ALARMS.filter(
    (a) => a.level === "warning" && !resolved.has(a.id),
  ).length;
  const infoCount = ALARMS.filter(
    (a) => a.level === "info" && !resolved.has(a.id),
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#202020] dark:text-white  flex items-center gap-2">
            <BellRingIcon className="w-5 h-5 text-[#ef4444]" />
            ລະບົບແຈ້ງເຕືອນສູນກາງ
          </h2>
          <p className="text-sm text-[#64748b]  mt-0.5">
            ແຈ້ງເຕືອນແບ່ງລະດັບ: ດ່ວນທີ່ສຸດ, ໜ້າກັງວົນ ແລະ ຕ້ອງວາງແຜນລ່ວງໜ້າ
          </p>
        </div>
        <button className="flex items-center gap-1.5 text-xs text-[#4f46e5] border border-[#c7d2fe] dark:border-[#312e5f] rounded-lg px-3 py-1.5 hover:bg-[#f5f3ff] ">
          <RefreshCwIcon className="w-3 h-3" /> ໂຫຼດຄືນ
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangleIcon className="w-5 h-5 text-red-600" />
            <span className="font-bold text-red-700 ">ດ່ວນທີ່ສຸດ</span>
          </div>
          <p className="text-4xl font-bold text-red-700 ">{formatNumber(critCount)}</p>
          <p className="text-xs text-red-500  mt-1">ຕ້ອງດຳເນີນການທັນທີ</p>
        </div>
        <div className="bg-orange-50 border border-orange-200 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircleIcon className="w-5 h-5 text-orange-600" />
            <span className="font-bold text-orange-700 ">ໜ້າກັງວົນ</span>
          </div>
          <p className="text-4xl font-bold text-orange-700 ">{formatNumber(warnCount)}</p>
          <p className="text-xs text-orange-500  mt-1">ຕ້ອງຕິດຕາມໃກ້ຊິດ</p>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-2">
            <InfoIcon className="w-5 h-5 text-blue-600" />
            <span className="font-bold text-blue-700 ">ວາງແຜນ</span>
          </div>
          <p className="text-4xl font-bold text-blue-700 ">{formatNumber(infoCount)}</p>
          <p className="text-xs text-blue-500  mt-1">ຄວນວາງແຜນລ່ວງໜ້າ</p>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {[
          { key: "all", label: "ທັງໝົດ", count: visible.length },
          {
            key: "critical",
            label: "ດ່ວນທີ່ສຸດ",
            count: ALARMS.filter((a) => a.level === "critical").length,
          },
          {
            key: "warning",
            label: "ໜ້າກັງວົນ",
            count: ALARMS.filter((a) => a.level === "warning").length,
          },
          {
            key: "info",
            label: "ວາງແຜນ",
            count: ALARMS.filter((a) => a.level === "info").length,
          },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key as any)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs  border transition-colors ${
              filter === f.key
                ? "bg-[#4f46e5] text-white border-[#4f46e5]"
                : "bg-white dark:bg-[#1a1d2e] text-[#64748b] border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8f9fc]"
            }`}
          >
            {f.label}
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${filter === f.key ? "bg-white/20 text-white" : "bg-[#f1f5f9] text-[#374151]"}`}
            >
              {formatNumber(f.count)}
            </span>
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visible.map((alarm) => {
          const cfg = levelConfig[alarm.level];
          const isResolved = resolved.has(alarm.id);
          return (
            <div
              key={alarm.id}
              className={`rounded-2xl border-l-4 p-4 transition-opacity ${cfg.bg} ${cfg.border} ${isResolved ? "opacity-50" : ""}`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isResolved ? "bg-green-100" : cfg.bg}`}
                >
                  {isResolved ? (
                    <CheckCircle2Icon className="w-5 h-5 text-green-600" />
                  ) : (
                    <cfg.icon className={`w-5 h-5 ${cfg.color}`} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`font-bold text-sm  ${isResolved ? "line-through text-[#94a3b8]" : "text-[#202020] dark:text-[#e2e8f0]"}`}
                      >
                        {alarm.title}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px]  font-medium ${cfg.badge}`}
                      >
                        {cfg.label}
                      </span>
                      {isResolved && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] bg-green-100 text-green-700 ">
                          ແກ້ໄຂແລ້ວ
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-[#94a3b8] ">
                        {alarm.time}
                      </span>
                      {!isResolved && (
                        <button
                          onClick={() =>
                            setResolved((prev) => new Set([...prev, alarm.id]))
                          }
                          className="text-xs text-[#4f46e5] hover:text-[#4338ca]  border border-[#c7d2fe] dark:border-[#312e5f] rounded-lg px-2 py-1 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                        >
                          ແກ້ໄຂ
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-[#374151]  mt-1.5 leading-relaxed">
                    {alarm.detail}
                  </p>
                  <div className="flex items-center gap-3 mt-2 flex-wrap">
                    <span className="text-[10px] text-[#94a3b8] ">
                      ໂມດູນ: {alarm.module}
                    </span>
                    {alarm.company && (
                      <span className="text-[10px] text-[#94a3b8] ">
                        ບ/ສ: {alarm.company}
                      </span>
                    )}
                    {alarm.action && !isResolved && (
                      <span className="text-[10px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-md px-2 py-0.5 text-[#4f46e5] ">
                        ✦ {alarm.action}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

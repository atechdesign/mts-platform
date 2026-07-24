import { useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ScaleIcon, AlertTriangleIcon, CheckCircle2Icon, TruckIcon,
  RefreshCwIcon, BrainCircuitIcon, BellRingIcon, SearchIcon,
  MapPinIcon, ArrowRightIcon, ActivityIcon, ShieldAlertIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";

const font = "font-['Noto_Sans_Lao','Inter',sans-serif]";

function pct(a: number, b: number) { return b === 0 ? 0 : Math.abs(((a - b) / b) * 100); }

const MOVEMENTS = [
  { id: "MV-001", truck: "ທ 4521 ນຄ", company: "ລາວ ໂກນ", companyEn: "Lao Gold Ltd", mineral: "ຄຳ", mineralEn: "Gold", route: "ວຽງຈັນ → ທ່ານາແລ້ງ", routeEn: "VTE → Thanaleng", wA: 12500, wB: 12340, wC: 12280, time: "2026-04-20 08:14", status: "ok" },
  { id: "MV-002", truck: "ທ 8834 ວທ", company: "ພູເບ້ຍ ມາຍນິ້ງ", companyEn: "Phu Bia Mining", mineral: "ທອງແດງ", mineralEn: "Copper", route: "ບໍ່ → ລາວບາວ", routeEn: "Mine → Lao Bao", wA: 45000, wB: 43800, wC: 43200, time: "2026-04-20 07:55", status: "alert" },
  { id: "MV-003", truck: "ທ 2201 ສວ", company: "ຊີໂນ ລາວ", companyEn: "Sino Lao Mining", mineral: "ທອງແດງ", mineralEn: "Copper", route: "ຊຳເໜືອ → ວັງຕາວ", routeEn: "Xieng Khouang → VT", wA: 38000, wB: 37600, wC: 37500, time: "2026-04-20 07:30", status: "ok" },
  { id: "MV-004", truck: "ທ 5567 ຂມ", company: "ລ້ານຊ້າງ ມິເນີ", companyEn: "Lane Xang Min.", mineral: "ດີບຸກ", mineralEn: "Tin", route: "ຄຳມ່ວນ → ນາພາວ", routeEn: "Khammouane → NP", wA: 22000, wB: 21100, wC: 20500, time: "2026-04-20 06:45", status: "alert" },
  { id: "MV-005", truck: "ທ 9912 ຈປ", company: "ລາວ ໂກນ", companyEn: "Lao Gold Ltd", mineral: "ຄຳ", mineralEn: "Gold", route: "ວຽງຈັນ → ທ່ານາແລ້ງ", routeEn: "VTE → Thanaleng", wA: 8200, wB: 8150, wC: 8120, time: "2026-04-20 06:10", status: "ok" },
  { id: "MV-006", truck: "ທ 3345 ສວ", company: "ແຮ່ທາດລາວ", companyEn: "Lao Mineral", mineral: "ຊັ້ນລ່າງ", mineralEn: "Bauxite", route: "ອັດຕະປື → ວັງຕາວ", routeEn: "Attapeu → VT", wA: 120000, wB: 118200, wC: 113500, time: "2026-04-20 05:50", status: "alert" },
  { id: "MV-007", truck: "ທ 1102 ພທ", company: "ພູທອງ ມາຍ", companyEn: "Phu Thong Mining", mineral: "ທອງຄຳ", mineralEn: "Gold", route: "ໂພນສາລີ → ບໍ່ເຕັນ", routeEn: "Phongsali → Boten", wA: 9500, wB: 9480, wC: 9470, time: "2026-04-20 05:20", status: "ok" },
  { id: "MV-008", truck: "ທ 7721 ລຈ", company: "ມິດດາ ຣີໂຊດ", companyEn: "Mida Resources", mineral: "ເຫຼັກ", mineralEn: "Iron", route: "ສາລະວັນ → ລາວບາວ", routeEn: "Salavan → Lao Bao", wA: 55000, wB: 54200, wC: 50800, time: "2026-04-20 04:30", status: "alert" },
];

type Lang = "lo" | "en";

function DiffBadge({ a, b, lang }: { a: number; b: number; lang: Lang }) {
  const d = pct(a, b);
  if (d > 3) return <Badge className={`text-[9px] px-1.5 py-0 rounded-full bg-orange-100 text-orange-700 font-bold font-['Inter']`}>⚠ {d.toFixed(1)}%</Badge>;
  return <Badge className="text-[9px] px-1.5 py-0 rounded-full bg-[#dcfce7] text-[#16a34a] font-bold font-['Inter']">✓ {d.toFixed(1)}%</Badge>;
}

export default function MineralMovementCheckPage() {
  const { language } = useLanguage();
  const lo = language === "lo";
  const lang: Lang = lo ? "lo" : "en";
  const [q, setQ] = useState("");
  const [filterAlert, setFilterAlert] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const rows = useMemo(() => MOVEMENTS.filter(m => {
    if (filterAlert && m.status !== "alert") return false;
    if (!q.trim()) return true;
    return m.truck.includes(q) || normalizeSearchText(m.company).includes(normalizeSearchText(q)) || normalizeSearchText(m.companyEn).includes(normalizeSearchText(q));
  }), [q, filterAlert, refresh]);

  const alerts = MOVEMENTS.filter(m => m.status === "alert");
  const today = new Date().toLocaleDateString(lo ? "lo-LA" : "en-US", { year: "numeric", month: "long", day: "numeric" });

  return (
    <div className={`flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] ${font}`}>
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{lo ? "ໜ້າຫຼັກ" : "Home"}</span><span className="mx-2">&gt;</span>
          <span className="text-[#4f46e5] font-medium">{lo ? "ຕິດຕາມການຂົນສົ່ງ — Triple Check" : "Movement Triple-Check Dashboard"}</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#f97316] flex items-center justify-center"><ActivityIcon className="w-4 h-4 text-white" /></div>
            <div>
              <h1 className={`font-bold text-[#202020] dark:text-white text-lg ${font}`}>{lo ? "ການເຄື່ອນຍ້າຍແຮ່ທາດ — Triple-Check" : "Mineral Movement Triple-Check"}</h1>
              <p className={`text-[10px] text-[#94a3b8] ${font}`}>{lo ? "ກວດສອບນ້ຳໜັກ 3 ຈຸດ: ໜ້າບໍ່ → WIM → ດ່ານ" : "3-point weight verification: Mine → WIM → Border"}</p>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className={`text-[10px] text-[#94a3b8] ${font}`}>{today}</span>
            <Button variant="outline" size="sm" className={`gap-1.5 text-xs ${font}`} onClick={() => setRefresh(r => r + 1)}>
              <RefreshCwIcon className="w-3.5 h-3.5" />{lo ? "ໂຫຼດໃໝ່" : "Refresh"}
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        {/* Alert Summary */}
        {alerts.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {alerts.slice(0, 4).map(m => {
              const abPct = pct(m.wA, m.wB);
              const bcPct = pct(m.wB, m.wC);
              const maxPct = Math.max(abPct, bcPct);
              return (
                <div key={m.id} className={`p-3 rounded-xl border-l-4 border-orange-400 bg-orange-50 dark:bg-orange-900/10 border border-orange-200 dark:border-orange-800`}>
                  <div className="flex items-center gap-2 mb-2">
                    <ShieldAlertIcon className="w-4 h-4 text-orange-500 shrink-0" />
                    <span className={`text-[10px] font-bold text-orange-600 uppercase ${font}`}>{lo ? "AI ກວດພົບ ຄວາມຜິດປົກກະຕິ" : "AI Anomaly Detected"}</span>
                  </div>
                  <p className={`text-xs font-bold text-[#1e293b] dark:text-white ${font}`}>{m.truck}</p>
                  <p className={`text-[10px] text-[#64748b] ${font}`}>{lo ? m.company : m.companyEn}</p>
                  <p className={`text-xs font-extrabold text-orange-600 mt-1 ${font}`}>{lo ? `ສ່ວນຕ່າງ: ${maxPct.toFixed(1)}% — ເກີນ 3%` : `Variance: ${maxPct.toFixed(1)}% — exceeds 3%`}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* AI banner */}
        <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r from-[#4f46e5]/10 to-[#7c3aed]/5 border border-[#c7d2fe] dark:border-[#3730a3]/30">
          <BrainCircuitIcon className="w-5 h-5 text-[#4f46e5] shrink-0" />
          <div>
            <p className={`text-xs font-bold text-[#4f46e5] ${font}`}>{lo ? "AI Anomaly Detection — Real-time Sync" : "AI Anomaly Detection — Real-time Sync"}</p>
            <p className={`text-[10px] text-[#64748b] ${font}`}>{lo ? "ຫາກນ້ຳໜັກໃນແຕ່ລະຈຸດຕ່າງກັນ > 3% → ແຖວຈະ Highlight ສີສົ້ມ ແລະ ແຈ້ງ Analytics AI" : "Weight variance > 3% across any point → row highlighted orange + alert sent to Analytics AI"}</p>
          </div>
          <div className="ml-auto flex items-center gap-2 shrink-0">
            <div className="w-2 h-2 rounded-full bg-[#16a34a] animate-pulse" />
            <span className={`text-[10px] text-[#16a34a] font-bold ${font}`}>LIVE</span>
            <Badge className="bg-orange-100 text-orange-700 text-[10px] px-2 rounded-full">{alerts.length} {lo ? "ແຈ້ງ" : "Alerts"}</Badge>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <input value={q} onChange={e => setQ(e.target.value)} placeholder={lo ? "ຄົ້ນຫາ ລົດ / ບໍລິສັດ..." : "Search truck / company..."} className={`h-9 pl-9 pr-3 w-64 rounded-lg bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none ${font}`} />
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
          </div>
          <Button variant={filterAlert ? "default" : "outline"} size="sm" className={`gap-1.5 text-xs rounded-lg ${filterAlert ? "bg-orange-500 hover:bg-orange-600 text-white" : ""} ${font}`} onClick={() => setFilterAlert(f => !f)}>
            <BellRingIcon className="w-3.5 h-3.5" />{lo ? `ສະແດງແຕ່ Alert (${alerts.length})` : `Show Alerts Only (${alerts.length})`}
          </Button>
          <span className={`text-xs text-[#94a3b8] ${font}`}>{rows.length} {lo ? "ລາຍການ" : "records"}</span>
        </div>

        {/* Triple-Check Table */}
        <Card className="shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <ScaleIcon className="w-4 h-4 text-[#4f46e5]" />
            <h3 className={`text-sm font-bold text-[#1e293b] dark:text-white ${font}`}>{lo ? "ຕາຕະລາງ Triple-Check — 3 ຈຸດຊັ່ງ" : "Triple-Check Weight Comparison Table"}</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#f8f9fc] dark:bg-[#0f1117] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <th className={`text-left px-3 py-3 font-semibold text-[#64748b] uppercase text-[10px] ${font}`}>{lo ? "ລົດ / ບໍລິສັດ" : "Truck / Company"}</th>
                  <th className={`text-left px-3 py-3 font-semibold text-[#64748b] uppercase text-[10px] ${font}`}>{lo ? "ເສັ້ນທາງ" : "Route"}</th>
                  <th className={`text-right px-3 py-3 font-semibold text-[#4f46e5] uppercase text-[10px] ${font}`}>{lo ? "A: ໜ້າບໍ່ (kg)" : "A: Loading (kg)"}</th>
                  <th className={`text-center px-2 py-3 text-[10px] ${font}`}>A→B</th>
                  <th className={`text-right px-3 py-3 font-semibold text-[#0891b2] uppercase text-[10px] ${font}`}>{lo ? "B: WIM (kg)" : "B: WIM (kg)"}</th>
                  <th className={`text-center px-2 py-3 text-[10px] ${font}`}>B→C</th>
                  <th className={`text-right px-3 py-3 font-semibold text-[#059669] uppercase text-[10px] ${font}`}>{lo ? "C: ດ່ານ (kg)" : "C: Border (kg)"}</th>
                  <th className={`text-center px-2 py-3 text-[10px] ${font}`}>A→C</th>
                  <th className={`text-left px-3 py-3 font-semibold text-[#64748b] uppercase text-[10px] ${font}`}>{lo ? "ເວລາ" : "Time"}</th>
                  <th className={`text-center px-3 py-3 font-semibold text-[#64748b] uppercase text-[10px] ${font}`}>{lo ? "ສ" : "Status"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e2235]">
                {rows.map(m => {
                  const abPct = pct(m.wA, m.wB);
                  const bcPct = pct(m.wB, m.wC);
                  const acPct = pct(m.wA, m.wC);
                  const isAlert = abPct > 3 || bcPct > 3;
                  return (
                    <tr key={m.id} className={`transition-colors ${isAlert ? "bg-orange-50/80 dark:bg-orange-900/10 hover:bg-orange-100/60 dark:hover:bg-orange-900/20" : "hover:bg-[#f8faff] dark:hover:bg-[#1e2235]"}`}>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          {isAlert && <ShieldAlertIcon className="w-3.5 h-3.5 text-orange-500 shrink-0" />}
                          <div>
                            <p className={`font-mono font-bold text-[#1e293b] dark:text-white text-[11px]`}>{m.truck}</p>
                            <p className={`text-[10px] text-[#64748b] ${font}`}>{lo ? m.company : m.companyEn}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1">
                          <MapPinIcon className="w-3 h-3 text-[#94a3b8] shrink-0" />
                          <span className={`text-[10px] text-[#64748b] ${font}`}>{lo ? m.route : m.routeEn}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <div className="w-2 h-2 rounded-full bg-[#4f46e5]" />
                          <span className="font-bold text-[#4f46e5] tabular-nums">{m.wA.toLocaleString()}</span>
                        </div>
                      </td>
                      <td className="px-2 py-3 text-center"><DiffBadge a={m.wA} b={m.wB} lang={lang} /></td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <div className="w-2 h-2 rounded-full bg-[#0891b2]" />
                          <span className="font-bold text-[#0891b2] tabular-nums">{m.wB.toLocaleString()}</span>
                        </div>
                      </td>
                      <td className="px-2 py-3 text-center"><DiffBadge a={m.wB} b={m.wC} lang={lang} /></td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <div className="w-2 h-2 rounded-full bg-[#059669]" />
                          <span className="font-bold text-[#059669] tabular-nums">{m.wC.toLocaleString()}</span>
                        </div>
                      </td>
                      <td className="px-2 py-3 text-center">
                        <Badge className={`text-[9px] px-1.5 py-0 rounded-full font-bold font-['Inter'] ${acPct > 3 ? "bg-orange-100 text-orange-700" : "bg-[#dcfce7] text-[#16a34a]"}`}>{acPct.toFixed(1)}%</Badge>
                      </td>
                      <td className={`px-3 py-3 text-[10px] text-[#94a3b8] ${font}`}>{m.time.split(" ")[1]}</td>
                      <td className="px-3 py-3 text-center">
                        {isAlert
                          ? <Badge className={`text-[10px] px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-bold ${font}`}>{lo ? "ເຕືອນ" : "Alert"}</Badge>
                          : <Badge className={`text-[10px] px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#16a34a] font-bold ${font}`}><CheckCircle2Icon className="w-2.5 h-2.5 inline mr-0.5" />{lo ? "ປົກກະຕິ" : "OK"}</Badge>
                        }
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded bg-orange-100 border border-orange-300" /><span className={`text-[10px] text-[#64748b] ${font}`}>{lo ? "ສ່ວນຕ່າງ > 3% — AI ແຈ້ງເຕືອນ" : "Variance > 3% — AI flagged"}</span></div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded bg-[#dcfce7] border border-[#bbf7d0]" /><span className={`text-[10px] text-[#64748b] ${font}`}>{lo ? "ປົກກະຕິ — ສ່ວນຕ່າງ ≤ 3%" : "Normal — variance ≤ 3%"}</span></div>
            <span className={`text-[10px] text-[#94a3b8] ml-auto ${font}`}>{lo ? "ອັບເດດ: Real-time Sync" : "Updated: Real-time Sync"} · {new Date().toLocaleTimeString()}</span>
          </div>
        </Card>
      </div>
    </div>
  );
}

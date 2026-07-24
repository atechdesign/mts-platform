import { Handle, Position } from "@xyflow/react";
import {
  Building2,
  Cpu,
  Globe,
  Lock,
  UserCheck,
  Stamp,
} from "lucide-react";
import { t } from "@/lib/translations";
import type { Language } from "@/lib/useLanguage";
import {
  ACTOR_COLORS,
  APP_COLORS,
  APP_LABELS,
  type FlowActor,
  type FlowNodeDef,
  type NodeStat,
} from "../../types";
import { formatNumber } from "@/lib/utils";


export interface StepNodeData {
  def: FlowNodeDef;
  language: Language;
  stat?: NodeStat;
  selected?: boolean;
  dimmed?: boolean;
  [key: string]: unknown;
}

const ACTOR_ICONS: Record<FlowActor, typeof Building2> = {
  company: Building2,
  officer: UserCheck,
  director: Stamp,
  system: Cpu,
  external: Globe,
};

export function StepNode({ data }: { data: StepNodeData }) {
  const { def, language, stat, selected, dimmed } = data;
  const Icon = ACTOR_ICONS[def.actor];
  const actorColor = ACTOR_COLORS[def.actor];

  return (
    <div
      className={`relative w-[230px] h-[92px] rounded-xl border bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] shadow-sm px-3 py-2 cursor-pointer transition-opacity ${
        selected ? "ring-2 ring-[#4f46e5]" : ""
      } ${dimmed ? "opacity-25" : ""}`}
      data-testid={`flow-node-${def.id}`}
    >
      <span
        className="absolute left-0 top-2 bottom-2 w-1 rounded-r"
        style={{ backgroundColor: actorColor.light }}
      />
      <div className="flex items-center gap-1.5 pl-1.5">
        <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: actorColor.light }} />
        <span
          className="text-[10px] font-semibold tracking-wide uppercase px-1.5 py-px rounded text-white"
          style={{ backgroundColor: APP_COLORS[def.app] }}
        >
          {APP_LABELS[def.app]}
        </span>
        {def.gates?.length ? (
          <Lock className="w-3 h-3 text-[#94a3b8] shrink-0" />
        ) : null}
      </div>
      <div className="pl-1.5 mt-1">
        <div className="text-sm font-semibold leading-tight text-[#1e293b] dark:text-white line-clamp-2">
          {t(def.label, language)}
        </div>
        <div className="text-[11px] text-[#64748b] dark:text-[#94a3b8] truncate">
          {language === "lo" ? def.label.en : def.label.lo}
        </div>
      </div>
      {stat && stat.count > 0 ? (
        <span
          className={`absolute -top-2 -right-2 min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold text-white flex items-center justify-center ${
            stat.severity === "critical" ? "bg-red-500 animate-pulse" : "bg-amber-500"
          }`}
          title={t(stat.label, language)}
        >
          {formatNumber(stat.count)}
        </span>
      ) : null}
      <Handle type="target" position={Position.Left} className="!opacity-0" />
      <Handle type="source" position={Position.Right} className="!opacity-0" />
      <Handle type="target" position={Position.Top} id="t" className="!opacity-0" />
      <Handle type="source" position={Position.Bottom} id="b" className="!opacity-0" />
    </div>
  );
}

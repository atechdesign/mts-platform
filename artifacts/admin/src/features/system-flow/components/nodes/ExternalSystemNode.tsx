import { Handle, Position } from "@xyflow/react";
import { Globe } from "lucide-react";
import { t } from "@/lib/translations";
import type { StepNodeData } from "./StepNode";

export function ExternalSystemNode({ data }: { data: StepNodeData }) {
  const { def, language, selected, dimmed } = data;

  return (
    <div
      className={`relative w-[230px] h-[92px] rounded-xl border-2 border-dashed border-[#0d9488]/50 dark:border-[#2dd4bf]/40 bg-[#0d9488]/[0.04] dark:bg-[#2dd4bf]/[0.05] px-3 py-2 cursor-pointer transition-opacity ${
        selected ? "ring-2 ring-[#0d9488]" : ""
      } ${dimmed ? "opacity-25" : ""}`}
      data-testid={`flow-node-${def.id}`}
    >
      <div className="flex items-center gap-1.5">
        <Globe className="w-3.5 h-3.5 text-[#0d9488] dark:text-[#2dd4bf] shrink-0" />
        <span className="text-[10px] font-semibold tracking-wide uppercase px-1.5 py-px rounded bg-[#0d9488] text-white">
          External
        </span>
      </div>
      <div className="mt-1">
        <div className="text-sm font-semibold leading-tight text-[#1e293b] dark:text-white line-clamp-2">
          {t(def.label, language)}
        </div>
        <div className="text-[11px] text-[#64748b] dark:text-[#94a3b8] truncate">
          {language === "lo" ? def.label.en : def.label.lo}
        </div>
      </div>
      <Handle type="target" position={Position.Left} className="!opacity-0" />
      <Handle type="source" position={Position.Right} className="!opacity-0" />
      <Handle type="target" position={Position.Top} id="t" className="!opacity-0" />
      <Handle type="source" position={Position.Bottom} id="b" className="!opacity-0" />
    </div>
  );
}

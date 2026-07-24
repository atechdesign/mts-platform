import { Handle, Position } from "@xyflow/react";
import type { StepNodeData } from "./StepNode";

/** Pill node for the state-machine views — color comes from def.color
 *  (aligned with the status palette used across the app). */
export function StatusNode({ data }: { data: StepNodeData }) {
  const { def, selected, dimmed } = data;
  const color = def.color ?? "#94a3b8";

  return (
    <div
      className={`relative w-[230px] h-[92px] flex items-center justify-center cursor-pointer transition-opacity ${
        dimmed ? "opacity-25" : ""
      }`}
      data-testid={`flow-node-${def.id}`}
    >
      <div
        className={`px-4 py-2.5 rounded-full border-2 bg-white dark:bg-[#1a1d2e] text-center max-w-full ${
          selected ? "ring-2 ring-[#4f46e5]" : ""
        }`}
        style={{ borderColor: color }}
      >
        <div className="text-sm font-bold font-mono" style={{ color }}>
          {def.label.en}
        </div>
        {def.label.lo !== def.label.en ? (
          <div className="text-[11px] text-[#64748b] dark:text-[#94a3b8] truncate">
            {def.label.lo}
          </div>
        ) : null}
      </div>
      <Handle type="target" position={Position.Left} className="!opacity-0" />
      <Handle type="source" position={Position.Right} className="!opacity-0" />
      <Handle type="target" position={Position.Top} id="t" className="!opacity-0" />
      <Handle type="source" position={Position.Bottom} id="b" className="!opacity-0" />
    </div>
  );
}

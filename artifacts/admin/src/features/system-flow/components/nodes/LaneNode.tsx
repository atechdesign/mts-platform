import { t } from "@/lib/translations";
import type { Language } from "@/lib/useLanguage";
import { ACTOR_COLORS, ACTOR_LABELS, type FlowActor } from "../../types";

export interface LaneNodeData {
  actor: FlowActor;
  language: Language;
  width: number;
  height: number;
  [key: string]: unknown;
}

/** Swimlane background — a non-interactive node at zIndex -1 so fitView
 *  automatically frames the lanes together with the step nodes. */
export function LaneNode({ data }: { data: LaneNodeData }) {
  const { actor, language, width, height } = data;
  const color = ACTOR_COLORS[actor];

  return (
    <div
      className="rounded-2xl border border-dashed border-[#e2e8f0] dark:border-[#2d3348] bg-[#4f46e5]/[0.03] dark:bg-white/[0.03]"
      style={{ width, height }}
    >
      <div
        className="absolute left-3 top-1/2 -translate-y-1/2 -rotate-90 origin-left whitespace-nowrap text-[11px] font-bold tracking-widest uppercase"
        style={{ color: color.light }}
      >
        {t(ACTOR_LABELS[actor], language)}
      </div>
    </div>
  );
}

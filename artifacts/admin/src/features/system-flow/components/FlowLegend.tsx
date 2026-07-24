import { useState } from "react";
import { ChevronDown, ChevronUp, Lock } from "lucide-react";
import { t } from "@/lib/translations";
import type { Language } from "@/lib/useLanguage";
import { ACTOR_COLORS, ACTOR_LABELS, type FlowActor } from "../types";

const EDGE_KINDS = [
  {
    label: { lo: "ການສົ່ງຂໍ້ມູນ", en: "Data" },
    swatch: <span className="inline-block w-6 border-t-2 border-[#6366f1]" />,
  },
  {
    label: { lo: "ການປ່ຽນສະຖານະ", en: "Status" },
    swatch: <span className="inline-block w-6 border-t-2 border-dashed border-[#f59e0b]" />,
  },
  {
    label: { lo: "ການກະຕຸ້ນອັດຕະໂນມັດ", en: "Trigger" },
    swatch: <span className="inline-block w-6 border-t-2 border-dotted border-[#10b981]" />,
  },
];

export function FlowLegend({ language }: { language: Language }) {
  // Collapsed by default on narrow screens — the open legend covers half the
  // canvas at 375px wide.
  const [open, setOpen] = useState(
    () => typeof window === "undefined" || window.innerWidth >= 768,
  );

  return (
    <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white/90 dark:bg-[#1a1d2e]/90 backdrop-blur-sm shadow-sm text-xs">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-1.5 font-semibold text-[#475569] dark:text-[#cbd5e1]"
      >
        {t({ lo: "ຄຳອະທິບາຍສັນຍາລັກ", en: "Legend" }, language)}
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>
      {open ? (
        <div className="px-3 pb-2.5 space-y-2">
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {(Object.keys(ACTOR_LABELS) as FlowActor[]).map((actor) => (
              <span key={actor} className="flex items-center gap-1.5 text-[#475569] dark:text-[#cbd5e1]">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: ACTOR_COLORS[actor].light }}
                />
                {t(ACTOR_LABELS[actor], language)}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {EDGE_KINDS.map((k) => (
              <span key={k.label.en} className="flex items-center gap-1.5 text-[#475569] dark:text-[#cbd5e1]">
                {k.swatch}
                {t(k.label, language)}
              </span>
            ))}
            <span className="flex items-center gap-1.5 text-[#475569] dark:text-[#cbd5e1]">
              <Lock className="w-3 h-3" />
              {t({ lo: "ມີເງື່ອນໄຂບັງຄັບ", en: "Server gate" }, language)}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

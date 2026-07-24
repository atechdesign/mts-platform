import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { t } from "@/lib/translations";
import type { Language } from "@/lib/useLanguage";
import type { FlowDefinition, NodeStat } from "../types";

interface FlowSelectorProps {
  flows: FlowDefinition[];
  activeId: string;
  language: Language;
  /** Summed pending count per flow id (live badges). */
  flowBadges: Record<string, number>;
  onSelect: (id: string) => void;
}

const CATEGORY_LABELS: Record<FlowDefinition["category"], { lo: string; en: string }> = {
  overview: { lo: "ພາບລວມ", en: "Overview" },
  module: { lo: "ແຍກຕາມໂມດູນ", en: "By module" },
  status: { lo: "ສະຖານະ", en: "Statuses" },
};

export function sumFlowBadge(
  flow: FlowDefinition,
  stats: Record<string, NodeStat | undefined>,
): number {
  return flow.nodes.reduce((acc, n) => acc + (stats[n.id]?.count ?? 0), 0);
}

/** Desktop: vertical list in the left rail. Mobile: a Select dropdown. */
export function FlowSelector({
  flows,
  activeId,
  language,
  flowBadges,
  onSelect,
}: FlowSelectorProps) {
  const categories: FlowDefinition["category"][] = ["overview", "module", "status"];

  return (
    <>
      {/* Mobile dropdown */}
      <div className="lg:hidden">
        <Select value={activeId} onValueChange={onSelect}>
          <SelectTrigger className="w-full bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {flows.map((f) => (
              <SelectItem key={f.id} value={f.id}>
                {t(f.title, language)}
                {flowBadges[f.id] ? ` (${flowBadges[f.id]})` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Desktop rail */}
      <nav className="hidden lg:block w-60 shrink-0 space-y-4" data-testid="flow-selector">
        {categories.map((cat) => {
          const items = flows.filter((f) => f.category === cat);
          if (!items.length) return null;
          return (
            <div key={cat}>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#94a3b8] mb-1.5 px-2">
                {t(CATEGORY_LABELS[cat], language)}
              </div>
              <div className="space-y-0.5">
                {items.map((f) => {
                  const active = f.id === activeId;
                  const badge = flowBadges[f.id] ?? 0;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onSelect(f.id)}
                      className={`w-full flex items-center justify-between gap-2 text-left px-2.5 py-2 rounded-lg text-sm transition-colors ${
                        active
                          ? "bg-[#4f46e5]/10 text-[#4f46e5] dark:text-[#a5b4fc] font-semibold"
                          : "text-[#475569] dark:text-[#cbd5e1] hover:bg-[#f1f5f9] dark:hover:bg-[#1a1d2e]"
                      }`}
                      data-testid={`flow-tab-${f.id}`}
                    >
                      <span className="leading-tight">
                        {t(f.title, language)}
                        <span className="block text-[10px] font-normal text-[#94a3b8]">
                          {language === "lo" ? f.title.en : f.title.lo}
                        </span>
                      </span>
                      {badge > 0 ? (
                        <span className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-amber-500 text-white text-[11px] font-bold flex items-center justify-center">
                          {badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    </>
  );
}

import { useMemo, useState } from "react";
import { ChevronRight, Workflow } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useTabParam } from "@/hooks/useTabParam";
import { t } from "@/lib/translations";
import { FlowCanvas } from "@/features/system-flow/components/FlowCanvas";
import { FlowSelector, sumFlowBadge } from "@/features/system-flow/components/FlowSelector";
import { NodeDetailPanel } from "@/features/system-flow/components/NodeDetailPanel";
import { FLOW_IDS, FLOW_REGISTRY } from "@/features/system-flow/data";
import { useFlowLiveStats } from "@/features/system-flow/hooks/useFlowLiveStats";
import { useHtmlLanguage } from "@/features/system-flow/hooks/useHtmlLanguage";
import type { FlowDefinition } from "@/features/system-flow/types";

const lb = {
  bcHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  pageTitle: { lo: "ແຜນຜັງລະບົບ", en: "System Flow Diagram" },
  pageDesc: {
    lo: "ແຜນຜັງການໄຫຼຂອງຂໍ້ມູນທັງລະບົບ MTS — ກົດທີ່ກ່ອງເພື່ອເບິ່ງລາຍລະອຽດ, API ແລະ ໜ້າທີ່ກ່ຽວຂ້ອງ",
    en: "How data flows through the whole MTS system — click a box for details, APIs and related pages",
  },
};

// All node ids are unique across flows (each flow prefixes its ids), so one
// union pseudo-flow lets a single hook call feed both the active canvas and
// the per-flow badge sums in the selector — still ≤5 requests in total.
const ALL_NODES_FLOW: FlowDefinition = {
  id: "__all__",
  title: lb.pageTitle,
  category: "overview",
  nodes: FLOW_REGISTRY.flatMap((f) => f.nodes),
  edges: [],
};

export function SystemFlowDiagramPage() {
  // Observes <html lang> (not useLanguage state) so a navbar toggle re-labels
  // this page live — usePreference state doesn't sync across in-tab instances.
  const language = useHtmlLanguage();
  const font = language === "lo" ? "font-lao" : "font-sans";

  const [activeFlowId, setActiveFlowId] = useTabParam(FLOW_IDS, "flow");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const activeFlow =
    FLOW_REGISTRY.find((f) => f.id === activeFlowId) ?? FLOW_REGISTRY[0];

  const liveStats = useFlowLiveStats(ALL_NODES_FLOW);

  const flowBadges = useMemo(
    () =>
      Object.fromEntries(
        FLOW_REGISTRY.map((f) => [f.id, sumFlowBadge(f, liveStats)]),
      ),
    [liveStats],
  );

  const handleFlowSelect = (id: string) => {
    setSelectedNodeId(null);
    setActiveFlowId(id);
  };

  return (
    <div
      className={`flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] ${font}`}
      data-testid="system-flow-page"
    >
      <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span>{t(lb.bcHome, language)}</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">{t(lb.pageTitle, language)}</span>
        </nav>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#4f46e5]/10 flex items-center justify-center shrink-0">
            <Workflow className="w-5 h-5 text-[#4f46e5]" />
          </div>
          <div>
            <h1
              className="text-2xl font-bold text-[#1e293b] dark:text-white"
              data-testid="text-page-title"
            >
              {t(lb.pageTitle, language)}
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5">{t(lb.pageDesc, language)}</p>
          </div>
        </div>
      </div>

      <div className="p-3 sm:p-6 pt-2">
        <div className="flex flex-col lg:flex-row gap-4">
          <FlowSelector
            flows={FLOW_REGISTRY}
            activeId={activeFlow.id}
            language={language}
            flowBadges={flowBadges}
            onSelect={handleFlowSelect}
          />
          <Card className="flex-1 min-w-0 rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] overflow-hidden p-0">
            <div className="h-[calc(100dvh-280px)] min-h-[480px]">
              <FlowCanvas
                flow={activeFlow}
                language={language}
                liveStats={liveStats}
                selectedNodeId={selectedNodeId}
                onNodeSelect={setSelectedNodeId}
              />
            </div>
          </Card>
        </div>
      </div>

      <NodeDetailPanel
        flow={activeFlow}
        nodeId={selectedNodeId}
        language={language}
        stat={selectedNodeId ? liveStats[selectedNodeId] : undefined}
        onNodeSelect={setSelectedNodeId}
        onFlowSelect={handleFlowSelect}
      />
    </div>
  );
}

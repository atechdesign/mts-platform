import { useLocation } from "wouter";
import {
  ArrowDownRight,
  ArrowUpRight,
  Database,
  ExternalLink,
  Lock,
  Network,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { isRouteImplemented } from "@/lib/moduleConfig";
import { t } from "@/lib/translations";
import type { Language } from "@/lib/useLanguage";
import {
  ACTOR_COLORS,
  ACTOR_LABELS,
  APP_COLORS,
  APP_LABELS,
  type FlowDefinition,
  type NodeStat,
} from "../types";
import { formatNumber } from "@/lib/utils";


interface NodeDetailPanelProps {
  flow: FlowDefinition;
  nodeId: string | null;
  language: Language;
  stat?: NodeStat;
  onNodeSelect: (id: string | null) => void;
  onFlowSelect: (flowId: string) => void;
}

export function NodeDetailPanel({
  flow,
  nodeId,
  language,
  stat,
  onNodeSelect,
  onFlowSelect,
}: NodeDetailPanelProps) {
  const [, navigate] = useLocation();
  const def = flow.nodes.find((n) => n.id === nodeId);
  if (!def) return null;

  const upstream = flow.edges
    .filter((e) => e.target === def.id)
    .map((e) => ({ edge: e, node: flow.nodes.find((n) => n.id === e.source) }))
    .filter((x) => x.node);
  const downstream = flow.edges
    .filter((e) => e.source === def.id)
    .map((e) => ({ edge: e, node: flow.nodes.find((n) => n.id === e.target) }))
    .filter((x) => x.node);

  const canOpenPage =
    def.app === "admin" && !!def.pageRoute && isRouteImplemented(def.pageRoute);

  const sectionTitle = "text-xs font-bold uppercase tracking-wide text-[#94a3b8] mb-1.5";

  return (
    <Sheet open={!!nodeId} onOpenChange={(open) => !open && onNodeSelect(null)}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md overflow-y-auto bg-white dark:bg-[#12141f] border-[#e2e8f0] dark:border-[#2d3348]"
      >
        <SheetHeader className="text-left">
          <SheetTitle className="text-[#1e293b] dark:text-white">
            {t(def.label, language)}
          </SheetTitle>
          <SheetDescription>
            {language === "lo" ? def.label.en : def.label.lo}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 space-y-5 px-4 pb-6 sm:px-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="gap-1.5 border-current"
              style={{ color: ACTOR_COLORS[def.actor].light }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: ACTOR_COLORS[def.actor].light }}
              />
              {t(ACTOR_LABELS[def.actor], language)}
            </Badge>
            <Badge className="text-white" style={{ backgroundColor: APP_COLORS[def.app] }}>
              {APP_LABELS[def.app]}
            </Badge>
            {stat && stat.count > 0 ? (
              <Badge
                className={`text-white ${stat.severity === "critical" ? "bg-red-500" : "bg-amber-500"}`}
              >
                {formatNumber(stat.count)} {t(stat.label, language)}
              </Badge>
            ) : null}
          </div>

          {def.pageRoute ? (
            <Button
              className="w-full bg-[#4f46e5] hover:bg-[#4338ca] text-white"
              disabled={!canOpenPage}
              onClick={() => canOpenPage && navigate(def.pageRoute!)}
              title={
                canOpenPage
                  ? def.pageRoute
                  : t({ lo: "ໜ້ານີ້ຍັງບໍ່ເປີດໃຊ້ໃນ Admin", en: "Not available in Admin" }, language)
              }
              data-testid="open-page-button"
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              {t({ lo: "ເປີດໜ້ານີ້", en: "Open this page" }, language)}
            </Button>
          ) : null}

          <p className="text-sm leading-relaxed text-[#475569] dark:text-[#cbd5e1]">
            {t(def.description, language)}
          </p>

          {def.gates?.length ? (
            <div>
              <div className={sectionTitle}>
                {t({ lo: "ເງື່ອນໄຂບັງຄັບ (Gate)", en: "Server gates" }, language)}
              </div>
              <ul className="space-y-1">
                {def.gates.map((g) => (
                  <li
                    key={g.en}
                    className="flex items-start gap-2 text-sm text-[#475569] dark:text-[#cbd5e1]"
                  >
                    <Lock className="w-3.5 h-3.5 mt-0.5 text-amber-500 shrink-0" />
                    {t(g, language)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {def.apiEndpoints?.length ? (
            <div>
              <div className={sectionTitle}>
                <Network className="w-3.5 h-3.5 inline mr-1 -mt-px" />
                API Endpoints
              </div>
              <div className="space-y-1">
                {def.apiEndpoints.map((ep) => (
                  <code
                    key={ep}
                    className="block text-[12px] font-mono px-2 py-1 rounded bg-[#f1f5f9] dark:bg-[#1a1d2e] text-[#334155] dark:text-[#a5b4fc] break-all"
                  >
                    {ep}
                  </code>
                ))}
              </div>
            </div>
          ) : null}

          {def.dbTables?.length ? (
            <div>
              <div className={sectionTitle}>
                <Database className="w-3.5 h-3.5 inline mr-1 -mt-px" />
                {t({ lo: "ຕາຕະລາງຖານຂໍ້ມູນ", en: "DB tables" }, language)}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {def.dbTables.map((tb) => (
                  <Badge key={tb} variant="secondary" className="font-mono text-[11px]">
                    {tb}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}

          {upstream.length ? (
            <div>
              <div className={sectionTitle}>
                {t({ lo: "ມາຈາກ (Upstream)", en: "Upstream" }, language)}
              </div>
              <div className="space-y-1.5">
                {upstream.map(({ edge, node }) => (
                  <button
                    key={edge.id ?? `${edge.source}->${edge.target}`}
                    type="button"
                    onClick={() => onNodeSelect(node!.id)}
                    className="w-full text-left rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] px-2.5 py-1.5 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#1a1d2e] transition-colors"
                  >
                    <span className="flex items-center gap-1.5 text-sm font-medium text-[#1e293b] dark:text-white">
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#6366f1]" />
                      {t(node!.label, language)}
                    </span>
                    {edge.label ? (
                      <span className="block text-[11px] text-[#64748b] dark:text-[#94a3b8] pl-5">
                        {t(edge.label, language)}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {downstream.length ? (
            <div>
              <div className={sectionTitle}>
                {t({ lo: "ສົ່ງຕໍ່ໄປ (Downstream)", en: "Downstream" }, language)}
              </div>
              <div className="space-y-1.5">
                {downstream.map(({ edge, node }) => (
                  <button
                    key={edge.id ?? `${edge.source}->${edge.target}`}
                    type="button"
                    onClick={() => onNodeSelect(node!.id)}
                    className="w-full text-left rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] px-2.5 py-1.5 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#1a1d2e] transition-colors"
                  >
                    <span className="flex items-center gap-1.5 text-sm font-medium text-[#1e293b] dark:text-white">
                      <ArrowDownRight className="w-3.5 h-3.5 text-[#6366f1]" />
                      {t(node!.label, language)}
                    </span>
                    {edge.label ? (
                      <span className="block text-[11px] text-[#64748b] dark:text-[#94a3b8] pl-5">
                        {t(edge.label, language)}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {def.linkToFlow ? (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                onNodeSelect(null);
                onFlowSelect(def.linkToFlow!);
              }}
            >
              {t({ lo: "ເບິ່ງແຜນຜັງລະອຽດ", en: "View detail flow" }, language)} →
            </Button>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}

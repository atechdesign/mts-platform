import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "../flow-theme.css";
import { Search } from "lucide-react";
import { t } from "@/lib/translations";
import type { Language } from "@/lib/useLanguage";
import { useHtmlDark } from "../hooks/useHtmlDark";
import { layoutFlow, NODE_W } from "../layout";
import type { FlowDefinition, FlowEdgeKind, NodeStat } from "../types";
import { FlowLegend } from "./FlowLegend";
import { ExternalSystemNode } from "./nodes/ExternalSystemNode";
import { LaneNode } from "./nodes/LaneNode";
import { StatusNode } from "./nodes/StatusNode";
import { StepNode } from "./nodes/StepNode";

// Module-level so React Flow never sees a new object identity per render.
const NODE_TYPES = {
  step: StepNode,
  external: ExternalSystemNode,
  status: StatusNode,
  lane: LaneNode,
};

const EDGE_STYLE: Record<FlowEdgeKind, React.CSSProperties> = {
  data: { stroke: "#6366f1", strokeWidth: 1.8 },
  status: { stroke: "#f59e0b", strokeWidth: 1.6, strokeDasharray: "7 4" },
  trigger: { stroke: "#10b981", strokeWidth: 1.8, strokeDasharray: "2 4" },
};

interface FlowCanvasProps {
  flow: FlowDefinition;
  language: Language;
  liveStats: Record<string, NodeStat | undefined>;
  selectedNodeId: string | null;
  onNodeSelect: (id: string | null) => void;
}

function nodeMatches(
  flow: FlowDefinition,
  nodeId: string,
  needle: string,
): boolean {
  const def = flow.nodes.find((n) => n.id === nodeId);
  if (!def) return false;
  const hay = [
    def.label.lo,
    def.label.en,
    def.pageRoute ?? "",
    ...(def.apiEndpoints ?? []),
    ...(def.dbTables ?? []),
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(needle);
}

function FlowCanvasInner({
  flow,
  language,
  liveStats,
  selectedNodeId,
  onNodeSelect,
}: FlowCanvasProps) {
  const isDark = useHtmlDark();
  const [query, setQuery] = useState("");
  const { setCenter, fitView } = useReactFlow();
  const needle = query.trim().toLowerCase();

  // Re-frame (and clear the search) when the user switches flows. Swapping
  // nodes in place instead of remounting with key={flow.id} avoids React
  // Flow's mount-time zero-size measurement warning (#004).
  useEffect(() => {
    setQuery("");
    const timer = setTimeout(
      () => fitView({ padding: 0.15, duration: 300 }),
      80,
    );
    return () => clearTimeout(timer);
  }, [flow.id, fitView]);

  const { nodes, edges, positions } = useMemo(() => {
    const { positions, lanes } = layoutFlow(flow);

    const laneNodes: Node[] = lanes.map((lane) => ({
      id: `lane-${lane.actor}`,
      type: "lane",
      position: { x: lane.x, y: lane.y },
      data: { actor: lane.actor, language, width: lane.width, height: lane.height },
      zIndex: -1,
      selectable: false,
      draggable: false,
      focusable: false,
    }));

    const flowNodes: Node[] = flow.nodes.map((def) => ({
      id: def.id,
      type: def.kind ?? "step",
      position: positions.get(def.id)!,
      width: NODE_W,
      draggable: false,
      data: {
        def,
        language,
        stat: liveStats[def.id],
        selected: def.id === selectedNodeId,
        dimmed: needle.length > 0 && !nodeMatches(flow, def.id, needle),
      },
    }));

    const flowEdges: Edge[] = flow.edges.map((e) => {
      const kind = e.kind ?? "data";
      return {
        id: e.id ?? `${e.source}->${e.target}`,
        source: e.source,
        target: e.target,
        type: "smoothstep",
        label: e.label ? t(e.label, language) : undefined,
        animated: kind === "trigger",
        style: EDGE_STYLE[kind],
        markerEnd: { type: MarkerType.ArrowClosed, color: EDGE_STYLE[kind].stroke as string },
      };
    });

    return { nodes: [...laneNodes, ...flowNodes], edges: flowEdges, positions };
  }, [flow, language, liveStats, selectedNodeId, needle]);

  const handleSearch = (value: string) => {
    setQuery(value);
    const q = value.trim().toLowerCase();
    if (!q) return;
    const first = flow.nodes.find((n) => nodeMatches(flow, n.id, q));
    if (first) {
      const pos = positions.get(first.id);
      if (pos) setCenter(pos.x + NODE_W / 2, pos.y + 46, { zoom: 1, duration: 400 });
    }
  };

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={NODE_TYPES}
      colorMode={isDark ? "dark" : "light"}
      fitView
      fitViewOptions={{ padding: 0.15 }}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      onNodeClick={(_, n) => {
        if (n.type !== "lane") onNodeSelect(n.id);
      }}
      onPaneClick={() => onNodeSelect(null)}
      minZoom={0.25}
      maxZoom={1.75}
    >
      <Background gap={24} size={1.5} />
      <Controls showInteractive={false} />
      <MiniMap pannable zoomable className="hidden md:block" />
      <Panel position="top-center">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
          <input
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder={t(
              { lo: "ຄົ້ນຫາໜ້າ / ຂັ້ນຕອນ…", en: "Search step / page…" },
              language,
            )}
            className="w-56 sm:w-72 pl-8 pr-3 py-1.5 text-sm rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white/90 dark:bg-[#1a1d2e]/90 backdrop-blur-sm text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/40"
            data-testid="flow-search-input"
          />
        </div>
      </Panel>
      <Panel position="bottom-left">
        <FlowLegend language={language} />
      </Panel>
    </ReactFlow>
  );
}

export function FlowCanvas(props: FlowCanvasProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Mount React Flow only once the wrapper has real dimensions — during the
  // lazy-route Suspense reveal it would otherwise measure a 0-height parent
  // and log warning #004. useLayoutEffect re-renders before paint, so when
  // the container is already sized (the normal case) there is no visible delay.
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Both dimensions: during the route transition the flex row can report a
    // real height but width 0 until layout settles.
    const sized = () => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    if (sized()) {
      setReady(true);
      return;
    }
    const observer = new ResizeObserver(() => {
      if (sized()) {
        setReady(true);
        observer.disconnect();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="system-flow h-full w-full">
      {ready ? (
        <ReactFlowProvider>
          <FlowCanvasInner {...props} />
        </ReactFlowProvider>
      ) : null}
    </div>
  );
}

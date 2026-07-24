/**
 * OrgChartPage — staff-centric org chart with per-ministry tabs.
 * ─────────────────────────────────────────────────────────────────
 * Tabs across the top: one per ministry. The active tab renders a
 * tree of staff cards, structured by position-level binding from
 * the Organization Management module:
 *
 *   Minister (orgScope=ministry)
 *     └─ Department heads (orgScope=department)
 *         └─ Division heads (orgScope=division)
 *             └─ Section heads (orgScope=section)
 *                 └─ Regular staff in that section
 *
 * Each card shows: avatar (circular, overlapping top of the card),
 * name (bold), role title (subtitle), unit tag (department / division
 * / section), and a small "N ^" / "N v" pill that expands/collapses
 * the subtree.
 *
 * Pan/zoom + PNG/PDF export are preserved from the previous version.
 * No third-party charting library; layout is recursive flex with
 * CSS connectors.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronRightIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  ZoomInIcon,
  ZoomOutIcon,
  RefreshCwIcon,
  DownloadIcon,
  FileTextIcon,
  Maximize2Icon,
  GitBranchIcon,
  LandmarkIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { formatNumber } from "@/lib/utils";


/* ─── Types matching /api/organization response ─────────────────── */
interface OrgEntity {
  id: string;
  nameLao: string;
  nameEn: string;
  code?: string;
  status?: string;
}
interface Ministry extends OrgEntity {}
interface Department extends OrgEntity {
  ministryId?: string;
}
interface Division extends OrgEntity {
  departmentId?: string;
}
interface Section extends OrgEntity {
  divisionId?: string;
}
interface Position extends OrgEntity {
  level?: number;
  orgScope?: "ministry" | "department" | "division" | "section";
  /** Specific org unit this position is anchored to (set in
   *  Organization Management → Position tab). */
  orgUnitId?: string;
}
interface Staff {
  id: string;
  firstName?: string;
  lastName?: string;
  firstNameEn?: string;
  lastNameEn?: string;
  nameLao?: string;
  nameEn?: string;
  photo?: string;
  profileImage?: string;
  email?: string;
  phone?: string;
  positionId?: string;
  ministryId?: string;
  orgMinistryId?: string;
  departmentId?: string;
  orgDepartmentId?: string;
  divisionId?: string;
  orgDivisionId?: string;
  sectionId?: string;
  orgSectionId?: string;
  status?: string;
}
interface OrgData {
  ministries: Ministry[];
  departments: Department[];
  divisions: Division[];
  sections: Section[];
  positions: Position[];
  staff: Staff[];
}

/** Tier of each tree node — drives colour and tag label. */
type Tier = "ministry" | "department" | "division" | "section" | "staff";

interface TreeNode {
  id: string;
  /** Name of the person occupying the role (or "ຍັງບໍ່ມີຫົວໜ້າ"). */
  personName: string;
  /** Short initial for fallback avatar. */
  initial: string;
  /** Photo URL if present. */
  photoUrl?: string;
  /** Position role title (e.g. ຫົວໜ້າກົມ). */
  role?: string;
  /** Display name of the org unit this person belongs to. */
  unitName: string;
  tier: Tier;
  children: TreeNode[];
  /** Direct-report count = children.length, kept for clarity. */
  childCount: number;
}

/* ─── Helpers ─────────────────────────────────────────────────── */
function staffDisplayName(s: Staff): string {
  if (s.nameLao && s.nameLao.trim()) return s.nameLao.trim();
  const f = (s.firstName || "").trim();
  const l = (s.lastName || "").trim();
  if (f || l) return [f, l].filter(Boolean).join(" ");
  if (s.nameEn) return s.nameEn;
  return "—";
}
function staffInitial(s: Staff): string {
  const name = staffDisplayName(s);
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
  return (parts[0][0] || "").toUpperCase() || "—";
}
function staffPhotoUrl(s: Staff): string | undefined {
  return s.photo || s.profileImage;
}
function staffDept(s: Staff): string | undefined {
  return s.departmentId || s.orgDepartmentId;
}
function staffDiv(s: Staff): string | undefined {
  return s.divisionId || s.orgDivisionId;
}
function staffSec(s: Staff): string | undefined {
  return s.sectionId || s.orgSectionId;
}

/* ─── Tier theme — uses MTS indigo as primary, lighter tints by depth ── */
const TIER_THEME: Record<
  Tier,
  { border: string; tag: string; ring: string; tagText: string; tagBg: string }
> = {
  ministry: {
    border: "border-[#4f46e5]",
    tag: "ກະຊວງ",
    ring: "ring-[#4f46e5]",
    tagText: "text-[#4f46e5]",
    tagBg: "bg-[#eef2ff]",
  },
  department: {
    border: "border-[#4f46e5]",
    tag: "ກົມ",
    ring: "ring-[#4f46e5]",
    tagText: "text-[#4f46e5]",
    tagBg: "bg-[#eef2ff]",
  },
  division: {
    border: "border-[#7c3aed]",
    tag: "ພະແນກ",
    ring: "ring-[#7c3aed]",
    tagText: "text-[#7c3aed]",
    tagBg: "bg-[#f3e8ff]",
  },
  section: {
    border: "border-[#0891b2]",
    tag: "ພາກສ່ວນ",
    ring: "ring-[#0891b2]",
    tagText: "text-[#0891b2]",
    tagBg: "bg-[#cffafe]",
  },
  staff: {
    border: "border-[#94a3b8]",
    tag: "ພະນັກງານ",
    ring: "ring-[#94a3b8]",
    tagText: "text-[#475569]",
    tagBg: "bg-[#f1f5f9]",
  },
};

/* ─── Tree builder ─────────────────────────────────────────────
 * Walks the org units for a given ministry and assembles the
 * staff-centric tree. At each tier we look for the "head" — a staff
 * member assigned to that unit whose position has matching orgScope.
 * If no head is found, we render a placeholder node that still
 * carries the unit hierarchy below it. */
function buildMinistryTree(
  ministry: Ministry | undefined,
  data: OrgData,
): TreeNode | null {
  if (!ministry) return null;
  const positionById = new Map(data.positions.map((p) => [p.id, p]));

  /**
   * Position-anchored lookup. Source of truth for "where does this
   * staff sit on the chart" is now the position's `orgScope` and
   * `orgUnitId` (set in Organization Management). Returns every
   * active staff whose position is anchored to this tier+unit,
   * sorted with the most senior level first so the head naturally
   * floats to the top.
   */
  const findStaffAt = (
    scope: NonNullable<Position["orgScope"]>,
    unitId: string,
  ): Staff[] => {
    return data.staff
      .filter((s) => (s.status || "active") === "active")
      .filter((s) => {
        const pos = s.positionId ? positionById.get(s.positionId) : undefined;
        return pos?.orgScope === scope && pos?.orgUnitId === unitId;
      })
      .sort((a, b) => {
        const ap = a.positionId
          ? positionById.get(a.positionId)?.level ?? 99
          : 99;
        const bp = b.positionId
          ? positionById.get(b.positionId)?.level ?? 99
          : 99;
        return ap - bp;
      });
  };

  /** Wrap a non-head staff member into a leaf staff node. */
  const toStaffLeaf = (m: Staff, unitName: string): TreeNode => {
    const pos = m.positionId ? positionById.get(m.positionId) : undefined;
    return {
      id: `staff_${m.id}`,
      personName: staffDisplayName(m),
      initial: staffInitial(m),
      photoUrl: staffPhotoUrl(m),
      role: pos?.nameLao || "ພະນັກງານ",
      unitName,
      tier: "staff",
      children: [],
      childCount: 0,
    };
  };

  const buildSectionNode = (sec: Section): TreeNode => {
    const list = findStaffAt("section", sec.id);
    const head = list[0];
    const headPos =
      head?.positionId ? positionById.get(head.positionId) : undefined;
    const peers = list.slice(1).map((m) => toStaffLeaf(m, sec.nameLao));
    return {
      id: `sec_${sec.id}`,
      personName: head ? staffDisplayName(head) : "ຍັງບໍ່ມີຫົວໜ້າ",
      initial: head ? staffInitial(head) : "?",
      photoUrl: head ? staffPhotoUrl(head) : undefined,
      role: headPos?.nameLao || "ຫົວໜ້າພາກສ່ວນ",
      unitName: sec.nameLao,
      tier: "section",
      children: peers,
      childCount: peers.length,
    };
  };

  const buildDivisionNode = (div: Division): TreeNode => {
    const list = findStaffAt("division", div.id);
    const head = list[0];
    const headPos =
      head?.positionId ? positionById.get(head.positionId) : undefined;
    const sections = data.sections
      .filter((s) => s.divisionId === div.id)
      .map(buildSectionNode);
    const peers = list.slice(1).map((m) => toStaffLeaf(m, div.nameLao));
    // Peers (other staff anchored to this division) sit alongside
    // the sub-section nodes — they're siblings under the division.
    const children = [...peers, ...sections];
    return {
      id: `div_${div.id}`,
      personName: head ? staffDisplayName(head) : "ຍັງບໍ່ມີຫົວໜ້າ",
      initial: head ? staffInitial(head) : "?",
      photoUrl: head ? staffPhotoUrl(head) : undefined,
      role: headPos?.nameLao || "ຫົວໜ້າພະແນກ",
      unitName: div.nameLao,
      tier: "division",
      children,
      childCount: children.length,
    };
  };

  const buildDepartmentNode = (dep: Department): TreeNode => {
    const list = findStaffAt("department", dep.id);
    const head = list[0];
    const headPos =
      head?.positionId ? positionById.get(head.positionId) : undefined;
    const divisions = data.divisions
      .filter((d) => d.departmentId === dep.id)
      .map(buildDivisionNode);
    const peers = list.slice(1).map((m) => toStaffLeaf(m, dep.nameLao));
    const children = [...peers, ...divisions];
    return {
      id: `dep_${dep.id}`,
      personName: head ? staffDisplayName(head) : "ຍັງບໍ່ມີຫົວໜ້າ",
      initial: head ? staffInitial(head) : "?",
      photoUrl: head ? staffPhotoUrl(head) : undefined,
      role: headPos?.nameLao || "ຫົວໜ້າກົມ",
      unitName: dep.nameLao,
      tier: "department",
      children,
      childCount: children.length,
    };
  };

  // Ministry root.
  const ministryStaff = findStaffAt("ministry", ministry.id);
  const minister = ministryStaff[0];
  const ministerPos =
    minister?.positionId ? positionById.get(minister.positionId) : undefined;
  const ministryPeers = ministryStaff
    .slice(1)
    .map((m) => toStaffLeaf(m, ministry.nameLao));
  const departments = data.departments
    .filter((d) => d.ministryId === ministry.id)
    .map(buildDepartmentNode);
  const rootChildren = [...ministryPeers, ...departments];

  return {
    id: `min_${ministry.id}`,
    personName: minister ? staffDisplayName(minister) : "ຍັງບໍ່ມີຫົວໜ້າ",
    initial: minister ? staffInitial(minister) : "?",
    photoUrl: minister ? staffPhotoUrl(minister) : undefined,
    role: ministerPos?.nameLao || "ລັດຖະມົນຕີ",
    unitName: ministry.nameLao,
    tier: "ministry",
    children: rootChildren,
    childCount: rootChildren.length,
  };
}

/* ─── Card ─────────────────────────────────────────────────── */
function StaffCard({
  node,
  expanded,
  onToggle,
}: {
  node: TreeNode;
  expanded: boolean;
  onToggle: () => void;
}) {
  const theme = TIER_THEME[node.tier];
  const hasChildren = node.childCount > 0;
  return (
    <div className="relative pt-8 pb-3 flex flex-col items-center">
      <div
        className={`relative bg-white dark:bg-[#1a1d2e] border-2 ${theme.border} rounded-2xl px-4 pt-10 pb-3 w-[200px] shadow-[0_2px_8px_rgba(15,23,42,0.06)]`}
      >
        {/* Avatar — overlapping the top edge of the card */}
        <div
          className={`absolute -top-8 left-1/2 -translate-x-1/2 size-14 rounded-full overflow-hidden bg-white dark:bg-[#1a1d2e] ring-2 ${theme.ring} ring-offset-2 ring-offset-white dark:ring-offset-[#0f1119]`}
        >
          {node.photoUrl ? (
            <img
              src={node.photoUrl}
              alt={node.personName}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] text-white flex items-center justify-center text-sm font-bold">
              {node.initial}
            </div>
          )}
        </div>
        <p className="text-sm font-bold text-[#0f172a] dark:text-[#e2e8f0] text-center leading-tight truncate">
          {node.personName}
        </p>
        {node.role && (
          <p className="text-[11px] text-[#64748b] text-center mt-0.5 truncate">
            {node.role}
          </p>
        )}
        {/* Unit tag at the bottom */}
        <div className="mt-2 pt-2 border-t border-[#f1f5f9] text-center">
          <span
            className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded ${theme.tagBg} ${theme.tagText} truncate max-w-full`}
            title={node.unitName}
          >
            {node.unitName}
          </span>
        </div>
      </div>
      {hasChildren && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          className={`mt-[-12px] z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white dark:bg-[#1a1d2e] border-2 ${theme.border} text-[11px] font-semibold ${theme.tagText} hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors`}
          title={expanded ? "ຫຍໍ້" : "ຂະຫຍາຍ"}
        >
          <span className="tabular-nums">{formatNumber(node.childCount)}</span>
          {expanded ? (
            <ChevronUpIcon className="size-3" />
          ) : (
            <ChevronDownIcon className="size-3" />
          )}
        </button>
      )}
    </div>
  );
}

/* ─── Recursive tree renderer ──────────────────────────────────
 * CSS connectors:
 *   - vertical drop from parent
 *   - horizontal bridge across siblings (rendered as half-lines on
 *     each child column joined together)
 *   - vertical riser into each child
 */
function TreeBranch({
  node,
  expandedIds,
  onToggle,
}: {
  node: TreeNode;
  expandedIds: Set<string>;
  onToggle: (id: string) => void;
}) {
  const expanded = expandedIds.has(node.id);
  const showChildren = expanded && node.children.length > 0;
  const onlyOne = node.children.length === 1;
  return (
    <div className="flex flex-col items-center">
      <StaffCard
        node={node}
        expanded={expanded}
        onToggle={() => onToggle(node.id)}
      />
      {showChildren && (
        <>
          <div className="w-px h-5 bg-[#cbd5e1]" />
          <div className="flex items-start">
            {node.children.map((child, i) => {
              const isFirst = i === 0;
              const isLast = i === node.children.length - 1;
              return (
                <div
                  key={child.id}
                  className="flex flex-col items-center px-3 relative"
                >
                  {!onlyOne && (
                    <div className="relative w-full h-px">
                      <div
                        className="absolute top-0 h-px bg-[#cbd5e1]"
                        style={{
                          left: isFirst ? "50%" : 0,
                          right: isLast ? "50%" : 0,
                        }}
                      />
                    </div>
                  )}
                  <div className="w-px h-5 bg-[#cbd5e1]" />
                  <TreeBranch
                    node={child}
                    expandedIds={expandedIds}
                    onToggle={onToggle}
                  />
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ─── Page ─────────────────────────────────────────────────── */
export function OrgChartPage() {
  const { language } = useLanguage();
  const lo = language === "lo";
  const { toast } = useToast();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [exporting, setExporting] = useState(false);
  const [activeMinistryId, setActiveMinistryId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const dragRef = useRef<{ startX: number; startY: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const { data: orgRaw, isLoading, refetch } = useQuery<OrgData>({
    queryKey: ["/api/organization"],
    queryFn: async () => {
      const res = await fetch("/api/organization", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load");
      return (await res.json()) as OrgData;
    },
    staleTime: 30_000,
  });

  const ministries = orgRaw?.ministries ?? [];

  // Pick first ministry by default; switch if active becomes invalid.
  useEffect(() => {
    if (ministries.length === 0) return;
    if (
      !activeMinistryId ||
      !ministries.some((m) => m.id === activeMinistryId)
    ) {
      setActiveMinistryId(ministries[0].id);
    }
  }, [ministries, activeMinistryId]);

  const activeMinistry = ministries.find((m) => m.id === activeMinistryId);
  const tree = useMemo(() => {
    if (!orgRaw || !activeMinistry) return null;
    return buildMinistryTree(activeMinistry, {
      ministries: orgRaw.ministries || [],
      departments: orgRaw.departments || [],
      divisions: orgRaw.divisions || [],
      sections: orgRaw.sections || [],
      positions: orgRaw.positions || [],
      staff: orgRaw.staff || [],
    });
  }, [orgRaw, activeMinistry]);

  // When the tree changes, default-expand the root + first depth.
  useEffect(() => {
    if (!tree) return;
    const next = new Set<string>();
    next.add(tree.id);
    tree.children.forEach((c) => next.add(c.id));
    setExpandedIds(next);
  }, [tree?.id]);

  const toggleNode = (id: string) =>
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const expandAll = () => {
    if (!tree) return;
    const all = new Set<string>();
    const walk = (n: TreeNode) => {
      all.add(n.id);
      n.children.forEach(walk);
    };
    walk(tree);
    setExpandedIds(all);
  };
  const collapseAll = () => {
    if (!tree) return;
    setExpandedIds(new Set([tree.id]));
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    setZoom((z) => Math.min(2, Math.max(0.4, z - e.deltaY * 0.001)));
  };
  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    dragRef.current = { startX: e.clientX - pan.x, startY: e.clientY - pan.y };
  };
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current) return;
    setPan({
      x: e.clientX - dragRef.current.startX,
      y: e.clientY - dragRef.current.startY,
    });
  };
  const handleMouseUp = () => {
    dragRef.current = null;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const exportPng = async () => {
    if (!canvasRef.current) return;
    setExporting(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const prev = { z: zoom, p: pan };
      setZoom(1);
      setPan({ x: 0, y: 0 });
      await new Promise((r) => setTimeout(r, 200));
      const canvas = await html2canvas(canvasRef.current, {
        backgroundColor: "#ffffff",
        scale: 2,
        useCORS: true,
      });
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `org-chart-${new Date().toISOString().slice(0, 10)}.png`;
      a.click();
      setZoom(prev.z);
      setPan(prev.p);
      toast({
        variant: "success",
        title: lo ? "ດາວໂຫຼດສຳເລັດ" : "Downloaded",
        description: "PNG",
      });
    } catch (err: any) {
      toast({
        variant: "error",
        title: lo ? "ເກີດຂໍ້ຜິດພາດ" : "Error",
        description: err?.message || "html2canvas failed",
      });
    } finally {
      setExporting(false);
    }
  };

  const exportPdf = async () => {
    if (!canvasRef.current) return;
    setExporting(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { default: jsPDF } = await import("jspdf");
      const prev = { z: zoom, p: pan };
      setZoom(1);
      setPan({ x: 0, y: 0 });
      await new Promise((r) => setTimeout(r, 200));
      const canvas = await html2canvas(canvasRef.current, {
        backgroundColor: "#ffffff",
        scale: 2,
        useCORS: true,
      });
      const img = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: canvas.width > canvas.height ? "landscape" : "portrait",
        unit: "px",
        format: [canvas.width, canvas.height],
      });
      pdf.addImage(img, "PNG", 0, 0, canvas.width, canvas.height);
      pdf.save(`org-chart-${new Date().toISOString().slice(0, 10)}.pdf`);
      setZoom(prev.z);
      setPan(prev.p);
      toast({
        variant: "success",
        title: lo ? "ດາວໂຫຼດສຳເລັດ" : "Downloaded",
        description: "PDF",
      });
    } catch (err: any) {
      toast({
        variant: "error",
        title: lo ? "ເກີດຂໍ້ຜິດພາດ" : "Error",
        description: err?.message || "Export failed",
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] flex flex-col">
      {/* Sticky header */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-mtsbackgroundbackground-02">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <Link to="/">
            <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
              ໜ້າຫຼັກ
            </span>
          </Link>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {lo ? "ໂຄງຮ່າງການຈັດຕັ້ງ" : "Org Chart"}
          </span>
        </nav>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-[#eef2ff] flex items-center justify-center">
              <GitBranchIcon className="size-5 text-[#4f46e5]" />
            </div>
            <div>
              <h1 className="font-bold text-[#1e293b] dark:text-white text-2xl leading-tight">
                {lo ? "ໂຄງຮ່າງການຈັດຕັ້ງ" : "Organisational Chart"}
              </h1>
              <p className="text-sm text-[#64748b] mt-0.5">
                {lo
                  ? "ສະແດງຫົວໜ້າແຕ່ລະຂັ້ນ ຕາມການຜູກ Position level ໃນໂມດູນຈັດການອົງກອນ"
                  : "Heads at each tier, derived from position levels in the org module"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs"
              onClick={expandAll}
            >
              <ChevronDownIcon className="size-4 text-[#4f46e5]" />
              <span className="hidden sm:inline">
                {lo ? "ຂະຫຍາຍທັງໝົດ" : "Expand all"}
              </span>
            </Button>
            <Button
              variant="outline"
              className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs"
              onClick={collapseAll}
            >
              <ChevronUpIcon className="size-4 text-[#4f46e5]" />
              <span className="hidden sm:inline">
                {lo ? "ຫຍໍ້ທັງໝົດ" : "Collapse all"}
              </span>
            </Button>
            <Button
              variant="outline"
              className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs"
              onClick={() => setZoom((z) => Math.max(0.4, z - 0.1))}
            >
              <ZoomOutIcon className="size-4 text-[#4f46e5]" />
              <span className="tabular-nums">{Math.round(zoom * 100)}%</span>
            </Button>
            <Button
              variant="outline"
              className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs"
              onClick={() => setZoom((z) => Math.min(2, z + 0.1))}
            >
              <ZoomInIcon className="size-4 text-[#4f46e5]" />
            </Button>
            <Button
              variant="outline"
              className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
            >
              <Maximize2Icon className="size-4 text-[#4f46e5]" />
            </Button>
            <Button
              variant="outline"
              className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs"
              onClick={() => refetch()}
            >
              <RefreshCwIcon
                className={`size-4 text-[#4f46e5] ${isLoading ? "animate-spin" : ""}`}
              />
            </Button>
            <Button
              variant="outline"
              className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs"
              onClick={() => void exportPng()}
              disabled={exporting}
            >
              <DownloadIcon className="size-4 text-[#4f46e5]" />
              <span className="hidden sm:inline">PNG</span>
            </Button>
            <Button
              variant="outline"
              className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs"
              onClick={() => void exportPdf()}
              disabled={exporting}
            >
              <FileTextIcon className="size-4 text-[#4f46e5]" />
              <span className="hidden sm:inline">PDF</span>
            </Button>
          </div>
        </div>

        {/* Ministry tabs */}
        {ministries.length > 0 && (
          <div className="flex items-center gap-1 bg-white dark:bg-[#1a1d2e] rounded-xl p-1 border border-[#e2e8f0] dark:border-[#2d3348] overflow-x-auto">
            {ministries.map((m) => {
              const isActive = m.id === activeMinistryId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setActiveMinistryId(m.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap transition-all ${
                    isActive
                      ? "bg-[#4f46e5] text-white"
                      : "text-[#64748b] hover:bg-[#f1f5f9]"
                  }`}
                  data-testid={`tab-ministry-${m.id}`}
                >
                  <LandmarkIcon
                    className={`size-4 ${
                      isActive ? "text-white" : "text-[#94a3b8]"
                    }`}
                  />
                  <span>{m.nameLao || m.nameEn}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Canvas area — no white container behind the chart */}
      <div
        className="flex-1 overflow-hidden relative cursor-grab active:cursor-grabbing"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{ touchAction: "none" }}
      >
        <div
          className="absolute inset-0 flex items-start justify-center pt-12 pb-32"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "top center",
            transition: dragRef.current ? "none" : "transform 0.2s ease-out",
          }}
        >
          <div ref={canvasRef} className="px-8">
            {!tree ? (
              <div className="flex flex-col items-center justify-center py-20 text-[#94a3b8]">
                <GitBranchIcon className="size-12 mb-3 opacity-40" />
                <p className="text-sm">
                  {lo
                    ? activeMinistry
                      ? "ບໍ່ສາມາດສ້າງແຜນວາດສຳລັບກະຊວງນີ້ໄດ້"
                      : "ບໍ່ມີຂໍ້ມູນກະຊວງ"
                    : "No ministry data"}
                </p>
              </div>
            ) : (
              <TreeBranch
                node={tree}
                expandedIds={expandedIds}
                onToggle={toggleNode}
              />
            )}
          </div>
        </div>
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/80 dark:bg-[#1a1d2e]/80 backdrop-blur-sm border border-[#e2e8f0] dark:border-[#2d3348] rounded-full px-3 py-1.5 text-[11px] text-[#64748b] dark:text-[#94a3b8] shadow-sm pointer-events-none">
          {lo
            ? "ລາກເພື່ອເລື່ອນ · Ctrl + ລໍ້ເມົ້າ Zoom · Esc ຄືນຂະໜາດ · ກົດ N ^ / N v ເພື່ອຂະຫຍາຍ/ຫຍໍ້"
            : "Drag · Ctrl+scroll zoom · Esc reset · click N ^/v to expand/collapse"}
        </div>
      </div>
    </div>
  );
}

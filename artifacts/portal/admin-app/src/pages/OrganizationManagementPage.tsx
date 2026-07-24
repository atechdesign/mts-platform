import { useLanguage } from "@admin/lib/useLanguage";
import { useTabParam } from "@admin/hooks/useTabParam";
import {
  ArrowLeftIcon,
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  SearchIcon,
  XIcon,
  BuildingIcon,
  Building2Icon,
  LayoutGridIcon,
  UsersIcon,
  BadgeCheckIcon,
  UserIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckIcon,
  AlertTriangleIcon,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { adminHomeUrl } from "@admin/lib/portalView";
import { Button } from "@admin/components/ui/button";
import { Badge } from "@admin/components/ui/badge";
import { useState, useCallback, useMemo, useEffect } from "react";
import { useToast } from "@admin/hooks/use-toast";
import { playNotificationSound } from "@admin/lib/notificationSettings";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";
import { OrgEntityMasterTab } from "@admin/components/OrgEntityMasterTab";
import { OrgPositionMasterTab } from "@admin/components/OrgPositionMasterTab";
import { apiRequest } from "@admin/lib/queryClient";
import { normalizeSearchText } from "@admin/lib/searchText";
import { formatNumber } from "@admin/lib/utils";

interface Ministry {
  id: string;
  nameLao: string;
  nameEn: string;
  code: string;
  status: "active" | "inactive";
}

interface Department {
  id: string;
  ministryId: string;
  nameLao: string;
  nameEn: string;
  code: string;
  status: "active" | "inactive";
}

interface Division {
  id: string;
  departmentId: string;
  nameLao: string;
  nameEn: string;
  code: string;
  status: "active" | "inactive";
}

interface Section {
  id: string;
  divisionId: string;
  nameLao: string;
  nameEn: string;
  code: string;
  status: "active" | "inactive";
}

/**
 * orgScope — which tier of the organisation a position operates at.
 * Set when creating/editing a Position so the staff form (and any
 * downstream UI) can show "this position is a Ministry-level role"
 * just by reading the position record.
 */
type PositionOrgScope = "ministry" | "department" | "division" | "section";

/**
 * Stable rank for the four organisational tiers. Used to sort
 * positions top-down (Ministry → Section) now that the legacy numeric
 * `level` field has been retired from the form. Positions without an
 * orgScope sort to the bottom.
 */
const POSITION_TIER_ORDER: Record<PositionOrgScope, number> = {
  ministry: 1,
  department: 2,
  division: 3,
  section: 4,
};
const positionTierRank = (scope?: PositionOrgScope) =>
  scope ? POSITION_TIER_ORDER[scope] : 99;

interface Position {
  id: string;
  nameLao: string;
  nameEn: string;
  /** Legacy numeric level — kept optional so older records still
   *  parse, but no longer required or shown in the form/table. */
  level?: number;
  status: "active" | "inactive";
  /** Which tier of the org tree this position sits at. */
  orgScope?: PositionOrgScope;
  /**
   * Specific org unit this position belongs to:
   *   - orgScope === "ministry"   → ministry id
   *   - orgScope === "department" → department id
   *   - orgScope === "division"   → division id
   *   - orgScope === "section"    → section id
   * Lets the org chart anchor the position to one node in the tree.
   */
  orgUnitId?: string;
}

interface Staff {
  id: string;
  firstName: string;
  lastName: string;
  firstNameEn: string;
  lastNameEn: string;
  email: string;
  phone: string;
  positionId: string;
  departmentId: string;
  divisionId: string;
  sectionId: string;
  status: "active" | "inactive";
}

type TabKey =
  | "ministry"
  | "department"
  | "division"
  | "section"
  | "position"
  | "staff";

// URL slugs for the `?tab=` query param (default first). Keys match TabKey.
const ORG_TAB_SLUGS = [
  "ministry",
  "department",
  "division",
  "section",
  "position",
  "staff",
] as const;

const generateId = () =>
  `org_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const initialMinistries: Ministry[] = [
  {
    id: "min_1",
    nameLao: "ກະຊວງການເງິນ",
    nameEn: "Ministry of Finance",
    code: "MOF",
    status: "active",
  },
  {
    id: "min_2",
    nameLao: "ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່",
    nameEn: "Ministry of Energy and Mines",
    code: "MEM",
    status: "active",
  },
  {
    id: "min_3",
    nameLao: "ກະຊວງອຸດສາຫະກຳ ແລະ ການຄ້າ",
    nameEn: "Ministry of Industry and Commerce",
    code: "MOIC",
    status: "active",
  },
];

const initialDepartments: Department[] = [
  {
    id: "dep_1",
    ministryId: "min_1",
    nameLao: "ກົມສ່ວຍສາອາກອນ",
    nameEn: "Tax Department",
    code: "TAX",
    status: "active",
  },
  {
    id: "dep_2",
    ministryId: "min_1",
    nameLao: "ກົມຊັບສິນແຫ່ງລັດ",
    nameEn: "State Property Department",
    code: "SPD",
    status: "active",
  },
  {
    id: "dep_3",
    ministryId: "min_1",
    nameLao: "ກົມງົບປະມານ",
    nameEn: "Budget Department",
    code: "BUD",
    status: "active",
  },
  {
    id: "dep_4",
    ministryId: "min_2",
    nameLao: "ກົມບໍ່ແຮ່",
    nameEn: "Department of Mines",
    code: "DOM",
    status: "active",
  },
];

const initialDivisions: Division[] = [
  {
    id: "div_1",
    departmentId: "dep_1",
    nameLao: "ພະແນກຄຸ້ມຄອງລາຍຮັບ",
    nameEn: "Revenue Management Division",
    code: "RMD",
    status: "active",
  },
  {
    id: "div_2",
    departmentId: "dep_1",
    nameLao: "ພະແນກນະໂຍບາຍ",
    nameEn: "Policy Division",
    code: "POL",
    status: "active",
  },
  {
    id: "div_3",
    departmentId: "dep_2",
    nameLao: "ພະແນກຄຸ້ມຄອງຊັບສິນ",
    nameEn: "Property Management Division",
    code: "PMD",
    status: "active",
  },
];

const initialSections: Section[] = [
  {
    id: "sec_1",
    divisionId: "div_1",
    nameLao: "ພາກສ່ວນວິເຄາະ",
    nameEn: "Analysis Section",
    code: "ANL",
    status: "active",
  },
  {
    id: "sec_2",
    divisionId: "div_1",
    nameLao: "ພາກສ່ວນບໍລິຫານ",
    nameEn: "Administration Section",
    code: "ADM",
    status: "active",
  },
];

const initialPositions: Position[] = [
  {
    id: "pos_1",
    nameLao: "ຫົວໜ້າກົມ",
    nameEn: "Director General",
    level: 1,
    status: "active",
  },
  {
    id: "pos_2",
    nameLao: "ຮອງຫົວໜ້າກົມ",
    nameEn: "Deputy Director General",
    level: 2,
    status: "active",
  },
  {
    id: "pos_3",
    nameLao: "ຫົວໜ້າພະແນກ",
    nameEn: "Division Director",
    level: 3,
    status: "active",
  },
  {
    id: "pos_4",
    nameLao: "ຮອງຫົວໜ້າພະແນກ",
    nameEn: "Deputy Division Director",
    level: 4,
    status: "active",
  },
  {
    id: "pos_5",
    nameLao: "ວິຊາການ",
    nameEn: "Technical Officer",
    level: 5,
    status: "active",
  },
  {
    id: "pos_6",
    nameLao: "ພະນັກງານທົ່ວໄປ",
    nameEn: "General Staff",
    level: 6,
    status: "active",
  },
];

const initialStaff: Staff[] = [
  {
    id: "stf_1",
    firstName: "ສົມພອນ",
    lastName: "ພົມມະວົງ",
    firstNameEn: "Somphone",
    lastNameEn: "Phommavong",
    email: "somphone@mof.gov.la",
    phone: "020 5555 1111",
    positionId: "pos_1",
    departmentId: "dep_1",
    divisionId: "div_1",
    sectionId: "",
    status: "active",
  },
  {
    id: "stf_2",
    firstName: "ບຸນມີ",
    lastName: "ສີສະຫວັດ",
    firstNameEn: "Bounmy",
    lastNameEn: "Sisavath",
    email: "bounmy@mof.gov.la",
    phone: "020 5555 2222",
    positionId: "pos_3",
    departmentId: "dep_1",
    divisionId: "div_1",
    sectionId: "sec_1",
    status: "active",
  },
  {
    id: "stf_3",
    firstName: "ຄຳພອນ",
    lastName: "ວິໄລພອນ",
    firstNameEn: "Khamphone",
    lastNameEn: "Vilaphone",
    email: "khamphone@mof.gov.la",
    phone: "020 5555 3333",
    positionId: "pos_5",
    departmentId: "dep_2",
    divisionId: "div_3",
    sectionId: "",
    status: "active",
  },
];

interface OrgData {
  ministries: Ministry[];
  departments: Department[];
  divisions: Division[];
  sections: Section[];
  positions: Position[];
  staff: Staff[];
}

function getDefaultOrgData(): OrgData {
  return {
    ministries: initialMinistries,
    departments: initialDepartments,
    divisions: initialDivisions,
    sections: initialSections,
    positions: initialPositions,
    staff: initialStaff,
  };
}

const tabs: { key: TabKey; label: string; icon: typeof BuildingIcon }[] = [
  { key: "ministry", label: "ກະຊວງ", icon: BuildingIcon },
  { key: "department", label: "ກົມ", icon: Building2Icon },
  { key: "division", label: "ພະແນກ", icon: LayoutGridIcon },
  { key: "section", label: "ພາກສ່ວນ", icon: LayoutGridIcon },
  { key: "position", label: "ຕຳແໜ່ງ", icon: BadgeCheckIcon },
];

export function OrganizationManagementPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [, navigate] = useLocation();
  const { toast } = useToast();

  // Start empty and fill from /api/organization (see effect below). Was seeded
  // with the hardcoded `getDefaultOrgData()` demo ministries/departments.
  const [data, setData] = useState<OrgData>(() => ({
    ministries: [],
    departments: [],
    divisions: [],
    sections: [],
    positions: [],
    staff: [],
  }));
  const [activeTab, setActiveTab] = useTabParam(ORG_TAB_SLUGS);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const [formMinistry, setFormMinistry] = useState<Partial<Ministry>>({});
  const [formDepartment, setFormDepartment] = useState<Partial<Department>>({});
  const [formDivision, setFormDivision] = useState<Partial<Division>>({});
  const [formSection, setFormSection] = useState<Partial<Section>>({});
  const [formPosition, setFormPosition] = useState<Partial<Position>>({});
  const [formStaff, setFormStaff] = useState<Partial<Staff>>({});

  useEffect(() => {
    // Route-level access is enforced by <RoutePermissionGuard /> in App.tsx,
    // which honors per-role menu permissions (so custom roles like
    // "custom_mts_admin_*" can reach this page when configured).
    // Here we only redirect when there is no auth at all.
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (!stored) navigate("/");
    } catch {
      navigate("/");
    }
  }, [navigate]);

  useEffect(() => {
    fetch("/api/organization", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((orgData) => {
        if (orgData) {
          // Always reflect the real /api/organization tree (incl. empty).
          // Previously only applied when non-empty, so an empty backend kept
          // the hardcoded default ministries/departments showing.
          setData({
            ministries: orgData.ministries || [],
            departments: orgData.departments || [],
            divisions: orgData.divisions || [],
            sections: orgData.sections || [],
            positions: orgData.positions || [],
            staff: orgData.staff || [],
          });
        }
      })
      .catch((err) => {
        console.error("Failed to fetch organization data", err);
      });
  }, []);

  /* ─── Persistence helpers ─────────────────────────────────────────────
   *
   * Each tab's add/edit/delete now hits a per-row endpoint so changes
   * survive a refresh:
   *   POST   /api/organization/:type            create one
   *   PATCH  /api/organization/:type/:id        edit one
   *   DELETE /api/organization/:type/:id        remove one
   *
   * Local state is updated optimistically for snappy UX. On a failed
   * server call we refetch the canonical org tree and surface an error
   * toast so the UI never silently diverges from the database.
   *
   * The previous "debounced bulk PUT" approach was the source of a real
   * bug: PUT on the server only upserts, so deletions were never
   * propagated and rows reappeared after refresh.
   */
  const TYPE_TO_PLURAL: Record<TabKey, string> = {
    ministry: "ministries",
    department: "departments",
    division: "divisions",
    section: "sections",
    position: "positions",
    staff: "staff",
  };

  const refetchOrg = useCallback(async () => {
    try {
      const res = await fetch("/api/organization", { credentials: "include" });
      if (!res.ok) return;
      const orgData = await res.json();
      setData({
        ministries: orgData.ministries || [],
        departments: orgData.departments || [],
        divisions: orgData.divisions || [],
        sections: orgData.sections || [],
        positions: orgData.positions || [],
        staff: orgData.staff || [],
      });
    } catch (err) {
      console.error("Failed to refetch organization data", err);
    }
  }, []);

  const apiCreate = useCallback(
    async (type: TabKey, item: any) => {
      const plural = TYPE_TO_PLURAL[type];
      try {
        await apiRequest("POST", `/api/organization/${plural}`, item);
      } catch (err: any) {
        console.error(`Failed to create ${type}`, err);
        toast({
          variant: "error",
          title: "ບັນທຶກບໍ່ສຳເລັດ",
          description: err?.message || "ບໍ່ສາມາດເຊື່ອມຕໍ່ Server ໄດ້",
        });
        await refetchOrg();
        throw err;
      }
    },
    [refetchOrg, toast],
  );

  const apiUpdate = useCallback(
    async (type: TabKey, id: string, item: any) => {
      const plural = TYPE_TO_PLURAL[type];
      try {
        await apiRequest("PATCH", `/api/organization/${plural}/${id}`, item);
      } catch (err: any) {
        console.error(`Failed to update ${type} ${id}`, err);
        toast({
          variant: "error",
          title: "ແກ້ໄຂບໍ່ສຳເລັດ",
          description: err?.message || "ບໍ່ສາມາດເຊື່ອມຕໍ່ Server ໄດ້",
        });
        await refetchOrg();
        throw err;
      }
    },
    [refetchOrg, toast],
  );

  const apiDelete = useCallback(
    async (type: TabKey, id: string) => {
      const plural = TYPE_TO_PLURAL[type];
      try {
        await apiRequest("DELETE", `/api/organization/${plural}/${id}`);
      } catch (err: any) {
        console.error(`Failed to delete ${type} ${id}`, err);
        toast({
          variant: "error",
          title: "ລຶບບໍ່ສຳເລັດ",
          description: err?.message || "ບໍ່ສາມາດເຊື່ອມຕໍ່ Server ໄດ້",
        });
        await refetchOrg();
        throw err;
      }
    },
    [refetchOrg, toast],
  );

  const resetForm = useCallback(() => {
    setShowForm(false);
    setEditingId(null);
    setFormMinistry({});
    setFormDepartment({});
    setFormDivision({});
    setFormSection({});
    setFormPosition({});
    setFormStaff({});
  }, []);

  const getMinistryName = useCallback(
    (id: string) => {
      return data.ministries.find((m) => m.id === id)?.nameLao || "-";
    },
    [data.ministries],
  );

  const getDepartmentName = useCallback(
    (id: string) => {
      return data.departments.find((d) => d.id === id)?.nameLao || "-";
    },
    [data.departments],
  );

  const getDivisionName = useCallback(
    (id: string) => {
      return data.divisions.find((d) => d.id === id)?.nameLao || "-";
    },
    [data.divisions],
  );

  const getPositionName = useCallback(
    (id: string) => {
      return data.positions.find((p) => p.id === id)?.nameLao || "-";
    },
    [data.positions],
  );

  const handleAdd = useCallback(() => {
    resetForm();
    setShowForm(true);
  }, [resetForm]);

  const handleEdit = useCallback(
    (id: string) => {
      setEditingId(id);
      setShowForm(true);
      if (activeTab === "ministry") {
        const item = data.ministries.find((m) => m.id === id);
        if (item) setFormMinistry({ ...item });
      } else if (activeTab === "department") {
        const item = data.departments.find((d) => d.id === id);
        if (item) setFormDepartment({ ...item });
      } else if (activeTab === "division") {
        const item = data.divisions.find((d) => d.id === id);
        if (item) setFormDivision({ ...item });
      } else if (activeTab === "section") {
        const item = data.sections.find((s) => s.id === id);
        if (item) setFormSection({ ...item });
      } else if (activeTab === "position") {
        const item = data.positions.find((p) => p.id === id);
        if (item) setFormPosition({ ...item });
      } else if (activeTab === "staff") {
        const item = data.staff.find((s) => s.id === id);
        if (item) setFormStaff({ ...item });
      }
    },
    [activeTab, data, resetForm],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      /* ─── Staff-assignment guard ────────────────────────────────
       * Per the Master Data refactor (Apr 2026): you cannot delete an
       * org unit that still has staff assigned to it (or to anything
       * beneath it). The user must reassign or remove those staff
       * first. This guard runs BEFORE the cascade plan so nothing
       * destructive happens. */
      const staffUnderUnit = (() => {
        const s = data.staff;
        if (activeTab === "ministry") {
          const deptIds = new Set(
            data.departments
              .filter((d) => d.ministryId === id)
              .map((d) => d.id),
          );
          const divIds = new Set(
            data.divisions
              .filter((d) => deptIds.has(d.departmentId))
              .map((d) => d.id),
          );
          const secIds = new Set(
            data.sections
              .filter((sec) => divIds.has(sec.divisionId))
              .map((sec) => sec.id),
          );
          return s.filter(
            (st) =>
              (st.departmentId && deptIds.has(st.departmentId)) ||
              (st.divisionId && divIds.has(st.divisionId)) ||
              (st.sectionId && secIds.has(st.sectionId)),
          );
        }
        if (activeTab === "department") {
          const divIds = new Set(
            data.divisions
              .filter((d) => d.departmentId === id)
              .map((d) => d.id),
          );
          const secIds = new Set(
            data.sections
              .filter((sec) => divIds.has(sec.divisionId))
              .map((sec) => sec.id),
          );
          return s.filter(
            (st) =>
              st.departmentId === id ||
              (st.divisionId && divIds.has(st.divisionId)) ||
              (st.sectionId && secIds.has(st.sectionId)),
          );
        }
        if (activeTab === "division") {
          const secIds = new Set(
            data.sections
              .filter((sec) => sec.divisionId === id)
              .map((sec) => sec.id),
          );
          return s.filter(
            (st) =>
              st.divisionId === id ||
              (st.sectionId && secIds.has(st.sectionId)),
          );
        }
        if (activeTab === "section") {
          return s.filter((st) => st.sectionId === id);
        }
        return [] as typeof s;
      })();

      if (
        staffUnderUnit.length > 0 &&
        ["ministry", "department", "division", "section"].includes(
          activeTab,
        )
      ) {
        toast({
          variant: "error",
          title: "ລຶບບໍ່ໄດ້ — ມີພະນັກງານສັງກັດຢູ່",
          description: `ມີພະນັກງານ ${formatNumber(staffUnderUnit.length)} ຄົນ ສັງກັດຢູ່ໃນຫນ່ວຍງານນີ້ ຫຼື ໜ່ວຍງານຍ່ອຍ. ກະລຸນາຍ້າຍ ຫຼື ລຶບພະນັກງານອອກກ່ອນ.`,
        });
        setDeleteConfirmId(null);
        return;
      }

      // Compute the cascade *before* mutating local state so we know
      // which rows to DELETE on the server.
      type Plan = { type: TabKey; id: string };
      const plan: Plan[] = [];

      if (activeTab === "ministry") {
        const deptIds = data.departments
          .filter((d) => d.ministryId === id)
          .map((d) => d.id);
        const divIds = data.divisions
          .filter((d) => deptIds.includes(d.departmentId))
          .map((d) => d.id);
        const secIds = data.sections
          .filter((s) => divIds.includes(s.divisionId))
          .map((s) => s.id);
        const staffIds = data.staff
          .filter((s) => deptIds.includes(s.departmentId))
          .map((s) => s.id);
        // Delete leaves first to keep FK-style cleanliness, even though
        // the table is flat.
        staffIds.forEach((sid) => plan.push({ type: "staff", id: sid }));
        secIds.forEach((sid) => plan.push({ type: "section", id: sid }));
        divIds.forEach((did) => plan.push({ type: "division", id: did }));
        deptIds.forEach((did) => plan.push({ type: "department", id: did }));
        plan.push({ type: "ministry", id });
      } else if (activeTab === "department") {
        const divIds = data.divisions
          .filter((d) => d.departmentId === id)
          .map((d) => d.id);
        const secIds = data.sections
          .filter((s) => divIds.includes(s.divisionId))
          .map((s) => s.id);
        const staffIds = data.staff
          .filter((s) => s.departmentId === id)
          .map((s) => s.id);
        staffIds.forEach((sid) => plan.push({ type: "staff", id: sid }));
        secIds.forEach((sid) => plan.push({ type: "section", id: sid }));
        divIds.forEach((did) => plan.push({ type: "division", id: did }));
        plan.push({ type: "department", id });
      } else if (activeTab === "division") {
        const secIds = data.sections
          .filter((s) => s.divisionId === id)
          .map((s) => s.id);
        const staffIds = data.staff
          .filter((s) => s.divisionId === id)
          .map((s) => s.id);
        staffIds.forEach((sid) => plan.push({ type: "staff", id: sid }));
        secIds.forEach((sid) => plan.push({ type: "section", id: sid }));
        plan.push({ type: "division", id });
      } else if (activeTab === "section") {
        const staffIds = data.staff
          .filter((s) => s.sectionId === id)
          .map((s) => s.id);
        staffIds.forEach((sid) => plan.push({ type: "staff", id: sid }));
        plan.push({ type: "section", id });
      } else if (activeTab === "position") {
        // Positions don't cascade — staff just lose the FK locally; we
        // PATCH them to clear the positionId field on the server.
        const orphans = data.staff.filter((s) => s.positionId === id);
        plan.push({ type: "position", id });
        // Optimistic local clear; server PATCHes follow in the .all below.
        try {
          await Promise.all(
            orphans.map((s) =>
              apiUpdate("staff", s.id, { positionId: "" }),
            ),
          );
        } catch {
          /* errors already toasted in apiUpdate */
        }
      } else if (activeTab === "staff") {
        plan.push({ type: "staff", id });
      }

      // Optimistic local update.
      const idsByType: Record<TabKey, Set<string>> = {
        ministry: new Set(),
        department: new Set(),
        division: new Set(),
        section: new Set(),
        position: new Set(),
        staff: new Set(),
      };
      plan.forEach((p) => idsByType[p.type].add(p.id));

      setData((prev) => ({
        ministries: prev.ministries.filter(
          (m) => !idsByType.ministry.has(m.id),
        ),
        departments: prev.departments.filter(
          (d) => !idsByType.department.has(d.id),
        ),
        divisions: prev.divisions.filter(
          (d) => !idsByType.division.has(d.id),
        ),
        sections: prev.sections.filter(
          (s) => !idsByType.section.has(s.id),
        ),
        positions: prev.positions.filter(
          (p) => !idsByType.position.has(p.id),
        ),
        staff: prev.staff.filter((s) => !idsByType.staff.has(s.id)),
      }));
      setDeleteConfirmId(null);

      // Fire DELETEs in parallel; refetch on any failure to re-sync.
      try {
        await Promise.all(plan.map((p) => apiDelete(p.type, p.id)));
        // Delete actions use the red `error` variant — convention is
        // "destructive action = red" regardless of whether it succeeded.
        toast({
          variant: "error",
          title: "ລຶບສຳເລັດ",
          description:
            plan.length > 1
              ? `ລຶບ ${formatNumber(plan.length)} ລາຍການ (ລວມຂໍ້ມູນທີ່ກ່ຽວຂ້ອງ)`
              : "ຂໍ້ມູນໄດ້ຖືກລຶບແລ້ວ",
        });
      } catch {
        // apiDelete already showed an error toast and refetched.
      }
    },
    [activeTab, data, apiDelete, apiUpdate, toast],
  );

  const handleSave = useCallback(async () => {
    /* Build the to-persist record + validate per active tab. */
    let record: any = null;
    let listKey: keyof OrgData;

    if (activeTab === "ministry") {
      // ລະຫັດ ບໍ່ບັງຄັບອີກຕໍ່ໄປ — ສ້າງໃຫ້ອັດຕະໂນມັດຖ້າວ່າງ
      if (!formMinistry.nameLao) {
        toast({
          title: "ກະລຸນາປ້ອນຂໍ້ມູນ",
          description: "ຊື່ ຈຳເປັນ",
          variant: "error",
        });
        return;
      }
      record = {
        nameLao: formMinistry.nameLao!,
        nameEn: formMinistry.nameEn || "",
        code: formMinistry.code || "",
        status: formMinistry.status || "active",
      };
      listKey = "ministries";
    } else if (activeTab === "department") {
      if (!formDepartment.nameLao || !formDepartment.ministryId) {
        toast({
          title: "ກະລຸນາປ້ອນຂໍ້ມູນ",
          description: "ຊື່ ແລະ ກະຊວງ ຈຳເປັນ",
          variant: "error",
        });
        return;
      }
      record = {
        ministryId: formDepartment.ministryId!,
        nameLao: formDepartment.nameLao!,
        nameEn: formDepartment.nameEn || "",
        code: formDepartment.code || "",
        status: formDepartment.status || "active",
      };
      listKey = "departments";
    } else if (activeTab === "division") {
      if (!formDivision.nameLao || !formDivision.departmentId) {
        toast({
          title: "ກະລຸນາປ້ອນຂໍ້ມູນ",
          description: "ຊື່ ແລະ ກົມ ຈຳເປັນ",
          variant: "error",
        });
        return;
      }
      record = {
        departmentId: formDivision.departmentId!,
        nameLao: formDivision.nameLao!,
        nameEn: formDivision.nameEn || "",
        code: formDivision.code || "",
        status: formDivision.status || "active",
      };
      listKey = "divisions";
    } else if (activeTab === "section") {
      if (!formSection.nameLao || !formSection.divisionId) {
        toast({
          title: "ກະລຸນາປ້ອນຂໍ້ມູນ",
          description: "ຊື່ ແລະ ພະແນກ ຈຳເປັນ",
          variant: "error",
        });
        return;
      }
      record = {
        divisionId: formSection.divisionId!,
        nameLao: formSection.nameLao!,
        nameEn: formSection.nameEn || "",
        code: formSection.code || "",
        status: formSection.status || "active",
      };
      listKey = "sections";
    } else if (activeTab === "position") {
      if (
        !formPosition.nameLao ||
        !formPosition.orgScope ||
        !formPosition.orgUnitId
      ) {
        toast({
          title: "ກະລຸນາປ້ອນຂໍ້ມູນ",
          description: "ຊື່, ຂັ້ນອົງກອນ ແລະ ຫົວໜ່ວຍ ຈຳເປັນ",
          variant: "error",
        });
        return;
      }
      record = {
        nameLao: formPosition.nameLao!,
        nameEn: formPosition.nameEn || "",
        orgScope: formPosition.orgScope,
        orgUnitId: formPosition.orgUnitId,
        status: formPosition.status || "active",
      };
      listKey = "positions";
    } else {
      // staff
      if (
        !formStaff.firstName ||
        !formStaff.lastName ||
        !formStaff.departmentId
      ) {
        toast({
          title: "ກະລຸນາປ້ອນຂໍ້ມູນ",
          description: "ຊື່, ນາມສະກຸນ ແລະ ກົມ ຈຳເປັນ",
          variant: "error",
        });
        return;
      }
      record = {
        firstName: formStaff.firstName!,
        lastName: formStaff.lastName!,
        firstNameEn: formStaff.firstNameEn || "",
        lastNameEn: formStaff.lastNameEn || "",
        email: formStaff.email || "",
        phone: formStaff.phone || "",
        positionId: formStaff.positionId || "",
        departmentId: formStaff.departmentId!,
        divisionId: formStaff.divisionId || "",
        sectionId: formStaff.sectionId || "",
        nameLao: `${formStaff.firstName} ${formStaff.lastName}`,
        nameEn: `${formStaff.firstNameEn || ""} ${formStaff.lastNameEn || ""}`.trim(),
        status: formStaff.status || "active",
      };
      listKey = "staff";
    }

    if (editingId) {
      // Optimistic local edit.
      setData((prev) => ({
        ...prev,
        [listKey]: (prev[listKey] as any[]).map((row) =>
          row.id === editingId ? { ...row, ...record } : row,
        ),
      }));
      resetForm();
      try {
        await apiUpdate(activeTab, editingId, record);
        toast({
          variant: "success",
          title: "ແກ້ໄຂສຳເລັດ",
          description: "ຂໍ້ມູນໄດ້ຖືກບັນທຶກລົງ Database ແລ້ວ",
        });
        playNotificationSound();
      } catch {
        /* apiUpdate already toasted + refetched */
      }
    } else {
      const newId = generateId();
      const created = { id: newId, ...record };
      // Optimistic local insert.
      setData((prev) => ({
        ...prev,
        [listKey]: [...(prev[listKey] as any[]), created],
      }));
      resetForm();
      try {
        await apiCreate(activeTab, created);
        toast({
          variant: "success",
          title: "ເພີ່ມສຳເລັດ",
          description: "ຂໍ້ມູນໄດ້ຖືກບັນທຶກລົງ Database ແລ້ວ",
        });
        playNotificationSound();
      } catch {
        /* apiCreate already toasted + refetched */
      }
    }
  }, [
    activeTab,
    editingId,
    formMinistry,
    formDepartment,
    formDivision,
    formSection,
    formPosition,
    formStaff,
    toast,
    resetForm,
    apiCreate,
    apiUpdate,
  ]);

  const filteredMinistries = useMemo(
    () =>
      data.ministries.filter(
        (m) =>
          m.nameLao.includes(search) ||
          normalizeSearchText(m.nameEn).includes(normalizeSearchText(search)) ||
          normalizeSearchText(m.code).includes(normalizeSearchText(search)),
      ),
    [data.ministries, search],
  );

  const filteredDepartments = useMemo(
    () =>
      data.departments.filter(
        (d) =>
          d.nameLao.includes(search) ||
          normalizeSearchText(d.nameEn).includes(normalizeSearchText(search)) ||
          normalizeSearchText(d.code).includes(normalizeSearchText(search)),
      ),
    [data.departments, search],
  );

  const filteredDivisions = useMemo(
    () =>
      data.divisions.filter(
        (d) =>
          d.nameLao.includes(search) ||
          normalizeSearchText(d.nameEn).includes(normalizeSearchText(search)) ||
          normalizeSearchText(d.code).includes(normalizeSearchText(search)),
      ),
    [data.divisions, search],
  );

  const filteredSections = useMemo(
    () =>
      data.sections.filter(
        (s) =>
          s.nameLao.includes(search) ||
          normalizeSearchText(s.nameEn).includes(normalizeSearchText(search)) ||
          normalizeSearchText(s.code).includes(normalizeSearchText(search)),
      ),
    [data.sections, search],
  );

  const filteredPositions = useMemo(
    () =>
      data.positions.filter(
        (p) =>
          p.nameLao.includes(search) ||
          normalizeSearchText(p.nameEn).includes(normalizeSearchText(search)),
      ),
    [data.positions, search],
  );

  const filteredStaff = useMemo(
    () =>
      data.staff.filter(
        (s) =>
          (s.firstName || "").includes(search) ||
          (s.lastName || "").includes(search) ||
          normalizeSearchText((s.firstNameEn || "")).includes(normalizeSearchText(search)) ||
          normalizeSearchText((s.lastNameEn || "")).includes(normalizeSearchText(search)) ||
          normalizeSearchText((s.email || "")).includes(normalizeSearchText(search)),
      ),
    [data.staff, search],
  );

  /* Pagination — mirror the company-management table footer (10/page).
     A single footer at the bottom of the container drives whichever tab
     is active, since only one tab renders at a time. */
  const ITEMS_PER_PAGE = 10;
  const [currentPage, setCurrentPage] = useState(1);

  // Reset to page 1 whenever the active tab or search changes so the user
  // doesn't end up on an empty page after switching context.
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, search]);

  const activeFilteredCount = useMemo(() => {
    if (activeTab === "ministry") return filteredMinistries.length;
    if (activeTab === "department") return filteredDepartments.length;
    if (activeTab === "division") return filteredDivisions.length;
    if (activeTab === "section") return filteredSections.length;
    if (activeTab === "position") return filteredPositions.length;
    return filteredStaff.length;
  }, [
    activeTab,
    filteredMinistries.length,
    filteredDepartments.length,
    filteredDivisions.length,
    filteredSections.length,
    filteredPositions.length,
    filteredStaff.length,
  ]);

  const totalPages = Math.max(1, Math.ceil(activeFilteredCount / ITEMS_PER_PAGE));

  // Clamp currentPage if data size shrinks beneath it (e.g. after delete).
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const handlePageChange = useCallback(
    (page: number) => {
      if (page >= 1 && page <= totalPages) setCurrentPage(page);
    },
    [totalPages],
  );

  const sliceForPage = useCallback(
    <T,>(arr: T[]): T[] =>
      arr.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE),
    [currentPage],
  );

  const pageOffset = (currentPage - 1) * ITEMS_PER_PAGE;

  const pageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      for (
        let i = Math.max(2, currentPage - 1);
        i <= Math.min(totalPages - 1, currentPage + 1);
        i++
      ) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, currentPage]);

  const departmentsForMinistry = useCallback(
    (ministryId: string) =>
      data.departments.filter((d) => d.ministryId === ministryId),
    [data.departments],
  );

  const divisionsForDepartment = useCallback(
    (departmentId: string) =>
      data.divisions.filter((d) => d.departmentId === departmentId),
    [data.divisions],
  );

  const sectionsForDivision = useCallback(
    (divisionId: string) =>
      data.sections.filter((s) => s.divisionId === divisionId),
    [data.sections],
  );

  const inputClass =
    "w-full px-3 py-2.5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[14px] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] transition-all";
  const labelClass =
    "block text-[13px] font-medium text-[#334155] dark:text-[#94a3b8] mb-1.5 ";
  const selectClass =
    "w-full px-3 py-2.5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[14px] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] transition-all appearance-none";

  const renderForm = () => {
    if (activeTab === "ministry") {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>ຊື່ (ລາວ) *</label>
            <input
              data-testid="input-ministry-name-lao"
              className={inputClass}
              value={formMinistry.nameLao || ""}
              onChange={(e) =>
                setFormMinistry((p) => ({ ...p, nameLao: e.target.value }))
              }
              placeholder="ປ້ອນຊື່ກະຊວງ"
            />
          </div>
          <div>
            <label className={labelClass}>Name (English)</label>
            <input
              data-testid="input-ministry-name-en"
              className={inputClass}
              value={formMinistry.nameEn || ""}
              onChange={(e) =>
                setFormMinistry((p) => ({ ...p, nameEn: e.target.value }))
              }
              placeholder="Enter ministry name"
            />
          </div>
          <div>
            <label className={labelClass}>ລະຫັດ</label>
            <input
              data-testid="input-ministry-code"
              className={inputClass}
              value={formMinistry.code || ""}
              onChange={(e) =>
                setFormMinistry((p) => ({
                  ...p,
                  code: e.target.value.toUpperCase(),
                }))
              }
              placeholder="MOF"
            />
          </div>
          {editingId && (
            <div>
              <label className={labelClass}>ສະຖານະ</label>
              <SearchableDropdown
                data-testid="select-ministry-status"
                value={formMinistry.status || "active"}
                onChange={(val) =>
                  setFormMinistry((p) => ({
                    ...p,
                    status: val as "active" | "inactive",
                  }))
                }
                options={[
                  { value: "active", label: "ເປີດນຳໃຊ້" },
                  { value: "inactive", label: "ປິດນຳໃຊ້" },
                ]}
              />
            </div>
          )}
        </div>
      );
    }

    if (activeTab === "department") {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>ກະຊວງ *</label>
            <SearchableDropdown
              data-testid="select-department-ministry"
              value={formDepartment.ministryId || ""}
              onChange={(val) =>
                setFormDepartment((p) => ({ ...p, ministryId: val }))
              }
              placeholder="-- ເລືອກກະຊວງ --"
              options={data.ministries
                .filter((m) => m.status === "active")
                .map((m) => ({
                  value: m.id,
                  label: m.nameLao,
                }))}
            />
          </div>
          <div>
            <label className={labelClass}>ຊື່ (ລາວ) *</label>
            <input
              data-testid="input-department-name-lao"
              className={inputClass}
              value={formDepartment.nameLao || ""}
              onChange={(e) =>
                setFormDepartment((p) => ({ ...p, nameLao: e.target.value }))
              }
              placeholder="ປ້ອນຊື່ກົມ"
            />
          </div>
          <div>
            <label className={labelClass}>Name (English)</label>
            <input
              data-testid="input-department-name-en"
              className={inputClass}
              value={formDepartment.nameEn || ""}
              onChange={(e) =>
                setFormDepartment((p) => ({ ...p, nameEn: e.target.value }))
              }
              placeholder="Enter department name"
            />
          </div>
          <div>
            <label className={labelClass}>ລະຫັດ</label>
            <input
              data-testid="input-department-code"
              className={inputClass}
              value={formDepartment.code || ""}
              onChange={(e) =>
                setFormDepartment((p) => ({
                  ...p,
                  code: e.target.value.toUpperCase(),
                }))
              }
              placeholder="TAX"
            />
          </div>
          {editingId && (
            <div>
              <label className={labelClass}>ສະຖານະ</label>
              <SearchableDropdown
                data-testid="select-department-status"
                value={formDepartment.status || "active"}
                onChange={(val) =>
                  setFormDepartment((p) => ({
                    ...p,
                    status: val as "active" | "inactive",
                  }))
                }
                options={[
                  { value: "active", label: "ເປີດນຳໃຊ້" },
                  { value: "inactive", label: "ປິດນຳໃຊ້" },
                ]}
              />
            </div>
          )}
        </div>
      );
    }

    if (activeTab === "division") {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>ກົມ *</label>
            <SearchableDropdown
              data-testid="select-division-department"
              value={formDivision.departmentId || ""}
              onChange={(val) =>
                setFormDivision((p) => ({ ...p, departmentId: val }))
              }
              placeholder="-- ເລືອກກົມ --"
              options={data.departments
                .filter((d) => d.status === "active")
                .map((d) => ({
                  value: d.id,
                  label: `${d.nameLao} (${getMinistryName(d.ministryId)})`,
                }))}
            />
          </div>
          <div>
            <label className={labelClass}>ຊື່ (ລາວ) *</label>
            <input
              data-testid="input-division-name-lao"
              className={inputClass}
              value={formDivision.nameLao || ""}
              onChange={(e) =>
                setFormDivision((p) => ({ ...p, nameLao: e.target.value }))
              }
              placeholder="ປ້ອນຊື່ພະແນກ"
            />
          </div>
          <div>
            <label className={labelClass}>Name (English)</label>
            <input
              data-testid="input-division-name-en"
              className={inputClass}
              value={formDivision.nameEn || ""}
              onChange={(e) =>
                setFormDivision((p) => ({ ...p, nameEn: e.target.value }))
              }
              placeholder="Enter division name"
            />
          </div>
          <div>
            <label className={labelClass}>ລະຫັດ</label>
            <input
              data-testid="input-division-code"
              className={inputClass}
              value={formDivision.code || ""}
              onChange={(e) =>
                setFormDivision((p) => ({
                  ...p,
                  code: e.target.value.toUpperCase(),
                }))
              }
              placeholder="RMD"
            />
          </div>
          {editingId && (
            <div>
              <label className={labelClass}>ສະຖານະ</label>
              <SearchableDropdown
                data-testid="select-division-status"
                value={formDivision.status || "active"}
                onChange={(val) =>
                  setFormDivision((p) => ({
                    ...p,
                    status: val as "active" | "inactive",
                  }))
                }
                options={[
                  { value: "active", label: "ເປີດນຳໃຊ້" },
                  { value: "inactive", label: "ປິດນຳໃຊ້" },
                ]}
              />
            </div>
          )}
        </div>
      );
    }

    if (activeTab === "section") {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>ພະແນກ *</label>
            <SearchableDropdown
              data-testid="select-section-division"
              value={formSection.divisionId || ""}
              onChange={(val) =>
                setFormSection((p) => ({ ...p, divisionId: val }))
              }
              placeholder="-- ເລືອກພະແນກ --"
              options={data.divisions
                .filter((d) => d.status === "active")
                .map((d) => ({
                  value: d.id,
                  label: `${d.nameLao} (${getDepartmentName(d.departmentId)})`,
                }))}
            />
          </div>
          <div>
            <label className={labelClass}>ຊື່ (ລາວ) *</label>
            <input
              data-testid="input-section-name-lao"
              className={inputClass}
              value={formSection.nameLao || ""}
              onChange={(e) =>
                setFormSection((p) => ({ ...p, nameLao: e.target.value }))
              }
              placeholder="ປ້ອນຊື່ພາກສ່ວນ"
            />
          </div>
          <div>
            <label className={labelClass}>Name (English)</label>
            <input
              data-testid="input-section-name-en"
              className={inputClass}
              value={formSection.nameEn || ""}
              onChange={(e) =>
                setFormSection((p) => ({ ...p, nameEn: e.target.value }))
              }
              placeholder="Enter section name"
            />
          </div>
          <div>
            <label className={labelClass}>ລະຫັດ</label>
            <input
              data-testid="input-section-code"
              className={inputClass}
              value={formSection.code || ""}
              onChange={(e) =>
                setFormSection((p) => ({
                  ...p,
                  code: e.target.value.toUpperCase(),
                }))
              }
              placeholder="ANL"
            />
          </div>
          {editingId && (
            <div>
              <label className={labelClass}>ສະຖານະ</label>
              <SearchableDropdown
                data-testid="select-section-status"
                value={formSection.status || "active"}
                onChange={(val) =>
                  setFormSection((p) => ({
                    ...p,
                    status: val as "active" | "inactive",
                  }))
                }
                options={[
                  { value: "active", label: "ເປີດນຳໃຊ້" },
                  { value: "inactive", label: "ປິດນຳໃຊ້" },
                ]}
              />
            </div>
          )}
        </div>
      );
    }

    if (activeTab === "position") {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>ຊື່ (ລາວ) *</label>
            <input
              data-testid="input-position-name-lao"
              className={inputClass}
              value={formPosition.nameLao || ""}
              onChange={(e) =>
                setFormPosition((p) => ({ ...p, nameLao: e.target.value }))
              }
              placeholder="ປ້ອນຊື່ຕຳແໜ່ງ"
            />
          </div>
          <div>
            <label className={labelClass}>Name (English)</label>
            <input
              data-testid="input-position-name-en"
              className={inputClass}
              value={formPosition.nameEn || ""}
              onChange={(e) =>
                setFormPosition((p) => ({ ...p, nameEn: e.target.value }))
              }
              placeholder="Enter position name"
            />
          </div>
          {/* Org-tier selector: marks the position as Ministry /
              Department / Division / Section level so the staff form
              can show the tier badge when this position is picked. */}
          <div>
            <label className={labelClass}>ຂັ້ນອົງກອນ *</label>
            <SearchableDropdown
              data-testid="select-position-org-scope"
              value={formPosition.orgScope || ""}
              onChange={(val) =>
                setFormPosition((p) => ({
                  ...p,
                  orgScope: (val || undefined) as PositionOrgScope | undefined,
                  // Reset the specific unit selection whenever the tier
                  // changes — the previous unit is from a different tier
                  // and would no longer be valid.
                  orgUnitId: undefined,
                }))
              }
              options={[
                { value: "ministry", label: "ຂັ້ນອົງກອນ 1: ກະຊວງ" },
                { value: "department", label: "ຂັ້ນອົງກອນ 2: ກົມ" },
                { value: "division", label: "ຂັ້ນອົງກອນ 3: ພະແນກ" },
                { value: "section", label: "ຂັ້ນອົງກອນ 4: ພາກສ່ວນ" },
              ]}
            />
          </div>
          {/* Dependent unit selector — shown only after a tier is picked.
              Lists the actual ministries / departments / divisions /
              sections so the position is anchored to one node. */}
          {formPosition.orgScope && (
            <div>
              <label className={labelClass}>
                {formPosition.orgScope === "ministry"
                  ? "ກະຊວງ *"
                  : formPosition.orgScope === "department"
                    ? "ກົມ *"
                    : formPosition.orgScope === "division"
                      ? "ພະແນກ *"
                      : "ພາກສ່ວນ *"}
              </label>
              <SearchableDropdown
                data-testid="select-position-org-unit"
                value={formPosition.orgUnitId || ""}
                onChange={(val) =>
                  setFormPosition((p) => ({
                    ...p,
                    orgUnitId: val || undefined,
                  }))
                }
                placeholder={
                  formPosition.orgScope === "ministry"
                    ? "-- ເລືອກກະຊວງ --"
                    : formPosition.orgScope === "department"
                      ? "-- ເລືອກກົມ --"
                      : formPosition.orgScope === "division"
                        ? "-- ເລືອກພະແນກ --"
                        : "-- ເລືອກພາກສ່ວນ --"
                }
                options={(() => {
                  if (formPosition.orgScope === "ministry") {
                    return data.ministries.map((m) => ({
                      value: m.id,
                      label: m.nameLao,
                    }));
                  }
                  if (formPosition.orgScope === "department") {
                    return data.departments.map((d) => {
                      const min = data.ministries.find(
                        (m) => m.id === d.ministryId,
                      );
                      return {
                        value: d.id,
                        label: min ? `${d.nameLao} · ${min.nameLao}` : d.nameLao,
                      };
                    });
                  }
                  if (formPosition.orgScope === "division") {
                    return data.divisions.map((dv) => {
                      const dep = data.departments.find(
                        (d) => d.id === dv.departmentId,
                      );
                      return {
                        value: dv.id,
                        label: dep
                          ? `${dv.nameLao} · ${dep.nameLao}`
                          : dv.nameLao,
                      };
                    });
                  }
                  // section
                  return data.sections.map((s) => {
                    const div = data.divisions.find(
                      (d) => d.id === s.divisionId,
                    );
                    return {
                      value: s.id,
                      label: div ? `${s.nameLao} · ${div.nameLao}` : s.nameLao,
                    };
                  });
                })()}
              />
            </div>
          )}
          {editingId && (
            <div>
              <label className={labelClass}>ສະຖານະ</label>
              <SearchableDropdown
                data-testid="select-position-status"
                value={formPosition.status || "active"}
                onChange={(val) =>
                  setFormPosition((p) => ({
                    ...p,
                    status: val as "active" | "inactive",
                  }))
                }
                options={[
                  { value: "active", label: "ເປີດນຳໃຊ້" },
                  { value: "inactive", label: "ປິດນຳໃຊ້" },
                ]}
              />
            </div>
          )}
        </div>
      );
    }

    if (activeTab === "staff") {
      const selectedDeptDivisions = formStaff.departmentId
        ? divisionsForDepartment(formStaff.departmentId)
        : [];
      const selectedDivSections = formStaff.divisionId
        ? sectionsForDivision(formStaff.divisionId)
        : [];
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>ຊື່ (ລາວ) *</label>
            <input
              data-testid="input-staff-first-name"
              className={inputClass}
              value={formStaff.firstName || ""}
              onChange={(e) =>
                setFormStaff((p) => ({ ...p, firstName: e.target.value }))
              }
              placeholder="ສົມພອນ"
            />
          </div>
          <div>
            <label className={labelClass}>ນາມສະກຸນ (ລາວ) *</label>
            <input
              data-testid="input-staff-last-name"
              className={inputClass}
              value={formStaff.lastName || ""}
              onChange={(e) =>
                setFormStaff((p) => ({ ...p, lastName: e.target.value }))
              }
              placeholder="ພົມມະວົງ"
            />
          </div>
          <div>
            <label className={labelClass}>First Name (English)</label>
            <input
              data-testid="input-staff-first-name-en"
              className={inputClass}
              value={formStaff.firstNameEn || ""}
              onChange={(e) =>
                setFormStaff((p) => ({ ...p, firstNameEn: e.target.value }))
              }
              placeholder="Somphone"
            />
          </div>
          <div>
            <label className={labelClass}>Last Name (English)</label>
            <input
              data-testid="input-staff-last-name-en"
              className={inputClass}
              value={formStaff.lastNameEn || ""}
              onChange={(e) =>
                setFormStaff((p) => ({ ...p, lastNameEn: e.target.value }))
              }
              placeholder="Phommavong"
            />
          </div>
          <div>
            <label className={labelClass}>ອີເມວ</label>
            <input
              data-testid="input-staff-email"
              className={inputClass}
              type="email"
              value={formStaff.email || ""}
              onChange={(e) =>
                setFormStaff((p) => ({ ...p, email: e.target.value }))
              }
              placeholder="name@mof.gov.la"
            />
          </div>
          <div>
            <label className={labelClass}>ເບີໂທ</label>
            <input
              data-testid="input-staff-phone"
              className={inputClass}
              value={formStaff.phone || ""}
              onChange={(e) =>
                setFormStaff((p) => ({ ...p, phone: e.target.value }))
              }
              placeholder="020 xxxx xxxx"
            />
          </div>
          <div>
            <label className={labelClass}>ກົມ *</label>
            <SearchableDropdown
              data-testid="select-staff-department"
              value={formStaff.departmentId || ""}
              onChange={(val) =>
                setFormStaff((p) => ({
                  ...p,
                  departmentId: val,
                  divisionId: "",
                  sectionId: "",
                }))
              }
              placeholder="-- ເລືອກກົມ --"
              options={data.departments
                .filter((d) => d.status === "active")
                .map((d) => ({
                  value: d.id,
                  label: d.nameLao,
                }))}
            />
          </div>
          <div>
            <label className={labelClass}>ພະແນກ</label>
            <SearchableDropdown
              data-testid="select-staff-division"
              value={formStaff.divisionId || ""}
              onChange={(val) =>
                setFormStaff((p) => ({ ...p, divisionId: val, sectionId: "" }))
              }
              placeholder="-- ເລືອກພະແນກ --"
              options={selectedDeptDivisions.map((d) => ({
                value: d.id,
                label: d.nameLao,
              }))}
            />
          </div>
          <div>
            <label className={labelClass}>ພາກສ່ວນ</label>
            <SearchableDropdown
              data-testid="select-staff-section"
              value={formStaff.sectionId || ""}
              onChange={(val) =>
                setFormStaff((p) => ({ ...p, sectionId: val }))
              }
              placeholder="-- ເລືອກພາກສ່ວນ --"
              options={selectedDivSections.map((s) => ({
                value: s.id,
                label: s.nameLao,
              }))}
            />
          </div>
          <div>
            <label className={labelClass}>ຕຳແໜ່ງ</label>
            <SearchableDropdown
              data-testid="select-staff-position"
              value={formStaff.positionId || ""}
              onChange={(val) =>
                setFormStaff((p) => ({ ...p, positionId: val }))
              }
              placeholder="-- ເລືອກຕຳແໜ່ງ --"
              options={data.positions
                .filter((p) => p.status === "active")
                .sort(
                  (a, b) =>
                    positionTierRank(a.orgScope) -
                    positionTierRank(b.orgScope),
                )
                .map((p) => {
                  // Surface the org tier alongside the name so the
                  // staff creator immediately sees what level the
                  // position belongs to. e.g. "ລັດຖະມົນຕີ · ກະຊວງ".
                  const scopeLabel = p.orgScope
                    ? p.orgScope === "ministry"
                      ? "ກະຊວງ"
                      : p.orgScope === "department"
                        ? "ກົມ"
                        : p.orgScope === "division"
                          ? "ພະແນກ"
                          : "ພາກສ່ວນ"
                    : "";
                  return {
                    value: p.id,
                    label: scopeLabel
                      ? `${p.nameLao} · ${scopeLabel}`
                      : p.nameLao,
                  };
                })}
            />
            {/* Read-out under the dropdown: when a position is picked,
                show its org scope as a coloured chip so the user has a
                second visual confirmation of the tier. */}
            {(() => {
              const chosen = data.positions.find(
                (p) => p.id === formStaff.positionId,
              );
              if (!chosen?.orgScope) return null;
              const cls =
                chosen.orgScope === "ministry"
                  ? "bg-[#eef2ff] text-[#4f46e5]"
                  : chosen.orgScope === "department"
                    ? "bg-[#dbeafe] text-[#1d4ed8]"
                    : chosen.orgScope === "division"
                      ? "bg-[#dcfce7] text-[#15803d]"
                      : "bg-[#fef3c7] text-[#a16207]";
              const label =
                chosen.orgScope === "ministry"
                  ? "ກະຊວງ"
                  : chosen.orgScope === "department"
                    ? "ກົມ"
                    : chosen.orgScope === "division"
                      ? "ພະແນກ"
                      : "ພາກສ່ວນ";
              return (
                <Badge className={`mt-1.5 text-[11px] ${cls}`}>
                  ຂັ້ນ: {label}
                </Badge>
              );
            })()}
          </div>
          {editingId && (
            <div>
              <label className={labelClass}>ສະຖານະ</label>
              <SearchableDropdown
                data-testid="select-staff-status"
                value={formStaff.status || "active"}
                onChange={(val) =>
                  setFormStaff((p) => ({
                    ...p,
                    status: val as "active" | "inactive",
                  }))
                }
                options={[
                  { value: "active", label: "ເປີດນຳໃຊ້" },
                  { value: "inactive", label: "ປິດນຳໃຊ້" },
                ]}
              />
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  const tabLabel = tabs.find((t) => t.key === activeTab)?.label || "";

  const renderTable = () => {
    if (activeTab === "ministry") {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] ">
            <thead>
              <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  #
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ຊື່ (ລາວ)
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                  Name (EN)
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ລະຫັດ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                  ກົມ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ສະຖານະ
                </th>
                <th className="text-right py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ຈັດການ
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredMinistries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-[#94a3b8]">
                    ບໍ່ພົບຂໍ້ມູນ
                  </td>
                </tr>
              ) : (
                sliceForPage(filteredMinistries).map((m, i) => (
                  <tr
                    key={m.id}
                    data-testid={`row-ministry-${m.id}`}
                    className="border-b border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8fafc] dark:hover:bg-[#1a1d2e] transition-colors"
                  >
                    <td className="py-3 px-4 text-[#64748b]">{pageOffset + i + 1}</td>
                    <td className="py-3 px-4 font-medium text-[#1e293b] dark:text-[#e2e8f0]">
                      {m.nameLao}
                    </td>
                    <td className="py-3 px-4 text-[#64748b] hidden sm:table-cell">
                      {m.nameEn}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="outline" className="text-[11px]">
                        {m.code}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-[#64748b] hidden sm:table-cell">
                      {formatNumber(departmentsForMinistry(m.id).length)}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        className={`text-[11px] ${m.status === "active" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400"}`}
                      >
                        {m.status === "active" ? "ເປີດ" : "ປິດ"}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          data-testid={`btn-view-staff-ministry-${m.id}`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-[#0ea5e9]/10"
                          title="ເບິ່ງພະນັກງານໃນກະຊວງນີ້"
                          onClick={() =>
                            navigate(
                              `/staff-management?ministry=${encodeURIComponent(m.id)}`,
                            )
                          }
                        >
                          <UsersIcon className="w-4 h-4 text-[#0ea5e9]" />
                        </Button>
                        <Button
                          data-testid={`btn-edit-ministry-${m.id}`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-[#4f46e5]/10"
                          onClick={() => handleEdit(m.id)}
                        >
                          <PencilIcon className="w-4 h-4 text-[#4f46e5]" />
                        </Button>
                        {deleteConfirmId === m.id ? (
                          <div className="flex gap-1">
                            <Button
                              data-testid={`btn-confirm-delete-${m.id}`}
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                              onClick={() => handleDelete(m.id)}
                            >
                              <CheckIcon className="w-4 h-4 text-red-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg"
                              onClick={() => setDeleteConfirmId(null)}
                            >
                              <XIcon className="w-4 h-4" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            data-testid={`btn-delete-ministry-${m.id}`}
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                            onClick={() => setDeleteConfirmId(m.id)}
                          >
                            <Trash2Icon className="w-4 h-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      );
    }

    if (activeTab === "department") {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] ">
            <thead>
              <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  #
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ຊື່ (ລາວ)
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                  Name (EN)
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ລະຫັດ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                  ກະຊວງ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ສະຖານະ
                </th>
                <th className="text-right py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ຈັດການ
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredDepartments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-[#94a3b8]">
                    ບໍ່ພົບຂໍ້ມູນ
                  </td>
                </tr>
              ) : (
                sliceForPage(filteredDepartments).map((d, i) => (
                  <tr
                    key={d.id}
                    data-testid={`row-department-${d.id}`}
                    className="border-b border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8fafc] dark:hover:bg-[#1a1d2e] transition-colors"
                  >
                    <td className="py-3 px-4 text-[#64748b]">{pageOffset + i + 1}</td>
                    <td className="py-3 px-4 font-medium text-[#1e293b] dark:text-[#e2e8f0]">
                      {d.nameLao}
                    </td>
                    <td className="py-3 px-4 text-[#64748b] hidden sm:table-cell">
                      {d.nameEn}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="outline" className="text-[11px]">
                        {d.code}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-[#64748b] hidden sm:table-cell">
                      {getMinistryName(d.ministryId)}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        className={`text-[11px] ${d.status === "active" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400"}`}
                      >
                        {d.status === "active" ? "ເປີດ" : "ປິດ"}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          data-testid={`btn-view-staff-department-${d.id}`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-[#0ea5e9]/10"
                          title="ເບິ່ງພະນັກງານໃນກົມນີ້"
                          onClick={() =>
                            navigate(
                              `/staff-management?department=${encodeURIComponent(d.id)}`,
                            )
                          }
                        >
                          <UsersIcon className="w-4 h-4 text-[#0ea5e9]" />
                        </Button>
                        <Button
                          data-testid={`btn-edit-department-${d.id}`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-[#4f46e5]/10"
                          onClick={() => handleEdit(d.id)}
                        >
                          <PencilIcon className="w-4 h-4 text-[#4f46e5]" />
                        </Button>
                        {deleteConfirmId === d.id ? (
                          <div className="flex gap-1">
                            <Button
                              data-testid={`btn-confirm-delete-${d.id}`}
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                              onClick={() => handleDelete(d.id)}
                            >
                              <CheckIcon className="w-4 h-4 text-red-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg"
                              onClick={() => setDeleteConfirmId(null)}
                            >
                              <XIcon className="w-4 h-4" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            data-testid={`btn-delete-department-${d.id}`}
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                            onClick={() => setDeleteConfirmId(d.id)}
                          >
                            <Trash2Icon className="w-4 h-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      );
    }

    if (activeTab === "division") {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] ">
            <thead>
              <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  #
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ຊື່ (ລາວ)
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                  Name (EN)
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ລະຫັດ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                  ກົມ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ສະຖານະ
                </th>
                <th className="text-right py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ຈັດການ
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredDivisions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-[#94a3b8]">
                    ບໍ່ພົບຂໍ້ມູນ
                  </td>
                </tr>
              ) : (
                sliceForPage(filteredDivisions).map((d, i) => (
                  <tr
                    key={d.id}
                    data-testid={`row-division-${d.id}`}
                    className="border-b border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8fafc] dark:hover:bg-[#1a1d2e] transition-colors"
                  >
                    <td className="py-3 px-4 text-[#64748b]">{pageOffset + i + 1}</td>
                    <td className="py-3 px-4 font-medium text-[#1e293b] dark:text-[#e2e8f0]">
                      {d.nameLao}
                    </td>
                    <td className="py-3 px-4 text-[#64748b] hidden sm:table-cell">
                      {d.nameEn}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="outline" className="text-[11px]">
                        {d.code}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-[#64748b] hidden sm:table-cell">
                      {getDepartmentName(d.departmentId)}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        className={`text-[11px] ${d.status === "active" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400"}`}
                      >
                        {d.status === "active" ? "ເປີດ" : "ປິດ"}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          data-testid={`btn-view-staff-division-${d.id}`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-[#0ea5e9]/10"
                          title="ເບິ່ງພະນັກງານໃນພະແນກນີ້"
                          onClick={() =>
                            navigate(
                              `/staff-management?division=${encodeURIComponent(d.id)}`,
                            )
                          }
                        >
                          <UsersIcon className="w-4 h-4 text-[#0ea5e9]" />
                        </Button>
                        <Button
                          data-testid={`btn-edit-division-${d.id}`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-[#4f46e5]/10"
                          onClick={() => handleEdit(d.id)}
                        >
                          <PencilIcon className="w-4 h-4 text-[#4f46e5]" />
                        </Button>
                        {deleteConfirmId === d.id ? (
                          <div className="flex gap-1">
                            <Button
                              data-testid={`btn-confirm-delete-${d.id}`}
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                              onClick={() => handleDelete(d.id)}
                            >
                              <CheckIcon className="w-4 h-4 text-red-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg"
                              onClick={() => setDeleteConfirmId(null)}
                            >
                              <XIcon className="w-4 h-4" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            data-testid={`btn-delete-division-${d.id}`}
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                            onClick={() => setDeleteConfirmId(d.id)}
                          >
                            <Trash2Icon className="w-4 h-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      );
    }

    if (activeTab === "section") {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] ">
            <thead>
              <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  #
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ຊື່ (ລາວ)
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                  Name (EN)
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ລະຫັດ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                  ພະແນກ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ສະຖານະ
                </th>
                <th className="text-right py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ຈັດການ
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredSections.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-[#94a3b8]">
                    ບໍ່ພົບຂໍ້ມູນ
                  </td>
                </tr>
              ) : (
                sliceForPage(filteredSections).map((s, i) => (
                  <tr
                    key={s.id}
                    data-testid={`row-section-${s.id}`}
                    className="border-b border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8fafc] dark:hover:bg-[#1a1d2e] transition-colors"
                  >
                    <td className="py-3 px-4 text-[#64748b]">{pageOffset + i + 1}</td>
                    <td className="py-3 px-4 font-medium text-[#1e293b] dark:text-[#e2e8f0]">
                      {s.nameLao}
                    </td>
                    <td className="py-3 px-4 text-[#64748b] hidden sm:table-cell">
                      {s.nameEn}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant="outline" className="text-[11px]">
                        {s.code}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-[#64748b] hidden sm:table-cell">
                      {getDivisionName(s.divisionId)}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        className={`text-[11px] ${s.status === "active" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400"}`}
                      >
                        {s.status === "active" ? "ເປີດ" : "ປິດ"}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          data-testid={`btn-edit-section-${s.id}`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-[#4f46e5]/10"
                          onClick={() => handleEdit(s.id)}
                        >
                          <PencilIcon className="w-4 h-4 text-[#4f46e5]" />
                        </Button>
                        {deleteConfirmId === s.id ? (
                          <div className="flex gap-1">
                            <Button
                              data-testid={`btn-confirm-delete-${s.id}`}
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                              onClick={() => handleDelete(s.id)}
                            >
                              <CheckIcon className="w-4 h-4 text-red-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg"
                              onClick={() => setDeleteConfirmId(null)}
                            >
                              <XIcon className="w-4 h-4" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            data-testid={`btn-delete-section-${s.id}`}
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                            onClick={() => setDeleteConfirmId(s.id)}
                          >
                            <Trash2Icon className="w-4 h-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      );
    }

    if (activeTab === "position") {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] ">
            <thead>
              <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  #
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ຊື່ (ລາວ)
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                  Name (EN)
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden md:table-cell">
                  ຂັ້ນອົງກອນ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ສະຖານະ
                </th>
                <th className="text-right py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ຈັດການ
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredPositions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-[#94a3b8]">
                    ບໍ່ພົບຂໍ້ມູນ
                  </td>
                </tr>
              ) : (
                sliceForPage(
                  filteredPositions
                    .slice()
                    .sort(
                      (a, b) =>
                        positionTierRank(a.orgScope) -
                        positionTierRank(b.orgScope),
                    ),
                ).map((p, i) => (
                    <tr
                      key={p.id}
                      data-testid={`row-position-${p.id}`}
                      className="border-b border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8fafc] dark:hover:bg-[#1a1d2e] transition-colors"
                    >
                      <td className="py-3 px-4 text-[#64748b]">{pageOffset + i + 1}</td>
                      <td className="py-3 px-4 font-medium text-[#1e293b] dark:text-[#e2e8f0]">
                        {p.nameLao}
                      </td>
                      <td className="py-3 px-4 text-[#64748b] hidden sm:table-cell">
                        {p.nameEn}
                      </td>
                      <td className="py-3 px-4 hidden md:table-cell">
                        {p.orgScope ? (
                          <div className="flex flex-col gap-0.5">
                            <Badge
                              className={`text-[11px] w-fit ${
                                p.orgScope === "ministry"
                                  ? "bg-[#eef2ff] text-[#4f46e5]"
                                  : p.orgScope === "department"
                                    ? "bg-[#dbeafe] text-[#1d4ed8]"
                                    : p.orgScope === "division"
                                      ? "bg-[#dcfce7] text-[#15803d]"
                                      : "bg-[#fef3c7] text-[#a16207]"
                              }`}
                            >
                              {p.orgScope === "ministry"
                                ? "ກະຊວງ"
                                : p.orgScope === "department"
                                  ? "ກົມ"
                                  : p.orgScope === "division"
                                    ? "ພະແນກ"
                                    : "ພາກສ່ວນ"}
                            </Badge>
                            {/* Show the specific unit name underneath the
                                tier badge so the table row makes the
                                anchoring obvious at a glance. */}
                            {p.orgUnitId && (
                              <span className="text-[11px] text-[#475569] truncate max-w-[180px]">
                                {(() => {
                                  if (p.orgScope === "ministry")
                                    return (
                                      data.ministries.find(
                                        (m) => m.id === p.orgUnitId,
                                      )?.nameLao || p.orgUnitId
                                    );
                                  if (p.orgScope === "department")
                                    return (
                                      data.departments.find(
                                        (d) => d.id === p.orgUnitId,
                                      )?.nameLao || p.orgUnitId
                                    );
                                  if (p.orgScope === "division")
                                    return (
                                      data.divisions.find(
                                        (d) => d.id === p.orgUnitId,
                                      )?.nameLao || p.orgUnitId
                                    );
                                  return (
                                    data.sections.find(
                                      (s) => s.id === p.orgUnitId,
                                    )?.nameLao || p.orgUnitId
                                  );
                                })()}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#cbd5e1]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          className={`text-[11px] ${p.status === "active" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400"}`}
                        >
                          {p.status === "active" ? "ເປີດ" : "ປິດ"}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            data-testid={`btn-edit-position-${p.id}`}
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg hover:bg-[#4f46e5]/10"
                            onClick={() => handleEdit(p.id)}
                          >
                            <PencilIcon className="w-4 h-4 text-[#4f46e5]" />
                          </Button>
                          {deleteConfirmId === p.id ? (
                            <div className="flex gap-1">
                              <Button
                                data-testid={`btn-confirm-delete-${p.id}`}
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                                onClick={() => handleDelete(p.id)}
                              >
                                <CheckIcon className="w-4 h-4 text-red-600" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-lg"
                                onClick={() => setDeleteConfirmId(null)}
                              >
                                <XIcon className="w-4 h-4" />
                              </Button>
                            </div>
                          ) : (
                            <Button
                              data-testid={`btn-delete-position-${p.id}`}
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                              onClick={() => setDeleteConfirmId(p.id)}
                            >
                              <Trash2Icon className="w-4 h-4 text-red-500" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      );
    }

    if (activeTab === "staff") {
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] ">
            <thead>
              <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  #
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ຊື່ ແລະ ນາມສະກຸນ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden md:table-cell">
                  ອີເມວ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden sm:table-cell">
                  ຕຳແໜ່ງ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden lg:table-cell">
                  ກົມ
                </th>
                <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ສະຖານະ
                </th>
                <th className="text-right py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                  ຈັດການ
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-[#94a3b8]">
                    ບໍ່ພົບຂໍ້ມູນ
                  </td>
                </tr>
              ) : (
                sliceForPage(filteredStaff).map((s, i) => (
                  <tr
                    key={s.id}
                    data-testid={`row-staff-${s.id}`}
                    className="border-b border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8fafc] dark:hover:bg-[#1a1d2e] transition-colors"
                  >
                    <td className="py-3 px-4 text-[#64748b]">{pageOffset + i + 1}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[#4f46e5]/10 flex items-center justify-center text-[#4f46e5] font-bold text-[12px]">
                          {s.firstName.charAt(0)}
                        </div>
                        <div>
                          <div className="font-medium text-[#1e293b] dark:text-[#e2e8f0]">
                            {s.firstName} {s.lastName}
                          </div>
                          <div className="text-[11px] text-[#94a3b8]">
                            {s.firstNameEn} {s.lastNameEn}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#64748b] hidden md:table-cell">
                      {s.email || "-"}
                    </td>
                    <td className="py-3 px-4 text-[#64748b] hidden sm:table-cell">
                      {getPositionName(s.positionId)}
                    </td>
                    <td className="py-3 px-4 text-[#64748b] hidden lg:table-cell">
                      {getDepartmentName(s.departmentId)}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        className={`text-[11px] ${s.status === "active" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400"}`}
                      >
                        {s.status === "active" ? "ເປີດ" : "ປິດ"}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          data-testid={`btn-edit-staff-${s.id}`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-lg hover:bg-[#4f46e5]/10"
                          onClick={() => handleEdit(s.id)}
                        >
                          <PencilIcon className="w-4 h-4 text-[#4f46e5]" />
                        </Button>
                        {deleteConfirmId === s.id ? (
                          <div className="flex gap-1">
                            <Button
                              data-testid={`btn-confirm-delete-${s.id}`}
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                              onClick={() => handleDelete(s.id)}
                            >
                              <CheckIcon className="w-4 h-4 text-red-600" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-lg"
                              onClick={() => setDeleteConfirmId(null)}
                            >
                              <XIcon className="w-4 h-4" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            data-testid={`btn-delete-staff-${s.id}`}
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                            onClick={() => setDeleteConfirmId(s.id)}
                          >
                            <Trash2Icon className="w-4 h-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      );
    }

    return null;
  };

  const counts = useMemo(
    () => ({
      ministry: data.ministries.length,
      department: data.departments.length,
      division: data.divisions.length,
      section: data.sections.length,
      position: data.positions.length,
      staff: data.staff.length,
    }),
    [data],
  );

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0f1120] pt-[64px] ">
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm bg-[#f8f9fc]/95 dark:bg-[#0f1120]/95 px-4 sm:px-6 py-4">
        {/* Breadcrumb — MTS standard. Inactive crumbs use text-sm /
            text-[#64748b]; active crumb uses text-[#4f46e5] font-medium
            so the hierarchy reads at the same weight as the title
            sibling. Previously this page used text-[12px] which was
            visibly smaller than every other MTS page. */}
        <div className="flex items-center gap-2 text-sm text-[#64748b] mb-2">
          <Link to={adminHomeUrl()} data-testid="link-home">
            <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
              ໜ້າຫຼັກ
            </span>
          </Link>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">ຈັດການອົງກອນ</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1
              className="text-[22px] sm:text-[26px] font-bold text-[#1e293b] dark:text-white leading-tight"
              data-testid="text-page-title"
            >
              ຈັດການອົງກອນ
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5 ">
              ພາບລວມລາຍຮັບ, ອາກອນ, ພາສີ ແລະ ດ່ານກວດສອບ — ຈັດການໂຄງສ້າງອົງກອນ ແລະ
              ພາກສ່ວນທີ່ກ່ຽວຂ້ອງ
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 mt-4 bg-white dark:bg-[#1a1d2e] rounded-xl p-1 border border-[#e2e8f0] dark:border-[#2d3348] overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            const tabCount = counts[tab.key];
            return (
              <button
                key={tab.key}
                data-testid={`tab-${tab.key}`}
                onClick={() => {
                  setActiveTab(tab.key);
                  setSearch("");
                  resetForm();
                  setDeleteConfirmId(null);
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap transition-all ${
                  isActive
                    ? "bg-[#4f46e5] text-white "
                    : "text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#252a3e]"
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${isActive ? "text-white" : "text-[#94a3b8] dark:text-[#64748b]"}`}
                />
                <span>{tab.label}</span>
                <span
                  className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold tabular-nums ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-[#f1f5f9] dark:bg-[#252a3e] text-[#475569] dark:text-[#cbd5e1]"
                  }`}
                >
                  {tabCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="px-4 sm:px-6 py-6">
        {/* The 5 hierarchical tabs use the MTS standard table chrome
            (matches /master-data?tab=activities). The staff tab keeps
            the legacy white-card UI below since it has different
            fields + interactions. */}
        {activeTab === "ministry" && (
          <OrgEntityMasterTab
            tier="ministry"
            entityLao="ກະຊວງ"
            entityEnPlural="ministries"
            codePlaceholder="MIN01"
          />
        )}
        {activeTab === "department" && (
          <OrgEntityMasterTab
            tier="department"
            entityLao="ກົມ"
            entityEnPlural="departments"
            codePlaceholder="DEP01"
          />
        )}
        {activeTab === "division" && (
          <OrgEntityMasterTab
            tier="division"
            entityLao="ພະແນກ"
            entityEnPlural="divisions"
            codePlaceholder="DIV01"
          />
        )}
        {activeTab === "section" && (
          <OrgEntityMasterTab
            tier="section"
            entityLao="ພາກສ່ວນ"
            entityEnPlural="sections"
            codePlaceholder="SEC01"
          />
        )}
        {activeTab === "position" && <OrgPositionMasterTab />}
        {activeTab !== "ministry" &&
          activeTab !== "department" &&
          activeTab !== "division" &&
          activeTab !== "section" &&
          activeTab !== "position" && (
        <div className="bg-white dark:bg-[#161929] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="flex items-center gap-2">
              <h2 className="text-[16px] font-bold text-[#1e293b] dark:text-white">
                {isLo ? `ຈັດການ${tabLabel}` : `Manage ${tabLabel}`}
              </h2>
              <Badge variant="outline" className="text-[11px]">
                {formatNumber(counts[activeTab])} {isLo ? "ລາຍການ" : "items"}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-[260px]">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                <input
                  data-testid="input-search"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8f9fc] dark:bg-[#0f1120] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] transition-all"
                  placeholder={`ຄົ້ນຫາ${tabLabel}...`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Button
                data-testid="btn-add"
                onClick={handleAdd}
                className="bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl text-[13px] h-9 px-4 gap-1.5"
              >
                <PlusIcon className="w-4 h-4" />
                <span className="hidden sm:inline">ເພີ່ມ{tabLabel}</span>
              </Button>
            </div>
          </div>

          {renderTable()}

          {/* Footer + pagination — mirrors company-management pattern.
              activeFilteredCount drives the figures so the same footer
              works across all six tabs. */}
          <div className="px-3 sm:px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                ສະແດງ{" "}
                {activeFilteredCount > 0
                  ? formatNumber((currentPage - 1) * ITEMS_PER_PAGE + 1)
                  : 0}{" "}
                -{" "}
                {formatNumber(
                  Math.min(currentPage * ITEMS_PER_PAGE, activeFilteredCount),
                )}{" "}
                ຈາກ {formatNumber(activeFilteredCount)}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                data-testid="button-prev-page"
              >
                <ChevronLeftIcon className="size-4" />
              </Button>
              {pageNumbers.map((page, i) =>
                typeof page === "string" ? (
                  <span
                    key={`dots-${i}`}
                    className="px-1 text-[#94a3b8] text-xs"
                  >
                    ...
                  </span>
                ) : (
                  <Button
                    key={page}
                    variant={page === currentPage ? "default" : "outline"}
                    size="icon"
                    className={`size-8 rounded-lg text-xs ${
                      page === currentPage
                        ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white"
                        : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8]"
                    }`}
                    onClick={() => handlePageChange(page)}
                    data-testid={`button-page-${page}`}
                  >
                    {page}
                  </Button>
                ),
              )}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={
                  currentPage === totalPages || activeFilteredCount === 0
                }
                data-testid="button-next-page"
              >
                <ChevronRightIcon className="size-4" />
              </Button>
            </div>
          </div>
        </div>
          )}
      </div>

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          data-testid="modal-org-form"
        >
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={resetForm}
          />
          <div className="relative bg-white dark:bg-[#161929] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] w-full max-w-[600px] mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <h3 className="text-[16px] font-bold text-[#1e293b] dark:text-white ">
                {editingId ? `ແກ້ໄຂ${tabLabel}` : `ເພີ່ມ${tabLabel}ໃໝ່`}
              </h3>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#252a3e]"
                onClick={resetForm}
                data-testid="btn-close-form"
              >
                <XIcon className="w-4 h-4" />
              </Button>
            </div>
            <div className="p-5">{renderForm()}</div>
            <div className="flex justify-end gap-2 p-5 border-t border-[#e2e8f0] dark:border-[#2d3348]">
              <Button
                variant="outline"
                className="rounded-xl text-[13px] h-9 "
                onClick={resetForm}
                data-testid="btn-cancel-form"
              >
                ຍົກເລີກ
              </Button>
              <Button
                className="bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl text-[13px] h-9 gap-1.5 "
                onClick={handleSave}
                data-testid="btn-save-form"
              >
                <CheckIcon className="w-4 h-4" />
                {editingId ? "ບັນທຶກ" : "ເພີ່ມ"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

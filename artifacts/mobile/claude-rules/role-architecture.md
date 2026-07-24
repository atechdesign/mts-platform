# Role Architecture

## 4 Roles + 5-Tab Matrix

ทุก role มี **5 tabs เดียวกัน** — โครงตรง content ต่าง

### 5-Tab Universal Structure

| Tab # | Universal Name | Purpose |
|---|---|---|
| 1 | **Overview** | GIS map + KPI dashboard |
| 2 | **Revenue** | Financial hub (6 categories: Customs, Tax, Royalty, Fees, Concession, Fines) |
| 3 | **Workspace** | Field tools (QR Scanner, Production Logs, role-specific) |
| 4 | **Requests** | Approval hub (badge with count) |
| 5 | **Profile** | Account, Security, Language |

### Per-Role File Mapping

| Role | Layout Group | Tab 1 (Overview) | Tab 2 (Revenue) | Tab 3 (Workspace) | Tab 4 (Requests) | Tab 5 (Profile) |
|---|---|---|---|---|---|---|
| **Officer / Minister** | `app/(officer)/` | `index.tsx` | `reports.tsx` | `mywork.tsx` | `requests.tsx` | `profile.tsx` |
| **Company** | `app/(tabs)/` | `index.tsx` | `payments.tsx` | `documents.tsx` | `requests.tsx` | `profile.tsx` |
| **Admin / Superadmin** | `app/(admin)/` | `index.tsx` | `management.tsx` | `messages.tsx` | `chatbot.tsx` | `profile.tsx` |
| **Operator** | `app/(operator)/` | `index.tsx` | `tasks.tsx` | `today.tsx` | `reports.tsx` | `profile.tsx` |

## Screen Content Per Role

### Officer (`app/(officer)/`)
- `index.tsx` — GIS/LaoPDRMap + national KPI dashboard
- `reports.tsx` — Revenue Hub: 6 categories, bar charts, risk scores
- `mywork.tsx` — Workspace: QR Scanner modal, Production Log modal, 4+4 tool grid
- `requests.tsx` — Approval Hub: quota/sales/transport requests, AI risk scores, approve/reject

### Company (`app/(tabs)/`)
- `index.tsx` — Company concessions GIS overview, active licenses, payments summary
- `payments.tsx` — Revenue & Obligations: royalty/customs/tax/fee/concession with due dates, overdue alerts
- `documents.tsx` — Workspace: Permit tools (quota apply, LP, sales notify, license renew), Production reporting
- `requests.tsx` — My Requests: quota/transport/sales/license with approval timeline modal

### Admin (`app/(admin)/`)
- `index.tsx` — National KPI dashboard, province summary, revenue chart
- `management.tsx` — National Revenue: 6-category breakdown, province share bars, period filters
- `messages.tsx` — Admin Workspace: User/Permission tools, Mineral admin tools, System tools (3×4 grid)
- `chatbot.tsx` — All Requests: AI risk scores, approve/reject, high-risk red-border flags

### Operator (`app/(operator)/`)
- `index.tsx` — Active trucks, checkpoint status, activity log
- `tasks.tsx` — Checkpoint Revenue: bar chart, checkpoint breakdown, recent transactions with AI risk
- `today.tsx` — Workspace: Checkpoint tools (QR scan, weigh bridge, manifest, gate control)
- `reports.tsx` — Requests: quota/transport/sales requests with AI risk, category filters

## Sub-Roles & Permissions

### Officer Departments
```ts
type OfficerDepartment =
  | "building_control"
  | "water_authority"
  | "waste_management"
  | "road_dept"
  | "urban_planning"
  | "finance"
  | "transport";
```

### Workflow Positions (Officer)
```ts
type WorkflowPosition =
  | "doc_receiver"
  | "dept_head"
  | "technician"
  | "deputy_dept_head"
  | "director";
```

ลำดับ approval: `doc_receiver → technician → dept_head → deputy_dept_head → director`

## Protected Routing

ใน `app/_layout.tsx`:

```tsx
function useProtectedRoute() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (isLoading) return;

    const inAuth = segments[0] === "(auth)";
    const inAdmin = segments[0] === "(admin)";
    const inTabs = segments[0] === "(tabs)";
    const inOfficer = segments[0] === "(officer)";
    const inOperator = segments[0] === "(operator)";

    // Not logged in → redirect to auth
    if (!user && !inAuth) {
      router.replace("/(auth)/login");
      return;
    }

    // Logged in but in (auth) → redirect to role home
    if (user && inAuth) {
      router.replace(roleToHome(user.role));
      return;
    }

    // Wrong role group → redirect
    if (user && !inRoleGroup(user.role, segments[0])) {
      router.replace(roleToHome(user.role));
    }
  }, [user, isLoading, segments]);
}
```

## Adding a Sixth Role

ถ้าต้องเพิ่ม role ใหม่:

1. เพิ่ม role ใน `UserRole` enum (`shared/schema.ts`)
2. สร้าง `app/(new-role)/_layout.tsx` + 5 tab files
3. เพิ่ม case ใน `useProtectedRoute()` (`inNewRole`)
4. เพิ่ม `roleToHome()` mapping
5. กำหนด role color ใน `constants/colors.ts`
6. Update `cross-project-conventions.md` ที่ root (เพราะ enum shared กับ mts-api)

## Cross-Role Screens

บางจอใช้ได้หลาย role — อยู่ใน root `app/`:
- `gis-map.tsx`, `wallet-topup.tsx`, `transport-manifest.tsx`, `royalty-calc.tsx`, etc.
- Internal logic check role → render content ต่าง

## Common Mistakes

❌ **ห้าม:**
- สร้าง role group แต่ใช้ 4 tabs / 6 tabs — ต้อง 5 เสมอ
- Mix role screens ใน group เดียว — แยก group ตาม role
- เช็ค role ใน screen body — protected routing ใน `_layout.tsx` จัดการแล้ว
- Hardcode role string `"officer"` — import จาก `shared/schema.ts` enum

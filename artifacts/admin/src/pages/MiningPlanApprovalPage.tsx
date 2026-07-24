import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CheckCircle2Icon,
  XCircleIcon,
  ClockIcon,
  FileTextIcon,
  SearchIcon,
  EyeIcon,
  SendIcon,
  ArrowRightIcon,
  PickaxeIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";

type Lang = "lo" | "en";
const t = (o: { lo: string; en: string }, l: Lang) => o[l];

const lb = {
  pageTitle: { lo: "ອະນຸມັດແຜນຂຸດຄົ້ນ", en: "Mining Plan Approval" },
  pageDesc: {
    lo: "ທົບທວນ ແລະ ອະນຸມັດແຜນຂຸດຄົ້ນທີ່ບໍລິສັດສົ່ງມາ",
    en: "Review and approve mining plans submitted by companies",
  },
  breadHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadMining: { lo: "ການຂຸດຄົ້ນ", en: "Mining Operations" },
  breadApproval: { lo: "ອະນຸມັດ", en: "Approval" },
  tabPending: { lo: "ລໍຖ້າທົບທວນ", en: "Pending Review" },
  tabApproved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved" },
  tabRejected: { lo: "ປະຕິເສດ", en: "Rejected" },
  tabAll: { lo: "ທັງໝົດ", en: "All" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  project: { lo: "ໂຄງການ", en: "Project" },
  year: { lo: "ປີ", en: "Year" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  volume: { lo: "ປະລິມານ (MT)", en: "Volume (MT)" },
  submittedDate: { lo: "ວັນທີ່ສົ່ງ", en: "Submitted" },
  status: { lo: "ສະຖານະ", en: "Status" },
  actions: { lo: "ຄຳສັ່ງ", en: "Actions" },
  approve: { lo: "ອະນຸມັດ", en: "Approve" },
  reject: { lo: "ປະຕິເສດ", en: "Reject" },
  review: { lo: "ທົບທວນ", en: "Review" },
  search: { lo: "ຄົ້ນຫາ...", en: "Search..." },
  pending: { lo: "ລໍຖ້າ", en: "Pending" },
  submitted: { lo: "ສົ່ງແລ້ວ", en: "Submitted" },
  underReview: { lo: "ກຳລັງທົບທວນ", en: "Under Review" },
  approved: { lo: "ອະນຸມັດ", en: "Approved" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected" },
  workflow: { lo: "ຂັ້ນຕອນການອະນຸມັດ", en: "Approval Workflow" },
  step1: { lo: "ບໍລິສັດສົ່ງແຜນ", en: "Company Submits Plan" },
  step2: { lo: "ກົມພິຈາລະນາ", en: "Department Review" },
  step3: { lo: "ອະນຸມັດ/ປະຕິເສດ", en: "Approve / Reject" },
  pendingCount: { lo: "ລໍຖ້າທົບທວນ", en: "Pending Review" },
  approvedCount: { lo: "ອະນຸມັດແລ້ວ", en: "Approved" },
  rejectedCount: { lo: "ປະຕິເສດ", en: "Rejected" },
  totalPlans: { lo: "ແຜນທັງໝົດ", en: "Total Plans" },
  reviewDetail: { lo: "ລາຍລະອຽດ", en: "Review Detail" },
  quarterPlan: { lo: "ແຜນລາຍໄຕມາດ", en: "Quarterly Plan" },
  remarks: { lo: "ໝາຍເຫດ", en: "Remarks" },
  addRemark: { lo: "ເພີ່ມໝາຍເຫດ", en: "Add Remark" },
};

const PLANS = [
  {
    id: 1,
    company: { lo: "ລ້ານຊ້າງ ມິເນີລາວ", en: "Lane Xang Minerals" },
    project: "ຫຼັກ 12",
    year: 2026,
    mineral: { lo: "ແຮ່ເຫຼັກ", en: "Iron Ore" },
    volume: 95000,
    submittedDate: "2026-01-05",
    status: "under_review",
    quarters: [23750, 23750, 23750, 23750],
  },
  {
    id: 2,
    company: { lo: "AIDC ເທັກໂນໂລຢີ", en: "AIDC Technology" },
    project: "ຫຼັກ 8",
    year: 2026,
    mineral: { lo: "ຖ່ານຫີນ", en: "Coal" },
    volume: 65000,
    submittedDate: "2026-01-10",
    status: "submitted",
    quarters: [16000, 17000, 16000, 16000],
  },
  {
    id: 3,
    company: { lo: "ລາວ ໂກນ ຈຳກັດ", en: "Lao Gold Ltd" },
    project: "ຫຼັກ 20",
    year: 2026,
    mineral: { lo: "ທອງຄຳ", en: "Gold" },
    volume: 85000,
    submittedDate: "2025-11-15",
    status: "approved",
    quarters: [21250, 21250, 21250, 21250],
  },
  {
    id: 4,
    company: { lo: "ພູເບ້ຍ ມາຍນິ້ງ", en: "Phu Bia Mining" },
    project: "ຫຼັກ 35",
    year: 2026,
    mineral: { lo: "ທອງແດງ", en: "Copper" },
    volume: 120000,
    submittedDate: "2025-11-20",
    status: "approved",
    quarters: [30000, 30000, 30000, 30000],
  },
  {
    id: 5,
    company: { lo: "ຊີໂນ ລາວ ມາຍນິ້ງ", en: "Sino Lao Mining" },
    project: "ຫຼັກ 15",
    year: 2026,
    mineral: { lo: "ສັງກະສີ", en: "Zinc" },
    volume: 70000,
    submittedDate: "2025-12-01",
    status: "approved",
    quarters: [17500, 17500, 17500, 17500],
  },
  {
    id: 6,
    company: { lo: "ແຮ່ທາດລາວ ຈຳກັດ", en: "Lao Minerals Ltd" },
    project: "ຫຼັກ 22",
    year: 2025,
    mineral: { lo: "ແຮ່ດີບຸກ", en: "Tin" },
    volume: 50000,
    submittedDate: "2024-12-10",
    status: "rejected",
    quarters: [12500, 12500, 12500, 12500],
  },
];

const statusConfig: Record<
  string,
  {
    label: { lo: string; en: string };
    cls: string;
    icon: typeof CheckCircle2Icon;
  }
> = {
  submitted: {
    label: lb.submitted,
    cls: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    icon: SendIcon,
  },
  under_review: {
    label: lb.underReview,
    cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    icon: ClockIcon,
  },
  approved: {
    label: lb.approved,
    cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    icon: CheckCircle2Icon,
  },
  rejected: {
    label: lb.rejected,
    cls: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    icon: XCircleIcon,
  },
};

export function MiningPlanApprovalPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const isLo = language === "lo";
  const [activeTab, setActiveTab] = useState("pending");
  const [search, setSearch] = useState("");
  const [reviewPlan, setReviewPlan] = useState<(typeof PLANS)[0] | null>(null);

  const pendingPlans = PLANS.filter(
    (p) => p.status === "submitted" || p.status === "under_review",
  );
  const approvedPlans = PLANS.filter((p) => p.status === "approved");
  const rejectedPlans = PLANS.filter((p) => p.status === "rejected");

  const filterBySearch = (plans: typeof PLANS) =>
    plans.filter(
      (p) =>
        !search ||
        normalizeSearchText(t(p.company, lang)).includes(normalizeSearchText(search)) ||
        normalizeSearchText(t(p.mineral, lang)).includes(normalizeSearchText(search)),
    );

  const renderTable = (plans: typeof PLANS) => (
    <div className="overflow-x-auto">
      <table className="w-full text-sm ">
        <thead>
          <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
            <th className="text-left py-2.5 px-3 font-medium text-xs">#</th>
            <th className="text-left py-2.5 px-3 font-medium text-xs">
              {t(lb.company, lang)}
            </th>
            <th className="text-left py-2.5 px-3 font-medium text-xs">
              {t(lb.project, lang)}
            </th>
            <th className="text-center py-2.5 px-3 font-medium text-xs">
              {t(lb.year, lang)}
            </th>
            <th className="text-left py-2.5 px-3 font-medium text-xs">
              {t(lb.mineral, lang)}
            </th>
            <th className="text-right py-2.5 px-3 font-medium text-xs">
              {t(lb.volume, lang)}
            </th>
            <th className="text-center py-2.5 px-3 font-medium text-xs">
              {t(lb.submittedDate, lang)}
            </th>
            <th className="text-center py-2.5 px-3 font-medium text-xs">
              {t(lb.status, lang)}
            </th>
            <th className="text-center py-2.5 px-3 font-medium text-xs">
              {t(lb.actions, lang)}
            </th>
          </tr>
        </thead>
        <tbody>
          {filterBySearch(plans).map((plan) => {
            const st = statusConfig[plan.status];
            const StIcon = st.icon;
            return (
              <tr
                key={plan.id}
                className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                data-testid={`row-approval-${plan.id}`}
              >
                <td className="py-3 px-3 text-[#64748b]">{plan.id}</td>
                <td className="py-3 px-3 font-medium text-[#1e293b] dark:text-white">
                  {t(plan.company, lang)}
                </td>
                <td className="py-3 px-3 text-[#64748b]">{plan.project}</td>
                <td className="py-3 px-3 text-center">{plan.year}</td>
                <td className="py-3 px-3 text-[#64748b]">
                  {t(plan.mineral, lang)}
                </td>
                <td className="py-3 px-3 text-right font-semibold text-[#1e293b] dark:text-white">
                  {plan.volume.toLocaleString()}
                </td>
                <td className="py-3 px-3 text-center text-xs text-[#64748b]">
                  {plan.submittedDate}
                </td>
                <td className="py-3 px-3 text-center">
                  <Badge className={`${st.cls} border-0 text-[10px] gap-1`}>
                    <StIcon className="w-3 h-3" /> {t(st.label, lang)}
                  </Badge>
                </td>
                <td className="py-3 px-3 text-center">
                  <div className="flex items-center justify-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-7 h-7 rounded-lg hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                      onClick={() => setReviewPlan(plan)}
                      data-testid={`btn-review-${plan.id}`}
                    >
                      <EyeIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                    </Button>
                    {(plan.status === "submitted" ||
                      plan.status === "under_review") && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="w-7 h-7 rounded-lg hover:bg-[#f0fdf4] dark:hover:bg-emerald-900/20"
                          data-testid={`btn-approve-${plan.id}`}
                        >
                          <CheckCircle2Icon className="w-3.5 h-3.5 text-emerald-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="w-7 h-7 rounded-lg hover:bg-[#fef2f2] dark:hover:bg-red-900/20"
                          data-testid={`btn-reject-${plan.id}`}
                        >
                          <XCircleIcon className="w-3.5 h-3.5 text-red-600" />
                        </Button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-mining-plan-approval"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
        <div className="flex items-center gap-2 text-sm text-[#64748b] ">
          <span>{t(lb.breadHome, lang)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{t(lb.breadMining, lang)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(lb.breadApproval, lang)}
          </span>
        </div>
        <div>
          <h1
            className="text-2xl font-bold text-[#1e293b] dark:text-white "
            data-testid="heading-mining-plan-approval"
          >
            {t(lb.pageTitle, lang)}
          </h1>
          <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5 ">
            {t(lb.pageDesc, lang)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <Card
          className="p-5 shadow-none bg-gradient-to-r from-[#eef2ff] to-[#f5f3ff] dark:from-[#1e1b4b]/20 dark:to-[#312e5f]/15 border border-[#c7d2fe] dark:border-[#312e5f]/50 dark:border-[#4f46e5]/20 rounded-2xl"
          data-testid="card-workflow"
        >
          <h3 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-4 ">
            {t(lb.workflow, lang)}
          </h3>
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {[lb.step1, lb.step2, lb.step3].map((step, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]">
                  <div className="w-6 h-6 rounded-full bg-[#4f46e5] text-white flex items-center justify-center text-[10px] font-bold">
                    {i + 1}
                  </div>
                  <span className="text-xs font-medium text-[#1e293b] dark:text-white ">
                    {t(step, lang)}
                  </span>
                </div>
                {i < 2 && <ArrowRightIcon className="w-4 h-4 text-[#4f46e5]" />}
              </div>
            ))}
          </div>
        </Card>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              label: lb.totalPlans,
              value: PLANS.length,
              bg: "bg-[#4f46e5]",
              icon: FileTextIcon,
            },
            {
              label: lb.pendingCount,
              value: pendingPlans.length,
              bg: "bg-amber-500",
              icon: ClockIcon,
            },
            {
              label: lb.approvedCount,
              value: approvedPlans.length,
              bg: "bg-emerald-600",
              icon: CheckCircle2Icon,
            },
            {
              label: lb.rejectedCount,
              value: rejectedPlans.length,
              bg: "bg-red-600",
              icon: XCircleIcon,
            },
          ].map((s, i) => (
            <Card
              key={i}
              className="p-3 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-2xl"
              data-testid={`stat-approval-${i}`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl ${s.bg} flex items-center justify-center`}
                >
                  <s.icon className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-[10px] text-[#94a3b8] ">
                    {t(s.label, lang)}
                  </p>
                  <p className="text-lg font-bold text-[#1e293b] dark:text-white">
                    {s.value}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
          data-testid="card-approval-table"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <Tabs
              value={activeTab}
              onValueChange={setActiveTab}
              className="w-auto"
            >
              <TabsList className="bg-[#f8fafc] dark:bg-[#141625] rounded-lg p-0.5 gap-0.5 h-auto border border-[#e2e8f0] dark:border-[#2d3348]">
                <TabsTrigger
                  value="pending"
                  className="rounded-md px-3 py-1.5 text-xs data-[state=active]:bg-[#4f46e5] data-[state=active]:text-white"
                  data-testid="tab-pending"
                >
                  {t(lb.tabPending, lang)}
                  <span className="ml-1 w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {pendingPlans.length}
                  </span>
                </TabsTrigger>
                <TabsTrigger
                  value="approved"
                  className="rounded-md px-3 py-1.5 text-xs data-[state=active]:bg-[#4f46e5] data-[state=active]:text-white"
                  data-testid="tab-approved"
                >
                  {t(lb.tabApproved, lang)}
                </TabsTrigger>
                <TabsTrigger
                  value="rejected"
                  className="rounded-md px-3 py-1.5 text-xs data-[state=active]:bg-[#4f46e5] data-[state=active]:text-white"
                  data-testid="tab-rejected"
                >
                  {t(lb.tabRejected, lang)}
                </TabsTrigger>
                <TabsTrigger
                  value="all"
                  className="rounded-md px-3 py-1.5 text-xs data-[state=active]:bg-[#4f46e5] data-[state=active]:text-white"
                  data-testid="tab-all"
                >
                  {t(lb.tabAll, lang)}
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="relative">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
              <Input
                placeholder={t(lb.search, lang)}
                className="pl-8 h-8 text-xs rounded-lg w-52 border-[#e2e8f0] dark:border-[#2d3348] "
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                data-testid="input-search-approval"
              />
            </div>
          </div>

          {activeTab === "pending" && renderTable(pendingPlans)}
          {activeTab === "approved" && renderTable(approvedPlans)}
          {activeTab === "rejected" && renderTable(rejectedPlans)}
          {activeTab === "all" && renderTable(PLANS)}
        </Card>
      </div>

      {reviewPlan && (
        <Dialog
          open={!!reviewPlan}
          onOpenChange={(v) => !v && setReviewPlan(null)}
        >
          <DialogContent className="max-w-2xl bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]">
            <DialogHeader>
              <DialogTitle className="text-[#1e293b] dark:text-white flex items-center gap-2">
                <PickaxeIcon className="w-5 h-5 text-[#4f46e5]" />
                {t(lb.reviewDetail, lang)} — {t(reviewPlan.company, lang)}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl p-3">
                  <p className="text-[10px] text-[#94a3b8]">
                    {t(lb.project, lang)}
                  </p>
                  <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                    {reviewPlan.project}
                  </p>
                </div>
                <div className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl p-3">
                  <p className="text-[10px] text-[#94a3b8]">
                    {t(lb.mineral, lang)}
                  </p>
                  <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                    {t(reviewPlan.mineral, lang)}
                  </p>
                </div>
                <div className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl p-3">
                  <p className="text-[10px] text-[#94a3b8]">
                    {t(lb.volume, lang)}
                  </p>
                  <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                    {reviewPlan.volume.toLocaleString()}
                  </p>
                </div>
                <div className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl p-3">
                  <p className="text-[10px] text-[#94a3b8]">
                    {t(lb.year, lang)}
                  </p>
                  <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                    {reviewPlan.year}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-[#1e293b] dark:text-white mb-2 ">
                  {t(lb.quarterPlan, lang)}
                </h4>
                <div className="grid grid-cols-4 gap-2">
                  {reviewPlan.quarters.map((q, i) => (
                    <div
                      key={i}
                      className="bg-[#eef2ff] dark:bg-[#312e5f]/20 rounded-xl p-2.5 text-center"
                    >
                      <p className="text-[10px] text-[#94a3b8]">Q{i + 1}</p>
                      <p className="text-sm font-bold text-[#4f46e5]">
                        {q.toLocaleString()}
                      </p>
                      <p className="text-[9px] text-[#94a3b8]">MT</p>
                    </div>
                  ))}
                </div>
              </div>

              {(reviewPlan.status === "submitted" ||
                reviewPlan.status === "under_review") && (
                <div className="flex gap-3 pt-2">
                  <Button
                    className="flex-1 bg-emerald-600 text-white gap-2 rounded-xl"
                    data-testid="button-approve-plan"
                  >
                    <CheckCircle2Icon className="w-4 h-4" />{" "}
                    {t(lb.approve, lang)}
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1 gap-2 rounded-xl border-red-300 text-red-600 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-900/20"
                    data-testid="button-reject-plan"
                  >
                    <XCircleIcon className="w-4 h-4" /> {t(lb.reject, lang)}
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { ArrowRight, Layers, MapPin, Pickaxe } from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { isCompanyRoleKey } from "@admin/lib/moduleConfig";
import { goToAdminRoute } from "@admin/lib/portalView";
import type { LandingAuthUser } from "./landingAuth";

/**
 * The signed-in company's own concession projects, shown on the landing page.
 *
 * This is the visible proof that ໄປທີ່ໜ້າເວັບໄຊ໌ did not drop the session: the
 * user is looking at the public site, still scoped to the company they logged
 * in as, with that company's projects listed. Government roles have no company
 * to scope to, so they see nothing here.
 */

type ProjectRow = {
  id?: number | string;
  companyName?: string | null;
  nameLao?: string | null;
  concessionName?: string | null;
  mineralType?: string | null;
  province?: string | null;
  district?: string | null;
  concessionArea?: number | string | null;
};

async function jsonGet(url: string): Promise<any> {
  let token: string | null = null;
  try {
    token = localStorage.getItem("auth_token");
  } catch {
    token = null;
  }
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { credentials: "include", headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function unwrap(json: any): any {
  if (json == null) return json;
  if (Array.isArray(json)) return json;
  if (json.data !== undefined) return json.data;
  return json;
}

function asRows(payload: any): ProjectRow[] {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.rows)) return payload.rows;
  return [];
}

/**
 * Company-scoped read. `/api/concession-projects/tin/:tin` is the endpoint the
 * admin's ConcessionProjectPage prefers because the server does the scoping —
 * we never pull the full cross-company list here, so a landing page can't leak
 * another company's projects.
 */
async function fetchCompanyProjects(): Promise<ProjectRow[]> {
  const profile = unwrap(await jsonGet("/api/auth/profile")) || {};
  const companyId =
    profile.companyId ?? profile.company_id ?? profile.company?.id ?? null;
  let tin: string | null = profile.tin || null;

  if (!tin && companyId != null) {
    const company = unwrap(await jsonGet(`/api/companies/${companyId}`)) || {};
    tin = company.tin || null;
  }
  if (!tin) return [];

  return asRows(
    unwrap(
      await jsonGet(
        `/api/concession-projects/tin/${encodeURIComponent(tin)}`,
      ),
    ),
  );
}

export function CompanyProjectsBand({
  user,
  lo,
}: {
  user: LandingAuthUser | null;
  lo: boolean;
}) {
  const isCompany = !!user && isCompanyRoleKey(user.roleKey);
  const [rows, setRows] = useState<ProjectRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isCompany) return;
    let cancelled = false;
    fetchCompanyProjects()
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isCompany]);

  // Nothing to say to a government role, and nothing worth a spinner-shaped
  // hole in the marketing page while the first fetch is in flight.
  if (!isCompany || failed || rows === null || rows.length === 0) return null;

  const shown = rows.slice(0, 6);

  return (
    <section
      id="company-projects"
      className="bg-white py-16 dark:bg-[#0d0f24]"
      data-testid="landing-company-projects"
    >
      <div className="mx-auto max-w-7xl px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300">
              <Layers className="size-3.5" aria-hidden />
              {user?.companyName ||
                (lo ? "ບໍລິສັດຂອງທ່ານ" : "Your company")}
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {lo ? "ໂຄງການສຳປະທານຂອງທ່ານ" : "Your concession projects"}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-white/60">
              {lo
                ? "ຂໍ້ມູນນີ້ເຫັນສະເພາະທ່ານ ເພາະທ່ານຍັງເຂົ້າສູ່ລະບົບຢູ່"
                : "Visible only to you — your session is still active"}
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => goToAdminRoute("/concession-project")}
            data-testid="landing-company-projects-all"
          >
            {lo ? "ເບິ່ງທັງໝົດ" : "View all"}
            <ArrowRight className="ml-1.5 size-4" aria-hidden />
          </Button>
        </div>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p, i) => {
            const name =
              p.companyName || p.nameLao || p.concessionName || `#${p.id ?? i}`;
            const place =
              [p.province, p.district].filter(Boolean).join(" · ") || "—";
            return (
              <li key={p.id ?? i}>
                <button
                  type="button"
                  onClick={() => goToAdminRoute("/concession-project")}
                  className="h-full w-full rounded-2xl border border-slate-200 bg-slate-50/60 p-5 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-white/10 dark:bg-white/5 dark:hover:border-indigo-400/40 dark:hover:bg-white/10"
                >
                  <h3 className="truncate text-[15px] font-semibold text-slate-900 dark:text-white">
                    {name}
                  </h3>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-white/60">
                    <Pickaxe className="size-3.5 shrink-0" aria-hidden />
                    <span className="truncate">{p.mineralType || "—"}</span>
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-white/60">
                    <MapPin className="size-3.5 shrink-0" aria-hidden />
                    <span className="truncate">{place}</span>
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

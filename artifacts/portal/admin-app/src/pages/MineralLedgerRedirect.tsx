// MineralLedgerRedirect — portal users can only see their own company's
// mineral data, so we never render the multi-company list page. This
// component resolves the user's companyId and forwards to
// /mineral-ledger/company?companyId=<id>.
//
// companyId is read SYNCHRONOUSLY from mts_auth (stored at login) — same
// rule as useMyCompany: the network /auth/profile call is only a FALLBACK
// for legacy sessions whose mts_auth predates the companyId field. Without
// this, a logged-in company user whose mts_jwt cookie has expired (but whose
// localStorage mts_auth is still present) sees a bogus "can't fetch user"
// error here even though their companyId is sitting right there.

import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Loader2Icon, AlertCircleIcon } from "lucide-react";
import { getOwnCompanyIdSync } from "../hooks/api/useMyCompany";

export default function MineralLedgerRedirect() {
  const [, navigate] = useLocation();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    // Fast path: companyId is available synchronously from mts_auth for any
    // session created since login started storing it. No network needed.
    const syncId = getOwnCompanyIdSync();
    if (syncId != null) {
      navigate(`/mineral-ledger/company?companyId=${syncId}`, {
        replace: true,
      });
      return;
    }

    // Fallback (legacy session without companyId in mts_auth): resolve it
    // from the profile endpoint.
    (async () => {
      try {
        const pr = await fetch("/api/v1/auth/profile", {
          credentials: "include",
        });
        if (!pr.ok) {
          if (!cancelled)
            setError("ບໍ່ສາມາດດຶງຂໍ້ມູນຜູ້ໃຊ້ໄດ້ — ກະລຸນາເຂົ້າສູ່ລະບົບໃໝ່");
          return;
        }
        const pj = await pr.json();
        const user = pj?.user ?? pj?.data ?? pj;
        const companyId = user?.companyId;
        if (cancelled) return;
        if (!companyId) {
          // Government / super-admin accounts don't have a companyId.
          // They shouldn't normally land here, but if they do, surface
          // a clear message rather than spinning indefinitely.
          setError(
            "ບັນຊີນີ້ບໍ່ໄດ້ຜູກກັບບໍລິສັດໃດ — ບໍ່ສາມາດເຂົ້າເຖິງບັນຊີແຮ່ທາດໄດ້",
          );
          return;
        }
        navigate(`/mineral-ledger/company?companyId=${companyId}`, {
          replace: true,
        });
      } catch (err) {
        console.warn("[MineralLedgerRedirect] profile lookup failed:", err);
        if (!cancelled)
          setError("ການເຊື່ອມຕໍ່ມີບັນຫາ — ກະລຸນາລອງໃໝ່");
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) {
    return (
      <div className="min-h-full bg-[#f8faff] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#fecaca] rounded-2xl p-6 text-center shadow-sm">
          <div className="size-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto mb-3">
            <AlertCircleIcon className="size-6 text-rose-600" />
          </div>
          <h2 className="text-base font-bold text-[#1e293b]">
            ບໍ່ສາມາດເຂົ້າຫາໜ້ານີ້ໄດ້
          </h2>
          <p className="text-sm text-[#64748b] mt-2">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[#f8faff] flex items-center justify-center p-6">
      <div className="flex items-center gap-2.5 text-[#64748b] text-sm">
        <Loader2Icon className="size-4 animate-spin" />
        ກຳລັງເຂົ້າຫາບັນຊີແຮ່ທາດຂອງທ່ານ...
      </div>
    </div>
  );
}

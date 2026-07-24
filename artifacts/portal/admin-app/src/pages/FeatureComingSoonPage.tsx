import { Link, useLocation } from "wouter";
import { adminHomeUrl } from "@admin/lib/portalView";
import { Card, CardContent } from "@admin/components/ui/card";
import { Wrench, ArrowLeft, ExternalLink } from "lucide-react";
import { getPortalWorkflowNotice } from "@admin/company/companyWorkflowParity";

/**
 * Route-specific placeholder for portal workflow actions that still need
 * admin-parity implementation. It keeps the user on a polished company-facing
 * surface while pointing future work back to the exact admin reference route.
 */
export default function FeatureComingSoonPage() {
  const [location] = useLocation();
  const notice = getPortalWorkflowNotice(location);

  return (
    <div className="min-h-[60vh] w-full flex items-center justify-center bg-gray-50 dark:bg-[#0f111a] px-4">
      <Card className="w-full max-w-md shadow-none bg-white dark:bg-[#1a1d2e]">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2 items-center">
            <Wrench className="h-7 w-7 text-amber-500 shrink-0" />
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              {notice?.labelLo ?? "ກຳລັງພັດທະນາ"} /{" "}
              {notice?.labelEn ?? "In development"}
            </h1>
          </div>

          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
            {notice?.currentStateLo ??
              "ຟັງຊັນນີ້ຍັງບໍ່ທັນເປີດໃຊ້ໃນພອຣ໌ທັລ."}
            <br />
            {notice?.currentStateEn ??
              "This action is not available in the portal yet."}
          </p>

          {notice && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <ExternalLink className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">
                    Admin reference: {notice.adminRoute}
                  </p>
                  <p className="mt-1 leading-relaxed">
                    {notice.nextStepLo}
                    <br />
                    {notice.nextStepEn}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 flex gap-2">
            <button
              type="button"
              onClick={() => window.history.back()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg text-sm font-medium"
            >
              <ArrowLeft className="w-4 h-4" />
              ກັບຄືນ / Back
            </button>
            <Link to={adminHomeUrl()}>
              <a className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-[#252a3d]">
                ໜ້າຫຼັກ / Home
              </a>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

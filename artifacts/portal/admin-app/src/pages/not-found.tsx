import { Link } from "wouter";
import { adminHomeUrl } from "@admin/lib/portalView";
import { Card, CardContent } from "@admin/components/ui/card";
import { AlertCircle, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 dark:bg-[#0f111a]">
      <Card className="w-full max-w-md mx-4 shadow-none bg-white dark:bg-[#1a1d2e]">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              404 — ບໍ່ພົບໜ້າທີ່ຄົ້ນຫາ
            </h1>
          </div>

          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
            URL ນີ້ບໍ່ມີໃນລະບົບ ຫຼື ຍັງບໍ່ໄດ້ wire ກັບ Router.
          </p>

          <div className="mt-6">
            <Link to={adminHomeUrl()}>
              <a className="inline-flex items-center gap-2 px-4 py-2 bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-lg text-sm font-medium">
                <ArrowLeft className="w-4 h-4" />
                ກັບໜ້າຫຼັກ
              </a>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

import { ShieldAlertIcon, HomeIcon, ArrowLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";

export function UnauthorizedPage() {
  const [, setLocation] = useLocation();

  return (
    <div className="flex-1 flex items-center justify-center min-h-[70vh] px-4">
      <div className="text-center max-w-md">
        <div className="flex justify-center mb-6">
          <div className="w-20 h-20 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center">
            <ShieldAlertIcon className="w-10 h-10 text-red-500 dark:text-red-400" />
          </div>
        </div>

        <h1 className="text-2xl font-bold text-[#1e293b] dark:text-[#e2e8f0] mb-2">
          ທ່ານບໍ່ມີສິດເຂົ້າເຖິງໜ້ານີ້
        </h1>
        <p className="text-[#64748b] dark:text-[#94a3b8] text-sm mb-1">
          Access Denied — Unauthorized
        </p>
        <p className="text-[#94a3b8] dark:text-[#64748b] text-xs mb-8">
          ກະລຸນາຕິດຕໍ່ຜູ້ຄຸ້ມຄອງລະບົບເພື່ອຂໍສິດເຂົ້າເຖິງ
        </p>

        <div className="flex gap-3 justify-center">
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => window.history.back()}
          >
            <ArrowLeftIcon className="w-4 h-4" />
            ກັບຄືນ
          </Button>
          <Button
            className="gap-2 bg-[#4f46e5] hover:bg-[#4338ca] text-white"
            onClick={() => setLocation("/")}
          >
            <HomeIcon className="w-4 h-4" />
            ໜ້າຫຼັກ
          </Button>
        </div>
      </div>
    </div>
  );
}

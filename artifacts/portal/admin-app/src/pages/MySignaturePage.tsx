import { ArrowLeftIcon, PenLineIcon } from "lucide-react";
import { Link } from "wouter";
import { adminHomeUrl } from "@admin/lib/portalView";
import { Button } from "@admin/components/ui/button";
import { useLanguage } from "@admin/lib/useLanguage";
import { SignatureEnrollment } from "@admin/components/signature/SignatureEnrollment";

export function MySignaturePage() {
  const { language } = useLanguage();
  const lo = language === "lo";

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0a0c14] pt-[64px]">
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8f9fc]/95 dark:bg-[#0a0c14]/95 px-4 sm:px-6 pt-[18px] pb-4">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Link href={adminHomeUrl()}>
            <Button
              variant="ghost"
              size="icon"
              className="w-9 h-9 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]"
              data-testid="button-back-signature"
            >
              <ArrowLeftIcon className="w-4 h-4 text-[#64748b]" />
            </Button>
          </Link>
          <PenLineIcon className="w-5 h-5 text-[#4f46e5]" />
          <h1 className="font-bold text-xl text-[#202020] dark:text-[#e2e8f0]">
            {lo ? "ລາຍເຊັນ & ຕາປະທັບ" : "My Signature & Stamp"}
          </h1>
        </div>
      </div>
      <div className="max-w-2xl mx-auto p-4 sm:p-6">
        <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mb-4">
          {lo
            ? "ບັນທຶກລາຍເຊັນ ແລະ ຕາປະທັບຂອງທ່ານໄວ້ລ່ວງໜ້າ. ເມື່ອທ່ານອະນຸມັດເອກະສານ ລະບົບຈະໃສ່ລາຍເຊັນນີ້ໃຫ້ອັດຕະໂນມັດ ຫຼັງຢືນຢັນ OTP."
            : "Save your signature and stamp once. When you approve a document, the system applies this signature automatically after OTP verification."}
        </p>
        <SignatureEnrollment target="self" />
      </div>
    </div>
  );
}

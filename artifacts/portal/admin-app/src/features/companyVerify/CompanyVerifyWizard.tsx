import { useEffect } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@admin/components/ui/button";

const COMPANY_LIST_PATH = "/company-management";
const LIVE_VERIFY_PATH = "/companyVerify";

function CompanyVerifyWizard() {
  const [, navigate] = useLocation();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      window.location.assign(LIVE_VERIFY_PATH);
    }, 150);

    return () => window.clearTimeout(timer);
  }, []);

  return (
    <main className="min-h-[calc(100vh-96px)] w-full px-6 py-8">
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-6 text-center">
        <div className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
          <Loader2 className="size-7 animate-spin" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-normal text-foreground">
            ກຳລັງເປີດແບບຟອມຢືນຢັນບໍລິສັດ
          </h1>
          <p className="text-sm leading-6 text-muted-foreground">
            ເສັ້ນທາງນີ້ຖືກພາໄປຫາແບບຟອມຫຼັກທີ່ສົ່ງຂໍ້ມູນເຂົ້າຄິວກວດສອບຂອງແອັດມິນໂດຍກົງ.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            type="button"
            onClick={() => window.location.assign(LIVE_VERIFY_PATH)}
          >
            <ExternalLink />
            ເປີດແບບຟອມຢືນຢັນ
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(COMPANY_LIST_PATH)}
          >
            <ArrowLeft />
            ກັບໄປຂໍ້ມູນບໍລິສັດ
          </Button>
        </div>
      </div>
    </main>
  );
}

export { CompanyVerifyWizard };

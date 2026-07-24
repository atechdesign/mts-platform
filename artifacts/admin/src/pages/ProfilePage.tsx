import { ArrowLeftIcon } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { ProfileForm } from "../features/profile/components/ProfileForm";

export function ProfilePage() {
  const { language } = useLanguage();

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0a0c14] pt-[64px]">
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8f9fc]/95 dark:bg-[#0a0c14]/95 px-4 sm:px-6 pt-[18px] pb-4">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Link href="/">
            <Button
              variant="ghost"
              size="icon"
              className="w-9 h-9 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]"
              data-testid="button-back-profile"
            >
              <ArrowLeftIcon className="w-4 h-4 text-[#64748b]" />
            </Button>
          </Link>
          <h1 className=" font-bold text-xl text-[#202020] dark:text-[#e2e8f0]">
            {language === "lo" ? "ຂໍ້ມູນສ່ວນຕົວ" : "My Profile"}
          </h1>
        </div>
      </div>
      <div className="max-w-2xl mx-auto p-4 sm:p-6">
        <ProfileForm />
      </div>
    </div>
  );
}

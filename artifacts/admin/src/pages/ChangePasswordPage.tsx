import { useState } from "react";
import { ArrowLeftIcon, LockIcon, EyeIcon, EyeOffIcon, CheckIcon, AlertCircleIcon, ShieldIcon, Loader2Icon } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { useProfile } from "../features/profile/api/useProfile";

export function ChangePasswordPage() {
  const { language } = useLanguage();
  const [, setLocation] = useLocation();
  const { changePassword } = useProfile();

  const [pwCurrent, setPwCurrent] = useState("");
  const [pwNew, setPwNew] = useState("");
  const [pwConfirm, setPwConfirm] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [showPwCurrent, setShowPwCurrent] = useState(false);
  const [showPwNew, setShowPwNew] = useState(false);

  const handlePasswordSave = async () => {
    if (!pwNew.trim() && !pwCurrent.trim()) return;
    setPwLoading(true);
    const success = await changePassword(pwCurrent, pwNew);
    if (success) {
      setPwCurrent("");
      setPwNew("");
      setPwConfirm("");
      // Optionally redirect or show success state
      setTimeout(() => setLocation("/profile"), 1500);
    }
    setPwLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0a0c14] pt-[64px]">
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8f9fc]/95 dark:bg-[#0a0c14]/95 px-4 sm:px-6 pt-[18px] pb-4">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Link href="/">
            <Button
              variant="ghost"
              size="icon"
              className="w-9 h-9 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]"
            >
              <ArrowLeftIcon className="w-4 h-4 text-[#64748b]" />
            </Button>
          </Link>
          <h1 className="font-bold text-xl text-[#202020] dark:text-[#e2e8f0]">
            {language === "lo" ? "ປ່ຽນລະຫັດຜ່ານ" : "Change Password"}
          </h1>
        </div>
      </div>
      
      <div className="max-w-xl mx-auto p-4 sm:p-6">
        <div className="bg-white dark:bg-[#0f111a] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden p-6 space-y-6 shadow-sm">
          <div className="flex flex-col items-center justify-center pt-2 pb-4">
            <div className="w-16 h-16 rounded-full bg-[#eef2ff] dark:bg-[#1a1c30] flex items-center justify-center mb-4">
              <LockIcon className="w-8 h-8 text-[#4f46e5] dark:text-[#818cf8]" />
            </div>
            <h2 className="text-lg font-semibold text-[#1e293b] dark:text-[#f8fafc]">
              {language === "lo" ? "ຕັ້ງລະຫັດຜ່ານໃໝ່" : "Set New Password"}
            </h2>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] text-center mt-1">
              {language === "lo" ? "ກະລຸນາປ້ອນລະຫັດຜ່ານປັດຈຸບັນ ແລະ ລະຫັດຜ່ານໃໝ່ເພື່ອປ່ຽນແປງ" : "Please enter your current and new password to change it."}
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-[#475569] dark:text-[#cbd5e1] mb-1.5 block">
                {language === "lo" ? "ລະຫັດຜ່ານປັດຈຸບັນ" : "Current Password"}
              </label>
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2">
                  <LockIcon className="w-4 h-4 text-[#94a3b8]" />
                </div>
                <input
                  type={showPwCurrent ? "text" : "password"}
                  value={pwCurrent}
                  onChange={(e) => setPwCurrent(e.target.value)}
                  className="w-full pl-11 pr-10 py-3 rounded-xl bg-[#f8f9fc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] dark:text-[#e2e8f0] outline-none focus:border-[#4f46e5] focus:ring-1 focus:ring-[#4f46e5] transition-all"
                  placeholder={language === "lo" ? "ປ້ອນລະຫັດຜ່ານປັດຈຸບັນ" : "Enter current password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPwCurrent((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#4f46e5] p-1"
                >
                  {showPwCurrent ? (
                    <EyeOffIcon className="w-4 h-4" />
                  ) : (
                    <EyeIcon className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-[#475569] dark:text-[#cbd5e1] mb-1.5 block">
                {language === "lo" ? "ລະຫັດຜ່ານໃໝ່" : "New Password"}
                <span className="text-xs text-[#94a3b8] font-normal ml-1">
                  {language === "lo" ? "(ຢ່າງໜ້ອຍ 6 ຕົວອັກສອນ)" : "(min 6 chars)"}
                </span>
              </label>
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2">
                  <ShieldIcon className="w-4 h-4 text-[#94a3b8]" />
                </div>
                <input
                  type={showPwNew ? "text" : "password"}
                  value={pwNew}
                  onChange={(e) => setPwNew(e.target.value)}
                  className="w-full pl-11 pr-10 py-3 rounded-xl bg-[#f8f9fc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] dark:text-[#e2e8f0] outline-none focus:border-[#4f46e5] focus:ring-1 focus:ring-[#4f46e5] transition-all"
                  placeholder={language === "lo" ? "ປ້ອນລະຫັດຜ່ານໃໝ່" : "Enter new password"}
                />
                <button
                  type="button"
                  onClick={() => setShowPwNew((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#4f46e5] p-1"
                >
                  {showPwNew ? (
                    <EyeOffIcon className="w-4 h-4" />
                  ) : (
                    <EyeIcon className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-[#475569] dark:text-[#cbd5e1] mb-1.5 block">
                {language === "lo" ? "ຢືນຢັນລະຫັດຜ່ານໃໝ່" : "Confirm New Password"}
              </label>
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2">
                  <CheckIcon className="w-4 h-4 text-[#94a3b8]" />
                </div>
                <input
                  type="password"
                  value={pwConfirm}
                  onChange={(e) => setPwConfirm(e.target.value)}
                  className={`w-full pl-11 pr-10 py-3 rounded-xl bg-[#f8f9fc] dark:bg-[#16192a] border text-sm text-[#202020] dark:text-[#e2e8f0] outline-none focus:ring-1 transition-all ${pwConfirm && pwNew !== pwConfirm ? "border-[#ef4444] focus:border-[#ef4444] focus:ring-[#ef4444]" : "border-[#e2e8f0] dark:border-[#2d3348] focus:border-[#4f46e5] focus:ring-[#4f46e5]"}`}
                  placeholder={language === "lo" ? "ປ້ອນລະຫັດຜ່ານໃໝ່ອີກຄັ້ງ" : "Confirm new password"}
                />
                {pwConfirm && (
                  <span className="absolute right-4 top-1/2 -translate-y-1/2">
                    {pwNew === pwConfirm ? (
                      <CheckIcon className="w-5 h-5 text-[#22c55e]" />
                    ) : (
                      <AlertCircleIcon className="w-5 h-5 text-[#ef4444]" />
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>
          
          <div className="pt-2">
            <Button
              onClick={handlePasswordSave}
              disabled={pwLoading || !pwCurrent || !pwNew || pwNew !== pwConfirm || pwNew.length < 6}
              className="w-full bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-xl h-12 font-medium text-base gap-2"
            >
              {pwLoading ? (
                <Loader2Icon className="w-5 h-5 animate-spin" />
              ) : (
                <LockIcon className="w-5 h-5" />
              )}
              {language === "lo" ? "ບັນທຶກລະຫັດຜ່ານ" : "Save Password"}
            </Button>
            <div className="mt-4 text-center">
              <Button
                variant="link"
                onClick={() => setLocation("/profile")}
                className="text-sm text-[#64748b] hover:text-[#4f46e5]"
              >
                {language === "lo" ? "ຍົກເລີກ ແລະ ກັບຄືນ" : "Cancel and go back"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

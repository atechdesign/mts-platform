import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConstructionIcon, ArrowRightIcon } from "lucide-react";

interface FeatureItem {
  lo: string;
  en: string;
}

interface GenericModulePageProps {
  titleLo: string;
  titleEn: string;
  descLo: string;
  descEn: string;
  features: FeatureItem[];
  badgeLo?: string;
  badgeEn?: string;
}

export default function GenericModulePage({
  titleLo,
  titleEn,
  descLo,
  descEn,
  features,
  badgeLo = "ກຳລັງພັດທະນາ",
  badgeEn = "In Development",
}: GenericModulePageProps) {
  const { language } = useLanguage();
  const title = language === "lo" ? titleLo : titleEn;
  const desc = language === "lo" ? descLo : descEn;
  const badge = language === "lo" ? badgeLo : badgeEn;

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen">
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="flex items-center gap-3 mb-2">
          <Badge className="bg-[#fef9c3] text-[#854d0e] border-[#fde047] text-[11px] font-semibold px-2 py-0.5">
            {badge}
          </Badge>
        </div>
        <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white mb-2">
          {title}
        </h1>
        <p className="text-[14px] text-[#64748b] dark:text-[#94a3b8] mb-8">
          {desc}
        </p>

        <Card className="border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-8 shadow-none">
          <div className="flex flex-col items-center text-center gap-4 py-6">
            <div className="w-16 h-16 rounded-2xl bg-[#eef2ff] dark:bg-[#1e2035] flex items-center justify-center">
              <ConstructionIcon className="w-8 h-8 text-[#4f46e5]" />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-[#1e293b] dark:text-white mb-1 ">
                {language === "lo"
                  ? "ໂມດູນນີ້ກຳລັງຖືກພັດທະນາ"
                  : "This module is under development"}
              </h2>
              <p className="text-[13px] text-[#64748b] dark:text-[#94a3b8] ">
                {language === "lo"
                  ? "ຟັງຊັນດັ່ງລຸ່ມນີ້ຈະໄດ້ຮັບການປ່ອຍໃຊ້ໃນໄວໆນີ້"
                  : "The following features will be available soon"}
              </p>
            </div>
          </div>

          <div className="border-t border-[#e2e8f0] dark:border-[#2d3348] pt-6 mt-2">
            <h3 className="text-[13px] font-semibold text-[#475569] dark:text-[#94a3b8] uppercase tracking-wider mb-4">
              {language === "lo" ? "ຟັງຊັນທີ່ກຳລັງພັດທະນາ" : "Planned Features"}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {features.map((f, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 p-3 rounded-xl bg-[#f8faff] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348]"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#eef2ff] dark:bg-[#1e2035] flex items-center justify-center shrink-0">
                    <ArrowRightIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                  </div>
                  <span className="text-[13px] text-[#334155] dark:text-[#cbd5e1] ">
                    {language === "lo" ? f.lo : f.en}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

import { Alert, AlertDescription, AlertTitle } from "@admin/components/ui/alert";
import { Button } from "@admin/components/ui/button";
import { useLanguage } from "@admin/lib/useLanguage";
import translations, { t } from "@admin/lib/translations";

export const AlertNotificationSection = (): JSX.Element => {
  const { language } = useLanguage();
  const d = translations.dashboard;
  return (
    <Alert className="flex items-center justify-between p-5 w-full bg-red-50 rounded-xl border border-red-100 shadow-[0px_1px_2px_#0000000d]">
      <div className="inline-flex items-center gap-4">
        <img
          className="w-12 h-12"
          alt="Background"
          src="/figmaAssets/background-1.svg"
        />

        <div className="flex flex-col max-w-[422px] items-start gap-0.5">
          <AlertTitle className="font-bold text-mtsdangerdanger-01 text-base tracking-[0] leading-5">
            {t(d.alertTitle, language)}
          </AlertTitle>

          <AlertDescription className="text-[#b91c1ccc] text-sm font-normal tracking-[0] leading-5">
            <span>{t(d.alertDesc1, language)}</span>
            <span className="font-bold">{t(d.alertDesc2, language)}</span>
            <span>{t(d.alertDesc3, language)}</span>
          </AlertDescription>
        </div>
      </div>

      <Button className="inline-flex items-center gap-2 px-6 py-2.5 h-auto bg-red-600 rounded-lg hover:bg-red-700 shadow-[0px_2px_4px_-2px_#fecaca,0px_4px_6px_-1px_#fecaca]">
        <img alt="Container" src="/figmaAssets/container-8.svg" />
        <span className="font-bold text-white text-sm text-center tracking-[0] leading-5 whitespace-nowrap">
          {t(d.alertBtn, language)}
        </span>
      </Button>
    </Alert>
  );
};

import { useLanguage } from "@admin/lib/useLanguage";
import translations, { t } from "@admin/lib/translations";

export const HeaderSection = (): JSX.Element => {
  const { language } = useLanguage();
  const d = translations.dashboard;
  return (
    <header className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col items-start gap-3 pb-3 px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90 mt-[-9px] mb-[-9px]">
      <div className="flex flex-col items-start gap-1.5 w-full mt-[16px] mb-[16px]">
        <nav className="flex items-center w-full">
          <div className="inline-flex items-center gap-1.5">
            <span className="font-[number:var(--english-body1-16px-regular-font-weight)] text-mtsneutralneutral-04 text-[length:var(--english-body1-16px-regular-font-size)] tracking-[var(--english-body1-16px-regular-letter-spacing)] leading-[var(--english-body1-16px-regular-line-height)] whitespace-nowrap [font-style:var(--english-body1-16px-regular-font-style)]">
              {t(d.breadcrumbOverview, language)}
            </span>
          </div>
        </nav>

        <div className="flex h-10 items-center gap-1.5 w-full">
          <h1 className="flex items-center flex-1 font-[number:var(--english-h5-24px-semibold-font-weight)] text-mtsneutralneutral-05 text-[length:var(--english-h5-24px-semibold-font-size)] tracking-[var(--english-h5-24px-semibold-letter-spacing)] leading-[var(--english-h5-24px-semibold-line-height)] [font-style:var(--english-h5-24px-semibold-font-style)]">
            {t(d.pageTitle, language)}
          </h1>
        </div>
      </div>
    </header>
  );
};

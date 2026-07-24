import { useLanguage } from "@admin/lib/useLanguage";
import translations, { t } from "@admin/lib/translations";

export const RevenueSummarySection = (): JSX.Element => {
  const { language } = useLanguage();
  const d = translations.dashboard;
  return (
    <section className="flex flex-col items-start gap-3 w-full">
      <div className="flex flex-col items-start pl-4 w-full border-l-4 border-blue-800">
        <h2 className="font-bold text-slate-800 text-3xl tracking-[0] leading-9">
          {t(d.revSummaryTitle, language)}
        </h2>
      </div>

      <div className="flex flex-col items-start w-full">
        <p className="font-normal text-mtsneutralneutral-05 text-xl tracking-[0] leading-5">
          {t(d.revSummaryDesc, language)}
        </p>
      </div>
    </section>
  );
};

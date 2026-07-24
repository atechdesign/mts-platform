import { BuildingIcon, ReceiptIcon } from "lucide-react";
import { fmtLAKFull, fmtLAKShort } from "@/lib/currencyFormat";
import { useTranslation } from "@/lib/useTranslation";
import { PeriodBadge } from "@/components/DateRangeFilter";
import { SkeletonPanel } from "./DashboardSkeleton";

type TopObligationPayer = {
  rank: number;
  name: string;
  tin: string | null;
  customs: number;
  taxes: number;
  royalty: number;
  fees: number;
  concession: number;
  fines: number;
  total: number;
};

const formatCell = (value: number): string => {
  return value > 0 ? fmtLAKShort(value, 2) : "—";
};

export function TopObligationPayersChart({
  dashboardData,
  isLoading,
  periodLabel,
}: {
  dashboardData: any;
  isLoading: boolean;
  periodLabel?: string;
}) {
  const { t, currentLanguage } = useTranslation();
  const lo = currentLanguage === "lo";
  const rows: TopObligationPayer[] =
    dashboardData?.top_obligation_payers ?? [];
  const totalValue = rows.reduce((sum, row) => sum + row.total, 0);

  if (isLoading) {
    return (
      <SkeletonPanel
        className="h-[620px]"
        data-testid="card-top-obligation-payers-loading"
      />
    );
  }

  return (
    <div
      className="w-full rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4 sm:p-6 dark:border-[#2d3348] dark:bg-[#1a1d2e]"
      data-testid="card-top-obligation-payers"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eef2ff] dark:bg-[#1e1b4b]/40">
              <BuildingIcon className="h-4 w-4 text-[#4f46e5]" />
            </div>
            <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
              {t(
                "topObligationPayers.title",
                "Highest Obligation Payers",
              )}
            </h2>
          </div>
          <p className="pl-11 text-xs text-[#64748b] dark:text-[#94a3b8]">
            {t(
              "topObligationPayers.legend",
              "Breakdown by obligation type (LAK)",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <PeriodBadge label={periodLabel} />
          <div className="flex items-center gap-2 rounded-xl border border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] px-3 py-2 text-[#4f46e5] dark:border-[#3730a3]/40 dark:bg-[#1e1b4b]/30">
            <ReceiptIcon className="h-4 w-4 shrink-0" />
            <span
              className="text-xs font-extrabold tabular-nums"
              title={fmtLAKFull(totalValue)}
            >
              {fmtLAKShort(totalValue, 2)}
            </span>
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-[#94a3b8]">
          {t("noDataAvailable", "No data available")}
        </p>
      ) : (
        <>
          <div
            className="max-h-[560px] overflow-auto rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#cbd5e1]"
            data-testid="top-obligation-payers-scroll"
          >
            <table className="min-w-[1180px] w-full border-collapse text-xs">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#f8faff] text-[10px] font-bold uppercase tracking-wide text-[#64748b] dark:bg-[#111827] dark:text-[#94a3b8]">
                  <th className="w-[56px] border-b border-[#e2e8f0] dark:border-[#2d3348] px-3 py-3 text-left dark:border-[#2d3348]">
                    #
                  </th>
                  <th className="min-w-[260px] border-b border-[#e2e8f0] dark:border-[#2d3348] px-3 py-3 text-left dark:border-[#2d3348]">
                    {t("topObligationPayers.colCompany", "Company")}
                  </th>
                  <th className="border-b border-[#e2e8f0] dark:border-[#2d3348] px-3 py-3 text-right dark:border-[#2d3348]">
                    {t("topObligationPayers.colCustoms", "Customs")}
                  </th>
                  <th className="border-b border-[#e2e8f0] dark:border-[#2d3348] px-3 py-3 text-right dark:border-[#2d3348]">
                    {t("topObligationPayers.colTaxes", "Tax")}
                  </th>
                  <th className="border-b border-[#e2e8f0] dark:border-[#2d3348] px-3 py-3 text-right dark:border-[#2d3348]">
                    {t("topObligationPayers.colRoyalty", "Royalty")}
                  </th>
                  <th className="border-b border-[#e2e8f0] dark:border-[#2d3348] px-3 py-3 text-right dark:border-[#2d3348]">
                    {t("topObligationPayers.colFees", "Fees")}
                  </th>
                  <th className="border-b border-[#e2e8f0] dark:border-[#2d3348] px-3 py-3 text-right dark:border-[#2d3348]">
                    {t("topObligationPayers.colConcession", "Concession")}
                  </th>
                  <th className="border-b border-[#e2e8f0] dark:border-[#2d3348] px-3 py-3 text-right dark:border-[#2d3348]">
                    {t("topObligationPayers.colFines", "Fines")}
                  </th>
                  <th className="border-b border-[#e2e8f0] dark:border-[#2d3348] px-3 py-3 text-right dark:border-[#2d3348]">
                    {t("topObligationPayers.colTotal", "Total")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isTopThree = row.rank <= 3;
                  return (
                    <tr
                      key={`${row.rank}-${row.tin ?? row.name}`}
                      className="border-b border-[#eef2f7] bg-white dark:bg-[#1a1d2e] transition-colors hover:bg-[#f8faff] last:border-b-0 dark:border-[#2d3348] dark:bg-[#1a1d2e] dark:hover:bg-[#111827]"
                    >
                      <td className="px-3 py-3 align-middle">
                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                            isTopThree
                              ? "bg-[#4f46e5] text-white"
                              : "bg-[#e2e8f0] text-[#64748b] dark:bg-[#2d3348] dark:text-[#cbd5e1]"
                          }`}
                        >
                          {row.rank}
                        </div>
                      </td>
                      <td className="px-3 py-3 align-middle">
                        <p
                          className="max-w-[340px] truncate text-sm font-semibold leading-tight text-[#1e293b] dark:text-[#e2e8f0]"
                          title={row.name}
                        >
                          {row.name}
                        </p>
                        {row.tin && (
                          <p
                            className="mt-0.5 truncate font-mono text-[10px] leading-tight text-[#94a3b8]"
                            title={row.tin}
                          >
                            TIN: {row.tin}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-[#475569] dark:text-[#cbd5e1]" title={fmtLAKFull(row.customs)}>
                        {formatCell(row.customs)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-[#475569] dark:text-[#cbd5e1]" title={fmtLAKFull(row.taxes)}>
                        {formatCell(row.taxes)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-[#475569] dark:text-[#cbd5e1]" title={fmtLAKFull(row.royalty)}>
                        {formatCell(row.royalty)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-[#475569] dark:text-[#cbd5e1]" title={fmtLAKFull(row.fees)}>
                        {formatCell(row.fees)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-[#475569] dark:text-[#cbd5e1]" title={fmtLAKFull(row.concession)}>
                        {formatCell(row.concession)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-[#475569] dark:text-[#cbd5e1]" title={fmtLAKFull(row.fines)}>
                        {formatCell(row.fines)}
                      </td>
                      <td className="whitespace-nowrap bg-[#f8faff] px-3 py-3 text-right text-sm font-extrabold tabular-nums text-[#1e293b] dark:text-white dark:bg-[#111827] dark:text-white" title={fmtLAKFull(row.total)}>
                        {fmtLAKShort(row.total, 2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {rows.length > 10 && (
            <p className="mt-3 text-right text-[10px] text-[#94a3b8]">
              {rows.length}{" "}
              {lo
                ? "ລາຍການ — ເລື່ອນເພື່ອເບິ່ງເພີ່ມ"
                : "items — scroll for more"}
            </p>
          )}
        </>
      )}
    </div>
  );
}

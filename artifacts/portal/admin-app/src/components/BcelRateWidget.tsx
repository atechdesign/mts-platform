import { useQuery } from "@tanstack/react-query";
import { RefreshCwIcon, TrendingUpIcon } from "lucide-react";

interface BcelRate {
  success: boolean;
  buy: number;
  sell: number;
  source: string;
  cached: boolean;
  stale?: boolean;
  fetchedAt: string;
}

interface BcelRateWidgetProps {
  className?: string;
}

export function BcelRateWidget({ className = "" }: BcelRateWidgetProps) {
  const { data, isLoading, isError, refetch, isFetching } = useQuery<BcelRate>({
    queryKey: ["bcel-rate"],
    queryFn: async () => {
      const res = await fetch("/api/bcel/exchange-rate");
      if (!res.ok) throw new Error("Failed to fetch BCEL rate");
      return res.json();
    },
    refetchInterval: 15 * 60 * 1000,
    staleTime: 14 * 60 * 1000,
    retry: 2,
  });

  const fetchedTime = data?.fetchedAt
    ? new Date(data.fetchedAt).toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;
  const fetchedDate = data?.fetchedAt
    ? new Date(data.fetchedAt).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : null;

  if (isLoading) {
    return (
      <div
        className={`flex items-center gap-3 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-2xl px-4 py-2.5 animate-pulse ${className}`}
      >
        <div className="w-5 h-5 bg-[#e2e8f0] rounded-full" />
        <div className="w-28 h-5 bg-[#e2e8f0] rounded" />
      </div>
    );
  }

  if (isError && !data) {
    return (
      <button
        onClick={() => refetch()}
        className={`flex items-center gap-2 bg-[#fef2f2] border border-[#fecaca] rounded-2xl px-4 py-2.5 text-sm text-[#ef4444] font-medium ${className}`}
      >
        <RefreshCwIcon className="size-4" />
        <span className="">BCEL ບໍ່ສາມາດໂຫຼດໄດ້</span>
      </button>
    );
  }

  const sell = data?.sell ?? 0;
  const buy = data?.buy ?? 0;

  return (
    <div
      className={`flex items-center gap-3 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-2xl px-4 py-2 ${className}`}
    >
      {/* Icon */}
      <div className="w-8 h-8 rounded-xl bg-[#eef2ff] dark:bg-[#1e1b4b] flex items-center justify-center shrink-0">
        <TrendingUpIcon className="w-4 h-4 text-[#4f46e5]" />
      </div>

      {/* Label */}
      <div className="flex flex-col leading-none shrink-0">
        <span className="text-[11px] font-semibold text-[#059669] tracking-wide uppercase">
          ອັດຕາ BCEL
        </span>
        {fetchedDate && fetchedTime && (
          <span className="text-[10px] text-[#94a3b8] mt-0.5 whitespace-nowrap">
            {fetchedDate} · {fetchedTime}
          </span>
        )}
      </div>

      {/* Divider */}
      <div className="h-8 w-px bg-[#e2e8f0] dark:bg-[#2a2d3e] shrink-0" />

      {/* Sell rate (primary) */}
      <div className="flex flex-col leading-none shrink-0">
        <span className="text-[10px] text-[#94a3b8] mb-0.5">ຂາຍ (K/$)</span>
        <span className="font-extrabold text-lg text-[#1e293b] dark:text-[#f1f5f9] tabular-nums tracking-tight">
          {sell ? sell.toLocaleString("en-US") : "—"}
        </span>
      </div>

      {/* Divider */}
      <div className="h-8 w-px bg-[#e2e8f0] dark:bg-[#2a2d3e] shrink-0" />

      {/* Buy rate (secondary) */}
      <div className="flex flex-col leading-none shrink-0">
        <span className="text-[10px] text-[#94a3b8] mb-0.5">ຊື້ (K/$)</span>
        <span className="font-bold text-base text-[#64748b] dark:text-[#94a3b8] tabular-nums tracking-tight">
          {buy ? buy.toLocaleString("en-US") : "—"}
        </span>
      </div>

      {/* Refresh button */}
      <button
        onClick={() => refetch()}
        disabled={isFetching}
        title="ໂຫຼດໃໝ່"
        className="ml-1 w-7 h-7 flex items-center justify-center rounded-lg text-[#94a3b8] hover:text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#1e1b4b] transition-colors disabled:opacity-40 shrink-0"
      >
        <RefreshCwIcon
          className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`}
        />
      </button>
    </div>
  );
}

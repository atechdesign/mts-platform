import { useQuery } from "@tanstack/react-query";
import { RefreshCcw, LineChart } from "lucide-react";
import { formatNumber } from "@admin/lib/utils";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

interface FinancialSummary {
  royaltyTotal?: number;
  concessionTotal?: number;
  grandTotal?: number;
  royaltyCompanies?: number;
  concessionCompanies?: number;
  totalCompanies?: number;
}

interface RevenueSummary {
  status?: string;
  data?: {
    taxes?: number;
    concessions?: number;
    resources?: number;
    fees?: number;
    fines?: number;
  };
}

interface MonthlyRow {
  month: string;
  monthNum: number;
  concession: number;
  central: number;
  count: number;
}

function fmtKip(n?: number | string): string {
  if (n == null) return "—";
  const x = Number(String(n).replace(/,/g, ""));
  if (!Number.isFinite(x)) return "—";
  return `${x.toLocaleString()} ₭`;
}

function MofDashboardScreen() {
  const financialQ = useQuery<FinancialSummary>({
    queryKey: ["/api/financial-dashboard/summary"],
  });
  const revenueQ = useQuery<RevenueSummary>({
    queryKey: ["/api/gov-revenue/summary"],
  });
  const monthlyQ = useQuery<MonthlyRow[]>({
    queryKey: ["/api/financial-dashboard/monthly"],
  });

  const fin = financialQ.data ?? {};
  const rev = revenueQ.data?.data ?? {};
  const monthly = monthlyQ.data ?? [];
  const anyFetching =
    financialQ.isFetching || revenueQ.isFetching || monthlyQ.isFetching;

  return (
    <div className="flex-1 min-h-screen pt-20 px-6 pb-10 lg:pl-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">MOF Dashboard</h1>
            <p className="mt-1 text-sm text-[#64748b]">
              ໜ້າຈໍສຳລັບກະຊວງການເງິນ (Ministry of Finance)
            </p>
          </div>
          <button
            onClick={() => {
              financialQ.refetch();
              revenueQ.refetch();
              monthlyQ.refetch();
            }}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-[#e2e8f0] hover:bg-[#f8fafc]"
            disabled={anyFetching}
          >
            <RefreshCcw className={`w-4 h-4 ${anyFetching ? "animate-spin" : ""}`} />
            ໂຫລດໃໝ່
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          <Tile label="ລາຍຮັບລວມ" value={fmtKip(fin.grandTotal)} />
          <Tile label="ອາກອນ" value={fmtKip(rev.taxes)} />
          <Tile label="ຄ່າຊັບພະຍາກອນ" value={fmtKip(rev.resources)} />
          <Tile label="ຄ່າສຳປະທານ" value={fmtKip(rev.concessions)} />
          <Tile label="ຄ່າປັບ" value={fmtKip(rev.fines)} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Tile label="ບໍລິສັດທັງໝົດ" value={formatNumber(fin.totalCompanies ?? 0)} />
          <Tile label="ບໍລິສັດຈ່າຍຄ່າຊັບພະຍາກອນ" value={formatNumber(fin.royaltyCompanies ?? 0)} />
          <Tile label="ບໍລິສັດຈ່າຍຄ່າສຳປະທານ" value={formatNumber(fin.concessionCompanies ?? 0)} />
        </div>
        <div className="bg-white rounded-2xl border border-[#e2e8f0] p-6">
          <div className="flex items-center gap-2 mb-4">
            <LineChart className="w-5 h-5 text-[#4f46e5]" />
            <h2 className="font-medium">ລາຍຮັບລາຍເດືອນ</h2>
          </div>
          {monthlyQ.isLoading ? (
            <div className="py-10 text-center text-sm text-[#64748b]">
              ກຳລັງໂຫລດ...
            </div>
          ) : monthlyQ.isError ? (
            <div className="py-10 text-center text-sm text-rose-600">
              ໂຫລດຂໍ້ມູນບໍ່ສຳເລັດ
            </div>
          ) : !monthly.length ? (
            <div className="py-10 flex flex-col items-center gap-2 text-[#64748b]">
              <LineChart className="w-12 h-12 text-[#c7d2fe]" />
              <div className="text-sm">ຍັງບໍ່ມີຂໍ້ມູນລາຍຮັບລາຍເດືອນ</div>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={320}>
              <BarChart
                data={monthly}
                margin={{ top: 8, right: 8, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis
                  tick={{ fontSize: 12 }}
                  width={84}
                  tickFormatter={(v) => `$${Number(v).toLocaleString()}`}
                />
                <Tooltip
                  formatter={(v: number) => `$${Number(v).toLocaleString()}`}
                />
                <Legend />
                <Bar
                  dataKey="concession"
                  name="ຄ່າສຳປະທານ (USD)"
                  fill="#4f46e5"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="central"
                  name="ສ່ວນກາງ (USD)"
                  fill="#22c55e"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="bg-white rounded-xl border border-[#e2e8f0] p-4">
      <div className="text-xs text-[#64748b] mb-1">{label}</div>
      <div className="text-xl font-semibold">
        {typeof value === "number" || typeof value === "string" ? value : "—"}
      </div>
    </div>
  );
}

export { MofDashboardScreen };

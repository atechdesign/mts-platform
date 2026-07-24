import { useState, useEffect, useRef } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { Button } from "@/components/ui/button";
import {
  DatabaseIcon,
  PlayCircleIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  XCircleIcon,
  RefreshCwIcon,
  Trash2Icon,
  KeyIcon,
  EyeIcon,
  EyeOffIcon,
} from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type ImportStatus = {
  state: "idle" | "running" | "completed" | "error";
  step: string;
  progress: number;
  totalSteps: number;
  logs: string[];
  rowCounts: Record<string, number>;
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
};

const EXPECTED_COUNTS: Record<string, number> = {
  companies: 190,
  laofida_company_info: 519,
  concession_fees: 75,
  laofida_filing_info: 7892,
  laofida_tax_detail: 7892,
  laofida_smarttax: 17554,
};

const TABLE_LABELS: Record<string, string> = {
  companies: "ບໍລິສັດ (companies)",
  laofida_company_info: "ຂໍ້ມູນ LaoFIDA (laofida_company_info)",
  concession_fees: "ຄ່າສຳປະທານ (concession_fees)",
  laofida_filing_info: "ການຍື່ນອາກອນ (laofida_filing_info)",
  laofida_tax_detail: "ລາຍລະອຽດອາກອນ (laofida_tax_detail)",
  laofida_smarttax: "ພາສີ SmartTax (laofida_smarttax)",
};

export function ExcelImportPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { toast } = useToast();
  const qc = useQueryClient();

  const [showConfirm, setShowConfirm] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(() =>
    sessionStorage.getItem("importAdminToken"),
  );
  const [tokenEmail, setTokenEmail] = useState<string>(
    () => sessionStorage.getItem("importAdminEmail") ?? "",
  );

  const [status, setStatus] = useState<ImportStatus | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [status?.logs]);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  useEffect(() => {
    if (!adminToken) return;
    fetch(`${BASE}/api/import/status`, { credentials: "include",
      headers: { Authorization: `Bearer ${adminToken}` },
    })
      .then((r) => {
        if (r.status === 401 || r.status === 403) {
          setAdminToken(null);
          setTokenEmail("");
          sessionStorage.removeItem("importAdminToken");
          sessionStorage.removeItem("importAdminEmail");
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then((data: ImportStatus | null) => {
        if (!data) return;
        setStatus(data);
        if (data.state === "running") startPolling(adminToken);
      })
      .catch((err) => console.error("Failed to fetch templates", err));
  }, []);

  const startPolling = (token: string) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${BASE}/api/import/status`, { credentials: "include",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data: ImportStatus = await res.json();
          setStatus(data);
          if (data.state !== "running") {
            clearInterval(pollRef.current!);
            pollRef.current = null;
          }
        }
      } catch (err) { console.warn("[Ignored Error]", err); }
    }, 2000);
  };

  const requestToken = useMutation({
    mutationFn: async ({
      email,
      password,
    }: {
      email: string;
      password: string;
    }) => {
      const res = await fetch(`${BASE}/api/import/token`, { credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Authentication failed");
      }
      return res.json() as Promise<{ token: string; role: string }>;
    },
    onSuccess: (data) => {
      setAdminToken(data.token);
      setTokenEmail(email);
      sessionStorage.setItem("importAdminToken", data.token);
      sessionStorage.setItem("importAdminEmail", email);
      setEmail("");
      setPassword("");
      toast({
        variant: "success",
        title: "ຮັບ Token ສຳເລັດ",
        description: `ໄດ້ຮັບສິດ ${data.role} ແລ້ວ`,
      });
    },
    onError: (err: Error) => {
      toast({
        title: "ການຢືນຢັນລົ້ມເຫລວ",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const startImport = useMutation({
    mutationFn: async () => {
      if (!adminToken) throw new Error("No admin token");
      const res = await fetch(`${BASE}/api/import/excel`, { credentials: "include",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to start import");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "ເລີ່ມ Import ແລ້ວ",
        description: "ກຳລັງ Import ຂໍ້ມູນ...",
      });
      setShowConfirm(false);
      startPolling(adminToken!);
    },
    onError: (err: Error) => {
      toast({
        title: "ຜິດພາດ",
        description: err.message,
        variant: "destructive",
      });
      setShowConfirm(false);
      if (err.message.includes("expired") || err.message.includes("Invalid")) {
        setAdminToken(null);
      }
    },
  });

  const isRunning = status?.state === "running";
  const isCompleted = status?.state === "completed";
  const isError = status?.state === "error";

  const progressPct = status
    ? Math.round((status.progress / status.totalSteps) * 100)
    : 0;

  return (
    <div className="flex flex-col gap-6 px-6 pb-6 pt-[80px] max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#1e293b] dark:text-white  flex items-center gap-2">
            <DatabaseIcon className="w-5 h-5 text-[#4f46e5]" />
            {isLo ? "Import ຂໍ້ມູນຈາກ Excel" : "Import Data from Excel"}
          </h1>
          <p className="text-sm text-[#64748b] mt-1 ">
            {isLo
              ? "ລຶບຂໍ້ມູນເກົ່າທັງໝົດ ແລ້ວ Import ຂໍ້ມູນໃໝ່ຈາກ 6 ໄຟລ໌ Excel (~26,000+ rows)"
              : "Clear all old data and import new data from 6 Excel files (~26,000+ rows)"}
          </p>
        </div>
        {adminToken && (
          <Button
            onClick={() => setShowConfirm(true)}
            disabled={isRunning}
            className="h-9 gap-2 px-4 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm  shrink-0"
          >
            {isRunning ? (
              <RefreshCwIcon className="w-4 h-4 animate-spin" />
            ) : (
              <PlayCircleIcon className="w-4 h-4" />
            )}
            {isRunning ? "ກຳລັງ Import..." : "Import ຂໍ້ມູນໃໝ່"}
          </Button>
        )}
      </div>

      {/* Warning */}
      <div className="bg-[#fffbeb] border border-[#fcd34d] rounded-xl p-4 flex gap-3">
        <AlertTriangleIcon className="w-5 h-5 text-[#d97706] shrink-0 mt-0.5" />
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-[#92400e] ">
            ⚠️ ຄຳເຕືອນ: ຂໍ້ມູນເກົ່າຈະຖືກລຶບທັງໝົດ
          </p>
          <p className="text-xs text-[#78350f]  leading-relaxed">
            ການ Import ຈະ TRUNCATE ຕາຕະລາງ 6 ຕາຕະລາງ ກ່ອນ ແລ້ວ Import ຂໍ້ມູນໃໝ່.
            ຕ້ອງໃຊ້ລະຫັດ Admin ຫຼື Super Admin ເພື່ອດຳເນີນການ.
          </p>
        </div>
      </div>

      {/* Auth Block */}
      {!adminToken ? (
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5">
          <p className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3  flex items-center gap-2">
            <KeyIcon className="w-4 h-4 text-[#4f46e5]" />
            ຢືນຢັນຕົວຕົນ Admin
          </p>
          <div className="flex flex-col gap-3">
            <div>
              <label className="text-xs text-[#64748b]  mb-1 block">
                ອີເມວ Admin
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@mts.com"
                className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-[#1e293b] dark:text-white outline-none focus:ring-2 focus:ring-[#4f46e5] "
              />
            </div>
            <div>
              <label className="text-xs text-[#64748b]  mb-1 block">
                ລະຫັດຜ່ານ
              </label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && email && password)
                      requestToken.mutate({ email, password });
                  }}
                  placeholder="••••••••"
                  className="w-full h-9 px-3 pr-10 text-sm rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-[#1e293b] dark:text-white outline-none focus:ring-2 focus:ring-[#4f46e5]"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]"
                >
                  {showPw ? (
                    <EyeOffIcon className="w-4 h-4" />
                  ) : (
                    <EyeIcon className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            <Button
              onClick={() => requestToken.mutate({ email, password })}
              disabled={requestToken.isPending || !email || !password}
              className="h-9 gap-2 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm "
            >
              {requestToken.isPending ? (
                <RefreshCwIcon className="w-4 h-4 animate-spin" />
              ) : (
                <KeyIcon className="w-4 h-4" />
              )}
              ຂໍສິດ Admin
            </Button>
          </div>
        </div>
      ) : (
        <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2Icon className="w-4 h-4 text-[#16a34a] shrink-0" />
            <span className="text-sm text-[#166534] ">
              ຢືນຢັນສຳເລັດ: <strong>{tokenEmail}</strong>
            </span>
          </div>
          <button
            className="text-xs text-[#64748b] hover:text-[#1e293b] dark:text-white "
            onClick={() => {
              setAdminToken(null);
              setTokenEmail("");
              sessionStorage.removeItem("importAdminToken");
              sessionStorage.removeItem("importAdminEmail");
            }}
          >
            ອອກ
          </button>
        </div>
      )}

      {/* Progress / Status */}
      {status && status.state !== "idle" && (
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                {isRunning && (
                  <RefreshCwIcon className="w-4 h-4 text-[#4f46e5] animate-spin" />
                )}
                {isCompleted && (
                  <CheckCircle2Icon className="w-4 h-4 text-[#16a34a]" />
                )}
                {isError && <XCircleIcon className="w-4 h-4 text-[#ef4444]" />}
                <span
                  className={`text-sm font-semibold  ${
                    isCompleted
                      ? "text-[#16a34a]"
                      : isError
                        ? "text-[#ef4444]"
                        : "text-[#1e293b] dark:text-white"
                  }`}
                >
                  {isRunning
                    ? "ກຳລັງ Import..."
                    : isCompleted
                      ? "Import ສຳເລັດ"
                      : isError
                        ? "Import ຜິດພາດ"
                        : ""}
                </span>
              </div>
              <span className="text-xs text-[#64748b]">{progressPct}%</span>
            </div>
            <div className="w-full h-2 bg-[#f1f5f9] dark:bg-[#0f111a] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isCompleted
                    ? "bg-[#16a34a]"
                    : isError
                      ? "bg-[#ef4444]"
                      : "bg-[#4f46e5]"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {status.step && (
              <p className="text-xs text-[#64748b] mt-1.5 ">{status.step}</p>
            )}
            {isError && status.error && (
              <p className="text-xs text-[#ef4444] mt-1.5 ">
                ❌ {status.error}
              </p>
            )}
          </div>

          {status.logs.length > 0 && (
            <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <p className="text-xs font-semibold text-[#64748b] mb-2 ">Log</p>
              <div className="bg-[#0f172a] rounded-lg p-3 h-48 overflow-y-auto font-mono text-xs text-[#94a3b8] space-y-0.5">
                {status.logs.map((line, i) => (
                  <div
                    key={i}
                    className={`leading-relaxed ${
                      line.includes("✅")
                        ? "text-[#4ade80]"
                        : line.includes("❌")
                          ? "text-[#f87171]"
                          : line.includes("Step")
                            ? "text-[#60a5fa]"
                            : "text-[#94a3b8]"
                    }`}
                  >
                    {line}
                  </div>
                ))}
                <div ref={logsEndRef} />
              </div>
            </div>
          )}

          {isCompleted && Object.keys(status.rowCounts).length > 0 && (
            <div className="px-5 py-4">
              <p className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3 ">
                ✅ ສະຫຼຸບ Row Counts
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {Object.entries(status.rowCounts).map(([table, count]) => {
                  const expected = EXPECTED_COUNTS[table];
                  const ok = !expected || count === expected;
                  return (
                    <div
                      key={table}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-lg border ${
                        ok
                          ? "bg-[#f0fdf4] border-[#bbf7d0] dark:bg-[#052e16]/30 dark:border-[#166534]"
                          : "bg-[#fef2f2] border-[#fecaca] dark:bg-[#450a0a]/30 dark:border-[#7f1d1d]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {ok ? (
                          <CheckCircle2Icon className="w-3.5 h-3.5 text-[#16a34a] shrink-0" />
                        ) : (
                          <AlertTriangleIcon className="w-3.5 h-3.5 text-[#ef4444] shrink-0" />
                        )}
                        <span className="text-xs text-[#1e293b] dark:text-white ">
                          {TABLE_LABELS[table] ?? table}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-sm font-bold ${ok ? "text-[#16a34a]" : "text-[#ef4444]"}`}
                        >
                          {count.toLocaleString()}
                        </span>
                        {expected && (
                          <span className="text-xs text-[#94a3b8]">
                            / {expected.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Idle placeholder */}
      {(!status || status.state === "idle") && (
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl px-5 py-10 flex flex-col items-center gap-3 text-center">
          <DatabaseIcon className="w-10 h-10 text-[#c7d2fe]" />
          <p className="text-sm text-[#64748b] ">
            {adminToken
              ? 'ກົດ "Import ຂໍ້ມູນໃໝ່" ເພື່ອເລີ່ມ Import'
              : "ຢືນຢັນຕົວຕົນ Admin ກ່ອນ"}
          </p>
        </div>
      )}

      {/* Expected counts reference */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl px-5 py-4">
        <p className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3 ">
          ຈຳນວນ Rows ທີ່ຄາດໝາຍ
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {Object.entries(EXPECTED_COUNTS).map(([table, count]) => (
            <div
              key={table}
              className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348]"
            >
              <span className="text-xs text-[#64748b]  truncate mr-2">
                {table}
              </span>
              <span className="text-xs font-bold text-[#4f46e5] shrink-0">
                {count.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Confirm Dialog */}
      {showConfirm && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
            <div className="px-6 py-6 flex flex-col items-center gap-4 text-center">
              <div className="w-14 h-14 bg-[#fef2f2] rounded-full flex items-center justify-center">
                <Trash2Icon className="w-7 h-7 text-[#ef4444]" />
              </div>
              <div>
                <h2 className="font-bold text-[#1e293b] dark:text-white text-lg ">
                  ຢືນຢັນການ Import ຂໍ້ມູນ
                </h2>
                <p className="text-sm text-[#64748b] mt-2  leading-relaxed">
                  ການກະທຳນີ້ຈະ{" "}
                  <strong className="text-[#ef4444]">ລຶບຂໍ້ມູນທັງໝົດ</strong> ໃນ
                  6 ຕາຕະລາງ ແລ້ວ Import ຂໍ້ມູນໃໝ່ຈາກ Excel.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 px-6 pb-6">
              <Button
                variant="outline"
                className="flex-1 h-10 text-sm rounded-lg border-[#e2e8f0] dark:border-[#2d3348] "
                onClick={() => setShowConfirm(false)}
                disabled={startImport.isPending}
              >
                ຍົກເລີກ
              </Button>
              <Button
                className="flex-1 h-10 text-sm rounded-lg bg-[#ef4444] hover:bg-[#dc2626] text-white  gap-1.5"
                onClick={() => startImport.mutate()}
                disabled={startImport.isPending}
              >
                {startImport.isPending ? (
                  <RefreshCwIcon className="w-4 h-4 animate-spin" />
                ) : (
                  <PlayCircleIcon className="w-4 h-4" />
                )}
                ຢືນຢັນ Import
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

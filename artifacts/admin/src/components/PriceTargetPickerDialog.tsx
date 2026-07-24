import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CheckIcon, LoaderIcon, RefreshCwIcon, TargetIcon, XIcon } from "lucide-react";

interface OcrResponse {
  ok?: boolean;
  error?: string;
  candidates?: number[];
  primary?: number | null;
  ocrText?: string;
  imageBase64?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string;
  selector?: string;
  /** Currently saved target value — highlighted as 📌 if it matches a candidate. */
  currentTarget?: number | null;
  /** Called when the admin clicks a candidate to pin it. */
  onPick: (value: number) => void;
  /** Optional title — defaults to "ເລືອກຄ່າເປົ້າໝາຍ" */
  title?: string;
  /** Optional human label for the mineral being configured (e.g. "ຄຳ"). */
  mineralLabel?: string;
}

/**
 * Build a short text snippet showing where `value` appears in `ocrText`.
 * Tries a couple of common formattings (with/without commas, with/without
 * trailing zeros) before giving up — Tesseract usually emits the number
 * as it appears on the page, which on kitco/LME is comma-separated.
 */
/** Pull the hostname for the loading message without exploding when
 * the admin saved a bare hostname like "www.kitco.com" instead of a
 * full URL — `new URL()` throws on those, and an unhandled throw in
 * a render path crashes the whole dialog. */
function safeHostname(raw: string | undefined): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return "—";
  const withProto = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    return new URL(withProto).hostname;
  } catch {
    return trimmed;
  }
}

/**
 * Translate a raw upstream OCR error into a Lao message that a non-technical
 * admin can act on. Keeps the raw string available behind a disclosure for
 * developers — see the error display block below.
 *
 * Categories:
 * - Element-stability — Playwright found the selector but the matched node
 *   detached during the font-load → scroll → stability wait (common on live
 *   price pages like kitco / lme that re-render every few seconds).
 * - Navigation/timeout — the page itself never loaded (DNS, 4xx/5xx, or
 *   the site is too slow for the upstream's default timeout).
 * - Proxy/network — the OCR service itself is unreachable.
 * - Empty OCR — page loaded but Tesseract found no numbers.
 */
function friendlyOcrError(raw: string, hostname: string): string {
  if (
    /Element is not |not attached to the DOM|waiting for element|waiting for selector|screenshot failed/i.test(
      raw,
    )
  ) {
    return `ໜ້າເວັບ ${hostname} ປ່ຽນຂໍ້ມູນຢູ່ຕະຫລອດ (live price refresh) ເຮັດໃຫ້ Playwright ຖ່າຍຮູບ element ບໍ່ທັນ. ກົດ "Capture ໃໝ່" ອີກຄັ້ງ — ສ່ວນຫລາຍສຳເລັດໃນຄັ້ງສອງ ຫລື ສາມ.`;
  }
  if (/(navigation|timeout).*exceeded|net::ERR_|ERR_NAME_NOT_RESOLVED|page.*closed/i.test(raw)) {
    return `ໂຫຼດໜ້າເວັບ ${hostname} ບໍ່ໄດ້. ກວດສອບວ່າ URL ໃນ /formula-management ຖືກຕ້ອງ ແລະ ໜ້າເວັບເຂົ້າເຖິງໄດ້ຈາກ browser ປົກກະຕິ.`;
  }
  if (/OCR proxy failed|ECONNREFUSED|fetch failed|HTTP 5\d\d/i.test(raw)) {
    return `ບໍ່ສາມາດຕິດຕໍ່ບໍລິການ OCR ໄດ້. ກະລຸນາລອງໃໝ່ໃນອີກສັກຄູ່ ຫລື ແຈ້ງ admin ລະບົບ.`;
  }
  if (/HTTP 4\d\d|404|403|401/i.test(raw)) {
    return `ໜ້າເວັບ ${hostname} ບໍ່ໃຫ້ເຂົ້າເຖິງ. ກວດສອບວ່າ URL ຖືກຕ້ອງ ແລະ ສາທາລະນະ (ບໍ່ຕ້ອງ login).`;
  }
  if (/no.*candidate|ບໍ່ພົບເລກລາຄາ|no text|empty/i.test(raw)) {
    return `OCR ບໍ່ພົບເລກລາຄາໃນຮູບ. ກວດສອບວ່າໜ້າເວັບແສດງເລກລາຄາແທ້ ແລະ ບໍ່ຖືກບັງ (popup, cookie banner).`;
  }
  return `ດຶງຂໍ້ມູນຈາກ ${hostname} ບໍ່ສຳເລັດ. ກວດສອບ URL ໃນ /formula-management ຫລື ກົດ "Capture ໃໝ່".`;
}

function extractContext(ocrText: string, value: number): string {
  if (!ocrText) return "";
  const variants = [
    value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    value.toLocaleString("en-US"),
    String(value),
    value.toFixed(1),
    value.toFixed(0),
  ];
  for (const v of variants) {
    const idx = ocrText.indexOf(v);
    if (idx === -1) continue;
    const start = Math.max(0, idx - 40);
    const end = Math.min(ocrText.length, idx + v.length + 40);
    const before = ocrText.slice(start, idx).replace(/\s+/g, " ").trim();
    const after = ocrText.slice(idx + v.length, end).replace(/\s+/g, " ").trim();
    return `…${before} ⟪${v}⟫ ${after}…`;
  }
  return "";
}

export function PriceTargetPickerDialog({
  open,
  onOpenChange,
  url,
  selector,
  currentTarget,
  onPick,
  title,
  mineralLabel,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<OcrResponse | null>(null);
  const [selectorFellBack, setSelectorFellBack] = useState(false);

  const fetchOnce = useCallback(
    async (useSelector: string | undefined): Promise<OcrResponse> => {
      // Admins often paste a bare hostname like "www.kitco.com" — the
      // upstream OCR service rejects those, so normalize to a full URL
      // before sending. Mirrors what getPriceSourceUrl() does for the
      // Refresh path.
      const trimmed = url.trim();
      const fullUrl = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;
      const res = await fetch("/api/ocr-screenshot", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: fullUrl,
          selector: useSelector || undefined,
          lang: "en",
        }),
      });
      const json = (await res.json()) as OcrResponse;
      if (!json?.ok) {
        throw new Error(json?.error ?? `HTTP ${res.status}`);
      }
      return json;
    },
    [url],
  );

  const runCapture = useCallback(async () => {
    if (!url) {
      setError("URL ແຫຼ່ງລາຄາ ບໍ່ໄດ້ກຳນົດ");
      return;
    }
    setLoading(true);
    setError(null);
    setData(null);
    setSelectorFellBack(false);
    try {
      // Upstream's selector engine only supports exact class names —
      // anything else (attribute selectors, structural selectors, or
      // a stale class hash after a kitco/LME redeploy) either silently
      // returns 0 candidates OR throws "Element is not attached to the
      // DOM" when the matched node gets re-rendered during Playwright's
      // font-load → scroll → stability wait. Auto-retry without the
      // selector so the admin gets SOMETHING to pick from rather than
      // an empty list or a cryptic Playwright stack trace.
      const hasSelector = !!(selector && selector.trim());
      let didFallback = false;
      let json: OcrResponse;
      try {
        json = await fetchOnce(selector);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const isSelectorIssue =
          hasSelector &&
          /Element is not |not attached to the DOM|waiting for element|waiting for selector|screenshot failed/i.test(
            msg,
          );
        if (!isSelectorIssue) throw err;
        json = await fetchOnce(undefined);
        didFallback = true;
      }
      const noCandidates = !json.candidates || json.candidates.length === 0;
      if (hasSelector && !didFallback && noCandidates) {
        json = await fetchOnce(undefined);
        didFallback = true;
      }
      if (didFallback) setSelectorFellBack(true);
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [url, selector, fetchOnce]);

  // Auto-run when dialog first opens — admin gets fresh candidates the
  // moment they click "Pick from screenshot". Re-runs require the manual
  // Refresh button so a slow upstream doesn't get hammered.
  useEffect(() => {
    if (open && !data && !loading) {
      runCapture();
    }
    if (!open) {
      setData(null);
      setError(null);
      setLoading(false);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const candidates = useMemo(() => {
    const arr = Array.isArray(data?.candidates) ? data!.candidates : [];
    return arr.filter((n): n is number => typeof n === "number");
  }, [data]);

  const ocrText = data?.ocrText ?? "";

  const handlePick = (value: number) => {
    onPick(value);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col p-0"
        data-testid="price-target-picker-dialog"
      >
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
          <DialogTitle className="flex items-center gap-2 text-base">
            <TargetIcon className="size-4 text-[#4f46e5]" />
            {title ?? "ເລືອກຄ່າເປົ້າໝາຍ Capture & OCR"}
            {mineralLabel && (
              <span className="text-xs font-normal text-[#94a3b8]">
                · {mineralLabel}
              </span>
            )}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
            ກົດເລືອກຄ່າທີ່ຕ້ອງການ — ລະບົບຈະຈື່ໄວ້ ແລ້ວ Capture ຄັ້ງຕໍ່ໄປຈະເລືອກຄ່າທີ່ໃກ້ກັບເປົ້າໝາຍນີ້ໂດຍອັດຕະໂນມັດ
          </DialogDescription>
          <div className="mt-2 text-[10px] font-mono text-[#94a3b8] dark:text-[#64748b] truncate">
            <div>URL: {url || <em>ບໍ່ໄດ້ກຳນົດ</em>}</div>
            {selector && <div>Selector: {selector}</div>}
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-auto px-5 py-4 space-y-4">
          {loading && (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-[#64748b]">
              <LoaderIcon className="size-6 animate-spin text-[#4f46e5]" />
              <p className="text-sm">ກຳລັງດຶງຂໍ້ມູນຈາກ {safeHostname(url)} …</p>
              <p className="text-[10px] text-[#94a3b8]">ໃຊ້ເວລາ 5-30 ວິນາທີ</p>
            </div>
          )}

          {error && !loading && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-950/20 p-4">
              <p className="text-sm font-semibold text-red-700 dark:text-red-400">
                ດຶງຂໍ້ມູນບໍ່ສຳເລັດ
              </p>
              <p className="text-xs text-red-700 dark:text-red-300 mt-1.5 leading-relaxed">
                {friendlyOcrError(error, safeHostname(url))}
              </p>
              <details className="mt-2 group">
                <summary className="text-[10px] text-red-500/80 dark:text-red-500/70 cursor-pointer hover:text-red-700 dark:hover:text-red-400 select-none">
                  ລາຍລະອຽດເທັກນິກ (ສຳລັບ developer)
                </summary>
                <p className="text-[10px] text-red-500 dark:text-red-400 mt-1 break-words font-mono whitespace-pre-wrap">
                  {error}
                </p>
              </details>
            </div>
          )}

          {data && !loading && (
            <>
              {selectorFellBack && (
                <div className="rounded-lg border border-amber-300 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/20 p-2.5">
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 font-semibold flex items-center gap-1">
                    <span aria-hidden="true">⚠</span>
                    Selector ບໍ່ພົບ element — ສະແກນໜ້າເຕັມແທນ
                  </p>
                  <p className="text-[10px] text-amber-700 dark:text-amber-400 mt-0.5">
                    Selector ທີ່ຕັ້ງໄວ້ບໍ່ match ກັບອັນໃດໃນໜ້າເວັບ. ປັກໝຸດຄ່າທີ່ຖືກຕ້ອງຈາກລາຍການລຸ່ມນີ້ — Capture ຄັ້ງຕໍ່ໄປຈະໃຊ້ໜ້າເຕັມ + ເປົ້າໝາຍນີ້ເພື່ອເລືອກໃຫ້ອັດຕະໂນມັດ
                  </p>
                </div>
              )}
              {data.imageBase64 && (
                <div className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden bg-white dark:bg-[#1a1d2e]">
                  <img
                    src={data.imageBase64}
                    alt="captured screenshot"
                    className="w-full max-h-72 object-contain"
                    data-testid="picker-screenshot"
                  />
                </div>
              )}

              <div>
                <p className="text-[11px] font-semibold text-[#1e293b] dark:text-white mb-2 flex items-center gap-2">
                  <span>ຕົວເລືອກທີ່ OCR ພົບ</span>
                  <span className="text-[10px] text-[#94a3b8] font-normal tabular-nums">
                    · {candidates.length} ຄ່າ
                  </span>
                </p>
                {candidates.length === 0 ? (
                  <p className="text-xs text-[#94a3b8] italic">OCR ບໍ່ພົບເລກລາຄາໃນຮູບ</p>
                ) : (
                  <div className="space-y-1.5">
                    {candidates.map((n, idx) => {
                      const context = extractContext(ocrText, n);
                      const isCurrent =
                        currentTarget != null && Math.abs(currentTarget - n) < 0.001;
                      return (
                        <button
                          type="button"
                          key={`${n}-${idx}`}
                          onClick={() => handlePick(n)}
                          className={`w-full text-left rounded-lg border px-3 py-2 transition-all hover:bg-[#eef2ff] dark:hover:bg-[#1e1b4b]/40 hover:border-[#4f46e5] ${
                            isCurrent
                              ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#1e1b4b]/40 ring-1 ring-[#4f46e5]/30"
                              : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#161a2c]"
                          }`}
                          data-testid={`picker-candidate-${n}`}
                        >
                          <div className="flex items-center gap-2">
                            {isCurrent && (
                              <span
                                className="text-base"
                                aria-label="currently pinned"
                                title="ປັກໝຸດໄວ້ປະຈຸບັນ"
                              >
                                📌
                              </span>
                            )}
                            <span className="text-base font-bold tabular-nums text-[#1e293b] dark:text-white">
                              {n.toLocaleString()}
                            </span>
                            {idx === 0 && (
                              <span className="text-[9px] uppercase tracking-wider text-amber-600 dark:text-amber-400 font-semibold ml-auto">
                                OCR primary
                              </span>
                            )}
                          </div>
                          {context ? (
                            <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8] mt-1 font-mono break-words">
                              {context}
                            </p>
                          ) : (
                            <p className="text-[10px] text-[#cbd5e1] dark:text-[#475569] mt-1 italic">
                              (ບໍ່ພົບ context ໃນ OCR text)
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <DialogFooter className="px-5 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={runCapture}
            disabled={loading || !url}
            className="gap-1.5"
            data-testid="picker-refresh-btn"
          >
            <RefreshCwIcon className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            Capture ໃໝ່
          </Button>
          {currentTarget != null && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onPick(0);
                onOpenChange(false);
              }}
              className="gap-1.5 text-[#dc2626] hover:text-[#dc2626]"
              data-testid="picker-clear-btn"
            >
              <XIcon className="size-3.5" />
              ລ້າງເປົ້າໝາຍ
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="gap-1.5"
            data-testid="picker-close-btn"
          >
            <CheckIcon className="size-3.5" />
            ປິດ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

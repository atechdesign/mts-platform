/**
 * BulkActionBar — Gmail-style contextual toolbar.
 * ─────────────────────────────────────────────────────────────────
 * Shown in place of a list page's search/filter row when the user has
 * checked at least one item. Hosts the bulk actions (delete, mark as
 * read, download) plus a count chip and a cancel button to drop the
 * selection. Action handlers are passed in by the parent and may be
 * undefined for actions that don't apply to a given module.
 *
 * Layout matches the chrome of CompanyManagementPage's table card so
 * it can be dropped into the same slot as the search row without
 * changing the surrounding container's padding/border. Animation: a
 * short fade so the swap doesn't jump.
 */
import {
  Trash2 as TrashIcon,
  CheckCheck as MarkReadIcon,
  Download as DownloadIcon,
  X as XIcon,
  Loader2 as SpinnerIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";


export interface BulkActionBarProps {
  /** Number of currently-selected rows. Drives the count chip. */
  count: number;
  /** Cancel/X button — must clear the selection. */
  onCancel: () => void;
  /** Optional bulk actions. Hide the corresponding button when omitted. */
  onDelete?: () => void;
  onMarkRead?: () => void;
  onDownload?: () => void;
  /** Per-action busy flags so the button can show a spinner. */
  busyDelete?: boolean;
  busyMarkRead?: boolean;
  busyDownload?: boolean;
  /** Override the surface label, e.g. "ບໍລິສັດ" / "ບັນທຶກ". Defaults
   *  to a generic "ລາຍການ" / "items". */
  itemLabelLao?: string;
  itemLabelEn?: string;
}

export function BulkActionBar({
  count,
  onCancel,
  onDelete,
  onMarkRead,
  onDownload,
  busyDelete,
  busyMarkRead,
  busyDownload,
  itemLabelLao,
  itemLabelEn,
}: BulkActionBarProps) {
  const { language } = useLanguage();
  const lo = language === "lo";
  const itemLabel = lo ? itemLabelLao ?? "ລາຍການ" : itemLabelEn ?? "items";
  const anyBusy = !!(busyDelete || busyMarkRead || busyDownload);

  return (
    <div
      className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between animate-in fade-in slide-in-from-top-2 duration-200"
      data-testid="bulk-action-bar"
      role="toolbar"
      aria-label={lo ? "ການກະທຳແບບກຸ່ມ" : "Bulk actions"}
    >
      {/* Selection count chip + cancel */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={anyBusy}
          className="size-9 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#dc2626] disabled:opacity-50 transition-colors flex items-center justify-center"
          title={lo ? "ຍົກເລີກການເລືອກ" : "Cancel selection"}
          data-testid="btn-bulk-cancel"
        >
          <XIcon className="size-4" />
        </button>
        <div className="px-3 h-9 rounded-lg bg-[#eef2ff] text-[#4f46e5] inline-flex items-center gap-2 text-sm font-semibold">
          <span className="tabular-nums">{formatNumber(count)}</span>
          <span className="text-[#4f46e5]/80 font-normal">
            {lo ? `${itemLabel}ທີ່ເລືອກ` : `selected ${itemLabel}`}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {onMarkRead && (
          <Button
            variant="outline"
            onClick={onMarkRead}
            disabled={anyBusy}
            className="h-9 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] hover:bg-[#f0fdf4] hover:text-[#16a34a] hover:border-[#16a34a] gap-1.5 text-xs"
            data-testid="btn-bulk-mark-read"
          >
            {busyMarkRead ? (
              <SpinnerIcon className="size-4 animate-spin" />
            ) : (
              <MarkReadIcon className="size-4" />
            )}
            <span>{lo ? "ໝາຍວ່າອ່ານແລ້ວ" : "Mark as read"}</span>
          </Button>
        )}
        {onDownload && (
          <Button
            variant="outline"
            onClick={onDownload}
            disabled={anyBusy}
            className="h-9 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4f46e5] hover:border-[#4f46e5] gap-1.5 text-xs"
            data-testid="btn-bulk-download"
          >
            {busyDownload ? (
              <SpinnerIcon className="size-4 animate-spin" />
            ) : (
              <DownloadIcon className="size-4" />
            )}
            <span>{lo ? "ດາວໂຫຼດ" : "Download"}</span>
          </Button>
        )}
        {onDelete && (
          <Button
            variant="outline"
            onClick={onDelete}
            disabled={anyBusy}
            className="h-9 px-3 rounded-lg border-[#fecaca] bg-white dark:bg-[#1a1d2e] text-[#dc2626] hover:bg-[#fef2f2] hover:border-[#dc2626] gap-1.5 text-xs"
            data-testid="btn-bulk-delete"
          >
            {busyDelete ? (
              <SpinnerIcon className="size-4 animate-spin" />
            ) : (
              <TrashIcon className="size-4" />
            )}
            <span>{lo ? "ລຶບທີ່ເລືອກ" : "Delete selected"}</span>
          </Button>
        )}
      </div>
    </div>
  );
}

/* ─── Re-usable checkbox cell components ─────────────────────────────
 * Tiny presentational helpers so per-table integration code stays
 * short. Both stay accessible (proper labels, keyboard activation)
 * because they render real <input type="checkbox"> under the hood.
 */

export interface BulkCheckboxProps {
  checked: boolean;
  /** When true, render as the indeterminate "some selected" state. */
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
  /** Stop click bubbling to the row container so a row-level click
   *  handler (navigate to detail, expand, etc.) doesn't fire. */
  stopRowPropagation?: boolean;
}

export function BulkCheckbox({
  checked,
  indeterminate,
  onChange,
  ariaLabel,
  disabled,
  stopRowPropagation = true,
}: BulkCheckboxProps) {
  return (
    <label
      className="inline-flex items-center justify-center size-5 cursor-pointer"
      onClick={(e) => {
        if (stopRowPropagation) e.stopPropagation();
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        ref={(el) => {
          if (el) el.indeterminate = !!indeterminate && !checked;
        }}
        aria-label={ariaLabel}
        // accent-color overrides the OS-level accent (red on some macOS
        // setups) so the checked / indeterminate fill renders MTS primary.
        style={{ accentColor: "#4f46e5" }}
        className="size-4 rounded border-[#cbd5e1] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/40"
      />
    </label>
  );
}

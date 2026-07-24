import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface DocumentPreviewPage {
  id: string;
  label: string;
  content: ReactNode;
}

interface DocumentPreviewPagerProps {
  pages: DocumentPreviewPage[];
  pageLabel?: string;
  previousLabel?: string;
  nextLabel?: string;
}

export function DocumentPreviewPager({
  pages,
  pageLabel = "ໜ້າ",
  previousLabel = "ກ່ອນໜ້າ",
  nextLabel = "ຖັດໄປ",
}: DocumentPreviewPagerProps) {
  const [pageIndex, setPageIndex] = useState(0);
  const pageCount = pages.length;

  useEffect(() => {
    setPageIndex((current) => Math.min(current, Math.max(pageCount - 1, 0)));
  }, [pageCount]);

  if (pageCount === 0) return null;

  const currentPage = pages[pageIndex] || pages[0];
  const canGoBack = pageIndex > 0;
  const canGoNext = pageIndex < pageCount - 1;

  return (
    <div
      className="flex flex-col items-center gap-4"
      data-testid="document-preview-pager"
    >
      <div className="flex w-full max-w-[190mm] items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setPageIndex((current) => Math.max(current - 1, 0))}
          disabled={!canGoBack}
          className="h-9 gap-1.5 rounded-md border-[#dbe3ef] bg-white dark:bg-[#1a1d2e] px-3 text-xs text-[#475569] disabled:opacity-45"
          data-testid="document-preview-prev"
          aria-label={previousLabel}
        >
          <ChevronLeftIcon className="size-4" />
          <span className="hidden sm:inline">{previousLabel}</span>
        </Button>

        <div className="min-w-0 text-center">
          <p
            className="text-xs font-semibold text-[#1e293b] dark:text-white"
            data-testid="document-preview-counter"
          >
            {pageLabel} {pageIndex + 1} / {pageCount}
          </p>
          <p className="truncate text-[11px] text-[#64748b]">
            {currentPage.label}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            setPageIndex((current) => Math.min(current + 1, pageCount - 1))
          }
          disabled={!canGoNext}
          className="h-9 gap-1.5 rounded-md border-[#dbe3ef] bg-white dark:bg-[#1a1d2e] px-3 text-xs text-[#475569] disabled:opacity-45"
          data-testid="document-preview-next"
          aria-label={nextLabel}
        >
          <span className="hidden sm:inline">{nextLabel}</span>
          <ChevronRightIcon className="size-4" />
        </Button>
      </div>

      <div
        className="mx-auto w-full overflow-x-auto"
        data-testid="document-preview-page"
      >
        {currentPage.content}
      </div>
    </div>
  );
}

export default DocumentPreviewPager;

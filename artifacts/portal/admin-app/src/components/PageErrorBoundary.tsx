import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@admin/components/ui/button";

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

interface Props {
  children: React.ReactNode;
}

/**
 * Page-level error boundary for the admin app.
 *
 * Why this exists
 * ────────────────
 * Without a boundary, a single render-time exception in any page component
 * (e.g., an undefined-property read in QuotaManagementPage) propagates up
 * and crashes the whole admin shell. In dev mode that surfaces as the
 * full-screen Next.js error overlay, which the user must dismiss before
 * navigating again — the "Wait / Exit page" prompt some browsers also
 * show when the JS task takes too long to recover.
 *
 * With this boundary wrapped around the route Switch:
 *   - The crash is contained inside the route view.
 *   - Layout, sidebar, and the global header keep working.
 *   - The user can switch pages or fix the underlying issue without a
 *     full-page reload.
 *
 * In prod this also prevents a white-screen-of-death — the user sees a
 * recoverable inline error card instead of a blank page.
 */
export class PageErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    // Log a single, well-formed entry instead of the noisy default trace.
    // Helps reduce the "134 errors" badge clutter when one underlying bug
    // re-throws on every render.
    console.error("[PageErrorBoundary]", error.message, {
      stack: error.stack,
      componentStack: errorInfo.componentStack,
    });
    this.setState({ errorInfo });
  }

  reset = (): void => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) return this.props.children;

    const message = this.state.error?.message || "Unknown error";

    return (
      <div className="pt-[64px] min-h-screen bg-[#f8faff]">
        <div className="mx-auto max-w-2xl p-8">
          <div className="rounded-2xl border border-red-200 bg-white p-8 shadow-sm">
            <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-red-50">
              <AlertTriangle className="size-6 text-red-600" />
            </div>
            <h2 className="mb-1 text-xl font-bold text-slate-900">
              ໜ້ານີ້ໂຫລດບໍ່ສຳເລັດ
            </h2>
            <p className="mb-4 text-sm text-slate-600">
              ເກີດຂໍ້ຜິດພາດໃນການແສດງຜົນໜ້ານີ້ — ທ່ານສາມາດເລືອກເມນູອື່ນທີ່ Sidebar
              ຫຼື ກົດປຸ່ມລ້າງລ້າງລົງລຸ່ມເພື່ອລອງໃໝ່
            </p>
            <details className="mb-5 rounded-lg bg-slate-50 p-3 text-xs">
              <summary className="cursor-pointer font-mono font-semibold text-slate-700">
                ລາຍລະອຽດ Error
              </summary>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words font-mono text-[11px] text-red-700">
                {message}
              </pre>
            </details>
            <div className="flex gap-2">
              <Button
                onClick={this.reset}
                className="rounded-xl bg-[#4f46e5] hover:bg-[#4338ca]"
              >
                <RefreshCw />
                ລອງໃໝ່
              </Button>
              <Button
                variant="outline"
                onClick={() => window.location.reload()}
                className="rounded-xl"
              >
                Reload ໜ້າ
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}

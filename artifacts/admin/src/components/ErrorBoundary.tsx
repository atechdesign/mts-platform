import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Top-level React error boundary. A render-time throw anywhere below this point
 * would otherwise blank the whole SPA (white screen, no recovery) — this catches
 * it and shows a friendly fallback with a reload button instead.
 *
 * NOTE: the admin app is dark-mode-aware and `bg-white dark:bg-[#1a1d2e]` gets overridden to a
 * dark colour, so the fallback forces an explicit readable light background via
 * inline style rather than relying on Tailwind classes.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Surface to the console so it's still inspectable in dev / via remote logs.
    console.error("Uncaught render error:", error, errorInfo);
  }

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isDev = import.meta.env.DEV;

    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          background: "#fff",
          color: "#111",
          colorScheme: "light",
        }}
      >
        <div
          style={{
            maxWidth: "480px",
            width: "100%",
            textAlign: "center",
          }}
        >
          <h1
            style={{
              fontSize: "20px",
              fontWeight: 700,
              margin: "0 0 8px",
              color: "#111",
            }}
          >
            ມີຂໍ້ຜິດພາດ / Something went wrong
          </h1>
          <p
            style={{
              fontSize: "14px",
              lineHeight: 1.6,
              margin: "0 0 20px",
              color: "#475569",
            }}
          >
            ຂໍອະໄພ, ເກີດຂໍ້ຜິດພາດທີ່ບໍ່ຄາດຄິດ. ກະລຸນາໂຫຼດໜ້ານີ້ໃໝ່.
            <br />
            Sorry, an unexpected error occurred. Please reload the page.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "10px 20px",
              fontSize: "14px",
              fontWeight: 600,
              color: "#fff",
              background: "#4f46e5",
              border: "none",
              borderRadius: "10px",
              cursor: "pointer",
            }}
          >
            ໂຫຼດໃໝ່ / Reload
          </button>
          {isDev && this.state.error && (
            <pre
              style={{
                marginTop: "20px",
                padding: "12px",
                fontSize: "12px",
                textAlign: "left",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                background: "#f8fafc",
                color: "#b91c1c",
                border: "1px solid #e2e8f0",
                borderRadius: "8px",
              }}
            >
              {this.state.error.message}
            </pre>
          )}
        </div>
      </div>
    );
  }
}

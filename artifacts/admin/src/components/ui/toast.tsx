import * as React from "react";
import * as ToastPrimitives from "@radix-ui/react-toast";
import { cva, type VariantProps } from "class-variance-authority";
import {
  X as XIcon,
  CheckCircle2 as CheckCircleIcon,
  AlertCircle as AlertCircleIcon,
  AlertTriangle as AlertTriangleIcon,
  Info as InfoIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

/* ─── Variant tokens ────────────────────────────────────────────────────────
 * Each status maps to four pieces:
 *   - card: card chrome (border + bg + text)
 *   - iconBg / iconColor: avatar-style status badge
 *   - progress: the bottom progress bar fill colour
 * Callers pick a variant via `toast({ variant: "success", ... })`.
 * `default` = info (blue), kept for backwards compatibility.
 * `destructive` is also kept for backwards compatibility and is just an
 * alias for `error`.
 */
const toastVariants = cva(
  // Base — animation classes target Radix's data-state attribute. Bottom-right
  // means slide IN from bottom, slide OUT to right (matches user gesture).
  "group pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-xl border p-4 pr-10 shadow-lg backdrop-blur transition-all data-[swipe=cancel]:translate-x-0 data-[swipe=end]:translate-x-[var(--radix-toast-swipe-end-x)] data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)] data-[swipe=move]:transition-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[swipe=end]:animate-out data-[state=closed]:fade-out-80 data-[state=closed]:slide-out-to-right-full data-[state=open]:slide-in-from-bottom-full",
  {
    variants: {
      variant: {
        default: "border-[#bfdbfe] bg-white dark:bg-[#1a1d2e] text-[#0f172a] dark:text-white",
        info: "border-[#bfdbfe] bg-white dark:bg-[#1a1d2e] text-[#0f172a] dark:text-white",
        success: "border-[#bbf7d0] bg-white dark:bg-[#1a1d2e] text-[#0f172a] dark:text-white",
        warning: "border-[#fde68a] bg-white dark:bg-[#1a1d2e] text-[#0f172a] dark:text-white",
        error: "border-[#fecaca] bg-white dark:bg-[#1a1d2e] text-[#0f172a] dark:text-white",
        destructive: "border-[#fecaca] bg-white dark:bg-[#1a1d2e] text-[#0f172a] dark:text-white",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export type ToastVariant =
  | "default"
  | "info"
  | "success"
  | "warning"
  | "error"
  | "destructive";

/* ─── Provider / Viewport ────────────────────────────────────────────────── */

const ToastProvider = ToastPrimitives.Provider;

const ToastViewport = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Viewport>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Viewport>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Viewport
    ref={ref}
    /* Bottom-right anchor. flex-col-reverse so newer toasts (which the
       reducer pushes to the front of the array) render visually on top of
       the stack from the user's perspective. z-[2147483647] keeps the toast
       above every modal/portal we render elsewhere. */
    className={cn(
      "pointer-events-none fixed bottom-0 right-0 z-[2147483647] flex max-h-screen w-full flex-col-reverse gap-2 p-4 sm:bottom-4 sm:right-4 sm:max-w-[400px] sm:p-0",
      className,
    )}
    {...props}
  />
));
ToastViewport.displayName = ToastPrimitives.Viewport.displayName;

/* ─── Status icon + accent palette ───────────────────────────────────────── */

const STATUS_THEME: Record<
  ToastVariant,
  {
    Icon: React.ComponentType<{ className?: string }>;
    iconBg: string;
    iconColor: string;
    progress: string;
  }
> = {
  default: {
    Icon: InfoIcon,
    iconBg: "bg-[#dbeafe]",
    iconColor: "text-[#2563eb]",
    progress: "bg-[#2563eb]",
  },
  info: {
    Icon: InfoIcon,
    iconBg: "bg-[#dbeafe]",
    iconColor: "text-[#2563eb]",
    progress: "bg-[#2563eb]",
  },
  success: {
    Icon: CheckCircleIcon,
    iconBg: "bg-[#dcfce7]",
    iconColor: "text-[#16a34a]",
    progress: "bg-[#16a34a]",
  },
  warning: {
    Icon: AlertTriangleIcon,
    iconBg: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
    progress: "bg-[#d97706]",
  },
  error: {
    Icon: AlertCircleIcon,
    iconBg: "bg-[#fee2e2]",
    iconColor: "text-[#dc2626]",
    progress: "bg-[#dc2626]",
  },
  destructive: {
    Icon: AlertCircleIcon,
    iconBg: "bg-[#fee2e2]",
    iconColor: "text-[#dc2626]",
    progress: "bg-[#dc2626]",
  },
};

/* ─── Toast root ──────────────────────────────────────────────────────────── */

interface ToastRootProps
  extends React.ComponentPropsWithoutRef<typeof ToastPrimitives.Root>,
    VariantProps<typeof toastVariants> {}

const Toast = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Root>,
  ToastRootProps
>(({ className, variant, ...props }, ref) => {
  return (
    <ToastPrimitives.Root
      ref={ref}
      className={cn(toastVariants({ variant }), className)}
      {...props}
    />
  );
});
Toast.displayName = ToastPrimitives.Root.displayName;

/* ─── Status icon block ─────────────────────────────────────────────────── */

const ToastStatusIcon = ({ variant }: { variant: ToastVariant }) => {
  const theme = STATUS_THEME[variant];
  const Icon = theme.Icon;
  return (
    <div
      className={cn(
        "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg",
        theme.iconBg,
      )}
    >
      <Icon className={cn("size-5", theme.iconColor)} />
    </div>
  );
};

/* ─── Progress bar (8s countdown) ────────────────────────────────────────── */

interface ToastProgressBarProps {
  variant: ToastVariant;
  duration: number;
  /* When the parent toast is hovered we pause the bar via animationPlayState
     so the user can finish reading. */
  paused?: boolean;
}

const ToastProgressBar: React.FC<ToastProgressBarProps> = ({
  variant,
  duration,
  paused,
}) => {
  const theme = STATUS_THEME[variant];
  return (
    <div className="absolute inset-x-0 bottom-0 h-1 bg-[#f1f5f9]">
      <div
        className={cn("h-full origin-left", theme.progress)}
        style={{
          animation: `mts-toast-progress ${duration}ms linear forwards`,
          animationPlayState: paused ? "paused" : "running",
        }}
      />
    </div>
  );
};

/* ─── Action / Close / Title / Description ──────────────────────────────── */

const ToastAction = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Action>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Action>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Action
    ref={ref}
    className={cn(
      "inline-flex h-8 shrink-0 items-center justify-center rounded-md border bg-transparent px-3 text-sm font-medium transition-colors hover:bg-[#f1f5f9] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/40 disabled:pointer-events-none disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
ToastAction.displayName = ToastPrimitives.Action.displayName;

const ToastClose = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Close>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Close>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Close
    ref={ref}
    className={cn(
      "absolute right-2 top-2 inline-flex size-7 items-center justify-center rounded-md text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-[#0f172a] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/40",
      className,
    )}
    toast-close=""
    {...props}
  >
    <XIcon className="size-4" />
  </ToastPrimitives.Close>
));
ToastClose.displayName = ToastPrimitives.Close.displayName;

const ToastTitle = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Title>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Title>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Title
    ref={ref}
    className={cn("text-sm font-semibold leading-snug", className)}
    {...props}
  />
));
ToastTitle.displayName = ToastPrimitives.Title.displayName;

const ToastDescription = React.forwardRef<
  React.ElementRef<typeof ToastPrimitives.Description>,
  React.ComponentPropsWithoutRef<typeof ToastPrimitives.Description>
>(({ className, ...props }, ref) => (
  <ToastPrimitives.Description
    ref={ref}
    className={cn("text-sm leading-relaxed text-[#475569]", className)}
    {...props}
  />
));
ToastDescription.displayName = ToastPrimitives.Description.displayName;

type ToastProps = React.ComponentPropsWithoutRef<typeof Toast>;

type ToastActionElement = React.ReactElement<typeof ToastAction>;

export {
  type ToastProps,
  type ToastActionElement,
  ToastProvider,
  ToastViewport,
  Toast,
  ToastTitle,
  ToastDescription,
  ToastClose,
  ToastAction,
  ToastStatusIcon,
  ToastProgressBar,
};

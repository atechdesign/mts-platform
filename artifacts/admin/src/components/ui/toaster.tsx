import { useEffect, useState } from "react";
import {
  useToast,
  dismissToast,
  TOAST_DEFAULT_DURATION_MS,
} from "@/hooks/use-toast";
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastStatusIcon,
  ToastProgressBar,
  ToastTitle,
  ToastViewport,
  type ToastVariant,
} from "@/components/ui/toast";

/* Wrapper that owns the local hover state so we can pause the progress
   bar countdown without re-rendering the whole list. */
function ToastItem({
  id,
  title,
  description,
  action,
  variant,
  duration,
  ...rootProps
}: {
  id: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  variant?: ToastVariant;
  duration?: number;
} & React.ComponentProps<typeof Toast>) {
  const [paused, setPaused] = useState(false);
  const v: ToastVariant = variant ?? "default";
  const d = duration ?? TOAST_DEFAULT_DURATION_MS;

  // Backup auto-dismiss. Radix's internal duration timer can stall when
  // the viewport retains pointer/focus state, leaving the toast stuck on
  // screen. This timer fires independently and pauses on hover/focus to
  // stay in sync with the progress bar animation.
  useEffect(() => {
    if (paused || !Number.isFinite(d) || d <= 0) return;
    const t = window.setTimeout(() => dismissToast(id), d);
    return () => window.clearTimeout(t);
  }, [id, d, paused]);

  return (
    <Toast
      key={id}
      duration={d}
      variant={v}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      {...rootProps}
    >
      <ToastStatusIcon variant={v} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5">
        {title && <ToastTitle>{title}</ToastTitle>}
        {description && <ToastDescription>{description}</ToastDescription>}
        {action && <div className="mt-2">{action}</div>}
      </div>
      <ToastClose />
      <ToastProgressBar variant={v} duration={d} paused={paused} />
    </Toast>
  );
}

export function Toaster() {
  const { toasts } = useToast();

  return (
    <ToastProvider duration={TOAST_DEFAULT_DURATION_MS} swipeDirection="right">
      {toasts.map(({ id, title, description, action, variant, duration, ...props }) => (
        <ToastItem
          key={id}
          id={id}
          title={title}
          description={description}
          action={action}
          variant={variant as ToastVariant | undefined}
          duration={duration}
          {...props}
        />
      ))}
      <ToastViewport />
    </ToastProvider>
  );
}

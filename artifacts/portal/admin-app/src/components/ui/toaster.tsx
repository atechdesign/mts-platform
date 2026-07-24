import { useState } from "react";
import { useToast, TOAST_DEFAULT_DURATION_MS } from "@admin/hooks/use-toast";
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
} from "@admin/components/ui/toast";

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

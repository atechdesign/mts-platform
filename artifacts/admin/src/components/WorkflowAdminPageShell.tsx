import type React from "react";
import { cn } from "@/lib/utils";

type WorkflowAdminPageShellProps = {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ElementType;
  toolbar?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: string;
  className?: string;
  contentClassName?: string;
  embedded?: boolean;
  titleTestId?: string;
  "data-testid"?: string;
};

export function WorkflowAdminPageShell({
  title,
  subtitle,
  icon: Icon,
  toolbar,
  children,
  maxWidth,
  className,
  contentClassName,
  embedded = false,
  titleTestId,
  "data-testid": testId,
}: WorkflowAdminPageShellProps) {
  const titleClassName = embedded
    ? "text-lg font-semibold text-foreground flex items-center gap-2"
    : "text-2xl font-bold text-foreground flex items-center gap-2";

  return (
    <div
      className={cn(
        embedded
          ? "rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4 shadow-sm dark:border-[#2d3348] dark:bg-[#1a1d2e]"
          : "flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]",
        className,
      )}
      data-testid={testId}
    >
      <div className={cn(embedded ? "flex flex-col gap-3" : "flex flex-col gap-3 p-3 sm:p-6", maxWidth, contentClassName)}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1
              className={titleClassName}
              data-testid={titleTestId}
            >
              {Icon ? <Icon className={embedded ? "h-5 w-5 shrink-0 text-primary" : "h-6 w-6 shrink-0 text-primary"} /> : null}
              <span className="min-w-0">{title}</span>
            </h1>
            {subtitle ? (
              <p className="text-sm text-muted-foreground mt-1 max-w-3xl">{subtitle}</p>
            ) : null}
          </div>
          {toolbar ? <div className="flex shrink-0 flex-wrap items-center gap-2">{toolbar}</div> : null}
        </div>
        {children}
      </div>
    </div>
  );
}

export default WorkflowAdminPageShell;

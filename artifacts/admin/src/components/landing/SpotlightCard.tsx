import { useRef } from "react";
import { cn } from "@/lib/utils";

// Modern card with a cursor-following radial "spotlight", a subtle gradient
// border on hover, and a lift. Dark-mode aware via theme tokens. The spotlight
// is driven by CSS vars set on pointer move — cheap, no re-renders.
export function SpotlightCard({
  className,
  children,
  as: Tag = "div",
}: {
  className?: string;
  children: React.ReactNode;
  as?: "div" | "li";
}) {
  const ref = useRef<HTMLElement | null>(null);

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <Tag
      ref={ref as React.Ref<HTMLDivElement & HTMLLIElement>}
      onPointerMove={onMove}
      className={cn(
        "group/spot relative overflow-hidden rounded-xl border border-border/70 bg-card/80 backdrop-blur-sm transition-all duration-300",
        "hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10",
        className,
      )}
    >
      {/* Cursor spotlight */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/spot:opacity-100"
        style={{
          background:
            "radial-gradient(340px circle at var(--mx) var(--my), hsl(var(--primary) / 0.12), transparent 65%)",
        }}
      />
      <div className="relative">{children}</div>
    </Tag>
  );
}

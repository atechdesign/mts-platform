import { useRef } from "react";
import { cn } from "@admin/lib/utils";

// Modern card with a cursor-following radial "spotlight", a directional
// border-glow (React Bits style — a colored arc on the border facing the
// cursor, brighter as the pointer nears the edge), and a lift on hover.
// Everything is driven by CSS vars set on pointer move — cheap, no
// re-renders. Dark-mode aware via theme tokens.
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
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty("--mx", `${x}px`);
    el.style.setProperty("--my", `${y}px`);

    // Directional border glow: angle of the cursor around the card centre
    // plus how close it is to the nearest edge (0 = centre, 1 = on edge).
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = x - cx;
    const dy = y - cy;
    let deg = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
    if (deg < 0) deg += 360;
    const kx = dx !== 0 ? cx / Math.abs(dx) : Infinity;
    const ky = dy !== 0 ? cy / Math.abs(dy) : Infinity;
    const edge = Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);
    el.style.setProperty("--ang", `${deg.toFixed(2)}deg`);
    el.style.setProperty("--edge", edge.toFixed(3));
  };

  return (
    <Tag
      ref={ref as React.Ref<HTMLDivElement & HTMLLIElement>}
      onPointerMove={onMove}
      className={cn(
        "group/spot relative overflow-hidden rounded-xl border border-border/70 bg-white dark:bg-card/80 dark:backdrop-blur-sm transition-all duration-300",
        "hover:-translate-y-1 hover:border-primary/40",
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
      {/* Directional border glow — colored arc on the edge facing the cursor */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/spot:opacity-[calc(0.25+var(--edge,0)*0.75)]"
        style={{
          border: "1.5px solid transparent",
          background:
            "conic-gradient(from calc(var(--ang, 0deg) - 55deg), transparent 0%, #38bdf8 9%, #c084fc 15%, #f472b6 21%, transparent 31%) border-box",
          WebkitMask:
            "linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      />
      {/* Soft outer bloom that follows the same arc */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 blur-[6px] transition-opacity duration-300 group-hover/spot:opacity-[calc(var(--edge,0)*0.55)]"
        style={{
          border: "2px solid transparent",
          background:
            "conic-gradient(from calc(var(--ang, 0deg) - 45deg), transparent 0%, #c084fc 12%, #f472b6 18%, transparent 30%) border-box",
          WebkitMask:
            "linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      />
      <div className="relative">{children}</div>
    </Tag>
  );
}

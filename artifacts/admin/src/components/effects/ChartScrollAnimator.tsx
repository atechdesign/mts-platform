import { useEffect } from "react";

// Global scroll-reveal for every chart in the app. Watches all Recharts
// containers (present + future via MutationObserver); when one scrolls into
// view it fades/rises in with a light shimmer sweep, and re-arms when it
// scrolls fully out so the animation replays on the next pass. Pure CSS
// classes (see index.css: .chart-anim / .chart-in-view) — zero per-page
// wiring, so the overview and every ລາຍຮັບພາກລັດ page get it automatically.
export function ChartScrollAnimator(): null {
  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement;
          if (e.isIntersecting) {
            el.classList.add("chart-in-view");
          } else if (e.intersectionRatio === 0) {
            // fully out of view — re-arm so it animates again next scroll
            el.classList.remove("chart-in-view");
          }
        }
      },
      { threshold: [0, 0.25] },
    );

    const seen = new WeakSet<Element>();
    const scan = () => {
      document
        .querySelectorAll(".recharts-responsive-container")
        .forEach((el) => {
          if (seen.has(el)) return;
          seen.add(el);
          el.classList.add("chart-anim");
          io.observe(el);
        });
    };

    scan();
    const mo = new MutationObserver(() => scan());
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  return null;
}

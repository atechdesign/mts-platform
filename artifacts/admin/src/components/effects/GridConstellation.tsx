import { useEffect, useRef } from "react";

// Hover-driven constellation over the hero's blueprint grid, plus a slow
// ambient "breathing" glow so the background is gently alive even when the
// pointer is still. The grid itself (lines + static diamonds on the
// intersections) is painted by GridPattern; this canvas sits on top and:
//   · always: drifts a very slow, soft glow across the grid intersections
//     (a wandering light that takes ~50s to cross — barely perceptible motion)
//   · on hover: links the nearby intersections with glowing lines,
//     brightens their diamonds and pushes them out in a gentle lens/bulge —
//     an even blueprint-square mesh centred on the cursor.
const CELL = 44;


export function GridConstellation({
  className,
  ambient = true,
}: {
  className?: string;
  /** Draw the slow wandering glow even when the pointer is idle. Set false to
   *  render ONLY the localized connection-grid around the cursor. */
  ambient?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true })!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let w = 0;
    let h = 0;
    let raf = 0;
    const t0 =
      typeof performance !== "undefined" ? performance.now() : 0;
    const pointer = { x: -9999, y: -9999, active: false };
    let glow = 0; // eased 0..1 so links fade in/out smoothly

    const R = 170; // cursor influence radius
    const LINK = CELL * 1.55; // link adjacent intersections (incl. diagonals)

    // Ambient wandering-glow tuning — kept deliberately slow + faint.
    const AMB_R = 260; // reach of the drifting light
    const AMB_PERIOD = 52000; // ms for one full drift loop (very slow)

    function resize() {
      const rect = canvas!.parentElement!.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas!.width = w * dpr;
      canvas!.height = h * dpr;
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function diamond(x: number, y: number, s: number) {
      ctx.beginPath();
      ctx.moveTo(x, y - s);
      ctx.lineTo(x + s, y);
      ctx.lineTo(x, y + s);
      ctx.lineTo(x - s, y);
      ctx.closePath();
    }

    // A soft light that slowly wanders across the grid on a Lissajous path,
    // gently lifting the diamonds it drifts over. Independent of the cursor.
    function drawAmbient(now: number) {
      const p = (now / AMB_PERIOD) * Math.PI * 2;
      const cx = w * (0.5 + 0.4 * Math.sin(p));
      const cy = h * (0.42 + 0.3 * Math.sin(p * 0.63 + 1.2));
      const i0 = Math.max(1, Math.floor((cx - AMB_R) / CELL));
      const i1 = Math.floor((cx + AMB_R) / CELL);
      const j0 = Math.max(1, Math.floor((cy - AMB_R) / CELL));
      const j1 = Math.floor((cy + AMB_R) / CELL);
      for (let i = i0; i <= i1; i++) {
        for (let j = j0; j <= j1; j++) {
          const gx = i * CELL;
          const gy = j * CELL;
          if (gx > w || gy > h) continue;
          const d = Math.hypot(gx - cx, gy - cy);
          if (d >= AMB_R) continue;
          const k = 1 - d / AMB_R;
          // slow shimmer travelling along the diagonal
          const twinkle = 0.6 + 0.4 * Math.sin(p * 2 + (gx + gy) * 0.015);
          const a = k * k * 0.16 * twinkle;
          if (a <= 0.01) continue;
          ctx.fillStyle = `rgba(196, 181, 253, ${a.toFixed(3)})`;
          diamond(gx, gy, 2.2 + k * 1.4);
          ctx.fill();
        }
      }
    }

    function tick() {
      ctx.clearRect(0, 0, w, h);
      const now =
        (typeof performance !== "undefined" ? performance.now() : 0) - t0;

      // Gentle drift — only when ambient mode is on.
      if (ambient) drawAmbient(now);

      glow += ((pointer.active ? 1 : 0) - glow) * 0.08;

      if (glow > 0.01) {
        // Grid intersections near the cursor (they sit on multiples of CELL).
        // Each node "bulges" slightly away from the cursor — a gentle lens
        // effect — and the drawn positions carry that displacement.
        const nodes: { x: number; y: number; d: number; k: number }[] = [];
        const i0 = Math.max(1, Math.floor((pointer.x - R) / CELL));
        const i1 = Math.floor((pointer.x + R) / CELL);
        const j0 = Math.max(1, Math.floor((pointer.y - R) / CELL));
        const j1 = Math.floor((pointer.y + R) / CELL);
        const BULGE = 7; // max push, px — subtle
        for (let i = i0; i <= i1; i++) {
          for (let j = j0; j <= j1; j++) {
            const gx = i * CELL;
            const gy = j * CELL;
            if (gx > w || gy > h) continue;
            const d = Math.hypot(gx - pointer.x, gy - pointer.y);
            if (d >= R) continue;
            const k = (1 - d / R) * glow;
            const push = k * k * BULGE;
            const ux = d > 0.01 ? (gx - pointer.x) / d : 0;
            const uy = d > 0.01 ? (gy - pointer.y) / d : 0;
            nodes.push({ x: gx + ux * push, y: gy + uy * push, d, k });
          }
        }

        // Links between neighbouring intersections — every eligible pair
        // draws, forming the even blueprint-square mesh around the cursor.
        ctx.lineWidth = 1;
        for (let a = 0; a < nodes.length; a++) {
          for (let b = a + 1; b < nodes.length; b++) {
            const A = nodes[a];
            const B = nodes[b];
            const dist = Math.hypot(A.x - B.x, A.y - B.y);
            if (dist > LINK) continue;
            const mid = (A.d + B.d) / 2;
            const alpha = Math.max(0, 1 - mid / R) * 0.16 * glow;
            if (alpha <= 0.01) continue;
            ctx.strokeStyle = `rgba(167, 139, 250, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(A.x, A.y);
            ctx.lineTo(B.x, B.y);
            ctx.stroke();
          }
        }

        // Softly lift the diamonds on the linked intersections — enough to
        // notice the hover, not a spotlight.
        for (const n of nodes) {
          if (n.k <= 0.02) continue;
          ctx.fillStyle = `rgba(196, 181, 253, ${(n.k * 0.38).toFixed(3)})`;
          diamond(n.x, n.y, 2.5 + n.k * 1.8);
          ctx.fill();
        }
      }

      raf = requestAnimationFrame(tick);
    }

    // A single static frame when the user prefers reduced motion.
    function still() {
      ctx.clearRect(0, 0, w, h);
      if (ambient) drawAmbient(0);
    }

    function onMove(e: PointerEvent) {
      const rect = canvas!.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      pointer.active = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      pointer.x = x;
      pointer.y = y;
    }
    function onLeave() {
      pointer.active = false;
    }

    resize();
    window.addEventListener("resize", resize);
    if (reduce) {
      still();
    } else {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerleave", onLeave);
      raf = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [ambient]);

  return <canvas ref={canvasRef} className={className} aria-hidden />;
}

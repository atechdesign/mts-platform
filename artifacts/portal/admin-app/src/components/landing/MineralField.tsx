import { useEffect, useRef } from "react";

// Interactive "mineral lattice" background: crystalline nodes drift slowly and
// link into a constellation; the pointer lights up nearby crystals and pulls a
// glowing lattice toward the cursor — a mineral-themed hover effect for the
// hero banner. Pure canvas, no deps. Honors prefers-reduced-motion (renders a
// single static frame) and pauses when the tab is hidden.
type Crystal = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
};

export function MineralField({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let crystals: Crystal[] = [];
    const pointer = { x: -9999, y: -9999, active: false };
    let raf = 0;

    // Read accent + line colors from the live theme tokens so the field
    // recolors automatically in dark mode.
    const readColors = () => {
      const styles = getComputedStyle(document.documentElement);
      const primary = styles.getPropertyValue("--primary").trim() || "243 75% 59%";
      const isDark = document.documentElement.classList.contains("dark");
      return {
        node: `hsl(${primary})`,
        line: isDark ? "255 255 255" : "79 70 229", // rgb for rgba() lines
        glow: `hsl(${primary})`,
      };
    };
    let colors = readColors();

    const rand = (a: number, b: number) => a + Math.random() * (b - a);

    const build = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Density scales with area, capped for perf.
      const count = Math.min(90, Math.floor((width * height) / 14000));
      crystals = Array.from({ length: count }, () => ({
        x: rand(0, width),
        y: rand(0, height),
        vx: rand(-0.25, 0.25),
        vy: rand(-0.25, 0.25),
        size: rand(3, 8),
        rot: rand(0, Math.PI),
        vrot: rand(-0.01, 0.01),
      }));
    };

    // Draw a small four-point sparkle star (✦) at a point — petals curve in
    // through the centre. Big/lit crystals get a tiny companion star, like
    // the classic "sparkles" glyph.
    const drawStar = (s: number) => {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.quadraticCurveTo(0, 0, s, 0);
      ctx.quadraticCurveTo(0, 0, 0, s);
      ctx.quadraticCurveTo(0, 0, -s, 0);
      ctx.quadraticCurveTo(0, 0, 0, -s);
      ctx.closePath();
    };
    const drawCrystal = (
      c: Crystal,
      alpha: number,
      lit: boolean,
    ) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      const s = c.size * (lit ? 1.9 : 1.3);
      if (lit) {
        ctx.shadowColor = colors.glow;
        ctx.shadowBlur = 16;
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colors.node;
      drawStar(s);
      ctx.fill();
      // tiny companion star (top-right), like the "sparkles" icon
      if (lit || c.size > 4) {
        ctx.globalAlpha = alpha * 0.8;
        ctx.translate(s * 1.15, -s * 1.15);
        drawStar(s * 0.42);
        ctx.fill();
      }
      ctx.restore();
    };

    const LINK_DIST = 130;
    const POINTER_DIST = 190;

    const frame = () => {
      ctx.clearRect(0, 0, width, height);

      // Lattice lines between nearby crystals.
      for (let i = 0; i < crystals.length; i++) {
        const a = crystals[i];
        for (let j = i + 1; j < crystals.length; j++) {
          const b = crystals[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < LINK_DIST) {
            const alpha = (1 - dist / LINK_DIST) * 0.18;
            ctx.strokeStyle = `rgba(${colors.line} / ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Crystals + pointer interaction.
      for (const c of crystals) {
        let lit = false;
        if (pointer.active) {
          const dx = c.x - pointer.x;
          const dy = c.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < POINTER_DIST) {
            lit = true;
            // Gentle pull toward the pointer.
            const pull = (1 - dist / POINTER_DIST) * 0.6;
            c.vx += (-dx / (dist || 1)) * pull * 0.05;
            c.vy += (-dy / (dist || 1)) * pull * 0.05;
            // Glowing lattice line to the cursor.
            const la = (1 - dist / POINTER_DIST) * 0.5;
            ctx.strokeStyle = `rgba(${colors.line} / ${la})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(c.x, c.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
        drawCrystal(c, lit ? 0.9 : 0.5, lit);

        if (!reduce) {
          c.x += c.vx;
          c.y += c.vy;
          c.rot += c.vrot;
          // Friction so pointer pulls don't accelerate forever.
          c.vx *= 0.99;
          c.vy *= 0.99;
          // Wrap around edges.
          if (c.x < -20) c.x = width + 20;
          if (c.x > width + 20) c.x = -20;
          if (c.y < -20) c.y = height + 20;
          if (c.y > height + 20) c.y = -20;
        }
      }

      if (!reduce) raf = requestAnimationFrame(frame);
    };

    const onResize = () => {
      build();
      if (reduce) frame();
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
      pointer.x = -9999;
      pointer.y = -9999;
    };
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else if (!reduce) {
        raf = requestAnimationFrame(frame);
      }
    };
    const onThemeChange = () => {
      colors = readColors();
    };

    build();
    frame();

    window.addEventListener("resize", onResize);
    // Listen on window so the effect responds across the whole hero.
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);
    // useTheme toggles the .dark class on <html>; observe it to recolor.
    const observer = new MutationObserver(onThemeChange);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-hidden
    />
  );
}

"use client";

import { useEffect, useRef } from "react";

// Interactive "mineral lattice" background for the hero banner: crystalline
// nodes drift and link into a constellation; the pointer lights up nearby
// crystals and pulls a glowing lattice toward the cursor — a mineral-themed
// hover effect. Pure canvas, no deps. Honors prefers-reduced-motion (single
// static frame) and pauses when the tab is hidden. Tuned for a dark hero:
// indigo/white crystals.
type Crystal = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
};

export default function MineralField({ className }: { className?: string }) {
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

    const NODE = "#c7d2fe"; // indigo-200 crystals
    const GLOW = "#818cf8"; // indigo-400 glow
    const LINE = "199 210 254"; // rgb for rgba() lattice lines

    const rand = (a: number, b: number) => a + Math.random() * (b - a);

    const build = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(90, Math.floor((width * height) / 15000));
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

    const drawCrystal = (c: Crystal, alpha: number, lit: boolean) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      const s = c.size * (lit ? 1.6 : 1);
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.7, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.7, 0);
      ctx.closePath();
      if (lit) {
        ctx.shadowColor = GLOW;
        ctx.shadowBlur = 16;
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = NODE;
      ctx.fill();
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = 1;
      ctx.strokeStyle = NODE;
      ctx.stroke();
      ctx.restore();
    };

    const LINK_DIST = 130;
    const POINTER_DIST = 190;

    const frame = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < crystals.length; i++) {
        const a = crystals[i];
        for (let j = i + 1; j < crystals.length; j++) {
          const b = crystals[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < LINK_DIST) {
            const alpha = (1 - dist / LINK_DIST) * 0.16;
            ctx.strokeStyle = `rgba(${LINE} / ${alpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (const c of crystals) {
        let lit = false;
        if (pointer.active) {
          const dx = c.x - pointer.x;
          const dy = c.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < POINTER_DIST) {
            lit = true;
            const pull = (1 - dist / POINTER_DIST) * 0.6;
            c.vx += (-dx / (dist || 1)) * pull * 0.05;
            c.vy += (-dy / (dist || 1)) * pull * 0.05;
            const la = (1 - dist / POINTER_DIST) * 0.5;
            ctx.strokeStyle = `rgba(${LINE} / ${la})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(c.x, c.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
        drawCrystal(c, lit ? 0.95 : 0.5, lit);

        if (!reduce) {
          c.x += c.vx;
          c.y += c.vy;
          c.rot += c.vrot;
          c.vx *= 0.99;
          c.vy *= 0.99;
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
      // Only treat as active while the pointer is over the hero.
      pointer.active =
        pointer.x >= 0 &&
        pointer.y >= 0 &&
        pointer.x <= width &&
        pointer.y <= height;
    };
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else if (!reduce) {
        raf = requestAnimationFrame(frame);
      }
    };

    build();
    frame();

    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointerMove);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden />;
}

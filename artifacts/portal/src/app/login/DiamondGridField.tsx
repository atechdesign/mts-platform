"use client";

// Ambient login background: a faint blueprint grid with small diamonds
// sitting exactly on the grid intersections (matching the landing's diamond
// confetti). Diamonds pulse very slowly; when the cursor comes near, they
// brighten and link up with constellation lines — same feel as the landing
// hero's mineral field.
import { useEffect, useRef } from "react";

interface DiamondNode {
  x: number;
  y: number;
  base: number;
  phase: number;
  speed: number;
  hue: number;
  big: boolean;
}

export default function DiamondGridField({
  spacing = 72,
}: {
  spacing?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true })!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let raf = 0;
    let nodes: DiamondNode[] = [];
    const mouse = { x: -9999, y: -9999 };

    function build() {
      nodes = [];
      const cols = Math.ceil(w / spacing);
      const rows = Math.ceil(h / spacing);
      for (let i = 0; i <= cols; i++) {
        for (let j = 0; j <= rows; j++) {
          // Deterministic pseudo-random per intersection so layout is stable.
          const seed =
            Math.sin(i * 374761393 + j * 668265263) * 43758.5453;
          const rnd = seed - Math.floor(seed);
          if (rnd < 0.55) continue; // only some intersections carry a diamond
          nodes.push({
            x: i * spacing,
            y: j * spacing,
            base: 1.8 + rnd * 2.2,
            phase: rnd * Math.PI * 2,
            speed: 0.15 + rnd * 0.25, // very slow pulse
            hue: 244 + rnd * 32, // indigo → violet
            big: rnd > 0.94,
          });
        }
      }
    }

    function resize() {
      const rect = canvas!.parentElement!.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas!.width = w * dpr;
      canvas!.height = h * dpr;
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    }

    function diamond(x: number, y: number, s: number) {
      ctx.beginPath();
      ctx.moveTo(x, y - s);
      ctx.lineTo(x + s, y);
      ctx.lineTo(x, y + s);
      ctx.lineTo(x - s, y);
      ctx.closePath();
    }

    let t = 0;
    const R = 190; // cursor influence radius

    function tick() {
      t += 0.016;
      ctx.clearRect(0, 0, w, h);

      // Blueprint grid — lines meet exactly where the diamonds sit.
      ctx.strokeStyle = "rgba(148, 163, 255, 0.055)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += spacing) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += spacing) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Constellation links between diamonds near the cursor.
      const near: DiamondNode[] = [];
      for (const d of nodes) {
        const dx = d.x - mouse.x;
        const dy = d.y - mouse.y;
        if (dx * dx + dy * dy < R * R) near.push(d);
      }
      ctx.lineWidth = 1;
      for (let a = 0; a < near.length; a++) {
        for (let b = a + 1; b < near.length; b++) {
          const A = near[a];
          const B = near[b];
          const dist = Math.hypot(A.x - B.x, A.y - B.y);
          if (dist > spacing * 1.55) continue;
          const midDist = Math.hypot(
            (A.x + B.x) / 2 - mouse.x,
            (A.y + B.y) / 2 - mouse.y,
          );
          const alpha = Math.max(0, 1 - midDist / R) * 0.38;
          if (alpha <= 0.01) continue;
          ctx.strokeStyle = `rgba(139, 124, 255, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(A.x, A.y);
          ctx.lineTo(B.x, B.y);
          ctx.stroke();
        }
      }

      // Diamonds — slow breathing pulse, brighten + grow near the cursor.
      for (const d of nodes) {
        const pulse = (Math.sin(t * d.speed + d.phase) + 1) / 2;
        const md = Math.hypot(d.x - mouse.x, d.y - mouse.y);
        const boost = md < R ? 1 - md / R : 0;
        const s = (d.base + pulse * 1.1 + boost * 2.6) * (d.big ? 1.6 : 1);
        const alpha = Math.min(0.22 + pulse * 0.28 + boost * 0.5, 0.95);
        ctx.fillStyle = `hsla(${d.hue}, 85%, ${66 + boost * 12}%, ${alpha.toFixed(3)})`;
        diamond(d.x, d.y, s);
        ctx.fill();
        if (d.big || boost > 0.4) {
          ctx.shadowColor = `hsla(${d.hue}, 90%, 72%, 0.9)`;
          ctx.shadowBlur = 12;
          diamond(d.x, d.y, s * 0.65);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      raf = requestAnimationFrame(tick);
    }

    function onMove(e: MouseEvent) {
      const rect = canvas!.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    }
    function onLeave() {
      mouse.x = -9999;
      mouse.y = -9999;
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [spacing]);

  return (
    <canvas
      ref={canvasRef}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    />
  );
}

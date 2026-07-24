import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { EraserIcon } from "lucide-react";

interface SignaturePadCanvasProps {
  /** Emits a transparent-bg PNG data URL on each stroke end, or null on clear. */
  onChange: (dataUrl: string | null) => void;
  height?: number;
  clearLabel?: string;
}

/**
 * Self-contained freehand signature pad — no npm dependency (the codebase's
 * house pattern is raw canvas, see ProfileForm). Pointer Events cover mouse,
 * touch and stylus in one path. The backing store is kept transparent (never
 * filled) so toDataURL('image/png') yields a transparent PNG that overlays
 * cleanly onto printed documents; the visible white background is CSS only.
 */
export function SignaturePadCanvas({
  onChange,
  height = 180,
  clearLabel = "ລຶບ",
}: SignaturePadCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  // Ref (not state) is the source of truth for "did the user actually draw?" —
  // it's read synchronously in endStroke, avoiding a stale-closure miss when a
  // stroke + pointerup land in the same tick. `hasStroke` state only drives the
  // Clear button's disabled prop.
  const strokeDrawnRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  // Size the backing store to devicePixelRatio so strokes stay crisp and the
  // pointer coordinates line up (the classic canvas-signature offset bug).
  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
  }, []);

  useEffect(() => {
    setupCanvas();
    const onResize = () => {
      // Resizing wipes the backing store — acceptable for an enrollment pad.
      setupCanvas();
      strokeDrawnRef.current = false;
      setHasStroke(false);
      onChange(null);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [setupCanvas, onChange]);

  const pointFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    canvasRef.current?.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastRef.current = pointFromEvent(e);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    const last = lastRef.current;
    if (!ctx || !last) return;
    const p = pointFromEvent(e);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    lastRef.current = p;
    strokeDrawnRef.current = true;
    if (!hasStroke) setHasStroke(true);
  };

  const endStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastRef.current = null;
    const canvas = canvasRef.current;
    if (canvas && strokeDrawnRef.current) onChange(canvas.toDataURL("image/png"));
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    strokeDrawnRef.current = false;
    setHasStroke(false);
    onChange(null);
  };

  return (
    <div className="space-y-2">
      <div
        className="rounded-lg border-2 border-dashed border-[#c7d2fe] dark:border-[#3f3b7a] bg-white dark:bg-[#1a1d2e]"
        style={{ colorScheme: "light" }}
      >
        <canvas
          ref={canvasRef}
          className="w-full touch-none block cursor-crosshair"
          style={{ height }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endStroke}
          onPointerLeave={endStroke}
          onPointerCancel={endStroke}
        />
      </div>
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={clear}
          disabled={!hasStroke}
        >
          <EraserIcon className="w-4 h-4 mr-1.5" />
          {clearLabel}
        </Button>
      </div>
    </div>
  );
}

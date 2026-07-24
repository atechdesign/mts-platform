import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Renders dropdown content into `document.body` via a portal, positioned with
 * `fixed` relative to an anchor element. This guarantees the menu floats on
 * TOP of everything and is never clipped by an ancestor's `overflow-hidden`
 * (table cards commonly use it). Closes on outside click, scroll, or resize.
 *
 * Pass the trigger (button) or its wrapper as `anchorRef`. The menu width can
 * be fixed via `width`; otherwise it falls back to the anchor's width.
 *
 * Cloned from mts-admin-v3 so the portal admin SPA can reuse the same anchored
 * dropdown behaviour (e.g. the Concession Project list filters).
 */
export function AnchoredDropdown({
  open,
  anchorRef,
  onClose,
  align = "left",
  placement = "down",
  width,
  zIndex = 10050,
  children,
}: {
  open: boolean;
  anchorRef: React.RefObject<any>;
  onClose: () => void;
  align?: "left" | "right";
  placement?: "down" | "up";
  width?: number;
  zIndex?: number;
  children: React.ReactNode;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const place = () => {
      const el = anchorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const w = width ?? Math.max(180, r.width);
      let left = align === "right" ? r.right - w : r.left;
      left = Math.min(Math.max(8, left), window.innerWidth - w - 8);
      if (placement === "up") {
        setPos({ bottom: window.innerHeight - r.top + 6, left });
      } else {
        setPos({ top: r.bottom + 6, left });
      }
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, align, placement, width, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(t) &&
        anchorRef.current &&
        !anchorRef.current.contains(t)
      ) {
        onClose();
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, onClose, anchorRef]);

  if (!open || !pos) return null;
  return createPortal(
    <div
      ref={menuRef}
      style={{
        position: "fixed",
        top: pos.top,
        bottom: pos.bottom,
        left: pos.left,
        width: width ?? undefined,
        zIndex,
      }}
    >
      {children}
    </div>,
    document.body,
  );
}

export default AnchoredDropdown;

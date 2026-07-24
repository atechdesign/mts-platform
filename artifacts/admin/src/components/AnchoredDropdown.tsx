import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Renders dropdown content into `document.body` via a portal, positioned with
 * `fixed` relative to an anchor element. This guarantees the menu floats on
 * TOP of everything and is never clipped by an ancestor's `overflow-hidden`
 * (table cards commonly use it). Closes on outside click, scroll, or resize.
 *
 * Pass the trigger (button) or its wrapper as `anchorRef`. The menu width can
 * be fixed via `width`; otherwise it falls back to the anchor's width.
 */
export function AnchoredDropdown({
  open,
  anchorRef,
  onClose,
  align = "left",
  placement = "down",
  width,
  // Must sit ABOVE modals/dialogs (which use z-[10000]) so dropdowns opened
  // inside a modal float on top instead of behind it. 9999 was below the
  // create-user modal's content layer.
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

  const place = () => {
    const el = anchorRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    // Clamp against the menu's ACTUAL rendered width once it's mounted — its
    // content may be wider than the anchor (e.g. long labels). Falling back to
    // the anchor width alone let a wide menu spill past the right edge.
    const measuredW = menuRef.current?.getBoundingClientRect().width;
    const w = width ?? (measuredW ? Math.ceil(measuredW) : Math.max(180, r.width));
    let left = align === "right" ? r.right - w : r.left;
    left = Math.round(
      Math.min(Math.max(8, left), window.innerWidth - w - 8),
    );
    // Auto-flip: when the caller didn't force "up" and the menu doesn't fit
    // below the anchor, flip upward if there's more room above.
    const menuH = menuRef.current?.getBoundingClientRect().height ?? 0;
    const spaceBelow = window.innerHeight - r.bottom - 6;
    const spaceAbove = r.top - 6;
    const effectivePlacement =
      placement === "up"
        ? "up"
        : menuH > 0 && spaceBelow < menuH && spaceAbove > spaceBelow
        ? "up"
        : "down";
    const next =
      effectivePlacement === "up"
        ? { bottom: Math.round(window.innerHeight - r.top + 6), left }
        : { top: Math.round(r.bottom + 6), left };
    setPos((prev) =>
      prev &&
      prev.left === next.left &&
      prev.top === next.top &&
      prev.bottom === next.bottom
        ? prev
        : next,
    );
  };

  useEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, align, placement, width, anchorRef]);

  // After the menu mounts we can measure its real width; re-clamp before paint
  // so a menu wider than its anchor never flashes overflowing the viewport.
  // The setPos bail-out above stops this from looping once it converges.
  useLayoutEffect(() => {
    if (open) place();
  });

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

  // When this menu is portaled inside a modal (e.g. Radix Dialog), the modal
  // library sets `document.body { pointer-events: none }` and only re-enables
  // it on its own layer. A body-portaled menu would inherit `none` and its
  // items become unclickable. The portal div forces `pointer-events: auto`
  // (see style below); here we also stop pointer events from bubbling to
  // `document` so the dialog's outside-pointerdown handler doesn't treat a
  // click *inside* this menu as an outside click and dismiss the dialog.
  // A native listener on the menu node is used so it runs before the
  // document-level listener regardless of React's portal event routing.
  useEffect(() => {
    const el = menuRef.current;
    if (!open || !el) return;
    const stop = (e: Event) => e.stopPropagation();
    el.addEventListener("pointerdown", stop);
    el.addEventListener("mousedown", stop);
    return () => {
      el.removeEventListener("pointerdown", stop);
      el.removeEventListener("mousedown", stop);
    };
  }, [open, pos]);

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
        pointerEvents: "auto",
      }}
    >
      {children}
    </div>,
    document.body,
  );
}

export default AnchoredDropdown;

import { useState, useRef, useEffect, useLayoutEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  MoreVerticalIcon,
  PencilIcon,
  Trash2Icon,
  EyeIcon,
} from "lucide-react";

const ADMIN_ROLES = ["Super Admin", "ຫົວໜ້າກົມ", "ລັດຖະມົນຕີ"];

export function getIsAdmin(): boolean {
  try {
    const auth = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
    if (!auth) return false;
    const { role } = JSON.parse(auth);
    return ADMIN_ROLES.includes(role);
  } catch {
    return false;
  }
}

/**
 * Custom action slot. Renders between View/Edit and Delete in the menu so
 * page-specific actions (e.g. "ອອກໃບຂົນສົ່ງ" on /e-permit issued rows)
 * can hook in without forking the component.
 *
 * `tone` drives the icon + hover colors — default is indigo (same as View);
 * "warning" is amber; "success" is emerald. Keep destructive actions out of
 * this list and use the dedicated `onDelete` slot so the red row stays
 * unambiguous.
 */
export interface RowActionExtraItem {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  tone?: "default" | "success" | "warning";
  testId?: string;
}

interface RowActionsMenuProps {
  onEdit?: () => void;
  onDelete?: () => void;
  onView?: () => void;
  isAdmin?: boolean;
  extraItems?: RowActionExtraItem[];
}

const TONE_CLASSES: Record<
  NonNullable<RowActionExtraItem["tone"]>,
  string
> = {
  default: "text-[#4f46e5]",
  success: "text-emerald-600",
  warning: "text-amber-600",
};

export function RowActionsMenu({
  onEdit,
  onDelete,
  onView,
  isAdmin,
  extraItems,
}: RowActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(
    null,
  );
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Position the portal-mounted menu under the trigger. Run on open + on
  // scroll/resize so the menu tracks the row if the user scrolls before
  // clicking an item. The menu is sized to fit its content (max-content),
  // so we measure its real width/height after mount rather than assuming.
  useLayoutEffect(() => {
    if (!open) {
      setMenuPos(null);
      return;
    }
    const reposition = () => {
      const t = triggerRef.current;
      if (!t) return;
      const rect = t.getBoundingClientRect();
      // Flip-above logic: if the menu would extend past the viewport
      // bottom, flip it above the trigger instead. First pass uses a
      //280px height estimate; after mount we re-run with the menu's real
      // measured height so the flip decision is accurate. Scroll/resize
      // re-run keeps it tracking.
      const MENU_H = menuRef.current?.getBoundingClientRect().height || 280;
      const VIEWPORT_PAD = 8;
      const overflowsBottom =
        rect.bottom + 4 + MENU_H > window.innerHeight - VIEWPORT_PAD;
      const top = overflowsBottom
        ? Math.max(VIEWPORT_PAD, rect.top - 4 - MENU_H)
        : rect.bottom + 4;
      setMenuPos({
        top,
        // Anchor the menu's right edge to the trigger's right edge via a
        // fixed `right` offset. This keeps the menu flush with the
        // (right-most) actions column regardless of its content-fit
        // width — no width measurement needed.
        right: Math.max(VIEWPORT_PAD, window.innerWidth - rect.right),
      });
    };
    reposition();
    // Re-measure once the menu has actually painted so we can use its
    // real height instead of the 280px estimate.
    const rafId = requestAnimationFrame(reposition);
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      const tgt = e.target as Node;
      if (menuRef.current && menuRef.current.contains(tgt)) return;
      if (triggerRef.current && triggerRef.current.contains(tgt)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const close = () => setOpen(false);

  // Portal-mounted dropdown sits above any table/cell overflow:hidden
  // ancestors and uses fixed positioning, so it's never clipped by a
  // sticky column or scrollable wrapper.
  const dropdown =
    open && menuPos
      ? createPortal(
          <div
            ref={menuRef}
            style={{
              position: "fixed",
              top: menuPos.top,
              right: menuPos.right,
              width: "max-content",
              minWidth: 160,
              maxWidth: 260,
              zIndex: 9999,
            }}
            className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-xl overflow-hidden py-1"
            role="menu"
          >
            {onView && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  close();
                  onView();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#475569] dark:text-[#94a3b8] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
              >
                <EyeIcon className="w-3.5 h-3.5 text-[#4f46e5] flex-shrink-0" />
                <span>ເບິ່ງລາຍລະອຽດ</span>
              </button>
            )}
            {onEdit && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  close();
                  onEdit();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#475569] dark:text-[#94a3b8] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
              >
                <PencilIcon className="w-3.5 h-3.5 text-[#f59e0b] flex-shrink-0" />
                <span>ແກ້ໄຂ</span>
              </button>
            )}
            {extraItems?.map((item, i) => (
              <button
                key={i}
                onClick={(e) => {
                  e.stopPropagation();
                  close();
                  item.onClick();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#475569] dark:text-[#94a3b8] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                data-testid={item.testId}
              >
                <span
                  className={`w-3.5 h-3.5 flex-shrink-0 inline-flex items-center justify-center ${
                    TONE_CLASSES[item.tone ?? "default"]
                  }`}
                >
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            ))}
            {onDelete && isAdmin && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  close();
                  setConfirmDelete(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-[#ef4444] hover:bg-[#fef2f2] dark:hover:bg-red-950/30 transition-colors"
              >
                <Trash2Icon className="w-3.5 h-3.5 flex-shrink-0" />
                <span>ລຶບ</span>
              </button>
            )}
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="w-8 h-8 rounded-xl border border-[#dedcff] dark:border-[#312e5f] bg-white dark:bg-[#16192a] flex items-center justify-center text-[#4f46e5] dark:text-[#a5b4fc] hover:bg-[#f0eeff] dark:hover:bg-[#1e2235] transition-colors"
        aria-label="ຈັດການ"
        data-testid="btn-row-actions"
      >
        <MoreVerticalIcon className="w-4 h-4" />
      </button>

      {dropdown}

      {confirmDelete && (
        <div
          className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4"
          onClick={() => setConfirmDelete(false)}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-sm p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-[#fef2f2] flex items-center justify-center">
                <Trash2Icon className="w-7 h-7 text-[#ef4444]" />
              </div>
            </div>
            <h3 className="text-center font-bold text-[#1e293b] dark:text-white text-base mb-2">
              ຢືນຢັນການລຶບ
            </h3>
            <p className="text-center text-sm text-[#64748b] dark:text-[#94a3b8] mb-6 leading-relaxed">
              ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບຂໍ້ມູນນີ້? ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDelete(false)}
                className="flex-1 h-10 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] text-sm hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
              >
                ຍົກເລີກ
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmDelete(false);
                  if (onDelete) onDelete();
                }}
                className="flex-1 h-10 rounded-xl bg-[#ef4444] hover:bg-[#dc2626] text-white text-sm transition-colors flex items-center justify-center gap-2"
                data-testid="btn-confirm-delete"
              >
                <Trash2Icon className="w-4 h-4" />
                ລຶບ
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

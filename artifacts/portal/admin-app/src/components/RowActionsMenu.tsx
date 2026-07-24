import { useState, useRef, useEffect } from "react";
import {
  MoreVerticalIcon,
  PencilIcon,
  Trash2Icon,
  EyeIcon,
} from "lucide-react";
import type { ReactNode } from "react";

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

interface RowActionsMenuProps {
  onEdit?: () => void;
  onDelete?: () => void;
  onView?: () => void;
  isAdmin?: boolean;
  extraItems?: Array<{
    label: string;
    icon?: ReactNode;
    tone?: "default" | "success" | "warning" | "danger";
    testId?: string;
    onClick: () => void;
  }>;
}

export function RowActionsMenu({
  onEdit,
  onDelete,
  onView,
  isAdmin,
  extraItems = [],
}: RowActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open && !confirmDelete) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open, confirmDelete]);

  const close = () => {
    setOpen(false);
  };

  return (
    <>
      <div className="relative inline-block" ref={menuRef}>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
          }}
          className="w-8 h-8 rounded-[14px] border border-[#dedcff] dark:border-[#312e5f] bg-white dark:bg-[#16192a] flex items-center justify-center text-[#4f46e5] dark:text-[#a5b4fc] hover:bg-[#f0eeff] dark:hover:bg-[#1e2235] transition-colors"
          aria-label="ຈັດການ"
          data-testid="btn-row-actions"
        >
          <MoreVerticalIcon className="w-4 h-4" />
        </button>

        {open && (
          <div
            className="absolute right-0 top-full mt-1 w-44 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg z-50 overflow-hidden py-1"
            style={{}}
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
            {extraItems.map((item) => {
              const toneClass =
                item.tone === "success"
                  ? "text-[#059669] hover:bg-[#ecfdf5] dark:hover:bg-emerald-950/30"
                  : item.tone === "warning"
                    ? "text-[#d97706] hover:bg-[#fffbeb] dark:hover:bg-amber-950/30"
                    : item.tone === "danger"
                      ? "text-[#ef4444] hover:bg-[#fef2f2] dark:hover:bg-red-950/30"
                      : "text-[#475569] dark:text-[#94a3b8] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]";
              return (
                <button
                  key={item.label}
                  onClick={(e) => {
                    e.stopPropagation();
                    close();
                    item.onClick();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm transition-colors ${toneClass}`}
                  data-testid={item.testId}
                >
                  {item.icon && (
                    <span className="w-3.5 h-3.5 flex-shrink-0">
                      {item.icon}
                    </span>
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {confirmDelete && (
        <div
          className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4"
          onClick={() => setConfirmDelete(false)}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-sm p-6"
            style={{}}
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

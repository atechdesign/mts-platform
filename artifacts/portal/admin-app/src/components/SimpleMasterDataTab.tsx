/**
 * SimpleMasterDataTab — generic CRUD tab for simple reference-data
 * categories (activities, currencies, stations, checkpoints, countries,
 * mineral types, transport types).
 *
 * Each instance owns its own state and persists to localStorage under
 * the storageKey passed in. The "extraField" prop lets each category
 * carry one category-specific column (e.g. "ສັນຍາລັກ" for currency,
 * "ປະເພດດ່ານ" for checkpoint) without forking the component.
 *
 * Schema:
 *   { id, code, nameLao, nameEn, extra, status }
 *
 * Storage: localStorage[`mts_master_data_${storageKey}_v1`]
 *
 * This pattern intentionally trades schema flexibility for very small
 * surface area. Categories that need richer fields (provinces with
 * region+districtCount, minerals with baseUnit+allowedUnits) should
 * stay on their bespoke tab implementations.
 */
import { useState, useEffect, useMemo } from "react";
import {
  SearchIcon,
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  XIcon,
  SaveIcon,
  AlertTriangleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";

export interface SimpleMasterRecord {
  id: number;
  code: string;
  nameLao: string;
  nameEn: string;
  extra: string;
  status: "active" | "inactive";
}

export interface SimpleMasterDataTabProps {
  storageKey: string; // e.g. "activities", "currencies"
  /** Heading shown above the table (Lao). */
  title: string;
  /** Optional column label for the extra field. Hide the column when omitted. */
  extraLabel?: string;
  /** Optional placeholder text for the extra-field input in the modal. */
  extraPlaceholder?: string;
  /** Initial rows to seed when localStorage has no saved data yet. */
  seed: Omit<SimpleMasterRecord, "id">[];
  /** Optional code-field placeholder, defaults to a generic example. */
  codePlaceholder?: string;
  /** Page size — defaults to 10. */
  pageSize?: number;
}

function loadFromStorage(
  storageKey: string,
  seed: Omit<SimpleMasterRecord, "id">[],
): SimpleMasterRecord[] {
  const fullKey = `mts_master_data_${storageKey}_v1`;
  try {
    const raw = localStorage.getItem(fullKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as SimpleMasterRecord[];
    }
  } catch (err) {
    console.warn("[SimpleMasterDataTab] hydrate failed:", err);
  }
  return seed.map((s, i) => ({ ...s, id: i + 1 }));
}

function saveToStorage(
  storageKey: string,
  rows: SimpleMasterRecord[],
): void {
  const fullKey = `mts_master_data_${storageKey}_v1`;
  try {
    localStorage.setItem(fullKey, JSON.stringify(rows));
  } catch (err) {
    console.warn("[SimpleMasterDataTab] save failed:", err);
  }
}

export const SimpleMasterDataTab = ({
  storageKey,
  title,
  extraLabel,
  extraPlaceholder,
  seed,
  codePlaceholder = "ABC001",
  pageSize = 10,
}: SimpleMasterDataTabProps): JSX.Element => {
  const [rows, setRows] = useState<SimpleMasterRecord[]>(() =>
    loadFromStorage(storageKey, seed),
  );

  // Persist on every change.
  useEffect(() => {
    saveToStorage(storageKey, rows);
  }, [storageKey, rows]);

  // ── Search + pagination ──────────────────────────────────────────
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        r.nameLao.toLowerCase().includes(q) ||
        r.nameEn.toLowerCase().includes(q) ||
        r.extra.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  // ── Modal state ──────────────────────────────────────────────────
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<SimpleMasterRecord | null>(null);
  const [form, setForm] = useState<Omit<SimpleMasterRecord, "id">>({
    code: "",
    nameLao: "",
    nameEn: "",
    extra: "",
    status: "active",
  });
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: "",
      nameLao: "",
      nameEn: "",
      extra: "",
      status: "active",
    });
    setShowModal(true);
  };

  const openEdit = (record: SimpleMasterRecord) => {
    setEditing(record);
    setForm({
      code: record.code,
      nameLao: record.nameLao,
      nameEn: record.nameEn,
      extra: record.extra,
      status: record.status,
    });
    setShowModal(true);
  };

  const handleSave = () => {
    if (!form.nameLao.trim() && !form.code.trim()) {
      // Need at least one of code or name.
      return;
    }
    if (editing) {
      setRows((prev) =>
        prev.map((r) => (r.id === editing.id ? { ...r, ...form } : r)),
      );
    } else {
      const nextId =
        rows.length === 0 ? 1 : Math.max(...rows.map((r) => r.id)) + 1;
      setRows((prev) => [...prev, { id: nextId, ...form }]);
    }
    setShowModal(false);
    setEditing(null);
  };

  const handleDelete = (id: number) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
    setDeleteConfirmId(null);
  };

  // ── Styles (mirror MasterDataPage conventions) ───────────────────
  const inputCls =
    "w-full h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2a2d3e] bg-white dark:bg-[#0f111a] text-sm text-[#202020] dark:text-[#e2e8f0] outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]";
  const labelCls = "text-xs text-[#374151] dark:text-[#94a3b8] mb-1 block";

  return (
    <div className="bg-white dark:bg-[#16192a] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e]">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
        <div className="flex items-center gap-2 flex-1 flex-wrap">
          <h2 className="font-bold text-[#202020] dark:text-white text-base">
            {title}
          </h2>
          <div className="relative flex-1 sm:w-[260px] sm:flex-none">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="ຄົ້ນຫາ..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#e2e8f0] dark:border-[#2a2d3e] bg-white dark:bg-[#0f111a] text-sm text-[#202020] dark:text-[#e2e8f0] outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
            />
          </div>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#4f46e5] text-white text-sm font-medium hover:bg-[#4338ca] transition-colors"
        >
          <PlusIcon className="w-4 h-4" />
          ສ້າງໃໝ່
        </button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#f8fafc] dark:bg-[#0f1117] border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
              <th
                className="text-left px-4 py-3 text-xs font-semibold text-[#374151] dark:text-[#94a3b8]"
                style={{ width: 60 }}
              >
                ລຳດັບ
              </th>
              <th
                className="text-left px-4 py-3 text-xs font-semibold text-[#374151] dark:text-[#94a3b8]"
                style={{ width: 120 }}
              >
                Code
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-[#374151] dark:text-[#94a3b8]">
                ຊື່ (ລາວ)
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-[#374151] dark:text-[#94a3b8]">
                Name (EN)
              </th>
              {extraLabel && (
                <th className="text-left px-4 py-3 text-xs font-semibold text-[#374151] dark:text-[#94a3b8]">
                  {extraLabel}
                </th>
              )}
              <th
                className="text-center px-4 py-3 text-xs font-semibold text-[#374151] dark:text-[#94a3b8]"
                style={{ width: 120 }}
              >
                ສະຖານະ
              </th>
              <th
                className="text-center px-4 py-3 text-xs font-semibold text-[#374151] dark:text-[#94a3b8]"
                style={{ width: 120 }}
              >
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {paginated.length === 0 ? (
              <tr>
                <td
                  colSpan={extraLabel ? 7 : 6}
                  className="px-4 py-8 text-center text-sm text-[#94a3b8]"
                >
                  ບໍ່ມີຂໍ້ມູນ
                </td>
              </tr>
            ) : (
              paginated.map((r, idx) => (
                <tr
                  key={r.id}
                  className="border-b border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f5f3ff] dark:hover:bg-[#1e1b4b]/20 transition-colors"
                >
                  <td className="px-4 py-3 text-xs text-[#94a3b8]">
                    {(page - 1) * pageSize + idx + 1}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#1e1b4b] dark:text-[#a5b4fc]">
                    {r.code || "—"}
                  </td>
                  <td className="px-4 py-3 text-sm text-[#202020] dark:text-gray-200">
                    {r.nameLao || "—"}
                  </td>
                  <td className="px-4 py-3 text-sm text-[#64748b] dark:text-gray-400">
                    {r.nameEn || "—"}
                  </td>
                  {extraLabel && (
                    <td className="px-4 py-3 text-sm text-[#202020] dark:text-gray-200">
                      {r.extra || "—"}
                    </td>
                  )}
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${
                        r.status === "active"
                          ? "bg-[#f0fdf4] text-[#16a34a] border-[#bbf7d0]"
                          : "bg-[#f1f5f9] text-[#475569] border-[#cbd5e1]"
                      }`}
                    >
                      {r.status === "active" ? "ໃຊ້ງານ" : "ປິດໃຊ້ງານ"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => openEdit(r)}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#4f46e5] transition-colors"
                        aria-label="Edit"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmId(r.id)}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#64748b] hover:bg-[#fef2f2] hover:text-[#dc2626] transition-colors"
                        aria-label="Delete"
                      >
                        <Trash2Icon className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {filtered.length > pageSize && (
        <div className="flex items-center justify-between p-4 border-t border-[#e2e8f0] dark:border-[#2a2d3e]">
          <span className="text-xs text-[#64748b]">
            {(page - 1) * pageSize + 1}–
            {Math.min(page * pageSize, filtered.length)} / {filtered.length}{" "}
            ລາຍການ
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1a1d2e] disabled:opacity-30 transition-colors"
            >
              <ChevronLeftIcon className="w-4 h-4 text-[#64748b]" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                onClick={() => setPage(p)}
                className={`w-8 h-8 rounded-lg text-xs font-medium transition-colors ${
                  page === p
                    ? "bg-[#4f46e5] text-white"
                    : "text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1a1d2e]"
                }`}
              >
                {p}
              </button>
            ))}
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1a1d2e] disabled:opacity-30 transition-colors"
            >
              <ChevronRightIcon className="w-4 h-4 text-[#64748b]" />
            </button>
          </div>
        </div>
      )}

      {/* ── Create / Edit modal ──────────────────────────────────── */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#16192a] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
              <h3 className="font-bold text-[#202020] dark:text-white">
                {editing ? `ແກ້ໄຂ ${title}` : `ສ້າງ ${title}`}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1a1d2e]"
              >
                <XIcon className="w-4 h-4 text-[#64748b]" />
              </button>
            </div>
            <div className="p-4 flex flex-col gap-3">
              <div>
                <label className={labelCls}>Code</label>
                <input
                  type="text"
                  value={form.code}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, code: e.target.value }))
                  }
                  placeholder={codePlaceholder}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>ຊື່ (ລາວ)</label>
                <input
                  type="text"
                  value={form.nameLao}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, nameLao: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Name (EN)</label>
                <input
                  type="text"
                  value={form.nameEn}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, nameEn: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
              {extraLabel && (
                <div>
                  <label className={labelCls}>{extraLabel}</label>
                  <input
                    type="text"
                    value={form.extra}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, extra: e.target.value }))
                    }
                    placeholder={extraPlaceholder}
                    className={inputCls}
                  />
                </div>
              )}
              <div>
                <label className={labelCls}>ສະຖານະ</label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      status: e.target.value as "active" | "inactive",
                    }))
                  }
                  className={inputCls}
                >
                  <option value="active">ໃຊ້ງານ</option>
                  <option value="inactive">ປິດໃຊ້ງານ</option>
                </select>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 p-4 border-t border-[#e2e8f0] dark:border-[#2a2d3e]">
              <button
                onClick={() => setShowModal(false)}
                className="h-9 px-4 rounded-lg border border-[#e2e8f0] dark:border-[#2a2d3e] text-sm text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1a1d2e]"
              >
                ຍົກເລີກ
              </button>
              <button
                onClick={handleSave}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#4f46e5] text-white text-sm font-medium hover:bg-[#4338ca]"
              >
                <SaveIcon className="w-4 h-4" />
                {editing ? "ບັນທຶກ" : "ສ້າງ"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete confirm dialog ────────────────────────────────── */}
      {deleteConfirmId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setDeleteConfirmId(null)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#16192a] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e] shadow-2xl p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 mb-4">
              <div className="shrink-0 w-10 h-10 rounded-full bg-[#fee2e2] flex items-center justify-center">
                <AlertTriangleIcon className="w-5 h-5 text-[#dc2626]" />
              </div>
              <div>
                <h3 className="font-bold text-[#202020] dark:text-white mb-1">
                  ຢືນຢັນການລົບ
                </h3>
                <p className="text-sm text-[#64748b]">
                  ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລົບລາຍການນີ້? ການກະທຳນີ້ບໍ່ສາມາດຍ້ອນກັບໄດ້.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="h-9 px-4 rounded-lg border border-[#e2e8f0] dark:border-[#2a2d3e] text-sm text-[#64748b] hover:bg-[#f1f5f9]"
              >
                ຍົກເລີກ
              </button>
              <button
                onClick={() => handleDelete(deleteConfirmId)}
                className="h-9 px-4 rounded-lg bg-[#dc2626] text-white text-sm font-medium hover:bg-[#b91c1c]"
              >
                ລົບ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

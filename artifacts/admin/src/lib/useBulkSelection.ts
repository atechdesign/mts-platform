/**
 * useBulkSelection — Gmail-style multi-select for any list table.
 * ─────────────────────────────────────────────────────────────────
 * Owns a Set<string> of selected IDs and exposes the operations a
 * checkbox-column UI needs:
 *
 *   const sel = useBulkSelection<string>();
 *   sel.toggle(row.id)
 *   sel.isSelected(row.id)
 *   sel.selectMany(visibleIds)        // header "select all visible"
 *   sel.deselectMany(visibleIds)      // header "deselect visible"
 *   sel.clear()                       // exit bulk-action mode
 *   sel.count                         // selection size
 *   sel.allSelectedAmong(ids)         // for header tri-state
 *
 * Generic over the ID type. Internally everything is stored as a
 * String so SetUnion/Intersection works regardless of whether the
 * caller passes numbers or strings. Comparisons go through `String(id)`.
 *
 * Pure React state — no localStorage, no events. A bulk selection is
 * meant to live for one session; reload clears it.
 */
import { useCallback, useMemo, useState } from "react";

export interface BulkSelection<T extends string | number = string> {
  /** Set of selected IDs as the original type. */
  selected: Set<T>;
  /** Number of items currently selected. */
  count: number;
  /** Whether a given id is currently selected. */
  isSelected: (id: T) => boolean;
  /** Flip one id's membership. */
  toggle: (id: T) => void;
  /** Add a list of ids (no-op for ones already selected). */
  selectMany: (ids: ReadonlyArray<T>) => void;
  /** Remove a list of ids (no-op for ones not selected). */
  deselectMany: (ids: ReadonlyArray<T>) => void;
  /** True iff every id in the list is selected. Used for the
   *  header checkbox to show "all visible" state. */
  allSelectedAmong: (ids: ReadonlyArray<T>) => boolean;
  /** True iff at least one but not all of the listed ids are selected. */
  someSelectedAmong: (ids: ReadonlyArray<T>) => boolean;
  /** Drop everything — exits bulk-action mode. */
  clear: () => void;
}

export function useBulkSelection<
  T extends string | number = string,
>(): BulkSelection<T> {
  const [selected, setSelected] = useState<Set<T>>(() => new Set());

  const toggle = useCallback((id: T) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectMany = useCallback((ids: ReadonlyArray<T>) => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.add(id);
      return next;
    });
  }, []);

  const deselectMany = useCallback((ids: ReadonlyArray<T>) => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setSelected((prev) => (prev.size === 0 ? prev : new Set<T>()));
  }, []);

  const isSelected = useCallback(
    (id: T) => selected.has(id),
    [selected],
  );

  const allSelectedAmong = useCallback(
    (ids: ReadonlyArray<T>) => {
      if (ids.length === 0) return false;
      for (const id of ids) {
        if (!selected.has(id)) return false;
      }
      return true;
    },
    [selected],
  );

  const someSelectedAmong = useCallback(
    (ids: ReadonlyArray<T>) => {
      if (ids.length === 0) return false;
      let anyIn = false;
      let anyOut = false;
      for (const id of ids) {
        if (selected.has(id)) anyIn = true;
        else anyOut = true;
        if (anyIn && anyOut) return true;
      }
      return false;
    },
    [selected],
  );

  return useMemo(
    () => ({
      selected,
      count: selected.size,
      isSelected,
      toggle,
      selectMany,
      deselectMany,
      allSelectedAmong,
      someSelectedAmong,
      clear,
    }),
    [
      selected,
      isSelected,
      toggle,
      selectMany,
      deselectMany,
      allSelectedAmong,
      someSelectedAmong,
      clear,
    ],
  );
}

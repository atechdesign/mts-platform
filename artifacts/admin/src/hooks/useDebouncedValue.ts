import { useEffect, useState } from "react";

/**
 * Debounce a fast-changing value (e.g. a search input) so downstream
 * effects (queries, URL sync) only run after the user pauses.
 */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(t);
  }, [value, delay]);

  return debounced;
}

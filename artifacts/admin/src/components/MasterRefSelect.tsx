import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { SearchableDropdown } from "@/components/SearchableDropdown";

/**
 * A SearchableDropdown backed by a master-data reference endpoint
 * (`/api/master-data/<countries|checkpoints|...>`). It exists to stop dirty
 * free-text from entering business records: the user can only pick a real
 * master entry instead of typing junk.
 *
 * Contract: the persisted value is the canonical **name_lao** (NOT the code),
 * so existing display sites (cert, letter, customs, detail page) keep rendering
 * a human-readable name, and the TaxRIS barcode mapping (`buildBarcodePayload`,
 * name→code) keeps working. The backend also accepts a raw code as a fallback.
 *
 * A legacy/non-standard stored value (e.g. an OCR typo on an existing record)
 * is kept visible and selectable — flagged with ⚠︎ — so editing never silently
 * drops what was already there.
 */
export interface MasterRefSelectProps {
  /** List endpoint, e.g. "/api/master-data/checkpoints". `?activeOnly=1` is added. */
  endpoint: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Display language for the label only — the stored value is always name_lao. */
  lang?: "lo" | "en";
  disabled?: boolean;
}

interface MasterRefRow {
  code?: string;
  nameLao?: string;
  nameEn?: string;
  name?: string;
}

export function MasterRefSelect({
  endpoint,
  value,
  onChange,
  placeholder,
  lang = "lo",
  disabled,
}: MasterRefSelectProps) {
  const { data = [] } = useQuery<MasterRefRow[]>({
    queryKey: [endpoint, "master-ref-select"],
    queryFn: async () => {
      try {
        const sep = endpoint.includes("?") ? "&" : "?";
        const res = await fetch(`${endpoint}${sep}activeOnly=1`, {
          credentials: "include",
        });
        if (!res.ok) return [];
        const json = await res.json();
        return (Array.isArray(json) ? json : (json.data ?? [])) as MasterRefRow[];
      } catch {
        return [];
      }
    },
    staleTime: 5 * 60 * 1000,
  });

  const options = useMemo(() => {
    const opts = data
      .map((r) => {
        const nameLao = String(r.nameLao || r.name || "").trim();
        const nameEn = String(r.nameEn || "").trim();
        // Persist name_lao so display + barcode mapping keep working.
        const optValue = nameLao || nameEn || String(r.code || "").trim();
        const label =
          lang === "en"
            ? nameEn || nameLao || optValue
            : nameLao || nameEn || optValue;
        return { value: optValue, label };
      })
      .filter((o) => o.value);

    // Keep any legacy/non-standard stored value visible & editable.
    if (value && !opts.some((o) => o.value === value)) {
      opts.unshift({ value, label: `${value} ⚠︎` });
    }
    return opts;
  }, [data, lang, value]);

  return (
    <SearchableDropdown
      options={options}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      disabled={disabled}
    />
  );
}

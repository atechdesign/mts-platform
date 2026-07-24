import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getCompanies } from "@admin/lib/companyStore";
import type { CompanyData } from "@admin/lib/companyData";
import { SearchableDropdown } from "./SearchableDropdown";

interface CompanyPickerProps {
  /** Selected value. By default this is the company's `nameLao`, which is
   *  what the rest of the system stores. Pass `valueField="id"` to bind by
   *  numeric id instead. */
  value: string;
  onChange: (value: string, company: CompanyData | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Which field to use as the option value. Default `"nameLao"`. */
  valueField?: "id" | "nameLao" | "nameEnglish" | "tin";
  /** Which language label to show. Default uses Lao name with English fallback. */
  lang?: "lo" | "en";
  "data-testid"?: string;
  name?: string;
}

/**
 * A reusable company picker that pulls the list of companies from the backend
 * (`GET /api/companies`) and presents them as a searchable dropdown.
 *
 * Use this everywhere a user would otherwise be asked to TYPE a company name
 * in free text — keeping the data normalized and avoiding typos that break
 * downstream lookups.
 */
export function CompanyPicker({
  value,
  onChange,
  placeholder,
  disabled = false,
  className = "",
  valueField = "nameLao",
  lang = "lo",
  "data-testid": testId,
  name,
}: CompanyPickerProps) {
  const { data: companies = [], isLoading } = useQuery<CompanyData[]>({
    queryKey: ["/api/companies"],
    queryFn: getCompanies,
    staleTime: 60_000,
  });

  const options = useMemo(() => {
    const seen = new Set<string>();
    const opts: { value: string; label: string }[] = [];
    for (const c of companies) {
      const v = String(c[valueField] ?? "").trim();
      if (!v || seen.has(v)) continue;
      seen.add(v);
      const primary = lang === "en"
        ? c.nameEnglish || c.nameLao
        : c.nameLao || c.nameEnglish;
      const tinSuffix = c.tin ? ` · TIN ${c.tin}` : "";
      opts.push({
        value: v,
        label: `${primary || v}${tinSuffix}`,
      });
    }
    // Stable, alphabetical by label so the dropdown is predictable.
    opts.sort((a, b) => a.label.localeCompare(b.label, "lo"));
    return opts;
  }, [companies, valueField, lang]);

  // If the current `value` doesn't match any known company (e.g. legacy free-
  // text data), surface it as a "(custom) ..." entry so the dropdown still
  // shows what's stored.
  const optionsWithCurrent = useMemo(() => {
    if (!value) return options;
    if (options.some((o) => o.value === value)) return options;
    return [{ value, label: `${value} (ບໍ່ມີໃນລະບົບ)` }, ...options];
  }, [options, value]);

  const handleChange = (next: string) => {
    const found = companies.find(
      (c) => String(c[valueField] ?? "") === next,
    ) ?? null;
    onChange(next, found);
  };

  return (
    <SearchableDropdown
      options={optionsWithCurrent}
      value={value}
      onChange={handleChange}
      placeholder={
        placeholder ||
        (isLoading
          ? lang === "en"
            ? "Loading companies..."
            : "ກຳລັງໂຫຼດບໍລິສັດ..."
          : lang === "en"
            ? "Select a company"
            : "ເລືອກບໍລິສັດ")
      }
      disabled={disabled || isLoading}
      className={className}
      data-testid={testId}
      name={name}
    />
  );
}

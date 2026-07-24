// Lightweight CSV export via the native Share sheet. No file-system dependency:
// we share the CSV as text so the user can paste it into a spreadsheet / send it.
// Used by the "download / export" header buttons on the list screens
// (mineral-movement, quota-sales, royalty-calc, transport-manifest).
import { Share, Platform } from "react-native";

export type CsvColumn<T> = {
  label: string;
  value: (row: T) => string | number | null | undefined;
};

function esc(v: string | number | null | undefined): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function rowsToCsv<T>(columns: CsvColumn<T>[], rows: T[]): string {
  const header = columns.map((c) => esc(c.label)).join(",");
  const body = rows.map((r) => columns.map((c) => esc(c.value(r))).join(",")).join("\n");
  return `${header}\n${body}`;
}

/**
 * Serialise `rows` to CSV and open the native Share sheet.
 * Resolves silently if the user cancels. Returns the number of rows exported.
 */
export async function shareCsv<T>(
  title: string,
  columns: CsvColumn<T>[],
  rows: T[],
): Promise<number> {
  const csv = rowsToCsv(columns, rows);
  const message = `${title} (${rows.length})\n\n${csv}`;
  try {
    await Share.share(Platform.OS === "ios" ? { message, title } : { message });
  } catch {
    // user dismissed the share sheet — not an error
  }
  return rows.length;
}

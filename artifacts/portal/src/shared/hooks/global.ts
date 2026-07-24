import Swal, { SweetAlertIcon, type SweetAlertOptions } from "sweetalert2";
import { clearAllFilesFromIndexedDB } from "@/shared/hooks/useFileStorage";
import { clearAllFilesFromIndexedDB2 } from "../lib/indexedDB";

const buildSweetAlertCustomClass = (
  icon: SweetAlertIcon,
  surface: "dialog" | "toast",
) => ({
  container: `mts-swal-container mts-swal-${surface}-container`,
  popup: `mts-swal-popup mts-swal-${surface} mts-swal-${surface}-${icon}`,
  title: "mts-swal-title",
  htmlContainer: "mts-swal-html",
  icon: `mts-swal-icon mts-swal-icon-${icon}`,
  actions: "mts-swal-actions",
  confirmButton: `mts-swal-button mts-swal-button-confirm mts-swal-button-confirm-${icon}`,
  cancelButton: "mts-swal-button mts-swal-button-cancel",
  closeButton: "mts-swal-close",
  timerProgressBar: `mts-swal-timer-progress mts-swal-timer-progress-${icon}`,
});

const buildSweetAlertDialogOptions = (icon: SweetAlertIcon): SweetAlertOptions => ({
  backdrop: "rgba(15, 23, 42, 0.42)",
  buttonsStyling: false,
  customClass: buildSweetAlertCustomClass(icon, "dialog"),
  heightAuto: false,
  showClass: {
    popup: "mts-swal-enter",
  },
  hideClass: {
    popup: "mts-swal-exit",
  },
});

const buildSweetAlertToastOptions = (icon: SweetAlertIcon): SweetAlertOptions => ({
  backdrop: false,
  buttonsStyling: false,
  customClass: buildSweetAlertCustomClass(icon, "toast"),
  heightAuto: false,
  position: "bottom-end",
  showClass: {
    popup: "mts-swal-toast-enter",
  },
  hideClass: {
    popup: "mts-swal-toast-exit",
  },
  showCloseButton: true,
  toast: true,
});

export const dialogConfirm = async (
  title: string | null,
  text: string | null,
  icon: SweetAlertIcon | null,
) => {
  const resolvedIcon = icon ?? "warning";
  const result = await Swal.fire({
    ...buildSweetAlertDialogOptions(resolvedIcon),
    title: title ?? "ຢືນຢັນຄຳສັ່ງຕໍ່ໄປນີ້?",
    text: text ?? "",
    icon: resolvedIcon,
    showCancelButton: true,
    confirmButtonText: "ຕົກລົງ",
    cancelButtonText: "ຍົກເລີກ",
    reverseButtons: true,
  });
  return result.isConfirmed;
};

export const notification = async (
  icon: SweetAlertIcon | null,
  title: string | null,
  delay: number | null,
) => {
  const resolvedIcon = icon ?? "success";
  await Swal.fire({
    ...buildSweetAlertToastOptions(resolvedIcon),
    icon: resolvedIcon,
    title: title ?? "Success",
    showConfirmButton: false,
    timer: delay ?? 3000,
    timerProgressBar: true,
  });
};

export const formatTime = (dateInput: string | number | Date): string => {
  try {
    const date = new Date(dateInput);
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return `${hours}:${minutes}`;
  } catch (err) {
    console.error("formatTime error:", err);
    return "";
  }
};

export const formatDate = (dateInput: string | Date): string => {
  try {
    if (!dateInput) return "";
    const date = new Date(dateInput);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`; // dd/mm/yyyy
  } catch (err) {
    console.log(err);
    return `${dateInput}`;
  }
};
export const formatDateV2 = (dateInput: string | Date): string => {
  try {
    const date = new Date(dateInput);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${year}-${month}-${day}`; //yyyy-mm-dd
  } catch (err) {
    console.log(err);
    return `${dateInput}`;
  }
};
export const formatDateTime = (dateInput: string | Date): string => {
  try {
    if (!dateInput) return "";
    const date = new Date(dateInput);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return `${day}/${month}/${year} ${hours}:${minutes}`; // dd/mm/yyyy hh:mm
  } catch (err) {
    console.error("formatDateTime error:", err);
    return `${dateInput}`;
  }
};
export const formatDateV3 = (dateInput: string | Date): string => {
  try {
    const date = new Date(dateInput);
    const options: Intl.DateTimeFormatOptions = {
      month: "short",
      day: "numeric",
      year: "numeric",
    };
    return date.toLocaleDateString("en-GB", options); //  22 Jul 2025
  } catch (err) {
    console.error("formatDateV3 error:", err);
    return `${dateInput}`;
  }
};
export const formatDateToLong = (dateInput: string | Date): string => {
  try {
    const date = new Date(dateInput);
    const options: Intl.DateTimeFormatOptions = {
      month: "long",
      day: "numeric",
      year: "numeric",
    };
    return date.toLocaleDateString("en-US", options); // July 22, 2025
  } catch (err) {
    console.error("formatDateToLong error:", err);
    return `${dateInput}`;
  }
};
export const filterUnique = <T>(items: T[], key: keyof T): T[] => {
  try {
    if (!items?.length) return items;
    const result = items?.filter(
      (elm, idx, self) =>
        idx === self.findIndex((val) => val[key] === elm[key]),
    );
    return result;
  } catch (err) {
    console.log(err);
    return items;
  }
};
export const getImage = (file: string | null) => {
  if (!file) return;
  const url = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/uploads/${file}`;
  return url;
};
export const getImageBaseAdmin = (file: string | null) => {
  if (!file) return;
  const url = `${process.env.NEXT_PUBLIC_ADMIN_URL}/uploads/${file}`;
  return url;
};
export const copyCode = async (text: string) => {
  if (!text) return;
  await navigator.clipboard.writeText(text);
};
// "255.41 KB" (use SI units)
export function formatBytes(bytes: number, decimals = 2, useSI = true): string {
  if (bytes === 0) return "0 B";
  const base = useSI ? 1000 : 1024;
  const units = useSI
    ? ["B", "KB", "MB", "GB", "TB"]
    : ["B", "KiB", "MiB", "GiB", "TiB"];
  const i = Math.floor(Math.log(bytes) / Math.log(base));
  const value = bytes / Math.pow(base, i);
  return `${value.toFixed(decimals)} ${units[i]}`;
}
// logout
export const logout = async () => {
  try {
    const s = await dialogConfirm(
      "ທ່ານຕ້ອງການອອກຈາກລະບົບ ຫຼື ບໍ?",
      null,
      "question",
    );
    if (!s) return;
    // Clear the server-side httpOnly `mts_jwt` cookie so the middleware-gated
    // routes and the landing page both see the session as ended. Best-effort.
    try {
      await fetch("/api/v1/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (err) {
      console.warn("[Ignored Error]", err);
    }
    // clear local storage
    localStorage.clear();
    sessionStorage.clear();
    // Clear IndexedDB files
    await clearAllFilesFromIndexedDB();
    await clearAllFilesFromIndexedDB2();
    // redirect to login page
    globalThis.location.href = "/";
  } catch (err) {
    console.error("Logout error:", err);
  }
};
export const getColorCurrency = (currency: string) => {
  switch (currency) {
    case "LAK":
      return "!bg-[#F1F0FFFC] !text-primary";
    case "THB":
      return "!bg-[#FFECEC] !text-[#FC4242]";
    case "USD":
      return "!bg-[#FFF5E6] !text-[#FF9900]";
    default:
      return "";
  }
};
export const getBgCurrency = (currency: string) => {
  switch (currency) {
    case "LAK":
      return "!bg-[#E0E7FF] !text-[#4F46E5]";
    case "THB":
      return "!bg-[#FFECEC] !text-[#EF4444]";
    case "USD":
      return "!bg-[#F7FFFA] !text-[#00C853]";
    default:
      return "";
  }
};
export const getColorStatus = (status: string) => {
  switch (status) {
    case "PENDING":
      return "!bg-[#FFFAF1] !text-[#FF9900]";
    case "APPROVED":
      return "!bg-[#EEFFF5] !text-[#00C853]";
    case "REJECTED":
      return "!bg-[#FFF4F4] !text-[#FC4242]";
    case "CANCELLED":
      return "!bg-[#FFF4F4] !text-[#FC4242]";
    default:
      return "!bg-[#FFFAF1] !text-[#FF9900]";
  }
};
export const getTextStatus = (status: string) => {
  switch (status) {
    case "PENDING":
      return "ລໍຖ້າອະນຸມັດ";
    case "APPROVED":
      return "ອະນຸມັດແລ້ວ";
    case "REJECTED":
      return "ປະຕິເສດ";
    case "CANCELLED":
      return "ຍົກເລີກ";
    default:
      return "ລໍຖ້າອະນຸມັດ";
  }
};
export const getFileTypeFromMime = (mimeType: string): number => {
  if (mimeType.startsWith("image/")) return 1;
  if (mimeType === "application/pdf") return 2;
  return 0;
};
export const checkRole = (role: string, value: string): boolean => {
  const dataRole = role.toUpperCase();
  const dataValue = value.toUpperCase();
  if (dataRole === dataValue) return true;
  return false;
};

export const getFileTypeFromPath = (filePath: string): number => {
  if (!filePath) return 0;
  const extension = filePath.split(".").pop()?.toLowerCase();
  const imageExtensions = ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp"];
  if (extension && imageExtensions.includes(extension)) return 1;
  if (extension === "pdf") return 2;
  return 0;
};

// format number "5,000" to "5000"
export const formatNumberWithComma = (number: string): string => {
  const data = number.replaceAll(",", "");
  return Number.parseInt(data).toLocaleString() || "0";
};

/**
 * Format a number with thousand separators, e.g. 15000 → "15,000".
 * - Shows up to `maxDecimals` decimals only when present (no forced ".00").
 * - Preserves 0 (returns "0", not the fallback).
 * - Returns `fallback` for null / undefined / "" / non-numeric input.
 *
 * Use for quantities, areas, weights, volumes, counts, and money amounts.
 * Do NOT use for years, IDs, TINs, phone numbers, codes, or map coordinates.
 */
export const formatNumber = (
  value: number | string | null | undefined,
  options: { maxDecimals?: number; fallback?: string } = {},
): string => {
  const { maxDecimals = 2, fallback = "—" } = options;
  if (value === null || value === undefined || value === "") return fallback;
  const n =
    typeof value === "number" ? value : Number(String(value).replace(/,/g, ""));
  if (!Number.isFinite(n)) return typeof value === "string" ? value : fallback;
  return n.toLocaleString("en-US", { maximumFractionDigits: maxDecimals });
};

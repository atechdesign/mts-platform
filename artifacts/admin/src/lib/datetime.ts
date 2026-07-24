/**
 * Lao date/time formatting helpers.
 *
 * ทุกฟังก์ชัน pin timezone เป็น Asia/Vientiane (UTC+7) เสมอ — เพื่อให้ค่า
 * timestamp จาก server (ISO 8601 / UTC) แสดงผลตรงตามเวลาลาวเสมอ ไม่ว่าเครื่อง
 * ของผู้ใช้จะตั้ง timezone อะไร.
 *
 * ใช้กับ "การแสดงผล" เท่านั้น — ห้ามใช้กับค่า <input type="date"> หรือ payload
 * ที่ส่งกลับ API (พวกนั้นต้องเป็น ISO/UTC).
 */

export const LAO_TIME_ZONE = "Asia/Vientiane"; // UTC+7

type DateInput = string | number | Date | null | undefined;

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === "") return null;
  let v: DateInput = value;
  // Accept compact YYYYMMDD (some payment dates arrive un-dashed)
  if (typeof v === "string" && /^\d{8}$/.test(v)) {
    v = `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`;
  }
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * DD-MM-YYYY ตามเวลาลาว (UTC+7).
 * คืน "" ถ้า input ว่าง/ไม่ถูกต้อง (drop-in กับ pattern `value ? ... : ""`).
 */
export function formatLaoDate(value: DateInput): string {
  const d = toDate(value);
  if (!d) return "";
  return d
    .toLocaleDateString("en-GB", { timeZone: LAO_TIME_ZONE })
    .replace(/\//g, "-");
}

/**
 * DD-MM-YYYY HH:mm (24 ชม.) ตามเวลาลาว (UTC+7).
 * คืน "" ถ้า input ว่าง/ไม่ถูกต้อง.
 */
export function formatLaoDateTime(value: DateInput): string {
  const d = toDate(value);
  if (!d) return "";
  const date = d
    .toLocaleDateString("en-GB", { timeZone: LAO_TIME_ZONE })
    .replace(/\//g, "-");
  const time = d.toLocaleTimeString("en-GB", {
    timeZone: LAO_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${date} ${time}`;
}

/**
 * HH:mm (24 ชม.) ตามเวลาลาว (UTC+7).
 * คืน "" ถ้า input ว่าง/ไม่ถูกต้อง.
 */
export function formatLaoTime(value: DateInput): string {
  const d = toDate(value);
  if (!d) return "";
  return d.toLocaleTimeString("en-GB", {
    timeZone: LAO_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

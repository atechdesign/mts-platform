/**
 * Derive a permit's transport fields (route) from its source calculation.
 *
 * The route is captured upstream by OCR of the sales notice
 * ("ໜັງສືແຈ້ງການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ") on /resource-calculation/create and
 * stored on the calculation as `transport_prefill` (jsonb) plus the dedicated
 * `origin_village/district/province`, `destination_country`, `export_checkpoint`
 * columns. This helper resolves a single origin/destination string pair so the
 * movement certificate ("ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ") shows a real route.
 *
 * Vehicle plate / driver are intentionally NOT derived here — a sales notice
 * does not carry them. They stay empty until captured at a later step.
 */

function asObject(value: unknown): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === "object") return value as Record<string, unknown>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

function str(value: unknown): string {
  if (value == null) return "";
  return String(value).trim();
}

export interface CalcTransportSource {
  transport_prefill?: unknown;
  origin_village?: unknown;
  origin_district?: unknown;
  origin_province?: unknown;
  destination_country?: unknown;
  export_checkpoint?: unknown;
}

export function deriveTransportFromCalc(
  calc: CalcTransportSource | null | undefined,
): { origin: string; destination: string } {
  const prefill = asObject(calc?.transport_prefill);

  const origin =
    str(prefill.origin) ||
    [calc?.origin_village, calc?.origin_district, calc?.origin_province]
      .map(str)
      .filter(Boolean)
      .join(", ");

  const destination =
    str(prefill.destination) ||
    str(calc?.destination_country) ||
    str(calc?.export_checkpoint);

  return { origin, destination };
}

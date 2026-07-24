import { forwardRef, type InputHTMLAttributes } from "react";

type NumberInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type"
> & {
  /** Raw numeric string (no thousand separators). */
  value: string | number | null | undefined;
  /** Receives the raw numeric string (no separators) for storage. */
  onChange: (rawValue: string) => void;
  /** Allow decimal point. Default: true. */
  allowDecimals?: boolean;
  /** Cap on digits after the decimal point. Default: unlimited. */
  decimalPlaces?: number;
  /** Allow negative numbers. Default: false. */
  allowNegative?: boolean;
};

const formatWithSeparator = (raw: string): string => {
  if (raw === "" || raw === "-") return raw;
  const [intPart, decPart] = raw.split(".");
  const sign = intPart.startsWith("-") ? "-" : "";
  const digits = sign ? intPart.slice(1) : intPart;
  if (digits === "") return sign + (decPart === undefined ? "" : `.${decPart}`);
  const asNumber = Number(digits);
  // Belt-and-suspenders: if Number() can't parse the digits as finite
  // (e.g. caller passed "NaN" / "Infinity" / a stray currency symbol),
  // collapse to empty rather than echoing "NaN" through toLocaleString.
  if (!Number.isFinite(asNumber)) return "";
  const intFormatted = asNumber.toLocaleString("en-US");
  const head = sign + intFormatted;
  if (decPart === undefined) return head;
  return `${head}.${decPart}`;
};

export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  (
    {
      value,
      onChange,
      allowDecimals = true,
      decimalPlaces,
      allowNegative = false,
      inputMode,
      ...rest
    },
    ref,
  ) => {
    // Sanitize against non-numeric strings that occasionally leak in
    // when upstream callers run `.toLocaleString()` on a NaN (e.g. a
    // failed price fetch that wrote "NaN" into form state). Without
    // this filter the input renders "NaN" / "NaN.00" verbatim, which
    // confused users on /resource-calculation/create. We treat "NaN",
    // "nan", and "Infinity" as empty so the field falls back to its
    // placeholder instead of displaying garbage.
    const raw = (() => {
      if (value === null || value === undefined) return "";
      const s = String(value);
      // Catch "NaN", "NaN.00", "NaN.123", "Infinity", "-Infinity",
      // "+Infinity" at the START of the string. Anything that begins
      // with one of these tokens is garbage from a failed numeric
      // op upstream — render an empty field instead of leaking it.
      if (/^(nan|[+-]?infinity)/i.test(s)) return "";
      return s;
    })();
    const display = formatWithSeparator(raw);

    const pattern = allowNegative
      ? allowDecimals
        ? /^-?\d*\.?\d*$/
        : /^-?\d*$/
      : allowDecimals
        ? /^\d*\.?\d*$/
        : /^\d*$/;

    return (
      <input
        ref={ref}
        type="text"
        inputMode={
          inputMode ?? (allowDecimals ? "decimal" : "numeric")
        }
        value={display}
        onChange={(e) => {
          const cleaned = e.target.value.replace(/,/g, "");
          if (cleaned !== "" && !pattern.test(cleaned)) return;
          if (
            decimalPlaces !== undefined &&
            cleaned.includes(".")
          ) {
            const [, decPart] = cleaned.split(".");
            if (decPart && decPart.length > decimalPlaces) return;
          }
          onChange(cleaned);
        }}
        {...rest}
      />
    );
  },
);
NumberInput.displayName = "NumberInput";

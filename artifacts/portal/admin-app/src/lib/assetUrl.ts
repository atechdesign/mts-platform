/**
 * Normalize a static-asset import to a string URL.
 *
 * Vite returns a `string` for `import x from "./logo.svg"` whereas Next.js's
 * webpack returns a `StaticImageData` object `{ src, height, width, ... }`.
 * The admin SPA now runs inside Next.js (mounted at /?module=overview), so
 * any image/SVG import can take either shape depending on which bundler
 * compiled it.
 *
 * Passing the raw import into `<img src={...}>` renders literally as
 * "[object Object]" under Next.js, which the browser then tries to GET as
 * `/[object Object]/` (404). Wrap every asset import with this helper to
 * keep both bundlers working.
 */
export function assetUrl(
  asset: string | { src?: string } | null | undefined,
): string {
  if (typeof asset === "string") return asset;
  if (asset && typeof asset === "object") return asset.src ?? "";
  return "";
}

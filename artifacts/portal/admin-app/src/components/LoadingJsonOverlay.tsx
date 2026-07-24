/**
 * LoadingJsonOverlay — full-screen busy indicator.
 * ─────────────────────────────────────────────────────────────────
 * Renders the MTS animated logo (`/mts-loading.gif`) on a frosted
 * backdrop. The GIF as exported has two artefacts: a dotted halftone
 * background around the swirl and a thick black horizontal line just
 * beneath it. Both are cropped/masked away with CSS so neither
 * touches the rendered overlay.
 *
 *   - `clip-path: inset(...)` on the <img> trims the bottom portion
 *     of the GIF, removing the black underline.
 *   - `mask-image: radial-gradient(...)` on the wrapper fades the
 *     outer edges of the visible square to transparent, hiding the
 *     dotted background while keeping the swirl crisp in the centre.
 *
 * The overlay is `bg-white/10` (very faint wash) plus a heavy
 * backdrop-blur so the underlying page is still readable.
 */

type LoadingJsonOverlayProps = {
  loading: boolean;
  /** Optional title rendered beneath the logo. Defaults to the Lao
   *  loading label `"ກຳລັງໂຫຼດ..."` so the overlay always shows a
   *  short status text — callers may pass `null` to hide it or
   *  override with a custom string. */
  title?: string | null;
  description?: string;
}

export function LoadingJsonOverlay({
  loading,
  title = "ກຳລັງໂຫຼດ...",
  description,
}: LoadingJsonOverlayProps) {
  if (!loading) return null;
  // Radial mask fades the GIF's outer halftone background AND its
  // baked-in black underline to transparent in one step.
  const radialMask =
    "radial-gradient(circle at 50% 45%, black 42%, transparent 72%)";
  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-testid="loading-screen-overlay"
    >
      {/* Frosted backdrop — sits behind the logo and obscures the
          underlying page with a blur + faint white wash. Tweaked
          stronger per Apr 2026 feedback (was no backdrop at all). */}
      <div
        aria-hidden
        className="absolute inset-0 bg-white/5 dark:bg-black/5 backdrop-blur-[2px]"
      />
      <div className="relative flex flex-col items-center animate-in fade-in zoom-in duration-200">
        <div
          className="w-56 h-56 overflow-hidden flex items-center justify-center"
          style={{
            WebkitMaskImage: radialMask,
            maskImage: radialMask,
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
            WebkitMaskSize: "100% 100%",
            maskSize: "100% 100%",
          }}
        >
          <img
            src="/mts-loading.gif"
            alt=""
            width={224}
            height={224}
            className="select-none pointer-events-none w-full h-full object-cover"
            draggable={false}
          />
        </div>
        {title ? (
          <p className="text-sm font-medium text-[#475569] dark:text-[#94a3b8] mt-2 tracking-wide">
            {title}
          </p>
        ) : null}
        {description ? (
          <p className="text-xs text-[#94a3b8] text-center max-w-[300px] mt-1">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );
}

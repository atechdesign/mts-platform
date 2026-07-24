"use client";

import { useRouter } from "next/navigation";

/**
 * Back control for the public verify page. Goes back in history when the page
 * was reached by navigation (e.g. the landing search); falls back to the home
 * page when opened directly (e.g. a fresh QR scan, where history is empty).
 */
export default function BackButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        if (typeof window !== "undefined" && window.history.length > 1) {
          router.back();
        } else {
          router.push("/");
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-[#0f172a]"
    >
      <span aria-hidden className="text-base leading-none">
        ←
      </span>
      ກັບຄືນ
    </button>
  );
}

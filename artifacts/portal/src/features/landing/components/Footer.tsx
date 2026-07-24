"use client";

// Landing-theme footer — visually identical to the marketing landing page's
// footer (indigo info panel + amber divider + darker bottom bar) so /login,
// /register and the landing all share one look. Standalone on purpose: no
// MUI, no i18n provider, no LandingPortalContext — safe to mount anywhere.
import React, { useEffect, useState } from "react";
import Link from "next/link";
import Logo from "@/assets/icons/mts-logo.png";
import { MapPin, Phone, Mail, Clock, ArrowUp } from "lucide-react";

const NAV_LINKS = [
  { href: "/#features", label: "ຄຸນສົມບັດ" },
  { href: "/#how-it-works", label: "ວິທີການເຮັດວຽກ" },
  { href: "/#roles", label: "ບົດບາດ" },
  { href: "/#modules", label: "ໂມດູນ" },
  { href: "/#contact", label: "ຕິດຕໍ່" },
];

export default function Footer(): JSX.Element {
  const [sysName, setSysName] = useState({
    lo: "ລະບົບຕິດຕາມແຮ່ທາດ",
    en: "Mineral Tracking System",
  });
  const [address, setAddress] = useState(
    "ຖະໜົນລ້ານຊ້າງ, ນະຄອນຫຼວງວຽງຈັນ",
  );
  const [sysLogo, setSysLogo] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/system-config/system_settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        setSysName((prev) => ({
          lo: String(d.systemNameLo || "").trim() || prev.lo,
          en: String(d.systemNameEn || "").trim() || prev.en,
        }));
        setAddress((prev) => String(d.addressLo || "").trim() || prev);
        const b64 = String(d.logoBase64 || "");
        if (b64.startsWith("data:image/")) setSysLogo(b64);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 300);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <footer id="contact" className="bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 md:grid-cols-3">
        {/* Contact info */}
        <div>
          <h3 className="mb-5 text-lg font-bold">ຂໍ້ມູນຕິດຕໍ່</h3>
          <ul className="space-y-3 text-sm text-white/85">
            <li className="flex items-start gap-3">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
              {address}
            </li>
            <li>
              <a
                href="tel:+85621412001"
                className="flex items-center gap-3 hover:text-white"
              >
                <Phone className="size-4 shrink-0" aria-hidden />
                (856) 21 412 001
              </a>
            </li>
            <li>
              <a
                href="mailto:info@mts.com"
                className="flex items-center gap-3 hover:text-white"
              >
                <Mail className="size-4 shrink-0" aria-hidden />
                info@mts.com
              </a>
            </li>
            <li className="flex items-center gap-3">
              <Clock className="size-4 shrink-0" aria-hidden />
              ຈັນ–ສຸກ 08:30–17:00
            </li>
          </ul>
        </div>

        {/* Quick links */}
        <div>
          <h3 className="mb-5 text-lg font-bold">ເຊື່ອມຕໍ່</h3>
          <ul className="space-y-2.5 text-sm text-white/85">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="underline-offset-4 hover:text-white hover:underline"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Online support blurb */}
        <div>
          <h3 className="mb-5 text-lg font-bold">ຊ່ອງທາງອອນໄລນ໌</h3>
          <p className="text-sm leading-7 text-white/85">
            ພວກເຮົາພ້ອມໃຫ້ບໍລິການ ແລະ ຕອບຄຳຖາມຂອງທ່ານ
            ກະລຸນາລະບຸລາຍລະອຽດຂອງທ່ານ
            ເພື່ອໃຫ້ພວກເຮົາສາມາດຊ່ວຍເຫຼືອທ່ານໄດ້ຢ່າງດີທີ່ສຸດ
            ຂອບໃຈທີ່ໃຊ້ບໍລິການຂອງພວກເຮົາ.
          </p>
        </div>
      </div>

      {/* amber divider + bottom bar */}
      <div className="h-[3px] w-full bg-amber-400/90" />
      <div className="bg-black/15">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-6 py-5 sm:flex-row sm:justify-between">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={sysLogo || Logo}
              alt="MTS"
              className="size-9 rounded-lg bg-white object-contain p-0.5"
            />
            <span className="flex flex-col leading-tight">
              <span className="text-sm font-bold">{sysName.lo}</span>
              <span className="text-[11px] font-medium text-white/70">
                {sysName.en}
              </span>
            </span>
          </div>
          <p className="text-sm text-white/85">
            © 2026 MTS. ສະຫງວນລິຂະສິດ.
          </p>
          <button
            type="button"
            aria-label="Back to top"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className={`flex size-10 items-center justify-center rounded-full bg-white/15 transition-all hover:bg-white/25 ${
              showTop ? "opacity-100" : "opacity-40"
            }`}
          >
            <ArrowUp className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </footer>
  );
}

"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import Image from "next/image";
import { Button } from "@mui/material";
import { ArrowForwardRounded } from "@mui/icons-material";
import bg_right_top from "@/assets/images/landing_page/bg-right-top.png";
import bg_right_bottom from "@/assets/images/landing_page/bg-right-button.png";
import { useLandingPortal } from "@/features/landing/context/LandingPortalContext";
import { localizedText } from "@/features/landing/utils/portalContent";
import MineralField from "./MineralField";

export default function Hero_section() {
  const { t, i18n } = useTranslation();
  const { portal } = useLandingPortal();
  const hero = portal?.hero;
  const title = localizedText(
    i18n.language,
    hero?.title_lo,
    hero?.title_en,
    t("landing.hero.title"),
  );
  const subtitle = localizedText(
    i18n.language,
    hero?.subtitle_lo,
    hero?.subtitle_en,
    t("landing.hero.description"),
  );
  const ctaLabel = localizedText(
    i18n.language,
    hero?.cta_lo,
    hero?.cta_en,
    t("landing.hero.cta_primary"),
  );
  const ctaLink = hero?.cta_link || "/register";

  const chips = ["QR Manifest", "WIM", "CCTV", "GIS", "AI Analytics"];

  return (
    <section>
      {/* hero-section keeps the base gradient/photo from globals.css; we layer
          a modern dark wash, glow orbs, a tech grid and the interactive mineral
          field on top, with all content wiring untouched. */}
      <div className="hero-section relative overflow-hidden pb-10 lg:pb-0">
        {/* dark modern wash over the base image */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0a0a1f]/85 via-[#141235]/70 to-[#1e1b4b]/60" />
        {/* glow orbs */}
        <div className="pointer-events-none absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="pointer-events-none absolute right-[-6%] top-[8%] h-[360px] w-[360px] rounded-full bg-violet-600/25 blur-3xl" />
        {/* tech grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.3]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
            maskImage:
              "radial-gradient(ellipse 80% 60% at 40% 30%, black 40%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 80% 60% at 40% 30%, black 40%, transparent 100%)",
          }}
        />
        {/* interactive mineral lattice */}
        <MineralField className="pointer-events-none absolute inset-0 h-full w-full" />

        <div className="container relative z-10 mx-auto max-w-screen-xl px-4">
          <div className="grid grid-cols-1 gap-6 pt-12 lg:grid-cols-5">
            <div className="pt-10 text-center text-white lg:col-span-3 lg:text-start">
              {/* official-system badge with pulse */}
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm backdrop-blur">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                {t("ລະບົບທາງການຂອງພາກລັດ", {
                  defaultValue: "Official government platform",
                })}
              </div>

              <h2 className="text-[28px] font-bold leading-[1.1] tracking-tight md:text-[44px]">
                {title}
              </h2>
              <p className="mx-auto mb-6 mt-4 max-w-[620px] text-md text-white/80 md:text-lg lg:mx-0">
                {subtitle}
              </p>

              <div className="flex items-center justify-center gap-4 lg:justify-start">
                <Button
                  variant="contained"
                  size="large"
                  disableElevation
                  endIcon={<ArrowForwardRounded />}
                  className="!min-w-[180px] !whitespace-nowrap !rounded-[16px] !bg-[#fff] !text-[14px] !font-bold !text-primary md:!text-normal"
                  href={ctaLink}
                  data-testid="hero-get-start-button"
                >
                  {ctaLabel}
                </Button>
                <Button
                  size="large"
                  variant="outlined"
                  disableElevation
                  className="!rounded-[16px] !border-white/40 !bg-[#ffffff1a] !text-[14px] !font-bold !text-white md:!text-normal"
                  style={{ backdropFilter: "blur(4px)" }}
                  href="/login"
                  data-testid="hero-guest-button"
                >
                  {t("ເຂົ້າສູ່ລະບົບ")}
                </Button>
              </div>

              {/* capability chips (facts, not stats) */}
              <div className="mt-9 flex flex-wrap justify-center gap-2 lg:justify-start">
                {chips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-xs text-white/60 backdrop-blur"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>

            {/* right showcase — content images in modern glass frames */}
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-1">
              <div className="group relative overflow-hidden rounded-xl border border-white/15 bg-white/[0.06] p-1.5 shadow-2xl backdrop-blur-xl transition-transform duration-300 hover:-translate-y-1">
                <div className="pointer-events-none absolute -inset-2 rounded-xl bg-gradient-to-br from-indigo-500/20 to-violet-600/10 opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100" />
                <Image
                  src={bg_right_top}
                  alt="Background Right Top"
                  height={400}
                  width={800}
                  className="relative !h-[180px] !w-full rounded-lg object-cover sm:!h-[300px]"
                />
              </div>
              <div className="group relative overflow-hidden rounded-xl border border-white/15 bg-white/[0.06] p-1.5 shadow-2xl backdrop-blur-xl transition-transform duration-300 hover:-translate-y-1">
                <div className="pointer-events-none absolute -inset-2 rounded-xl bg-gradient-to-br from-violet-500/20 to-sky-500/10 opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100" />
                <Image
                  src={bg_right_bottom}
                  alt="Background Right Bottom"
                  height={400}
                  width={800}
                  className="relative !h-[180px] !w-full rounded-lg object-cover sm:!h-[300px]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

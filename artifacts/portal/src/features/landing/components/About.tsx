"use client";
import Image from "next/image";
import { CircularProgress } from "@mui/material";
import logo_fo from "../../../assets/images/landing_page/logo-fo.png";
import logo_moic from "../../../assets/images/landing_page/moic.png";
import { useTranslation } from "react-i18next";
import { useLandingPortal } from "@/features/landing/context/LandingPortalContext";
import {
  cleanOnlineSupport,
  formatKipCompact,
  formatPortalNumber,
  localizedFeatureText,
  localizedText,
} from "@/features/landing/utils/portalContent";

export default function About(): JSX.Element {
  const { t, i18n } = useTranslation();
  const { loading, portal } = useLandingPortal();
  const about = portal?.about;
  const title = localizedText(
    i18n.language,
    about?.title_lo,
    about?.title_en,
    t("ກ່ຽວກັບພວກເຮົາ"),
  );
  const body = localizedText(
    i18n.language,
    about?.body_lo,
    about?.body_en,
    `${t("landing.about.col1")} ${t("landing.about.col2")}`,
  );
  const featureLabels = (about?.features ?? [])
    .map((feature, index) =>
      localizedFeatureText(i18n.language, feature, `Feature ${index + 1}`),
    )
    .filter(Boolean);
  const statItems = [
    {
      id: "companies",
      label: t("ບໍລິສັດ"),
      value: formatPortalNumber(
        portal?.stats?.companies_count ?? portal?.client_count,
      ),
      suffix: "+",
    },
    {
      id: "active-permits",
      label: t("ໃບອະນຸຍາດ"),
      value: formatPortalNumber(portal?.stats?.active_permits),
      suffix: "+",
    },
    {
      id: "provinces",
      label: t("ແຂວງທີ່ຄອບຄຸມ"),
      value: formatPortalNumber(portal?.stats?.provinces_covered),
      suffix: "",
    },
    {
      id: "services",
      label: t("ປະເພດບໍລິການ"),
      value: formatPortalNumber(portal?.service_count),
      suffix: "+",
    },
    {
      id: "annual-revenue",
      label: t("ລາຍຮັບຕໍ່ປີ"),
      value: formatKipCompact(portal?.stats?.annual_revenue_kip),
      suffix: "",
    },
    {
      id: "online-support",
      label: t("ບໍລິການອອນລາຍນ໌"),
      value: cleanOnlineSupport(portal?.online_support),
      suffix: "",
    },
  ];

  return (
    <section id="about">
      {/* About Section */}
      <div className="bg-white">
        <div className="container max-w-screen-xl mx-auto px-4 py-[90px]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            {/* Left Column - Text Content */}
            <div className="pr-0 md:pr-4 text-center md:text-left mb-10 md:mb-0 max-w-[500px]">
              <h1 className="text-2xl md:text-4xl font-bold mb-5 text-primary">
                {title}
              </h1>
              <p className="text-gray-700 leading-relaxed text-md md:text-lg">
                {body}
              </p>
              {featureLabels.length > 0 && (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {featureLabels.map((feature) => (
                    <div key={feature} className="flex items-start gap-3">
                      <span className="mt-2 h-2 w-2 rounded-full bg-primary flex-shrink-0" />
                      <p className="text-gray-700 text-sm md:text-base leading-relaxed">
                        {feature}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column - Logos */}
            <div className="flex items-center justify-center gap-16">
              <div data-testid="about-logo-finance">
                <Image
                  src={logo_fo}
                  alt="Ministry of Finance Logo"
                  className="w-auto h-[120px] lg:h-[182px] object-fill"
                  loading="lazy"
                />
              </div>
              <div data-testid="about-logo-moic">
                <Image
                  src={logo_moic}
                  alt="Ministry of Industry and Commerce Logo"
                  className="w-auto h-[120px] lg:h-[182px] object-fill"
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Statistics Section */}
      <div style={{ backgroundColor: "#edecff" }}>
        <div className="max-w-7xl mx-auto px-4 py-12">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {statItems.map((item) => (
              <div
                key={item.id}
                className="text-center py-4 md:py-6"
                data-testid={`landing-stat-${item.id}`}
              >
                <h3 className="text-primary mb-2">
                  {loading ? (
                    <CircularProgress size={40} />
                  ) : (
                    <span className="font-bold text-2xl sm:text-3xl lg:text-[30px]">
                      {item.value}
                      {item.value !== "0" && item.suffix}
                    </span>
                  )}
                </h3>
                <h4 className="text-primary text-sm sm:text-base md:text-[18px] leading-snug">
                  {item.label}
                </h4>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import CardService from "./CardService";
import license from "@/assets/icons/license.svg";
import quota from "@/assets/icons/quota.svg";
import mineral from "@/assets/icons/mineral.svg";
import natural from "@/assets/icons/natural.svg";
import transportation from "@/assets/icons/transportation.svg";
import { useTranslation } from "react-i18next";
import { useLandingPortal } from "@/features/landing/context/LandingPortalContext";
import { localizedFeatureText } from "@/features/landing/utils/portalContent";

interface ServiceCard {
  readonly icon: string;
  readonly title: string;
  readonly info: string;
  readonly path: string;
}

export default function Services() {
  const { t, i18n } = useTranslation();
  const { portal } = useLandingPortal();
  const defaultServices: ServiceCard[] = [
    {
      icon: license,
      title: t("landing.services.license.title"),
      info: t("landing.services.license.info"),
      path: "/login",
    },
    {
      icon: quota,
      title: t("landing.services.quota.title"),
      info: t("landing.services.quota.info"),
      path: "/login",
    },
    {
      icon: mineral,
      title: t("landing.services.mineral.title"),
      info: t("landing.services.mineral.info"),
      path: "/login",
    },
    {
      icon: natural,
      title: t("landing.services.natural.title"),
      info: t("landing.services.natural.info"),
      path: "/login",
    },
    {
      icon: transportation,
      title: t("landing.services.transportation.title"),
      info: t("landing.services.transportation.info"),
      path: "/login",
    },
  ];
  const cmsFeatures = portal?.about?.features ?? [];
  const listServices: ServiceCard[] =
    cmsFeatures.length > 0
      ? cmsFeatures.map((feature, index) => {
          const fallback = defaultServices[index % defaultServices.length];
          return {
            icon: fallback.icon,
            title: localizedFeatureText(i18n.language, feature, fallback.title),
            info: fallback.info,
            path: fallback.path,
          };
        })
      : defaultServices;

  return (
    <section id="services" className="bg-white">
      <div className="container max-w-screen-xl mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <h2 className="text-2xl md:text-4xl text-primary font-bold mb-3">
            {t("ບໍລິການຂອງພວກເຮົາ")}
          </h2>
          <p className="text-gray-700 text-md md:text-lg">
            {t("ຄຸ້ມຄອງທຸກຂັ້ນຕອນການຂຸດຄົ້ນແຮ່ທາດຢ່າງຄົບຖ້ວນ ແລະ ມີປະສິດທິພາບ")}
          </p>
        </div>
        {/* current services list */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {listServices.map((item) => (
            <div key={item.title}>
              <CardService dataCard={item} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

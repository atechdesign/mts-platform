import i18n from "i18next";
import { initReactI18next } from "react-i18next";
// en
import global_en from "./locales/en/global.json";
import landingPageEn from "./locales/en/landingPageEn.json";
import dashboardEn from "./locales/en/dashboard.json";
import loginEn from "./locales/en/loginEn.json";
import policyEn from "./locales/en/policyEn.json";
import registerEn from "./locales/en/registerEn.json";
import errorEn from "./locales/en/messagesEn.json";
// lo
import global_lo from "./locales/lo/global.json";
import landingPageLo from "./locales/lo/landingPageLo.json";
import dashboardLo from "./locales/lo/dashboard.json";
import loginLo from "./locales/lo/loginLo.json";
import policyLo from "./locales/lo/policyLo.json";
import LanguageDetector from "i18next-browser-languagedetector";
import registerLo from "./locales/lo/registerLo.json";
import errorLo from "./locales/lo/messagesLo.json";
i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      lo: {
        translation: {
          ...global_lo,
          ...errorLo,
          ...landingPageLo,
          ...dashboardLo,
          ...loginLo,
          ...policyLo,
          ...registerLo,
        },
      },
      en: {
        translation: {
          ...global_en,
          ...errorEn,
          ...landingPageEn,
          ...dashboardEn,
          ...loginEn,
          ...policyEn,
          ...registerEn,
        },
      },
    },
    fallbackLng: "lo",
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ["cookie", "localStorage"],
      caches: ["cookie"],
      lookupCookie: "i18next",
    },
  });

export default i18n;

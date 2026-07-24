"use client";
import React, { useState, useCallback } from "react";
import type { StaticImageData } from "next/image";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import laosImg from "@/assets/translates/laos.png";
import enImg from "@/assets/translates/en.png";
import { News, Portal } from "@/shared/types/landingPage";
import { landingService } from "@/features/landing/services/landingService";
import { Language } from "@/shared/constants";
import { notification } from "@/shared/hooks/global";
import { registerService } from "@/features/register/services/registerService";

type TranslateItem = {
  readonly code: string;
  readonly img: StaticImageData | string;
  readonly name: string;
};

const listTranslates: TranslateItem[] = [
  { code: Language.LAOTION, img: laosImg, name: "ລາວ" },
  { code: Language.ENGLISH, img: enImg, name: "English" },
];

export const useLandingPage = () => {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [langAnchorEl, setLangAnchorEl] = useState<null | HTMLElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [currentLocale, setCurrentLocale] = useState(listTranslates[0]);
  const openLangMenu = (event: React.MouseEvent<HTMLElement>) => {
    setLangAnchorEl(event.currentTarget);
  };
  const closeLangMenu = () => setLangAnchorEl(null);
  const changeLocale = async (code: string) => {
    i18n.changeLanguage(code);
    setCurrentLocale(listTranslates[code === Language.LAOTION ? 0 : 1]);
    closeLangMenu();
  };
  const onCheckCurrentLocale = useCallback(() => {
    if (i18n.language === Language.LAOTION) {
      setCurrentLocale(listTranslates[0]);
    } else {
      setCurrentLocale(listTranslates[1]);
    }
  }, [i18n.language]);

  const [open, setOpen] = useState(false);
  const toggleDrawer = (open: boolean) => {
    setOpen(open);
  };
  const listMenu = [
    { label: t("ໜ້າຫຼັກ"), href: "/" },
    { label: t("ກ່ຽວກັບພວກເຮົາ"), href: "#about" },
    { label: t("ບໍລິການ"), href: "#services" },
    { label: t("ຕິດຕໍ່ພວກເຮົາ"), href: "#contact" },
  ];
  let pathname;
  if (typeof window !== "undefined") {
    pathname = window.location.pathname;
  }
  const handleResize = () => {
    if (window.innerWidth <= 1280) {
      setOpen(false);
      setMobileOpen(false);
    }
  };

  // menu profile
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const openProfileMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };
  const closeProfileMenu = () => {
    setAnchorEl(null);
  };

  // about section
  const [loading, setLoading] = useState(false);
  const [portal, setPortal] = useState<Portal | null>(null);
  const getProtal = useCallback(async () => {
    try {
      setLoading(true);
      const data = await landingService.getPortal();
      setPortal(data);
      setLoading(false);
    } catch (err) {
      setLoading(false);
      console.error("Failed to fetch portal data:", err);
    }
  }, []);

  // new  section
  const [listNew, setListNew] = useState<News[]>([]);
  const getNews = useCallback(async () => {
    try {
      setLoading(true);
      const data = await landingService.getNews();
      setListNew(data || []);
      setLoading(false);
    } catch (err) {
      setLoading(false);
      console.error("Failed to fetch news data:", err);
    }
  }, []);

  // check status register
  const [idRegister, setIdRegister] = useState<string | null>(null);
  const statusRegister = async () => {
    try {
      setLoading(true);
      setTimeout(async () => {
        const { data } = await registerService.getStatusRegister(
          idRegister || ""
        );
        setLoading(false);
        router.push(`/register/${data?.data?.track_id}`);
      }, 2000);
    } catch (err: any) {
      setLoading(false);
      console.error("Failed to fetch register status:", err);
      notification("error", err.message || "Unknown error", 3000);
    }
  };

  return {
    i18n,
    router,
    langAnchorEl,
    mobileOpen,
    listTranslates,
    currentLocale,
    openLangMenu,
    closeLangMenu,
    changeLocale,
    onCheckCurrentLocale,
    open,
    toggleDrawer,
    listMenu,
    pathname,
    handleResize,
    setMobileOpen,
    setOpen,
    // profile menu
    anchorEl,
    openProfileMenu,
    closeProfileMenu,
    // about section
    loading,
    portal,
    getProtal,
    // news section
    list_new: listNew,
    getNews,
    // check status register
    idRegister,
    setIdRegister,
    statusRegister,
  };
};

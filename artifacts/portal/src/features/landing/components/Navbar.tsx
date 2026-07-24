"use client";
import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Logo from "@/assets/icons/mts-logo.png";
import Search from "@/assets/icons/search.svg";
import {
  AppBar,
  Toolbar,
  Button,
  Avatar,
  Typography,
  Menu,
  MenuItem,
  IconButton,
  Drawer,
  List,
  ListItem,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { useLandingPage } from "@/features/landing/hooks/useLandingPage";
import { useBackoffice } from "@/shared/hooks/useBackoffice";
import { useTranslation } from "react-i18next";
import { useAppSelector } from "@/shared/store";
import {
  AccessTimeOutlined,
  EmailOutlined,
  PhoneOutlined,
} from "@mui/icons-material";
import Image from "next/image";
import ProfileMenuPopover from "@/shared/components/global/ProfileMenuPopover";
import MobileProfileMenu from "@/shared/components/global/MobileProfileMenu";
import SearchDialog from "@/shared/components/global/SearchDialog";
import { useLandingPortal } from "@/features/landing/context/LandingPortalContext";
export default function Navbar(): JSX.Element {
  const router = useRouter();
  const { i18n, t } = useTranslation();
  const {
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
    handleResize,
    setMobileOpen,
  } = useLandingPage();
  const { portal } = useLandingPortal();
  const contact = portal?.contact;
  const topbarPhone = contact?.phone || "(856) 21 412 001";
  const topbarEmail = contact?.email || "info@mts.com";
  const topbarHours = contact?.hours || t("landing.footer.hours");

  const { dataUser } = useAppSelector((state) => state.global);
  const { getDataUser } = useBackoffice();
  const routePath = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);

  const toRegister = () => {
    router.push("/register");
  };

  useEffect(() => {
    onCheckCurrentLocale();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [i18n.language, onCheckCurrentLocale, handleResize]);

  // Hydrate the navbar profile on the public landing page. When a session
  // already exists (auth_token persisted in localStorage from a prior login,
  // e.g. arriving here via "Go to website" from the admin SPA), fetch the
  // user so the head shows the company profile instead of the login/register
  // buttons. Guests (no token) are skipped to avoid a needless 401 and the
  // global loading flash.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hasToken = !!localStorage.getItem("auth_token");
    if (hasToken && !dataUser?.id) {
      getDataUser();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section>
      <AppBar
        component="nav"
        elevation={0}
        className="w-full z-50"
        style={{ boxShadow: "0 10px 20px 0 rgba(216, 214, 255, 0.30)" }}
      >
        <div
          style={{
            background:
              "linear-gradient(90deg, rgba(44,39,127,1) 0%, rgba(79,70,229,1) 100%)",
          }}
        >
          <div className="container !max-w-screen-xl mx-auto !px-4 h-10 flex justify-center sm:justify-end items-center">
            <div className="flex items-center gap-6 text-white text-[8px] sm:text-[12px] md:text-[14px]">
              <div className="flex items-center gap-2">
                <PhoneOutlined className="!text-[16px] sm:!text-[20px]" />
                <p>{topbarPhone}</p>
              </div>
              <div className="flex items-center gap-2">
                <EmailOutlined className="!text-[16px] sm:!text-[20px]" />
                <p>{topbarEmail}</p>
              </div>
              <div className="flex items-center gap-2">
                <AccessTimeOutlined className="!text-[16px] sm:!text-[20px]" />
                <p>{topbarHours}</p>
              </div>
            </div>
          </div>
        </div>
        <Toolbar className="container !max-w-screen-xl !px-4 mx-auto flex justify-between items-center">
          {/* start logo */}
          <Link href="/" className="flex items-center gap-3 cursor-pointer">
            <div className="p-2 border-4 border-[#F8FAFF] rounded-xl">
              <Image
                src={Logo}
                alt="Logo"
                height={32}
                width={32}
                className="!h-8 !w-8"
              />
            </div>
            <div>
              <p className="text-md md:text-lg font-semibold">
                {t("landing.brand.title")}
              </p>
              <p className="text-sm md:text-md font-normal">
                {t("landing.brand.subtitle")}
              </p>
            </div>
          </Link>
          {/* end logo */}

          {/* start navigation */}
          <nav className="hidden xl:block">
            <ul className="flex items-center">
              {listMenu.map((link) => (
                <li key={link.label} className="h-20 content-center relative">
                  <Link href={link.href}>
                    <button
                      className={`cursor-pointer bg-transparent border-none font-normal capitalize py-2 px-3
                      ${
                        routePath === link?.href
                          ? "!bg-[#DEDDFF] text-primary rounded-[16px] before:absolute before:bottom-0 before:left-0 before:right-0 before:h-1 before:bg-primary "
                          : "hover:text-primary text-[#616161]"
                      }
                        `}
                      aria-label={`Navigate to ${link.label}`}
                      data-testid={`nav-menu-${link.label.toLowerCase()}`}
                    >
                      {link.label}
                    </button>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {/* end navigation */}

          {/* language selector */}
          <div className="hidden xl:flex items-center gap-3">
            <Button
              variant="outlined"
              className="!text-primary !border-[#DEDDFF] !rounded-[16px] !h-10 !w-8"
              onClick={() => setSearchOpen(true)}
              data-testid="search-button"
            >
              <Image src={Search} alt="Search Icon" width={24} height={24} />
            </Button>
            <div className="border-r border-[#4f46e5]/40 pr-3">
              <Button
                variant="outlined"
                className="mr-4 !text-primary !border-[#DEDDFF] !rounded-[16px]"
                onClick={openLangMenu}
                data-testid="language-selector-button"
              >
                <Avatar
                  src={(currentLocale?.img as any).src}
                  alt={currentLocale?.name}
                  sx={{ width: 28, height: 28, mr: 1 }}
                />
                <Typography className="!text-primary">
                  {currentLocale?.name}
                </Typography>
              </Button>
            </div>

            <Menu
              anchorEl={langAnchorEl}
              open={Boolean(langAnchorEl)}
              onClose={closeLangMenu}
              data-testid="language-selector-menu"
            >
              {listTranslates.map((item) => (
                <MenuItem
                  key={item.code}
                  onClick={() => changeLocale(item.code)}
                  data-testid={`language-option-${item.code}`}
                >
                  <Avatar
                    src={
                      typeof item.img === "string"
                        ? item.img
                        : (item.img as any).src
                    }
                    alt={item.name}
                    sx={{ width: 24, height: 24, mr: 1 }}
                  />
                  <Typography>{item.name}</Typography>
                </MenuItem>
              ))}
            </Menu>
            {dataUser?.id ? (
              <ProfileMenuPopover dataUser={dataUser} variant="landing" />
            ) : (
              <div className="flex items-center gap-4">
                <Button
                  variant="outlined"
                  size="small"
                  className="!text-primary !border-[#DEDDFF] !rounded-[16px] !min-w-24"
                  sx={{
                    height: "38px",
                  }}
                  href="/login"
                  data-testid="login-button"
                >
                  {t("ເຂົ້າສູ່ລະບົບ")}
                </Button>
                <Button
                  size="small"
                  className="!rounded-[16px] !min-w-24"
                  color="primary"
                  variant="contained"
                  disableElevation
                  sx={{
                    height: "38px",
                  }}
                  onClick={toRegister}
                  data-testid="register-button"
                >
                  {t("ລົງທະບຽນ")}
                </Button>
              </div>
            )}
          </div>
          {/* language selector */}

          <div className="block xl:hidden">
            <IconButton
              onClick={() => {
                setMobileOpen((s) => !s);
                toggleDrawer(!mobileOpen);
              }}
              data-testid="mobile-menu-toggle"
            >
              {mobileOpen ? (
                <CloseIcon sx={{ fontSize: 30 }} />
              ) : (
                <MenuIcon sx={{ fontSize: 30 }} />
              )}
            </IconButton>
          </div>
        </Toolbar>
      </AppBar>
      <Drawer
        className="xl:hidden"
        anchor="right"
        open={open}
        onClose={() => {
          toggleDrawer(false);
          setMobileOpen(false);
          document.activeElement instanceof HTMLElement &&
            document.activeElement.blur();
        }}
        slotProps={{
          paper: {
            style: {
              background:
                "linear-gradient(180deg, rgba(44,39,127,1) 0%, rgba(79,70,229,1) 100%)",
              color: "#fff",
            },
          },
        }}
        data-testid="mobile-drawer"
      >
        <div className="mt-24 min-w-[250px]">
          <List>
            {listMenu.map((link) => (
              <ListItem
                key={link.label}
                onClick={() => {
                  router.push(link.href);
                  toggleDrawer(false);
                  setMobileOpen(false);
                }}
                className="border-b border-white/20"
                data-testid={`mobile-menu-${link.label.toLowerCase()}`}
              >
                <p className="cursor-pointer w-full text-center py-2 hover:bg-white/20 rounded">
                  {link.label}
                </p>
              </ListItem>
            ))}
            <ListItem>
              <Button
                fullWidth
                variant="text"
                className="text-white cursor-pointer"
                onClick={openLangMenu}
                endIcon={<KeyboardArrowDownIcon className="text-white" />}
                data-testid="mobile-language-selector"
              >
                <Avatar
                  src={(currentLocale?.img as any).src}
                  alt={currentLocale?.name}
                  sx={{ width: 30, height: 30, mr: 1 }}
                />
                <Typography className="text-white">
                  {currentLocale?.name}
                </Typography>
              </Button>
              <Menu
                anchorEl={langAnchorEl}
                open={Boolean(langAnchorEl)}
                onClose={closeLangMenu}
                disableRestoreFocus
                data-testid="mobile-language-menu"
              >
                <div className="w-[200px]">
                  {listTranslates.map((item) => (
                    <MenuItem
                      key={item.code}
                      onClick={() => changeLocale(item.code)}
                      sx={{ marginBottom: "12px" }}
                      data-testid={`mobile-language-${item.code}`}
                    >
                      <Avatar
                        src={
                          typeof item.img === "string"
                            ? item.img
                            : (item.img as any).src
                        }
                        alt={item.name}
                        sx={{ width: 30, height: 30, mr: 1 }}
                      />
                      <Typography>{item.name}</Typography>
                    </MenuItem>
                  ))}
                </div>
              </Menu>
            </ListItem>
            {dataUser?.id && (
              <ListItem className="!px-2">
                <MobileProfileMenu dataUser={dataUser} />
              </ListItem>
            )}
            {!dataUser?.id && (
              <ListItem>
                <Button
                  variant="outlined"
                  sx={{
                    borderColor: "#fff",
                    color: "#fff",
                    borderRadius: "16px",
                  }}
                  fullWidth
                  href="/login"
                  data-testid="mobile-login-button"
                >
                  {t("ເຂົ້າສູ່ລະບົບ")}
                </Button>
              </ListItem>
            )}
            {!dataUser?.id && (
              <ListItem>
                <Button
                  variant="outlined"
                  fullWidth
                  className="font-bold"
                  sx={{
                    borderColor: "#fff",
                    color: "#fff",
                    borderRadius: "16px",
                  }}
                  onClick={toRegister}
                  data-testid="mobile-register-button"
                >
                  {t("ລົງທະບຽນ")}
                </Button>
              </ListItem>
            )}
          </List>
        </div>
      </Drawer>

      {/* Search Dialog */}
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </section>
  );
}

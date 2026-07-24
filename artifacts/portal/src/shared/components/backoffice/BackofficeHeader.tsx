"use client";
import * as React from "react";
import { styled } from "@mui/material/styles";
import MuiAppBar, { AppBarProps as MuiAppBarProps } from "@mui/material/AppBar";
import {
  Toolbar,
  Button,
  IconButton,
  Avatar,
  Typography,
  Menu,
  MenuItem,
  LinearProgress,
} from "@mui/material";
import { MenuOutlined } from "@mui/icons-material";
import { PortalNotificationPanel } from "@/shared/components/backoffice/PortalNotificationPanel";
import Search from "@/assets/icons/search.svg";
import Logo from "@/assets/icons/mts-logo.png";
import Image from "next/image";
import ProfileMenuPopover from "@/shared/components/global/ProfileMenuPopover";
import ThemeToggle from "@/shared/components/global/ThemeToggle";
import { useAppSelector } from "@/shared/store/index";
import { selectGlobalLoading } from "@/shared/store/slices/uiSlice";
import { useLandingPage } from "@/features/landing/hooks/useLandingPage";

const drawerWidth = 240;

interface AppBarProps extends MuiAppBarProps {
  open?: boolean;
}

const AppBar = styled(MuiAppBar, {
  shouldForwardProp: (prop) => prop !== "open",
})<AppBarProps>(({ theme }) => ({
  transition: theme.transitions.create(["width", "margin"], {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.leavingScreen,
  }),
  // Mobile: full width
  marginLeft: 0,
  width: "100%",
  // Desktop: adjust for drawer
  [theme.breakpoints.up("lg")]: {
    marginLeft: `calc(${theme.spacing(8)} + 1px)`,
    width: `calc(100% - calc(${theme.spacing(8)} + 1px))`,
  },
  variants: [
    {
      props: ({ open }) => open,
      style: {
        [theme.breakpoints.up("md")]: {
          marginLeft: drawerWidth,
          width: `calc(100% - ${drawerWidth}px)`,
        },
        transition: theme.transitions.create(["width", "margin"], {
          easing: theme.transitions.easing.sharp,
          duration: theme.transitions.duration.enteringScreen,
        }),
      },
    },
  ],
}));

interface BackofficeHeaderProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  isMobile: boolean;
  dataUserState: any;
}

export default function BackofficeHeader({
  open,
  setOpen,
  isMobile,
  dataUserState,
}: Readonly<BackofficeHeaderProps>) {
  const globalLoading = useAppSelector(selectGlobalLoading);
  const {
    langAnchorEl,
    listTranslates,
    currentLocale,
    openLangMenu,
    closeLangMenu,
    changeLocale,
  } = useLandingPage();

  return (
    <AppBar
      position="fixed"
      open={!isMobile && open}
      className="!shadow-none !border-b content-center !border-[#DEDDFF] dark:!border-slate-700 !bg-white dark:!bg-slate-800"
    >
      <Toolbar className="!pl-2 !h-[72px] flex justify-between items-center">
        <div className="flex items-center">
          <IconButton
            className="!mr-2 lg:!mr-4 !inline-flex lg:!hidden !text-slate-800 dark:!text-slate-200"
            onClick={() => setOpen(!open)}
            data-testid="IconButton-open-menu"
          >
            <MenuOutlined className="!text-2xl md:!text-3xl" />
          </IconButton>
          <div className="p-1 md:p-2 border-[#F8FAFF] dark:border-slate-700 border-4 rounded-xl mr-2 md:mr-4 bg-white dark:bg-slate-800">
            <Image
              src={Logo}
              alt="Logo-appbar"
              height={32}
              width={32}
              className="h-6 md:h-8 w-6 md:w-8"
              style={{
                objectFit: "contain",
                width: "auto",
                height: "auto",
              }}
            />
          </div>
          <div className="dark:text-slate-100 text-[#202020]">
            <h2 className="text-sm md:text-lg font-bold">
              Mineral Tracking System
            </h2>
            <h4 className="text-xs md:!text-[16px]">ລະບົບຕິດຕາມແຮ່ທາດ</h4>
          </div>
        </div>
        {/* right side content */}
        <div className="flex items-center gap-1 md:gap-3">
          <ThemeToggle />
          <Button
            variant="outlined"
            className="!text-primary !border-[#DEDDFF] dark:!border-slate-700 !rounded-lg !h-8 !w-8 lg:!h-10 !min-w-8 lg:!min-w-12 !p-0 hidden sm:flex"
            data-testid="search-button"
          >
            <Image
              src={Search}
              alt="Search Icon"
              width={20}
              height={20}
              className="lg:w-6 lg:h-6"
            />
          </Button>
          <Button
            variant="outlined"
            className="!text-primary !border-[#DEDDFF] dark:!border-slate-700 !rounded-lg !h-8 lg:!h-10 !px-2 lg:!px-3 !min-w-0"
            onClick={openLangMenu}
            data-testid="language-selector-button"
          >
            <Avatar
              src={(currentLocale?.img as any).src}
              alt={currentLocale?.name}
              sx={{
                width: { xs: 24, lg: 30 },
                height: { xs: 24, lg: 30 },
              }}
              className="!mr-0 lg:!mr-2"
            />
            <Typography className="!text-primary dark:!text-indigo-400 !text-xs lg:!text-sm hidden lg:block">
              {currentLocale?.name}
            </Typography>
          </Button>
          <div className="border-r border-[#DEDDFF] dark:border-slate-700 pr-1 md:pr-3 hidden sm:block">
            <PortalNotificationPanel />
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

          <ProfileMenuPopover dataUser={dataUserState} variant="backoffice" />
        </div>
      </Toolbar>
      {/* loading */}
      {globalLoading && <LinearProgress />}
    </AppBar>
  );
}

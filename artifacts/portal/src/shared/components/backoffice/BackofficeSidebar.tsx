"use client";
import * as React from "react";
import { styled, Theme, CSSObject } from "@mui/material/styles";
import {
  ListItemButton,
  ListItemText,
  ListItem,
  List,
  Drawer as MuiDrawer,
  IconButton,
  Collapse,
  Box,
} from "@mui/material";
import {
  ExpandLess,
  ExpandMore,
  SubdirectoryArrowRightRounded,
} from "@mui/icons-material";
import ReportIcon from "@/assets/icons/menu/ReportIcon";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Logo from "@/assets/icons/mts-logo.png";
import Image from "next/image";
import {
  backofficeUserAndCompanyMenu,
  backofficeSettingMenu,
  backofficeReportMenu,
} from "@/shared/constants/backoffice-menu";
import { useTranslation } from "react-i18next";

const drawerWidth = 240;

const openedMixin = (theme: Theme): CSSObject => ({
  width: drawerWidth,
  transition: theme.transitions.create("width", {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.enteringScreen,
  }),
  overflowX: "hidden",
});

const closedMixin = (theme: Theme): CSSObject => ({
  transition: theme.transitions.create("width", {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.leavingScreen,
  }),
  overflowX: "hidden",
  width: `calc(${theme.spacing(7)} + 1px)`,
  [theme.breakpoints.up("sm")]: {
    width: `calc(${theme.spacing(8)} + 1px)`,
  },
});

const Drawer = styled(MuiDrawer, {
  shouldForwardProp: (prop) => prop !== "open",
})(({ theme }) => ({
  width: drawerWidth,
  flexShrink: 0,
  whiteSpace: "nowrap",
  boxSizing: "border-box",
  "& .MuiDrawer-paper": {
    display: "flex",
    flexDirection: "column",
    height: "100vh",
    borderRight: `1px solid ${theme.palette.divider}`,
  },
  variants: [
    {
      props: ({ open }) => open,
      style: {
        ...openedMixin(theme),
        "& .MuiDrawer-paper": {
          ...openedMixin(theme),
          display: "flex",
          flexDirection: "column",
          height: "100vh",
        },
      },
    },
    {
      props: ({ open }) => !open,
      style: {
        ...closedMixin(theme),
        "& .MuiDrawer-paper": {
          ...closedMixin(theme),
          display: "flex",
          flexDirection: "column",
          height: "100vh",
        },
      },
    },
  ],
}));

interface BackofficeSidebarProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  isMobile: boolean;
  handleDrawerClose: () => void;
}

const useReportMenuState = (isOpen: boolean) => {
  const [openReportMenu, setOpenReportMenu] = useState(false);
  const [openReportSubMenus, setOpenReportSubMenus] = useState<boolean[]>([
    false,
    false,
    false,
  ]);

  const handleOpenReportSubMenu = (idx: number) => {
    setOpenReportSubMenus((prev) => {
      const newState = [...prev];
      newState[idx] = !newState[idx];
      return newState;
    });
  };

  useEffect(() => {
    if (!isOpen) {
      setOpenReportMenu(false);
    }
  }, [isOpen]);

  return {
    openReportMenu,
    setOpenReportMenu,
    openReportSubMenus,
    handleOpenReportSubMenu,
  };
};

interface SidebarContentProps {
  open: boolean;
  reportMenu: ReturnType<typeof useReportMenuState>;
}

const MobileSidebar = ({
  open,
  handleDrawerClose,
  reportMenu,
}: SidebarContentProps & { handleDrawerClose: () => void }) => {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useTranslation();
  const {
    openReportMenu,
    setOpenReportMenu,
    openReportSubMenus,
    handleOpenReportSubMenu,
  } = reportMenu;

  return (
    <MuiDrawer
      variant="temporary"
      open={open}
      onClose={handleDrawerClose}
      ModalProps={{
        keepMounted: true, // Better open performance on mobile.
      }}
      sx={{
        "& .MuiDrawer-paper": {
          boxSizing: "border-box",
          width: drawerWidth,
        },
      }}
    >
      <List className="h-full !mt-20">
        {/* dashboard */}
        <ListItem className="!px-2 !py-0 !mb-1" sx={{ borderRadius: "12px" }}>
          <p className="px-3 text-sm text-[#BDBDBD] dark:text-slate-500">{t("ພາບລວມລະບົບ")}</p>
        </ListItem>
        <ListItem className="!px-2 !py-0 !mt-1" sx={{ borderRadius: "12px" }}>
          <ListItemButton
            className={`h-10 !px-3 ${open ? "" : "!justify-center"} ${pathname.startsWith("/dashboard") ? "!bg-[#DEDDFF] dark:bg-indigo-900/50 !text-primary dark:text-indigo-400" : "!text-[#616161] dark:text-slate-300"} !rounded-xl`}
            aria-label="Dashboard"
            onClick={() => {
              router.push("/dashboard");
            }}
            data-testid="menu-item-dashboard-desktop"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 21 21"
              fill="none"
            >
              <path
                d="M17.0105 7.53777V7.40277C17.0069 6.42034 16.8085 5.44838 16.4268 4.54313C16.045 3.63788 15.4876 2.81732 14.7866 2.12894C14.0857 1.44055 13.2552 0.898014 12.3432 0.532717C11.4312 0.167419 10.4558 -0.0133835 9.47348 0.000771275C9.34811 0.00417809 9.22914 0.0569283 9.14245 0.147557C9.05575 0.238187 9.00832 0.35937 9.01048 0.484771V7.50077C9.01048 7.63338 9.06316 7.76056 9.15693 7.85432C9.25069 7.94809 9.37787 8.00077 9.51048 8.00077H16.5255C16.7865 8.00077 17.0065 7.79977 17.0105 7.53777ZM10.5095 1.57277C11.7461 1.76866 12.889 2.35094 13.7744 3.23617C14.6598 4.12141 15.2423 5.26419 15.4385 6.50077H10.5105L10.5095 1.57277ZM6.01048 8.50077V3.68977C5.2475 3.88741 4.53092 4.23339 3.90165 4.70797C3.27238 5.18254 2.74275 5.77642 2.34299 6.45568C1.94324 7.13494 1.68119 7.88628 1.5718 8.66682C1.46242 9.44735 1.50784 10.2418 1.70548 11.0048C1.90312 11.7678 2.2491 12.4843 2.72368 13.1136C3.19825 13.7429 3.79212 14.2725 4.47138 14.6723C5.15065 15.072 5.90199 15.3341 6.68253 15.4434C7.46306 15.5528 8.2575 15.5074 9.02048 15.3098C8.44385 15.7019 8.04502 16.3055 7.91048 16.9898C7.77715 16.9971 7.64381 17.0008 7.51048 17.0008C5.56286 17.0035 3.69055 16.2485 2.28965 14.8954C0.888752 13.5424 0.0691304 11.6974 0.00417637 9.75091C-0.0607777 7.80436 0.63403 5.90889 1.94162 4.46547C3.2492 3.02205 5.06701 2.14389 7.01048 2.01677C7.28548 1.99877 7.51048 2.22477 7.51048 2.50077V8.50077C7.51048 8.76599 7.61584 9.02034 7.80337 9.20788C7.99091 9.39541 8.24526 9.50077 8.51048 9.50077H14.5105C14.7865 9.50077 15.0125 9.72577 14.9945 10.0008C14.953 10.6311 14.832 11.2537 14.6345 11.8538L14.5105 11.8508C13.7735 11.8508 13.1075 12.1508 12.6265 12.6368C12.9381 12.129 13.1723 11.5776 13.3215 11.0008H8.51048C7.84744 11.0008 7.21155 10.7374 6.74271 10.2685C6.27387 9.7997 6.01048 9.16381 6.01048 8.50077ZM17.0105 11.5008C17.0105 11.1029 17.1685 10.7214 17.4498 10.4401C17.7311 10.1588 18.1127 10.0008 18.5105 10.0008C18.9083 10.0008 19.2898 10.1588 19.5711 10.4401C19.8524 10.7214 20.0105 11.1029 20.0105 11.5008V19.5008C20.0105 19.8986 19.8524 20.2801 19.5711 20.5614C19.2898 20.8427 18.9083 21.0008 18.5105 21.0008C18.1127 21.0008 17.7311 20.8427 17.4498 20.5614C17.1685 20.2801 17.0105 19.8986 17.0105 19.5008V11.5008ZM14.5105 13.0008C14.1127 13.0008 13.7311 13.1588 13.4498 13.4401C13.1685 13.7214 13.0105 14.1029 13.0105 14.5008V19.5008C13.0105 19.8986 13.1685 20.2801 13.4498 20.5614C13.7311 20.8427 14.1127 21.0008 14.5105 21.0008C14.9083 21.0008 15.2898 20.8427 15.5711 20.5614C15.8524 20.2801 16.0105 19.8986 16.0105 19.5008V14.5008C16.0105 14.1029 15.8524 13.7214 15.5711 13.4401C15.2898 13.1588 14.9083 13.0008 14.5105 13.0008ZM10.5105 16.0008C10.1127 16.0008 9.73112 16.1588 9.44982 16.4401C9.16851 16.7214 9.01048 17.1029 9.01048 17.5008V19.5008C9.01048 19.8986 9.16851 20.2801 9.44982 20.5614C9.73112 20.8427 10.1127 21.0008 10.5105 21.0008C10.9083 21.0008 11.2898 20.8427 11.5711 20.5614C11.8524 20.2801 12.0105 19.8986 12.0105 19.5008V17.5008C12.0105 17.1029 11.8524 16.7214 11.5711 16.4401C11.2898 16.1588 10.9083 16.0008 10.5105 16.0008Z"
                className={`fill-current ${pathname.startsWith("/dashboard") ? "text-primary dark:text-indigo-400" : "text-[#616161] dark:text-slate-300"}`}
              />
            </svg>
            <ListItemText
              primary="Dashboard"
              className={`${open ? "ml-3" : "!hidden"}`}
            />
          </ListItemButton>
        </ListItem>
        {/* manage */}
        <ListItem
          className="!px-2 !py-0 !mt-4 !mb-2"
          sx={{ borderRadius: "12px" }}
        >
          <p className="px-3 text-sm text-[#BDBDBD] dark:text-slate-500">
            {t("ຂໍ້ມູນສ່ວນບຸກຄົນ ແລະ ບໍລິສັດ")}
          </p>
        </ListItem>
        {backofficeUserAndCompanyMenu.map((item) => (
          <ListItem
            className="!px-2 !py-0 !mt-2"
            sx={{ borderRadius: "12px" }}
            key={item.path}
          >
            <ListItemButton
              className={`!h-10 !px-3 ${pathname.startsWith(item.path) ? "!bg-[#DEDDFF] dark:bg-indigo-900/50 !text-primary dark:text-indigo-400" : "!text-[#616161] dark:text-slate-300"} !rounded-xl`}
              aria-label={item.name}
              onClick={() => {
                router.push(item.path);
                handleDrawerClose();
              }}
              data-testid={`menu-item-${item?.name}-mobile`}
            >
              {item.icon}
              <ListItemText primary={item.name} className="ml-3 !text-sm" />
            </ListItemButton>
          </ListItem>
        ))}
        {/* reports */}
        <ListItem
          className="!px-2 !py-0 !mb-2 !mt-4"
          sx={{ borderRadius: "12px" }}
        >
          <p className="px-3 text-sm text-[#BDBDBD] dark:text-slate-500">{t("ການລາຍງານ")}</p>
        </ListItem>
        <ListItem className="!px-2 !py-0 !mt-1" sx={{ borderRadius: "12px" }}>
          <ListItemButton
            className={`h-10 !px-3 ${open ? "" : "!justify-center"} ${pathname.startsWith("/report") ? "!bg-[#DEDDFF] dark:bg-indigo-900/50 !text-primary dark:text-indigo-400" : "!text-[#616161] dark:text-slate-300"} !rounded-xl`}
            aria-label="Report"
            onClick={() => setOpenReportMenu(!openReportMenu)}
            data-testid="menu-item-report-mobile"
          >
            <ReportIcon />
            <ListItemText primary="ຈັດການລາຍງານ" />
            {openReportMenu ? (
              <ExpandLess className="!text-[#616161] dark:text-slate-300" />
            ) : (
              <ExpandMore className="!text-[#616161] dark:text-slate-300" />
            )}
          </ListItemButton>
        </ListItem>
        <Collapse in={openReportMenu} timeout="auto" unmountOnExit>
          <List component="div" disablePadding>
            <ListItem
              className="!px-2 !py-0 !mt-1"
              sx={{ borderRadius: "12px" }}
              onClick={() => {
                router.push("/report/custom");
              }}
              data-testid="menu-item-report-custom-mobile"
            >
              <ListItemButton
                className={`h-10 !px-3 !justify-center ${pathname.startsWith("/report/custom") ? "!bg-[#DEDDFF] dark:bg-indigo-900/50 !text-primary dark:text-indigo-400" : "!text-[#616161] dark:text-slate-300"} !rounded-xl`}
              >
                <ListItemText primary="ລາຍງານແບບກຳນົດເອງ" />
              </ListItemButton>
            </ListItem>
            {backofficeReportMenu.map((item, idx) => (
              <div key={item.name}>
                <ListItem
                  className="!px-2 !py-0 !mt-1"
                  sx={{ borderRadius: "12px" }}
                  data-testid={`menu-item-${item?.name}-mobile`}
                >
                  <ListItemButton
                    className={`h-10 !px-3 !justify-center ${pathname.startsWith(item.path) ? "!bg-[#DEDDFF] dark:bg-indigo-900/50 !text-primary dark:text-indigo-400" : "!text-[#616161] dark:text-slate-300"} !rounded-xl`}
                    onClick={() => handleOpenReportSubMenu(idx)}
                  >
                    <SubdirectoryArrowRightRounded />
                    <ListItemText primary={item?.name} />
                    {openReportSubMenus[idx] ? (
                      <ExpandLess className="!text-[#616161] dark:text-slate-300" />
                    ) : (
                      <ExpandMore className="!text-[#616161] dark:text-slate-300" />
                    )}
                  </ListItemButton>
                </ListItem>
                <Collapse
                  in={openReportSubMenus[idx]}
                  timeout="auto"
                  unmountOnExit
                >
                  <List component="div" disablePadding>
                    {item.children.map((child) => (
                      <ListItem
                        key={child.name}
                        className="!px-2 !py-0 !mt-1"
                        sx={{ borderRadius: "12px" }}
                        data-testid={`menu-item-${child?.name}-mobile`}
                      >
                        <ListItemButton
                          className={`h-10 !px-3 !justify-center ${pathname.startsWith(child.path) ? "!bg-[#DEDDFF] dark:bg-indigo-900/50 !text-primary dark:text-indigo-400" : "!text-[#616161] dark:text-slate-300"} !rounded-xl`}
                          onClick={() => {
                            router.push(child.path);
                          }}
                          data-testid={`menu-item-${child?.name}-mobile`}
                        >
                          {child.icon}
                          <ListItemText primary={child.name} />
                        </ListItemButton>
                      </ListItem>
                    ))}
                  </List>
                </Collapse>
              </div>
            ))}
          </List>
        </Collapse>
      </List>
    </MuiDrawer>
  );
};

interface DesktopSidebarMenuItemProps {
  open: boolean;
  item: {
    name: string;
    path: string;
    icon: React.ReactNode;
  };
  pathname: string;
  onClick: () => void;
}

const DesktopSidebarMenuItem = ({
  open,
  item,
  pathname,
  onClick,
}: DesktopSidebarMenuItemProps) => (
  <ListItem className="!px-2 !py-0 !mt-1" sx={{ borderRadius: "12px" }}>
    <ListItemButton
      className={`h-10 !px-3 ${open ? "" : "!justify-center"} ${pathname.startsWith(item.path) ? "!bg-[#DEDDFF] dark:bg-indigo-900/50 !text-primary dark:text-indigo-400" : "!text-[#616161] dark:text-slate-300"} !rounded-xl`}
      aria-label={item.name}
      onClick={onClick}
      data-testid={`menu-item-${item?.name}-desktop`}
    >
      {item.icon}
      <ListItemText
        primary={item.name}
        className={`${open ? "ml-3" : "!hidden"}`}
      />
    </ListItemButton>
  </ListItem>
);

interface DesktopReportMenuProps {
  open: boolean;
  pathname: string;
  reportMenu: ReturnType<typeof useReportMenuState>;
  router: ReturnType<typeof useRouter>;
}

const DesktopReportMenu = ({
  open,
  pathname,
  reportMenu,
  router,
}: DesktopReportMenuProps) => {
  const {
    openReportMenu,
    setOpenReportMenu,
    openReportSubMenus,
    handleOpenReportSubMenu,
  } = reportMenu;

  return (
    <>
      <ListItem className="!px-2 !py-0 !mt-1" sx={{ borderRadius: "12px" }}>
        <ListItemButton
          className={`h-10 !px-3 ${open ? "" : "!justify-center"} ${pathname.startsWith("/report") ? "!bg-[#F8FAFF] dark:bg-slate-800" : ""} !text-[#616161] dark:text-slate-300 !rounded-xl`}
          aria-label="Report"
          onClick={() => setOpenReportMenu(!openReportMenu)}
          data-testid="menu-item-report-desktop"
        >
          <ReportIcon />
          <ListItemText
            primary="ຈັດການລາຍງານ"
            className={`${open ? "ml-3" : "!hidden"}`}
          />
          {openReportMenu ? (
            <ExpandLess
              className={`${open ? "" : "!hidden"} !text-[#616161] dark:text-slate-300`}
            />
          ) : (
            <ExpandMore
              className={`${open ? "" : "!hidden"} !text-[#616161] dark:text-slate-300`}
            />
          )}
        </ListItemButton>
      </ListItem>
      <Collapse in={openReportMenu} timeout="auto" unmountOnExit>
        <List component="div" disablePadding>
          <ListItem
            className="!px-2 !py-0 !mt-1"
            sx={{ borderRadius: "12px" }}
            onClick={() => {
              router.push("/report/custom");
            }}
            data-testid="menu-item-report-custom-desktop"
          >
            <ListItemButton
              className={`h-10 !px-3 ${open ? "" : "!justify-center"} ${pathname.startsWith("/report/custom") ? "!bg-[#DEDDFF] dark:bg-indigo-900/50 !text-primary dark:text-indigo-400" : "!text-[#616161] dark:text-slate-300"} !rounded-xl`}
            >
              <ListItemText
                primary="ລາຍງານແບບກຳນົດເອງ"
                className={`${open ? "" : "!hidden"}`}
              />
            </ListItemButton>
          </ListItem>
          {backofficeReportMenu.map((item, idx) => (
            <div key={item.name}>
              <ListItem
                className="!px-2 !py-0 !mt-1"
                sx={{ borderRadius: "12px" }}
                data-testid={`menu-item-${item?.name}-desktop`}
              >
                <ListItemButton
                  className={`h-10 !px-3 ${open ? "" : "!justify-center"} ${pathname.startsWith(item.path) ? "!bg-[#DEDDFF] dark:bg-indigo-900/50 !text-primary dark:text-indigo-400" : "!text-[#616161] dark:text-slate-300"} !rounded-xl`}
                  onClick={() => handleOpenReportSubMenu(idx)}
                >
                  <SubdirectoryArrowRightRounded />
                  <ListItemText
                    primary={item?.name}
                    className={`${open ? "ml-3" : "!hidden"}`}
                  />
                  {openReportSubMenus[idx] ? (
                    <ExpandLess
                      className={`${open ? "" : "!hidden"} !text-[#616161] dark:text-slate-300`}
                    />
                  ) : (
                    <ExpandMore
                      className={`${open ? "" : "!hidden"} !text-[#616161] dark:text-slate-300`}
                    />
                  )}
                </ListItemButton>
              </ListItem>
              <Collapse
                in={openReportSubMenus[idx]}
                timeout="auto"
                unmountOnExit
              >
                <List component="div" disablePadding>
                  {item.children.map((child) => (
                    <ListItem
                      key={child.name}
                      className="!px-2 !py-0 !mt-1"
                      sx={{ borderRadius: "12px" }}
                      data-testid={`menu-item-${child?.name}-desktop`}
                    >
                      <ListItemButton
                        className={`h-10 !px-3 ${open ? "" : "!justify-center"} ${pathname.startsWith(child.path) ? "!bg-[#DEDDFF] dark:bg-indigo-900/50 !text-primary dark:text-indigo-400" : "!text-[#616161] dark:text-slate-300"} !rounded-xl`}
                        onClick={() => {
                          router.push(child.path);
                        }}
                        data-testid={`menu-item-${child?.name}-desktop`}
                      >
                        {child.icon}
                        <ListItemText
                          primary={child.name}
                          className={`${open ? "ml-3" : "!hidden"}`}
                        />
                      </ListItemButton>
                    </ListItem>
                  ))}
                </List>
              </Collapse>
            </div>
          ))}
        </List>
      </Collapse>
    </>
  );
};

const DesktopSidebar = ({
  open,
  setOpen,
  reportMenu,
}: SidebarContentProps & { setOpen: (o: boolean) => void }) => {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useTranslation();

  return (
    <Drawer
      variant="permanent"
      open={open}
      sx={{
        "& .MuiDrawer-paper": {
          height: "100%",
        },
      }}
    >
      <Box className="flex py-3" onClick={() => setOpen(!open)}>
        <div
          className={`${open ? "p-3 border-[10px] rounded-[20px]" : "p-1 md:p-2 border-4 rounded-xl"} border-[#F8FAFF] dark:border-slate-700 bg-white dark:bg-slate-800 mx-auto w-auto`}
        >
          <Image
            src={Logo}
            alt="logo"
            width={50}
            height={50}
            className={`${open ? "h-[50px] w-[50px]" : "h-auto w-auto object-cover"}`}
          />
        </div>
      </Box>
      <List
        className="overflow-y-auto overflow-x-hidden flex-1 scrollbar-thin scrollbar-thumb-[#DEDDFF] scrollbar-track-transparent"
        onClick={() => setOpen(true)}
        sx={{
          "&::-webkit-scrollbar": {
            width: "4px",
          },
          "&::-webkit-scrollbar-track": {
            background: "transparent",
          },
          "&::-webkit-scrollbar-thumb": {
            background: "#DEDDFF",
            borderRadius: "4px",
          },
          "&::-webkit-scrollbar-thumb:hover": {
            background: "#C5C4FF",
          },
        }}
      >
        {/* dashboard */}
        {open && (
          <ListItem className="!px-2 !py-0 !mb-1" sx={{ borderRadius: "12px" }}>
            <p className="px-3 text-sm text-[#BDBDBD] dark:text-slate-500">{t("ພາບລວມລະບົບ")}</p>
          </ListItem>
        )}
        <ListItem className="!px-2 !py-0 !mt-1" sx={{ borderRadius: "12px" }}>
          <ListItemButton
            className={`h-10 !px-3 ${open ? "" : "!justify-center"} ${pathname.startsWith("/dashboard") ? "!bg-[#DEDDFF] dark:bg-indigo-900/50 !text-primary dark:text-indigo-400" : "!text-[#616161] dark:text-slate-300"} !rounded-xl`}
            aria-label="Dashboard"
            onClick={() => {
              router.push("/dashboard");
            }}
            data-testid="menu-item-dashboard-desktop"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 21 21"
              fill="none"
            >
              <path
                d="M17.0105 7.53777V7.40277C17.0069 6.42034 16.8085 5.44838 16.4268 4.54313C16.045 3.63788 15.4876 2.81732 14.7866 2.12894C14.0857 1.44055 13.2552 0.898014 12.3432 0.532717C11.4312 0.167419 10.4558 -0.0133835 9.47348 0.000771275C9.34811 0.00417809 9.22914 0.0569283 9.14245 0.147557C9.05575 0.238187 9.00832 0.35937 9.01048 0.484771V7.50077C9.01048 7.63338 9.06316 7.76056 9.15693 7.85432C9.25069 7.94809 9.37787 8.00077 9.51048 8.00077H16.5255C16.7865 8.00077 17.0065 7.79977 17.0105 7.53777ZM10.5095 1.57277C11.7461 1.76866 12.889 2.35094 13.7744 3.23617C14.6598 4.12141 15.2423 5.26419 15.4385 6.50077H10.5105L10.5095 1.57277ZM6.01048 8.50077V3.68977C5.2475 3.88741 4.53092 4.23339 3.90165 4.70797C3.27238 5.18254 2.74275 5.77642 2.34299 6.45568C1.94324 7.13494 1.68119 7.88628 1.5718 8.66682C1.46242 9.44735 1.50784 10.2418 1.70548 11.0048C1.90312 11.7678 2.2491 12.4843 2.72368 13.1136C3.19825 13.7429 3.79212 14.2725 4.47138 14.6723C5.15065 15.072 5.90199 15.3341 6.68253 15.4434C7.46306 15.5528 8.2575 15.5074 9.02048 15.3098C8.44385 15.7019 8.04502 16.3055 7.91048 16.9898C7.77715 16.9971 7.64381 17.0008 7.51048 17.0008C5.56286 17.0035 3.69055 16.2485 2.28965 14.8954C0.888752 13.5424 0.0691304 11.6974 0.00417637 9.75091C-0.0607777 7.80436 0.63403 5.90889 1.94162 4.46547C3.2492 3.02205 5.06701 2.14389 7.01048 2.01677C7.28548 1.99877 7.51048 2.22477 7.51048 2.50077V8.50077C7.51048 8.76599 7.61584 9.02034 7.80337 9.20788C7.99091 9.39541 8.24526 9.50077 8.51048 9.50077H14.5105C14.7865 9.50077 15.0125 9.72577 14.9945 10.0008C14.953 10.6311 14.832 11.2537 14.6345 11.8538L14.5105 11.8508C13.7735 11.8508 13.1075 12.1508 12.6265 12.6368C12.9381 12.129 13.1723 11.5776 13.3215 11.0008H8.51048C7.84744 11.0008 7.21155 10.7374 6.74271 10.2685C6.27387 9.7997 6.01048 9.16381 6.01048 8.50077ZM17.0105 11.5008C17.0105 11.1029 17.1685 10.7214 17.4498 10.4401C17.7311 10.1588 18.1127 10.0008 18.5105 10.0008C18.9083 10.0008 19.2898 10.1588 19.5711 10.4401C19.8524 10.7214 20.0105 11.1029 20.0105 11.5008V19.5008C20.0105 19.8986 19.8524 20.2801 19.5711 20.5614C19.2898 20.8427 18.9083 21.0008 18.5105 21.0008C18.1127 21.0008 17.7311 20.8427 17.4498 20.5614C17.1685 20.2801 17.0105 19.8986 17.0105 19.5008V11.5008ZM14.5105 13.0008C14.1127 13.0008 13.7311 13.1588 13.4498 13.4401C13.1685 13.7214 13.0105 14.1029 13.0105 14.5008V19.5008C13.0105 19.8986 13.1685 20.2801 13.4498 20.5614C13.7311 20.8427 14.1127 21.0008 14.5105 21.0008C14.9083 21.0008 15.2898 20.8427 15.5711 20.5614C15.8524 20.2801 16.0105 19.8986 16.0105 19.5008V14.5008C16.0105 14.1029 15.8524 13.7214 15.5711 13.4401C15.2898 13.1588 14.9083 13.0008 14.5105 13.0008ZM10.5105 16.0008C10.1127 16.0008 9.73112 16.1588 9.44982 16.4401C9.16851 16.7214 9.01048 17.1029 9.01048 17.5008V19.5008C9.01048 19.8986 9.16851 20.2801 9.44982 20.5614C9.73112 20.8427 10.1127 21.0008 10.5105 21.0008C10.9083 21.0008 11.2898 20.8427 11.5711 20.5614C11.8524 20.2801 12.0105 19.8986 12.0105 19.5008V17.5008C12.0105 17.1029 11.8524 16.7214 11.5711 16.4401C11.2898 16.1588 10.9083 16.0008 10.5105 16.0008Z"
                className={`fill-current ${pathname.startsWith("/dashboard") ? "text-primary dark:text-indigo-400" : "text-[#616161] dark:text-slate-300"}`}
              />
            </svg>
            <ListItemText
              primary="Dashboard"
              className={`${open ? "ml-3" : "!hidden"}`}
            />
          </ListItemButton>
        </ListItem>
        {/* manage */}
        {open && (
          <ListItem
            className="!px-2 !py-0 !mb-2 !mt-4"
            sx={{ borderRadius: "12px" }}
          >
            <p className="px-3 text-sm text-[#BDBDBD] dark:text-slate-500">
              {t("ຂໍ້ມູນສ່ວນບຸກຄົນ ແລະ ບໍລິສັດ")}
            </p>
          </ListItem>
        )}
        {backofficeUserAndCompanyMenu.map((item) => (
          <DesktopSidebarMenuItem
            key={item.path}
            open={open}
            item={item}
            pathname={pathname}
            onClick={() => router.push(item.path)}
          />
        ))}
        {/* setting */}
        {open && (
          <ListItem
            className="!px-2 !py-0 !mb-2 !mt-4"
            sx={{ borderRadius: "12px" }}
          >
            <p className="px-3 text-sm text-[#BDBDBD] dark:text-slate-500">ຕັ້ງຄ່າ</p>
          </ListItem>
        )}
        {backofficeSettingMenu.map((item) => (
          <DesktopSidebarMenuItem
            key={item.path}
            open={open}
            item={item}
            pathname={pathname}
            onClick={() => router.push(item.path)}
          />
        ))}

        {/* report */}
        {open && (
          <ListItem
            className="!px-2 !py-0 !mb-2 !mt-4"
            sx={{ borderRadius: "12px" }}
          >
            <p className="px-3 text-sm text-[#BDBDBD] dark:text-slate-500">{t("ການລາຍງານ")}</p>
          </ListItem>
        )}
        <DesktopReportMenu
          open={open}
          pathname={pathname}
          reportMenu={reportMenu}
          router={router}
        />
      </List>

      <div className="px-2 shrink-0">
        <div
          className={`flex ${open ? "justify-end" : "justify-center"} py-3 border-t`}
        >
          <Box
            onClick={() => setOpen(!open)}
            data-testid="toggle-drawer-button"
            className="border h-10 w-10 flex justify-center items-center cursor-pointer border-[#DEDDFF] dark:border-slate-700 rounded-xl active:bg-blue-50"
          >
            <IconButton size="small">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 20 16"
                fill="none"
              >
                <path
                  d="M12.808 5.249C12.7421 5.17566 12.6624 5.11602 12.5735 5.0735C12.4845 5.03099 12.3881 5.00643 12.2896 5.00123C12.1912 4.99603 12.0926 5.01029 11.9997 5.04319C11.9068 5.0761 11.8212 5.12701 11.748 5.193L9.248 7.443C9.17001 7.51332 9.10766 7.59924 9.06498 7.69519C9.0223 7.79114 9.00025 7.89499 9.00025 8C9.00025 8.10501 9.0223 8.20886 9.06498 8.30481C9.10766 8.40076 9.17001 8.48668 9.248 8.557L11.748 10.807C11.8959 10.9401 12.0905 11.0091 12.2892 10.9987C12.4879 10.9883 12.6744 10.8994 12.8075 10.7515C12.9406 10.6036 13.0096 10.409 12.9992 10.2103C12.9888 10.0116 12.8999 9.82514 12.752 9.692L11.704 8.75H15.25C15.3485 8.75 15.446 8.7306 15.537 8.69291C15.628 8.65522 15.7107 8.59997 15.7803 8.53033C15.85 8.46069 15.9052 8.37801 15.9429 8.28701C15.9806 8.19602 16 8.09849 16 8C16 7.90151 15.9806 7.80398 15.9429 7.71299C15.9052 7.62199 15.85 7.53931 15.7803 7.46967C15.7107 7.40003 15.628 7.34478 15.537 7.30709C15.446 7.2694 15.3485 7.25 15.25 7.25H11.704L12.752 6.308C12.8997 6.17484 12.9884 5.98847 12.9988 5.78989C13.0091 5.5913 12.9411 5.39674 12.808 5.249ZM0 13.251C0.000265154 13.9802 0.290113 14.6794 0.80581 15.1949C1.32151 15.7104 2.02083 16 2.75 16H17.25C17.6111 16 17.9687 15.9289 18.3024 15.7907C18.636 15.6525 18.9392 15.4499 19.1945 15.1945C19.4499 14.9392 19.6525 14.636 19.7907 14.3024C19.9289 13.9687 20 13.6111 20 13.25V2.75C20 2.02065 19.7103 1.32118 19.1945 0.805456C18.6788 0.289731 17.9793 0 17.25 0H2.75C2.02065 0 1.32118 0.289731 0.805456 0.805456C0.289731 1.32118 0 2.02065 0 2.75V13.251ZM2.75 14.501C2.06 14.501 1.5 13.941 1.5 13.251V2.749C1.5 2.059 2.06 1.499 2.75 1.499H6.004V14.5L2.75 14.501ZM7.504 14.501V1.5H17.25C17.94 1.5 18.5 2.06 18.5 2.75V13.25C18.5 13.94 17.94 14.5 17.25 14.5L7.504 14.501Z"
                  className="fill-current text-primary dark:text-indigo-400"
                />
              </svg>
            </IconButton>
          </Box>
        </div>
      </div>
    </Drawer>
  );
};

export default function BackofficeSidebar({
  open,
  setOpen,
  isMobile,
  handleDrawerClose,
}: Readonly<BackofficeSidebarProps>) {
  const reportMenu = useReportMenuState(open);

  if (isMobile) {
    return (
      <MobileSidebar
        open={open}
        handleDrawerClose={handleDrawerClose}
        reportMenu={reportMenu}
      />
    );
  }

  return (
    <DesktopSidebar open={open} setOpen={setOpen} reportMenu={reportMenu} />
  );
}

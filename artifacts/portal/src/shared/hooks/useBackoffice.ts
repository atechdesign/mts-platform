import { useState } from "react";
import { dialogConfirm } from "./global";
import { useRouter } from "next/navigation";
import { backofficeService } from "../services/BackofficeService";
import { useAppSelector, useAppDispatch } from "@/shared/store/index";
import { setDataUser } from "@/shared/store/global";
import { DataUser } from "../types";
import { normalizeCompanyRole } from "../utils/roleLabel";

function syncBackofficeAuthSession(user: DataUser | null) {
  if (typeof window === "undefined" || !user) return;

  try {
    const raw = localStorage.getItem("mts_auth");
    const parsed = raw ? JSON.parse(raw) : {};
    const roleKey = normalizeCompanyRole(user.role);
    const companyId = user.company_detail?.id || parsed.companyId || null;
    const companyName =
      user.company_detail?.company_name || parsed.companyName || "";
    const displayName =
      companyName ||
      `${user.first_name_en || ""} ${user.last_name_en || ""}`.trim();
    const numericCompanyId =
      companyId != null && companyId !== "" && !Number.isNaN(Number(companyId))
        ? Number(companyId)
        : companyId;

    localStorage.setItem(
      "mts_auth",
      JSON.stringify({
        ...parsed,
        id: parsed.id ?? user.id,
        userId: parsed.userId ?? user.id,
        email: user.email || parsed.email,
        name: displayName || parsed.name,
        role: roleKey || user.role || parsed.role,
        roleKey: roleKey || parsed.roleKey,
        companyId: numericCompanyId,
        companyName,
      }),
    );
  } catch (err) {
    console.warn("[useBackoffice] Failed to sync auth session:", err);
  }
}

export const useBackoffice = () => {
  const dispatch = useAppDispatch();
  const { dataUser } = useAppSelector((state) => state.global);
  const router = useRouter();
  const [open, setOpen] = useState<boolean>(false);
  const [isMobile, setIsMobile] = useState<boolean>(false);
  const handleDrawerOpen = () => {
    setOpen(!open);
  };

  const handleDrawerClose = () => {
    setOpen(false);
  };

  const backToHome = async () => {
    const s = await dialogConfirm(
      "ທ່ານຕ້ອງການກັບສູ່ໜ້າຫຼັກ ຫຼື ບໍ່?",
      null,
      null
    );
    if (!s) return;
    router.push("/");
  };
  const checkMobile = () => {
    const mobile: boolean = window.innerWidth < 1024;
    setIsMobile(mobile);
    if (mobile) {
      setOpen(false);
    }
  };

  const [loading, setLoading] = useState<boolean>(false);
  const [dataUserState, setDataUserState] = useState<DataUser | null>(null);
  const getDataUser = async () => {
    try {
      if (dataUser?.id) {
        syncBackofficeAuthSession(dataUser);
        setDataUserState(dataUser);
        return;
      }
      setLoading(true);
      const response = await backofficeService.getDataUser();
      syncBackofficeAuthSession(response);
      setDataUserState(response || null);
      dispatch(setDataUser(response || null));
      setLoading(false);
    } catch (error) {
      setLoading(false);
      console.error("Error fetching user data:", error);
    }
  };

  return {
    open,
    setOpen,
    isMobile,
    handleDrawerOpen,
    handleDrawerClose,
    setIsMobile,
    backToHome,
    checkMobile,
    getDataUser,
    loading,
    dataUserState,
  };
};

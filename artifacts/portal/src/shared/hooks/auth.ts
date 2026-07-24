import { useState } from "react";
import { FormLogin } from "../types/auth";
import { notification } from "./global";
import axios from "@/shared/services/axios";
import { useAppDispatch, useAppSelector } from "@/shared/store/index";
import { setPolicyAccepted } from "@/shared/store/global";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { useRouter, useSearchParams } from "next/navigation";

/**
 * Local mirror of the canonical role-label → role-id mapping used by
 * mts-admin-v3 (`src/lib/moduleConfig.ts` — `ROLE_LABEL_TO_ID`). Kept
 * in sync manually because cross-project imports are forbidden (per
 * the monorepo rules in CLAUDE.md: "Admin SPA แยกจาก Next.js — ห้ามใช้
 * next/* import ใน admin-app/" and vice-versa).
 *
 * Add new entries here whenever a new role label is introduced in the
 * backend or admin app. The keys are display labels (Lao or English)
 * that may come back in `user.role` from the backend; values are the
 * canonical role IDs read by `RoutePermissionGuard` in the admin SPA.
 */
const ROLE_LABEL_TO_ID: Record<string, string> = {
  "Super Admin": "super_admin",
  super_admin: "super_admin",
  Admin: "admin",
  "MTS Admin": "admin",
  admin: "admin",
  Manager: "manager",
  manager: "manager",
  Officer: "officer",
  officer: "officer",
  Viewer: "viewer",
  viewer: "viewer",
  "Admin ຜູ້ບໍລິຫານ": "admin",
  "Manager ຜູ້ຈັດການ": "manager",
  "Officer ພະນັກງານ": "officer",
  "Viewer ຜູ້ເບິ່ງ": "viewer",
  ຫົວໜ້າກົມຊັບສິນ: "asset_director",
  ຫົວໜ້າກົມສ່ວຍສາອາກອນ: "tax_director",
  ຫົວໜ້າກົມທໍລະນີສາດ: "geology_director",
  ກົມຄຸ້ມຄອງຊັບສິນ: "asset_director",
  ບໍລິສັດ: "company_user",
  ຜູ້ໃຊ້ຂອງບໍລິສັດ: "company_user",
  // The backend also stores the bare english role id "company" for primary
  // company accounts (system_users.role = "company", category "company").
  // Without this entry resolveRoleKey passes it through unchanged as "company",
  // which is NOT in {company_user, company_admin} — so BOTH the post-login
  // landing (isCompanyRole below) and the (backoffice)/layout.tsx /dashboard
  // guard fail to recognise them. The user then lands on /?module=overview
  // and, on any (backoffice) route, sees the legacy MUI dashboard instead of
  // the company SPA shell. Map it to company_user so they behave like every
  // other company account.
  company: "company_user",
  // The user auto-created on registration approval is minted with role
  // "operator_admin" (registration-approval.service.ts). Treat it as a
  // company admin so first login lands in the company back-office shell
  // (isCompanyRole below) instead of the generic /?module=overview.
  operator_admin: "company_admin",
  "Operator Admin": "company_admin",
  ລັດຖະບານ: "gov",
  Government: "gov",
  ລັດຖະມົນຕີ: "minister",
  ຮອງລັດຖະມົນຕີ: "vice_minister",
  ຫົວໜ້າກົມ: "director_general",
  ຮອງຫົວໜ້າກົມ: "deputy_director",
  ຫົວໜ້າພະແນກ: "section_head",
  ວິຊາການຄິດໄລ່: "technical_analyst",
  "ຫົວໜ້າຂາເຂົ້າ-ຂາອອກ": "import_export_head",
  ຜູ້ຍື່ນຄຳຮ້ອງ: "applicant",
  ເຈົ້າໜ້າທີ່ດ່ານ: "officer",
  ວິຊາການ: "officer",
};

function resolveRoleKey(roleValue: string | undefined | null): string {
  const trimmed = (roleValue ?? "").toString().trim();
  if (!trimmed) return "";
  // Direct hit (handles canonical ids like "super_admin" + display labels).
  if (ROLE_LABEL_TO_ID[trimmed]) return ROLE_LABEL_TO_ID[trimmed];
  // Fallback: assume the backend already sent a canonical id we don't
  // know about. Better to pass through than to drop on the floor —
  // RoutePermissionGuard will deny access if it's truly unknown.
  return trimmed;
}

/**
 * Validate a returnUrl query param against open-redirect attacks.
 *
 * Accepts only same-origin absolute paths (e.g. "/quota/annual-request").
 * Rejects:
 *   - protocol-relative URLs ("//evil.com/...")
 *   - absolute URLs ("https://evil.com/...")
 *   - anything that doesn't start with "/"
 *
 * Returns the URL if safe, or `null` if it should be ignored.
 */
function safeReturnUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (typeof raw !== "string") return null;
  if (!raw.startsWith("/")) return null;
  // Block protocol-relative URLs like "//evil.com/..." which browsers
  // treat as the same host. Also blocks "/\\evil.com" (Windows-style).
  if (raw.startsWith("//") || raw.startsWith("/\\")) return null;
  return raw;
}

export const useAuth = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { policyAccepted } = useAppSelector((state) => state.global);
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState<boolean>(true);
  const [isPolicyAccepted, setIsPolicyAccepted] = useState<boolean>(false);
  const checkPolicyAccepted = () => {
    if (policyAccepted) {
      setOpen(true);
      dispatch(setPolicyAccepted(false));
    }
  };
  // login
  const schema = yup.object({
    username: yup
      .string()
      .required("ກະລຸນາໃສ່ອີເມວ/ເບີໂທລະສັບ")
      .min(1, "ອີເມວ/ເບີໂທລະສັບຕ້ອງມີຄວາມຍາວ 1 ຕົວອັກສອນ")
      .max(100, "ອີເມວ/ເບີໂທລະສັບຕ້ອງບໍ່ເກິນ 100 ຕົວອັກສອນ"),
    // Login form does NOT enforce a minimum password length on purpose —
    // the length constraint lives on the registration / reset-password
    // flows (where the password is being CREATED). Here the user is just
    // submitting whatever they previously chose, so we only guard against
    // an empty value and a pathologically long string. Adding a min-length
    // here causes a false-positive error for legitimate accounts whose
    // password was created before the 8-char rule existed (and for any
    // future policy change), forcing users to reset for no real reason.
    password: yup
      .string()
      .required("ກະລຸນາໃສ່ລະຫັດຜ່ານ")
      .max(100, "ລະຫັດຜ່ານຕ້ອງບໍ່ເກິນ 100 ຕົວອັກສອນ"),
  });
  const { control, handleSubmit, reset } = useForm<FormLogin>({
    resolver: yupResolver(schema),
    defaultValues: {
      username: "",
      password: "",
    },
  });
  const [loading, setLoading] = useState(false);
  const [formAuth, setFormAuth] = useState<FormLogin>({
    username: "",
    password: "",
  });
  const onLogin = async (dataInput: FormLogin) => {
    try {
      setLoading(true);
      const { data } = await axios.post("/api/auth/login", {
        email: dataInput.username,
        password: dataInput.password,
      });
      setLoading(false);
      notification("success", "Login successful", null);
      reset();
      // Backend returns flat shape: { success, user, access_token, refresh_token }
      // mts-api-v3 also sets an httpOnly `mts_jwt` cookie — that cookie
      // is what middleware.ts gates protected routes on. The localStorage
      // copy below is for client-side convenience (Axios Authorization
      // header) and for the admin SPA's UX-only role rendering.
      localStorage.setItem("auth_token", data.access_token);
      localStorage.setItem("refresh_token", data.refresh_token);

      // Mirror the actual backend user under `mts_auth` so the admin
      // SPA reads the user's REAL identity + role, not a hardcoded
      // "Super Admin" — the previous behaviour silently granted every
      // logged-in user full superadmin UI access (the backend would
      // still reject unauthorized API calls, but the UI exposed actions
      // the user shouldn't even see).
      //
      // Shape matches the AuthUser interface expected by admin-app's
      // App.tsx: { id?, name, role, roleKey, email, token }.
      const u = data.user || {};
      const roleKey = resolveRoleKey(u.role);
      // Normalise the company logo path so it's usable directly as an <img src>.
      // publicUser() strips the leading /uploads/, so re-add it unless the value
      // is already absolute (http) or an inline data: URI (base64 photo).
      const normLogo = (v: unknown): string | null => {
        if (typeof v !== "string" || !v.trim()) return null;
        const s = v.trim();
        if (
          s.startsWith("http") ||
          s.startsWith("data:") ||
          s.startsWith("/")
        )
          return s;
        return `/uploads/${s}`;
      };
      localStorage.setItem(
        "mts_auth",
        JSON.stringify({
          id: u.id != null ? String(u.id) : undefined,
          name: u.name || dataInput.username,
          role: u.role || "",
          roleKey,
          // Role display labels so the profile chip shows the account's real
          // role name (e.g. the government dept), not a generic fallback.
          roleDisplayLao: u.roleDisplayLao ?? null,
          roleDisplayEn: u.roleDisplayEn ?? null,
          email: u.email || dataInput.username,
          token: data.access_token,
          // companyId/companyName power the company portal's synchronous
          // own-company scoping (useMyCompany) — present for company accounts,
          // null for government/super-admin.
          companyId: u.companyId ?? null,
          companyName: u.companyName ?? null,
          // Avatar sources so every consumer that reads mts_auth (landing
          // profile menu, admin sidebar, …) shows the account's photo/company
          // logo instead of falling back to initials. profileImage is often an
          // inline base64 data URI; logoUrl is the uploaded company logo.
          profileImage: u.profileImage ?? null,
          logoUrl: normLogo(u.logoUrl),
          companyType: u.companyType ?? null,
          tin: u.tin ?? u.companyTin ?? null,
        }),
      );

      // Default to LIGHT mode on login (no auto/OS-following). Persist the
      // choice and clear any leftover dark class so there's no flash before the
      // SPA chunk loads. Users can still toggle dark manually after login.
      try {
        localStorage.setItem("mts_theme", "light");
        document.documentElement.classList.remove("dark");
      } catch (err) {
        console.warn("[Ignored Error]", err);
      }

      // Honor ?returnUrl=... so users land back on the page they were
      // trying to reach when middleware bounced them to /login. Reject
      // open-redirect attempts (off-origin or protocol-relative).
      // "/" is the public landing. After login, land on the admin SPA via the
      // ?module= entry (no /admin prefix). Company users get their own
      // company-first shell at /?module=company; everyone else lands on the
      // shared overview. A returnUrl (e.g. a deep link the user was bounced
      // from) takes precedence over both.
      const returnUrl = safeReturnUrl(searchParams?.get("returnUrl"));
      // company_admin (company's own admin) and company_user (company staff)
      // both get the dedicated company portal. Keep in sync with
      // COMPANY_ROLE_KEYS in admin-app/src/lib/moduleConfig.ts.
      const isCompanyRole =
        roleKey === "company_user" || roleKey === "company_admin";
      const defaultLanding = isCompanyRole
        ? "/?module=company"
        : "/?module=overview";
      router.push(returnUrl || defaultLanding);
    } catch (err: any) {
      setLoading(false);
      console.log(err);
      notification(
        "error",
        err?.response?.data?.message || "Login failed. Please try again.",
        null,
      );
    }
  };
  return {
    open,
    setOpen,
    isPolicyAccepted,
    setIsPolicyAccepted,
    checkPolicyAccepted,
    // login
    loading,
    formAuth,
    setFormAuth,
    onLogin,
    control,
    handleSubmit,
  };
};

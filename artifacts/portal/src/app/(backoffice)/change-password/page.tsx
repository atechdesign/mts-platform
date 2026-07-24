"use client";

import { useState } from "react";
import { Alert, Button, TextField } from "@mui/material";
import axios from "@/shared/services/axios";

/**
 * Change-password page (first-login + voluntary change).
 *
 * The registration-approval email tells new company users to change their
 * temporary password on first login, so this must be a real, wired form —
 * it was previously a ComingSoon placeholder. Posts to the authenticated
 * backend endpoint POST /api/auth/change-password (same-origin → the httpOnly
 * `mts_jwt` cookie carries auth via the Next.js proxy).
 */
const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

export default function ChangePasswordPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    if (!currentPassword) {
      setError("ກະລຸນາໃສ່ລະຫັດຜ່ານປັດຈຸບັນ");
      return;
    }
    if (!STRONG.test(newPassword)) {
      setError(
        "ລະຫັດຜ່ານໃໝ່ຕ້ອງມີຢ່າງໜ້ອຍ 8 ຕົວ ແລະ ມີຕົວພິມນ້ອຍ, ຕົວພິມໃຫຍ່ ແລະ ຕົວເລກ",
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("ລະຫັດຜ່ານໃໝ່ ແລະ ການຢືນຢັນບໍ່ກົງກັນ");
      return;
    }
    try {
      setLoading(true);
      await axios.post("/api/auth/change-password", {
        currentPassword,
        newPassword,
      });
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          "ປ່ຽນລະຫັດຜ່ານບໍ່ສຳເລັດ — ກະລຸນາລອງໃໝ່",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[480px] mx-auto py-8 px-4">
      <h1 className="text-2xl font-bold mb-1">ປ່ຽນລະຫັດຜ່ານ</h1>
      <p className="text-[#616161] dark:text-slate-300 mb-6">Change password</p>

      {success && (
        <Alert severity="success" className="mb-4">
          ປ່ຽນລະຫັດຜ່ານສຳເລັດແລ້ວ · Password changed successfully
        </Alert>
      )}
      {error && (
        <Alert severity="error" className="mb-4">
          {error}
        </Alert>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <TextField
          label="ລະຫັດຜ່ານປັດຈຸບັນ · Current password"
          type="password"
          fullWidth
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          disabled={loading}
          autoComplete="current-password"
        />
        <TextField
          label="ລະຫັດຜ່ານໃໝ່ · New password"
          type="password"
          fullWidth
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          disabled={loading}
          autoComplete="new-password"
          helperText="ຢ່າງໜ້ອຍ 8 ຕົວ, ມີຕົວພິມນ້ອຍ/ໃຫຍ່ ແລະ ຕົວເລກ"
        />
        <TextField
          label="ຢືນຢັນລະຫັດຜ່ານໃໝ່ · Confirm new password"
          type="password"
          fullWidth
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          disabled={loading}
          autoComplete="new-password"
        />
        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={loading}
          style={{ borderRadius: 8, height: 48 }}
          disableElevation
        >
          {loading ? "ກຳລັງບັນທຶກ..." : "ບັນທຶກ · Save"}
        </Button>
      </form>
    </div>
  );
}

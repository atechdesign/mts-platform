"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Alert, Button, TextField } from "@mui/material";
import axios from "@/shared/services/axios";

const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

/**
 * Public "reset password" page reached from the emailed link
 * (/reset-password?token=...). Posts to POST /api/auth/reset-password.
 */
function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("ລິ້ງບໍ່ຖືກຕ້ອງ ຫຼື ໝົດອາຍຸ");
      return;
    }
    if (!STRONG.test(password)) {
      setError(
        "ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 8 ຕົວ ແລະ ມີຕົວພິມນ້ອຍ, ຕົວພິມໃຫຍ່ ແລະ ຕົວເລກ",
      );
      return;
    }
    if (password !== confirmPassword) {
      setError("ລະຫັດຜ່ານ ແລະ ການຢືນຢັນບໍ່ກົງກັນ");
      return;
    }
    try {
      setLoading(true);
      await axios.post("/api/auth/reset-password", { token, password });
      setDone(true);
      setTimeout(() => router.push("/"), 1500);
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          "ຕັ້ງລະຫັດຜ່ານໃໝ່ບໍ່ສຳເລັດ — ລິ້ງอาจໝົດອາຍຸ",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-[440px] bg-white rounded-2xl shadow p-8">
        <div className="text-center mb-6">
          <h2 className="font-bold text-[20px]">Mineral Tracking System</h2>
          <h4 className="text-[#616161]">ລະບົບຕິດຕາມແຮ່ທາດ</h4>
        </div>
        <h3 className="text-2xl font-bold mb-1 text-center">ຕັ້ງລະຫັດຜ່ານໃໝ່</h3>
        <p className="text-[#616161] mb-6 text-center">Reset password</p>

        {done ? (
          <Alert severity="success">
            ຕັ້ງລະຫັດຜ່ານໃໝ່ສຳເລັດແລ້ວ — ກຳລັງພาໄປໜ້າเข้าสู่ระบบ...
          </Alert>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="ລະຫັດຜ່ານໃໝ່ · New password"
              type="password"
              fullWidth
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              autoComplete="new-password"
              helperText="ຢ່າງໜ້ອຍ 8 ຕົວ, ມີຕົວພິມນ້ອຍ/ໃຫຍ່ ແລະ ຕົວເລກ"
            />
            <TextField
              label="ຢືນຢັນລະຫັດຜ່ານ · Confirm password"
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
              fullWidth
              disabled={loading}
              style={{ borderRadius: 8, height: 48 }}
              disableElevation
            >
              {loading ? "ກຳລັງບັນທຶກ..." : "ຕັ້ງລະຫັດຜ່ານໃໝ່"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}

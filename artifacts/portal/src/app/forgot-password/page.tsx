"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, TextField } from "@mui/material";
import axios from "@/shared/services/axios";

/**
 * Public "forgot password" page. Posts an email to POST /api/auth/forgot-password,
 * which (if the email maps to an account) emails a reset link. The response is
 * always success so we never reveal whether an email is registered.
 */
export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.includes("@")) {
      setError("ກະລຸນາໃສ່ອີເມວທີ່ຖືກຕ້ອງ");
      return;
    }
    try {
      setLoading(true);
      await axios.post("/api/auth/forgot-password", { email });
      setSent(true);
    } catch (err: any) {
      setError(err?.response?.data?.error || "ບໍ່ສຳເລັດ — ກະລຸນາລອງໃໝ່");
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
        <h3 className="text-2xl font-bold mb-1 text-center">ລືມລະຫັດຜ່ານ</h3>
        <p className="text-[#616161] mb-6 text-center">Forgot password</p>

        {sent ? (
          <Alert severity="success" className="mb-4">
            ຖ້າອີເມວນີ້ມີໃນລະບົບ ພວກເຮົາໄດ້ສົ່ງລິ້ງຕັ້ງລະຫັດຜ່ານໃໝ່ໃຫ້ແລ້ວ ·
            If the email exists, a reset link has been sent.
          </Alert>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="ອີເມວ · Email"
              type="email"
              fullWidth
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              autoComplete="email"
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
              {loading ? "ກຳລັງສົ່ງ..." : "ສົ່ງລິ້ງຕັ້ງລະຫັດຜ່ານໃໝ່"}
            </Button>
          </form>
        )}

        <p
          className="text-center text-primary cursor-pointer mt-6"
          onClick={() => router.push("/")}
        >
          ກັບໄປໜ້າເຂົ້າສູ່ລະບົບ · Back to login
        </p>
      </div>
    </div>
  );
}

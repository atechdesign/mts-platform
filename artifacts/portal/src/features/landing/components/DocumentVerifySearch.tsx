"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { Search } from "@mui/icons-material";
import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";

/**
 * Public document-verification search on the landing page.
 *
 * A citizen types a document number (or scans the QR on the document with their
 * phone, which opens /verify/<token> directly). On submit we resolve the number
 * via the public lookup endpoint and route to the verify page. No auth.
 */
export default function DocumentVerifySearch() {
  const { t } = useTranslation();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSearch = async () => {
    const q = code.trim();
    if (!q || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/public/verify-lookup?code=${encodeURIComponent(q)}`,
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data.token) {
        router.push(`/verify/${data.token}`);
        return;
      }
      setError(t("ບໍ່ພົບເອກະສານຕາມເລກທີ່ລະບຸ"));
    } catch {
      setError(t("ເກີດຂໍ້ຜິດພາດ ກະລຸນາລອງໃໝ່ອີກຄັ້ງ"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="py-12 bg-[#f8fafc]">
      <div className="container max-w-screen-lg px-4 mx-auto">
        <h1 className="text-2xl font-bold mb-2 text-primary text-center">
          {t("ກວດສອບເອກະສານ")}
        </h1>
        <p className="text-sm text-center text-[#64748b] mb-5">
          {t(
            "ປ້ອນເລກເອກະສານ ຫຼື ສະແກນ QR ເທິງເອກະສານ ເພື່ອກວດສອບຄວາມຖືກຕ້ອງ",
          )}
        </p>
        <div className="flex items-center gap-3 max-w-xl mx-auto">
          <div className="w-full">
            <InputTextfield
              placeholder={t("ເລກເອກະສານ ເຊັ່ນ QTM-2026-001 ຫຼື 00026/26-MTS-TAX/CAL")}
              value={code}
              onChange={(v: string | null) => {
                setCode(v ?? "");
                if (error) setError(null);
              }}
              disabled={loading}
              data-testid="input-verify-document"
            />
          </div>
          <Button
            disabled={!code.trim() || loading}
            variant="contained"
            color="primary"
            disableElevation
            startIcon={<Search />}
            sx={{ minWidth: "120px", borderRadius: "16px" }}
            onClick={onSearch}
            data-testid="button-verify-document"
          >
            {t("ກວດສອບ")}
          </Button>
        </div>
        {error ? (
          <p
            className="mt-3 text-center text-sm text-[#dc2626]"
            data-testid="verify-error"
          >
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}

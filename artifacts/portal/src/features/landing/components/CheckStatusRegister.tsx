"use client";

import InputTextfield from "@/shared/components/global/InputTextfield";
import { Search } from "@mui/icons-material";
import { Button } from "@mui/material";
import { useLandingPage } from "../hooks/useLandingPage";
import { useTranslation } from "react-i18next";

export default function CheckStatusRegister() {
  const { t } = useTranslation();
  const { idRegister, setIdRegister, statusRegister, loading } =
    useLandingPage();
  return (
    <section className="py-12 bg-white">
      <div className="container max-w-screen-lg px-4 mx-auto">
        <h1 className="text-2xl font-bold mb-5 text-primary text-center">
          {t("ກວດສອບສະຖານະການລົງທະບຽນ")}
        </h1>
        <div className="flex items-center gap-6">
          <div className="w-full">
            <InputTextfield
              placeholder={t("ປ້ອນ ID ລົງທະບຽນຂອງທ່ານ")}
              value={idRegister}
              onChange={setIdRegister}
              disabled={loading}
              data-testid="input-check-status-register"
            />
          </div>
          <Button
            disabled={!idRegister || idRegister.trim() === "" || loading}
            variant="contained"
            color="primary"
            disableElevation
            startIcon={<Search />}
            sx={{ minWidth: "120px", borderRadius: "16px" }}
            onClick={statusRegister}
            data-testid="button-check-status-register"
          >
            {t("ກວດສອບ")}
          </Button>
        </div>
      </div>
    </section>
  );
}

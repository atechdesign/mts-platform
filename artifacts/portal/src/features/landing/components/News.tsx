"use client";
import { Button, CircularProgress } from "@mui/material";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import CardNew from "./CardNew";
import { useLandingPage } from "@/features/landing/hooks/useLandingPage";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

export default function News() {
  const { t } = useTranslation();
  const { list_new, getNews, loading } = useLandingPage();

  useEffect(() => {
    getNews();
  }, [getNews]);

  return (
    <section id="news" className="bg-[#EDECFF]">
      <div className="container max-w-screen-xl mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <h2 className="text-2xl lg:text-4xl text-primary font-bold mb-4">
            {t("ການແຈ້ງການ")}
          </h2>
          <p className="text-md md:text-lg">
            {t("ອັບເດດການແຈ້ງການ ແລະ ຂ່າວສານຜ່ານລະບົບເປັນປະຈຳ")}
          </p>
        </div>
        {loading ? (
          <div className="flex justify-center items-center">
            <CircularProgress color="primary" />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 justify-center sm:justify-start gap-4">
            {list_new.map((newsItem) => (
              <CardNew key={newsItem?.id} dataNews={newsItem} />
            ))}
          </div>
        )}
        <div className="flex justify-center items-center mt-10">
          <Button
            variant="outlined"
            color="primary"
            className="mx-auto"
            endIcon={<ArrowForwardIosIcon />}
            sx={{ borderRadius: "16px" }}
            data-testid="news-see-more-button"
          >
            {t("ເບິ່ງເພີ່ມເຕີມ")}
          </Button>
        </div>
      </div>
    </section>
  );
}

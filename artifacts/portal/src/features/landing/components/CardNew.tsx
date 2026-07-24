"use client";
import React, { useState } from "react";
import Image from "next/image";
import { News } from "@/shared/types/landingPage";
import {
  Card,
  CardContent,
  CardMedia,
  Button,
  Typography,
} from "@mui/material";
import { formatDateToLong, getImageBaseAdmin } from "@/shared/hooks/global";
import { useTranslation } from "react-i18next";
import { t } from "i18next";
import NewsDetailDialog from "./NewsDetailDialog";

interface CardNewProps {
  readonly dataNews: News;
}

export default function CardNew({ dataNews }: CardNewProps): JSX.Element {
  const { i18n } = useTranslation();
  const [openDetail, setOpenDetail] = useState(false);
  const {
    id,
    title_la,
    cover_image,
    content_la,
    content_en,
    title_en,
    publish_on,
  } = dataNews;
  const urlImage = cover_image
    ? getImageBaseAdmin(cover_image)
    : "/placeholder-image.jpg";

  return (
    <>
    <Card
      elevation={0}
      sx={{
        padding: 1,
        borderRadius: 1,
        maxWidth: "100%",
        mx: "auto",
        transition: "transform 0.2s ease-in-out, box-shadow 0.2s ease-in-out",
        "&:hover": {
          transform: "translateY(-4px)",
          boxShadow: "0 8px 25px rgba(0,0,0,0.1)",
        },
      }}
      className="cursor-pointer"
      data-testid={`news-card-${id}`}
      onClick={() => setOpenDetail(true)}
    >
      {/* Image */}
      <CardMedia
        component="div"
        sx={{ height: 180, borderRadius: 1, overflow: "hidden" }}
      >
        <Image
          src={urlImage || ""}
          alt={title_la}
          width={350}
          height={180}
          style={{ width: "100%", height: "180px", objectFit: "cover" }}
          loading="lazy"
        />
      </CardMedia>

      <CardContent className="p-0 pt-2">
        {/* Title */}
        <Typography
          variant="h6"
          component="h4"
          className="font-bold mt-2 line-clamp-1"
          sx={{
            display: "-webkit-box",
            WebkitLineClamp: 1,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {i18n.language === "en" ? title_en : title_la}
        </Typography>

        {/* Content */}
        <Typography
          variant="body2"
          component="p"
          className="mt-2 mb-3 text-gray-600"
          sx={{
            display: "-webkit-box",
            WebkitLineClamp: 3,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            marginTop: 1,
          }}
        >
          {i18n.language === "en" ? content_en : content_la}
        </Typography>

        {/* Footer */}
        <div className="flex justify-between items-center mt-1">
          <Typography variant="caption" component="p" className="text-gray-500">
            {formatDateToLong(publish_on || "")}
          </Typography>
          <Button
            size="small"
            variant="text"
            color="primary"
            onClick={(e) => {
              e.stopPropagation();
              setOpenDetail(true);
            }}
            sx={{
              textTransform: "none",
              fontWeight: "500",
              borderRadius: "16px",
              "&:hover": {
                backgroundColor: "rgba(60, 158, 251, 0.1)",
              },
              fontSize: "14px",
            }}
            data-testid={`news-show-all-${id}`}
          >
            {t("ເບິ່ງເພີ່ມເຕີມ")}
          </Button>
        </div>
      </CardContent>
    </Card>

      <NewsDetailDialog
        open={openDetail}
        onClose={() => setOpenDetail(false)}
        dataNews={dataNews}
      />
    </>
  );
}

"use client";
import React from "react";
import Image from "next/image";
import {
  Dialog,
  DialogContent,
  IconButton,
  Typography,
  Box,
  Chip,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { News } from "@/shared/types/landingPage";
import { formatDateToLong, getImageBaseAdmin } from "@/shared/hooks/global";
import { useTranslation } from "react-i18next";

interface NewsDetailDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly dataNews: News;
}

export default function NewsDetailDialog({
  open,
  onClose,
  dataNews,
}: NewsDetailDialogProps): JSX.Element {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language === "en";
  const { title_la, title_en, content_la, content_en, cover_image, publish_on } =
    dataNews;

  const title = isEn ? title_en : title_la;
  const content = isEn ? content_en : content_la;
  const urlImage = cover_image
    ? getImageBaseAdmin(cover_image)
    : "/placeholder-image.jpg";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      scroll="paper"
      aria-labelledby="news-detail-title"
      data-testid={`news-detail-dialog-${dataNews?.id}`}
    >
      <IconButton
        onClick={onClose}
        aria-label={t("ປິດ")}
        data-testid="news-detail-close"
        sx={{
          position: "absolute",
          top: 8,
          right: 8,
          zIndex: 2,
          backgroundColor: "rgba(255,255,255,0.85)",
          "&:hover": { backgroundColor: "rgba(255,255,255,1)" },
        }}
      >
        <CloseIcon />
      </IconButton>

      {/* Cover image */}
      <Box sx={{ position: "relative", width: "100%", height: { xs: 200, md: 320 } }}>
        <Image
          src={urlImage || ""}
          alt={title || ""}
          fill
          sizes="(max-width: 900px) 100vw, 900px"
          style={{ objectFit: "cover" }}
          priority
        />
      </Box>

      <DialogContent sx={{ py: 3 }}>
        <Typography
          id="news-detail-title"
          variant="h5"
          component="h2"
          className="font-bold"
          sx={{ mb: 1.5 }}
        >
          {title}
        </Typography>

        {publish_on && (
          <Chip
            icon={<CalendarTodayIcon sx={{ fontSize: 16 }} />}
            label={formatDateToLong(publish_on)}
            size="small"
            variant="outlined"
            sx={{ mb: 2.5 }}
          />
        )}

        <Typography
          variant="body1"
          component="div"
          sx={{
            whiteSpace: "pre-line",
            lineHeight: 1.8,
            color: "text.secondary",
          }}
        >
          {content}
        </Typography>
      </DialogContent>
    </Dialog>
  );
}

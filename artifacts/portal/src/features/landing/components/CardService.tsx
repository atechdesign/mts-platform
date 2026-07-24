"use client";
import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Card, CardContent, Button } from "@mui/material";
import { useTranslation } from "react-i18next";

interface CardServices {
  readonly icon: string;
  readonly title: string;
  readonly info: string;
  readonly path: string;
}

interface CardServiceProps {
  readonly dataCard: CardServices;
}

export default function CardService({
  dataCard,
}: CardServiceProps): JSX.Element {
  const { t } = useTranslation();
  const { icon, title, info, path } = dataCard;

  return (
    <Card
      elevation={0}
      sx={{
        position: "relative",
        overflow: "hidden",
        backgroundColor: "#ffffff",
        border: "1px solid rgba(79, 70, 229, 0.12)",
        borderRadius: 3,
        width: "100%",
        transition: "transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease",
        boxShadow: "0 1px 2px rgba(16, 24, 40, 0.04)",
        "&:hover": {
          transform: "translateY(-6px)",
          boxShadow: "0 18px 40px rgba(79, 70, 229, 0.18)",
          borderColor: "rgba(79, 70, 229, 0.45)",
        },
      }}
      className="group cursor-pointer !h-auto p-6 sm:!h-[320px]"
      data-testid={`service-card-${title.toLowerCase().replace(/\s+/g, "-")}`}
    >
      {/* gradient top accent — reveals on hover */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <CardContent className="h-full p-0">
        <div className="flex flex-col justify-between h-full">
          <div>
            {/* Icon Container — gradient tile */}
            <div className="mb-5 flex h-[60px] w-[60px] items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/15 to-violet-500/5 ring-1 ring-indigo-500/20 transition-transform duration-300 group-hover:scale-105">
              <Image
                src={icon}
                alt={title}
                width={32}
                height={32}
                className="object-contain"
                loading="lazy"
              />
            </div>

            {/* Title */}
            <h4 className="font-bold mt-5 mb-2 text-md md:text-lg line-clamp-1">
              {title}
            </h4>

            {/* Description */}
            <p className="line-clamp-3">{info}</p>
          </div>

          {/* Action Button */}
          <Link href={path} className="mt-5">
            <Button
              variant="contained"
              size="large"
              fullWidth
              disableElevation
              sx={{
                backgroundColor: "#4f46e5",
                borderRadius: "16px",
                textTransform: "none",
                fontWeight: "500",
                py: 1,
                "&:hover": {
                  backgroundColor: "#4338ca",
                },
              }}
              data-testid={`service-button-${title.toLowerCase().replace(/\s+/g, "-")}`}
            >
              {t("landing.services.btn")}
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

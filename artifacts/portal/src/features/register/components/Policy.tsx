"use client";

import React from "react";
import { useTranslation } from "react-i18next";

export default function Policy(): JSX.Element {
  const { t } = useTranslation();

  return (
    <div
      className="p-6 border border-[#DEDDFF] rounded-lg overflow-y-auto max-h-[70vh] bg-[#F8FAFF]"
      style={{ boxShadow: "0 10px 20px 0 rgba(216, 214, 255, 0.30)" }}
    >
      <ul className="space-y-4">
        <li>
          <div className="font-medium">{t("policy.title1")}</div>
          <ul className="list-none ml-4 mt-2 text-sm space-y-2">
            <li>{t("policy.p1_1")}</li>
            <li>{t("policy.p1_2")}</li>
          </ul>
        </li>

        <li>
          <div className="font-medium">{t("policy.title2")}</div>
          <ul className="list-none ml-4 mt-2 text-sm space-y-2">
            <li>{t("policy.p2_1")}</li>
            <li>{t("policy.p2_2")}</li>
          </ul>
        </li>

        <li>
          <div className="font-medium">{t("policy.title3")}</div>
          <ul className="list-none ml-4 mt-2 text-sm space-y-2">
            <li>{t("policy.p3_1")}</li>
            <li>{t("policy.p3_2")}</li>
            <li>{t("policy.p3_3")}</li>
          </ul>
        </li>

        <li>
          <div className="font-medium">{t("policy.title4")}</div>
          <ul className="list-none ml-4 mt-2 text-sm space-y-2">
            <li>{t("policy.p4_1")}</li>
            <li>{t("policy.p4_2")}</li>
            <li>{t("policy.p4_3")}</li>
          </ul>
        </li>

        <li>
          <div className="font-medium">{t("policy.title5")}</div>
          <ul className="list-none ml-4 mt-2 text-sm">
            <li>{t("policy.p5_1")}</li>
          </ul>
        </li>
      </ul>
    </div>
  );
}

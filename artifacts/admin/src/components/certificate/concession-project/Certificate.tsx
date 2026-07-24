import React from "react";
import laoEmblemPath from "@assets/Emblem_of_Laos.png_1774981900452.webp";
import borderImagePath from "@assets/certificate/certificate-border.png";
import taxLogoPath from "@assets/certificate/TaxLogo.png";
import { getNoticeDocumentData } from "./documentData";

type CertificateProps = {
  project?: any;
};

type CertificateItem = {
  label: string;
  amountLAK: number;
  reference: string;
};

export default function Certificate({ project }: CertificateProps) {
  const data = getNoticeDocumentData(project);
  const concessionReference =
    data.concessionNoticeNumber !== "—"
      ? `ອີງຕາມ ໜັງສືແຈ້ງຄ່າສຳປະທານ ສະບັບເລກທີ ${data.concessionNoticeNumber} ລົງວັນທີ ${data.concessionNoticeDate}`
      : `ອີງຕາມ ໜັງສືແຈ້ງ ເລກທີ ${data.noticeNumber} ລົງວັນທີ ${data.issueDateSlash}`;
  const fundReference =
    data.fundNoticeNumber !== "—"
      ? `ອີງຕາມ ໜັງສືແຈ້ງຮ່ວງທຶນຕ່າງໆ ສະບັບເລກທີ ${data.fundNoticeNumber} ລົງວັນທີ ${data.fundNoticeDate}`
      : `ອີງຕາມ ໜັງສືແຈ້ງ ເລກທີ ${data.noticeNumber} ລົງວັນທີ ${data.issueDateSlash}`;
  const certificateItems: CertificateItem[] =
    data.type === "fund"
      ? data.fundRows.length > 0
        ? data.fundRows.map((row) => ({
            label: row.lo,
            amountLAK: row.lak,
            reference: fundReference,
          }))
        : [
            {
              label: "ກອງທຶນ ແລະ ພັນທະອື່ນໆ",
              amountLAK: data.amountLAK,
              reference: fundReference,
            },
          ]
      : [
          {
            label: `ຄ່າສຳປະທານບໍ່ແຮ່ ${data.minerals}`,
            amountLAK: data.amountLAK || data.baseAmountLAK,
            reference: concessionReference,
          },
        ];
  const fundCount = certificateItems.length;
  const totalLAK = certificateItems.reduce(
    (sum, item) => sum + item.amountLAK,
    0,
  );
  const hasTaxris =
    data.taxrisTrackingNumber !== "—" || data.taxrisPaymentRef !== "—";

  return (
    <div
      className="bg-white dark:bg-white dark:bg-[#1a1d2e] mx-auto relative p-10 border-[3px] border-[#d1901f] overflow-hidden"
      style={{
        width: "100%",
        minHeight: "297mm",
        boxSizing: "border-box",
        fontFamily: "'Noto Sans Lao','Times New Roman',serif",
        lineHeight: 1.75,
        color: "#111",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
      data-print-page="mts-edge-to-edge-a4"
    >
      {/* border image right top */}
      <img
        src={borderImagePath}
        alt="certificate-bg"
        style={{
          position: "absolute",
          top: "-5px",
          right: "-5px",
          width: "auto",
          height: "150px",
          pointerEvents: "none",
        }}
      />
      {/* border image left top */}
      <img
        src={borderImagePath}
        alt="certificate-bg"
        style={{
          position: "absolute",
          top: "-5px",
          left: "-5px",
          width: "auto",
          height: "150px",
          zIndex: 0,
          pointerEvents: "none",
          transform: "scaleX(-1)",
        }}
      />
      {/* border image left bottom */}
      <img
        src={borderImagePath}
        alt="certificate-bg"
        style={{
          position: "absolute",
          bottom: "-5px",
          left: "-5px",
          width: "auto",
          height: "150px",
          zIndex: 0,
          pointerEvents: "none",
          transform: "scaleX(-1) scaleY(-1)",
        }}
      />
      {/* border image right bottom */}
      <img
        src={borderImagePath}
        alt="certificate-bg"
        style={{
          position: "absolute",
          bottom: "-5px",
          right: "-5px",
          width: "auto",
          height: "150px",
          zIndex: 0,
          pointerEvents: "none",
          transform: "scaleY(-1)",
        }}
      />

      <div style={{ position: "relative", zIndex: 10 }}>
        {/* ═══ HEADER ═══ */}
        <div style={{ textAlign: "center", marginBottom: 2 }}>
          <img
            src={laoEmblemPath}
            alt="ກາໝາຍ"
            style={{
              width: 54,
              height: 54,
              objectFit: "contain",
              display: "inline-block",
            }}
          />
          <p style={{ fontWeight: 700, fontSize: "1em", marginTop: 4 }}>
            ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
          </p>
          <p style={{ fontWeight: 600, fontSize: "0.85em", marginTop: -6 }}>
            ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນະຖາວອນ
          </p>
        </div>

        {/* ═══ ORG + DOC NUMBER ═══ */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            marginTop: 8,
            marginBottom: 4,
            fontSize: "0.85em",
          }}
        >
          <div
            style={{
              lineHeight: 1.4,
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <img
              src={taxLogoPath}
              alt="tax-logo"
              style={{ width: 36, height: 36 }}
            />
            <div>
              <p style={{ fontWeight: 700 }}>ກະຊວງການເງິນ</p>
              <p style={{ fontWeight: 700 }}>ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ</p>
            </div>
          </div>
          <div style={{ textAlign: "right", lineHeight: 1.4 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: 6,
              }}
            >
              <span>ເລກທີ</span>
              <span
                style={{
                  fontWeight: 800,
                  color: "#111",
                  fontFamily: "'Inter',sans-serif",
                  letterSpacing: "0.04em",
                }}
              >
                {data.certificateNumber}
              </span>
              <span>/ກຊສ</span>
            </div>
            <p>
              ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ{" "}
              <span style={{ fontWeight: 700 }}>
                {data.certificateDateSlash}
              </span>
            </p>
          </div>
        </div>

        {/* ═══ TITLE ═══ */}
        <div
          style={{ textAlign: "center", margin: "12px 0", marginTop: "16px" }}
        >
          <h1
            style={{
              fontWeight: 800,
              fontSize: "1.3em",
              letterSpacing: "0.05em",
            }}
          >
            ໃບຢັ້ງຢືນ
          </h1>
        </div>

        {/* ═══ REFERENCES ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 1.6,
            marginBottom: 8,
            paddingLeft: "4%",
          }}
        >
          <div style={{ display: "flex", marginBottom: 2 }}>
            <div style={{ width: "20px" }}>-</div>
            <div style={{ flex: 1, paddingRight: "2%" }}>
              ອີງຕາມ ຂໍ້ຕົກລົງຂອງລັດຖະມົນຕີກະຊວງການເງິນ ວ່າດ້ວຍການຈັດຕັ້ງ ແລະ
              ການເຄື່ອນໄຫວຂອງ ກົມຄຸ້ມຄອງ ຊັບສິນແຫ່ງລັດ ສະບັບເລກທີ 2842/ກງ,
              ລົງວັນທີ 03 ກັນຍາ 2025.
            </div>
          </div>
          <div style={{ display: "flex" }}>
            <div style={{ width: "20px" }}>-</div>
            <div style={{ flex: 1, paddingRight: "2%" }}>
              {concessionReference} ແລະ {fundReference}.
            </div>
          </div>
        </div>

        {/* ═══ BODY PARAGRAPH ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 1.6,
            marginBottom: 8,
            paddingLeft: "4%",
            paddingRight: "2%",
          }}
        >
          <div style={{ textIndent: "40px", textAlign: "justify" }}>
            ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດຂໍຢັ້ງຢືນວ່າ{" "}
            <span style={{ fontWeight: 700 }}>{data.companyName}</span>{" "}
            ໄດ້ມອບເງິນຄ່າສຳປະທານ ແລະ ພັນທະອື່ນ {String(fundCount).padStart(2, "0")}{" "}
            ຮ່ວງທຶນ ໂຄງການ "{data.concessionName}"
            {data.locationText !== "—" ? ` ຢູ່${data.locationText}` : ""} ໄລຍະ{" "}
            {data.periodText} ({String(data.years).padStart(2, "0")} ປີ)
            ລາຍລະອຽດ:
          </div>
        </div>

        {/* ═══ NUMBERED LIST ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 1.6,
            marginBottom: 8,
            paddingLeft: "6%",
            paddingRight: "2%",
          }}
        >
          {certificateItems.map((item, idx) => (
            <div
              key={`${item.label}-${idx}`}
              style={{ display: "flex", marginBottom: 2 }}
            >
              <div style={{ width: "20px" }}>{idx + 1}.</div>
              <div style={{ flex: 1, textAlign: "justify" }}>
                {item.label} ຈຳນວນ{" "}
                <strong>
                  {data.formatLak(item.amountLAK)} (
                  {data.formatUsd(item.amountLAK)})
                </strong>{" "}
                {item.reference};
              </div>
            </div>
          ))}
          {hasTaxris && (
            <div style={{ display: "flex", marginBottom: 2 }}>
              <div style={{ width: "20px" }}>
                {certificateItems.length + 1}.
              </div>
              <div style={{ flex: 1, textAlign: "justify" }}>
                ຂໍ້ມູນການຊຳລະຜ່ານ TaxRIS: Tracking{" "}
                <strong>{data.taxrisTrackingNumber}</strong>, Payment Ref{" "}
                <strong>{data.taxrisPaymentRef}</strong>.
              </div>
            </div>
          )}
        </div>

        {/* ═══ CONCLUSION ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 1.6,
            paddingLeft: "4%",
            paddingRight: "2%",
          }}
        >
          <div style={{ textAlign: "right", fontWeight: 700, marginBottom: 8 }}>
            ລວມມູນຄ່າທີ່ຢັ້ງຢືນ: {data.formatLak(totalLAK)} (
            {data.formatUsd(totalLAK)})
          </div>
          <div
            style={{
              textIndent: "40px",
              textAlign: "justify",
              fontWeight: 700,
            }}
          >
            ດັ່ງນັ້ນ, ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ ຈຶ່ງອອກໃບຢັ້ງຢືນສະບັບນີ້
            ເພື່ອເປັນຫຼັກຖານ.
          </div>
        </div>

        {/* ═══ SIGNATURE BLOCK ═══ */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            fontSize: "0.85em",
            marginTop: 12,
          }}
        >
          <div style={{ textAlign: "center", width: "250px" }}>
            <p style={{ fontWeight: 700, marginBottom: 8 }}>ຫົວໜ້າກົມ</p>
            <div
              style={{
                height: "80px",
                position: "relative",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            ></div>
            {data.approvedBy !== "—" && (
              <p style={{ fontWeight: 700 }}>{data.approvedBy}</p>
            )}
          </div>
        </div>
      </div>

      {/* ═══ FOOTER NOTES ═══ */}
      <div
        style={{
          fontSize: "0.65em",
          lineHeight: 1.5,
          marginTop: 12,
          paddingLeft: "4%",
          fontWeight: 700,
          position: "relative",
          zIndex: 10,
        }}
      >
        <div style={{ display: "flex" }}>
          <div style={{ textDecoration: "underline", marginRight: 8 }}>
            ໝາຍເຫດ
          </div>
          <div>
            <p>
              : ໃບຢັ້ງຢືນສະບັບນີ້ແມ່ນນຳໃຊ້ເພື່ອໃຫ້ບໍລິສັດນຳໃຊ້ເປັນເອກະສານປະກອບ
            </p>
            <p style={{ marginLeft: 8 }}>
              ສ່ວນລາຍລະອຽດເພີ່ມເຕີມການສະໜອງທຶນດັ່ງກ່າວຈະໄດ້ອອກໃບຢັ້ງຢືນຕື່ມອີກ
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

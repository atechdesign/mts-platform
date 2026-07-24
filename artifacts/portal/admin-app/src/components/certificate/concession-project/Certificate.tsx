import React from "react";
import laoEmblemAsset from "@admin/assets/Emblem_of_Laos.png_1774981900452.webp";
import borderImageAsset from "@admin/assets/certificate/certificate-border.png";
import taxLogoAsset from "@admin/assets/certificate/TaxLogo.png";
import { assetUrl } from "@admin/lib/assetUrl";

const laoEmblemPath = assetUrl(laoEmblemAsset);
const borderImagePath = assetUrl(borderImageAsset);
const taxLogoPath = assetUrl(taxLogoAsset);

type CertificateProps = {
  project?: any;
};

export default function Certificate(_props: CertificateProps) {
  return (
    <div
      className="bg-white mx-auto relative p-10 border-[3px] border-[#d1901f] overflow-hidden h-svh"
      style={{
        width: "100%",
        minHeight: "272mm", // A4 height (297mm) minus top/bottom print margins (25mm)
        boxSizing: "border-box",
        fontFamily: "'Noto Sans Lao','Times New Roman',serif",
        lineHeight: 1.75,
        color: "#111",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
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
          rotate: "180deg",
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
                1483
              </span>
              <span>/ກຊສ</span>
            </div>
            <p>
              ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ{" "}
              <span style={{ fontWeight: 700 }}>16 ມີນາ 2026</span>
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
              ອີງຕາມ ໜັງສືແຈ້ງຄ່າສຳປະທານ ສະບັບເລກທີ 1289/ກຊສ, ລົງວັນທີ 03 ມີນາ
              2026 ແລະ ໜັງສືແຈ້ງຮ່ວງທຶນຕ່າງໆ ສະບັບເລກທີ 1290/ກຊສ, ລົງວັນທີ 03
              ມີນາ 2026.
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
            <span style={{ fontWeight: 700 }}>
              ບໍລິສັດ ວຽງຈັນ ສົ່ງອອກ ພັດທະນາແຮ່ທາດ ຈຳກັດ
            </span>{" "}
            ໄດ້ມອບເງິນຄ່າ ສຳປະທານ ແລະ ພັນທະອື່ນ 06 ຮ່ວງທຶນ ໂຄງການສຳຫຼວດແຮ່ຫາຍາກ
            ຢູ່ເຂດບ້ານພູກາເຟ, ເມືອງຄູນ, ແຂວງຊຽງຂວາງ ໄລຍະ 10/04/2024-09/04/2025
            (01 ປີ) ລາຍລະອຽດ:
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
          <div style={{ display: "flex", marginBottom: 2 }}>
            <div style={{ width: "20px" }}>1.</div>
            <div style={{ flex: 1, textAlign: "justify" }}>
              ຄ່າສຳປະທານບໍ່ແຮ່ ທັງໝົດ ຈຳນວນ 40,240 ໂດລາສະຫະລັດ
              ມອບເປັນລາຍຮັບຂອງແຂວງ ຊຽງຂວາງ 100% ຕາມ ໃບຮັບເງິນຂອງຄັງເງິນແຫ່ງຊາດ
              ເລກທີ 20260305262595 ລົງວັນທີ 05/03/2026;
            </div>
          </div>
          <div style={{ display: "flex", marginBottom: 2 }}>
            <div style={{ width: "20px" }}>2.</div>
            <div style={{ flex: 1, textAlign: "justify" }}>
              ທຶນພັດທະນາທ້ອງຖິ່ນ ຈຳນວນ 20,000 ໂດລາສະຫະລັດ ແລະ ທຶນພັດທະນາສັງຄົມ
              ຈຳນວນ 20,000 ໂດລາ ສະຫະລັດ ອີງຕາມໃບຢັ້ງຢືນການມອບເງິນ
              ຂອງພະແນກອຸດສາຫະກຳ ແລະ ການຄ້າ ເລກທີ 550/ພອຄ, ລົງວັນທີ 06/03/2026;
            </div>
          </div>
          <div style={{ display: "flex", marginBottom: 2 }}>
            <div style={{ width: "20px" }}>3.</div>
            <div style={{ flex: 1, textAlign: "justify" }}>
              ທຶນຄຸ້ມຄອງໂຄງການ ຈຳນວນ 15,000 ໂດລາສະຫະລັດ
              ຕາມໃບຮັບເງິນຂອງຄັງເງິນແຫ່ງລັດ ເລກທີ 202603044685655 ລົງວັນທີ
              04/03/2026;
            </div>
          </div>
          <div style={{ display: "flex", marginBottom: 2 }}>
            <div style={{ width: "20px" }}>4.</div>
            <div style={{ flex: 1, textAlign: "justify" }}>
              ທຶນຝຶກອົບຮົມພະນັກງານ ຈຳນວນ 15,000 ໂດລາສະຫະລັດ
              ຕາມໃບຮັບເງິນຂອງຄັງເງິນແຫ່ງລັດ ເລກທີ 202603044723307 ລົງວັນທີ
              04/03/2026;
            </div>
          </div>
          <div style={{ display: "flex", marginBottom: 2 }}>
            <div style={{ width: "20px" }}>5.</div>
            <div style={{ flex: 1, textAlign: "justify" }}>
              ທຶນປົກປັກຮັກສາສິ່ງແວດລ້ອມ ຈຳນວນ 10,000 ໂດລາສະຫະລັດ
              ຕາມໃບຮັບເງິນຂອງຄັງເງິນແຫ່ງລັດ ເລກທີ 202603044689167 ລົງວັນທີ
              04/03/2026;
            </div>
          </div>
          <div style={{ display: "flex", marginBottom: 2 }}>
            <div style={{ width: "20px" }}>6.</div>
            <div style={{ flex: 1, textAlign: "justify" }}>
              ທຶນຈັດຕັ້ງປະຕິບັດສັນຍາ ຈຳນວນ 10,000 ໂດລາສະຫະລັດ ສູນກາງ 5,000
              ໂດລາສະຫະລັດ ຕາມໃບຮັບເງິນຂອງ ຄັງເງິນແຫ່ງລັດ ເລກທີ 202603044576329
              ລົງວັນທີ 04/03/2026 ແລະ ທ້ອງຖິ່ນ 5,000 ໂດລາສະຫະລັດ ຕາມ
              ໃບຢັ້ງຢືນທະນາຄານພັດທະນາລາວ ສະບັບເລກທີ FT26069R13ZY ລົງວັນທີ
              10/03/2026.
            </div>
          </div>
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
            >
              {/* Optional Placeholder for Stamp */}
            </div>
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

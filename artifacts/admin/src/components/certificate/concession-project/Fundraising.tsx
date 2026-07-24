import React from "react";
import laoEmblemPath from "@assets/Emblem_of_Laos.png_1774981900452.webp";
import { getNoticeDocumentData } from "./documentData";

type CertificateFundraisingProps = {
  project?: any;
};

export default function CertificateFundraising({
  project,
}: CertificateFundraisingProps) {
  const data = getNoticeDocumentData(project);

  return (
    <div>
      <div
        className="bg-white dark:bg-white dark:bg-[#1a1d2e] w-full"
        style={{
          fontFamily: "'Noto Sans Lao','Times New Roman',serif",
          lineHeight: 1.75,
          color: "#111",
        }}
      >
        {/* ═══ HEADER ═══ */}
        <div style={{ textAlign: "center", marginBottom: 6 }}>
          <img
            src={laoEmblemPath}
            alt="ກາໝາຍ"
            style={{
              width: 64,
              height: 64,
              objectFit: "contain",
              display: "inline-block",
            }}
          />
          <p style={{ fontWeight: 700, fontSize: "1.05em", marginTop: 4 }}>
            ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
          </p>
          <p style={{ fontWeight: 600, fontSize: "0.88em" }}>
            ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນະຖາວອນ
          </p>
        </div>

        {/* ═══ ORG + DOC NUMBER ═══ */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginTop: 14,
            marginBottom: 8,
            fontSize: "0.87em",
          }}
        >
          <div style={{ lineHeight: 1.8 }}>
            <p style={{ fontWeight: 700 }}>ກະຊວງການເງິນ</p>
            <p style={{ fontWeight: 700 }}>ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ</p>
          </div>
          <div style={{ textAlign: "right", lineHeight: 1.8 }}>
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
                {data.noticeNumber}
              </span>
              <span>/ກຊສ</span>
            </div>
            <p>
              ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ{" "}
              <span style={{ fontWeight: 700 }}>{data.issueDateSlash}</span>
            </p>
          </div>
        </div>

        {/* ═══ TITLE ═══ */}
        <div
          style={{ textAlign: "center", margin: "24px 0", marginTop: "32px" }}
        >
          <h1 style={{ fontWeight: 800, fontSize: "1.25em" }}>
            ໜັງສືແຈ້ງຮຽກເກັບເງິນ
          </h1>
        </div>

        {/* ═══ TO / SUBJECT ═══ */}
        <div
          style={{
            paddingLeft: "15%",
            fontSize: "0.85em",
            lineHeight: 2,
            marginBottom: 16,
          }}
        >
          <div style={{ display: "flex" }}>
            <div style={{ width: "60px", fontWeight: 700 }}>ເຖິງ:</div>
            <div>ທ່ານອຳນວຍການ {data.companyName}.</div>
          </div>
          <div style={{ display: "flex" }}>
            <div style={{ width: "60px", fontWeight: 700 }}>ເລື່ອງ:</div>
            <div style={{ flex: 1, paddingRight: "5%" }}>
              ມອບເງິນກອງທຶນຕ່າງໆໃຫ້ລັດຖະບານ
            </div>
          </div>
        </div>

        {/* ═══ REFERENCES ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 2,
            marginBottom: 16,
            paddingLeft: "8%",
          }}
        >
          <div style={{ display: "flex" }}>
            <div style={{ width: "20px" }}>-</div>
            <div style={{ flex: 1, paddingRight: "5%" }}>
              ອີງຕາມ ຂໍ້ຕົກລົງຂອງລັດຖະມົນຕີ ກະຊວງການເງິນ ວ່າດ້ວຍການຈັດຕັ້ງ ແລະ
              ເຄື່ອນໄຫວຂອງ ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ ສະບັບເລກທີ 2842/ກງ, ລົງວັນທີ
              03 ກັນຍາ 2025.
            </div>
          </div>
          <div style={{ display: "flex" }}>
            <div style={{ width: "20px" }}>-</div>
            <div style={{ flex: 1, paddingRight: "5%" }}>
              ອີງຕາມ ບົດບັນທຶກ ການແບ່ງປັນຄວາມຮັບຜິດຊອບກ່ຽວກັບການຄຸ້ມຄອງ ແລະ
              ການຈັດເກັບລາຍຮັບ ງົບປະມານແຫ່ງລັດ ຈາກໂຄງການບໍ່ແຮ່ ລະຫວ່າງ
              ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່ ແລະ ກະຊວງການເງິນ ລົງວັນທີ 12 ສິງຫາ 2021.
            </div>
          </div>
          <div style={{ display: "flex" }}>
            <div style={{ width: "20px" }}>-</div>
            <div style={{ flex: 1, paddingRight: "5%" }}>
              ອີງຕາມ ສັນຍາວ່າດ້ວຍການຊອກຄົ້ນ ແລະ ສຳຫຼວດແຮ່ ຂອງບໍລິສັດ "
              {data.concessionName}" ໄລຍະ {data.periodText}.
            </div>
          </div>
        </div>

        {/* ═══ BODY PARAGRAPH ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 2,
            marginBottom: 8,
            paddingLeft: "2%",
            paddingRight: "2%",
          }}
        >
          <div style={{ textIndent: "40px", textAlign: "justify" }}>
            ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ ກະຊວງການເງິນ ຂໍແຈ້ງມາຍັງທ່ານ
            ເພື່ອມອບເງິນກອງທຶນຕ່າງໆໃຫ້ລັດຖະບານ ຕາມການກຳນົດຂອງສັນຍາ ໄລຍະ{" "}
            {data.periodText} (ເວລາ {data.years} ປີ), ລາຍລະອຽດດັ່ງນີ້:
          </div>
        </div>

        {/* ═══ FUND LIST ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 2,
            marginBottom: 16,
            paddingLeft: "6%",
            paddingRight: "2%",
          }}
        >
          {data.fundRows.length > 0 ? (
            data.fundRows.map((row, idx) => (
              <div key={row.key || idx}>
                {idx + 1}. {row.lo} ຈຳນວນ {data.formatLak(row.lak)} (
                {data.formatUsd(row.lak)});
              </div>
            ))
          ) : (
            <>
              <div>1. ທຶນຊ່ວຍເຫລືອໂຄງການລັດຖະບານ ຈຳນວນ 5,000 ໂດລາສະຫະລັດ/ປີ;</div>
              <div>
                2. ທຶນຝຶກອົບຮົມພະນັກງານຂອງລັດຖະບານ ຈຳນວນ 5,000 ໂດລາສະຫະລັດ/ປີ;
              </div>
              <div>
                3. ທຶນພັດທະນາທ້ອງຖິ່ນ (ບ້ານ, ເມືອງ) ຈຳນວນ 10,000 ໂດລາສະຫະລັດ/ປີ;
              </div>
              <div>
                4. ທຶນພັດທະນາທ້ອງຖິ່ນ (ແຂວງ) ຈຳນວນ 10,000 ໂດລາສະຫະລັດ/ປີ;
              </div>
              <div>
                5. ທຶນປົກປັກຮັກສາສິ່ງແວດລ້ອມທຳມະຊາດ ຈຳນວນ 5,000 ໂດລາສະຫະລັດ/ປີ;
              </div>
              <div>
                6. ທຶນຕິດຕາມການເຄື່ອນໄຫວລັດຖະບານ ຈຳນວນ 5,000 ໂດລາສະຫະລັດ/ປີ
                (ສູນກາງ 2,500 ໂດລາ, ແຂວງ 2,500 ໂດລາ)
              </div>
            </>
          )}
        </div>

        {/* ═══ PAYMENT DETAILS ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 2,
            paddingLeft: "2%",
            paddingRight: "2%",
          }}
        >
          <div style={{ fontWeight: 700, textDecoration: "underline" }}>
            ບ່ອນຊຳລະເງິນ:
          </div>
          <div style={{ paddingLeft: "2%" }}>
            <div style={{ textAlign: "justify" }}>
              <span style={{ marginLeft: "4%" }}></span>1). ທຶນພັດທະນາໂຄງລ່າງ
              5,000 ໂດລາສະຫະລັດ ແລະ ທຶນຝຶກອົບຮົມພະນັກງານ 5,000 ໂດລາສະຫະລັດ
              ແມ່ນມອບໃຫ້ລັດຖະບານ ແລະ ໂອນເຂົ້າບັນຊີທະນາຄານຂອງລັດ
              ຕາມລາຍລະອຽດບັນຊີດັ່ງນີ້:
            </div>
            <div style={{ textAlign: "justify" }}>
              <span style={{ marginLeft: "4%" }}></span>- ຖ້າຈ່າຍເປັນ
              ເງິນຕາຕ່າງປະເທດ: ໂອນເຂົ້າບັນຊີທະນາຄານເລກທີ 010.11.01.00339453001
              (ສຳລັບບັນຊີເງິນ ໂດລາສະຫະລັດ) ແລະ ເລກບັນຊີ 010.11.00.00339453001
              (ສຳລັບບັນຊີເງິນ ກີບ), ຊື່ບັນຊິກົມລັດຖະມົນຕີກະຊວງ ການເງິນ,
              ຊຶ່ງເປີດຢູ່ທະນາຄານ ການຄ້າຕ່າງປະເທດລາວ ມະຫາຊົນ.
            </div>
            <div style={{ textAlign: "justify", marginTop: 8 }}>
              <span style={{ marginLeft: "4%" }}></span>2). ທຶນພັດທະນາທ້ອງຖິ່ນ
              10,000 ໂດລາສະຫະລັດ ແລະ ພັດທະນາທ້ອງຖິ່ນ 10,000 ໂດລາສະຫະລັດ
              ບໍລິສັດຕ້ອງໄປພົວພັນອົງການປົກຄອງທ້ອງຖິ່ນ ແລະ ພະແນກ (ແຂວງກ່ຽວຂ້ອງ)
              ເພື່ອຊຳລະຕາມລະບຽບການ.
            </div>
            <div style={{ textAlign: "justify", marginTop: 8 }}>
              <span style={{ marginLeft: "4%" }}></span>3).
              ທຶນປົກປັກຮັກສາສິ່ງແວດລ້ອມ 5,000 ໂດລາສະຫະລັດ
              ບໍລິສັດຕ້ອງໄປພົວພັນກົມອະນຸລັກທຳມະຊາດ ກະຊວງຊັບພະຍາກອນທຳມະຊາດ ແລະ
              ສິ່ງແວດລ້ອມ: ບັນຊີເລກທີ: 010 11 01 00 339453 001 (ສະກຸນເງິນ
              ໂດລາສະຫະລັດ); 010 11 0000 339453 001 (ສະກຸນເງິນ ກີບ) ຊື່ບັນຊີ:
              ບັນຊີເງິນຝາກວິຊາການຊັບພະຍາກອນນ້ຳ ແລະ ສິ່ງແວດລ້ອມ
              ຂອງກອງທຶນປົກປັກຮັກສາສິ່ງແວດລ້ອມ (ເລກບັນຊີ 476000000011100361
              (ສະກຸນເງິນ ໂດລາສະຫະລັດ); 47600000001103601 (ສະກຸນເງິນ ກີບ))
              ເຊິ່ງເປີດບັນຊີຢູ່ ທະນາຄານການຄ້າຕ່າງປະເທດລາວ ມະຫາຊົນ.
            </div>
            <div style={{ textAlign: "justify", marginTop: 8 }}>
              <span style={{ marginLeft: "4%" }}></span>4). ສຳລັບທຶນຕິດຕາມກວດກາ
              ແລະ ປະເມີນຜົນ 2,500 ໂດລາສະຫະລັດ ມອບເຂົ້າກອງທຶນຄຸ້ມຄອງ ແລະ
              ພັດທະນາຊັບພະຍາກອນທຳມະຊາດ (ກະຊວງຊັບພະຍາກອນທຳມະຊາດ ແລະ ສິ່ງແວດລ້ອມ):
              ເລກບັນຊີເລກທີ 010 11 0100 339453 001 (ສະກຸນເງິນ ໂດລາສະຫະລັດ); 010
              11 0000 339453 001 (ສະກຸນເງິນ ກີບ) ຊື່ບັນຊີ:
              ບັນຊີເງິນຝາກວິຊາການຊັບພະຍາກອນນ້ຳ ແລະ ສິ່ງແວດລ້ອມ
              ຂອງກອງທຶນປົກປັກຮັກສາສິ່ງແວດລ້ອມ (ເລກບັນຊີ 47103000001080802
              (ສະກຸນເງິນ ໂດລາສະຫະລັດ); 47103000001080801 (ສະກຸນເງິນ ກີບ))
              ເຊິ່ງເປີດບັນຊີຢູ່ ທະນາຄານການຄ້າຕ່າງປະເທດລາວ ມະຫາຊົນ ແລະ ຈຳນວນ
              2,500 ໂດລາສະຫະລັດ ແມ່ນມອບເຂົ້າກອງທຶນຄຸ້ມຄອງ ແລະ
              ພັດທະນາຊັບພະຍາກອນທຳມະຊາດ ຂັ້ນແຂວງ (ແຂວງກ່ຽວຂ້ອງ)
              ຊຶ່ງມີລາຍລະອຽດຂັ້ນຕອນການມອບເງິນຄືກັນ.
            </div>
          </div>
        </div>

        {/* ═══ POST-LIST PARAGRAPHS ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 2,
            marginTop: 16,
          }}
        >
          <div
            style={{
              textIndent: "40px",
              textAlign: "justify",
              paddingLeft: "4%",
            }}
          >
            ໃຫ້ບໍລິສັດແຈ້ງຊຳລະເງິນທັງໝົດ ພາຍໃນກຳນົດເວລາ {data.paymentWindowDays}{" "}
            ວັນ ພາຍຫຼັງບໍລິສັດ ໄດ້ຮັບເອກະສານແຈ້ງການນີ້ແລ້ວ
            {data.dueDateSlash !== "—"
              ? `, ບໍ່ໃຫ້ເກີນວັນທີ ${data.dueDateSlash}`
              : ""}{" "}
            ບໍລິສັດຕ້ອງສຳເນົາ (COPY) ໃບຮັບເງິນ ຫຼື
            ໃບແຈ້ງການໂອນເງິນເຂົ້າບັນຊີຂອງລັດຖະບານ ແລະ ກົມ ຫຼື
            ພະແນກທີ່ກ່ຽວຂ້ອງໃຫ້ຄົບຖ້ວນ
            (ຖ້າບໍລິສັດບໍ່ສາມາດໂອນເຂົ້າມາດຳເນີນການດ້ວຍຕົນເອງໄດ້
            ກະລຸນາຕິດຕໍ່ພະແນກການເງິນທີ່ກ່ຽວຂ້ອງ ເພື່ອດຳເນີນການຊຳລະສະສາງ
            ໃຫ້ຄົບຖ້ວນ ຕາມລະບຽບການ ພ້ອມມອບໃຫ້ ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ ແລະ/ຫລື
            ພະແນກທີ່ກ່ຽວຂ້ອງຕາມລະບຽບການ (ຍົກເວັ້ນ-ທຶນທ້ອງຖິ່ນ) ຫຼື ສົ່ງໃຫ້
            ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ ຄືນ 1 ສະບັບ).
          </div>
          <div
            style={{
              textIndent: "20px",
              marginTop: 8,
              fontStyle: "italic",
              fontWeight: 700,
            }}
          >
            + ໝາຍເຫດ:
            ເວລາບໍລິສັດໄປໂອນເງິນຕ້ອງແຈ້ງຈຸດປະສົງຂອງບໍລິສັດໃຫ້ທະນາຄານຊາບຢ່າງລະອຽດ.
          </div>
          <div
            style={{ textIndent: "40px", textAlign: "justify", marginTop: 16 }}
          >
            ດັ່ງນັ້ນ, ຈຶ່ງແຈ້ງມາຍັງທ່ານເພື່ອຊາບ ແລະ
            ປະຕິບັດຕາມໜັງສືສະບັບນີ້ຢ່າງເຂັ້ມງວດດ້ວຍ.
          </div>
        </div>

        {/* ═══ FOOTER SIGNATURE BLOCK ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            paddingLeft: "2%",
            paddingRight: "5%",
            marginTop: 40,
          }}
        >
          <div style={{ display: "flex", justifyContent: "end" }}>
            <div
              style={{ textAlign: "center", width: "250px", height: "160px" }}
            >
              <p style={{ fontWeight: 700 }}>ຫົວໜ້າກົມ</p>
              <div
                style={{
                  height: "120px",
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

          <div style={{ alignSelf: "flex-end", fontSize: "0.8em" }}>
            <p
              style={{
                fontWeight: 700,
                textDecoration: "underline",
                marginBottom: 4,
              }}
            >
              ສຳເນົາສົ່ງ:
            </p>
            <p>- ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່ 1 ສະບັບ</p>
            <p>- ພະແນກອຸດສາຫະກຳ ແລະ ການຄ້າແຂວງ (ແຂວງກ່ຽວຂ້ອງ) 1 ສະບັບ</p>
            <p>- ກອງທຶນປົກປັກຮັກສາສິ່ງແວດລ້ອມ ແລະ ປ່າໄມ້ 1 ສະບັບ</p>
            <p>- ຄະນະກຳມະການສົ່ງເສີມ ແລະ ຄຸ້ມຄອງການລົງທຶນ 1 ສະບັບ</p>
          </div>
        </div>
      </div>
    </div>
  );
}

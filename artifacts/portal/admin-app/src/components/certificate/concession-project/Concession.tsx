import React from "react";
import laoEmblemPath from "@admin/assets/Emblem_of_Laos.png_1774981900452.webp";

type CertificateConcessionProps = {
  project?: any;
};

export default function CertificateConcession(
  _props: CertificateConcessionProps,
) {
  return (
    <div>
      <div
        className="bg-white w-full"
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
                  color: "#bb0000",
                  fontFamily: "'Inter',sans-serif",
                  letterSpacing: "0.04em",
                }}
              >
                1234
              </span>
              <span>/ກທ.ຊທ</span>
            </div>
            <p>
              ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ{" "}
              <span style={{ color: "#bb0000", fontWeight: 700 }}>
                09/04/2025
              </span>
            </p>
          </div>
        </div>
        {/* ═══ TITLE ═══ */}
        <div
          style={{ textAlign: "center", margin: "24px 0", marginTop: "32px" }}
        >
          <h1 style={{ fontWeight: 800, fontSize: "1.25em" }}>
            ໜັງສືແຈ້ງຄ່າສຳປະທານບໍ່ແຮ່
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
            <div>ທ່ານອຳນວຍການ ບໍລິສັດ ສະໄໝອຸທິດບໍ່ແຮ່ ຈຳກັດ.</div>
          </div>
          <div style={{ display: "flex" }}>
            <div style={{ width: "60px", fontWeight: 700 }}>ເລື່ອງ:</div>
            <div style={{ flex: 1, paddingRight: "5%" }}>
              ເສຍຄ່າສຳປະທານເນື້ອທີ່ ເພື່ອການຂຸດຄົ້ນ ແລະ ປຸງແຕ່ງແຮ່ຄຳ
              ຢູ່ເຂດບ້ານສະໂກ, ເມືອງສັງທອງ, ນະຄອນຫຼວງວຽງຈັນ.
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
        </div>

        {/* ═══ PARAGRAPH 1 ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 2,
            marginBottom: 16,
            paddingLeft: "2%",
            paddingRight: "2%",
          }}
        >
          <div style={{ textIndent: "40px", textAlign: "justify" }}>
            ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ ກະຊວງການເງິນ ຂໍແຈ້ງມາຍັງທ່ານ
            ເສຍຄ່າສຳປະທານເນື້ອທີ່ ເພື່ອການຂຸດຄົ້ນ ແລະ ປຸງແຕ່ງແຮ່ຄຳ
            ຢູ່ເຂດບ້ານສະໂກ, ເມືອງສັງທອງ, ນະຄອນຫຼວງວຽງຈັນ. ເນື້ອທີ່ 432 ເຮັກຕາ,
            ອັດຕາຄ່າສຳ ປະທານ 100 ໂດລາ/ເຮັກຕາ/ປີ. ນັບແຕ່ວັນທີ 01/01/2026 -
            31/12/2026 (ເວລາ 1 ປີ) ແລະ ສາມາດຄິດໄລ່ໄດ້ດັ່ງນີ້:
          </div>
        </div>

        {/* ═══ CALCULATION ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 2,
            marginBottom: 16,
            textAlign: "center",
            fontWeight: 600,
          }}
        >
          <p>432 ເຮັກຕາ x 100 ໂດລາ/ເຮັກຕາ/ປີ = 43,200 ໂດລາສະຫະລັດ</p>
          <p>ຂຽນເປັນຕົວໜັງສື: (ສີ່ສິບສາມພັນສອງຮ້ອຍ ໂດລາສະຫະລັດ)</p>
        </div>

        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 2,
            marginBottom: 16,
            paddingLeft: "10%",
            fontWeight: 600,
          }}
        >
          <p>{`> ລາຍຮັບດັ່ງກ່າວ: ມອບເປັນລາຍຮັບນະຄອນຫຼວງວຽງຈັນ 100% = 43,200 ໂດລາສະຫະລັດ`}</p>
        </div>

        {/* ═══ CONCLUSION ═══ */}
        <div
          style={{
            fontSize: "0.85em",
            lineHeight: 2,
            marginBottom: 40,
            paddingLeft: "2%",
            paddingRight: "2%",
          }}
        >
          <div
            style={{
              textIndent: "40px",
              textAlign: "justify",
              marginBottom: 8,
            }}
          >
            ສະນັ້ນ, ຈຶ່ງໄດ້ແຈ້ງມາຍັງທ່ານ
            ເພື່ອມອບເງິນຄ່າສຳປະທານຈຳນວນດັ່ງກ່າວເຂົ້າຄັງເງິນແຫ່ງຊາດ ພາຍໃນກຳ
            ນົດເວລາ 15 ວັນ, ໂດຍບໍລິສັດສາມາດແຈ້ງມອບຜ່ານລະບົບ TaxRIS
            ດ້ວຍຕົນເອງ(ສະເພາະບໍລິສັດທີ່ໄດ້ລົງທະບຽນ ແລ້ວ) ຫຼື
            ສາມາດເຂົ້າພົວພັນກັບໜ່ວຍງານສ່ວຍສາອາກອນ ແຈ້ງມອບຜ່ານລະບົບໃຫ້ໄດ້
            ຕາມລະບຽບການ.
          </div>
          <div style={{ textIndent: "40px", textAlign: "justify" }}>
            ດັ່ງນັ້ນ, ຈຶ່ງແຈ້ງມາຍັງທ່ານເພື່ອຊາບ ແລະ
            ປະຕິບັດຕາມໜັງສືສະບັບນີ້ຢ່າງເຂັ້ມງວດດ້ວຍ.
          </div>
        </div>

        {/* ═══ SIGNATURE BLOCK ═══ */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "0.85em",
            paddingLeft: "2%",
            paddingRight: "5%",
            marginTop: 40,
          }}
        >
          <div style={{ alignSelf: "flex-end" }}>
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
            <p>- ກົມສ່ວຍສາອາກອນ 1 ສະບັບ</p>
          </div>

          <div style={{ textAlign: "center", width: "250px" }}>
            <p style={{ fontWeight: 700, marginBottom: 16 }}>ຫົວໜ້າກົມ</p>
            <div
              style={{
                height: "120px",
                position: "relative",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            ></div>
          </div>
        </div>
      </div>
    </div>
  );
}

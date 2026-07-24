import laoEmblemPath from "@admin/assets/Emblem_of_Laos.png_1774981900452.webp";
import type { SavedCalculation } from "@admin/lib/calculationStore";
import { getCalculationDocumentNumbers } from "@admin/lib/documentNumber";

const formatNum = (n: number | string | null | undefined) => {
  const x = Number(String(n).replace(/,/g, ""));
  return !Number.isFinite(x) || x === 0
    ? "0"
    : x.toLocaleString("en-US", {
        minimumFractionDigits: x % 1 !== 0 ? 2 : 0,
        maximumFractionDigits: 2,
      });
};

const LAO_MONTHS = [
  "ມັງກອນ",
  "ກຸມພາ",
  "ມີນາ",
  "ເມສາ",
  "ພຶດສະພາ",
  "ມິຖຸນາ",
  "ກໍລະກົດ",
  "ສິງຫາ",
  "ກັນຍາ",
  "ຕຸລາ",
  "ພະຈິກ",
  "ທັນວາ",
];

function parseDate(raw: string): Date {
  if (!raw) return new Date();
  const parts = raw.split("/");
  if (parts.length === 3)
    return new Date(
      parseInt(parts[2]),
      parseInt(parts[1]) - 1,
      parseInt(parts[0]),
    );
  const d = new Date(raw);
  return isNaN(d.getTime()) ? new Date() : d;
}

function laoDateFull(d: Date) {
  return `${d.getDate()} ${LAO_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

interface Props {
  calc: SavedCalculation;
  zoom?: number;
}

export default function MineralPaymentCertificate({ calc, zoom = 100 }: Props) {
  const createdDate = parseDate(calc.createdAt);
  const paymentDate = addDays(createdDate, 21);
  const { calculationNumber, royaltyCertificateNumber } =
    getCalculationDocumentNumbers(calc);
  const mineral = calc.items[0]?.mineralLabel || "ທາດ";
  const qtyUnit =
    calc.items[0]?.quantityUnit === "gram"
      ? "ກຣາມ"
      : calc.items[0]?.quantityUnit === "oz"
        ? "ອອນ"
        : "ໂຕນ";
  const qtyUnitShort =
    calc.items[0]?.quantityUnit === "gram"
      ? "g"
      : calc.items[0]?.quantityUnit === "oz"
        ? "oz"
        : "ໂຕນ";
  const totalQty = calc.items.reduce(
    (s, i) => s + (parseFloat(i.quantity) || 0),
    0,
  );
  const grandTotal =
    calc.grandTotalNumeric ||
    calc.items.reduce((s, i) => s + (i.totalValue || 0), 0);
  const kip = grandTotal * 22500;

  const fs = zoom <= 75 ? 10 : zoom <= 100 ? 12.5 : 14;

  return (
    <div
      className="bg-white w-full"
      style={{
        fontSize: `${fs}px`,
        lineHeight: 1.7,
      }}
    >
      <div className="px-14 py-10">
        {/* ═══ HEADER ═══ */}
        <div className="text-center mb-2">
          <img
            src={laoEmblemPath}
            alt="ກາໝາຍ"
            style={{
              width: 68,
              height: 68,
              objectFit: "contain",
              display: "inline-block",
            }}
          />
          <p className="font-bold mt-1" style={{ fontSize: "1.05em" }}>
            ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
          </p>
          <p className="font-bold" style={{ fontSize: "0.88em" }}>
            ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ອັດທະນະຖາວອນ
          </p>
        </div>

        {/* ═══ ORG / DOC NUMBER ═══ */}
        <div className="flex justify-between items-end mt-3 mb-2">
          <div style={{ fontSize: "0.88em", lineHeight: 1.9 }}>
            <p className="font-semibold">ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່</p>
            <p className="font-semibold">ກົມທໍລະນີ ແລະ ແຮ່ທາດ</p>
          </div>
          <div
            className="text-right"
            style={{ fontSize: "0.88em", lineHeight: 1.5 }}
          >
            <p>ວັນທີຢືນໃບແຈ້ງ: {laoDateFull(paymentDate)}</p>
          </div>
        </div>

        {/* ═══ TITLE ═══ */}
        <div style={{ textAlign: "center" }}>
          <h4
            style={{
              fontWeight: "bold",
              fontSize: "1.5em",
            }}
          >
            ໃບແຈ້ງມອບ
          </h4>{" "}
        </div>

        {/* ═══ TAX DECLARATION BODY ═══ */}
        <div style={{ marginTop: 24, fontSize: "0.85em", lineHeight: 1.8 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "8px",
              marginBottom: "16px",
            }}
          >
            <div style={{ gridColumn: "1 / -1" }}>
              <span className="font-semibold">- ຊື່ວິສາຫະກິດ:</span>{" "}
              {calc.company}
            </div>
            <div>
              <span className="font-semibold">- ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ:</span>{" "}
              {calc.companyTin || "........................"}
            </div>
            <div>
              <span className="font-semibold">- ໂທລະສັບ:</span>{" "}
              {calc.companyPhone || "........................"}
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <span className="font-semibold">
                - ຂຶ້ນກັບກອງທີ່ລົງເຄື່ອນໄຫວ:
              </span>{" "}
              [20700] ສ່ວຍສາອາກອນປະຈໍາແຂວງ
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <span className="font-semibold">- ມອບເງິນໃຫ້:</span> [1090000]
              ກົມສ່ວຍສາອາກອນ
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <span className="font-semibold">- ຊື່ເຈົ້າຂອງວິສາຫະກິດ:</span>{" "}
              {calc.submittedByName || "........................"}
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <span className="font-semibold">- ທີ່ຢູ່:</span>{" "}
              {calc.companyAddress || "........................"}
            </div>
          </div>

          <div style={{ marginBottom: "12px" }}>
            <p className="font-bold">
              1. ສະກຸນເງິນທີ່ຕ້ອງການມອບ: ມອບເປັນເງິນໂດລາສະຫະລັດອະເມລິກາ (USD),
              ອັດຕາແລກປ່ຽນ: {paymentDate.toLocaleDateString("en-GB")}
            </p>

            <p style={{ textIndent: "24px" }}>
              ສຳລັບການແຈ້ງມອບເປັນເງິນຕ່າງປະເທດ ແມ່ນ
              ໃຫ້ຊຳລະເປັນເງິນຕ່າງປະເທດເທົ່ານັ້ນ. ອັດຕາແລກປ່ຽນທີ່ກຳນົດໃນໃບແຈ້ງມອບ
              ແມ່ນ ສຳລັບໃຫ້ຄັງເງິນແຫ່ງຊາດ ແລະ ສ່ວຍສາອາກອນ ບັນທຶກຕົວເລກລາຍຮັບ
              ຕາມກົດໝາຍວ່າດ້ວຍງົບປະມານແຫ່ງລັດ
              ສ່ວນເງິນທີ່ເຂົ້າຄັງຈິງໃນບັນຊີຂອງຄັງເງິນແຫ່ງຊາດ ແມ່ນ
              ເປັນເງິນຕ່າງປະເທດ.
            </p>
          </div>

          <div style={{ marginBottom: "16px" }}>
            <p className="font-bold">
              2. ທີ່ມາຂອງການແຈ້ງມອບຄ່າຕ່າງໆຈາກຊັບສິນຂອງລັດ
            </p>
            <p style={{ textIndent: "24px" }}>
              ມອບຄ່າຊັບພະຍາກອນແຮ່ທາດ ({mineral} ຈຳນວນ {formatNum(totalQty)}{" "}
              {qtyUnitShort}, ປິ {createdDate.getFullYear()}) ຕາມໜັງສືແຈ້ງຈຳໜ່າຍ
              ເລກທີ {royaltyCertificateNumber || "—"}, ລົງວັນທີ{" "}
              {createdDate.toLocaleDateString("en-GB")} ແລະ ໃບຄິດໄລ່{" "}
              {calculationNumber || "—"}, ລົງວັນທີ{" "}
              {createdDate.toLocaleDateString("en-GB")}
            </p>
          </div>

          <div style={{ marginBottom: "16px" }}>
            <p className="font-bold mb-2">3. ການຄິດໄລ່</p>
            <table
              className="w-full border-collapse"
              style={{ fontSize: "0.95em", border: "1px solid #333" }}
            >
              <thead>
                <tr style={{ background: "#f9fafb" }}>
                  <th style={{ border: "1px solid #333", padding: "4px 8px" }}>
                    ລ/ດ
                  </th>
                  <th style={{ border: "1px solid #333", padding: "4px 8px" }}>
                    ຊື່ສະເພາະບາງງົບປະມານ
                  </th>
                  <th style={{ border: "1px solid #333", padding: "4px 8px" }}>
                    ໄລຍະມອບ
                  </th>
                  <th style={{ border: "1px solid #333", padding: "4px 8px" }}>
                    ຖານຄິດໄລ່
                  </th>
                  <th style={{ border: "1px solid #333", padding: "4px 8px" }}>
                    ອັດຕາ
                    <br />
                    (%)
                  </th>
                  <th style={{ border: "1px solid #333", padding: "4px 8px" }}>
                    ເງິນຕ່າງປະເທດ
                  </th>
                  <th style={{ border: "1px solid #333", padding: "4px 8px" }}>
                    ອັດຕາ
                    <br />
                    ແລກປ່ຽນ
                  </th>
                  <th style={{ border: "1px solid #333", padding: "4px 8px" }}>
                    ຈຳນວນເງິນ
                    <br />
                    (ກີບ)
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td
                    style={{
                      border: "1px solid #333",
                      padding: "4px 8px",
                      textAlign: "center",
                    }}
                  >
                    1
                  </td>
                  <td style={{ border: "1px solid #333", padding: "4px 8px" }}>
                    [81600116]ຄ່າຊັບພະຍາກອນທຳມະຊາດ
                    <br />
                    ແຮ່{mineral}
                  </td>
                  <td
                    style={{
                      border: "1px solid #333",
                      padding: "4px 8px",
                      textAlign: "center",
                    }}
                  >
                    {createdDate.getMonth() + 1}/{createdDate.getFullYear()}
                  </td>
                  <td
                    style={{
                      border: "1px solid #333",
                      padding: "4px 8px",
                      textAlign: "right",
                    }}
                  >
                    {formatNum(
                      calc.items.reduce((s, i) => s + (i.salesValue || 0), 0),
                    )}
                  </td>
                  <td
                    style={{
                      border: "1px solid #333",
                      padding: "4px 8px",
                      textAlign: "center",
                    }}
                  >
                    {calc.items[0]?.rate || 10}
                  </td>
                  <td
                    style={{
                      border: "1px solid #333",
                      padding: "4px 8px",
                      textAlign: "right",
                    }}
                  >
                    {formatNum(grandTotal)}
                  </td>
                  <td
                    style={{
                      border: "1px solid #333",
                      padding: "4px 8px",
                      textAlign: "right",
                    }}
                  ></td>
                  <td
                    style={{
                      border: "1px solid #333",
                      padding: "4px 8px",
                      textAlign: "right",
                    }}
                  ></td>
                </tr>
                <tr>
                  <td
                    colSpan={5}
                    style={{
                      border: "1px solid #333",
                      padding: "8px",
                      textAlign: "right",
                      fontWeight: "bold",
                    }}
                  >
                    ລວມຈຳນວນເງິນທີ່ຕ້ອງມອບທັງໝົດ:
                  </td>
                  <td
                    colSpan={3}
                    style={{
                      border: "1px solid #333",
                      padding: "8px",
                      textAlign: "right",
                      fontWeight: "bold",
                      fontSize: "1.05em",
                      color: "#000",
                    }}
                  >
                    USD {formatNum(grandTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: "12px", lineHeight: 2 }}>
            <div className="flex">
              <span
                className="font-bold flex-shrink-0"
                style={{ minWidth: 160 }}
              >
                ຈຳນວນເງິນເປັນຕົວໜັງສື:
              </span>
              <span className="font-bold ml-4" style={{ fontStyle: "italic" }}>
                ({formatNum(grandTotal)} ໂດລາສະຫະລັດ)
              </span>
            </div>
            <div>
              <span className="font-bold">ກຳນົດພາຍໃນການມອບບໍ່ໃຫ້ກາຍວັນທີ:</span>{" "}
              {paymentDate.toLocaleDateString("en-GB")} (15 ວັນລັດຖະການ).
            </div>
            <div className="flex items-center">
              <span className="font-bold">ວັນທີມອບເງິນ:</span>
              <span className="ml-4 flex items-center gap-6">
                <span>/</span>
                <span>/</span>
              </span>
            </div>
          </div>
        </div>
        {/* ═══ SIGNATURES ═══ */}
        <div className="mt-10 mb-12" style={{ fontSize: "0.85em" }}>
          <div className="flex justify-between items-start">
            {/* Left Hand Side */}
            <div>
              <p className="font-bold">ຢັ້ງຢືນຈາກຄັງເງິນ/ທະນາຄານ</p>
            </div>

            {/* Right Hand Side */}
            <div className="text-center mr-12">
              <p className="font-bold">ເຊັນພະນັກງານອອກໃບແຈ້ງມອບ</p>
              <div
                style={{
                  height: "70px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: "8px",
                  marginBottom: "8px",
                }}
              >
                {/* Empty space for signature */}
              </div>
            </div>
          </div>
        </div>

        {/* ═══ FOOTER ═══ */}
        <div
          className="pt-2"
          style={{ borderTop: "1px solid #000", fontSize: "0.75em" }}
        >
          <div className="flex justify-between items-center">
            <div className="font-bold">ຜູ້ໃຫ້ຕິດຕໍ່ : Call Center: 1466</div>
            <div className="font-bold">1/1</div>
            <div className="font-bold text-right">
              ຜູ້ປ້ອນຂໍ້ມູນ : {calc.submittedByName || "ລັດຕະນະ ບຸນຕະວົງ"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

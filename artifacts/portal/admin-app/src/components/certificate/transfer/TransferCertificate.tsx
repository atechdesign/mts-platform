import laoEmblemAsset from "@admin/assets/Emblem_of_Laos.png_1774981900452.webp";
import borderImageAsset from "@admin/assets/certificate/certificate-border.png";
import taxLogoAsset from "@admin/assets/certificate/TaxLogo.png";
import { assetUrl } from "@admin/lib/assetUrl";

const laoEmblemPath = assetUrl(laoEmblemAsset);
const borderImagePath = assetUrl(borderImageAsset);
const taxLogoPath = assetUrl(taxLogoAsset);
import { getMovementPermitDocumentNumber } from "@admin/lib/documentNumber";

export interface TransferCertificatePermit {
  id?: string;
  company?: string;
  companyEn?: string;
  mineral?: string;
  mineralEn?: string;
  qty?: string | number;
  qtyUnit?: string;
  plate?: string;
  origin?: string;
  destination?: string;
  driver?: string;
  driverLicense?: string;
  concession?: string;
  quotaRef?: string;
  requestDate?: string;
  permitDate?: string;
  approvedBy?: string;
  movementCertNumber?: string;
}

interface Props {
  permit?: TransferCertificatePermit;
  docNumber?: string;
  docDate?: string;
  zoom?: number;
}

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

function parseDate(value?: string): Date | null {
  if (!value || value === "-") {
    return null;
  }

  const normalized = value.trim();
  const matched = normalized.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (matched) {
    return new Date(
      Number(matched[1]),
      Number(matched[2]) - 1,
      Number(matched[3]),
    );
  }

  const fallback = new Date(normalized);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function formatLaoDate(date: Date | null): string {
  if (!date) {
    return "—";
  }
  return `${date.getDate()} ${LAO_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function formatQuantity(
  qty: string | number | undefined,
  qtyUnit: string | undefined,
): string {
  if (typeof qty === "number") {
    const unit = qtyUnit?.trim() || "ໂຕນ";
    return `${qty.toLocaleString("en-US")} ${unit}`;
  }

  const value = qty?.trim();
  if (!value) {
    return "—";
  }

  // A numeric string ("60000") should group like the number branch above.
  if (/^-?[\d.,\s]+$/.test(value)) {
    const numeric = Number(value.replace(/,/g, "").replace(/\s/g, ""));
    if (Number.isFinite(numeric)) {
      const unit = qtyUnit?.trim() || "ໂຕນ";
      return `${numeric.toLocaleString("en-US")} ${unit}`;
    }
  }

  if (qtyUnit && !value.includes(qtyUnit)) {
    return `${value} ${qtyUnit}`;
  }

  return value;
}

function displayText(value?: string, fallback = "—"): string {
  const normalized = value?.trim();
  return normalized ? normalized : fallback;
}

function buildDocNumber(
  permit: TransferCertificatePermit,
  docNumber?: string,
): string {
  if (docNumber?.trim()) {
    return docNumber.trim();
  }
  const officialNumber = getMovementPermitDocumentNumber({
    id: permit.id,
    movementCertNumber: permit.movementCertNumber,
    permitDate: permit.permitDate,
    requestDate: permit.requestDate,
  });
  return officialNumber || "—";
}

export default function TransferCertificate({
  permit,
  docNumber,
  docDate,
  zoom = 100,
}: Props) {
  const resolvedPermit: TransferCertificatePermit = {
    id: permit?.id?.trim() || "",
    company: permit?.company?.trim() || "",
    companyEn: permit?.companyEn?.trim() || "",
    mineral: permit?.mineral?.trim() || "",
    mineralEn: permit?.mineralEn?.trim() || "",
    qty: permit?.qty,
    qtyUnit: permit?.qtyUnit?.trim() || "",
    plate: permit?.plate?.trim() || "",
    origin: permit?.origin?.trim() || "",
    destination: permit?.destination?.trim() || "",
    driver: permit?.driver?.trim() || "",
    driverLicense: permit?.driverLicense?.trim() || "",
    concession: permit?.concession?.trim() || "",
    quotaRef: permit?.quotaRef?.trim() || "",
    requestDate: permit?.requestDate?.trim() || "",
    permitDate: permit?.permitDate?.trim() || "",
    approvedBy: permit?.approvedBy?.trim() || "",
    movementCertNumber: permit?.movementCertNumber?.trim() || "",
  };

  const issuedDate = parseDate(
    docDate || resolvedPermit.permitDate || resolvedPermit.requestDate,
  );
  const requestDate = parseDate(resolvedPermit.requestDate);
  const certificateNumber = buildDocNumber(resolvedPermit, docNumber);
  const quantityLabel = formatQuantity(
    resolvedPermit.qty,
    resolvedPermit.qtyUnit,
  );
  const officerName = displayText(
    resolvedPermit.approvedBy,
    "........................",
  );
  const companyName = displayText(resolvedPermit.company);
  const mineralName = displayText(resolvedPermit.mineral);
  const origin = displayText(resolvedPermit.origin);
  const destination = displayText(resolvedPermit.destination);
  const plate = displayText(resolvedPermit.plate);
  const driver = displayText(resolvedPermit.driver);
  const driverLicense = displayText(resolvedPermit.driverLicense);
  const concession = displayText(resolvedPermit.concession);
  const requestRef = displayText(
    resolvedPermit.quotaRef || resolvedPermit.id,
    "—",
  );
  const contentScale = zoom <= 75 ? 0.94 : zoom >= 115 ? 1.03 : 1;

  return (
    <div
      className="bg-white mx-auto relative border-[3px] border-[#d1901f] overflow-hidden h-svh"
      style={{
        width: "100%",
        minHeight: "1000px",
        boxSizing: "border-box",
        fontFamily: "'Noto Sans Lao','Times New Roman',serif",
        lineHeight: 1.75,
        color: "#111",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        fontSize: `${contentScale}em`,
      }}
    >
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
      <div className="p-10">
        <div style={{ position: "relative", zIndex: 10 }}>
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

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              marginTop: 8,
              marginBottom: 4,
              fontSize: "0.85em",
              gap: 16,
            }}
          >
            <div style={{ lineHeight: 1.4 }}>
              <img
                src={taxLogoPath}
                alt="tax-logo"
                style={{ width: 48, height: 48 }}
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
                  flexWrap: "wrap",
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
                  {certificateNumber}
                </span>
              </div>
              <p>
                ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ{" "}
                <span style={{ fontWeight: 700 }}>
                  {formatLaoDate(issuedDate)}
                </span>
              </p>
            </div>
          </div>

          <div style={{ textAlign: "center", margin: "12px 0 10px" }}>
            <h1
              style={{
                fontWeight: 800,
                fontSize: "1.3em",
                letterSpacing: "0.05em",
              }}
            >
              ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ
            </h1>
          </div>

          <div
            style={{
              paddingLeft: "1.5rem",
              marginBottom: "1rem",
              fontSize: "0.95em",
            }}
          >
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <span>-</span>
              <p>
                ອີງຕາມ ຂໍ້ຕົກລົງ ຂອງລັດຖະມົນຕີກະຊວງການເງິນ ວ່າດ້ວຍການຈັດຕັ້ງ ແລະ
                ການເຄື່ອນໄຫວຂອງ ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ;
              </p>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", marginTop: 4 }}>
              <span>-</span>
              <p>
                ອີງຕາມ ຄຳຮ້ອງ/ໃບອະນຸຍາດ ເລກທີ <strong>{requestRef}</strong>,
                ລົງວັນທີ <strong>{formatLaoDate(requestDate)}</strong>;
              </p>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", marginTop: 4 }}>
              <span>-</span>
              <p>
                ອີງຕາມ ຂໍ້ມູນການຂົນສົ່ງແຮ່ທາດ ຂອງ <strong>{companyName}</strong>{" "}
                ແລະ ໂຄງການ <strong>{concession}</strong>;
              </p>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", marginTop: 4 }}>
              <span>-</span>
              <p>
                ອອກເພື່ອນຳໃຊ້ເປັນຫຼັກຖານປະກອບການເຄື່ອນຍ້າຍ ແລະ
                ການກວດກາຕາມດ່ານກວດ.
              </p>
            </div>
          </div>

          <div
            style={{
              textIndent: "3rem",
              textAlign: "justify",
              marginBottom: "1rem",
              fontSize: "1em",
              lineHeight: 1.65,
            }}
          >
            ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ ຂໍຢັ້ງຢືນວ່າ{" "}
            <span style={{ fontWeight: 800 }}>{companyName}</span>{" "}
            ໄດ້ຮັບອະນຸຍາດໃຫ້ເຄື່ອນຍ້າຍແຮ່ທາດ ປະເພດ{" "}
            <span style={{ fontWeight: 800 }}>{mineralName}</span> ຈຳນວນ{" "}
            <span style={{ fontWeight: 800 }}>{quantityLabel}</span> ຈາກ{" "}
            <span style={{ fontWeight: 800 }}>{origin}</span> ໄປຫາ{" "}
            <span style={{ fontWeight: 800 }}>{destination}</span> ໂດຍໃຊ້ພາຫະນະ
            ເລກທະບຽນ <span style={{ fontWeight: 800 }}>{plate}</span> ແລະ
            ຜູ້ຂັບຂີ່ <span style={{ fontWeight: 800 }}>{driver}</span>.
            ຂໍ້ມູນການຂົນສົ່ງນີ້ ຖືກບັນທຶກໄວ້ໃນລະບົບ MTS ແລ້ວ ແລະ
            ສາມາດນຳໄປປະກອບການກວດກາ ຢູ່ຈຸດກວດກາ, ດ່ານຊັ່ງ ແລະ ຈຸດຮັບປາຍທາງ
            ຕາມລະບຽບການ.
          </div>

          <div
            style={{
              marginBottom: "1.25rem",
              padding: "12px 14px",
              border: "1px solid #e9d3a5",
              background: "#fff9ef",
              borderRadius: "10px",
              fontSize: "0.92em",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "8px 18px",
              }}
            >
              <p>
                <strong>ບໍລິສັດ:</strong> {companyName}
              </p>
              <p>
                <strong>ປະເພດແຮ່ທາດ:</strong> {mineralName}
              </p>
              <p>
                <strong>ປະລິມານ:</strong> {quantityLabel}
              </p>
              <p>
                <strong>ເລກທະບຽນລົດ:</strong> {plate}
              </p>
              <p>
                <strong>ຕົ້ນທາງ:</strong> {origin}
              </p>
              <p>
                <strong>ປາຍທາງ:</strong> {destination}
              </p>
              <p>
                <strong>ຜູ້ຂັບ:</strong> {driver}
              </p>
              <p>
                <strong>ໃບຂັບຂີ່:</strong> {driverLicense}
              </p>
            </div>
          </div>

          <div
            style={{
              textIndent: "3rem",
              marginBottom: "1.5rem",
              fontSize: "1em",
            }}
          >
            ດັ່ງນັ້ນ, ຈຶ່ງອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ ສະບັບນີ້
            ເພື່ອເປັນຫຼັກຖານໃນການຂົນສົ່ງ, ການກວດກາ ແລະ ການອ້າງອີງທາງລະບົບ.
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              fontSize: "0.85em",
              marginTop: 12,
            }}
          >
            <div style={{ textAlign: "center", width: "250px" }}>
              <p style={{ fontWeight: 700, marginBottom: 8 }}>ຜູ້ອະນຸມັດ</p>
              <div
                style={{
                  height: "80px",
                  position: "relative",
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                }}
              />
              <p style={{ fontWeight: 700 }}>{officerName}</p>
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: "1rem",
            position: "relative",
            zIndex: 10,
          }}
        >
          <div
            style={{
              fontSize: "0.85em",
              marginTop: "auto",
              display: "flex",
              gap: 4,
            }}
          >
            <p
              style={{
                fontWeight: 700,
                textDecoration: "underline",
                marginBottom: 2,
                marginLeft: 24,
              }}
            >
              ໝາຍເຫດ:
            </p>
            <p>
              ຖ້າບໍ່ເຫັນໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ ຫຼື ຂໍ້ມູນບໍ່ກົງກັນກັບລະບົບ
              ແມ່ນບໍ່ໃຫ້ເຄື່ອນຍ້າຍເດັດຂາດ.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

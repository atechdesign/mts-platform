import CertificateFundraising from "@admin/components/certificate/concession-project/Fundraising";
import CertificateConcession from "@admin/components/certificate/concession-project/Concession";
import CertificateCert from "@admin/components/certificate/concession-project/Certificate";
import IssueCertificate from "@admin/components/certificate/IssueCertificate";
import TransferCertificate from "@admin/components/certificate/transfer/TransferCertificate";
import { handlePrintByElementId } from "@admin/lib/printUtils";

export default function DemoCertificate() {
  const samplePermit = {
    id: "MR-2024-001",
    company: "ບໍລິສັດ ເອເຊຍ ໂປແຕຊ ສຳພັນ ຈຳກັດ",
    companyEn: "Asia Potash Company Limited",
    mineral: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron Ore",
    qty: "20.000",
    qtyUnit: "ໂຕນ",
    plate: "ກກ 2345",
    origin: "ປາກບໍ່",
    destination: "ດ່ານສົ່ງອອກ / ສປ ຈີນ",
    driver: "ທ້າວ ສົມພອນ",
    driverLicense: "DL-2024-0088",
    concession: "ໂຄງການຂຸດຄົ້ນທົດລອງ",
    quotaRef: "0575/ພບ.ກຄບ6",
    requestDate: "2024-02-13",
    permitDate: "2024-02-20",
    approvedBy: "ຫົວໜ້າກົມ",
    movementCertNumber: "08420/24-MTS-SPD/MOV",
  };

  return (
    <div className="mx-auto mt-[80px] space-y-10">
      <div
        className="bg-white dark:bg-[#1a1d2e] border mx-auto"
        style={{ width: "210mm", minHeight: "297mm" }}
      >
        <button
          onClick={() => handlePrintByElementId("concession-pdf")}
          className="bg-blue-500 text-white px-4 py-2 rounded"
        >
          Print Obligation Certificate
        </button>
        <div id="concession-pdf">
          <CertificateConcession />
        </div>
      </div>
      <div
        className="bg-white dark:bg-[#1a1d2e] border mx-auto"
        style={{ width: "210mm", minHeight: "297mm" }}
      >
        <button
          onClick={() => handlePrintByElementId("cert-pdf")}
          className="bg-blue-500 text-white px-4 py-2 rounded"
        >
          Print Obligation Certificate
        </button>
        <div id="cert-pdf">
          <CertificateCert />
        </div>
      </div>
      <div
        className="bg-white dark:bg-[#1a1d2e] border mx-auto"
        style={{ width: "210mm", minHeight: "297mm" }}
      >
        <button
          onClick={() => handlePrintByElementId("fundraising-pdf")}
          className="bg-blue-500 text-white px-4 py-2 rounded"
        >
          Print Obligation Certificate
        </button>
        <div id="fundraising-pdf">
          <CertificateFundraising />
        </div>
      </div>

      {/* <div>
        <button
          onClick={() => handlePrintByElementId("obligation-pdf")}
          className="bg-blue-500 text-white px-4 py-2 rounded"
        >
          Print Obligation Certificate
        </button>
        <div id="obligation-pdf">
          <IssueCertificate calc={{}} zoom={100} />
        </div>
      </div>
      <button
        onClick={() => handlePrintByElementId("transfer-certificate")}
        className="bg-blue-500 text-white px-4 py-2 rounded"
      >
        Print Transfer Certificate
      </button>
      <div className="bg-white dark:bg-[#1a1d2e] border mx-auto">
        <div id="transfer-certificate">
          <TransferCertificate permit={samplePermit} />
        </div>
      </div> */}
    </div>
  );
}

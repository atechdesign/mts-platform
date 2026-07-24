"use client";

import { GetEnterpriseRecordResult } from "@/shared/types/verifyBusiness";
import { Chip } from "@mui/material";

interface DetailCompany {
  companyInfo: GetEnterpriseRecordResult | null;
}

const text = (field?: { _text?: string } | null): string =>
  String(field?._text ?? "").trim();

function formatEnterpriseAddress(companyInfo: GetEnterpriseRecordResult | null) {
  const location = companyInfo?.publicEnterpriseRecord?.enterpriseLocation;
  const street = text(location?.street);
  const village = text(location?.villageNameLao);
  const district = text(location?.districtNameLao);
  const province = text(location?.provinceNameLao);
  const parts = [
    village ? `ບ້ານ ${village}` : "",
    district ? `ເມືອງ ${district}` : "",
    province ? `ແຂວງ ${province}` : "",
  ].filter(Boolean);

  return parts.join(", ") || street || "-";
}

export default function TableDetailCpn(props: Readonly<DetailCompany>) {
  const { companyInfo } = props;
  const address = formatEnterpriseAddress(companyInfo);
  return (
    <div>
      <div className="mt-4 lg:p-5 border rounded-[12px] bg-white">
        <table className=" hidden lg:table">
          <thead style={{ borderRadius: "12px 12px 0 0 !important" }}>
            <tr>
              <th>
                ເລກທະບຽນວິສາຫະກິດ <br />
                Enterprise Number
              </th>
              <th>
                ຊື່ບໍລິສັດ <br />
                Company Name
              </th>
              <th>
                ຜູ້ລົງທະບຽນ <br />
                Registered By
              </th>
              <th>
                ວັນທີລົງທະບຽນວິສາຫະກິດ <br />
                Registered Date
              </th>
              <th>
                ສະຖານະຂອງບໍລິສັດ <br /> Status
              </th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ backgroundColor: "#4f46e51a" }}>
              <td>
                {companyInfo?.publicEnterpriseRecord?.enterpriseId?._text ??
                  "-"}
              </td>
              <td className="font-bold">
                <span className="inline-block mb-1">
                  {companyInfo?.publicEnterpriseRecord?.enterpriseNameLao
                    ?._text ?? "-"}
                </span>
                <br />
                {companyInfo?.publicEnterpriseRecord?.enterpriseNameEnglish
                  ?._text ?? "-"}
              </td>
              <td>
                {companyInfo?.publicEnterpriseRecord?.representativeGender
                  ?._text === "M"
                  ? "ທ່ານ "
                  : "ນາງ "}
                {companyInfo?.publicEnterpriseRecord?.representativeName
                  ?._text ?? "-"}
              </td>
              <td>
                {companyInfo?.publicEnterpriseRecord?.registrationDate?._text ||
                  "-"}
              </td>
              <td>
                <Chip
                  className={`${
                    companyInfo?.serviceResults?.statusDescription?._text ===
                    "Success"
                      ? "!bg-[#F7FFFA] !text-success"
                      : "!bg-gray-300 !text-gray-600"
                  }`}
                  label={
                    companyInfo?.serviceResults?.statusDescription?._text ===
                    "Success"
                      ? "ດຳເນີນທຸລະກິດຢູ່"
                      : "ຢຸດການດຳເນີນທຸລະກິດ"
                  }
                />
              </td>
            </tr>
            <tr>
              <td colSpan={2}>
                <span className="color-td mb-1 inline-block">
                  ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ (Tax Information Number)
                </span>
                <br />
                <span className="font-bold">
                  {companyInfo?.publicEnterpriseRecord?.investors
                    ?.InvestorRecord?.cardNumber?._text || "-"}
                </span>
              </td>
              <td colSpan={2}>
                <span className="color-td mb-1 inline-block">
                  ວັນທີລົງທະບຽນຜູ້ເສຍອາກອນ (Tax Registration Date)
                </span>
                <br />
                <span className="font-bold">
                  {companyInfo?.publicEnterpriseRecord?.taxRecord
                    ?.lastUpdateDate?._text || "-"}
                </span>
              </td>
            </tr>
            <tr>
              <td colSpan={2}>
                <span className="color-td mb-1 inline-block">
                  ສະຖານະຜູ້ເສຍອາກອນ (Tax Status)
                </span>
                <br />
                <span className="font-bold">
                  {
                    companyInfo?.publicEnterpriseRecord?.taxRecord?.taxStatus
                      ?._text
                  }
                </span>
              </td>
              <td colSpan={2}>
                <span className="color-td mb-1 inline-block">
                  ສະຖານະອາກອນມູນຄ່າເພີ່ມ (VAT Status)
                </span>
                <br />
                <span className="font-bold">
                  <Chip
                    className="!bg-[#F7FFFA] !text-success"
                    label={
                      companyInfo?.publicEnterpriseRecord?.taxRecord?.vatStatus
                        ?._text || "-"
                    }
                  />
                </span>
              </td>
            </tr>
            <tr>
              <td colSpan={4}>
                <span className="color-td mb-1 inline-block">
                  ທີ່ຕັ້ງສຳນັກງານ (Adress)
                </span>{" "}
                <br />
                <span className="font-bold">
                  {address}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden p-4 gap-4">
          <div>
            <div className="p-3 bg-[#DEDDFF] rounded-lg">
              <h6 className="text-sm">
                ເລກທະບຽນວິສາຫະກິດ <br /> Enterprise Number
              </h6>
            </div>

            <p className="p-3 font-bold">
              {companyInfo?.publicEnterpriseRecord?.enterpriseId?._text ?? "-"}
            </p>
          </div>
          <div>
            <div className="p-3 bg-[#DEDDFF] rounded-lg">
              <h6 className="text-sm">
                ຊື່ບໍລິສັດ <br />
                Company Name
              </h6>
            </div>
            <p className="p-3 font-bold">
              <span className="inline-block mb-1 font-bold">
                {companyInfo?.publicEnterpriseRecord?.enterpriseNameLao
                  ?._text ?? "-"}
              </span>
              <br />
              {companyInfo?.publicEnterpriseRecord?.enterpriseNameEnglish
                ?._text ?? "-"}
            </p>
          </div>
          <div>
            <div className="p-3 bg-[#DEDDFF] rounded-lg">
              <h6 className="text-sm">
                ຜູ້ລົງທະບຽນ <br />
                Registered By
              </h6>
            </div>

            <p className="p-3 font-bold">
              {companyInfo?.publicEnterpriseRecord?.representativeGender
                ?._text === "M"
                ? "ທ່ານ "
                : "ນາງ "}
              {companyInfo?.publicEnterpriseRecord?.representativeName?._text ??
                "-"}
            </p>
          </div>
          <div>
            <div className="p-3 bg-[#DEDDFF] rounded-lg">
              <h6 className="text-sm">
                ວັນທີລົງທະບຽນວິສາຫະກິດ <br />
                Registered Date
              </h6>
            </div>

            <p className="p-3 font-bold">
              {companyInfo?.publicEnterpriseRecord?.registrationDate?._text ||
                "-"}
            </p>
          </div>
          <div>
            <div className="p-3 bg-[#DEDDFF] rounded-lg">
              <h6 className="text-sm">
                ສະຖານະຂອງບໍລິສັດ <br /> Status
              </h6>
            </div>
            <div className="p-3">
              <Chip
                className={`!font-bold ${
                  companyInfo?.serviceResults?.statusDescription?._text ===
                  "Success"
                    ? "!bg-[#F7FFFA] !text-success"
                    : "!bg-gray-300 !text-gray-600"
                }`}
                label={
                  companyInfo?.serviceResults?.statusDescription?._text ===
                  "Success"
                    ? "ດຳເນີນທຸລະກິດຢູ່"
                    : "ຢຸດການດຳເນີນທຸລະກິດ"
                }
              />
            </div>
          </div>
          <div>
            <div className="p-3 bg-[#DEDDFF] rounded-lg">
              <h6 className="text-sm">
                ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ <br /> (Tax Information Number)
              </h6>
            </div>
            <p className="p-3 font-bold">
              {companyInfo?.publicEnterpriseRecord?.investors?.InvestorRecord
                ?.cardNumber?._text || "-"}
            </p>
          </div>
          <div>
            <div className="p-3 bg-[#DEDDFF] rounded-lg">
              <h6 className="text-sm">
                ວັນທີລົງທະບຽນຜູ້ເສຍອາກອນ <br /> (Tax Registration Date)
              </h6>
            </div>
            <p className="p-3 font-bold">
              {companyInfo?.publicEnterpriseRecord?.taxRecord?.lastUpdateDate
                ?._text || "-"}
            </p>
          </div>

          <div>
            <div className="p-3 bg-[#DEDDFF] rounded-lg">
              <h6 className="text-sm">
                ສະຖານະຜູ້ເສຍອາກອນ <br /> (Tax Status)
              </h6>
            </div>
            <p className="p-3 font-bold">
              {companyInfo?.publicEnterpriseRecord?.taxRecord?.taxStatus?._text}
            </p>
          </div>

          <div>
            <div className="p-3 bg-[#DEDDFF] rounded-lg">
              <h6 className="text-sm">
                {" "}
                ສະຖານະອາກອນມູນຄ່າເພີ່ມ <br /> (VAT Status)
              </h6>
            </div>
            <div className="p-3">
              <Chip
                className="!bg-[#F7FFFA] !text-success !font-bold"
                label={
                  companyInfo?.publicEnterpriseRecord?.taxRecord?.vatStatus
                    ?._text || "-"
                }
              />
            </div>
          </div>
          <div>
            <div className="p-3 bg-[#DEDDFF] rounded-lg">
              <h6 className="text-sm">
                ທີ່ຕັ້ງສຳນັກງານ <br /> (Adress)
              </h6>
            </div>
            <p className="p-3 font-bold">
              {address}
            </p>
          </div>
        </div>
      </div>
      <style>{`
        table {
          border-collapse: collapse;
          width: 100%;
          border-radius: 12px !important;
        }
        table thead tr th:first-child {
          border-top-left-radius: 12px;
        }

        table thead tr th:last-child {
          border-top-right-radius: 12px;
        }
        table tbody tr td:first-child {
          border-bottom-left-radius: 12px;
        }

        table tbody tr td:last-child {
          border-bottom-right-radius: 12px;
        }
        thead {
          background: #d8d1ff !important;
        }
        th,
        td {
          text-align: start;
          padding: 16px;
          font-size: 12px;
          color: #0c0d0f;
        }
        td {
          font-size: 14px;
        }
        .color-td {
          color: #6d6e75;
        }
      `}</style>
    </div>
  );
}

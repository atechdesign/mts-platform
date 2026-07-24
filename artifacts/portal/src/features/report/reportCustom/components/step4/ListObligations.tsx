"use client";

import DelIcon from "@/assets/icons/delIcon";
import EditIcon from "@/assets/icons/report/editIcon";
import { getBgCurrency } from "@/shared/hooks/global";
import { Chip, IconButton } from "@mui/material";
import { ObligationsData } from "../../types/obligationsTypes";
import dayjs from "dayjs";
import { LocationOnRounded } from "@mui/icons-material";

interface ListObligationsProps {
  data: ObligationsData[];
  onDelete: (id: string) => void;
  onEdit: (obligation: ObligationsData) => void;
  isAction?: boolean;
}

export default function ListObligations({
  data,
  onDelete,
  onEdit,
  isAction,
}: Readonly<ListObligationsProps>) {
  const listTh: string[] = [
    "ມູນຄ່າ (ກີບ)",
    "ມູນຄ່າ (ບາດ)",
    "ມູນຄ່າ (ໂດລາ)",
    "ເລກທີໃບບິນ",
    "ລົງວັນທີ",
    "ຂໍ້ມູນ",
    "ໝາຍເຫດ",
  ];

  // Calculate totals
  const totals = data.reduce(
    (acc, item) => ({
      valueLAK: acc.valueLAK + Number(item.valueLAK || 0),
      valueTHB: acc.valueTHB + Number(item.valueTHB || 0),
      valueUSD: acc.valueUSD + Number(item.valueUSD || 0),
    }),
    {
      valueLAK: 0,
      valueTHB: 0,
      valueUSD: 0,
    }
  );

  return (
    <div>
      {/* Mobile Card View */}
      <div className="block md:hidden space-y-3">
        {data.length === 0 ? (
          <div className="text-center py-8 text-gray-500 border border-[#DEDDFF] rounded-xl">
            ບໍ່ມີຂໍ້ມູນ
          </div>
        ) : (
          <>
            {data.map((item, index) => (
              <div
                key={item.id}
                className="border border-[#DEDDFF] rounded-xl p-4 bg-white"
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <h3 className="font-bold text-sm mb-1">
                      <span className="text-sm font-bold text-gray-500">
                        #{index + 1}
                      </span>{" "}
                      {item.description}
                    </h3>
                    <p className="text-sm text-gray-500 font-medium">
                      <LocationOnRounded className="text-red-500 !text-lg md:!text-auto" />{" "}
                      {item.location || "-"}
                    </p>
                  </div>
                  {!isAction && (
                    <div className="flex gap-2">
                      <IconButton
                        size="small"
                        className="!h-8 !w-8 !rounded-lg !p-0"
                        onClick={() => onEdit(item)}
                      >
                        <div className="h-8 w-8 border-[#DEDDFF] border text-primary rounded-lg flex items-center justify-center">
                          <EditIcon className="!text-sm" />
                        </div>
                      </IconButton>
                      <IconButton
                        size="small"
                        className="!h-8 !w-8 !rounded-lg !p-0"
                        onClick={() => onDelete(item.id)}
                      >
                        <div className="h-8 w-8 border-[#FFECEC] border text-red-500 rounded-lg flex items-center justify-center">
                          <DelIcon />
                        </div>
                      </IconButton>
                    </div>
                  )}
                </div>

                {/* Performed Section */}
                <div className="bg-[#EEFFF5] rounded-lg p-3 mb-2">
                  <p className="text-xs font-bold text-[#00C853] mb-3">
                    ປະຕິບັດພັນທະໃນເດືອນ
                  </p>
                  <div className="grid grid-cols-2 gap-4 text-xs mb-2">
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="LAK"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("LAK")}`}
                      />
                      <span className="font-bold">
                        {Number(item.valueLAK).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="THB"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("THB")}`}
                      />
                      <span className="font-bold">
                        {Number(item.valueTHB).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="USD"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("USD")}`}
                      />
                      <span className="font-bold">
                        {Number(item.valueUSD).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs border-t border-[#00C853]/20 pt-2">
                    <div>
                      <span className="text-gray-500">ເລກທີໃບບິນ:</span>{" "}
                      <span className="font-bold">
                        {item.invoiceNumber || "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500">ລົງວັນທີ:</span>{" "}
                      <span className="font-bold">
                        {item.invoiceDate
                          ? dayjs(item.invoiceDate).format("DD/MM/YYYY")
                          : "-"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Not Performed Section */}
                <div className="bg-[#FFF5F5] rounded-lg p-3">
                  <p className="text-xs font-bold text-red-500 mb-2">
                    ບໍ່ໄດ້ປະຕິບັດພັນທະໃນເດືອນ
                  </p>
                  <div className="grid grid-cols-1 gap-2 text-xs">
                    <div>
                      <span className="text-gray-500">ຂໍ້ມູນ:</span>{" "}
                      <span className="font-bold">
                        {item.notPerformedInfo || "-"}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500">ໝາຍເຫດ:</span>{" "}
                      <span className="font-bold">{item.note || "-"}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {/* Totals Card */}
            <div className="border-2 border-primary rounded-xl p-4 bg-[#F1F0FF]">
              <h4 className="font-bold text-sm text-primary mb-3">
                ລວມທັງໝົດການປະຕິບັດພັນທະໃນເດືອນ
              </h4>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="flex items-center gap-1">
                  <Chip
                    size="small"
                    label="LAK"
                    className={`!rounded-md !text-xs !h-5 ${getBgCurrency("LAK")}`}
                  />
                  <span className="font-bold">
                    {totals.valueLAK.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Chip
                    size="small"
                    label="THB"
                    className={`!rounded-md !text-xs !h-5 ${getBgCurrency("THB")}`}
                  />
                  <span className="font-bold">
                    {totals.valueTHB.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Chip
                    size="small"
                    label="USD"
                    className={`!rounded-md !text-xs !h-5 ${getBgCurrency("USD")}`}
                  />
                  <span className="font-bold">
                    {totals.valueUSD.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Desktop Table View */}
      <div className="style-table style-table-v2 hidden md:block">
        <table>
          <thead>
            <tr>
              <th
                rowSpan={2}
                className="sticky-col-1 min-w-[60px] w-[60px] !p-0"
              >
                ລ/ດ
              </th>
              <th rowSpan={2} className="sticky-col-2 min-w-[200px] w-[200px]">
                ລາຍລະອຽດຂອງພັນທະ
              </th>
              <th
                rowSpan={2}
                className="sticky-col-3-v2 min-w-[140px] w-[140px]"
              >
                ສະຖານທີ່ມອບ
              </th>
              <th colSpan={5}>ປະຕິບັດພັນທະໃນເດືອນ</th>
              <th colSpan={2}>ບໍ່ໄດ້ປະຕິບັດພັນທະໃນເດືອນ</th>
              <th rowSpan={2} className="sticky-col-last w-[120px]">
                ຈັດການ
              </th>
            </tr>
            <tr>
              {listTh.map((item, index) => (
                <th key={item + index}>{item}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? (
              <tr>
                <td colSpan={12} className="text-center py-8 text-gray-500">
                  ບໍ່ມີຂໍ້ມູນ
                </td>
              </tr>
            ) : (
              <>
                {data.map((item, index) => (
                  <tr key={item.id}>
                    <td className="sticky-col-td-1 text-center">{index + 1}</td>
                    <td className="sticky-col-td-2">{item.description}</td>
                    <td className="sticky-col-td-3-v2 text-center">
                      {item.location}
                    </td>

                    <td>
                      <div className="flex justify-end items-center gap-2">
                        <Chip
                          size="small"
                          label="LAK"
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency("LAK")}`}
                        />{" "}
                        {Number(item.valueLAK).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-end items-center gap-2">
                        <Chip
                          size="small"
                          label="THB"
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency("THB")}`}
                        />{" "}
                        {Number(item.valueTHB).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-end items-center gap-2">
                        <Chip
                          size="small"
                          label="USD"
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency("USD")}`}
                        />{" "}
                        {Number(item.valueUSD).toLocaleString()}
                      </div>
                    </td>
                    <td className="text-start">{item.invoiceNumber}</td>
                    <td className="text-end">
                      {item.invoiceDate
                        ? dayjs(item.invoiceDate).format("DD/MM/YYYY")
                        : "-"}
                    </td>
                    <td className="text-start">{item.notPerformedInfo}</td>
                    <td className="text-start">{item.note}</td>
                    <td className="sticky-col-td-last">
                      {!isAction && (
                        <div className="flex justify-center items-center gap-2">
                          <IconButton
                            size="small"
                            className="!h-10 !w-10 !rounded-lg !p-0"
                            onClick={() => onEdit(item)}
                          >
                            <div className="h-10 w-10 border-[#DEDDFF] border text-primary rounded-lg flex items-center justify-center cursor-pointer">
                              <EditIcon className="mt-1 ml-1" />
                            </div>
                          </IconButton>
                          <IconButton
                            size="small"
                            className="!h-10 !w-10 !rounded-lg !p-0"
                            onClick={() => onDelete(item.id)}
                          >
                            <div className="h-10 w-10 border-[#FFECEC] border text-red-500 rounded-lg flex items-center justify-center cursor-pointer">
                              <DelIcon />
                            </div>
                          </IconButton>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {/* Total Row */}
                <tr>
                  <td colSpan={3} className="text-right sticky-col-total">
                    ລວມທັງໝົດການປະຕິບັດພັນທະໃນເດືອນ
                  </td>
                  <td>
                    <div className="flex justify-end items-center gap-2">
                      <Chip
                        size="small"
                        label="LAK"
                        color="primary"
                        className={`!rounded-md !font-bold ${getBgCurrency("LAK")}`}
                      />{" "}
                      {totals.valueLAK.toLocaleString()}
                    </div>
                  </td>
                  <td>
                    <div className="flex justify-end items-center gap-2">
                      <Chip
                        size="small"
                        label="THB"
                        color="primary"
                        className={`!rounded-md !font-bold ${getBgCurrency("THB")}`}
                      />{" "}
                      {totals.valueTHB.toLocaleString()}
                    </div>
                  </td>
                  <td>
                    <div className="flex justify-end items-center gap-2">
                      <Chip
                        size="small"
                        label="USD"
                        color="primary"
                        className={`!rounded-md !font-bold ${getBgCurrency("USD")}`}
                      />{" "}
                      {totals.valueUSD.toLocaleString()}
                    </div>
                  </td>
                  <td colSpan={4}></td>
                  <td className="sticky-col-last"></td>
                </tr>
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

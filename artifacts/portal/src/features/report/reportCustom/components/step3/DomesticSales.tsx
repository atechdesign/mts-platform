"use client";

import DelIcon from "@/assets/icons/delIcon";
import EditIcon from "@/assets/icons/report/editIcon";
import { getBgCurrency } from "@/shared/hooks/global";
import { Chip, IconButton } from "@mui/material";
import { SaleExportData } from "../../types/saleExportTypes";

interface TableSaleExportProps {
  data: SaleExportData[];
  onDelete: (id: string) => void;
  onEdit: (mineral: SaleExportData) => void;
  isAction?: boolean;
}

export default function TableSaleExport({
  data,
  onDelete,
  onEdit,
  isAction,
}: Readonly<TableSaleExportProps>) {
  const listTh: string[] = [
    "ຈຳນວນ",
    "ມູນຄ່າ (ກີບ)",
    "ມູນຄ່າ (ບາດ)",
    "ມູນຄ່າ (ໂດລາ)",
    "ຈຳນວນ",
    "ມູນຄ່າ (ກີບ)",
    "ມູນຄ່າ (ບາດ)",
    "ມູນຄ່າ (ໂດລາ)",
    "ຈຳນວນ",
    "ມູນຄ່າ (ກີບ)",
    "ມູນຄ່າ (ບາດ)",
    "ມູນຄ່າ (ໂດລາ)",
  ];

  // Calculate totals
  const totals = data.reduce(
    (acc, item) => ({
      planQuantity: acc.planQuantity + Number(item.planQuantity || 0),
      planValueLAK: acc.planValueLAK + Number(item.planValueLAK || 0),
      planValueTHB: acc.planValueTHB + Number(item.planValueTHB || 0),
      planValueUSD: acc.planValueUSD + Number(item.planValueUSD || 0),
      actualQuantity: acc.actualQuantity + Number(item.actualQuantity || 0),
      actualValueLAK: acc.actualValueLAK + Number(item.actualValueLAK || 0),
      actualValueTHB: acc.actualValueTHB + Number(item.actualValueTHB || 0),
      actualValueUSD: acc.actualValueUSD + Number(item.actualValueUSD || 0),
      compareQuantity: acc.compareQuantity + Number(item.compareQuantity || 0),
      compareValueLAK: acc.compareValueLAK + Number(item.compareValueLAK || 0),
      compareValueTHB: acc.compareValueTHB + Number(item.compareValueTHB || 0),
      compareValueUSD: acc.compareValueUSD + Number(item.compareValueUSD || 0),
    }),
    {
      planQuantity: 0,
      planValueLAK: 0,
      planValueTHB: 0,
      planValueUSD: 0,
      actualQuantity: 0,
      actualValueLAK: 0,
      actualValueTHB: 0,
      actualValueUSD: 0,
      compareQuantity: 0,
      compareValueLAK: 0,
      compareValueTHB: 0,
      compareValueUSD: 0,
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
                  <div>
                    <h3 className="font-bold text-sm mb-1">
                      <span className="text-sm font-bold text-gray-500">
                        #{index + 1}
                      </span>{" "}
                      {item.mineralType}
                    </h3>
                    <p className="text-sm text-gray-500 font-medium">
                      ຫົວໜ່ວຍ: {item.unit || "N/A"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {!isAction && (
                      <>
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
                      </>
                    )}
                  </div>
                </div>

                {/* Additional Info */}
                <div className="bg-gray-50 rounded-lg p-3 mb-2 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-gray-400">ທະວີບ:</span>{" "}
                      <span className="font-bold">{item.continent || "-"}</span>
                    </div>
                    <div>
                      <span className="text-gray-400">ປະເທດ:</span>{" "}
                      <span className="font-bold">{item.country || "-"}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-gray-400">
                        ຈຳນວນແຮ່ທາດທີ່ຄ້າງສາງ:
                      </span>{" "}
                      <span className="font-bold">
                        {item.mineralStock || "-"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Plan Section */}
                <div className="bg-[#F1F0FF] rounded-lg p-3 mb-2">
                  <p className="text-xs font-bold text-primary mb-2">
                    ແຜນການສົ່ງອອກ
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-gray-500">ຈຳນວນ:</span>{" "}
                      <span className="font-medium">
                        {Number(item.planQuantity).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="LAK"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("LAK")}`}
                      />
                      <span className="font-medium">
                        {Number(item.planValueLAK).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="THB"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("THB")}`}
                      />
                      <span className="font-medium">
                        {Number(item.planValueTHB).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="USD"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("USD")}`}
                      />
                      <span className="font-medium">
                        {Number(item.planValueUSD).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actual Section */}
                <div className="bg-[#EEFFF5] rounded-lg p-3 mb-2">
                  <p className="text-xs font-bold text-[#00C853] mb-2">
                    ຈຳນວນສົ່ງອອກຕົວຈິງ
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-gray-500">ຈຳນວນ:</span>{" "}
                      <span className="font-medium">
                        {Number(item.actualQuantity).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="LAK"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("LAK")}`}
                      />
                      <span className="font-medium">
                        {Number(item.actualValueLAK).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="THB"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("THB")}`}
                      />
                      <span className="font-medium">
                        {Number(item.actualValueTHB).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="USD"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("USD")}`}
                      />
                      <span className="font-medium">
                        {Number(item.actualValueUSD).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Compare Section */}
                <div className="bg-[#FFFAF1] rounded-lg p-3">
                  <p className="text-xs font-bold text-[#FF9900] mb-2">
                    ປຽບແພດແຜນສົ່ງອອກ
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-gray-500">ຈຳນວນ:</span>{" "}
                      <span className="font-medium">
                        {Number(item.compareQuantity).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="LAK"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("LAK")}`}
                      />
                      <span className="font-medium">
                        {Number(item.compareValueLAK).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="THB"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("THB")}`}
                      />
                      <span className="font-medium">
                        {Number(item.compareValueTHB).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="USD"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("USD")}`}
                      />
                      <span className="font-medium">
                        {Number(item.compareValueUSD).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {/* Totals Card */}
            <div className="border-2 border-primary rounded-xl p-4 bg-[#F1F0FF]">
              <h4 className="font-bold text-sm text-primary mb-3">ລວມທັງໝົດ</h4>
              <div className="space-y-2">
                <div className="bg-white rounded-lg p-3">
                  <p className="text-xs font-bold text-primary mb-2">
                    ແຜນການສົ່ງອອກ
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-gray-500">ຈຳນວນ:</span>{" "}
                      <span className="font-bold">
                        {totals.planQuantity.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="LAK"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("LAK")}`}
                      />
                      <span className="font-bold">
                        {totals.planValueLAK.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="THB"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("THB")}`}
                      />
                      <span className="font-bold">
                        {totals.planValueTHB.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="USD"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("USD")}`}
                      />
                      <span className="font-bold">
                        {totals.planValueUSD.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-lg p-3">
                  <p className="text-xs font-bold text-[#00C853] mb-2">
                    ຈຳນວນສົ່ງອອກຕົວຈິງ
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-gray-500">ຈຳນວນ:</span>{" "}
                      <span className="font-bold">
                        {totals.actualQuantity.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="LAK"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("LAK")}`}
                      />
                      <span className="font-bold">
                        {totals.actualValueLAK.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="THB"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("THB")}`}
                      />
                      <span className="font-bold">
                        {totals.actualValueTHB.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="USD"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("USD")}`}
                      />
                      <span className="font-bold">
                        {totals.actualValueUSD.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-lg p-3">
                  <p className="text-xs font-bold text-[#FF9900] mb-2">
                    ປຽບແພດແຜນສົ່ງອອກ
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-gray-500">ຈຳນວນ:</span>{" "}
                      <span className="font-bold">
                        {totals.compareQuantity.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="LAK"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("LAK")}`}
                      />
                      <span className="font-bold">
                        {totals.compareValueLAK.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="THB"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("THB")}`}
                      />
                      <span className="font-bold">
                        {totals.compareValueTHB.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Chip
                        size="small"
                        label="USD"
                        className={`!rounded-md !text-xs !h-5 ${getBgCurrency("USD")}`}
                      />
                      <span className="font-bold">
                        {totals.compareValueUSD.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Desktop Table View */}
      <div className="style-table hidden md:block">
        <table>
          <thead>
            <tr>
              <th rowSpan={2} className="sticky-col-1 min-w-[60px] !p-0">
                ລ/ດ
              </th>
              <th rowSpan={2} className="sticky-col-2 min-w-[120px]">
                ຊະນິດແຮ່
              </th>
              <th rowSpan={2} className="sticky-col-3 min-w-[120px]">
                ຫົວໜ່ວຍ
              </th>
              <th colSpan={4}>ແຜນການສົ່ງອອກ</th>
              <th colSpan={4}>ຈຳນວນສົ່ງອອກຕົວຈິງ</th>
              <th colSpan={4}>ປຽບແພດແຜນສົ່ງອອກ</th>
              <th rowSpan={2}>ທະວີບທີສົ່ງອອກ</th>
              <th rowSpan={2}>ປະເທດທີ່ສົ່ງອອກ</th>
              <th rowSpan={2}>ຈຳນວນແຮ່ທາດທີ່ຄ້າງສາງ</th>
              <th rowSpan={2} className="sticky-col-last">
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
                <td colSpan={19} className="text-center py-8 text-gray-500">
                  ບໍ່ມີຂໍ້ມູນ
                </td>
              </tr>
            ) : (
              <>
                {data.map((item, index) => (
                  <tr key={item.id}>
                    <td className="sticky-col-td-1 text-center">{index + 1}</td>
                    <td className="sticky-col-td-2 ">{item.mineralType}</td>
                    <td className="sticky-col-td-3 text-center">
                      {item.unit || "N/A"}
                    </td>
                    <td className="w-[80px] text-center">
                      {Number(item.planQuantity).toLocaleString()}
                    </td>
                    <td>
                      <div className="flex justify-center items-center gap-2">
                        <Chip
                          size="small"
                          label="LAK"
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency("LAK")}`}
                        />{" "}
                        {Number(item.planValueLAK).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-center items-center gap-2">
                        <Chip
                          size="small"
                          label="THB"
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency("THB")}`}
                        />{" "}
                        {Number(item.planValueTHB).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-center items-center gap-2">
                        <Chip
                          size="small"
                          label="USD"
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency("USD")}`}
                        />{" "}
                        {Number(item.planValueUSD).toLocaleString()}
                      </div>
                    </td>
                    <td className="w-[80px] text-center">
                      {Number(item.actualQuantity).toLocaleString()}
                    </td>
                    <td>
                      <div className="flex justify-center items-center gap-2">
                        <Chip
                          size="small"
                          label="LAK"
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency("LAK")}`}
                        />{" "}
                        {Number(item.actualValueLAK).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-center items-center gap-2">
                        <Chip
                          size="small"
                          label="THB"
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency("THB")}`}
                        />{" "}
                        {Number(item.actualValueTHB).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-center items-center gap-2">
                        <Chip
                          size="small"
                          label="USD"
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency("USD")}`}
                        />{" "}
                        {Number(item.actualValueUSD).toLocaleString()}
                      </div>
                    </td>
                    <td className="w-[80px] text-center">
                      {Number(item.compareQuantity).toLocaleString()}
                    </td>
                    <td>
                      <div className="flex justify-center items-center gap-2">
                        <Chip
                          size="small"
                          label="LAK"
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency("LAK")}`}
                        />{" "}
                        {Number(item.compareValueLAK).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-center items-center gap-2">
                        <Chip
                          size="small"
                          label="THB"
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency("THB")}`}
                        />{" "}
                        {Number(item.compareValueTHB).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-center items-center gap-2">
                        <Chip
                          size="small"
                          label="USD"
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency("USD")}`}
                        />{" "}
                        {Number(item.compareValueUSD).toLocaleString()}
                      </div>
                    </td>
                    <td className="text-center">{item?.continent}</td>
                    <td className="text-end">{item?.country}</td>
                    <td className="text-end">{item?.mineralStock}</td>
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
                    ລວມທັງໝົດ
                  </td>
                  <td className="w-[80px] text-center">
                    {totals.planQuantity.toLocaleString()}
                  </td>
                  <td>
                    <div className="flex justify-center items-center gap-2">
                      <Chip
                        size="small"
                        label="LAK"
                        color="primary"
                        className={`!rounded-md !font-bold ${getBgCurrency("LAK")}`}
                      />{" "}
                      {totals.planValueLAK.toLocaleString()}
                    </div>
                  </td>
                  <td>
                    <div className="flex justify-center items-center gap-2">
                      <Chip
                        size="small"
                        label="THB"
                        color="primary"
                        className={`!rounded-md !font-bold ${getBgCurrency("THB")}`}
                      />{" "}
                      {totals.planValueTHB.toLocaleString()}
                    </div>
                  </td>
                  <td>
                    <div className="flex justify-center items-center gap-2">
                      <Chip
                        size="small"
                        label="USD"
                        color="primary"
                        className={`!rounded-md !font-bold ${getBgCurrency("USD")}`}
                      />{" "}
                      {totals.planValueUSD.toLocaleString()}
                    </div>
                  </td>
                  <td className="w-[80px] text-center">
                    {totals.actualQuantity.toLocaleString()}
                  </td>
                  <td>
                    <div className="flex justify-center items-center gap-2">
                      <Chip
                        size="small"
                        label="LAK"
                        color="primary"
                        className={`!rounded-md !font-bold ${getBgCurrency("LAK")}`}
                      />{" "}
                      {totals.actualValueLAK.toLocaleString()}
                    </div>
                  </td>
                  <td>
                    <div className="flex justify-center items-center gap-2">
                      <Chip
                        size="small"
                        label="THB"
                        color="primary"
                        className={`!rounded-md !font-bold ${getBgCurrency("THB")}`}
                      />{" "}
                      {totals.actualValueTHB.toLocaleString()}
                    </div>
                  </td>
                  <td>
                    <div className="flex justify-center items-center gap-2">
                      <Chip
                        size="small"
                        label="USD"
                        color="primary"
                        className={`!rounded-md !font-bold ${getBgCurrency("USD")}`}
                      />{" "}
                      {totals.actualValueUSD.toLocaleString()}
                    </div>
                  </td>
                  <td className="w-[80px] text-center">
                    {totals.compareQuantity.toLocaleString()}
                  </td>
                  <td>
                    <div className="flex justify-center items-center gap-2">
                      <Chip
                        size="small"
                        label="LAK"
                        color="primary"
                        className={`!rounded-md !font-bold ${getBgCurrency("LAK")}`}
                      />{" "}
                      {totals.compareValueLAK.toLocaleString()}
                    </div>
                  </td>
                  <td>
                    <div className="flex justify-center items-center gap-2">
                      <Chip
                        size="small"
                        label="THB"
                        color="primary"
                        className={`!rounded-md !font-bold ${getBgCurrency("THB")}`}
                      />{" "}
                      {totals.compareValueTHB.toLocaleString()}
                    </div>
                  </td>
                  <td>
                    <div className="flex justify-center items-center gap-2">
                      <Chip
                        size="small"
                        label="USD"
                        color="primary"
                        className={`!rounded-md !font-bold ${getBgCurrency("USD")}`}
                      />{" "}
                      {totals.compareValueUSD.toLocaleString()}
                    </div>
                  </td>
                  <td colSpan={3}></td>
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

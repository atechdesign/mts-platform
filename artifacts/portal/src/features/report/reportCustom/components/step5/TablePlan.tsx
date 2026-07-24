"use client";
import DelIcon from "@/assets/icons/delIcon";
import EditIcon from "@/assets/icons/report/editIcon";
import { getBgCurrency } from "@/shared/hooks/global";
import { Chip, IconButton } from "@mui/material";
import { PlanData } from "../../types/planTypes";
import { Female, Male } from "@mui/icons-material";

interface TablePlanProps {
  data: PlanData[];
  onDelete: (id: string) => void;
  onEdit: (plan: PlanData) => void;
  isAction?: boolean;
}

export default function TablePlan({
  data,
  onDelete,
  onEdit,
  isAction,
}: Readonly<TablePlanProps>) {
  // Calculate totals
  const totals = data.reduce(
    (acc, item) => ({
      laoLocalFemale:
        acc.laoLocalFemale + Number(item.laoStaff.localFemale || 0),
      laoLocalMale: acc.laoLocalMale + Number(item.laoStaff.localMale || 0),
      laoOtherFemale:
        acc.laoOtherFemale + Number(item.laoStaff.otherFemale || 0),
      laoOtherMale: acc.laoOtherMale + Number(item.laoStaff.otherMale || 0),
      foreignFemale: acc.foreignFemale + Number(item.foreignStaff.female || 0),
      foreignMale: acc.foreignMale + Number(item.foreignStaff.male || 0),
    }),
    {
      laoLocalFemale: 0,
      laoLocalMale: 0,
      laoOtherFemale: 0,
      laoOtherMale: 0,
      foreignFemale: 0,
      foreignMale: 0,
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
                      {item.name}
                    </h3>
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

                {/* Lao Staff Section */}
                <div className="bg-[#F1F0FF] rounded-lg p-3 mb-2">
                  <p className="text-xs font-bold text-primary mb-2">ຄົນລາວ</p>
                  <div className="grid grid-cols-2 gap-2 text-xs mb-2">
                    <div className="bg-white rounded p-2">
                      <p className="text-gray-500 text-[10px] font-bold mb-1">
                        ມາຈາກເມືອງ/ແຂວງທີ່ໂຄງການຂຶ້ນກັບ
                      </p>
                      <div className="flex justify-between">
                        <span>
                          <Female className="!text-lg md:!text-auto !text-fuchsia-500" />{" "}
                          {Number(item.laoStaff.localFemale).toLocaleString()}
                        </span>
                        <span>
                          <Male className="!text-lg md:!text-auto !text-blue-500" />{" "}
                          {Number(item.laoStaff.localMale).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="bg-white rounded p-2">
                      <p className="text-gray-500 text-[10px] font-bold mb-1">
                        ມາຈາກເມືອງ/ແຂວງອື່ນໆ
                      </p>
                      <div className="flex justify-between">
                        <span>
                          <Female className="!text-lg md:!text-auto !text-fuchsia-500" />{" "}
                          {Number(item.laoStaff.otherFemale).toLocaleString()}
                        </span>
                        <span>
                          <Male className="!text-lg md:!text-auto !text-blue-500" />{" "}
                          {Number(item.laoStaff.otherMale).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <p className="text-gray-500 text-[10px] font-bold mb-3 ">
                      ການຈ່າຍເງິນເດືອນ
                    </p>
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-gray-500">ຕ່ຳສຸດ:</span>
                        <div className="flex items-center gap-1 mt-1">
                          <Chip
                            size="small"
                            label={item.laoSalary.minSalary.currency}
                            className={`!rounded-md !text-[10px] !h-4 ${getBgCurrency(item.laoSalary.minSalary.currency)}`}
                          />
                          <span className="font-bold text-[11px]">
                            {Number(
                              item.laoSalary.minSalary.value
                            ).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <div>
                        <span className="text-gray-500">ສູງສຸດ:</span>
                        <div className="flex items-center gap-1 mt-1">
                          <Chip
                            size="small"
                            label={item.laoSalary.maxSalary.currency}
                            className={`!rounded-md !text-[10px] !h-4 ${getBgCurrency(item.laoSalary.maxSalary.currency)}`}
                          />
                          <span className="font-bold text-[11px]">
                            {Number(
                              item.laoSalary.maxSalary.value
                            ).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <div>
                        <span className="text-gray-500">ສະເລ່ຍ:</span>
                        <div className="flex items-center gap-1 mt-1">
                          <Chip
                            size="small"
                            label={item.laoSalary.avgSalary.currency}
                            className={`!rounded-md !text-[10px] !h-4 ${getBgCurrency(item.laoSalary.avgSalary.currency)}`}
                          />
                          <span className="font-bold text-[11px]">
                            {Number(
                              item.laoSalary.avgSalary.value
                            ).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Foreign Staff Section */}
                <div className="bg-[#FFFAF1] rounded-lg p-3">
                  <p className="text-xs font-bold text-[#FF9900] mb-2">
                    ຄົນຕ່າງປະເທດ
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs mb-2">
                    <div className="bg-white rounded p-2">
                      <p className="text-gray-500 text-[10px] font-bold mb-1">
                        ຈຳນວນ
                      </p>
                      <div className="flex justify-between">
                        <span>
                          <Female className="!text-lg md:!text-auto !text-fuchsia-500" />{" "}
                          {Number(item.foreignStaff.female).toLocaleString()}
                        </span>
                        <span>
                          <Male className="!text-lg md:!text-auto !text-blue-500" />{" "}
                          {Number(item.foreignStaff.male).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded p-2">
                    <p className="text-gray-500 text-[10px] font-bold mb-3">
                      ການຈ່າຍເງິນເດືອນ
                    </p>
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-gray-500 font-bold">ຕ່ຳສຸດ:</span>
                        <div className="flex items-center gap-1 mt-2">
                          <Chip
                            size="small"
                            label={item.foreignSalary.minSalary.currency}
                            className={`!rounded-md !text-[10px] !h-4 ${getBgCurrency(item.foreignSalary.minSalary.currency)}`}
                          />
                          <span className="font-bold text-[11px]">
                            {Number(
                              item.foreignSalary.minSalary.value
                            ).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <div>
                        <span className="text-gray-500 font-bold">ສູງສຸດ:</span>
                        <div className="flex items-center gap-1 mt-2">
                          <Chip
                            size="small"
                            label={item.foreignSalary.maxSalary.currency}
                            className={`!rounded-md !text-[10px] !h-4 ${getBgCurrency(item.foreignSalary.maxSalary.currency)}`}
                          />
                          <span className="font-bold text-[11px]">
                            {Number(
                              item.foreignSalary.maxSalary.value
                            ).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <div>
                        <span className="text-gray-500 font-bold">ສະເລ່ຍ:</span>
                        <div className="flex items-center gap-1 mt-2">
                          <Chip
                            size="small"
                            label={item.foreignSalary.avgSalary.currency}
                            className={`!rounded-md !text-[10px] !h-4 ${getBgCurrency(item.foreignSalary.avgSalary.currency)}`}
                          />
                          <span className="font-bold text-[11px]">
                            {Number(
                              item.foreignSalary.avgSalary.value
                            ).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {/* Totals Card */}
            <div className="border-2 border-primary rounded-xl p-4 bg-[#F1F0FF]">
              <h4 className="font-bold text-sm text-primary mb-3">ລວມທັງໝົດ</h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white rounded-lg p-3">
                  <p className="text-xs font-bold text-primary mb-2">ຄົນລາວ</p>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-500 font-bold">
                        ຈາກເມືອງ/ແຂວງໂຄງການ:
                      </span>
                    </div>
                    <div className="flex gap-3">
                      <span>
                        <Female className="!text-lg md:!text-auto !text-fuchsia-500" />{" "}
                        {totals.laoLocalFemale.toLocaleString()}
                      </span>
                      <span>
                        <Male className="!text-lg md:!text-auto !text-blue-500" />{" "}
                        {totals.laoLocalMale.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between mt-2">
                      <span className="text-gray-500 font-bold">
                        ຈາກເມືອງ/ແຂວງອື່ນ:
                      </span>
                    </div>
                    <div className="flex gap-3">
                      <span>
                        <Female className="!text-lg md:!text-auto !text-fuchsia-500" />{" "}
                        {totals.laoOtherFemale.toLocaleString()}
                      </span>
                      <span>
                        <Male className="!text-lg md:!text-auto !text-blue-500" />{" "}
                        {totals.laoOtherMale.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-lg p-3">
                  <p className="text-xs font-bold text-[#FF9900] mb-2">
                    ຄົນຕ່າງປະເທດ
                  </p>
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-gray-500 font-bold">ຈຳນວນ:</span>
                    </div>
                    <div className="flex gap-3">
                      <span>
                        <Female className="!text-lg md:!text-auto !text-fuchsia-500" />{" "}
                        {totals.foreignFemale.toLocaleString()}
                      </span>
                      <span>
                        <Male className="!text-lg md:!text-auto !text-blue-500" />{" "}
                        {totals.foreignMale.toLocaleString()}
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
              <th rowSpan={3} className="sticky-col-1 min-w-[60px] !p-0">
                ລ/ດ
              </th>
              <th rowSpan={3} className="sticky-col-2 min-w-[200px]">
                ລາຍການ
              </th>
              <th colSpan={7}>ຄົນລາວ</th>
              <th colSpan={5}>ຄົນຕ່າງປະເທດ</th>
              <th rowSpan={3} className="sticky-col-last min-w-[120px]">
                ຈັດການ
              </th>
            </tr>
            <tr>
              <th colSpan={2}>ຄົນລາວ (ມາຈາກເມືອງ ຫຼື ແຂວງທີ່ໂຄງການຂຶ້ນກັບ)</th>
              <th colSpan={2}>ຄົນລາວ (ມາຈາກເມືອງ ຫຼື ແຂວງອື່ນໆ)</th>
              <th colSpan={3}>ການຈ່າຍເງິນເດືອນ</th>
              <th colSpan={2}>ຄົນຕ່າງປະເທດ</th>
              <th colSpan={3}>ການຈ່າຍເງິນເດືອນ</th>
            </tr>
            <tr>
              <th>ຈຳນວນຜູ້ຍິງ</th>
              <th>ຈຳນວນຜູ້ຊາຍ</th>
              <th>ຈຳນວນຜູ້ຍິງ</th>
              <th>ຈຳນວນຜູ້ຊາຍ</th>
              <th>ເງິນເດືອນຕ່ຳສຸດ</th>
              <th>ເງິນເດືອນສູງສຸດ</th>
              <th>ເງິນເດືອນສະເລ່ຍ</th>
              <th>ຈຳນວນຜູ້ຍິງ</th>
              <th>ຈຳນວນຜູ້ຊາຍ</th>
              <th>ເງິນເດືອນຕ່ຳສຸດ</th>
              <th>ເງິນເດືອນສູງສຸດ</th>
              <th>ເງິນເດືອນສະເລ່ຍ</th>
            </tr>
          </thead>
          <tbody>
            {data.length === 0 ? (
              <tr>
                <td colSpan={15} className="text-center py-8 text-gray-500">
                  ບໍ່ມີຂໍ້ມູນ
                </td>
              </tr>
            ) : (
              <>
                {data.map((item, index) => (
                  <tr key={item.id}>
                    <td className="sticky-col-td-1 text-center">{index + 1}</td>
                    <td className="sticky-col-td-2">{item.name}</td>
                    <td className="text-end">
                      {Number(item.laoStaff.localFemale).toLocaleString()}
                    </td>
                    <td className="text-end">
                      {Number(item.laoStaff.localMale).toLocaleString()}
                    </td>
                    <td className="text-end">
                      {Number(item.laoStaff.otherFemale).toLocaleString()}
                    </td>
                    <td className="text-end">
                      {Number(item.laoStaff.otherMale).toLocaleString()}
                    </td>
                    <td>
                      <div className="flex justify-end items-center gap-2">
                        <Chip
                          size="small"
                          label={item.laoSalary.minSalary.currency}
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency(item.laoSalary.minSalary.currency)}`}
                        />{" "}
                        {Number(
                          item.laoSalary.minSalary.value
                        ).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-end items-center gap-2">
                        <Chip
                          size="small"
                          label={item.laoSalary.maxSalary.currency}
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency(item.laoSalary.maxSalary.currency)}`}
                        />{" "}
                        {Number(
                          item.laoSalary.maxSalary.value
                        ).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-end items-center gap-2">
                        <Chip
                          size="small"
                          label={item.laoSalary.avgSalary.currency}
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency(item.laoSalary.avgSalary.currency)}`}
                        />{" "}
                        {Number(
                          item.laoSalary.avgSalary.value
                        ).toLocaleString()}
                      </div>
                    </td>
                    <td className="text-end">
                      {Number(item.foreignStaff.female).toLocaleString()}
                    </td>
                    <td className="text-end">
                      {Number(item.foreignStaff.male).toLocaleString()}
                    </td>
                    <td>
                      <div className="flex justify-end items-center gap-2">
                        <Chip
                          size="small"
                          label={item.foreignSalary.minSalary.currency}
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency(item.foreignSalary.minSalary.currency)}`}
                        />{" "}
                        {Number(
                          item.foreignSalary.minSalary.value
                        ).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-end items-center gap-2">
                        <Chip
                          size="small"
                          label={item.foreignSalary.maxSalary.currency}
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency(item.foreignSalary.maxSalary.currency)}`}
                        />{" "}
                        {Number(
                          item.foreignSalary.maxSalary.value
                        ).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <div className="flex justify-end items-center gap-2">
                        <Chip
                          size="small"
                          label={item.foreignSalary.avgSalary.currency}
                          color="primary"
                          className={`!rounded-md !font-bold ${getBgCurrency(item.foreignSalary.avgSalary.currency)}`}
                        />{" "}
                        {Number(
                          item.foreignSalary.avgSalary.value
                        ).toLocaleString()}
                      </div>
                    </td>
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
                  <td colSpan={2} className="text-right sticky-col-total">
                    ລວມທັງໝົດ
                  </td>
                  <td className="text-end">
                    {totals.laoLocalFemale.toLocaleString()}
                  </td>
                  <td className="text-end">
                    {totals.laoLocalMale.toLocaleString()}
                  </td>
                  <td className="text-end">
                    {totals.laoOtherFemale.toLocaleString()}
                  </td>
                  <td className="text-end">
                    {totals.laoOtherMale.toLocaleString()}
                  </td>
                  <td colSpan={3}></td>
                  <td className="text-end">
                    {totals.foreignFemale.toLocaleString()}
                  </td>
                  <td className="text-end">
                    {totals.foreignMale.toLocaleString()}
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

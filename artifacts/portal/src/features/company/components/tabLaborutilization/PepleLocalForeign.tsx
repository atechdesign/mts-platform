"use client";

import { getColorCurrency } from "@/shared/hooks/global";
import { Chip } from "@mui/material";
import { DailyWorkers } from "@/shared/types/compony";

interface Props {
  data: DailyWorkers | null;
}

export default function PepleLocal({ data }: Readonly<Props>) {
  return (
    <div>
      <div className="border border-[#DEDDFF] rounded-[12px] p-4 mb-4">
        <div className=" grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <h6 className=" font-bold !text-[#202020] text-md">
              ຄົນລາວ (ມາຈາກເມືອງ ຫຼື ແຂວງທີ່ໂຄງການຂຶ້ນກັບ)
            </h6>
            <div className=" grid grid-cols-2 gap-4 mt-4">
              <div>
                <p className="text-[#616161] mb-1">ເພດຊາຍ</p>
                <p className="font-bold">
                  {data?.local_from_project_area_male?.toLocaleString() || 0}
                </p>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ເພດຍິງ</p>
                <p className="font-bold">
                  {data?.local_from_project_area_female?.toLocaleString() || 0}
                </p>
              </div>
            </div>
          </div>
          <div>
            <h6 className=" font-bold !text-[#202020] text-md">
              ຄົນລາວ (ມາຈາກເມືອງ ຫຼື ແຂວງອື່ນ)
            </h6>
            <div className=" grid grid-cols-2 gap-4 mt-4">
              <div>
                <p className="text-[#616161] mb-1">ເພດຊາຍ</p>
                <p className="font-bold">
                  {data?.local_from_project_area_male?.toLocaleString() || 0}
                </p>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ເພດຍິງ</p>
                <p className="font-bold">
                  {data?.local_from_project_area_female?.toLocaleString() || 0}
                </p>
              </div>
            </div>
          </div>
          <div className="lg:col-span-2">
            <h6 className=" font-bold !text-[#202020] text-md">
              ການຈ່າຍເງິນເດືອນ
            </h6>
            <div className=" grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mt-4">
              <div>
                <p className="text-[#616161] mb-1">ເງິນເດືອນຕ່ຳສຸດ</p>
                <div className="flex items-center gap-2">
                  <Chip
                    label={data?.local_min_salary_currency}
                    size="small"
                    className={`!rounded-md !font-bold ${getColorCurrency(data?.local_min_salary_currency || "")}`}
                  />
                  <p className="font-bold">
                    {data?.local_from_project_area_male?.toLocaleString() || 0}{" "}
                    ກີບ
                  </p>
                </div>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ເງິນເດືອນສູງສຸດ</p>
                <div className="flex items-center gap-2">
                  <Chip
                    label={data?.local_max_salary_currency}
                    size="small"
                    className={`!rounded-md !font-bold ${getColorCurrency(data?.local_max_salary_currency || "")}`}
                  />
                  <p className="font-bold">
                    {data?.local_from_project_area_female?.toLocaleString() ||
                      0}{" "}
                    ກີບ
                  </p>
                </div>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ເງິນເດືອນສະເລ່ຍ</p>
                <div className="flex items-center gap-2">
                  <Chip
                    label={data?.local_salary_average_currency}
                    size="small"
                    className={`!rounded-md !font-bold ${getColorCurrency(data?.local_salary_average_currency || "")}`}
                  />
                  <p className="font-bold"> - ກີບ</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="border border-[#DEDDFF] rounded-[12px] p-4">
        <div className=" grid grid-cols-1 gap-4">
          <div>
            <h6 className=" font-bold !text-[#202020] text-md">ຄົນຕ່າງປະເທດ</h6>
            <div className=" grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
              <div>
                <p className="text-[#616161] mb-1">ເພດຊາຍ</p>
                <p className="font-bold">
                  {data?.foreign_female?.toLocaleString() || 0}
                </p>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ເພດຍິງ</p>
                <p className="font-bold">
                  {data?.foreign_male?.toLocaleString() || 0}
                </p>
              </div>
            </div>
          </div>
          <div>
            <h6 className=" font-bold !text-[#202020] text-md">
              ການຈ່າຍເງິນເດືອນ
            </h6>
            <div className=" grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mt-4">
              <div>
                <p className="text-[#616161] mb-1">ເງິນເດືອນຕ່ຳສຸດ</p>
                <div className="flex items-center gap-2">
                  <Chip
                    label={data?.foreign_min_salary_currency}
                    size="small"
                    className={`!rounded-md !font-bold ${getColorCurrency(data?.foreign_min_salary_currency || "")}`}
                  />
                  <p className="font-bold">
                    {data?.foreign_female?.toLocaleString() || 0} ກີບ
                  </p>
                </div>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ເງິນເດືອນສູງສຸດ</p>
                <div className="flex items-center gap-2">
                  <Chip
                    label={data?.foreign_max_salary_currency}
                    size="small"
                    className={`!rounded-md !font-bold ${getColorCurrency(data?.foreign_max_salary_currency || "")}`}
                  />
                  <p className="font-bold">
                    {data?.foreign_female?.toLocaleString() || 0} ກີບ
                  </p>
                </div>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ເງິນເດືອນສະເລ່ຍ</p>
                <div className="flex items-center gap-2">
                  <Chip
                    label={data?.foreign_salary_average_currency}
                    size="small"
                    className={`!rounded-md !font-bold ${getColorCurrency(data?.foreign_salary_average_currency || "")}`}
                  />
                  <p className="font-bold">- ກີບ</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

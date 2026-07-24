"use client";

import InputSelect from "@/shared/components/global/InputSelect";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { Button } from "@mui/material";
import { CURRENCY_LIST } from "@/shared/constants/verifyCompany";

interface Props {
  type: number;
  onClose: () => void;
}
export default function EditPepleLocalForeign({
  type,
  onClose,
}: Readonly<Props>) {
  return (
    <div>
      <div className="rounded-[12px] border border-[#d9d9d9] p-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* คนลาว - มาจากเมืองหรือแขวงที่โครงการขึ้นกับ */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <h5 className="text-md font-bold md:col-span-2">
              ຄົນລາວ (ມາຈາກເມືອງ ຫຼື ແຂວງທີ່ໂຄງການຂຶ້ນກັບ)
            </h5>
            <div>
              <InputTextfield
                type="number"
                label="ຈຳນວນຜູ້ຍິງ"
                placeholder="ກະລຸນາລະບຸຈຳນວນຜູ້ຍິງ"
                required
                data-testid="lao_staff_local_province_female_count"
              />
            </div>
            <div>
              <InputTextfield
                type="number"
                label="ຈຳນວນຜູ້ຊາຍ"
                placeholder="ກະລຸນາລະບຸຈຳນວນຜູ້ຊາຍ"
                required
                data-testid="lao_staff_local_province_male_count"
              />
            </div>
          </div>

          {/* คนลาว - มาจากเมืองหรือแขวงอื่น */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 items-end">
            <h5 className="text-md font-bold md:col-span-2">
              ຄົນລາວ (ມາຈາກເມືອງ ຫຼື ແຂວງອື່ນ)
            </h5>
            <div>
              <InputTextfield
                type="number"
                label="ຈຳນວນຜູ້ຍິງ"
                placeholder="ກະລຸນາລະບຸຈຳນວນຜູ້ຍິງ"
                required
                data-testid="lao_staff_other_province_female_count"
              />
            </div>
            <div>
              <InputTextfield
                type="number"
                label="ຈຳນວນຜູ້ຊາຍ"
                placeholder="ກະລຸນາລະບຸຈຳນວນຜູ້ຊາຍ"
                required
                data-testid="lao_staff_other_province_male_count"
              />
            </div>
          </div>
        </div>

        {/* เงินเดือนคนลาว */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-3">
              <InputSelect
                label="ສະກຸນເງິນ"
                placeholder="ເລືອກ"
                items={CURRENCY_LIST}
                required
                data-testid="lao_staff_salary_currency"
              />
            </div>
            <div className="col-span-9">
              <InputTextfield
                type="number"
                label="ເງິນເດືອນຕ່ຳສຸດ"
                placeholder="ກະລຸນາລະບຸເງິນເດືອນຕ່ຳສຸດ"
                required
                data-testid="lao_staff_salary_min_salary"
              />
            </div>
          </div>
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-3">
              <InputSelect
                label="ສະກຸນເງິນ"
                placeholder="ເລືອກ"
                items={CURRENCY_LIST}
                required
                data-testid="lao_staff_salary_currency"
              />
            </div>
            <div className="col-span-9">
              <InputTextfield
                type="number"
                label="ເງິນເດືອນສູງສຸດ"
                placeholder="ກະລຸນາລະບຸເງິນເດືອນສູງສຸດ"
                required
                data-testid="lao_staff_salary_max_salary"
              />
            </div>
          </div>
        </div>
      </div>
      {/* พนักงานต่างชาติ */}
      <div className="rounded-[12px] border border-[#d9d9d9] p-4 mt-4">
        <div className="grid grid-cols-1 gap-4">
          {/* จำนวนพนักงานต่างชาติ */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <h5 className="text-md font-bold md:col-span-2">ຄົນຕ່າງປະເທດ</h5>
            <div>
              <InputTextfield
                type="number"
                label="ຈຳນວນຜູ້ຍິງ"
                placeholder="ກະລຸນາລະບຸຈຳນວນຜູ້ຍິງ"
                required
                data-testid="foreign_staff_female_count"
              />
            </div>
            <div>
              <InputTextfield
                type="number"
                label="ຈຳນວນຜູ້ຊາຍ"
                placeholder="ກະລຸນາລະບຸຈຳນວນຜູ້ຊາຍ"
                required
                data-testid="foreign_staff_male_count"
              />
            </div>
          </div>

          {/* เงินเดือนพนักงานต่างชาติ */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <h5 className="text-md font-bold md:col-span-2">
              ການຈ່າຍເງິນເດືອນ
            </h5>
            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-3">
                <InputSelect
                  label="ສະກຸນເງິນ"
                  placeholder="ເລືອກ"
                  items={CURRENCY_LIST}
                  required
                  data-testid="foreign_staff_salary_currency"
                />
              </div>
              <div className="col-span-9">
                <InputTextfield
                  type="number"
                  label="ເງິນເດືອນຕ່ຳສຸດ"
                  placeholder="ກະລຸນາລະບຸເງິນເດືອນຕ່ຳສຸດ"
                  required
                  data-testid="foreign_staff_salary_min_salary"
                />
              </div>
            </div>
            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-3">
                <InputSelect
                  label="ສະກຸນເງິນ"
                  placeholder="ເລືອກ"
                  items={CURRENCY_LIST}
                  required
                  data-testid="foreign_staff_salary_currency"
                />
              </div>
              <div className="col-span-9">
                <InputTextfield
                  type="number"
                  label="ເງິນເດືອນສູງສຸດ"
                  placeholder="ກະລຸນາລະບຸເງິນເດືອນສູງສຸດ"
                  required
                  data-testid="foreign_staff_salary_max_salary"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 flex justify-end items-center gap-6">
        <Button
          variant="outlined"
          color="primary"
          onClick={onClose}
          className="!w-24"
          data-testid="close_edit_people_local_foreign"
        >
          ຍົກເລີກ
        </Button>
        <Button
          variant="contained"
          color="primary"
          className="!w-32"
          disableElevation
          data-testid="save_edit_people_local_foreign"
        >
          ບັນທຶກ
        </Button>
      </div>
    </div>
  );
}

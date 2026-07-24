"use client";

import InputTextfield from "@/shared/components/global/InputTextfield";
import {
  RadioButtonCheckedOutlined,
  RadioButtonUncheckedOutlined,
} from "@mui/icons-material";
import { Button } from "@mui/material";

interface PropsData {
  type: number;
  onClose: () => void;
}
const systemConfigs = [
  {
    title: "ສັນຍານອິນເຕີເນັດ (Internet)",
    label: "ອິນເຕີເນັດ",
  },
  {
    title: "ລະບົບປະຕູອີເລັກໂຕນິກ (E-gate)",
    label: "E-gate",
  },
  {
    title: "ລະບົບກ້ອງວົງຈອນປິດ (CCTV)",
    label: "ກ້ອງວົງຈອນປິດ",
  },
  {
    title: "ລະບົບຕາຊັ່ງ",
    label: "ຕາຊັ່ງ",
  },
];
export default function EditEquipment({ type, onClose }: Readonly<PropsData>) {
  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 mb-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => {}}
            className={`border ${true ? "border-primary" : "border-[#BDBDBD]"} bg-[#F1F0FF] rounded-[12px] p-3 flex items-center gap-4 text-left`}
            data-testid="has_internet"
          >
            {true ? (
              <RadioButtonCheckedOutlined className="!text-primary" />
            ) : (
              <RadioButtonUncheckedOutlined className="!text-[#616161]" />
            )}
            <p>ມີ{systemConfigs?.[type]?.label}</p>
          </button>
          <button
            type="button"
            onClick={() => {}}
            className={`border ${true ? "border-[#BDBDBD]" : "border-primary"} bg-[#F1F0FF] rounded-[12px] p-3 flex items-center gap-4 text-left`}
            data-testid="has_internet"
          >
            {true ? (
              <RadioButtonUncheckedOutlined className="!text-[#616161]" />
            ) : (
              <RadioButtonCheckedOutlined className="!text-primary" />
            )}
            <p>ບໍ່ມີ{systemConfigs?.[type]?.label}</p>
          </button>
        </div>
        <div className="hidden md:block"></div>
      </div>
      {type === 0 ? (
        <div>
          <div className="my-4">
            <InputTextfield
              label={systemConfigs?.[type]?.label}
              placeholder="ກະລຸນາລະບຸບໍລິສັດທີ່ໃຫ້ບໍລິການອິນເຕີເນັດ"
              required
              data-testid="internet_provider"
            />
          </div>
          <div>
            <InputTextfield
              label="ໝາຍເຫດ"
              placeholder="ກະລຸນາລະບຸໝາຍເຫດ"
              data-testid="internet_remarks"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <InputTextfield
              label={systemConfigs?.[type]?.label}
              placeholder="ກະລຸນາລະບຸຈຳນວນ"
              required
              data-testid="quantity"
              type="number"
            />
          </div>
          <div>
            <InputTextfield
              label="ລາຍລະອຽດ"
              placeholder="ກະລຸນາລະບຸລາຍລະອຽດ"
              data-testid="details"
            />
          </div>
        </div>
      )}
      <div className=" flex justify-end items-center gap-6 mt-6">
        <Button
          variant="outlined"
          color="primary"
          className="!w-24"
          data-testid="cancel"
          onClick={onClose}
        >
          ຍົກເລີກ
        </Button>
        <Button
          variant="contained"
          color="primary"
          className="!w-32"
          disableElevation
          data-testid="submit"
        >
          ບັນທຶກ
        </Button>
      </div>
    </div>
  );
}

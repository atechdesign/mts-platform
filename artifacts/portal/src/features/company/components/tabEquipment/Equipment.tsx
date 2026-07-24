"use client";
import {
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import { CloseOutlined, EditOutlined } from "@mui/icons-material";
import { useState } from "react";
import EditEquipment from "./EditEquipment";
import { useCompanyInfo } from "../../hook/useCompanyInfo";
import {
  formatNumber,
  getColorStatus,
  getTextStatus,
} from "@/shared/hooks/global";
interface DialogEditType {
  type: number;
  open: boolean;
}
const list_lable = [
  "ສັນຍານອິນເຕີເນັດ (Internet)",
  "ລະບົບປະຕູອີເລັກໂຕນິກ (E-gate)",
  "ລະບົບກ້ອງວົງຈອນປິດ (CCTV)",
  "ລະບົບຕາຊັ່ງ",
];
export default function Equipment() {
  const { companyData } = useCompanyInfo();
  const [isEditEquipment, setIsEditEquipment] = useState<DialogEditType>({
    type: 0,
    open: false,
  });
  return (
    <div className="bg-white rounded-[12px] shadow-company p-4 md:p-6 space-y-6">
      <h4 className=" text-md md:text-lg !font-bold !text-[#202020]">
        ຂໍ້ມູນເຄື່ອງຈັກ
      </h4>
      {/* Internet */}
      <div className="border border-[#DEDDFF] rounded-[12px] p-4">
        <div className=" flex flex-col md:flex-row justify-between md:items-center gap-4">
          <div className="flex items-center gap-2">
            <h6 className=" text-md md:text-lg !font-bold !text-[#202020]">
              ສັນຍານອິນເຕີເນັດ (Internet)
            </h6>
            <Chip
              label={getTextStatus(
                companyData?.company_verification?.section_approvals
                  ?.step6_internet?.status || ""
              )}
              className={`!font-medium !rounded-full ${getColorStatus(
                companyData?.company_verification?.section_approvals
                  ?.step6_internet?.status || ""
              )}`}
              size="small"
            />
          </div>
          <Button
            variant="outlined"
            startIcon={<EditOutlined />}
            size="small"
            className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50 !w-full md:!w-auto"
            onClick={() => setIsEditEquipment({ open: true, type: 1 })}
            data-testid="edit_internet"
          >
            ແກ້ໄຂ
          </Button>
        </div>
        {companyData?.company_verification?.step6?.internet?.has_equipment ? (
          <div className=" grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
            <div>
              <p className="text-[#616161] mb-1">
                ບໍລິສັດທີ່ໃຫ້ບໍລິການອິນເຕີເນັດ
              </p>
              <p className="font-bold">
                {companyData?.company_verification?.step6?.internet
                  ?.service_provider || "-"}
              </p>
            </div>
            <div>
              <p className="text-[#616161] mb-1">ລາຍລະອຽດ</p>
              <p className="text-sm">
                {companyData?.company_verification?.step6?.internet?.notes ||
                  "-"}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-[#616161] mt-6"> ບໍ່ມີສັນຍານອິນເຕີເນັດ </p>
        )}
      </div>
      {/* E-gate */}
      <div className="border border-[#DEDDFF] rounded-[12px] p-4">
        <div className=" flex flex-col md:flex-row justify-between md:items-center gap-4">
          <div className="flex items-center gap-2">
            <h6 className=" text-md md:text-lg !font-bold !text-[#202020]">
              ລະບົບປະຕູອີເລັກໂຕນິກ (E-gate)
            </h6>
            <Chip
              label={getTextStatus(
                companyData?.company_verification?.section_approvals
                  ?.step6_egate?.status || ""
              )}
              className={`!font-medium !rounded-full ${getColorStatus(companyData?.company_verification?.section_approvals?.step6_egate?.status || "")}`}
              size="small"
            />
          </div>
          <Button
            variant="outlined"
            startIcon={<EditOutlined />}
            size="small"
            className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50 !w-full md:!w-auto"
            onClick={() => setIsEditEquipment({ open: true, type: 2 })}
            data-testid="edit_egate"
          >
            ແກ້ໄຂ
          </Button>
        </div>
        {companyData?.company_verification?.step6?.egate?.has_equipment ? (
          <div className=" grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
            <div>
              <p className="text-[#616161] mb-1">ຈຳນວນປະຕູອີເລັກໂຕນິກ</p>
              <p className="font-bold">
                {formatNumber(
                  companyData?.company_verification?.step6?.egate?.count,
                  { fallback: "-" },
                )}
              </p>
            </div>
            <div>
              <p className="text-[#616161] mb-1">ລາຍລະອຽດ</p>
              <p className="text-sm">
                {companyData?.company_verification?.step6?.egate?.details ||
                  "-"}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-[#616161] mt-6"> ບໍ່ມີປະຕູອີເລັກໂຕນິກ </p>
        )}
      </div>
      {/* CCTV */}
      <div className="border border-[#DEDDFF] rounded-[12px] p-4">
        <div className=" flex flex-col md:flex-row justify-between md:items-center gap-4">
          <div className="flex items-center gap-2">
            <h6 className=" text-md md:text-lg !font-bold !text-[#202020]">
              ລະບົບກ້ອງວົງຈອນປິດ (CCTV)
            </h6>
            <Chip
              label={getTextStatus(
                companyData?.company_verification?.section_approvals?.step6_cctv
                  ?.status || ""
              )}
              className={`!font-medium !rounded-full ${getColorStatus(companyData?.company_verification?.section_approvals?.step6_cctv?.status || "")}`}
              size="small"
            />
          </div>
          <Button
            variant="outlined"
            startIcon={<EditOutlined />}
            size="small"
            className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50 !w-full md:!w-auto"
            onClick={() => setIsEditEquipment({ open: true, type: 3 })}
            data-testid="edit_cctv"
          >
            ແກ້ໄຂ
          </Button>
        </div>
        {companyData?.company_verification?.step6?.cctv?.has_equipment ? (
          <div className=" grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
            <div>
              <p className="text-[#616161] mb-1">ຈຳນວນປະຕູອີເລັກໂຕນິກ</p>
              <p className="font-bold">
                {formatNumber(
                  companyData?.company_verification?.step6?.cctv?.count,
                  { fallback: "-" },
                )}
              </p>
            </div>
            <div>
              <p className="text-[#616161] mb-1">ລາຍລະອຽດ</p>
              <p className="text-sm">
                {companyData?.company_verification?.step6?.cctv?.details || "-"}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-[#616161] mt-6">
            {" "}
            ບໍ່ມີລະບົບກ້ອງວົງຈອນປິດ (CCTV){" "}
          </p>
        )}
      </div>
      {/* ລະບົບຕາຊັ່ງ */}
      <div className="border border-[#DEDDFF] rounded-[12px] p-4">
        <div className=" flex flex-col md:flex-row justify-between md:items-center gap-4">
          <div className="flex items-center gap-2">
            <h6 className=" text-md md:text-lg !font-bold !text-[#202020]">
              ລະບົບຕາຊັ່ງ
            </h6>
            <Chip
              label={getTextStatus(
                companyData?.company_verification?.section_approvals
                  ?.step6_scale?.status || ""
              )}
              className={`!font-medium !rounded-full ${getColorStatus(companyData?.company_verification?.section_approvals?.step6_scale?.status || "")}`}
              size="small"
            />
          </div>
          <Button
            variant="outlined"
            startIcon={<EditOutlined />}
            size="small"
            className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50 !w-full md:!w-auto"
            onClick={() => setIsEditEquipment({ open: true, type: 4 })}
            data-testid="edit_5"
          >
            ແກ້ໄຂ
          </Button>
        </div>
        {companyData?.company_verification?.step6?.scale?.has_equipment ? (
          <div className=" grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
            <div>
              <p className="text-[#616161] mb-1">ລະບົບຕາຊັ່ງ</p>
              <p className="font-bold">
                {formatNumber(
                  companyData?.company_verification?.step6?.scale?.count,
                  { fallback: "-" },
                )}
              </p>
            </div>
            <div>
              <p className="text-[#616161] mb-1">ລາຍລະອຽດ</p>
              <p className="text-sm">
                {companyData?.company_verification?.step6?.scale?.details ||
                  "-"}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-[#616161] mt-6"> ບໍ່ມີລະບົບຕາຊັ່ງ </p>
        )}
      </div>
      {/* dialog edit equipment */}
      <Dialog
        open={isEditEquipment.open}
        onClose={() => setIsEditEquipment({ open: false, type: 0 })}
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
        fullWidth
        maxWidth="md"
      >
        <DialogTitle
          id="alert-dialog-title"
          className="flex justify-between items-center"
        >
          <span className="font-bold text-primary">
            ແກ້ໄຂຂໍ້ມູນ{list_lable[isEditEquipment.type - 1]}
          </span>

          <IconButton
            onClick={() => setIsEditEquipment({ open: false, type: 0 })}
            size="small"
          >
            <CloseOutlined />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <EditEquipment
            type={isEditEquipment?.type - 1}
            onClose={() => setIsEditEquipment({ open: false, type: 0 })}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

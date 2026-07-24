"use client";

import { CloseOutlined, EditOutlined } from "@mui/icons-material";
import {
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import PepleLocalForeign from "./PepleLocalForeign";
import { useEffect, useState } from "react";
import EditPepleLocalForeign from "./EditPepleLocalForeign";
import { useCompanyInfo } from "../../hook/useCompanyInfo";
import { DailyWorkers } from "@/shared/types/compony";
import { getColorStatus, getTextStatus } from "@/shared/hooks/global";
interface TypeEdit {
  type: number;
  open: boolean;
}
const LIST_TITLE = [
  "ພະນັກງານຄຸ້ມຄອງ ແລະ ບໍລິຫານ",
  "ພະນັກງານອາຊີບ ແລະ ພະນັກງານວິຊາການ",
  "ກຳມະກອນ",
  "ກຳມະກອນລາຍວັນ",
];
export default function LaborUtilization() {
  const { companyData } = useCompanyInfo();
  const [isEdit, setIsEdit] = useState<TypeEdit>({
    type: 0,
    open: false,
  });
  const [managementStaff, setManagementStaff] = useState<DailyWorkers | null>(
    null
  );
  const [professionalStaff, setProfessionalStaff] =
    useState<DailyWorkers | null>(null);
  const [workers, setWorkers] = useState<DailyWorkers | null>(null);
  const [dailyWorkers, setDailyWorkers] = useState<DailyWorkers | null>(null);
  useEffect(() => {
    if (companyData?.company_verification?.step7?.management_staff) {
      setManagementStaff(
        companyData?.company_verification?.step7?.management_staff
      );
    }
    if (companyData?.company_verification?.step7?.professional_staff) {
      setProfessionalStaff(
        companyData?.company_verification?.step7?.professional_staff
      );
    }
    if (companyData?.company_verification?.step7?.workers) {
      setWorkers(companyData?.company_verification?.step7?.workers);
    }
    if (companyData?.company_verification?.step7?.daily_workers) {
      setDailyWorkers(companyData?.company_verification?.step7?.daily_workers);
    }
  }, [companyData]);
  return (
    <div className="bg-white rounded-[12px] shadow-company p-4 md:p-6">
      <h4 className=" text-lg md:text-xl !font-bold !text-[#202020] mb-4">
        ຂໍ້ມູນແຜນການໃຊ້ງານແຮງງານ ແລະ ວິຊາການ
      </h4>
      <div className=" space-y-6">
        <div className="border border-[#DEDDFF] rounded-[12px] p-4 space-y-4">
          {/* 1. ພະນັກງານຄຸ້ມຄອງ ແລະ ບໍລິຫານ */}
          <div>
            <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-4">
              <div className="flex items-center gap-2">
                <h6 className=" text-md md:text-lg !font-bold !text-[#202020]">
                  1. ພະນັກງານຄຸ້ມຄອງ ແລະ ບໍລິຫານ
                </h6>
                <Chip
                  label={getTextStatus(
                    companyData?.company_verification?.section_approvals
                      ?.step7_management_staff?.status || ""
                  )}
                  className={`!font-medium !rounded-full ${getColorStatus(
                    companyData?.company_verification?.section_approvals
                      ?.step7_management_staff?.status || ""
                  )}`}
                  size="small"
                />
              </div>
              <Button
                variant="outlined"
                startIcon={<EditOutlined />}
                size="small"
                className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50 !w-full md:!w-auto"
                onClick={() => setIsEdit({ type: 1, open: true })}
                data-testid="edit-emp-1"
              >
                ແກ້ໄຂ
              </Button>
            </div>
            <PepleLocalForeign data={managementStaff} />
          </div>
        </div>

        {/* 2. ພະນັກງານອາຊີບ ແລະ ພະນັກງານວິຊາການ */}
        <div className=" border border-[#DEDDFF] rounded-[12px] p-4 space-y-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-4">
            <div className="flex items-center gap-2">
              <h6 className=" text-md md:text-lg !font-bold !text-[#202020]">
                2. ພະນັກງານອາຊີບ ແລະ ພະນັກງານວິຊາການ
              </h6>
              <Chip
                label={getTextStatus(
                  companyData?.company_verification?.section_approvals
                    ?.step7_professional_staff?.status || ""
                )}
                className={`!font-medium !rounded-full ${getColorStatus(
                  companyData?.company_verification?.section_approvals
                    ?.step7_professional_staff?.status || ""
                )}`}
                size="small"
              />
            </div>
            <Button
              variant="outlined"
              startIcon={<EditOutlined />}
              size="small"
              className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50 !w-full md:!w-auto"
              onClick={() => setIsEdit({ type: 2, open: true })}
              data-testid="edit-emp-2"
            >
              ແກ້ໄຂ
            </Button>
          </div>
          <PepleLocalForeign data={professionalStaff} />
        </div>

        {/* 3. ກຳມະກອນ */}
        <div className=" border border-[#DEDDFF] rounded-[12px] p-4 space-y-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-4">
            <div className="flex items-center gap-2">
              <h6 className=" text-md md:text-lg !font-bold !text-[#202020]">
                3. ກຳມະກອນ
              </h6>
              <Chip
                label={getTextStatus(
                  companyData?.company_verification?.section_approvals
                    ?.step7_workers?.status || ""
                )}
                className={`!font-medium !rounded-full ${getColorStatus(
                  companyData?.company_verification?.section_approvals
                    ?.step7_workers?.status || ""
                )}`}
                size="small"
              />
            </div>
            <Button
              variant="outlined"
              startIcon={<EditOutlined />}
              size="small"
              className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50 !w-full md:!w-auto"
              onClick={() => setIsEdit({ type: 3, open: true })}
              data-testid="edit-emp-3"
            >
              ແກ້ໄຂ
            </Button>
          </div>
          <PepleLocalForeign data={workers} />
        </div>
        {/* 4. ກຳມະກອນລາຍວັນ */}
        <div className=" border border-[#DEDDFF] rounded-[12px] p-4 space-y-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-4">
            <div className="flex items-center gap-2">
              <h6 className=" text-md md:text-lg !font-bold !text-[#202020]">
                4. ກຳມະກອນລາຍວັນ
              </h6>
              <Chip
                label={getTextStatus(
                  companyData?.company_verification?.section_approvals
                    ?.step7_daily_workers?.status || ""
                )}
                className={`!font-medium !rounded-full ${getColorStatus(
                  companyData?.company_verification?.section_approvals
                    ?.step7_daily_workers?.status || ""
                )}`}
                size="small"
              />
            </div>
            <Button
              variant="outlined"
              startIcon={<EditOutlined />}
              size="small"
              className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50 !w-full md:!w-auto"
              onClick={() => setIsEdit({ type: 4, open: true })}
              data-testid="edit-emp-4"
            >
              ແກ້ໄຂ
            </Button>
          </div>
          <PepleLocalForeign data={dailyWorkers} />
        </div>
      </div>
      {/* dialog edit */}
      <Dialog
        open={isEdit.open}
        onClose={() => setIsEdit({ type: 0, open: false })}
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
        fullWidth
        maxWidth="lg"
      >
        <DialogTitle
          id="alert-dialog-title"
          className="flex justify-between items-center"
        >
          <span className=" font-bold text-primary">
            ແກ້ໄຂຂໍ້ມູນ{LIST_TITLE?.[isEdit.type - 1]}
          </span>
          <IconButton onClick={() => setIsEdit({ type: 0, open: false })}>
            <CloseOutlined />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <EditPepleLocalForeign
            onClose={() => setIsEdit({ type: 0, open: false })}
            type={isEdit.type - 1}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

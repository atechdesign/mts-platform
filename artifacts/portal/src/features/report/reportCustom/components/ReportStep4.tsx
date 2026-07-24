"use client";

import {
  AddCircleOutline,
  CloseRounded,
  EastOutlined,
  SaveAsOutlined,
  WestOutlined,
} from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import { useReportCustomForm } from "../hook/reportCustomForm";
import DelIcon from "@/assets/icons/delIcon";
import InputTextfield from "@/shared/components/global/InputTextfield";
import ListObligations from "./step4/ListObligations";
import InsertObligations from "./step4/InsertObligations";
import EditObligations from "./step4/EditObligations";
import { useReportStep4Form } from "../hook/useReportStep4Form";
import { useEffect } from "react";

export default function ReportStep4() {
  const { nextStep } = useReportCustomForm();
  const {
    beneficiaries,
    errors,
    openInsertObligations,
    setOpenInsertObligations,
    openEditObligations,
    setOpenEditObligations,
    selectedBeneficiaryId,
    setSelectedBeneficiaryId,
    selectedObligation,
    setSelectedObligation,
    addBeneficiary,
    deleteBeneficiary,
    updateBeneficiaryReceiver,
    addObligation,
    deleteObligation,
    updateObligation,
    onSubmit,
    getDataReportStep4,
    onSaveDraft,
  } = useReportStep4Form();
  useEffect(() => {
    getDataReportStep4();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <div className="bg-white p-4 md:p-6 rounded-[12px] shadow-register">
        <div className="flex flex-col md:flex-row md:justify-between gap-2 md:gap-0 md:items-center mb-4">
          <h4 className="text-md md:text-xl font-bold mb-2">
            ຂໍ້ມູນການປະຕິບັດພັນທະຕ່າງໆ
          </h4>
          <Button
            variant="outlined"
            disableElevation
            color="primary"
            startIcon={<AddCircleOutline />}
            className="!rounded-[12px] !w-full md:!w-auto"
            type="button"
            data-testid="add-domestic-sales"
            onClick={addBeneficiary}
          >
            ເພີ່ມການປະຕິບັດພັນທະ
          </Button>
        </div>
        {beneficiaries.map((beneficiary, idx) => {
          return (
            <div
              key={beneficiary.id}
              className="p-4 border-[#DEDDFF] border rounded-[12px] mb-4"
            >
              <div className="flex justify-between items-center">
                <h2 className="text-md font-bold">{idx + 1}.</h2>
                {/* btn delete */}
                {beneficiaries.length > 1 && (
                  <IconButton
                    size="small"
                    className="!h-10 !w-10 !rounded-lg !p-0"
                    data-testid={`delete-item-${idx}`}
                    onClick={() => deleteBeneficiary(beneficiary.id)}
                  >
                    <div className="h-10 w-10 border-[#FFECEC] border text-red-500 rounded-lg flex items-center justify-center cursor-pointer">
                      <DelIcon />
                    </div>
                  </IconButton>
                )}
              </div>
              <div className="my-4">
                <InputTextfield
                  label="ຜູ້ທີ່ໄດ້ຮັບຜົນປະໂຫຍດ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  value={beneficiary.receiver}
                  onChange={(value) =>
                    updateBeneficiaryReceiver(beneficiary.id, value ?? "")
                  }
                  error={!!errors[beneficiary.id]?.receiver}
                  helperText={errors[beneficiary.id]?.receiver}
                  data-testid={`input-receiver-${idx}`}
                />
              </div>
              <div className="flex flex-col md:flex-row md:justify-between gap-2 md:gap-0 md:items-center mb-2">
                <div>
                  <h6 className="text-md md:text-lg font-bold">ລາຍການພັນທະ</h6>
                  {errors[beneficiary.id]?.obligations && (
                    <p className="text-red-500 text-sm mt-1">
                      {errors[beneficiary.id]?.obligations}
                    </p>
                  )}
                </div>
                <Button
                  variant="outlined"
                  disableElevation
                  color="primary"
                  startIcon={<AddCircleOutline />}
                  className="!rounded-[12px] !w-full md:!w-auto"
                  type="button"
                  data-testid="add-table1"
                  onClick={() => {
                    setSelectedBeneficiaryId(beneficiary.id);
                    setOpenInsertObligations(true);
                  }}
                >
                  ເພີ່ມລາຍການພັນທະ
                </Button>
              </div>
              <ListObligations
                data={beneficiary.obligations}
                onDelete={(obligationId) =>
                  deleteObligation(beneficiary.id, obligationId)
                }
                onEdit={(obligation) => {
                  setSelectedBeneficiaryId(beneficiary.id);
                  setSelectedObligation(obligation);
                  setOpenEditObligations(true);
                }}
              />
            </div>
          );
        })}
      </div>
      {/* dialog insert obligation */}
      <Dialog
        open={openInsertObligations}
        onClose={() => setOpenInsertObligations(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle className="!font-bold flex items-center justify-between">
          ເພີ່ມລາຍການພັນທະ
          <IconButton
            onClick={() => setOpenInsertObligations(false)}
            data-testid="close-dialog"
            size="small"
            className="!h-10 !w-10 !rounded-xl !p-0"
          >
            <div className="h-10 w-10 border-[#FFECEC] border text-red-500 rounded-xl flex items-center justify-center cursor-pointer">
              <CloseRounded />
            </div>
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <InsertObligations
            onClose={() => {
              setOpenInsertObligations(false);
              setSelectedBeneficiaryId(null);
            }}
            onSave={(data) => {
              if (selectedBeneficiaryId) {
                addObligation(selectedBeneficiaryId, data);
              }
            }}
          />
        </DialogContent>
      </Dialog>
      {/* dialog edit obligation */}
      <Dialog
        open={openEditObligations}
        onClose={() => setOpenEditObligations(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle className="!font-bold flex items-center justify-between">
          ແກ້ໄຂລາຍການພັນທະ
          <IconButton
            onClick={() => setOpenEditObligations(false)}
            data-testid="close-dialog"
            size="small"
            className="!h-10 !w-10 !rounded-xl !p-0"
          >
            <div className="h-10 w-10 border-[#FFECEC] border text-red-500 rounded-xl flex items-center justify-center cursor-pointer">
              <CloseRounded />
            </div>
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <EditObligations
            initialData={selectedObligation}
            onClose={() => {
              setOpenEditObligations(false);
              setSelectedBeneficiaryId(null);
              setSelectedObligation(null);
            }}
            onSave={(data) => {
              if (selectedBeneficiaryId) {
                updateObligation(selectedBeneficiaryId, data);
              }
            }}
          />
        </DialogContent>
      </Dialog>

      {/* action buttons */}
      <div className="flex justify-between items-center mt-6 pb-40">
        <Button
          variant="outlined"
          disableElevation
          size="small"
          aria-label="close"
          className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
          data-testid="close-step-button"
          startIcon={<WestOutlined />}
          type="button"
          onClick={() => nextStep(2)}
        >
          ຍົກເລີກ
        </Button>
        <div className="flex items-center gap-4">
          <Button
            variant="outlined"
            disableElevation
            size="small"
            aria-label="close"
            className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
            data-testid="save-draft-button"
            startIcon={<SaveAsOutlined />}
            type="button"
            onClick={onSaveDraft}
          >
            ບັນທຶກສະບັບຮ່າງ
          </Button>
          <Button
            variant="contained"
            color="primary"
            disableElevation
            size="small"
            aria-label="next-step"
            data-testid="next-step"
            className="!rounded-[12px]"
            endIcon={<EastOutlined />}
            onClick={onSubmit}
          >
            ດຳເນີນການຕໍ່
          </Button>
        </div>
      </div>
    </div>
  );
}

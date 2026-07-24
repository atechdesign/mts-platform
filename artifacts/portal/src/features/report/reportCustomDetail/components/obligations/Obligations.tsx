"use client";

import { generateId } from "@/shared/utils/generateId";

import ListObligations from "@/features/report/reportCustom/components/step4/ListObligations";
import {
  AddCircleOutline,
  CloseRounded,
  EditOutlined,
} from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import {
  MonthlyReport,
  Obligation,
} from "@/shared/types/report/custom/reportCustom";
import { useEffect, useState } from "react";
import {
  useReportStep4Form,
  BeneficiaryData,
} from "@/features/report/reportCustom/hook/useReportStep4Form";
import { ObligationsData } from "@/features/report/reportCustom/types/obligationsTypes";
import InsertObligations from "@/features/report/reportCustom/components/step4/InsertObligations";
import EditObligations from "@/features/report/reportCustom/components/step4/EditObligations";
import DelIcon from "@/assets/icons/delIcon";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { checkRole } from "@/shared/hooks/global";

// Function to map Obligation to BeneficiaryData
const mapObligationToBeneficiaryData = (
  obligations: Obligation[]
): BeneficiaryData[] => {
  return obligations.map((obligation) => ({
    id: generateId(),
    receiver: obligation.beneficiary || "",
    obligations:
      obligation.obligation_items?.map(
        (item): ObligationsData => ({
          id: generateId(),
          description: item.description || "",
          location: item.location || "",
          // ປະຕິບັດພັນທະໃນເດືອນ
          valueLAK: item.monthly_payment?.value_lak?.toString() || "0",
          valueTHB: item.monthly_payment?.value_thb?.toString() || "0",
          valueUSD: item.monthly_payment?.value_usd?.toString() || "0",
          invoiceNumber: item.monthly_payment?.invoice_number || "",
          invoiceDate: item.monthly_payment?.invoice_date || null,
          // ບໍ່ໄດ້ປະຕິບັດພັນທະໃນເດືອນ
          notPerformedInfo: item.non_payment?.info || "",
          note: item.non_payment?.remark || "",
        })
      ) || [],
  }));
};

export default function Obligations({
  dataDetail,
}: Readonly<{
  dataDetail: MonthlyReport | null;
}>) {
  const {
    beneficiaries,
    setBeneficiaries,
    openInsertObligations,
    setOpenInsertObligations,
    openEditObligations,
    setOpenEditObligations,
    selectedBeneficiaryId,
    setSelectedBeneficiaryId,
    selectedObligation,
    setSelectedObligation,
    addBeneficiaryApi,
    deleteBeneficiaryApi,
    updateObligationApi,
    updateBeneficiaryReceiverApi,
    addObligationApi,
    deleteObligationApi,
  } = useReportStep4Form();

  const [openEditReceiver, setOpenEditReceiver] = useState(false);
  const [editReceiverValue, setEditReceiverValue] = useState("");

  const onClearInsert = () => {
    setOpenInsertObligations(false);
    setSelectedBeneficiaryId(null);
  };

  useEffect(() => {
    if (dataDetail?.step4?.obligations) {
      const mappedData = mapObligationToBeneficiaryData(
        dataDetail.step4.obligations
      );
      setBeneficiaries(mappedData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataDetail]);
  return (
    <section>
      <div className="flex flex-col md:flex-row gap-2 md:gap-0 items-start md:items-center justify-between mb-3">
        <h4 className="text-[#202020] text-lg md:text-xl !font-bold">
          ຂໍ້ມູນການປະຕິບັດພັນທະຕ່າງໆ
        </h4>
        {checkRole(dataDetail?.status || "", "PENDING") && (
          <Button
            variant="outlined"
            disableElevation
            color="primary"
            startIcon={<AddCircleOutline />}
            className="!rounded-[12px] !w-full md:!w-auto"
            type="button"
            onClick={addBeneficiaryApi}
          >
            ເພີ່ມການປະຕິບັດພັນທະ
          </Button>
        )}
      </div>

      {beneficiaries.map((beneficiary, index) => (
        <div
          key={beneficiary.id}
          className="border border-[#DEDDFF] rounded-[12px] p-4 mb-4"
        >
          <div className="flex items-center justify-between mb-3">
            <h6 className="text-[#202020] text-lg !font-bold">
              {index + 1}. ຜູ້ທີ່ໄດ້ຮັບຜົນປະໂຫຍດ
            </h6>
            {checkRole(dataDetail?.status || "", "PENDING") && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outlined"
                  disableElevation
                  color="primary"
                  startIcon={<EditOutlined />}
                  className="!rounded-[12px] !w-full md:!w-auto"
                  type="button"
                  onClick={() => {
                    setSelectedBeneficiaryId(beneficiary.id);
                    setEditReceiverValue(beneficiary.receiver || "");
                    setOpenEditReceiver(true);
                  }}
                >
                  ແກ້ໄຂ
                </Button>
                {beneficiaries.length > 1 && (
                  <IconButton
                    size="small"
                    className="!h-10 !w-10 !rounded-lg !p-0"
                    data-testid={`delete-item-${beneficiary.id}`}
                    onClick={() => deleteBeneficiaryApi(beneficiary.id)}
                  >
                    <div className="h-10 w-10 border-[#FFECEC] border text-red-500 rounded-lg flex items-center justify-center cursor-pointer">
                      <DelIcon />
                    </div>
                  </IconButton>
                )}
              </div>
            )}
          </div>
          {/* ຜູ້ທີ່ໄດ້ຮັບຜົນປະໂຫຍດ */}
          <div className="border border-[#DEDDFF] rounded-[12px] p-4">
            <p className="text-sm text-[#616161] mb-1">ຜູ້ທີ່ໄດ້ຮັບຜົນປະໂຫຍດ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {beneficiary.receiver || "-"}
            </p>
          </div>
          {/*  */}
          <div className="flex flex-col md:flex-row gap-2 md:gap-0 items-start md:items-center justify-between mb-3 mt-4">
            <h6 className="text-[#202020] text-lg !font-bold">ລາຍການພັນທະ</h6>
            {checkRole(dataDetail?.status || "", "PENDING") && (
              <Button
                variant="outlined"
                disableElevation
                color="primary"
                startIcon={<AddCircleOutline />}
                className="!rounded-[12px] !w-full md:!w-auto"
                type="button"
                onClick={() => {
                  setSelectedBeneficiaryId(beneficiary.id);
                  setOpenInsertObligations(true);
                }}
              >
                ເພີ່ມລາຍການພັນທະ
              </Button>
            )}
          </div>
          <ListObligations
            data={beneficiary.obligations}
            onDelete={(obligationId) =>
              deleteObligationApi(beneficiary.id, obligationId)
            }
            onEdit={(obligation) => {
              setSelectedBeneficiaryId(beneficiary.id);
              setSelectedObligation(obligation);
              setOpenEditObligations(true);
            }}
            isAction={!checkRole(dataDetail?.status || "", "PENDING")}
          />
        </div>
      ))}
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
            onClose={onClearInsert}
            onSave={(data) => {
              if (selectedBeneficiaryId) {
                addObligationApi(selectedBeneficiaryId, data);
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
                updateObligationApi(selectedBeneficiaryId, data);
              }
            }}
          />
        </DialogContent>
      </Dialog>
      {/* dialog edit receiver */}
      <Dialog
        open={openEditReceiver}
        onClose={() => setOpenEditReceiver(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: "16px",
              boxShadow: "0px 4px 20px rgba(0, 0, 0, 0.15)",
            },
          },
        }}
      >
        <DialogTitle className="flex items-center justify-between !py-3 !px-4 border-b border-[#DEDDFF]">
          <span className="text-lg font-bold text-[#202020]">
            ແກ້ໄຂຜູ້ທີ່ໄດ້ຮັບຜົນປະໂຫຍດ
          </span>
          <IconButton onClick={() => setOpenEditReceiver(false)} size="small">
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent className="!p-4">
          <div className="mt-2">
            <InputTextfield
              label="ຜູ້ທີ່ໄດ້ຮັບຜົນປະໂຫຍດ"
              placeholder="ກະລຸນາລະບຸຜູ້ທີ່ໄດ້ຮັບຜົນປະໂຫຍດ"
              value={editReceiverValue}
              onChange={(e) => setEditReceiverValue(e || "")}
              required
            />
          </div>
        </DialogContent>
        <DialogActions className="!p-4 border-t border-[#DEDDFF]">
          <Button
            variant="outlined"
            onClick={() => setOpenEditReceiver(false)}
            className="!rounded-xl !border-[#DEDDFF] !text-[#616161] !normal-case"
          >
            ຍົກເລີກ
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              if (selectedBeneficiaryId) {
                updateBeneficiaryReceiverApi(
                  selectedBeneficiaryId,
                  editReceiverValue
                );
              }
              setOpenEditReceiver(false);
              setSelectedBeneficiaryId(null);
              setEditReceiverValue("");
            }}
            className="!rounded-xl !bg-[#4F46E5] !text-white !normal-case"
          >
            ບັນທຶກ
          </Button>
        </DialogActions>
      </Dialog>
    </section>
  );
}

"use client";

import {
  AddOutlined,
  CloseRounded,
  DeleteOutline,
  EditOutlined,
} from "@mui/icons-material";
import {
  Button,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
} from "@mui/material";
import { useState, useEffect } from "react";
import FormBankacc from "./FormBankacc";
import { useCompanyInfo } from "@/features/company/hook/useCompanyInfo";
import {
  getColorCurrency,
  getColorStatus,
  getTextStatus,
} from "@/shared/hooks/global";
import { DataFormBankAcc } from "./type";
import { useBankAcc } from "./hook/useBankAcc";

export default function AccinportExport() {
  const { companyData, handleDelete } = useCompanyInfo();
  const { updateBankAcc } = useBankAcc();
  const [openInsert, setOpenInsert] = useState<boolean>(false);
  const [openEdit, setOpenEdit] = useState<boolean>(false);
  const [editIndex, setEditIndex] = useState<number>(-1);
  const [formDataList, setFormDataList] = useState<DataFormBankAcc[]>([]);

  // Map data จาก companyData เข้า formDataList
  useEffect(() => {
    const accounts =
      companyData?.company_verification?.step2?.bank_accounts || [];
    const mapped = accounts.map((acc) => ({
      bankName: acc.bank_name || "",
      accountType: acc.account_type || "",
      accountName: acc.account_name || "",
      currency: acc.currency || "",
      accountNumber: acc.account_number || "",
    }));
    setFormDataList(mapped);
  }, [companyData]);

  const handleCloseEdit = () => {
    setOpenEdit(false);
    setEditIndex(-1);
  };

  const handleOpenEdit = (index: number) => {
    setEditIndex(index);
    setOpenEdit(true);
  };

  const handleUpdate = (data: DataFormBankAcc) => {
    setFormDataList((prev) => {
      const newList = [...prev];
      if (editIndex >= 0 && editIndex < newList.length) {
        newList[editIndex] = data;
      }
      return newList;
    });
    updateBankAcc(data, editIndex.toString(), "step2_bank_accounts");
    handleCloseEdit();
  };

  const handleInsert = (data: DataFormBankAcc) => {
    setFormDataList((prev) => [...prev, data]);
    setOpenInsert(false);
  };

  return (
    <div className="md:border border-[#DEDDFF] rounded-[12px] md:p-4 bg-white">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 md:gap-0 mb-4">
        <h6 className="text-md md:text-lg !font-bold !text-[#202020]">
          ບັນຊີສຳລັບການນຳເຂົ້າ ແລະ ສົ່ງອອກ
        </h6>
        <Button
          variant="outlined"
          startIcon={<AddOutlined />}
          className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !px-6 !normal-case !bg-white !w-full md:!w-auto"
          onClick={() => setOpenInsert(true)}
          data-testid="btn-add-bank-account"
        >
          ເພີ່ມບັນຊີທະນາຄານ
        </Button>
      </div>

      {/* Table for Desktop */}
      <div className="hidden lg:block">
        <TableContainer
          component={Paper}
          elevation={0}
          className="border border-[#DEDDFF] !rounded-xl"
        >
          <Table sx={{ minWidth: 650 }} aria-label="bank account table">
            <TableHead className="bg-[#F8FAFF]">
              <TableRow>
                <TableCell className="!text-[#616161]">
                  ລ/ດ
                  <br />
                  No.
                </TableCell>
                <TableCell className="!text-[#616161]">
                  ຊື່ທະນາຄານ
                  <br />
                  Bank Name
                </TableCell>
                <TableCell className="!text-[#616161]">
                  ຊື່ບັນຊີ
                  <br />
                  Account Name
                </TableCell>
                <TableCell className="!text-[#616161]">
                  ເລກບັນຊີ
                  <br />
                  Account Number
                </TableCell>
                <TableCell className="!text-[#616161]">
                  ປະເພດບັນຊີ
                  <br />
                  Account Type
                </TableCell>

                <TableCell className="!text-[#616161]">
                  ສະຖານະ
                  <br />
                  Status
                </TableCell>
                <TableCell className="!text-[#616161]" align="center">
                  ຈັດການ
                  <br />
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {formDataList?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="!text-center">
                    ບໍ່ມີຂໍ້ມູນ
                  </TableCell>
                </TableRow>
              ) : (
                formDataList?.map((row, index) => (
                  <TableRow
                    key={"key" + index}
                    sx={{
                      "&:last-child td, &:last-child th": { border: 0 },
                      "&:hover": { backgroundColor: "#f9f9f9" },
                    }}
                    hover
                  >
                    <TableCell
                      component="th"
                      scope="row"
                      className="!text-[#202020]"
                    >
                      {index + 1}.
                    </TableCell>
                    <TableCell>
                      <Box className="flex items-center gap-3">
                        {/* <div className="w-10 h-10 relative flex-shrink-0">
                            <Image
                              src={Logo}
                              alt="Bank Logo"
                              fill
                              className="object-contain"
                            />
                          </div> */}
                        <div>
                          <Typography className="!text-sm !font-bold !text-[#202020]">
                            {row?.bankName}
                          </Typography>
                        </div>
                      </Box>
                    </TableCell>
                    <TableCell className="!text-[#202020] !font-medium">
                      {row?.accountName}
                    </TableCell>

                    <TableCell>
                      <Box className="flex items-center gap-2">
                        <Chip
                          label={row.currency}
                          size="small"
                          className={`!rounded-md !font-bold ${getColorCurrency(row.currency)}`}
                        />
                        <Typography className="!text-[#202020] !font-medium">
                          {row?.accountNumber}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell className="!text-[#202020] !font-medium">
                      {row?.accountType}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={getTextStatus(
                          companyData?.company_verification?.section_approvals
                            ?.step2_bank_accounts?.[index]?.status || "",
                        )}
                        className={`${getColorStatus(
                          companyData?.company_verification?.section_approvals
                            ?.step2_bank_accounts?.[index]?.status || "",
                        )} !font-medium !rounded-full`}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Box className="flex items-center justify-end gap-2">
                        <Button
                          variant="outlined"
                          startIcon={<EditOutlined />}
                          size="small"
                          className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50"
                          onClick={() => handleOpenEdit(index)}
                          data-testid="edit-button"
                        >
                          ແກ້ໄຂ
                        </Button>
                        <Button
                          variant="outlined"
                          startIcon={<DeleteOutline />}
                          size="small"
                          className="!rounded-xl !border-[#FEC4C4] !text-[#EF4444] !normal-case !bg-white hover:!bg-red-50"
                          data-testid="delete-button"
                          onClick={() => handleDelete(handleCloseEdit)}
                        >
                          ລຶບ
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </div>

      {/* Mobile Card View */}
      <div className="lg:hidden space-y-4">
        {formDataList?.length === 0 ? (
          <div className="flex items-center justify-center">
            <Typography className="!text-sm !font-bold !text-[#202020]">
              ບໍ່ມີຂໍ້ມູນ
            </Typography>
          </div>
        ) : (
          formDataList?.map((row, idx) => (
            <div
              key={"bank-account-mobile-" + idx}
              className="border border-[#DEDDFF] rounded-xl p-4 bg-white"
            >
              <div className="flex items-start gap-3 mb-4">
                {/* <div className="w-10 h-10 relative flex-shrink-0">
                <Image
                  src={Logo}
                  alt="Bank Logo"
                  fill
                  className="object-contain"
                />
              </div> */}
                <div>
                  <Typography className="!text-sm !font-bold !text-[#202020]">
                    {row.bankName || "-"}
                  </Typography>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <Typography className="text-xs text-[#616161] mb-1">
                    ຊື່ບັນຊີ
                  </Typography>
                  <Typography className="text-sm font-medium text-[#202020]">
                    {row?.accountName || "-"}
                  </Typography>
                </div>

                <div>
                  <Typography className="text-xs text-[#616161] mb-1">
                    ເລກບັນຊີ
                  </Typography>
                  <Box className="flex items-center gap-2">
                    <Chip
                      label={row.currency}
                      size="small"
                      className={`!rounded-md !font-bold ${getColorCurrency(row.currency)}`}
                    />
                    <Typography className="text-sm font-medium text-[#202020]">
                      {row?.accountNumber || "-"}
                    </Typography>
                  </Box>
                </div>

                <div>
                  <Typography className="text-xs text-[#616161] mb-1">
                    ປະເພດບັນຊີ
                  </Typography>
                  <Typography className="text-sm font-medium text-[#202020]">
                    {row?.accountType || "-"}
                  </Typography>
                </div>

                <div>
                  <Typography className="text-xs text-[#616161] mb-1">
                    ສະຖານະ
                  </Typography>
                  <Chip
                    label={getTextStatus(
                      companyData?.company_verification?.section_approvals
                        ?.step2_bank_accounts?.[idx]?.status || "",
                    )}
                    size="small"
                    className={`${getColorStatus(
                      companyData?.company_verification?.section_approvals
                        ?.step2_bank_accounts?.[idx]?.status || "",
                    )} !font-medium !rounded-full`}
                  />
                </div>

                <div className="pt-3 border-t border-[#DEDDFF] flex gap-3">
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<EditOutlined />}
                    className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white"
                    onClick={() => handleOpenEdit(idx)}
                    data-testid="edit-button-mobile"
                  >
                    ແກ້ໄຂ
                  </Button>
                  <Button
                    fullWidth
                    variant="outlined"
                    startIcon={<DeleteOutline />}
                    className="!rounded-xl !border-[#FEC4C4] !text-[#EF4444] !normal-case !bg-white"
                    data-testid="delete-button-mobile"
                    onClick={() => handleDelete(handleCloseEdit)}
                  >
                    ລຶບ
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* dialog insert */}
      <Dialog
        open={openInsert}
        onClose={() => setOpenInsert(false)}
        maxWidth="md"
        fullWidth
        className="!rounded-xl"
      >
        <DialogTitle className="!font-bold !text-primary flex items-center justify-between">
          ເພີ່ມບັນຊີທະນາຄານ
          <IconButton
            onClick={() => setOpenInsert(false)}
            size="small"
            data-testid="close-dialog"
          >
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <FormBankacc
            onClose={() => setOpenInsert(false)}
            isInsert={true}
            onUpdate={handleInsert}
          />
        </DialogContent>
      </Dialog>

      {/* dialog edit */}
      <Dialog
        open={openEdit}
        onClose={handleCloseEdit}
        maxWidth="md"
        fullWidth
        className="!rounded-xl"
      >
        <DialogTitle className="!font-bold !text-primary flex items-center justify-between">
          ແກ້ໄຂບັນຊີທະນາຄານ
          <IconButton
            onClick={handleCloseEdit}
            size="small"
            data-testid="close-dialog"
          >
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Box className="pt-2">
            <FormBankacc
              onClose={handleCloseEdit}
              isInsert={false}
              initialData={editIndex >= 0 ? formDataList[editIndex] : undefined}
              onUpdate={handleUpdate}
            />
          </Box>
        </DialogContent>
      </Dialog>
    </div>
  );
}

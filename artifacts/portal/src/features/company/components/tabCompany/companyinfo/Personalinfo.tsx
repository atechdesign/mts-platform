"use client";
import React, { useState } from "react";
import {
  Box,
  Typography,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import { EditOutlined, CloseRounded } from "@mui/icons-material";
import CardFile from "@/shared/components/global/CardFile";
import { useCompanyInfo } from "@/features/company/hook/useCompanyInfo";
import {
  formatDate,
  getColorStatus,
  getFileTypeFromPath,
  getImage,
  getTextStatus,
} from "@/shared/hooks/global";
import FormPersonalInfo from "./FormPersonalInfo";

export default function Personalinfo() {
  const { companyData } = useCompanyInfo();
  const [openEdit, setOpenEdit] = useState(false);

  const handleOpenEdit = () => {
    setOpenEdit(true);
  };

  const handleCloseEdit = () => {
    setOpenEdit(false);
  };
  return (
    <div className="md:border border-[#DEDDFF] rounded-[12px] md:p-4">
      <Box className="w-full">
        {/* Header Section */}
        <Box className="flex justify-between items-center mb-6">
          <Box className="flex items-center gap-4">
            <h6 className="text-md md:text-lg !font-bold !text-[#202020]">
              ຂໍ້ມູນສ່ວນບຸກຄົນ
            </h6>
            <Chip
              label={getTextStatus(
                companyData?.regis_request?.request_status || "",
              )}
              className={`!font-medium !rounded-lg ${getColorStatus(
                companyData?.regis_request?.request_status || "",
              )}`}
            />
          </Box>
          <Button
            size="small"
            variant="outlined"
            startIcon={<EditOutlined />}
            className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !px-6 !normal-case !bg-white"
            onClick={handleOpenEdit}
          >
            ແກ້ໄຂ
          </Button>
        </Box>

        {/* Main Content Card */}
        <Box className="p-6 border border-[#DEDDFF] rounded-xl">
          {/* Company Owner Info Section */}
          <Box className="mb-8">
            <Typography className="!font-bold !text-[#202020] !mb-4">
              ຂໍ້ມູນເຈົ້າຂອງບໍລິສັດ
            </Typography>

            <Box className="mb-4">
              <Typography className=" text-[#616161] !mb-1">
                ຊື່ ແລະ ນາມສະກຸນ
              </Typography>
              <Typography className="!font-bold text-[#202020]">
                {companyData?.regis_request?.first_name_of_owner || "-"}{" "}
                {companyData?.regis_request?.last_name_of_owner || "-"}
              </Typography>
            </Box>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Typography className=" text-[#616161] !mb-1">
                  ເບີໂທຕິດຕໍ່ (ບໍລິສັດ/ສ່ວນຕົວ) ຫຼື WhatsApp
                </Typography>
                <Typography className="!font-bold text-[#202020]">
                  {companyData?.regis_request?.phone_of_owner || "-"}
                </Typography>
              </div>
              <div>
                <Typography className=" text-[#616161] !mb-1">
                  ທີ່ຢູ່ປັດຈຸບັນ
                </Typography>
                <Typography className="!font-bold text-[#202020]">
                  {companyData?.regis_request?.address || "-"}
                </Typography>
              </div>
            </div>
          </Box>

          {/* Identity Verification Section */}
          <Box>
            <Typography className="!font-bold !text-[#202020] !mb-4">
              ເອກະສານຢືນຢັນຕົວຕົນ
            </Typography>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <Typography className=" text-[#616161] !mb-1">
                  ເລກທີບັດປະຈຳຕົວ
                </Typography>
                <Typography className="!font-bold text-[#202020]">
                  {companyData?.regis_request?.identify_code || "-"}
                </Typography>
              </div>
              <div>
                <Typography className=" text-[#616161] !mb-1">
                  ວັນທີໝົດອາຍຸ
                </Typography>
                <Typography className="!font-bold text-[#202020]">
                  {formatDate(companyData?.regis_request?.identify_exp || "") ||
                    "-"}
                </Typography>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div>
                <Typography className="text-[#616161] !mb-2">
                  ໄຟລ໌ບັດປະຈຳຕົວ
                </Typography>
                {companyData?.regis_request?.identify_img && (
                  <CardFile
                    fileType={getFileTypeFromPath(
                      companyData?.regis_request?.identify_img || "",
                    )}
                    fileName="ບັດປະຈຳຕົວ.pdf"
                    fileSize={344000}
                    fileUrl={
                      getImage(
                        companyData?.regis_request?.identify_img || "",
                      ) || ""
                    }
                  />
                )}
                {!companyData?.regis_request?.identify_img && (
                  <Typography className="!font-bold text-[#202020]">
                    ບໍ່ມີຂໍ້ມູນ
                  </Typography>
                )}
              </div>
              <div>
                <Typography className="text-[#616161] !mb-2">
                  ຮູບພາບຢືນຢັນຕົວຕົນ
                </Typography>
                {companyData?.regis_request?.identify_with_person_img && (
                  <CardFile
                    fileType={getFileTypeFromPath(
                      companyData?.regis_request?.identify_with_person_img ||
                        "",
                    )}
                    fileName="Photo.jpg"
                    fileSize={422000}
                    fileUrl={
                      getImage(
                        companyData?.regis_request?.identify_with_person_img ||
                          "",
                      ) || ""
                    }
                  />
                )}
                {!companyData?.regis_request?.identify_with_person_img && (
                  <Typography className="!font-bold text-[#202020]">
                    ບໍ່ມີຂໍ້ມູນ
                  </Typography>
                )}
              </div>
            </div>
          </Box>
        </Box>
      </Box>

      {/* Edit Dialog */}
      <Dialog open={openEdit} onClose={handleCloseEdit} maxWidth="md" fullWidth>
        <DialogTitle className="!font-bold flex items-center justify-between !text-primary">
          ແກ້ໄຂຂໍ້ມູນສ່ວນບຸກຄົນ
          <IconButton onClick={handleCloseEdit} size="small">
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Box className="pt-2">
            <FormPersonalInfo onClose={handleCloseEdit} />
          </Box>
        </DialogContent>
      </Dialog>
    </div>
  );
}

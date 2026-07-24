"use client";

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
import Image from "next/image";
import CardFile from "@/shared/components/global/CardFile";
import { useCompanyInfo } from "@/features/company/hook/useCompanyInfo";
import {
  getColorStatus,
  getFileTypeFromPath,
  getImage,
  getTextStatus,
} from "@/shared/hooks/global";
import TableDetailCpn from "@/features/register/components/TableDetailCpn";
import { useEffect, useState } from "react";
import FormEnterpriseInfo from "./FormEnterpriseInfo";

export default function Enterpriseinfo() {
  const { companyData, dataUser, companyInfo, getDataCompanyID } =
    useCompanyInfo();
  const [openEdit, setOpenEdit] = useState(false);

  const handleOpenEdit = () => {
    setOpenEdit(true);
  };

  const handleCloseEdit = () => {
    setOpenEdit(false);
  };

  useEffect(() => {
    getDataCompanyID();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataUser]);

  return (
    <div className="md:border border-[#DEDDFF] rounded-[12px] md:p-4">
      <Box className="w-full">
        {/* Header Section */}
        <Box className="flex justify-between items-center mb-6">
          <Box className="flex items-center gap-4">
            <h6 className="text-md md:text-lg !font-bold !text-[#202020]">
              ຂໍ້ມູນວິສາຫະກິດ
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

        <TableDetailCpn companyInfo={companyInfo} />

        {/* Logo Section */}
        <Box className="my-8 text-center md:text-left">
          <Typography className="!text-sm text-[#616161] mb-2">
            ໂລໂກ້ບໍລິສັດ
          </Typography>
          <div className="w-[100px] h-[100px] my-2 mx-auto md:mx-0">
            {companyData?.regis_request?.logo_company ? (
              <Image
                src={
                  getImage(companyData?.regis_request?.logo_company || "") || ""
                }
                alt="Logo"
                width={100}
                height={100}
              />
            ) : (
              <p className="text-sm">ບໍ່ມີຮູບໂປຣໄຟລ</p>
            )}
          </div>
        </Box>

        {/* Contact Info */}
        <div className="mb-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Typography className="text-[#616161] !mb-1">
              ຂໍ້ມູນເບີໂທລະສັບທີ່ຢູ່ໃນທະບຽນວິສາහະກິດ
            </Typography>
            <Typography className="!font-bold text-[#202020]">
              {companyData?.regis_request?.phone_of_business || "-"}
            </Typography>
          </div>
          <div>
            <Typography className="text-[#616161] !mb-1">
              ອີເມວ (ຖ້າມີ)
            </Typography>
            <Typography className="!font-bold text-[#202020]">
              {companyData?.regis_request?.email_of_business || "-"}
            </Typography>
          </div>
        </div>

        {/* Document Section */}
        <p className="text-[#616161] !mb-1">ໃບທະບຽນວິສາຫະກິດ</p>
        {companyData?.regis_request?.business_id_img && (
          <CardFile
            fileType={getFileTypeFromPath(
              companyData?.regis_request?.business_id_img || "",
            )}
            fileName="Document.pdf"
            fileSize={123456}
            fileUrl={
              getImage(companyData?.regis_request?.business_id_img || "") || ""
            }
          />
        )}
        {!companyData?.regis_request?.business_id_img && (
          <p className="!mb-1 text-sm">ບໍ່ມີເອກະສານ</p>
        )}
      </Box>

      {/* Edit Dialog */}
      <Dialog open={openEdit} onClose={handleCloseEdit} maxWidth="md" fullWidth>
        <DialogTitle className="!font-bold flex items-center justify-between !text-primary">
          ແກ້ໄຂຂໍ້ມູນວິສາຫະກິດ
          <IconButton onClick={handleCloseEdit} size="small">
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Box className="pt-2">
            <FormEnterpriseInfo onClose={handleCloseEdit} />
          </Box>
        </DialogContent>
      </Dialog>
    </div>
  );
}

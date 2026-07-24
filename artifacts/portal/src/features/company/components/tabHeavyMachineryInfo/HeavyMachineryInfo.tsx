"use client";

import {
  AddOutlined,
  CloseOutlined,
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
import Image from "next/image";
import IconPdf from "@/assets/icons/register/iconPdf.png";
import IconImage from "@/assets/icons/register/incon-image.png";
// Using a placeholder for machinery image
import { useEffect, useState } from "react";
import FormHeavyMachineryInfo from "./FormHeavyMachineryInfo";
import { useCompanyInfo } from "../../hook/useCompanyInfo";
import { getFileTypeFromPath, getImage } from "@/shared/hooks/global";
import OpenFile from "@/shared/components/global/OpenFile";

interface MachineryData {
  id: number;
  image_file: string;
  nameEn: string;
  nameLo: string;
  brand: string;
  model: string;
  year: string;
  serialNumber: string;
  status: string;
  related_documents: string[];
}

export default function HeavyMachineryInfo() {
  const { companyData } = useCompanyInfo();
  const [machineryData, setMachineryData] = useState<MachineryData[]>([]);
  const [isEditMachinery, setIsEditMachinery] = useState(false);
  const [isAddMachinery, setIsAddMachinery] = useState(false);
  const getDataMachinery = () => {
    const body =
      companyData?.company_verification?.step5?.machinery?.map(
        (item, index) => ({
          id: index + 1,
          image_file: getImage(item.image_file) || "",
          nameEn: item.machinery_name,
          nameLo: item.machinery_name,
          brand: item.machinery_brand,
          model: item.model,
          year: item.production_year,
          serialNumber: item.serial_number,
          status:
            companyData?.company_verification?.section_approvals
              ?.step5_machinery?.[index]?.status || "",
          related_documents: item.related_documents,
        })
      ) || [];
    setMachineryData(body);
  };

  const [openFile, setOpenFile] = useState(false);
  const [fileUrl, setFileUrl] = useState("");
  const [fileType, setFileType] = useState(0);
  const onClickOpenFile = (url: string, type: number) => {
    if (!url) return;
    const seturl = getImage(url);
    setFileUrl(seturl || "");
    setFileType(type);
    setOpenFile(true);
  };
  useEffect(() => {
    getDataMachinery();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyData]);
  return (
    <div className="bg-white rounded-[12px] shadow-company p-4 md:p-6">
      <div className=" flex justify-between items-center mb-4">
        <h4 className=" text-md md:text-lg !font-bold !text-[#202020]">
          ຂໍ້ມູນເຄື່ອງຈັກ
        </h4>
        {/* btn addHeavyMachinery */}
        <Button
          disabled={isEditMachinery || isAddMachinery}
          size="small"
          variant="outlined"
          startIcon={<AddOutlined />}
          className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !px-6 !normal-case !bg-white"
          onClick={() => setIsAddMachinery(true)}
        >
          ເພີ່ມເຄື່ອງຈັກ
        </Button>
      </div>
      {/* Table for Desktop */}

      <div className="hidden md:block">
        <TableContainer
          component={Paper}
          elevation={0}
          className="border border-[#DEDDFF] !rounded-xl"
        >
          <Table sx={{ minWidth: 650 }} aria-label="machinery table">
            <TableHead className="bg-[#F8FAFF]">
              <TableRow>
                <TableCell className="!text-[#616161] !font-bold">
                  ລ/ດ
                </TableCell>
                <TableCell className="!text-[#616161] !font-bold">
                  ຂໍ້ມູນເຄື່ອງຈັກ
                </TableCell>
                <TableCell className="!text-[#616161] !font-bold">
                  ຍີ່ຫໍ້ເຄື່ອງຈັກ
                </TableCell>
                <TableCell className="!text-[#616161] !font-bold">
                  ລຸ້ນ
                </TableCell>
                <TableCell className="!text-[#616161] !font-bold">
                  ປີທີ່ຜະລິດ
                </TableCell>
                <TableCell className="!text-[#616161] !font-bold">
                  ໝາຍເລກເຄື່ອງຈັກ
                </TableCell>
                <TableCell className="!text-[#616161] !font-bold">
                  ເອກະສານ
                </TableCell>
                <TableCell className="!text-[#616161] !font-bold">
                  ສະຖານະ
                </TableCell>
                <TableCell className="!text-[#616161] !font-bold" align="right">
                  ຈັດການ
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {machineryData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} align="center">
                    ບໍ່ມີຂໍ້ມູນ
                  </TableCell>
                </TableRow>
              ) : (
                machineryData.map((row, index) => (
                  <TableRow
                    key={row.id}
                    hover
                    sx={{
                      "&:last-child td, &:last-child th": { border: 0 },
                      "&:hover": { backgroundColor: "#f9f9f9" },
                    }}
                  >
                    <TableCell className="!text-[#202020]">
                      {index + 1}.
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 relative flex-shrink-0 bg-gray-100 rounded-lg">
                          {/* Placeholder for Machinery Image */}
                          <Image
                            src={row?.image_file || ""}
                            alt={row.nameEn}
                            fill
                            className="object-contain p-1"
                          />
                        </div>
                        <div>
                          <Typography className="!text-sm !font-bold !text-[#202020]">
                            {row.nameEn}
                          </Typography>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="!text-[#202020]">
                      {row.brand}
                    </TableCell>
                    <TableCell className="!text-[#202020]">
                      {row.model}
                    </TableCell>
                    <TableCell className="!text-[#202020]">
                      {row.year}
                    </TableCell>
                    <TableCell className="!text-[#202020]">
                      {row.serialNumber}
                    </TableCell>
                    <TableCell className="text-center">
                      <Image
                        onClick={() =>
                          onClickOpenFile(
                            row?.related_documents?.[0] || "",
                            getFileTypeFromPath(
                              row?.related_documents?.[0] || ""
                            )
                          )
                        }
                        src={
                          getFileTypeFromPath(
                            row?.related_documents?.[0] || ""
                          ) === 1
                            ? IconImage
                            : IconPdf
                        }
                        alt="image"
                        width={28}
                        height={28}
                        className="object-contain cursor-pointer"
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label="-"
                        className="!font-medium !rounded-full"
                        size="small"
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Box className="flex items-center justify-end gap-2">
                        <Button
                          onClick={() => setIsEditMachinery(true)}
                          variant="outlined"
                          startIcon={<EditOutlined />}
                          size="small"
                          className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50"
                        >
                          ແກ້ໄຂ
                        </Button>
                        <Button
                          variant="outlined"
                          startIcon={<DeleteOutline />}
                          size="small"
                          className="!rounded-xl !border-[#FEC4C4] !text-[#EF4444] !normal-case !bg-white hover:!bg-red-50"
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
      <div className="md:hidden space-y-4">
        {machineryData.length === 0 ? (
          <div className="flex items-center justify-center">
            <Typography className="!text-sm !text-[#616161]">
              ຄໍາມື້ນບໍ່ພົບ
            </Typography>
          </div>
        ) : (
          machineryData.map((row) => (
            <div
              key={row.id}
              className="border border-[#DEDDFF] rounded-xl p-4 bg-white"
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="w-12 h-12 relative flex-shrink-0 bg-gray-100 rounded-lg">
                  <Image
                    src={row?.image_file || ""}
                    alt={row.nameEn}
                    fill
                    className="object-contain p-1"
                  />
                </div>
                <div>
                  <Typography className="!text-sm !font-bold !text-[#202020]">
                    {row.nameEn}
                  </Typography>
                </div>
              </div>

              <div className="space-y-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#616161]">ຍີ່ຫໍ້:</span>
                  <span className="text-[#202020] font-medium">
                    {row.brand}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#616161]">ລຸ້ນ:</span>
                  <span className="text-[#202020] font-medium">
                    {row.model}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#616161]">ປີທີ່ຜະລິດ:</span>
                  <span className="text-[#202020] font-medium">{row.year}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#616161]">ໝາຍເລກເຄື່ອງຈັກ:</span>
                  <span className="text-[#202020] font-medium">
                    {row.serialNumber}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#616161]">ເອກະສານ:</span>
                  <Image
                    onClick={() =>
                      onClickOpenFile(
                        row?.related_documents?.[0] || "",
                        getFileTypeFromPath(row?.related_documents?.[0] || "")
                      )
                    }
                    src={
                      getFileTypeFromPath(row?.related_documents?.[0] || "") ===
                      1
                        ? IconPdf
                        : IconImage
                    }
                    alt="image"
                    width={24}
                    height={24}
                    className="object-contain cursor-pointer"
                  />
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[#616161]">ສະຖານະ:</span>
                  <Chip
                    label="-"
                    className="!font-medium !rounded-full"
                    size="small"
                  />
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-[#DEDDFF] flex gap-3">
                <Button
                  onClick={() => setIsEditMachinery(true)}
                  fullWidth
                  variant="outlined"
                  startIcon={<EditOutlined />}
                  className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white"
                >
                  ແກ້ໄຂ
                </Button>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<DeleteOutline />}
                  className="!rounded-xl !border-[#FEC4C4] !text-[#EF4444] !normal-case !bg-white"
                >
                  ລຶບ
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* dialog edit machinery */}
      <Dialog
        open={isEditMachinery}
        onClose={() => setIsEditMachinery(false)}
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
        maxWidth="md"
        fullWidth
      >
        <DialogTitle
          id="alert-dialog-title"
          className="flex justify-between items-center text-primary font-bold"
        >
          ແກ້ໄຂຂໍ້ມູນການລົງທະບຽນ
          <IconButton size="small" onClick={() => setIsEditMachinery(false)}>
            <CloseOutlined />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <FormHeavyMachineryInfo onClose={() => setIsEditMachinery(false)} />
        </DialogContent>
      </Dialog>

      {/* dialog add machinery */}
      <Dialog
        open={isAddMachinery}
        onClose={() => setIsAddMachinery(false)}
        aria-labelledby="alert-dialog-title"
        aria-describedby="alert-dialog-description"
        maxWidth="md"
        fullWidth
      >
        <DialogTitle
          id="alert-dialog-title"
          className="flex justify-between items-center text-primary font-bold"
        >
          ເພີ່ມເຄື່ອງຈັກ
          <IconButton size="small" onClick={() => setIsAddMachinery(false)}>
            <CloseOutlined />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <FormHeavyMachineryInfo onClose={() => setIsAddMachinery(false)} />
        </DialogContent>
      </Dialog>

      {/* open file */}
      <OpenFile
        fileUrl={fileUrl}
        fileType={fileType}
        open={openFile}
        onClose={() => setOpenFile(false)}
      />
    </div>
  );
}

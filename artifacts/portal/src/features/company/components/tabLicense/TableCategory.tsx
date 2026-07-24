"use client";
import {
  Box,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import Image from "next/image";
import IconPdf from "@/assets/icons/register/iconPdf.png";
import IconImag from "@/assets/icons/register/incon-image.png";
import {
  getColorStatus,
  getFileTypeFromPath,
  getImage,
  getTextStatus,
} from "@/shared/hooks/global";
import { useState } from "react";
import OpenFile from "@/shared/components/global/OpenFile";

interface LicenseData {
  id: number;
  item: string;
  number: string;
  date: string;
  document: {
    url: string;
  };
  status: string;
}
interface Props {
  data: LicenseData[];
}
export default function TableCategory({ data }: Readonly<Props>) {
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

  return (
    <div>
      {/* Table for Desktop */}
      <div className="hidden md:block">
        <TableContainer
          component={Paper}
          elevation={0}
          className="border border-[#DEDDFF] !rounded-xl"
        >
          <Table sx={{ minWidth: 650 }} aria-label="license table">
            <TableHead className="bg-[#F9FAFB]">
              <TableRow>
                <TableCell className="!text-[#616161]">ລາຍການ</TableCell>
                <TableCell className="!text-[#616161]">ເລກທີ</TableCell>
                <TableCell className="!text-[#616161]">ວັນທີ</TableCell>
                <TableCell className="!text-[#616161]">
                  ເອກະສານ (Document)
                </TableCell>
                <TableCell className="!text-[#616161]" align="right">
                  ສະຖານະ (Status)
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                {data.length === 0 && (
                  <TableCell colSpan={5} align="center">
                    <Typography variant="body2" color="textSecondary">
                      ຕໍ່ບໍ່ມີຂໍ້ມູນ
                    </Typography>
                  </TableCell>
                )}
              </TableRow>
              {data.map((row, idx) => (
                <TableRow
                  key={row.id}
                  sx={{
                    "&:last-child td, &:last-child th": { border: 0 },
                    "&:hover": { backgroundColor: "#f9f9f9" },
                  }}
                  hover
                >
                  <TableCell className="!text-[#202020] !font-medium">
                    {idx + 1}. {row.item}
                  </TableCell>
                  <TableCell className="!text-[#202020]">
                    {row.number}
                  </TableCell>
                  <TableCell className="!text-[#202020]">{row.date}</TableCell>
                  <TableCell>
                    <Box
                      className="flex items-center gap-3 cursor-pointer"
                      onClick={() =>
                        onClickOpenFile(
                          row?.document?.url || "",
                          getFileTypeFromPath(row?.document?.url || "")
                        )
                      }
                    >
                      <div className="w-10 h-10 rounded-full bg-white border border-[#DEDDFF] flex items-center justify-center flex-shrink-0">
                        <Image
                          src={
                            getFileTypeFromPath(row?.document?.url || "") === 1
                              ? IconImag
                              : IconPdf
                          }
                          alt="image"
                          width={24}
                          height={24}
                          className="object-contain"
                        />
                      </div>
                      <p className="text-[#202020]">Document</p>
                    </Box>
                  </TableCell>
                  <TableCell align="right">
                    <Chip
                      label={getTextStatus(row?.status)}
                      className={`!rounded-full !font-medium ${getColorStatus(row?.status)}`}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </div>
      {/* Mobile Card View */}
      <div className="md:hidden space-y-4">
        {data.length === 0 && (
          <div className="flex items-center justify-center">
            <Typography variant="body2" color="textSecondary">
              ຕໍ່ບໍ່ມີຂໍ້ມູນ
            </Typography>
          </div>
        )}
        {data.map((row) => (
          <div
            key={row.id}
            className="border border-[#DEDDFF] rounded-xl p-4 bg-white"
          >
            <div className="flex justify-between items-start mb-3">
              <Typography className="!font-bold !text-[#202020]">
                {row.item}
              </Typography>
              <Chip
                label="-"
                size="small"
                className={`!rounded-full !font-medium`}
              />
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#616161]">ເລກທີ:</span>
                <span className="text-[#202020] font-medium">{row.number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#616161]">ວັນທີ:</span>
                <span className="text-[#202020] font-medium">{row.date}</span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-[#DEDDFF]">
              <Box
                className="flex items-center gap-3 cursor-pointer"
                onClick={() =>
                  onClickOpenFile(
                    row?.document?.url || "",
                    getFileTypeFromPath(row?.document?.url || "")
                  )
                }
              >
                <div className="w-10 h-10 rounded-full bg-white border border-[#DEDDFF] flex items-center justify-center flex-shrink-0">
                  <Image
                    src={
                      getFileTypeFromPath(row?.document?.url || "") === 1
                        ? IconImag
                        : IconPdf
                    }
                    alt="iamge"
                    width={24}
                    height={24}
                    className="object-contain"
                  />
                </div>
                <p className="text-[#202020]">Document</p>
              </Box>
            </div>
          </div>
        ))}
      </div>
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

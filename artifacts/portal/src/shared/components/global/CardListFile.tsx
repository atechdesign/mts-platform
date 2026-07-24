"use client";
import Open from "@/assets/icons/register/open.svg";
import Delete from "@/assets/icons/register/delete.svg";
import IconPdf from "@/assets/icons/register/iconPdf.png";
import IconImage from "@/assets/icons/register/incon-image.png";
import Image from "next/image";
import { formatBytes } from "@/shared/hooks/global";
import { Box } from "@mui/material";
interface DataCard {
  fileType: number;
  fileName: string;
  fileSize: number;
  openFile: () => void;
  deleteFile: () => void;
}
export default function CardListFile(props: Readonly<DataCard>) {
  const { fileType, fileName, fileSize, openFile, deleteFile } = props;
  return (
    <div>
      <div className="p-3 border-[#DEDDFF] border bg-[#F8FAFF] rounded-lg flex justify-between items-center hover:bg-slate-50">
        <div className="flex items-center gap-2">
          <Image
            src={fileType === 1 ? IconImage : IconPdf}
            height={40}
            width={40}
            className="w-10 h-10"
            alt="icon-file"
          />
          <div className="text-sm">
            <p>{fileName}</p>
            <p>{formatBytes(fileSize, 2)}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Box
            onClick={openFile}
            className="border-2 h-10 w-10 flex justify-center items-center cursor-pointer border-[#DEDDFF] rounded-xl active:bg-blue-50"
            data-testid={`open-file-button-${fileName}`}
          >
            <Image
              src={Open}
              height={14}
              width={22}
              className="w-7 h-4"
              alt="icon-open"
            />
          </Box>
          <Box
            onClick={deleteFile}
            className="border-2 h-10 w-10 flex justify-center items-center cursor-pointer border-[#FFECEC] rounded-xl active:bg-red-50"
            data-testid={`delete-file-button-${fileName}`}
          >
            <Image
              src={Delete}
              height={22}
              width={22}
              className="w-7 h-7"
              alt="icon-open"
            />
          </Box>
        </div>
      </div>
    </div>
  );
}

"use client";
import Image from "next/image";
import {
  CallOutlined,
  DeleteOutlineOutlined,
  EditOutlined,
  EmailOutlined,
} from "@mui/icons-material";
import { Assistant } from "@/shared/types/register";
interface CardAssistantProps {
  assistant: Assistant;
  onEdit?: () => void;
  onDelete?: () => void;
  index: number;
}
export default function CardAssistant({
  assistant,
  onEdit,
  onDelete,
  index,
}: Readonly<CardAssistantProps>) {
  const { file, name, lastName, position, email, code_phone, phone } =
    assistant;
  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h5 className=" font-bold text-md md:text-[20px] text-[#202020]">
          ຜູ້ຊ່ວຍ#{index}
        </h5>
        <div className="flex items-center gap-2">
          <button
            onClick={onEdit}
            className="text-primary hover:text-blue-800 border border-[#DEDDFF] rounded-[12px] p-2 hover:bg-[#F5F5F5] flex items-center gap-1"
            aria-label="close add assistant dialog"
            data-testid={`edit-assistant-button-${index}`}
          >
            <EditOutlined />
            ແກ້ໄຂ
          </button>
          <button
            onClick={onDelete}
            className="text-red-500 hover:text-red-700 border border-[#FEC4C4] rounded-[12px] p-2 hover:bg-[#FFF5F5] flex items-center gap-1 text-sm"
            aria-label="close add assistant dialog"
            data-testid={`delete-assistant-button-${index}`}
          >
            <DeleteOutlineOutlined />
            ລຶບ
          </button>
        </div>
      </div>
      <div className="flex gap-4">
        <div className=" overflow-hidden border border-[#DEDDFF] rounded-full h-[100px] md:h-[140px] w-[100px] md:w-[140px]">
          <Image
            src={file?.url || ""}
            alt="Assistant Image"
            height={140}
            width={140}
            className="h-[100px] md:h-[140px] w-[100px] md:w-[140px]"
          />
        </div>
        <div>
          <h4 className="text-[#202020] text-md md:text-[20px] font-bold">
            {name} {lastName}
          </h4>
          <p className="text-[#616161] text-sm md:text-md">{position}</p>
          <p className="text-[#616161] text-sm md:text-md mt-1">
            <EmailOutlined color="primary" className="!mr-1" /> {email}
          </p>
          <p className="text-[#616161] text-sm md:text-md">
            <CallOutlined color="primary" className="!mr-1" />{" "}
            {code_phone || ""} {phone}
          </p>
        </div>
      </div>
    </div>
  );
}

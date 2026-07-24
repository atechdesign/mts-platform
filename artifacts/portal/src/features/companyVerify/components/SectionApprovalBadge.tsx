"use client";
import { Chip } from "@mui/material";
import {
  CheckCircleRounded,
  CancelRounded,
  AccessTimeFilled,
} from "@mui/icons-material";

type Status =
  | "pending"
  | "approved"
  | "rejected"
  | "superseded"
  | string
  | null
  | undefined;

interface Props {
  status: Status;
  size?: "small" | "medium";
}

const LABELS: Record<string, string> = {
  pending: "ລໍຖ້າ",
  approved: "ອະນຸມັດແລ້ວ",
  rejected: "ປະຕິເສດ",
  superseded: "ສົ່ງໃໝ່",
  section_rejected: "ຕ້ອງສົ່ງໃໝ່",
  section_in_review: "ກຳລັງທົບທວນ",
  all_sections_approved: "ພ້ອມອະນຸມັດສຸດທ້າຍ",
};

export default function SectionApprovalBadge({
  status,
  size = "small",
}: Props) {
  const norm = (status ?? "pending").toLowerCase();
  const label = LABELS[norm] ?? norm;

  const isApprovedLike = norm === "approved" || norm === "all_sections_approved";
  const isRejectedLike = norm === "rejected" || norm === "section_rejected";

  const className = isApprovedLike
    ? "!bg-[#DDF6E8] !text-[#00C853]"
    : isRejectedLike
      ? "!bg-[#FFEBEE] !text-[#D32F2F]"
      : "!bg-[#FFF5E6] !text-[#FF9900]";

  const Icon = isApprovedLike
    ? CheckCircleRounded
    : isRejectedLike
      ? CancelRounded
      : AccessTimeFilled;

  return (
    <Chip
      size={size}
      className={className}
      label={label}
      icon={<Icon fontSize="small" />}
    />
  );
}

import { Badge } from "@/components/ui/badge";
import { CheckCircle2Icon, ClockIcon, XCircleIcon } from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";

type ApprovalStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "superseded"
  | "section_in_review"
  | "section_rejected"
  | "all_sections_approved"
  | string
  | null
  | undefined;

interface Props {
  status: ApprovalStatus;
  className?: string;
}

const labels: Record<string, { lo: string; en: string }> = {
  pending: { lo: "ລໍຖ້າ", en: "Pending" },
  approved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected" },
  superseded: { lo: "ສົ່ງໃໝ່", en: "Superseded" },
  section_in_review: { lo: "ກຳລັງທົບທວນ", en: "In Review" },
  section_rejected: { lo: "ຕ້ອງສົ່ງໃໝ່", en: "Needs Resubmit" },
  all_sections_approved: { lo: "ພ້ອມອະນຸມັດສຸດທ້າຍ", en: "Ready to Finalize" },
};

export function SectionApprovalBadge({ status, className }: Props) {
  const { language } = useLanguage();
  const lang = (language ?? "lo") as "lo" | "en";
  const norm = (status ?? "pending").toLowerCase();
  const label = labels[norm] ?? { lo: norm, en: norm };

  const variant =
    norm === "approved" || norm === "all_sections_approved"
      ? "default"
      : norm === "rejected" || norm === "section_rejected"
        ? "destructive"
        : "secondary";

  const Icon =
    norm === "approved" || norm === "all_sections_approved"
      ? CheckCircle2Icon
      : norm === "rejected" || norm === "section_rejected"
        ? XCircleIcon
        : ClockIcon;

  return (
    <Badge
      variant={variant}
      className={`gap-1 ${className ?? ""}`}
      data-testid={`approval-badge-${norm}`}
    >
      <Icon className="h-3 w-3" />
      {label[lang]}
    </Badge>
  );
}

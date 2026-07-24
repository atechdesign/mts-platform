import { Card } from "@/components/ui/card";
import {
  CheckCircle2Icon,
  ClockIcon,
  XCircleIcon,
  UserIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";

export interface TimelineEntry {
  id: number;
  stepOrder?: number;
  stepName?: string;
  sectionKey?: string;
  assignedRole?: string | null;
  status: string;
  comment?: string | null;
  actorName?: string | null;
  actorRole?: string | null;
  actedAt?: string | null;
}

interface Props {
  entries: TimelineEntry[];
  emptyLabel?: { lo: string; en: string };
}

const labels = {
  pending: { lo: "ລໍຖ້າ", en: "Pending" },
  approved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected" },
  superseded: { lo: "ສົ່ງໃໝ່", en: "Superseded" },
} as Record<string, { lo: string; en: string }>;

function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function iconFor(status: string) {
  switch (status) {
    case "approved":
      return <CheckCircle2Icon className="h-4 w-4 text-emerald-600" />;
    case "rejected":
      return <XCircleIcon className="h-4 w-4 text-destructive" />;
    case "superseded":
      return <XCircleIcon className="h-4 w-4 text-muted-foreground" />;
    default:
      return <ClockIcon className="h-4 w-4 text-amber-600" />;
  }
}

export function ApprovalTimeline({ entries, emptyLabel }: Props) {
  const { language } = useLanguage();
  const lang = (language ?? "lo") as "lo" | "en";

  if (entries.length === 0) {
    const empty = emptyLabel ?? {
      lo: "ຍັງບໍ່ມີຂັ້ນຕອນອະນຸມັດ",
      en: "No approval steps yet",
    };
    return (
      <Card className="p-4 text-sm text-muted-foreground">
        {empty[lang]}
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <ol className="space-y-3" data-testid="approval-timeline">
        {entries.map((e) => {
          const statusLabel = labels[e.status] ?? {
            lo: e.status,
            en: e.status,
          };
          return (
            <li
              key={e.id}
              className="flex gap-3 border-b last:border-b-0 pb-3 last:pb-0"
              data-testid={`approval-step-${e.id}`}
            >
              <div className="mt-0.5">{iconFor(e.status)}</div>
              <div className="flex-1 space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-medium">
                    {e.stepName ?? e.sectionKey ?? "—"}
                  </span>
                  {typeof e.stepOrder === "number" && (
                    <span className="text-xs text-muted-foreground">
                      #{e.stepOrder}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {statusLabel[lang]}
                  </span>
                  {e.assignedRole && (
                    <span className="text-xs text-muted-foreground">
                      [{e.assignedRole}]
                    </span>
                  )}
                </div>
                {e.actorName && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <UserIcon className="h-3 w-3" />
                    {e.actorName}
                    {e.actorRole && (
                      <span className="text-muted-foreground/70">
                        ({e.actorRole})
                      </span>
                    )}
                    <span className="text-muted-foreground/70">
                      · {formatDate(e.actedAt)}
                    </span>
                  </div>
                )}
                {e.comment && (
                  <div className="rounded bg-muted/40 px-2 py-1 text-sm">
                    {e.comment}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

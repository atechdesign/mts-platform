"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from "@mui/material";
import { EditOutlined } from "@mui/icons-material";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import axios from "@/shared/services/axios";
import SectionApprovalBadge from "./SectionApprovalBadge";
import { setVerifyStep } from "@/shared/store/companyverify";

// Sections we surface on the portal — mirrors VERIFICATION_SECTION_KEYS on
// mts-api-v3. `stepIndex` is the corresponding verifyStep value used by the
// CompanyVerification wizard (Redux store) so "Edit" can jump straight to
// that page.
const SECTIONS: { key: string; label: string; stepIndex: number }[] = [
  { key: "step1_company_type", label: "ປະເພດບໍລິສັດ", stepIndex: 1 },
  { key: "step2_headquarters", label: "ສຳນັກງານໃຫຍ່", stepIndex: 2 },
  { key: "step3_investment", label: "ການລົງທຶນ", stepIndex: 3 },
  { key: "step4_mining_permit", label: "ໃບອະນຸຍາດຂຸດຄົ້ນ", stepIndex: 4 },
  { key: "step5_location", label: "ສະຖານທີ່", stepIndex: 5 },
  { key: "step6_machinery", label: "ເຄື່ອງຈັກ", stepIndex: 6 },
  { key: "step7_equipment", label: "ອຸປະກອນ", stepIndex: 7 },
  { key: "step8_labor", label: "ແຮງງານ", stepIndex: 8 },
];

interface Approval {
  id: number;
  sectionKey: string;
  status: string;
  comment: string | null;
  actorName: string | null;
  actedAt: string | null;
}

interface Verification {
  id: number;
  status: string;
  reviewerNotes: string | null;
}

interface EditingState {
  sectionKey: string;
  rawJson: string;
  isSubmitting: boolean;
  error: string | null;
}

export default function ApprovalStatusPanel() {
  const router = useRouter();
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(true);
  const [verification, setVerification] = useState<Verification | null>(null);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [sectionsBlob, setSectionsBlob] = useState<Record<string, unknown>>({});
  const [editing, setEditing] = useState<EditingState | null>(null);

  const rejectedSections = useMemo(
    () =>
      approvals
        .filter((a) => a.status === "rejected")
        .map((a) => a.sectionKey),
    [approvals],
  );

  async function load() {
    try {
      setLoading(true);
      const myRes = await axios.get("/api/v1/my-company-verifications");
      const list = myRes.data;
      const latest = Array.isArray(list) && list.length > 0 ? list[0] : null;
      if (!latest) {
        setVerification(null);
        setApprovals([]);
        return;
      }
      setVerification({
        id: latest.id,
        status: latest.status,
        reviewerNotes: latest.reviewerNotes ?? latest.reviewer_notes ?? null,
      });
      setSectionsBlob((latest.sections ?? {}) as Record<string, unknown>);
      // Next.js portal has trailingSlash: true — without the trailing slash
      // the proxy redirects with 308 which the browser turns into a CORS
      // preflight failure (fetch throws "Failed to fetch"). Send the slash
      // directly to avoid the round trip.
      const apRes = await axios.get(
        `/api/v1/company-verifications/${latest.id}/approvals/`,
      );
      const data = (apRes.data?.data ?? apRes.data) as Approval[];
      setApprovals(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn("[ApprovalStatusPanel] load failed:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function statusFor(sectionKey: string): {
    status: string;
    comment: string | null;
    actorName: string | null;
    actedAt: string | null;
  } {
    const match = approvals.find((a) => a.sectionKey === sectionKey);
    return {
      status: match?.status ?? "pending",
      comment: match?.comment ?? null,
      actorName: match?.actorName ?? null,
      actedAt: match?.actedAt ?? null,
    };
  }

  function formatDate(iso: string | null): string {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  }

  // 1-step resubmit flow:
  //   Click "ແກ້ໄຂ" → opens an in-place JSON editor for that section,
  //   pre-filled with the existing section payload. On save, PATCH
  //   /sections/resubmit/ with the section-scoped merge body. Backend
  //   resets only that section's approval row to "pending" — siblings
  //   stay approved/intact.
  function startEdit(sectionKey: string) {
    const existing = sectionsBlob[sectionKey];
    setEditing({
      sectionKey,
      rawJson: JSON.stringify(existing ?? {}, null, 2),
      isSubmitting: false,
      error: null,
    });
  }

  // Jump to the full wizard step (for sections users prefer to edit through
  // the rich step form). Same dispatch as before for back-compat.
  function jumpToStep(sectionKey: string) {
    const section = SECTIONS.find((s) => s.key === sectionKey);
    if (!section) return;
    dispatch(setVerifyStep(section.stepIndex));
    if (typeof window !== "undefined") {
      router.push("/companyVerify");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function commitEdit() {
    if (!editing || !verification) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(editing.rawJson || "{}");
    } catch (err) {
      setEditing({
        ...editing,
        error: "JSON format ບໍ່ຖືກຕ້ອງ: " + (err instanceof Error ? err.message : ""),
      });
      return;
    }
    setEditing({ ...editing, isSubmitting: true, error: null });
    try {
      await axios.patch(
        `/api/v1/company-verifications/${verification.id}/sections/resubmit/`,
        { sectionKey: editing.sectionKey, sectionData: parsed },
      );
      setEditing(null);
      await load();
    } catch (err) {
      setEditing({
        ...editing,
        isSubmitting: false,
        error: err instanceof Error ? err.message : "Resubmit ລົ້ມເຫຼວ",
      });
    }
  }

  if (loading) return null;
  if (!verification && approvals.length === 0) return null;

  const rejected = approvals.filter((a) => a.status === "rejected");
  const hasReviewerNotes = !!verification?.reviewerNotes;

  return (
    <div className="container max-w-screen-xl mx-auto px-4 mt-4">
      <div className="bg-white rounded-[12px] shadow-register p-4 md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-[#202020]">
            ສະຖານະການກວດສອບແຕ່ລະພາກສ່ວນ
          </h3>
          {verification && (
            <SectionApprovalBadge status={verification.status} size="medium" />
          )}
        </div>

        {hasReviewerNotes && (
          <div className="rounded-lg border border-[#FFCDD2] bg-[#FFEBEE] px-4 py-3">
            <p className="text-sm font-medium text-[#C62828] mb-1">
              ໝາຍເຫດຈາກຜູ້ກວດສອບ
            </p>
            <p className="text-sm text-[#5D2528]">
              {verification?.reviewerNotes}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {SECTIONS.map((s) => {
            const { status, comment, actorName, actedAt } = statusFor(s.key);
            const isRejected = status === "rejected";
            const isApproved = status === "approved";
            return (
              <div
                key={s.key}
                className={`flex flex-col gap-2 rounded-md px-3 py-2 ${
                  isRejected
                    ? "bg-[#FFF5F5] border border-[#FFCDD2]"
                    : isApproved
                      ? "bg-[#F6FCF8] border border-[#C8E6C9]"
                      : "bg-[#F8FAFF]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm">{s.label}</span>
                  <SectionApprovalBadge status={status} />
                </div>
                {(isApproved || isRejected) && (actorName || actedAt) && (
                  <p className="text-xs text-[#6B7280]">
                    {isApproved ? "ອະນຸມັດໂດຍ" : "ປະຕິເສດໂດຍ"}{" "}
                    {actorName ? <strong>{actorName}</strong> : "—"}
                    {actedAt ? ` · ${formatDate(actedAt)}` : ""}
                  </p>
                )}
                {isRejected && comment && (
                  <p className="text-xs text-[#5D2528]">{comment}</p>
                )}
                {isRejected && (
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      size="small"
                      variant="contained"
                      color="primary"
                      disableElevation
                      onClick={() => startEdit(s.key)}
                      startIcon={<EditOutlined fontSize="small" />}
                    >
                      ແກ້ໄຂ & ສົ່ງໃໝ່
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="primary"
                      disableElevation
                      onClick={() => jumpToStep(s.key)}
                    >
                      ໄປໜ້າຟອມເຕັມ
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {rejectedSections.length > 0 && (
          <p className="text-xs text-[#6b7280]">
            ມີ {rejectedSections.length} ພາກສ່ວນທີ່ຕ້ອງສົ່ງໃໝ່ — ກົດ &quot;ແກ້ໄຂ & ສົ່ງໃໝ່&quot;
          </p>
        )}
      </div>

      {editing && (
        <Dialog
          open
          onClose={() => !editing.isSubmitting && setEditing(null)}
          maxWidth="md"
          fullWidth
        >
          <DialogTitle>
            ແກ້ໄຂ &amp; ສົ່ງໃໝ່ —{" "}
            {SECTIONS.find((s) => s.key === editing.sectionKey)?.label ??
              editing.sectionKey}
          </DialogTitle>
          <DialogContent>
            <p className="text-xs text-[#6b7280] mb-2">
              ແກ້ໄຂ JSON ດ້ານລຸ່ມ ແລ້ວກົດ &quot;ບັນທຶກ &amp; ສົ່ງໃໝ່&quot;.
              ສ່ວນທີ່ຍັງບໍ່ໄດ້ approve ຈະຍັງຄົງເດີມ.
            </p>
            <TextField
              fullWidth
              multiline
              minRows={8}
              maxRows={24}
              value={editing.rawJson}
              onChange={(e) =>
                setEditing({ ...editing, rawJson: e.target.value, error: null })
              }
              variant="outlined"
              inputProps={{
                style: { fontFamily: "monospace", fontSize: "13px" },
              }}
              disabled={editing.isSubmitting}
            />
            {editing.error && (
              <p className="text-sm text-[#D32F2F] mt-2">{editing.error}</p>
            )}
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => setEditing(null)}
              disabled={editing.isSubmitting}
              variant="outlined"
            >
              ຍົກເລີກ
            </Button>
            <Button
              onClick={commitEdit}
              disabled={editing.isSubmitting}
              variant="contained"
              color="primary"
              disableElevation
            >
              {editing.isSubmitting ? "ກຳລັງສົ່ງ..." : "ບັນທຶກ & ສົ່ງໃໝ່"}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </div>
  );
}

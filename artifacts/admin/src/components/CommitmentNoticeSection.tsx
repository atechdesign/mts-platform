import { useRef } from "react";
import {
  CheckCircle2Icon,
  DownloadIcon,
  EyeIcon,
  PaperclipIcon,
  Trash2Icon,
  UploadCloudIcon,
} from "lucide-react";

export interface CommitmentNoticeLike {
  url: string;
  fileName: string;
  mimeType?: string;
  sizeBytes: number;
  uploadedAt?: string;
  uploadedByUserId?: string;
  uploadedByName?: string;
}

export interface CommitmentNoticeSectionProps {
  commitmentNotice?: CommitmentNoticeLike | null;
  onUpload: (file: File) => void | Promise<void>;
  onRemove: () => void | Promise<void>;
  isUploading?: boolean;
  isRemoving?: boolean;
  testIdSuffix?: string;
}

const ALLOWED_ACCEPT = "application/pdf,image/png,image/jpeg,image/jpg";

/**
 * Upload gate for the externally-issued ໃບແຈ້ງມອບ (commitment notice) from
 * TaxRIS. Unlike SignedDocumentSection there is no system-generated PDF to
 * download — TaxRIS issues this file directly to the customer after payment.
 */
export function CommitmentNoticeSection({
  commitmentNotice,
  onUpload,
  onRemove,
  isUploading = false,
  isRemoving = false,
  testIdSuffix,
}: CommitmentNoticeSectionProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const inputId = `commitment-notice-upload-input${testIdSuffix ? `-${testIdSuffix}` : ""}`;

  return (
    <div className="border border-[#bae6fd] bg-[#f0f9ff] rounded-xl p-4 mb-3">
      <div className="flex items-start gap-2 mb-3">
        <PaperclipIcon className="size-4 text-[#0284c7] shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-bold text-[#075985]">
            ໃບແຈ້ງມອບຈາກ TaxRIS
          </p>
          <p className="text-[11px] text-[#0369a1] mt-0.5 leading-relaxed">
            ລູກຄ້າຊຳລະຄ່າຊັບພະຍາກອນທີ່ TaxRIS → TaxRIS
            ອອກໃບແຈ້ງມອບ → ອັບໂຫຼດໄຟລ໌ນັ້ນເຂົ້າມາ ກ່ອນກົດອະນຸມັດ
          </p>
        </div>
      </div>

      {commitmentNotice?.url ? (
        <div className="flex items-start gap-3 bg-white dark:bg-[#1a1d2e] border border-[#bbf7d0] rounded-lg px-3 py-2.5">
          <CheckCircle2Icon className="size-5 text-[#16a34a] shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-[#15803d] truncate">
              {commitmentNotice.fileName}
            </p>
            <p className="text-[10px] text-[#64748b] mt-0.5">
              {(commitmentNotice.sizeBytes / 1024).toFixed(0)} KB
              {commitmentNotice.uploadedByName
                ? ` · ໂດຍ ${commitmentNotice.uploadedByName}`
                : ""}
              {commitmentNotice.uploadedAt
                ? ` · ${commitmentNotice.uploadedAt}`
                : ""}
            </p>
            <div className="flex gap-2 mt-2">
              <a
                href={commitmentNotice.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#4f46e5] hover:underline"
              >
                <EyeIcon className="size-3" />
                ເບິ່ງ
              </a>
              <a
                href={commitmentNotice.url}
                download={commitmentNotice.fileName}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#4f46e5] hover:underline"
              >
                <DownloadIcon className="size-3" />
                ດາວໂຫຼດ
              </a>
              <button
                onClick={() => onRemove()}
                disabled={isRemoving}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#dc2626] hover:underline disabled:opacity-50"
                data-testid={
                  testIdSuffix
                    ? `button-commitment-notice-remove-${testIdSuffix}`
                    : "button-commitment-notice-remove"
                }
              >
                <Trash2Icon className="size-3" />
                {isRemoving ? "ກຳລັງລຶບ..." : "ລຶບ ແລະ ອັບໂຫຼດໃໝ່"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className="block border-2 border-dashed border-[#bae6fd] hover:border-[#0284c7] hover:bg-white dark:bg-[#1a1d2e] rounded-lg px-4 py-5 cursor-pointer transition-colors"
        >
          <div className="flex flex-col items-center text-center gap-1">
            <UploadCloudIcon className="size-6 text-[#0284c7]" />
            <p className="text-xs font-bold text-[#075985]">
              {isUploading
                ? "ກຳລັງອັບໂຫຼດ..."
                : "ກົດເພື່ອເລືອກໄຟລ໌ ຫຼື ລາກວາງ"}
            </p>
            <p className="text-[10px] text-[#0369a1]">
              PDF, PNG, JPG · ສູງສຸດ 30 MB
            </p>
          </div>
          <input
            id={inputId}
            ref={inputRef}
            type="file"
            accept={ALLOWED_ACCEPT}
            className="hidden"
            disabled={isUploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                Promise.resolve(onUpload(f)).finally(() => {
                  if (inputRef.current) inputRef.current.value = "";
                });
              }
            }}
            data-testid={
              testIdSuffix
                ? `input-commitment-notice-upload-${testIdSuffix}`
                : "input-commitment-notice-upload"
            }
          />
        </label>
      )}
    </div>
  );
}

export default CommitmentNoticeSection;

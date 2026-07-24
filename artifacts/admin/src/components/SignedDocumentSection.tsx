import { useRef } from "react";
import {
  CheckCircle2Icon,
  DownloadIcon,
  EyeIcon,
  PaperclipIcon,
  Trash2Icon,
  UploadCloudIcon,
} from "lucide-react";

export interface SignedDocumentLike {
  url: string;
  fileName: string;
  mimeType?: string;
  sizeBytes: number;
  uploadedAt?: string;
  uploadedByUserId?: string;
  uploadedByName?: string;
}

export interface SignedDocumentSectionProps {
  /**
   * Currently attached file. When null/undefined, the upload area is shown.
   * When present, the file preview + remove controls are shown.
   */
  signedDocument?: SignedDocumentLike | null;
  /** Triggered when the user picks a file. */
  onUpload: (file: File) => void | Promise<void>;
  /** Triggered when the user clicks "remove and re-upload". */
  onRemove: () => void | Promise<void>;
  /**
   * Where the original system-generated PDF lives. Rendered as a download
   * button at the top of the section.
   */
  downloadHref: string;
  /** The localized label rendered next to the download icon. */
  downloadLabel: string;
  /** Optional: override "ດາວໂຫຼດ {label} (PDF)" prefix wording. */
  downloadButtonText?: string;
  /** Whether the upload request is in flight. */
  isUploading?: boolean;
  /** Whether the remove request is in flight. */
  isRemoving?: boolean;
  /** Suffix used to make data-testid unique when reused on a page. */
  testIdSuffix?: string;
}

const ALLOWED_ACCEPT =
  "application/pdf,image/png,image/jpeg,image/jpg";

/**
 * Reusable wet-signed-document gate UI shared between resource-calculation
 * (CAL/OBL) and E-Permit (Movement Certificate). The container intentionally
 * shows the same orange / amber styling everywhere so users can recognise the
 * "print → sign → upload" pattern instantly.
 */
export function SignedDocumentSection({
  signedDocument,
  onUpload,
  onRemove,
  downloadHref,
  downloadLabel,
  downloadButtonText,
  isUploading = false,
  isRemoving = false,
  testIdSuffix,
}: SignedDocumentSectionProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const inputId = `signed-doc-upload-input${testIdSuffix ? `-${testIdSuffix}` : ""}`;

  return (
    <div className="border border-[#fde68a] bg-[#fffbeb] rounded-xl p-4 mb-3">
      <div className="flex items-start gap-2 mb-3">
        <PaperclipIcon className="size-4 text-[#d97706] shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-bold text-[#92400e]">
            ຂັ້ນຕອນເຊັນ ແລະ ປະທັບຕາ
          </p>
          <p className="text-[11px] text-[#a16207] mt-0.5 leading-relaxed">
            ດາວໂຫຼດ PDF → ພິມ → ເຊັນ ແລະ ປະທັບຕາດ້ວຍປາກກາ →
            Scan/ຖ່າຍຮູບ → ອັບໂຫຼດກັບເຂົ້າມາ ກ່ອນກົດອະນຸມັດ
          </p>
        </div>
      </div>

      <div className="mb-3">
        <a
          href={downloadHref}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-1.5 h-9 px-3 rounded-lg border border-[#4f46e5] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-xs font-bold transition-colors"
          data-testid={
            testIdSuffix
              ? `link-download-pdf-${testIdSuffix}`
              : "link-download-pdf"
          }
        >
          <DownloadIcon className="size-3.5" />
          {downloadButtonText || `ດາວໂຫຼດ ${downloadLabel} (PDF)`}
        </a>
      </div>

      {signedDocument?.url ? (
        <div className="flex items-start gap-3 bg-white dark:bg-[#1a1d2e] border border-[#bbf7d0] rounded-lg px-3 py-2.5">
          <CheckCircle2Icon className="size-5 text-[#16a34a] shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-[#15803d] truncate">
              {signedDocument.fileName}
            </p>
            <p className="text-[10px] text-[#64748b] mt-0.5">
              {(signedDocument.sizeBytes / 1024).toFixed(0)} KB
              {signedDocument.uploadedByName
                ? ` · ໂດຍ ${signedDocument.uploadedByName}`
                : ""}
              {signedDocument.uploadedAt
                ? ` · ${signedDocument.uploadedAt}`
                : ""}
            </p>
            <div className="flex gap-2 mt-2">
              <a
                href={signedDocument.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#4f46e5] hover:underline"
              >
                <EyeIcon className="size-3" />
                ເບິ່ງ
              </a>
              <a
                href={signedDocument.url}
                download={signedDocument.fileName}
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
                    ? `button-signed-doc-remove-${testIdSuffix}`
                    : "button-signed-doc-remove"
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
          className="block border-2 border-dashed border-[#fde68a] hover:border-[#d97706] hover:bg-white dark:bg-[#1a1d2e] rounded-lg px-4 py-5 cursor-pointer transition-colors"
        >
          <div className="flex flex-col items-center text-center gap-1">
            <UploadCloudIcon className="size-6 text-[#d97706]" />
            <p className="text-xs font-bold text-[#92400e]">
              {isUploading
                ? "ກຳລັງອັບໂຫຼດ..."
                : "ກົດເພື່ອເລືອກໄຟລ໌ ຫຼື ລາກວາງ"}
            </p>
            <p className="text-[10px] text-[#a16207]">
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
                ? `input-signed-doc-upload-${testIdSuffix}`
                : "input-signed-doc-upload"
            }
          />
        </label>
      )}
    </div>
  );
}

export default SignedDocumentSection;

"use client";

import { useRef, useCallback, ChangeEvent, DragEvent, useState } from "react";
import { Close, VerticalAlignTopOutlined } from "@mui/icons-material";
import CardListFile from "./CardListFile";
import { Dialog, DialogContent, IconButton } from "@mui/material";
import Image from "next/image";

// Types
export interface UploadedFile {
  file_name: string;
  file_size: number;
  file_type: number; // 1 = image, 2 = pdf
  file_url: string;
  file?: File;
}

interface FileUploadBoxProps {
  files: UploadedFile[];
  onFilesChange: (files: UploadedFile[]) => void;
  maxSizeMB?: number;
  acceptedTypes?: string[];
  error?: boolean;
  helperText?: string;
  label?: string;
  required?: boolean;
}

// Constants
const DEFAULT_MAX_SIZE_MB = 30;
const DEFAULT_ACCEPTED_TYPES = [
  "image/png",
  "image/jpg",
  "image/jpeg",
  "application/pdf",
];

// Helper function to get file type (1 = image, 2 = pdf)
const getFileType = (file: File): number => {
  if (file.type.startsWith("image/")) {
    return 1;
  }
  if (file.type === "application/pdf") {
    return 2;
  }
  return 0;
};

// Helper function to validate file
const validateFile = (
  file: File,
  maxSizeMB: number,
  acceptedTypes: string[],
): { valid: boolean; error?: string } => {
  // Check file type
  if (!acceptedTypes.includes(file.type)) {
    return {
      valid: false,
      error: `ປະເພດໄຟລ໌ບໍ່ຖືກຕ້ອງ. ຮອງຮັບ: PNG, JPG, JPEG, PDF`,
    };
  }

  // Check file size
  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxSizeBytes) {
    return {
      valid: false,
      error: `ຂະໜາດໄຟລ໌ເກີນ ${maxSizeMB}MB`,
    };
  }

  return { valid: true };
};

export default function FileUploadBox({
  files,
  onFilesChange,
  maxSizeMB = DEFAULT_MAX_SIZE_MB,
  acceptedTypes = DEFAULT_ACCEPTED_TYPES,
  error,
  helperText,
  label = "ເອກະສານທີກ່ຽວຂ້ອງ",
  required = false,
}: Readonly<FileUploadBoxProps>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Dialog states for preview
  const [showImageFull, setShowImageFull] = useState(false);
  const [showPdfDialog, setShowPdfDialog] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  // Handle file selection
  const handleFileSelect = useCallback(
    (selectedFiles: FileList | null) => {
      if (!selectedFiles || selectedFiles.length === 0) return;

      const newFiles: UploadedFile[] = [];
      const errors: string[] = [];

      for (const file of Array.from(selectedFiles)) {
        const validation = validateFile(file, maxSizeMB, acceptedTypes);

        if (validation.valid) {
          const fileUrl = URL.createObjectURL(file);
          newFiles.push({
            file_name: file.name,
            file_size: file.size,
            file_type: getFileType(file),
            file_url: fileUrl,
            file: file,
          });
        } else if (validation.error) {
          errors.push(`${file.name}: ${validation.error}`);
        }
      }

      if (errors.length > 0) {
        setUploadError(errors.join(", "));
        setTimeout(() => setUploadError(null), 5000);
      }

      if (newFiles.length > 0) {
        onFilesChange([...files, ...newFiles]);
      }

      // Reset input
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    },
    [files, maxSizeMB, acceptedTypes, onFilesChange],
  );

  // Handle input change
  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(event.target.files);
  };

  // Handle click to open file dialog
  const handleClick = () => {
    inputRef.current?.click();
  };

  // Handle keyboard events
  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleClick();
    }
  };

  // Handle drag events
  const handleDragOver = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    handleFileSelect(event.dataTransfer.files);
  };

  // Handle delete file
  const handleDeleteFile = (index: number) => {
    const newFiles = files.filter((_, i) => i !== index);
    // Revoke URL to free memory
    if (files[index].file_url.startsWith("blob:")) {
      URL.revokeObjectURL(files[index].file_url);
    }
    onFilesChange(newFiles);
  };

  // Handle open file - show in dialog
  const handleOpenFile = (fileUrl: string, fileType: number) => {
    if (fileType === 1) {
      // Image
      setImageUrl(fileUrl);
      setShowImageFull(true);
    } else if (fileType === 2) {
      // PDF
      setPdfUrl(fileUrl);
      setShowPdfDialog(true);
    }
  };

  // Filter files by type
  const imageFiles = files.filter((f) => f.file_type === 1);
  const pdfFiles = files.filter((f) => f.file_type === 2);

  return (
    <div>
      {label && (
        <p className="text-sm mb-1">
          {label} {required && <span className="text-red-500">*</span>}
        </p>
      )}

      {/* Upload Box */}
      <button
        type="button"
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        data-testid="file-upload-box-button"
        className={`h-[132px] w-full rounded-lg border border-dashed flex flex-col justify-center items-center cursor-pointer transition-colors
          ${isDragOver ? "border-primary bg-[#F1F0FF]" : "border-[#DEDDFF] bg-white"}
          ${error ? "border-red-500" : ""}
          hover:bg-[#F8FAFF]
        `}
      >
        <div className="bg-[#f5f5f5] p-2 rounded-lg">
          <VerticalAlignTopOutlined className="!text-[#202020]" />
        </div>
        <p className="text-[#202020] text-md md:text-lg text-center mt-2 mb-1">
          ອັບໂຫຼດໄຟລ໌
        </p>
        <p className="text-[#BDBDBD] text-sm text-center">
          Supported files : PNG, JPG, JPEG, PDF ( Maximum size : {maxSizeMB}MB )
        </p>
      </button>

      {/* Hidden file input */}
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={acceptedTypes.join(",")}
        onChange={handleInputChange}
        className="hidden"
        data-testid="file-upload-input"
      />

      {/* Error message */}
      {(error || uploadError) && (
        <p className="text-red-500 text-sm mt-1">{uploadError || helperText}</p>
      )}

      {/* File list */}
      {files.length > 0 && (
        <div className="mt-4 space-y-2">
          {/* Image files */}
          {imageFiles.map((file, idx) => {
            const originalIndex = files.findIndex(
              (f) => f.file_url === file.file_url,
            );
            return (
              <CardListFile
                key={`image-${file.file_name}-${idx}`}
                fileType={1}
                fileName={file.file_name}
                fileSize={file.file_size}
                openFile={() => handleOpenFile(file.file_url, 1)}
                deleteFile={() => handleDeleteFile(originalIndex)}
              />
            );
          })}

          {/* PDF files */}
          {pdfFiles.map((file, idx) => {
            const originalIndex = files.findIndex(
              (f) => f.file_url === file.file_url,
            );
            return (
              <CardListFile
                key={`pdf-${file.file_name}-${idx}`}
                fileType={2}
                fileName={file.file_name}
                fileSize={file.file_size}
                openFile={() => handleOpenFile(file.file_url, 2)}
                deleteFile={() => handleDeleteFile(originalIndex)}
              />
            );
          })}
        </div>
      )}

      {/* Image Preview Dialog */}
      <Dialog
        open={showImageFull}
        onClose={() => setShowImageFull(false)}
        maxWidth="md"
        fullWidth
        data-testid="file-upload-image-preview-dialog"
      >
        <DialogContent className="!p-0 relative">
          <IconButton
            className="!absolute top-2 right-2 !bg-white !bg-opacity-80 hover:!bg-opacity-100"
            onClick={() => setShowImageFull(false)}
            size="small"
            data-testid="file-upload-image-preview-close-button"
          >
            <Close />
          </IconButton>
          {imageUrl && (
            <Image
              src={imageUrl}
              alt="Preview"
              width={800}
              height={600}
              className="w-full h-auto max-h-[90vh] object-contain"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* PDF Preview Dialog */}
      <Dialog
        open={showPdfDialog}
        onClose={() => setShowPdfDialog(false)}
        maxWidth="lg"
        fullWidth
        data-testid="file-upload-pdf-preview-dialog"
      >
        <DialogContent className="!p-0 relative h-[80vh]">
          <IconButton
            className="!absolute top-2 right-2 !bg-white !bg-opacity-80 hover:!bg-opacity-100 !z-10"
            onClick={() => setShowPdfDialog(false)}
            size="small"
            data-testid="file-upload-pdf-preview-close-button"
          >
            <Close />
          </IconButton>
          {pdfUrl && (
            <iframe
              src={pdfUrl}
              width="100%"
              height="100%"
              style={{ border: "none" }}
              title="PDF Preview"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

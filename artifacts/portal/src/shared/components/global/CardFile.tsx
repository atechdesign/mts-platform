"use client";
import IconPdf from "@/assets/icons/register/iconPdf.png";
import IconImage from "@/assets/icons/register/incon-image.png";
import Image from "next/image";
import { formatBytes } from "@/shared/hooks/global";
import { Button, Dialog, DialogContent, IconButton } from "@mui/material";
import { Close, VisibilityOutlined } from "@mui/icons-material";
import { useState } from "react";
interface DataCard {
  fileUrl: string;
  fileType: number;
  fileName: string;
  fileSize: number;
}
export default function CardListFile(props: Readonly<DataCard>) {
  const { fileType, fileName, fileSize, fileUrl } = props;
  const [showImageFull, setShowImageFull] = useState(false);
  const [showPdfDialog, setShowPdfDialog] = useState(false);

  const onClickOpenFile = () => {
    if (fileType === 1) {
      setShowImageFull(true);
    } else if (fileType === 2) {
      setShowPdfDialog(true);
    }
  };
  return (
    <div data-testid="card-file-container">
      <div className="p-3 border-[#DEDDFF] border bg-[#F8FAFF] rounded-lg flex flex-col md:flex-row gap-4 md:gap-0 justify-between items-start md:items-center hover:bg-slate-50">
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
        <Button
          size="small"
          variant="outlined"
          startIcon={<VisibilityOutlined />}
          className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !px-4 !text-md !bg-white !w-full md:!w-auto"
          onClick={onClickOpenFile}
          data-testid="card-file-view-button"
        >
          ເບິ່ງເອກະສານ
        </Button>
      </div>

      {/* Image Preview Dialog */}
      <Dialog
        open={showImageFull}
        onClose={() => setShowImageFull(false)}
        maxWidth="md"
        fullWidth
        data-testid="card-file-image-dialog"
      >
        <DialogContent className="!p-0 relative">
          <IconButton
            className="!absolute top-2 right-2 !bg-white !bg-opacity-80 hover:!bg-opacity-100"
            onClick={() => setShowImageFull(false)}
            size="small"
            data-testid="card-file-image-dialog-close"
          >
            <Close />
          </IconButton>
          {fileUrl && (
            <Image
              src={fileUrl}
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
        data-testid="card-file-pdf-dialog"
      >
        <DialogContent className="!p-0 relative h-[80vh]">
          <IconButton
            className="!absolute top-2 right-2 !bg-white !bg-opacity-80 hover:!bg-opacity-100 !z-10"
            onClick={() => setShowPdfDialog(false)}
            size="small"
            data-testid="card-file-pdf-dialog-close"
          >
            <Close />
          </IconButton>
          {fileUrl && (
            <iframe
              src={fileUrl}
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

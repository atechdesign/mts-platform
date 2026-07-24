"use client";
import { Dialog, DialogContent, IconButton } from "@mui/material";
import Image from "next/image";
import Close from "@mui/icons-material/Close";
import { useEffect, useState } from "react";
interface Props {
  fileUrl: string;
  fileType: number;
  open: boolean;
  onClose: () => void;
}
export default function OpenFile({
  fileUrl,
  fileType,
  open,
  onClose,
}: Readonly<Props>) {
  const [showImageFull, setShowImageFull] = useState(false);
  const [showPdfDialog, setShowPdfDialog] = useState(false);

  const onClickOpenFileType = () => {
    if (fileType === 1) {
      setShowImageFull(open);
    } else if (fileType === 2) {
      setShowPdfDialog(open);
    }
  };

  const onCloseDialog = () => {
    setShowImageFull(false);
    setShowPdfDialog(false);
    onClose();
  };

  useEffect(() => {
    onClickOpenFileType();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileType, open]);

  return (
    <div data-testid="open-file-container">
      {/* Image Preview Dialog */}
      <Dialog
        open={showImageFull}
        onClose={onCloseDialog}
        maxWidth="md"
        fullWidth
        data-testid="open-file-image-dialog"
      >
        <DialogContent className="!p-0 relative">
          <IconButton
            className="!absolute top-2 right-2 !bg-white !bg-opacity-80 hover:!bg-opacity-100"
            onClick={onCloseDialog}
            size="small"
            data-testid="open-file-image-dialog-close"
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
        onClose={onCloseDialog}
        maxWidth="lg"
        fullWidth
        data-testid="open-file-pdf-dialog"
      >
        <DialogContent className="!p-0 relative h-[80vh]">
          <IconButton
            className="!absolute top-2 right-2 !bg-white !bg-opacity-80 hover:!bg-opacity-100 !z-10"
            onClick={onCloseDialog}
            size="small"
            data-testid="open-file-pdf-dialog-close"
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

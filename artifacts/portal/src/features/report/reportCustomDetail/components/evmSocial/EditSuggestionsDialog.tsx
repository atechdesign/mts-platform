"use client";

import { Close } from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
} from "@mui/material";
import { useEffect, useState } from "react";

interface EditSuggestionsDialogProps {
  open: boolean;
  onClose: () => void;
  data: string | null;
  onSave?: (data: string) => void;
}

export default function EditSuggestionsDialog({
  open,
  onClose,
  data,
  onSave,
}: Readonly<EditSuggestionsDialogProps>) {
  const [value, setValue] = useState<string>("");

  useEffect(() => {
    if (open) {
      setValue(data || "");
    }
  }, [open, data]);

  const handleSave = () => {
    if (onSave) {
      onSave(value);
    }
    onClose();
  };

  const handleClose = () => {
    setValue("");
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: "16px",
            boxShadow: "0px 4px 20px rgba(0, 0, 0, 0.15)",
          },
        },
      }}
    >
      <DialogTitle className="flex items-center justify-between !py-3 !px-4 border-b border-[#DEDDFF]">
        <span className="text-lg font-bold text-[#202020]">
          ແກ້ໄຂຂໍ້ສະເໜີອື່ນໆ
        </span>
        <IconButton onClick={handleClose} size="small">
          <Close />
        </IconButton>
      </DialogTitle>
      <DialogContent className="!p-4">
        <div className="mt-2">
          <p className="mb-1 text-[14px]">ຂໍ້ສະເໜີ</p>
          <TextField
            fullWidth
            multiline
            rows={4}
            variant="outlined"
            size="small"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="ປ້ອນຂໍ້ສະເໜີ"
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 1,
                background: "#fff",
              },
            }}
          />
        </div>
      </DialogContent>
      <DialogActions className="!p-4 border-t border-[#DEDDFF]">
        <Button
          variant="outlined"
          onClick={handleClose}
          className="!rounded-xl !border-[#DEDDFF] !text-[#616161] !normal-case"
        >
          ຍົກເລີກ
        </Button>
        <Button
          variant="contained"
          onClick={handleSave}
          className="!rounded-xl !bg-[#4F46E5] !text-white !normal-case"
        >
          ບັນທຶກ
        </Button>
      </DialogActions>
    </Dialog>
  );
}

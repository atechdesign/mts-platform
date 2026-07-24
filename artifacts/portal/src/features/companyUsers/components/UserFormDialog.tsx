"use client";

import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  MenuItem,
  Stack,
} from "@mui/material";
import type {
  CompanyUser,
  CompanyUserRole,
  CreateCompanyUserInput,
  UpdateCompanyUserInput,
} from "../types/companyUser";

interface Props {
  open: boolean;
  mode: "create" | "edit";
  initial?: CompanyUser | null;
  submitting?: boolean;
  onClose: () => void;
  // Parent decides whether to call createUser or updateUser. For create the
  // payload is CreateCompanyUserInput; for edit it's UpdateCompanyUserInput.
  onSubmit: (
    values: CreateCompanyUserInput | UpdateCompanyUserInput,
  ) => void | Promise<void>;
}

const ROLE_OPTIONS: { value: CompanyUserRole; label: string }[] = [
  { value: "company_user", label: "ຜູ້ໃຊ້ບໍລິສັດ (Company User)" },
  { value: "operator_admin", label: "ຜູ້ຄຸ້ມຄອງ (Company Admin)" },
];

export default function UserFormDialog({
  open,
  mode,
  initial,
  submitting = false,
  onClose,
  onSubmit,
}: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState("");
  const [role, setRole] = useState<CompanyUserRole>("company_user");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  // Reset the form whenever the dialog opens or the target user changes.
  useEffect(() => {
    if (!open) return;
    setError("");
    setPassword("");
    if (mode === "edit" && initial) {
      setName(initial.name ?? "");
      setEmail(initial.email ?? "");
      setPhone(initial.phone ?? "");
      setDepartment(initial.department ?? "");
      setRole(
        (initial.role as CompanyUserRole) === "operator_admin"
          ? "operator_admin"
          : "company_user",
      );
      setStatus(initial.status === "inactive" ? "inactive" : "active");
    } else {
      setName("");
      setEmail("");
      setPhone("");
      setDepartment("");
      setRole("company_user");
      setStatus("active");
    }
  }, [open, mode, initial]);

  const handleSubmit = () => {
    if (!name.trim()) {
      setError("ກະລຸນາປ້ອນຊື່");
      return;
    }
    if (mode === "create" && !email.trim()) {
      setError("ກະລຸນາປ້ອນອີເມວ");
      return;
    }
    if (password && password.length < 8) {
      setError("ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 8 ຕົວ");
      return;
    }

    if (mode === "create") {
      const payload: CreateCompanyUserInput = {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        department: department.trim() || undefined,
        role,
        password: password || undefined,
      };
      onSubmit(payload);
    } else {
      const payload: UpdateCompanyUserInput = {
        name: name.trim(),
        phone: phone.trim(),
        department: department.trim(),
        role,
        status,
        password: password || undefined,
      };
      onSubmit(payload);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {mode === "create" ? "ເພີ່ມຜູ້ໃຊ້ໃໝ່" : "ແກ້ໄຂຜູ້ໃຊ້"}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="ຊື່ ແລະ ນາມສະກຸນ"
            value={name}
            onChange={(e) => setName(e.target.value)}
            fullWidth
            required
          />
          <TextField
            label="ອີເມວ"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            fullWidth
            required={mode === "create"}
            // Email is the login identifier — not editable after creation.
            disabled={mode === "edit"}
            helperText={
              mode === "edit" ? "ບໍ່ສາມາດປ່ຽນອີເມວໄດ້" : undefined
            }
          />
          <TextField
            label="ເບີໂທ"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            fullWidth
          />
          <TextField
            label="ພະແນກ/ຕຳແໜ່ງ"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            fullWidth
          />
          <TextField
            select
            label="ສິດທິ"
            value={role}
            onChange={(e) => setRole(e.target.value as CompanyUserRole)}
            fullWidth
          >
            {ROLE_OPTIONS.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>
          {mode === "edit" && (
            <TextField
              select
              label="ສະຖານະ"
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as "active" | "inactive")
              }
              fullWidth
            >
              <MenuItem value="active">ໃຊ້ງານ</MenuItem>
              <MenuItem value="inactive">ປິດການນຳໃຊ້</MenuItem>
            </TextField>
          )}
          <TextField
            label={mode === "create" ? "ລະຫັດຜ່ານ" : "ປ່ຽນລະຫັດຜ່ານ"}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            fullWidth
            helperText={
              mode === "create"
                ? "ປ່ອຍວ່າງໄວ້ ລະບົບຈະສ້າງລະຫັດຊົ່ວຄາວໃຫ້"
                : "ປ່ອຍວ່າງໄວ້ ຖ້າບໍ່ຕ້ອງການປ່ຽນ"
            }
          />
          {error ? (
            <span style={{ color: "#d32f2f", fontSize: 13 }}>{error}</span>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting} color="inherit">
          ຍົກເລີກ
        </Button>
        <Button onClick={handleSubmit} disabled={submitting} variant="contained">
          {mode === "create" ? "ເພີ່ມຜູ້ໃຊ້" : "ບັນທຶກ"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

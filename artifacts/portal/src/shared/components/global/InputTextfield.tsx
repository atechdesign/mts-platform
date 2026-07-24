"use client";
import { ChangeEvent, FocusEvent, ReactNode, useState } from "react";
import { IconButton, InputAdornment, TextField } from "@mui/material";
import { Visibility, VisibilityOff } from "@mui/icons-material";

interface InputTextfieldProps {
  placeholder?: string;
  label?: string;
  required?: boolean;
  value?: string | null;
  onChange?: (value: string | null) => void;
  onBlur?: (value: string | null) => void;
  error?: boolean;
  helperText?: string;
  disabled?: boolean;
  type?: string;
  name?: string;
  data_testid?: string;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
  onEnter?: () => void;
}

export default function InputTextfield({
  placeholder,
  label,
  required,
  value,
  onChange,
  onBlur,
  error,
  helperText,
  disabled,
  type = "text",
  name,
  data_testid,
  startIcon,
  endIcon,
  onEnter,
}: Readonly<InputTextfieldProps>) {
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (onChange) {
      onChange(event.target.value);
    }
  };
  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (onBlur) {
      onBlur(event.target.value);
    }
  };

  const handleClickShowPassword = () => {
    setShowPassword((prev) => !prev);
  };

  const handleMouseDownPassword = (
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault();
  };

  // กำหนด type ที่แท้จริงตาม showPassword state
  let inputType = type;
  if (type === "password") {
    inputType = showPassword ? "text" : "password";
  }

  const customValueTypeNumber = (value: string) => {
    if (type === "number") {
      // format number 1000 to 1,000
      return new Intl.NumberFormat("en-US").format(Number(value));
    }
    return value;
  };

  // พิมพ์เลข
  const handleNumberInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    const filteredValue = value.replaceAll(/\D/g, "");
    event.target.value = filteredValue;
    if (onChange) {
      onChange(filteredValue);
    }
  };

  return (
    <div>
      {label && (
        <p className="mb-1 text-[14px]">
          {label} {required && <span className="text-red-500">*</span>}
        </p>
      )}
      <TextField
        data-testid={data_testid}
        fullWidth
        variant="outlined"
        size="small"
        placeholder={placeholder || "Enter text"}
        color="primary"
        value={customValueTypeNumber(value || "")}
        onChange={type === "number" ? handleNumberInput : handleChange}
        onBlur={handleBlur}
        error={error}
        helperText={helperText}
        disabled={disabled}
        onKeyDown={(e) => (e.key === "Enter" ? onEnter : null)}
        type={inputType === "number" ? "text" : inputType}
        name={name}
        sx={{
          "& .MuiOutlinedInput-root": {
            borderRadius: 1,
            background: "#fff",
          },
        }}
        InputProps={{
          ...(startIcon && {
            startAdornment: (
              <InputAdornment position="start">{startIcon}</InputAdornment>
            ),
          }),
          ...(type === "password"
            ? {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="toggle password visibility"
                      onClick={handleClickShowPassword}
                      onMouseDown={handleMouseDownPassword}
                      edge="end"
                      size="small"
                      data-testid="password-toggle-button"
                    >
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }
            : endIcon && {
                endAdornment: (
                  <InputAdornment position="end">{endIcon}</InputAdornment>
                ),
              }),
        }}
      />
    </div>
  );
}

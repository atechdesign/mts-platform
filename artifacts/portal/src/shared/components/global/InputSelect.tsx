"use client";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";
import FormHelperText from "@mui/material/FormHelperText";
import React from "react";

type SelectValue = string | number | null;

interface InputSelectProps {
  items: readonly any[]; // array of objects or primitives
  optionLabelKey?: string; // default 'name'
  optionValueKey?: string; // default 'id'
  label?: string;
  required?: boolean;
  value?: SelectValue;
  onChange?: (value: SelectValue) => void;
  onBlur?: (value: SelectValue) => void;
  error?: boolean;
  helperText?: string;
  disabled?: boolean;
  name?: string;
  placeholder?: string; // Select does not support placeholder
  startIcon?: React.ReactNode; // icon to display at the start
  data_testid?: string;
}

export default function InputSelect({
  items: options,
  optionLabelKey = "name",
  optionValueKey = "id",
  label,
  required,
  value,
  onChange,
  onBlur,
  error,
  helperText,
  disabled,
  name,
  placeholder = "Select an option",
  startIcon,
  data_testid,
}: Readonly<InputSelectProps>) {
  const getLabel = (option: any) => {
    if (option === null || option === undefined) return "";
    if (typeof option === "string" || typeof option === "number")
      return String(option);
    return String(
      option?.[optionLabelKey] ?? option?.label ?? option?.name ?? "",
    );
  };

  const resolveValueFromOption = (option: any): SelectValue => {
    if (option === null || option === undefined) return null;
    if (typeof option === "string" || typeof option === "number") return option;
    return (
      option?.[optionValueKey] ??
      option?.value ??
      option?.[optionLabelKey] ??
      null
    );
  };

  return (
    <div>
      {label && (
        <p className="mb-1 text-[14px]">
          {label} {required && <span className="text-red-500">*</span>}
        </p>
      )}

      <FormControl
        fullWidth
        size="small"
        error={!!error}
        disabled={disabled}
        className="max-h-72 overflow-y-auto !bg-white"
      >
        <Select
          displayEmpty
          name={name}
          value={value ?? ""}
          data-testid={data_testid}
          disabled={disabled}
          error={!!error}
          startAdornment={
            startIcon && (
              <div className="flex items-center mr-2 text-gray-500">
                {startIcon}
              </div>
            )
          }
          onChange={(e) => {
            const val = e.target.value;
            if (onChange) {
              onChange(val === "" ? null : val);
            }
          }}
          onBlur={() => {
            if (onBlur) onBlur(value ?? null);
          }}
          sx={{
            "& .MuiSelect-select": {
              borderRadius: 1,
            },
          }}
          MenuProps={{
            PaperProps: {
              style: { maxHeight: 400 },
            },
          }}
        >
          <MenuItem value="" disabled>
            <p>{placeholder}</p>
          </MenuItem>
          {options?.map((opt) => {
            const val = resolveValueFromOption(opt);
            const lab = getLabel(opt);
            const key = String(val ?? lab);
            return (
              <MenuItem key={key} value={val ?? lab}>
                {lab}
              </MenuItem>
            );
          })}
        </Select>
        {helperText && <FormHelperText>{helperText}</FormHelperText>}
      </FormControl>
    </div>
  );
}

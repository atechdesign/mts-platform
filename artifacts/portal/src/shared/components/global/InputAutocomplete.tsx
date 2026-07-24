"use client";
import { useState, useEffect, useCallback } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";

interface AutocompleteOption {
  [key: string]: string | number;
}

type AutocompleteValue = string | number | null;
type AutocompleteItem = string | number | AutocompleteOption;
type AutocompleteItems = readonly AutocompleteItem[];

interface InputAutocompleteProps {
  readonly items: AutocompleteItems;
  readonly item_text?: string;
  readonly item_value?: string;
  readonly label?: string;
  readonly placeholder?: string;
  readonly required?: boolean;
  readonly value?: AutocompleteValue;
  readonly onChange?: (value: AutocompleteValue) => void;
  readonly onBlur?: (value: AutocompleteValue) => void;
  readonly error?: boolean;
  readonly helperText?: string;
  readonly disabled?: boolean;
  readonly name?: string;
  readonly freeSolo?: boolean;
  readonly data_testid?: string;
}

export default function InputAutocomplete({
  items,
  item_text = "name",
  item_value = "id",
  label,
  placeholder,
  required,
  value,
  onChange,
  onBlur,
  error,
  helperText,
  disabled,
  name,
  freeSolo = false,
  data_testid,
}: InputAutocompleteProps) {
  // Controlled inputValue state
  const [inputValue, setInputValue] = useState("");

  const getLabel = useCallback(
    (option: AutocompleteItem | null | undefined): string => {
      if (option === null || option === undefined) return "";
      if (typeof option === "string" || typeof option === "number")
        return String(option);
      return String(option?.[item_text] ?? option?.label ?? option?.name ?? "");
    },
    [item_text],
  );

  const resolveValueFromOption = useCallback(
    (option: AutocompleteItem | null | undefined): AutocompleteValue => {
      if (option === null || option === undefined) return null;
      if (typeof option === "string" || typeof option === "number")
        return option;
      return (
        option?.[item_value] ?? option?.value ?? option?.[item_text] ?? null
      );
    },
    [item_value, item_text],
  );

  // Find the option object that matches the current primitive value
  const selectedOption = (() => {
    // ถ้า value เป็น undefined หรือ null ให้ return null
    if (value === null || value === undefined || value === "" || items == null)
      return null;
    const found = items.find((opt) => {
      if (typeof opt === "string" || typeof opt === "number") {
        return String(opt) === String(value);
      }
      // object
      const val = opt?.[item_value] ?? opt?.["value"] ?? opt?.[item_text];
      return String(val) === String(value);
    });
    return (found as AutocompleteOption | string | number) ?? null;
  })();

  // Sync inputValue เมื่อ value เปลี่ยน
  useEffect(() => {
    if (selectedOption !== null) {
      setInputValue(getLabel(selectedOption));
    } else if (value === null || value === undefined || value === "") {
      setInputValue("");
    }
  }, [value, selectedOption, getLabel]);

  return (
    <div>
      {label && (
        <p className="mb-1 text-[14px]">
          {label} {required && <span className="text-red-500">*</span>}
        </p>
      )}

      <Autocomplete
        disabled={disabled}
        data-testid={data_testid}
        fullWidth
        disablePortal
        options={items}
        value={selectedOption}
        inputValue={inputValue}
        freeSolo={freeSolo}
        onInputChange={(_, newInputValue) => {
          setInputValue(newInputValue);
        }}
        onChange={(_, newOption) => {
          const newVal = resolveValueFromOption(newOption);
          if (onChange) onChange(newVal);
        }}
        getOptionLabel={(option) => getLabel(option)}
        isOptionEqualToValue={(option, val) => {
          const optVal = resolveValueFromOption(option);
          const valVal = resolveValueFromOption(val);
          return String(optVal) === String(valVal);
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            placeholder={placeholder || "Select"}
            size="small"
            error={error}
            helperText={helperText}
            disabled={disabled}
            name={name}
            onBlur={(e) => {
              if (!onBlur) return;
              const currentInputValue = (e.target as HTMLInputElement).value;

              // Try to match typed value to an existing option
              let matched: AutocompleteItem | null = null;
              if (items && Array.isArray(items)) {
                matched =
                  items.find((opt) => {
                    if (opt === null || opt === undefined) return false;
                    if (typeof opt === "string" || typeof opt === "number") {
                      return String(opt) === String(currentInputValue);
                    }
                    const val =
                      opt?.[item_value] ?? opt?.value ?? opt?.[item_text];
                    const labelStr = String(
                      opt?.[item_text] ?? opt?.label ?? opt?.name ?? "",
                    );
                    return (
                      String(val) === String(currentInputValue) ||
                      labelStr === String(currentInputValue)
                    );
                  }) ?? null;
              }

              let send: AutocompleteValue;
              if (matched) {
                send = resolveValueFromOption(matched);
              } else if (currentInputValue === "") {
                send = null;
              } else {
                send = currentInputValue;
              }
              onBlur(send);
            }}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 1,
              },
            }}
          />
        )}
      />
    </div>
  );
}

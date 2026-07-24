"use client";
import { DatePicker as MuiDatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { Dayjs } from "dayjs";

interface DatePickerProps {
  label?: string;
  required?: boolean;
  value?: string | Date | Dayjs | null;
  onChange?: (value: string | null) => void;
  error?: boolean;
  helperText?: string;
  disabled?: boolean;
  format?: string;
  disablePast?: boolean;
  disableFuture?: boolean;
  minDate?: string | Date | Dayjs;
  maxDate?: string | Date | Dayjs;
  data_testid?: string;
}

export default function DatePicker({
  label,
  required,
  value,
  onChange,
  disabled,
  format = "DD/MM/YYYY",
  disablePast = false,
  disableFuture = false,
  minDate,
  maxDate,
  data_testid,
  error,
  helperText,
}: Readonly<DatePickerProps>) {
  const dayjsValue = value ? dayjs(value) : null;
  const handleChange = (newValue: Dayjs | null) => {
    if (onChange) {
      if (newValue?.isValid()) {
        const now = dayjs();
        onChange(
          newValue
            ?.hour(now.hour())
            .minute(now.minute())
            .second(now.second())
            .toISOString(),
        );
      } else {
        onChange(null);
      }
    }
  };

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <div>
        {label && (
          <p className="mb-1 text-[14px]">
            {label} {required && <span className="text-red-500">*</span>}
          </p>
        )}
        <div className="bg-white rounded-lg">
          <MuiDatePicker
            value={dayjsValue}
            onChange={handleChange}
            format={format}
            disabled={disabled}
            disablePast={disablePast}
            disableFuture={disableFuture}
            minDate={minDate ? dayjs(minDate) : undefined}
            maxDate={maxDate ? dayjs(maxDate) : undefined}
            data-testid={data_testid}
            sx={{ width: "100%" }}
            slotProps={{
              textField: {
                size: "small",
                fullWidth: true,

                sx: {
                  "& .MuiOutlinedInput-root": {
                    borderRadius: 1,
                  },
                },
                error: !!error,
              },
            }}
          />
        </div>
      </div>
      {helperText && <p className="mt-1 text-sm text-red-500">{helperText}</p>}
    </LocalizationProvider>
  );
}

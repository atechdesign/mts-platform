"use client";

import { useState, useEffect, useRef } from "react";
import {
  TextField,
  Autocomplete,
  CircularProgress,
  Box,
  Typography,
  InputAdornment,
} from "@mui/material";
import { LocationOn, Search } from "@mui/icons-material";

interface MapboxFeature {
  id: string;
  place_name: string;
  center: [number, number]; // [lng, lat]
  geometry: {
    type: string;
    coordinates: [number, number];
  };
  properties: {
    accuracy?: string;
  };
}

interface MapboxResponse {
  features: MapboxFeature[];
}

export interface MapLocation {
  place_name: string;
  lat: number;
  lng: number;
}

interface InputMapSearchProps {
  label?: string;
  placeholder?: string;
  required?: boolean;
  value?: MapLocation | null;
  onChange?: (location: MapLocation | null) => void;
  onBlur?: () => void;
  error?: boolean;
  helperText?: string;
  disabled?: boolean;
}

const MAPBOX_API_KEY = process.env.NEXT_PUBLIC_MAPBOX_API_KEY;

// Bounding box สำหรับประเทศลาว [min_lng, min_lat, max_lng, max_lat]
const LAOS_BBOX = "100.0843,13.9096,107.6346,22.5086";

// พิกัดกลางประเทศลาว (วียงจัน)
const LAOS_CENTER = { lat: 17.9757, lng: 102.6331 };

export default function InputMapSearch({
  label,
  placeholder = "ຄົ້ນຫາສະຖານທີ່ ຫຼື ປ້ອນ lat, lng",
  required,
  value,
  onChange,
  onBlur,
  error,
  helperText,
  disabled,
}: Readonly<InputMapSearchProps>) {
  const [inputValue, setInputValue] = useState("");
  const [options, setOptions] = useState<MapLocation[]>([]);
  const [loading, setLoading] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync inputValue กับ value prop เมื่อ value เปลี่ยนจากภายนอก (เช่น จากการปักหมุดบนแผนที่)
  useEffect(() => {
    if (value) {
      setInputValue(value.place_name);
    } else {
      setInputValue("");
    }
  }, [value]);

  // ฟังก์ชันตรวจสอบว่าเป็น lat,lng format หรือไม่
  const parseLatLng = (input: string): MapLocation | null => {
    // รองรับ format: "17.9642, 102.6264" หรือ "17.9642,102.6264"
    const latLngRegex = /^(-?\d+(?:\.\d*)?)\s*,\s*(-?\d+(?:\.\d*)?)$/;
    const match = latLngRegex.exec(input.trim());

    if (match) {
      const lat = Number.parseFloat(match[1]);
      const lng = Number.parseFloat(match[2]);

      // ตรวจสอบว่า lat/lng อยู่ในช่วงที่ถูกต้อง
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return {
          place_name: `${lat}, ${lng}`,
          lat,
          lng,
        };
      }
    }
    return null;
  };

  // ฟังก์ชันค้นหาสถานที่จาก Mapbox
  const searchPlaces = async (query: string): Promise<MapLocation[]> => {
    if (!query || query.length < 2 || !MAPBOX_API_KEY) {
      return [];
    }

    // ยกเลิก request ก่อนหน้า
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    try {
      // ใช้ proximity เพื่อให้ผลลัพธ์ใกล้ลาวมาก่อน
      // ใช้ bbox เพื่อจำกัดขอบเขตในประเทศลาว
      // เพิ่ม types เพื่อค้นหาได้หลายประเภท
      const params = new URLSearchParams({
        access_token: MAPBOX_API_KEY,
        proximity: `${LAOS_CENTER.lng},${LAOS_CENTER.lat}`,
        bbox: LAOS_BBOX,
        language: "lo,en,th",
        limit: "10",
        types:
          "country,region,district,place,locality,neighborhood,address,poi",
        fuzzyMatch: "true",
      });

      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?${params}`,
        { signal: abortControllerRef.current.signal },
      );

      if (!response.ok) {
        throw new Error("Failed to fetch places");
      }

      const data: MapboxResponse = await response.json();

      return data.features.map((feature) => ({
        place_name: feature.place_name,
        lng: feature.center[0],
        lat: feature.center[1],
      }));
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        return [];
      }
      console.error("Mapbox search error:", err);
      return [];
    }
  };

  // เมื่อ input เปลี่ยน - ใช้ debounce
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (!inputValue) {
      setOptions([]);
      return;
    }

    // ตรวจสอบว่าเป็น lat,lng หรือไม่
    const latLngResult = parseLatLng(inputValue);
    if (latLngResult) {
      setOptions([latLngResult]);
      return;
    }

    // Debounce การค้นหา
    debounceTimerRef.current = setTimeout(async () => {
      setLoading(true);
      const results = await searchPlaces(inputValue);
      setOptions(results);
      setLoading(false);
    }, 300);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [inputValue]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  return (
    <div>
      {label && (
        <p className="mb-1 text-[14px]">
          {label} {required && <span className="text-red-500">*</span>}
        </p>
      )}
      <Autocomplete
        fullWidth
        freeSolo
        disabled={disabled}
        value={value ?? null}
        inputValue={inputValue}
        options={options}
        loading={loading}
        getOptionLabel={(option) => {
          if (typeof option === "string") return option;
          return option.place_name;
        }}
        isOptionEqualToValue={(option, val) =>
          option.lat === val.lat && option.lng === val.lng
        }
        filterOptions={(x) => x} // ไม่กรอง เพราะใช้ API แล้ว
        onInputChange={(_, newInputValue) => {
          setInputValue(newInputValue);
        }}
        onChange={(_, newValue) => {
          if (typeof newValue === "string") {
            // User พิมพ์แล้ว enter โดยไม่เลือก option
            const latLngResult = parseLatLng(newValue);
            if (latLngResult) {
              onChange?.(latLngResult);
            }
          } else {
            onChange?.(newValue);
          }
        }}
        onBlur={onBlur}
        renderInput={(params) => (
          <TextField
            {...params}
            placeholder={placeholder}
            size="small"
            error={error}
            helperText={helperText}
            InputProps={{
              ...params.InputProps,
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" color="action" />
                </InputAdornment>
              ),
              endAdornment: (
                <>
                  {loading && <CircularProgress color="inherit" size={20} />}
                  {params.InputProps.endAdornment}
                </>
              ),
            }}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 1,
                background: "#fff",
              },
            }}
          />
        )}
        renderOption={(props, option) => {
          const { key, ...otherProps } = props;
          return (
            <Box
              component="li"
              key={key}
              {...otherProps}
              sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}
            >
              <LocationOn color="action" sx={{ mt: 0.5 }} />
              <Box>
                <Typography variant="body2">{option.place_name}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {option.lat.toFixed(6)}, {option.lng.toFixed(6)}
                </Typography>
              </Box>
            </Box>
          );
        }}
        noOptionsText="ບໍ່ພົບຜົນລັບ"
        loadingText="ກຳລັງຄົ້ນຫາ..."
      />
    </div>
  );
}

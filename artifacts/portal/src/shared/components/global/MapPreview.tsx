"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Box, Typography, Button } from "@mui/material";
import { LocationOn, ContentCopy } from "@mui/icons-material";

export interface MapCoordinates {
  lat: number;
  lng: number;
}

interface MapPreviewProps {
  lat?: number;
  lng?: number;
  zoom?: number;
  height?: number | string;
  className?: string;
  draggable?: boolean;
  onLocationChange?: (coords: MapCoordinates) => void;
  disableClick?: boolean;
}

const MAPBOX_API_KEY = process.env.NEXT_PUBLIC_MAPBOX_API_KEY;

export default function MapPreview({
  lat = 17.9642, // Default: Vientiane
  lng = 102.6264,
  zoom = 14,
  height = 300,
  className,
  draggable = true,
  onLocationChange,
  disableClick = false,
}: Readonly<MapPreviewProps>) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const mapboxglRef = useRef<typeof import("mapbox-gl").default | null>(null);
  const [isMapInitialized, setIsMapInitialized] = useState(false);
  const [currentCoords, setCurrentCoords] = useState<MapCoordinates>({
    lat,
    lng,
  });
  const [copied, setCopied] = useState(false);

  // Stable callback ref for onLocationChange
  const onLocationChangeRef = useRef(onLocationChange);
  onLocationChangeRef.current = onLocationChange;

  // Copy coordinates to clipboard
  const handleCopyCoords = async () => {
    const coordString = `${currentCoords.lat.toFixed(6)}, ${currentCoords.lng.toFixed(6)}`;
    try {
      await navigator.clipboard.writeText(coordString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  // Handle marker/map click location change
  const handleLocationUpdate = useCallback((newLat: number, newLng: number) => {
    const newCoords = { lat: newLat, lng: newLng };
    setCurrentCoords(newCoords);
    onLocationChangeRef.current?.(newCoords);
  }, []);

  // Initialize map only once
  useEffect(() => {
    if (!MAPBOX_API_KEY || !mapContainerRef.current || mapRef.current) {
      return;
    }

    const initMap = async () => {
      const mapboxglModule = await import("mapbox-gl");
      const mapboxglLib = mapboxglModule.default;
      mapboxglRef.current = mapboxglLib;
      await import("mapbox-gl/dist/mapbox-gl.css");

      if (!mapContainerRef.current || mapRef.current) return;

      mapboxglLib.accessToken = MAPBOX_API_KEY;

      // ใช้ค่า lat/lng ปัจจุบันจาก props
      mapRef.current = new mapboxglLib.Map({
        container: mapContainerRef.current,
        style: "mapbox://styles/mapbox/streets-v12",
        center: [lng, lat],
        zoom: zoom,
      });

      // เพิ่ม marker (draggable)
      markerRef.current = new mapboxglLib.Marker({
        color: "#FF0000",
        draggable: draggable,
      })
        .setLngLat([lng, lat])
        .addTo(mapRef.current);

      // Event listener เมื่อลาก marker เสร็จ
      if (draggable) {
        markerRef.current.on("dragend", () => {
          const lngLat = markerRef.current?.getLngLat();
          if (lngLat) {
            handleLocationUpdate(lngLat.lat, lngLat.lng);
          }
        });
      }

      // Event listener เมื่อคลิกบนแผนที่
      if (!disableClick) {
        mapRef.current.on("click", (e) => {
          const { lng: clickLng, lat: clickLat } = e.lngLat;
          markerRef.current?.setLngLat([clickLng, clickLat]);
          handleLocationUpdate(clickLat, clickLng);
        });
      }

      // เพิ่ม navigation controls
      mapRef.current.addControl(
        new mapboxglLib.NavigationControl(),
        "top-right",
      );

      // รอให้ map load เสร็จก่อน
      mapRef.current.on("load", () => {
        setIsMapInitialized(true);
      });
    };

    initMap();

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
        setIsMapInitialized(false);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Init once only

  // Auto-resize map when container size changes (e.g., Drawer open/close)
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const resizeObserver = new ResizeObserver(() => {
      // Small delay to ensure container has finished resizing
      setTimeout(() => {
        mapRef.current?.resize();
      }, 100);
    });

    resizeObserver.observe(mapContainerRef.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // อัพเดทตำแหน่งเมื่อ lat/lng เปลี่ยนจาก props
  useEffect(() => {
    if (!isMapInitialized || !mapRef.current || !markerRef.current) {
      return;
    }

    // อัพเดท marker และ map center
    markerRef.current.setLngLat([lng, lat]);

    mapRef.current.easeTo({
      center: [lng, lat],
      zoom: zoom,
      duration: 500,
    });

    setCurrentCoords({ lat, lng });
  }, [lat, lng, zoom, isMapInitialized]);

  if (!MAPBOX_API_KEY) {
    return (
      <Box
        sx={{
          height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#f5f5f5",
          borderRadius: 1,
          border: "1px solid #e0e0e0",
        }}
      >
        Mapbox API key is not configured
      </Box>
    );
  }

  return (
    <Box className={className} data-testid="map-preview-container">
      {/* Map Container */}
      <Box
        ref={mapContainerRef}
        data-testid="map-preview-map"
        sx={{
          height,
          width: "100%",
          borderRadius: 1,
          overflow: "hidden",
          cursor: disableClick ? "default" : "crosshair",
        }}
      />

      {/* Coordinates Display */}
      <Box
        sx={{
          mt: 1,
          p: 1.5,
          backgroundColor: "#f8f9fa",
          borderRadius: 1,
          border: "1px solid #e0e0e0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <LocationOn color="error" fontSize="small" />
          <Typography variant="body2" color="text.secondary">
            ຕຳແໜ່ງ:
          </Typography>
          <Typography
            variant="body2"
            fontWeight="medium"
            fontFamily="monospace"
          >
            {currentCoords.lat.toFixed(6)}, {currentCoords.lng.toFixed(6)}
          </Typography>
        </Box>
        <Button
          variant="text"
          size="small"
          disableElevation
          onClick={handleCopyCoords}
          startIcon={<ContentCopy fontSize="small" />}
          className="!text-slate-500"
          data-testid="map-preview-copy-coords-button"
        >
          {copied ? "ຄັດລອກແລ້ວ!" : "ຄັດລອກ"}
        </Button>
      </Box>

      {/* Help Text */}
      {!disableClick && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ mt: 0.5, display: "block" }}
        >
          💡 ຄລິກເທິງແຜນທີ່ ຫຼື ລາກໝຸດສີແດງເພື່ອປ່ຽນຕຳແໜ່ງ
        </Typography>
      )}
    </Box>
  );
}

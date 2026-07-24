"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import {
  Button,
  IconButton,
  Tooltip,
  Box,
  Typography,
  Divider,
} from "@mui/material";
import {
  DeleteOutline,
  UndoOutlined,
  CheckCircleOutline,
  SquareFoot,
} from "@mui/icons-material";
import * as turf from "@turf/turf";

// Set Mapbox access token - should be in environment variable
mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_API_KEY || "";

export interface PolygonCoordinate {
  lng: number;
  lat: number;
}

interface MapPolygonPickerProps {
  initialCoordinates?: PolygonCoordinate[];
  onCoordinatesChange?: (coordinates: PolygonCoordinate[]) => void;
  height?: string | number;
  center?: [number, number]; // [lng, lat]
  zoom?: number;
  readOnly?: boolean;
  disable?: boolean;
}

export default function MapPolygonPicker({
  initialCoordinates = [],
  onCoordinatesChange,
  height = 320,
  center = [102.6265615, 17.9637419], // Default center (Laos)
  zoom = 13,
  readOnly = false,
  disable = false,
}: Readonly<MapPolygonPickerProps>) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  const [coordinates, setCoordinates] =
    useState<PolygonCoordinate[]>(initialCoordinates);
  const [isDrawing, setIsDrawing] = useState(false);

  // Calculate polygon area using Turf.js
  const areaData = useMemo(() => {
    if (coordinates.length < 3) {
      return null;
    }

    const polygonCoords = [
      ...coordinates.map((c) => [c.lng, c.lat] as [number, number]),
      [coordinates[0].lng, coordinates[0].lat] as [number, number],
    ];

    try {
      const polygon = turf.polygon([polygonCoords]);
      const areaInSqMeters = turf.area(polygon);

      const sqMeters = areaInSqMeters;
      const sqKilometers = areaInSqMeters / 1_000_000;
      const hectares = areaInSqMeters / 10_000;

      return { sqMeters, sqKilometers, hectares };
    } catch {
      return null;
    }
  }, [coordinates]);

  // Update polygon on map
  const updatePolygon = useCallback((coords: PolygonCoordinate[]) => {
    if (!map.current) return;

    const polygonSource = map.current.getSource(
      "polygon",
    ) as mapboxgl.GeoJSONSource;
    const lineSource = map.current.getSource(
      "drawing-line",
    ) as mapboxgl.GeoJSONSource;

    if (!polygonSource) return;

    // Create line coordinates for drawing preview
    const lineCoords = coords.map((c) => [c.lng, c.lat]);

    // Update drawing line (shows connection between points while drawing)
    if (lineSource) {
      lineSource.setData({
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: lineCoords,
        },
      });
    }

    // Create closed polygon (first point = last point) - only if 3+ points
    if (coords.length >= 3) {
      const polygonCoords = [
        ...coords.map((c) => [c.lng, c.lat]),
        [coords[0].lng, coords[0].lat],
      ];

      polygonSource.setData({
        type: "Feature",
        properties: {},
        geometry: {
          type: "Polygon",
          coordinates: [polygonCoords],
        },
      });
    } else {
      // Clear polygon if less than 3 points
      polygonSource.setData({
        type: "Feature",
        properties: {},
        geometry: {
          type: "Polygon",
          coordinates: [[]],
        },
      });
    }
  }, []);

  // Add a single marker
  const addMarker = useCallback(
    (coord: PolygonCoordinate, index: number) => {
      if (!map.current || readOnly) return;

      const el = document.createElement("div");
      el.className = "polygon-marker";
      el.style.cssText = `
      width: 16px;
      height: 16px;
      background-color: #4F46E5;
      border: 2px solid white;
      border-radius: 50%;
      cursor: pointer;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
    `;

      const marker = new mapboxgl.Marker({
        element: el,
        draggable: !readOnly,
      })
        .setLngLat([coord?.lng, coord?.lat])
        .addTo(map.current);

      // Handle marker drag
      marker.on("dragend", () => {
        const lngLat = marker.getLngLat();
        // We need the latest coordinates. Since addMarker is memoized, we should use the ref strategy here too if possible.
        // But addMarker is created once? No, it's recreated if deps change.
        // Let's use functional update just for state, BUT move side effect out?
        // We can't easily move it out because we don't have the new coords outside the setter easily without duplicating logic.
        // EXCEPT: setCoordinates callback must correspond to React internals.
        // Better: Use the ref inside as well.

        const currentCoords = coordinatesRef.current;
        const newCoords = [...currentCoords];
        newCoords[index] = { lng: lngLat.lng, lat: lngLat.lat };

        setCoordinates(newCoords);
        updatePolygon(newCoords);
        onCoordinatesChange?.(newCoords);
      });

      markersRef.current.push(marker);
    },
    [readOnly, updatePolygon, onCoordinatesChange],
  );

  // Add multiple markers
  const addMarkers = useCallback(
    (coords: PolygonCoordinate[]) => {
      for (let i = 0; i < coords.length; i++) {
        addMarker(coords[i], i);
      }
    },
    [addMarker],
  );

  // Clear all markers
  const clearMarkers = useCallback(() => {
    for (const marker of markersRef.current) {
      marker.remove();
    }
    markersRef.current = [];
  }, []);

  // Sync coordinates when initialCoordinates changes (e.g., from store)
  useEffect(() => {
    if (initialCoordinates.length > 0) {
      setCoordinates(initialCoordinates);
      // Clear existing markers and add new ones
      clearMarkers();
      if (map.current?.loaded()) {
        updatePolygon(initialCoordinates);
        addMarkers(initialCoordinates);
        // Pan to center of coordinates
        const sumLng = initialCoordinates.reduce((acc, c) => acc + c.lng, 0);
        const sumLat = initialCoordinates.reduce((acc, c) => acc + c.lat, 0);
        const centerLng = sumLng / initialCoordinates.length;
        const centerLat = sumLat / initialCoordinates.length;
        map.current?.flyTo({ center: [centerLng, centerLat], zoom: 14 });
      }
    }
  }, [initialCoordinates, clearMarkers, updatePolygon, addMarkers]);

  // Keep track of latest initialCoordinates for map load event
  const initialCoordRef = useRef(initialCoordinates);
  useEffect(() => {
    initialCoordRef.current = initialCoordinates;
  }, [initialCoordinates]);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: center,
      zoom: zoom,
    });

    map.current.addControl(new mapboxgl.NavigationControl(), "top-right");

    map.current.on("load", () => {
      // Add polygon source
      map.current?.addSource("polygon", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: {
            type: "Polygon",
            coordinates: [[]],
          },
        },
      });

      // Add drawing line source (for showing lines while drawing)
      map.current?.addSource("drawing-line", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: {
            type: "LineString",
            coordinates: [],
          },
        },
      });

      // Add polygon fill layer
      map.current?.addLayer({
        id: "polygon-fill",
        type: "fill",
        source: "polygon",
        paint: {
          "fill-color": "#4F46E5",
          "fill-opacity": 0.3,
        },
      });

      // Add polygon outline layer
      map.current?.addLayer({
        id: "polygon-outline",
        type: "line",
        source: "polygon",
        paint: {
          "line-color": "#4F46E5",
          "line-width": 2,
        },
      });

      // Add drawing line layer (shows connection between points while drawing)
      map.current?.addLayer({
        id: "drawing-line",
        type: "line",
        source: "drawing-line",
        paint: {
          "line-color": "#4F46E5",
          "line-width": 2,
          "line-dasharray": [2, 2], // Dashed line for drawing preview
        },
      });

      // Update polygon if initial coordinates exist
      // Use ref to get the latest coordinates even if they changed during map load
      const latestInitialCoords = initialCoordRef.current;
      if (latestInitialCoords.length > 0) {
        updatePolygon(latestInitialCoords);
        addMarkers(latestInitialCoords);
        // Pan to center of coordinates
        const sumLng = latestInitialCoords.reduce((acc, c) => acc + c.lng, 0);
        const sumLat = latestInitialCoords.reduce((acc, c) => acc + c.lat, 0);
        const centerLng = sumLng / latestInitialCoords.length;
        const centerLat = sumLat / latestInitialCoords.length;
        map.current?.flyTo({ center: [centerLng, centerLat], zoom: 14 });
      }
    });

    return () => {
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-resize map when container size changes (e.g., Drawer open/close)
  useEffect(() => {
    if (!mapContainer.current) return;

    const resizeObserver = new ResizeObserver(() => {
      // Small delay to ensure container has finished resizing
      setTimeout(() => {
        map.current?.resize();
      }, 100);
    });

    resizeObserver.observe(mapContainer.current);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  // Keep track of coordinates for event handlers to avoid closure staleness
  const coordinatesRef = useRef(coordinates);
  useEffect(() => {
    coordinatesRef.current = coordinates;
  }, [coordinates]);

  // Handle map click for adding points
  useEffect(() => {
    if (!map.current || readOnly) return;

    const handleClick = (e: mapboxgl.MapMouseEvent) => {
      if (!isDrawing) return;

      const newCoord: PolygonCoordinate = {
        lng: e.lngLat.lng,
        lat: e.lngLat.lat,
      };

      const newCoords = [...coordinatesRef.current, newCoord];

      setCoordinates(newCoords);
      updatePolygon(newCoords);
      addMarker(newCoord, newCoords.length - 1);
      onCoordinatesChange?.(newCoords);
    };

    map.current.on("click", handleClick);

    return () => {
      map.current?.off("click", handleClick);
    };
    // Removed onCoordinatesChange, addMarker, updatePolygon from deps since they are stable or handled
    // checks: isDrawing, readOnly are primitives/stable logic
  }, [isDrawing, readOnly, onCoordinatesChange, addMarker, updatePolygon]);

  // Start drawing mode
  const handleStartDrawing = () => {
    setIsDrawing(true);
  };

  // Stop drawing mode
  const handleStopDrawing = () => {
    setIsDrawing(false);
  };

  // Undo last point
  const handleUndo = () => {
    if (coordinatesRef.current.length === 0) return;

    const lastMarker = markersRef.current.pop();
    lastMarker?.remove();

    const newCoords = coordinatesRef.current.slice(0, -1);

    setCoordinates(newCoords);
    updatePolygon(newCoords);
    onCoordinatesChange?.(newCoords);
  };

  // Clear all points
  const handleClear = () => {
    clearMarkers();
    setCoordinates([]);
    updatePolygon([]);
    onCoordinatesChange?.([]);
  };

  return (
    <Box>
      {/* Map Container */}
      <Box
        sx={{
          position: "relative",
          borderRadius: "12px",
          overflow: "hidden",
          border: "1px solid #DEDDFF",
        }}
      >
        <div
          ref={mapContainer}
          style={{
            width: "100%",
            height: typeof height === "number" ? `${height}px` : height,
          }}
        />

        {/* Map Controls */}
        {!readOnly && !disable && (
          <Box
            sx={{
              position: "absolute",
              top: 10,
              left: 10,
              display: "flex",
              gap: 1,
              zIndex: 1,
            }}
          >
            {isDrawing ? (
              <Button
                variant="contained"
                size="small"
                color="success"
                onClick={handleStopDrawing}
                startIcon={<CheckCircleOutline />}
                className="!text-white"
              >
                ບັນທຶກ
              </Button>
            ) : (
              <Button
                variant="contained"
                size="small"
                onClick={handleStartDrawing}
                sx={{
                  backgroundColor: "#4F46E5",
                  "&:hover": { backgroundColor: "#4338CA" },
                }}
              >
                ເລີ່ມໝາຍ Polygon
              </Button>
            )}

            <Tooltip title="ຍົກເລີກຈຸດຫຼ້າສຸດ">
              <IconButton
                size="small"
                onClick={handleUndo}
                disabled={coordinates.length === 0}
                sx={{
                  backgroundColor: "white",
                  "&:hover": { backgroundColor: "#f5f5f5" },
                }}
              >
                <UndoOutlined />
              </IconButton>
            </Tooltip>

            <Tooltip title="ລຶບທັງໝົດ">
              <IconButton
                size="small"
                onClick={handleClear}
                disabled={coordinates.length === 0}
                sx={{
                  backgroundColor: "white",
                  "&:hover": { backgroundColor: "#f5f5f5" },
                }}
              >
                <DeleteOutline />
              </IconButton>
            </Tooltip>
          </Box>
        )}

        {/* Drawing hint */}
        {isDrawing && (
          <Box
            sx={{
              position: "absolute",
              bottom: 10,
              left: "50%",
              transform: "translateX(-50%)",
              backgroundColor: "rgba(79, 70, 229, 0.9)",
              color: "white",
              padding: "8px 16px",
              borderRadius: "8px",
              fontSize: "14px",
            }}
          >
            ກົດເທິງແຜນທີ່ເພື່ອເພີ່ມຈຸດ ({coordinates.length} ຈຸດ)
          </Box>
        )}

        {/* Area Display - Glassmorphism Panel */}
        {areaData && (
          <Box
            sx={{
              position: "absolute",
              bottom: 16,
              right: 16,
              width: "100%",
              minWidth: 280,
              maxWidth: 400,
              p: 2,
              borderRadius: "16px",
              background: "rgba(255, 255, 255, 0.75)",
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
              border: "1px solid rgba(255, 255, 255, 0.3)",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.12)",
              zIndex: 10,
            }}
          >
            <Box
              sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}
            >
              <Box
                sx={{
                  width: 32,
                  height: 32,
                  borderRadius: "8px",
                  background:
                    "linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <SquareFoot sx={{ color: "white", fontSize: 18 }} />
              </Box>
              <Typography
                variant="subtitle2"
                sx={{ fontWeight: 700, color: "#1E1B4B" }}
              >
                Polygon Area
              </Typography>
            </Box>

            <Box sx={{ display: "flex", gap: 1, mb: 1.5 }}>
              <Box
                sx={{
                  flex: 1,
                  textAlign: "center",
                  py: 1,
                  px: 0.5,
                  borderRadius: "10px",
                  background: "rgba(99, 102, 241, 0.1)",
                  border: "1px solid rgba(99, 102, 241, 0.2)",
                }}
              >
                <Typography
                  variant="h6"
                  sx={{
                    fontWeight: 800,
                    color: "#4F46E5",
                    lineHeight: 1.2,
                    fontSize: "14px",
                  }}
                >
                  {areaData.sqMeters.toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  })}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ color: "#6366F1", fontWeight: 500, fontSize: "10px" }}
                >
                  ຕາແມັດ
                </Typography>
              </Box>
              <Box
                sx={{
                  flex: 1,
                  textAlign: "center",
                  py: 1,
                  px: 0.5,
                  borderRadius: "10px",
                  background: "rgba(139, 92, 246, 0.1)",
                  border: "1px solid rgba(139, 92, 246, 0.2)",
                }}
              >
                <Typography
                  variant="h6"
                  sx={{
                    fontWeight: 800,
                    color: "#7C3AED",
                    lineHeight: 1.2,
                    fontSize: "14px",
                  }}
                >
                  {areaData.hectares.toLocaleString(undefined, {
                    maximumFractionDigits: 4,
                  })}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ color: "#8B5CF6", fontWeight: 500, fontSize: "10px" }}
                >
                  ເຮັກຕາ
                </Typography>
              </Box>
              <Box
                sx={{
                  flex: 1,
                  textAlign: "center",
                  py: 1,
                  px: 0.5,
                  borderRadius: "10px",
                  background: "rgba(168, 85, 247, 0.1)",
                  border: "1px solid rgba(168, 85, 247, 0.2)",
                }}
              >
                <Typography
                  variant="h6"
                  sx={{
                    fontWeight: 800,
                    color: "#9333EA",
                    lineHeight: 1.2,
                    fontSize: "14px",
                  }}
                >
                  {areaData.sqKilometers.toLocaleString(undefined, {
                    maximumFractionDigits: 6,
                  })}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ color: "#A855F7", fontWeight: 500, fontSize: "10px" }}
                >
                  ຕາກິໂລແມັດ
                </Typography>
              </Box>
            </Box>

            <Divider
              sx={{ mb: 1.5, borderColor: "rgba(99, 102, 241, 0.15)" }}
            />

            <Box sx={{ display: "flex", gap: 1 }}>
              <Box
                sx={{
                  flex: 1,
                  py: 0.75,
                  px: 1,
                  borderRadius: "8px",
                  background: "rgba(30, 41, 59, 0.05)",
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    color: "#64748B",
                    fontSize: "9px",
                    fontWeight: 500,
                    textTransform: "uppercase",
                  }}
                >
                  Square Meters
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 700, color: "#1E293B", fontSize: "12px" }}
                >
                  {areaData.sqMeters.toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  })}
                </Typography>
              </Box>
              <Box
                sx={{
                  flex: 1,
                  py: 0.75,
                  px: 1,
                  borderRadius: "8px",
                  background: "rgba(30, 41, 59, 0.05)",
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    color: "#64748B",
                    fontSize: "9px",
                    fontWeight: 500,
                    textTransform: "uppercase",
                  }}
                >
                  Square KM
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 700, color: "#1E293B", fontSize: "12px" }}
                >
                  {areaData.sqKilometers.toLocaleString(undefined, {
                    maximumFractionDigits: 4,
                  })}
                </Typography>
              </Box>
            </Box>
          </Box>
        )}
      </Box>

      {/* Coordinates Display */}
      {coordinates.length > 0 && coordinates.length < 3 && (
        <Box
          sx={{
            mt: 2,
            p: 2,
            borderRadius: "12px",
            backgroundColor: "#F8FAFF",
          }}
        >
          <Typography
            variant="caption"
            color="warning.main"
            sx={{ display: "block", mt: 1 }}
          >
            * ຕ້ອງມີຢ່າງໜ້ອຍ 3 ຈຸດເພື່ອສ້າງ Polygon
          </Typography>
        </Box>
      )}
    </Box>
  );
}

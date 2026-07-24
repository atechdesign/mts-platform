"use client";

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
import {
  useDigitalMapArea,
  type PolygonCoordinate,
} from "@/shared/hooks/useDigitalMapArea";
import { DigitalMap } from "@/shared/types/digitalMap";
import { useEffect } from "react";
export type { PolygonCoordinate } from "@/shared/hooks/useDigitalMapArea";

interface MapPolygonPickerProps {
  initialCoordinates?: PolygonCoordinate[];
  onCoordinatesChange?: (coordinates: PolygonCoordinate[]) => void;
  height?: string | number;
  center?: [number, number];
  zoom?: number;
  readOnly?: boolean;
  disable?: boolean;
  dataDigitalMapArea?: DigitalMap[];
}

export default function MapPolygonPicker({
  initialCoordinates = [],
  onCoordinatesChange,
  height = 320,
  center = [102.6265615, 17.9637419],
  zoom = 13,
  readOnly = false,
  disable = false,
  dataDigitalMapArea,
}: Readonly<MapPolygonPickerProps>) {
  const {
    mapContainer,
    coordinates,
    isDrawing,
    overlaps,
    areaData,
    handleStartDrawing,
    handleStopDrawing,
    handleUndo,
    handleClear,
  } = useDigitalMapArea({
    initialCoordinates,
    onCoordinatesChange,
    center,
    zoom,
    readOnly,
    dataDigitalMapArea: dataDigitalMapArea || [],
  });
  useEffect(() => {
    handleStopDrawing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
            flex: 1,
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
              bottom: { xs: 8, sm: 16 },
              right: { xs: 8, sm: 16 },
              left: { xs: 8, sm: "auto" },
              width: { xs: "auto", sm: "100%" },
              minWidth: { xs: "auto", sm: 280 },
              maxWidth: { xs: "none", sm: 400 },
              maxHeight: { xs: "calc(100% - 60px)", sm: "calc(100% - 100px)" },
              overflowY: "auto",
              p: { xs: 1.5, sm: 2 },
              borderRadius: { xs: "12px", sm: "16px" },
              background: "rgba(255, 255, 255, 0.85)",
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
              border: "1px solid rgba(255, 255, 255, 0.3)",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.12)",
              zIndex: 10,
            }}
          >
            {/* Header */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: { xs: 0.75, sm: 1 },
                mb: { xs: 1, sm: 1.5 },
              }}
            >
              <Box
                sx={{
                  width: { xs: 28, sm: 32 },
                  height: { xs: 28, sm: 32 },
                  borderRadius: "8px",
                  background:
                    "linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <SquareFoot
                  sx={{ color: "white", fontSize: { xs: 16, sm: 18 } }}
                />
              </Box>
              <Typography
                variant="subtitle2"
                sx={{
                  fontWeight: 700,
                  color: "#1E1B4B",
                  letterSpacing: "-0.02em",
                  fontSize: { xs: "13px", sm: "14px" },
                }}
              >
                Polygon Area
              </Typography>
            </Box>

            {/* Metric Units */}
            <Box
              sx={{
                display: "flex",
                gap: { xs: 0.5, sm: 1 },
                mb: { xs: 1, sm: 1.5 },
              }}
            >
              <Box
                sx={{
                  flex: 1,
                  textAlign: "center",
                  py: { xs: 0.75, sm: 1 },
                  px: { xs: 0.25, sm: 0.5 },
                  borderRadius: { xs: "8px", sm: "10px" },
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
                    fontSize: { xs: "12px", sm: "14px" },
                  }}
                >
                  {areaData.sqMeters.toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  })}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: "#6366F1",
                    fontWeight: 900,
                    fontSize: { xs: "12px", sm: "14px" },
                  }}
                >
                  m²
                </Typography>
              </Box>
              <Box
                sx={{
                  flex: 1,
                  textAlign: "center",
                  py: { xs: 0.75, sm: 1 },
                  px: { xs: 0.25, sm: 0.5 },
                  borderRadius: { xs: "8px", sm: "10px" },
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
                    fontSize: { xs: "12px", sm: "14px" },
                  }}
                >
                  {areaData.hectares.toLocaleString(undefined, {
                    maximumFractionDigits: 4,
                  })}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: "#8B5CF6",
                    fontWeight: 900,
                    fontSize: { xs: "12px", sm: "14px" },
                  }}
                >
                  ha
                </Typography>
              </Box>
              <Box
                sx={{
                  flex: 1,
                  textAlign: "center",
                  py: { xs: 0.75, sm: 1 },
                  px: { xs: 0.25, sm: 0.5 },
                  borderRadius: { xs: "8px", sm: "10px" },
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
                    fontSize: { xs: "12px", sm: "14px" },
                  }}
                >
                  {areaData.sqKilometers.toLocaleString(undefined, {
                    maximumFractionDigits: 6,
                  })}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: "#A855F7",
                    fontWeight: 900,
                    fontSize: { xs: "12px", sm: "14px" },
                  }}
                >
                  km²
                </Typography>
              </Box>
            </Box>

            {/* Overlapping Areas Section */}
            {overlaps.length > 0 && (
              <>
                <Divider
                  sx={{
                    my: { xs: 1, sm: 1.5 },
                    borderColor: "rgba(239, 68, 68, 0.3)",
                  }}
                />

                {/* Overlap Header */}
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: { xs: 0.75, sm: 1 },
                    mb: { xs: 1, sm: 1.5 },
                  }}
                >
                  <Box
                    sx={{
                      width: { xs: 28, sm: 32 },
                      height: { xs: 28, sm: 32 },
                      borderRadius: "8px",
                      background:
                        "linear-gradient(135deg, #EF4444 0%, #DC2626 100%)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Typography
                      sx={{
                        color: "white",
                        fontSize: { xs: 14, sm: 16 },
                        fontWeight: 700,
                      }}
                    >
                      !
                    </Typography>
                  </Box>
                  <Typography
                    variant="subtitle2"
                    sx={{
                      fontWeight: 700,
                      color: "#991B1B",
                      letterSpacing: "-0.02em",
                      fontSize: { xs: "13px", sm: "14px" },
                    }}
                  >
                    ພື້ນທີ່ທັບຊ້ອນ ({overlaps.length})
                  </Typography>
                </Box>

                {/* Overlap Items */}
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    gap: { xs: 0.75, sm: 1 },
                  }}
                >
                  {overlaps.map((overlap) => (
                    <Box
                      key={overlap.id}
                      sx={{
                        p: { xs: 1, sm: 1.5 },
                        borderRadius: { xs: "8px", sm: "10px" },
                        background: "rgba(254, 202, 202, 0.3)",
                        border: "1px solid rgba(239, 68, 68, 0.2)",
                      }}
                    >
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 600,
                          color: "#7F1D1D",
                          mb: 0.5,
                          fontSize: { xs: "11px", sm: "12px" },
                        }}
                      >
                        {overlap.name}
                      </Typography>
                      <Box sx={{ display: "flex", gap: { xs: 1, sm: 1.5 } }}>
                        <Box
                          sx={{
                            flex: 1,
                            textAlign: "center",
                            py: { xs: 0.25, sm: 0.5 },
                            px: { xs: 0.25, sm: 0.5 },
                            borderRadius: "6px",
                            background: "rgba(255, 255, 255, 0.6)",
                          }}
                        >
                          <Typography
                            variant="caption"
                            sx={{
                              fontWeight: 700,
                              color: "#DC2626",
                              fontSize: { xs: "10px", sm: "11px" },
                            }}
                          >
                            {overlap.overlapArea.toLocaleString(undefined, {
                              maximumFractionDigits: 2,
                            })}
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{
                              color: "#991B1B",
                              fontSize: { xs: "12px", sm: "14px" },
                              display: "block",
                              fontWeight: 900,
                            }}
                          >
                            m²
                          </Typography>
                        </Box>
                        <Box
                          sx={{
                            flex: 1,
                            textAlign: "center",
                            py: { xs: 0.25, sm: 0.5 },
                            px: { xs: 0.25, sm: 0.5 },
                            borderRadius: "6px",
                            background: "rgba(255, 255, 255, 0.6)",
                          }}
                        >
                          <Typography
                            variant="caption"
                            sx={{
                              fontWeight: 700,
                              color: "#DC2626",
                              fontSize: { xs: "10px", sm: "11px" },
                            }}
                          >
                            {(overlap.overlapArea / 10_000).toLocaleString(
                              undefined,
                              {
                                maximumFractionDigits: 4,
                              },
                            )}
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{
                              color: "#991B1B",
                              fontSize: { xs: "12px", sm: "14px" },
                              display: "block",
                              fontWeight: 900,
                            }}
                          >
                            ha
                          </Typography>
                        </Box>
                      </Box>
                    </Box>
                  ))}
                </Box>

                {/* Total Overlap */}
                <Box
                  sx={{
                    mt: { xs: 1, sm: 1.5 },
                    p: { xs: 0.75, sm: 1 },
                    borderRadius: { xs: "6px", sm: "8px" },
                    background: "rgba(239, 68, 68, 0.15)",
                    border: "1px solid rgba(239, 68, 68, 0.3)",
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{
                      color: "#7F1D1D",
                      fontWeight: 900,
                      fontSize: { xs: "12px", sm: "14px" },
                      textAlign: "center",
                    }}
                  >
                    ພື້ນທີ່ທັບຊ້ອນທັງໝົດ:{" "}
                    <strong style={{ color: "#DC2626" }}>
                      {overlaps
                        .reduce((sum, o) => sum + o.overlapArea, 0)
                        .toLocaleString(undefined, {
                          maximumFractionDigits: 2,
                        })}
                    </strong>{" "}
                    m²
                  </Typography>
                </Box>
              </>
            )}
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

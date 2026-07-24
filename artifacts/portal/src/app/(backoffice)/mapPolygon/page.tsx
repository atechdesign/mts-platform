"use client";

import "mapbox-gl/dist/mapbox-gl.css";
import {
  Box,
  Typography,
  Chip,
  Button,
  Card,
  CardContent,
  IconButton,
  Tooltip,
  TextField,
} from "@mui/material";
import {
  Warning,
  CheckCircle,
  Save,
  Refresh,
  UndoOutlined,
  DeleteOutline,
  SquareFoot,
  Layers,
} from "@mui/icons-material";
import { useMapPolygon } from "./useMapPolygon";

export default function MapPolygonPage() {
  const {
    mapContainer,
    coordinates,
    isDrawing,
    isSaved,
    overlaps,
    areaData,
    inputPolygon,
    setInputPolygon,
    handleStartDrawing,
    handleStopDrawing,
    handleSave,
    handleUndo,
    handleClear,

    handlePolygonInput,
  } = useMapPolygon();

  return (
    <Box className="container max-w-screen-2xl mx-auto p-2">
      <Box className="grid grid-cols-1 lg:grid-cols-6 gap-4">
        {/* Map Section */}

        <Box
          sx={{ p: 2 }}
          className="col-span-1 lg:col-span-4 bg-white dark:bg-slate-800 rounded-[12px] shadow-register"
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              mb: 2,
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <Layers sx={{ color: "#6366F1" }} />
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                ແຜນທີ່
              </Typography>
              <Chip
                size="small"
                label={`${coordinates.length} ຈຸດ`}
                sx={{
                  background:
                    "linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)",
                  color: "white",
                  fontWeight: 600,
                }}
              />
            </Box>
            <Box sx={{ display: "flex", gap: 1 }}>
              <Button
                variant="outlined"
                size="small"
                startIcon={<Refresh />}
                onClick={handleClear}
                sx={{ borderColor: "#E5E7EB", color: "#6B7280" }}
              >
                ລ້າງ
              </Button>
              <Button
                variant="contained"
                size="small"
                startIcon={<Save />}
                onClick={handleSave}
                disabled={coordinates.length < 3 || isSaved}
                sx={{
                  background:
                    "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                  "&:disabled": { background: "#E5E7EB" },
                }}
              >
                ບັນທຶກ
              </Button>
            </Box>
          </Box>
          {/* Input Polygon coordinates */}
          <div className="mb-4">
            <div className="flex items-center gap-3 mb-2">
              <p className="text-sm text-gray-500">ຕຳແໜ່ງ Polygon</p>
              <Button
                variant="contained"
                size="small"
                startIcon={<Save />}
                onClick={handlePolygonInput}
                color="primary"
                disableElevation
                disabled={!inputPolygon}
              >
                ບັນທຶກ
              </Button>
            </div>
            <TextField
              value={inputPolygon}
              multiline
              rows={2}
              fullWidth
              variant="outlined"
              placeholder="[[lat, lng], [lat, lng], ...]"
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                setInputPolygon(e.target.value)
              }
            />
            <p className="text-xs text-gray-400 mt-1">
              format: [[lat, lng], [lat, lng], ...] ຕົວຢ່າງ: [[17.96, 102.62],
              [17.97, 102.63]]
            </p>
          </div>

          {/* Map Container */}
          <Box
            sx={{
              position: "relative",
              borderRadius: "12px",
              overflow: "hidden",
              border: "1px solid #DEDDFF",
            }}
          >
            <div ref={mapContainer} className="w-full h-[500px]" />

            {/* Map Controls */}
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
                  startIcon={<CheckCircle />}
                  className="!text-white"
                  disableElevation
                >
                  ຢຸດແຕ້ມ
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
                  sx={{ backgroundColor: "white" }}
                >
                  <UndoOutlined />
                </IconButton>
              </Tooltip>

              <Tooltip title="ລຶບທັງໝົດ">
                <IconButton
                  size="small"
                  onClick={handleClear}
                  disabled={coordinates.length === 0}
                  sx={{ backgroundColor: "white" }}
                >
                  <DeleteOutline />
                </IconButton>
              </Tooltip>
            </Box>

            {/* Drawing hint */}
            {isDrawing && (
              <Box
                sx={{
                  position: "absolute",
                  bottom: 10,
                  left: "50%",
                  transform: "translateX(-50%)",
                  backgroundColor: "rgba(79,70,229,0.9)",
                  color: "white",
                  px: 2,
                  py: 1,
                  borderRadius: "8px",
                  fontSize: "14px",
                }}
              >
                ກົດເທິງແຜນທີ່ເພື່ອເພີ່ມຈຸດ ({coordinates.length} ຈຸດ)
              </Box>
            )}
          </Box>
        </Box>

        {/* Results Section */}
        <Box
          sx={{ display: "flex", flexDirection: "column", gap: 3, p: 2 }}
          className="col-span-1 lg:col-span-2 bg-gradient-to-br from-slate-50 to-white rounded-[12px] shadow-register border border-slate-100"
        >
          {/* Area Info - Only after save */}
          {isSaved && areaData && (
            <Box
              sx={{
                borderRadius: "16px",
                background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                p: 3,
                boxShadow: "0 10px 40px rgba(102, 126, 234, 0.3)",
              }}
            >
              <Box
                sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 3 }}
              >
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: "12px",
                    background: "rgba(255,255,255,0.2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <SquareFoot sx={{ color: "white", fontSize: 24 }} />
                </Box>
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 700, color: "white" }}
                >
                  ພື້ນທີ່ທີ່ວາດ
                </Typography>
              </Box>
              <Box sx={{ display: "flex", gap: 2 }}>
                <Box
                  sx={{
                    flex: 1,
                    textAlign: "center",
                    py: 2,
                    px: 1,
                    borderRadius: "12px",
                    background: "rgba(255,255,255,0.15)",
                    backdropFilter: "blur(10px)",
                    border: "1px solid rgba(255,255,255,0.2)",
                    transition: "transform 0.2s, background 0.2s",
                    "&:hover": {
                      transform: "translateY(-2px)",
                      background: "rgba(255,255,255,0.25)",
                    },
                  }}
                >
                  <Typography
                    sx={{
                      fontWeight: 800,
                      color: "white",
                      fontSize: "18px",
                      textShadow: "0 2px 4px rgba(0,0,0,0.1)",
                    }}
                  >
                    {areaData.sqMeters.toLocaleString(undefined, {
                      maximumFractionDigits: 2,
                    })}
                  </Typography>
                  <Typography
                    sx={{
                      color: "rgba(255,255,255,0.9)",
                      fontWeight: 600,
                      fontSize: "12px",
                      mt: 0.5,
                    }}
                  >
                    m²
                  </Typography>
                </Box>
                <Box
                  sx={{
                    flex: 1,
                    textAlign: "center",
                    py: 2,
                    px: 1,
                    borderRadius: "12px",
                    background: "rgba(255,255,255,0.15)",
                    backdropFilter: "blur(10px)",
                    border: "1px solid rgba(255,255,255,0.2)",
                    transition: "transform 0.2s, background 0.2s",
                    "&:hover": {
                      transform: "translateY(-2px)",
                      background: "rgba(255,255,255,0.25)",
                    },
                  }}
                >
                  <Typography
                    sx={{
                      fontWeight: 800,
                      color: "white",
                      fontSize: "18px",
                      textShadow: "0 2px 4px rgba(0,0,0,0.1)",
                    }}
                  >
                    {areaData.hectares.toLocaleString(undefined, {
                      maximumFractionDigits: 4,
                    })}
                  </Typography>
                  <Typography
                    sx={{
                      color: "rgba(255,255,255,0.9)",
                      fontWeight: 600,
                      fontSize: "12px",
                      mt: 0.5,
                    }}
                  >
                    ha
                  </Typography>
                </Box>
                <Box
                  sx={{
                    flex: 1,
                    textAlign: "center",
                    py: 2,
                    px: 1,
                    borderRadius: "12px",
                    background: "rgba(255,255,255,0.15)",
                    backdropFilter: "blur(10px)",
                    border: "1px solid rgba(255,255,255,0.2)",
                    transition: "transform 0.2s, background 0.2s",
                    "&:hover": {
                      transform: "translateY(-2px)",
                      background: "rgba(255,255,255,0.25)",
                    },
                  }}
                >
                  <Typography
                    sx={{
                      fontWeight: 800,
                      color: "white",
                      fontSize: "18px",
                      textShadow: "0 2px 4px rgba(0,0,0,0.1)",
                    }}
                  >
                    {areaData.sqKilometers.toLocaleString(undefined, {
                      maximumFractionDigits: 6,
                    })}
                  </Typography>
                  <Typography
                    sx={{
                      color: "rgba(255,255,255,0.9)",
                      fontWeight: 600,
                      fontSize: "12px",
                      mt: 0.5,
                    }}
                  >
                    km²
                  </Typography>
                </Box>
              </Box>
            </Box>
          )}

          {/* Overlap Results - Only after save */}
          {isSaved && (
            <Box
              sx={{
                borderRadius: "16px",
                background: "white",
                border: "1px solid rgba(0,0,0,0.05)",
                boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
                overflow: "hidden",
              }}
            >
              {/* Header */}
              <Box
                sx={{
                  p: 3,
                  background:
                    overlaps.length > 0
                      ? "linear-gradient(135deg, #ff6b6b 0%, #ee5a5a 100%)"
                      : "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      borderRadius: "12px",
                      background: "rgba(255,255,255,0.2)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {overlaps.length > 0 ? (
                      <Warning sx={{ color: "white", fontSize: 24 }} />
                    ) : (
                      <CheckCircle sx={{ color: "white", fontSize: 24 }} />
                    )}
                  </Box>
                  <Box>
                    <Typography
                      variant="h6"
                      sx={{ fontWeight: 700, color: "white" }}
                    >
                      ຜົນການທັບຊ້ອນ
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{ color: "rgba(255,255,255,0.8)" }}
                    >
                      {overlaps.length > 0
                        ? `ພົບ ${overlaps.length} ພື້ນທີ່ທັບຊ້ອນ`
                        : "ບໍ່ມີພື້ນທີ່ທັບຊ້ອນ"}
                    </Typography>
                  </Box>
                </Box>
                <Chip
                  label={`${overlaps.length} ພື້ນທີ່`}
                  sx={{
                    background: "rgba(255,255,255,0.25)",
                    color: "white",
                    fontWeight: 700,
                    backdropFilter: "blur(10px)",
                  }}
                />
              </Box>

              <Box sx={{ p: 3 }}>
                {overlaps.length > 0 ? (
                  <Box
                    sx={{ display: "flex", flexDirection: "column", gap: 2 }}
                  >
                    {/* Total Area Summary with m², ha, km² */}
                    <Box
                      sx={{
                        p: 3,
                        borderRadius: "16px",
                        background:
                          "linear-gradient(135deg, #fff5f5 0%, #fed7d7 100%)",
                        border: "2px solid #feb2b2",
                        mb: 2,
                      }}
                    >
                      <Typography
                        variant="subtitle2"
                        sx={{
                          fontWeight: 700,
                          color: "#c53030",
                          mb: 2,
                          textAlign: "center",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                        }}
                      >
                        ພື້ນທີ່ທັບຊ້ອນທັງໝົດ
                      </Typography>
                      <Box sx={{ display: "flex", gap: 1.5 }}>
                        <Box
                          sx={{
                            flex: 1,
                            textAlign: "center",
                            py: 1.5,
                            borderRadius: "10px",
                            background: "white",
                            boxShadow: "0 2px 8px rgba(197, 48, 48, 0.15)",
                          }}
                        >
                          <Typography
                            sx={{
                              fontWeight: 800,
                              color: "#c53030",
                              fontSize: "16px",
                            }}
                          >
                            {overlaps
                              .reduce((sum, o) => sum + o.overlapArea, 0)
                              .toLocaleString(undefined, {
                                maximumFractionDigits: 2,
                              })}
                          </Typography>
                          <Typography
                            sx={{
                              color: "#e53e3e",
                              fontWeight: 600,
                              fontSize: "11px",
                              mt: 0.5,
                            }}
                          >
                            m²
                          </Typography>
                        </Box>
                        <Box
                          sx={{
                            flex: 1,
                            textAlign: "center",
                            py: 1.5,
                            borderRadius: "10px",
                            background: "white",
                            boxShadow: "0 2px 8px rgba(197, 48, 48, 0.15)",
                          }}
                        >
                          <Typography
                            sx={{
                              fontWeight: 800,
                              color: "#c53030",
                              fontSize: "16px",
                            }}
                          >
                            {(
                              overlaps.reduce(
                                (sum, o) => sum + o.overlapArea,
                                0,
                              ) / 10_000
                            ).toLocaleString(undefined, {
                              maximumFractionDigits: 4,
                            })}
                          </Typography>
                          <Typography
                            sx={{
                              color: "#e53e3e",
                              fontWeight: 600,
                              fontSize: "11px",
                              mt: 0.5,
                            }}
                          >
                            ha
                          </Typography>
                        </Box>
                        <Box
                          sx={{
                            flex: 1,
                            textAlign: "center",
                            py: 1.5,
                            borderRadius: "10px",
                            background: "white",
                            boxShadow: "0 2px 8px rgba(197, 48, 48, 0.15)",
                          }}
                        >
                          <Typography
                            sx={{
                              fontWeight: 800,
                              color: "#c53030",
                              fontSize: "16px",
                            }}
                          >
                            {(
                              overlaps.reduce(
                                (sum, o) => sum + o.overlapArea,
                                0,
                              ) / 1_000_000
                            ).toLocaleString(undefined, {
                              maximumFractionDigits: 6,
                            })}
                          </Typography>
                          <Typography
                            sx={{
                              color: "#e53e3e",
                              fontWeight: 600,
                              fontSize: "11px",
                              mt: 0.5,
                            }}
                          >
                            km²
                          </Typography>
                        </Box>
                      </Box>
                    </Box>

                    {/* Individual overlaps */}
                    {overlaps.map((overlap, index) => (
                      <Card
                        key={overlap.id}
                        elevation={0}
                        sx={{
                          border: "1px solid rgba(239,68,68,0.2)",
                          borderRadius: "14px",
                          background: "white",
                          transition: "all 0.2s ease",
                          "&:hover": {
                            transform: "translateX(4px)",
                            boxShadow: "0 4px 12px rgba(239,68,68,0.15)",
                            borderColor: "rgba(239,68,68,0.4)",
                          },
                        }}
                      >
                        <CardContent sx={{ py: 2, "&:last-child": { pb: 2 } }}>
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              gap: 2,
                            }}
                          >
                            <Box
                              sx={{
                                width: 36,
                                height: 36,
                                borderRadius: "10px",
                                background:
                                  "linear-gradient(135deg, #EF4444 0%, #DC2626 100%)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                                boxShadow: "0 4px 12px rgba(239,68,68,0.3)",
                              }}
                            >
                              <Typography
                                sx={{
                                  color: "white",
                                  fontWeight: 700,
                                  fontSize: "14px",
                                }}
                              >
                                {index + 1}
                              </Typography>
                            </Box>
                            <Box sx={{ flex: 1 }}>
                              <Typography
                                variant="body2"
                                sx={{
                                  fontWeight: 700,
                                  color: "#1f2937",
                                  mb: 0.5,
                                }}
                              >
                                {overlap.name}
                              </Typography>
                              <Box
                                sx={{
                                  display: "flex",
                                  gap: 1,
                                  flexWrap: "wrap",
                                }}
                              >
                                <Chip
                                  size="small"
                                  label={`${overlap.overlapArea.toLocaleString(undefined, { maximumFractionDigits: 2 })} m²`}
                                  sx={{
                                    background: "rgba(239,68,68,0.1)",
                                    color: "#dc2626",
                                    fontWeight: 600,
                                    fontSize: "11px",
                                  }}
                                />
                                <Chip
                                  size="small"
                                  label={`${(overlap.overlapArea / 10_000).toLocaleString(undefined, { maximumFractionDigits: 4 })} ha`}
                                  sx={{
                                    background: "rgba(239,68,68,0.1)",
                                    color: "#dc2626",
                                    fontWeight: 600,
                                    fontSize: "11px",
                                  }}
                                />
                              </Box>
                            </Box>
                          </Box>
                        </CardContent>
                      </Card>
                    ))}
                  </Box>
                ) : (
                  <Box
                    sx={{
                      py: 4,
                      textAlign: "center",
                    }}
                  >
                    <Box
                      sx={{
                        width: 64,
                        height: 64,
                        borderRadius: "50%",
                        background:
                          "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        mx: "auto",
                        mb: 2,
                      }}
                    >
                      <CheckCircle sx={{ color: "#10B981", fontSize: 32 }} />
                    </Box>
                    <Typography
                      variant="body1"
                      sx={{ fontWeight: 700, color: "#065F46", mb: 0.5 }}
                    >
                      ບໍ່ມີພື້ນທີ່ທັບຊ້ອນ
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{ color: "#6B7280", display: "block" }}
                    >
                      ພື້ນທີ່ທີ່ທ່ານວາດບໍ່ທັບຊ້ອນກັບພື້ນທີ່ໃນລະບົບ
                    </Typography>
                  </Box>
                )}
              </Box>
            </Box>
          )}

          {/* Instructions - Before save */}
          {!isSaved && (
            <Box
              sx={{
                borderRadius: "16px",
                background: "linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)",
                border: "1px solid rgba(0,0,0,0.05)",
                p: 3,
              }}
            >
              <Box
                sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 3 }}
              >
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: "12px",
                    background:
                      "linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 4px 12px rgba(99,102,241,0.3)",
                  }}
                >
                  <Layers sx={{ color: "white", fontSize: 20 }} />
                </Box>
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 700, color: "#1E1B4B" }}
                >
                  ວິທີໃຊ້ງານ
                </Typography>
              </Box>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {[
                  { step: 1, text: "ກົດ ເລີ່ມໝາຍ Polygon" },
                  {
                    step: 2,
                    text: "ກົດເທິງແຜນທີ່ເພື່ອເພີ່ມຈຸດ (ຢ່າງໜ້ອຍ 3 ຈຸດ)",
                  },
                  { step: 3, text: "ກົດ ບັນທຶກ ເພື່ອກວດສອບພື້ນທີ່" },
                ].map((item) => (
                  <Box
                    key={item.step}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 2,
                      p: 2,
                      borderRadius: "12px",
                      background: "white",
                      border: "1px solid rgba(99,102,241,0.1)",
                      transition: "all 0.2s ease",
                      "&:hover": {
                        transform: "translateX(4px)",
                        boxShadow: "0 4px 12px rgba(99,102,241,0.1)",
                      },
                    }}
                  >
                    <Box
                      sx={{
                        width: 32,
                        height: 32,
                        borderRadius: "10px",
                        background:
                          "linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)",
                        color: "white",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "14px",
                        fontWeight: 700,
                        boxShadow: "0 4px 12px rgba(99,102,241,0.3)",
                      }}
                    >
                      {item.step}
                    </Box>
                    <Typography
                      variant="body2"
                      sx={{ fontWeight: 500, color: "#374151" }}
                    >
                      {item.text}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}

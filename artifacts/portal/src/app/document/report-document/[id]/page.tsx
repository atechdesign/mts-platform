"use client";

import { useParams } from "next/navigation";
import {
  Box,
  Paper,
  Typography,
  Divider,
  Grid2 as Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
} from "@mui/material";
import QrCodeIcon from "@mui/icons-material/QrCode2";
import { useReportDocument } from "@/shared/hooks/document/useReportDocument";
import { useEffect } from "react";
import { formatDate, formatNumber } from "@/shared/hooks/global";

export default function ReportDocument() {
  const { getDataDocument, documentData: data, loading } = useReportDocument();
  const params = useParams();
  const documentId = params.id as string;
  // ตัวอย่างข้อมูลเอกสาร
  const documentData = {
    documentNumber: `DOC-${documentId}-2026`,
    reportType: "ລາຍງານການສົ່ງອອກ",
    createdDate: "16/01/2026",
    companyName: "ບໍລິສັດ ABC ຈຳກັດ",
    exporterName: "ທ່ານ ສົມສັກ ສີສະຫວາດ",
    items: [
      { id: 1, name: "ສິນຄ້າ A", quantity: 100, unit: "ກິໂລ" },
      { id: 2, name: "ສິນຄ້າ B", quantity: 250, unit: "ກິໂລ" },
      { id: 3, name: "ສິນຄ້າ C", quantity: 50, unit: "ກິໂລ" },
    ],
  };

  // สร้าง QR Code URL ใช้ external API
  const origin = globalThis.window?.location?.origin ?? "";
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
    `${origin}/document/doctype/${documentId}`
  )}`;
  useEffect(() => {
    getDataDocument();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Box
      sx={{
        height: "100%",
        minHeight: "100vh",
        backgroundColor: "#f5f5f5",
        py: 4,
        px: 2,
      }}
    >
      {loading ? (
        <div className="flex items-center justify-center gap-2 min-h-[60vh] w-full">
          <p className="text-center text-primary">Loading</p>
          <CircularProgress size={20} />
        </div>
      ) : (
        <Box
          sx={{
            maxWidth: 800,
            mx: "auto",
            borderRadius: 3,
            position: "relative",
            overflow: "hidden",
          }}
          className="shadow-register bg-white p-3 md:p-4"
        >
          {/* Header Section */}
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 1,
              mb: 3,
            }}
          >
            {/* Document Info */}
            <Box>
              <Typography
                variant="h4"
                component="h1"
                sx={{
                  fontWeight: 700,
                  color: "#1a1a2e",
                  mb: 1,
                }}
              >
                ເອກະສານການລາຍງານ
              </Typography>
              <Typography
                variant="subtitle1"
                sx={{
                  color: "#666",
                  mb: 2,
                }}
              >
                {data?.step1?.report_info?.report_title}
              </Typography>

              {/* Document Number Badge */}
              <Box
                sx={{
                  display: "inline-flex",
                  alignItems: "center",
                  bgcolor: "rgba(102, 126, 234, 0.1)",
                  border: "2px solid #667eea",
                  borderRadius: 2,
                }}
                className="px-2 py-1"
              >
                <Typography
                  variant="caption"
                  sx={{ color: "#667eea", mr: 1, fontWeight: 500 }}
                >
                  ເລກທີ່ເອກະສານ:
                </Typography>
                <h6 className="text-primary font-bold text-md md:text-lg">
                  {data?.document_number || "-"}
                </h6>
              </Box>
            </Box>

            {/* QR Code Section */}
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                p: 1,
                bgcolor: "#f8f9fa",
                borderRadius: 2,
                border: "1px solid #e0e0e0",
              }}
            >
              <Box
                sx={{
                  width: 120,
                  height: 120,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  bgcolor: "white",
                  borderRadius: 1,
                  border: "1px solid #ddd",
                  mb: 1,
                  overflow: "hidden",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrCodeUrl}
                  alt="QR Code"
                  width={110}
                  height={110}
                  style={{ display: "block" }}
                  onError={(e) => {
                    // Fallback to icon if QR API fails
                    e.currentTarget.style.display = "none";
                    e.currentTarget.nextElementSibling?.setAttribute(
                      "style",
                      "display: flex"
                    );
                  }}
                />
                <QrCodeIcon
                  sx={{
                    fontSize: 80,
                    color: "#667eea",
                    display: "none",
                  }}
                />
              </Box>
              <Typography
                variant="caption"
                sx={{ color: "#888", textAlign: "center" }}
              >
                ສະແກນເພື່ອກວດສອບ
              </Typography>
            </Box>
          </Box>

          <Divider sx={{ my: 3 }} />

          {/* Document Details */}
          <Grid container spacing={3} sx={{ mb: 4 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Box
                sx={{
                  p: 2,
                  bgcolor: "#f8f9fa",
                  borderRadius: 2,
                  height: "100%",
                }}
              >
                <Typography
                  variant="caption"
                  sx={{ color: "#888", display: "block", mb: 0.5 }}
                >
                  ວັນທີ່ອອກເອກະສານ
                </Typography>
                <Typography variant="body1" fontWeight={600}>
                  {formatDate(data?.created_at || "")}
                </Typography>
              </Box>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Box
                sx={{
                  p: 2,
                  bgcolor: "#f8f9fa",
                  borderRadius: 2,
                  height: "100%",
                }}
              >
                <Typography
                  variant="caption"
                  sx={{ color: "#888", display: "block", mb: 0.5 }}
                >
                  ຊື່ບໍລິສັດ
                </Typography>
                <Typography variant="body1" fontWeight={600}>
                  {documentData.companyName}
                </Typography>
              </Box>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Box
                sx={{
                  p: 2,
                  bgcolor: "#f8f9fa",
                  borderRadius: 2,
                }}
              >
                <Typography
                  variant="caption"
                  sx={{ color: "#888", display: "block", mb: 0.5 }}
                >
                  ຜູ້ສົ່ງອອກ
                </Typography>
                <Typography variant="body1" fontWeight={600}>
                  {documentData.exporterName}
                </Typography>
              </Box>
            </Grid>
          </Grid>

          {/* Items Table */}
          <Typography
            variant="h6"
            sx={{ mb: 2, fontWeight: 600, color: "#1a1a2e" }}
          >
            ລາຍການສິນຄ້າ
          </Typography>

          <TableContainer
            component={Paper}
            elevation={0}
            sx={{
              border: "1px solid #e0e0e0",
              borderRadius: 2,
              mb: 4,
            }}
          >
            <Table>
              <TableHead>
                <TableRow
                  sx={{
                    bgcolor: "rgba(102, 126, 234, 0.1)",
                  }}
                >
                  <TableCell sx={{ fontWeight: 600 }}>ລຳດັບ</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>ຊື່ສິນຄ້າ</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 600 }}>
                    ຈຳນວນ
                  </TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>ຫົວໜ່ວຍ</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {documentData.items.map((item) => (
                  <TableRow
                    key={item.id}
                    sx={{
                      "&:nth-of-type(odd)": { bgcolor: "#fafafa" },
                      "&:hover": { bgcolor: "#f0f0f0" },
                    }}
                  >
                    <TableCell>{item.id}</TableCell>
                    <TableCell>{item.name}</TableCell>
                    <TableCell align="right">
                      {formatNumber(item.quantity)}
                    </TableCell>
                    <TableCell>{item.unit}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {/* Footer */}
          <Box
            sx={{
              textAlign: "center",
              pt: 2,
              borderTop: "2px dashed #e0e0e0",
            }}
          >
            <Typography variant="caption" color="text.secondary">
              ເອກະສານນີ້ອອກໂດຍລະບົບ Mineral Tracking System • ວັນທີ່{" "}
              {documentData.createdDate}
            </Typography>
          </Box>
        </Box>
      )}
    </Box>
  );
}

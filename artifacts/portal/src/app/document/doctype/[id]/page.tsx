/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Box,
  Typography,
  Card,
  CardActionArea,
  TextField,
  Button,
  IconButton,
  InputAdornment,
} from "@mui/material";
import BusinessIcon from "@mui/icons-material/Business";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import {
  DocTypeOption,
  useReportDocument,
} from "@/shared/hooks/document/useReportDocument";
import Loading from "@/app/loading";

export default function Doctype() {
  const {
    getDataDocument,
    documentData: data,
    loading: loadingDocument,
    username,
    setUsername,
    password,
    setPassword,
    selectedType,
    setSelectedType,
    handleLogin,
  } = useReportDocument();
  const params = useParams();
  const documentId = params.id as string;

  const [showPassword, setShowPassword] = useState(false);

  const docTypes: DocTypeOption[] = [
    {
      id: "exporter",
      title: "ເອກະສານຜູ້ສົ່ງອອກ",
      description: "ເບິ່ງເອກະສານສຳລັບຜູ້ສົ່ງອອກ ປະກອບມີລາຍລະອຽດການສົ່ງອອກ",
      icon: <BusinessIcon sx={{ fontSize: 64 }} />,
      color: "#667eea",
      gradient: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
      path: `/document/report-document/${documentId}?type=exporter`,
    },
    {
      id: "admin",
      title: "ເອກະສານຜູ້ບໍລິຫານ",
      description: "ເບິ່ງເອກະສານສຳລັບຜູ້ບໍລິຫານ ປະກອບມີຂໍ້ມູນການອະນຸມັດ",
      icon: <AdminPanelSettingsIcon sx={{ fontSize: 64 }} />,
      color: "#11998e",
      gradient: "linear-gradient(135deg, #11998e 0%, #38ef7d 100%)",
      path: `/document/report-document/${documentId}?type=admin`,
    },
  ];

  const handleSelect = (docType: DocTypeOption) => {
    setSelectedType(docType);
  };

  const handleBack = () => {
    setSelectedType(null);
    setUsername("");
    setPassword("");
  };

  useEffect(() => {
    getDataDocument();
  }, []);
  if (loadingDocument) {
    return <Loading />;
  }

  // Login Form View
  if (selectedType) {
    return (
      <Box
        sx={{
          minHeight: "100vh",
          background: "linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          py: 4,
          px: 2,
        }}
      >
        <Box
          sx={{
            maxWidth: 420,
            width: "100%",
            p: 4,
            borderRadius: 4,
            bgcolor: "white",
          }}
          className="shadow-register"
        >
          {/* Back Button */}
          <IconButton
            onClick={handleBack}
            sx={{ mb: 2, color: "#666" }}
            aria-label="back"
          >
            <ArrowBackIcon />
          </IconButton>

          {/* Header with Icon */}
          <Box sx={{ textAlign: "center", mb: 4 }}>
            <Box
              sx={{
                width: 80,
                height: 80,
                borderRadius: "50%",
                background: selectedType.gradient,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                mx: "auto",
                mb: 2,
                color: "white",
              }}
            >
              <LockOutlinedIcon sx={{ fontSize: 40 }} />
            </Box>
            <Typography
              variant="h5"
              component="h1"
              sx={{
                fontWeight: 700,
                color: "#1a1a2e",
                mb: 1,
              }}
            >
              ເຂົ້າສູ່ລະບົບ
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: selectedType.color,
                fontWeight: 600,
              }}
            >
              {selectedType.title}
            </Typography>
          </Box>

          {/* Login Form */}
          <Box
            component="form"
            sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}
          >
            <TextField
              fullWidth
              label="ຊື່ຜູ້ໃຊ້ (Username)"
              variant="outlined"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              sx={{
                "& .MuiOutlinedInput-root": {
                  borderRadius: 2,
                  "&:hover fieldset": {
                    borderColor: selectedType.color,
                  },
                  "&.Mui-focused fieldset": {
                    borderColor: selectedType.color,
                  },
                },
                "& .MuiInputLabel-root.Mui-focused": {
                  color: selectedType.color,
                },
              }}
            />

            <TextField
              fullWidth
              label="ລະຫັດຜ່ານ (Password)"
              type={showPassword ? "text" : "password"}
              variant="outlined"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword(!showPassword)}
                        edge="end"
                      >
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
              sx={{
                "& .MuiOutlinedInput-root": {
                  borderRadius: 2,
                  "&:hover fieldset": {
                    borderColor: selectedType.color,
                  },
                  "&.Mui-focused fieldset": {
                    borderColor: selectedType.color,
                  },
                },
                "& .MuiInputLabel-root.Mui-focused": {
                  color: selectedType.color,
                },
              }}
            />

            <Button
              variant="contained"
              size="large"
              onClick={handleLogin}
              disabled={!username || !password || loadingDocument}
              sx={{
                mt: 2,
                py: 1.5,
                borderRadius: 2,
                background: selectedType.gradient,
                textTransform: "none",
                fontSize: "1rem",
                fontWeight: 600,
                "&:hover": {
                  background: selectedType.gradient,
                  opacity: 0.9,
                },
                "&:disabled": {
                  background: "#ccc",
                  color: "#666",
                },
              }}
            >
              {loadingDocument ? "ກຳລັງເຂົ້າສູ່ລະບົບ..." : "ເຂົ້າສູ່ລະບົບ"}
            </Button>
          </Box>

          {/* Document ID Info */}
          <Box sx={{ textAlign: "center", mt: 4 }}>
            <Typography
              variant="caption"
              sx={{
                color: "#888",
              }}
            >
              ລະຫັດເອກະສານ: {data?.document_number || "-"}
            </Typography>
          </Box>
        </Box>
      </Box>
    );
  }

  // Selection View
  return (
    <Box
      sx={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        py: 4,
        px: 2,
      }}
    >
      <Box
        sx={{
          maxWidth: 800,
          width: "100%",
          p: 4,
          borderRadius: 4,
          bgcolor: "white",
        }}
        className="shadow-register"
      >
        {/* Header */}
        <Box sx={{ textAlign: "center", mb: 5 }}>
          <Typography
            variant="h4"
            component="h1"
            sx={{
              fontWeight: 700,
              color: "#1a1a2e",
              mb: 1,
            }}
          >
            ເລືອກປະເພດເອກະສານ
          </Typography>
          <Typography
            variant="body1"
            sx={{
              color: "#666",
            }}
          >
            ກະລຸນາເລືອກປະເພດເອກະສານທີ່ທ່ານຕ້ອງການເບິ່ງ
          </Typography>
        </Box>

        {/* Options Grid */}
        <Box
          sx={{
            display: "flex",
            gap: 3,
            flexDirection: { xs: "column", sm: "row" },
            justifyContent: "center",
          }}
        >
          {docTypes.map((docType) => (
            <Card
              key={docType.id}
              elevation={8}
              sx={{
                flex: 1,
                maxWidth: { sm: 320 },
                borderRadius: 3,
                overflow: "hidden",
                transition: "all 0.3s ease",
                "&:hover": {
                  transform: "translateY(-8px)",
                  boxShadow: `0 20px 40px rgba(0,0,0,0.15)`,
                },
              }}
            >
              <CardActionArea
                onClick={() => handleSelect(docType)}
                sx={{
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "stretch",
                }}
              >
                {/* Icon Section */}
                <Box
                  sx={{
                    background: docType.gradient,
                    py: 5,
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    color: "white",
                  }}
                >
                  {docType.icon}
                </Box>

                {/* Content Section */}
                <Box
                  sx={{
                    p: 3,
                    bgcolor: "white",
                    textAlign: "center",
                    flexGrow: 1,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                  }}
                >
                  <Typography
                    variant="h6"
                    sx={{
                      fontWeight: 700,
                      color: docType.color,
                      mb: 1,
                    }}
                  >
                    {docType.title}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      color: "#888",
                      lineHeight: 1.6,
                    }}
                  >
                    {docType.description}
                  </Typography>
                </Box>

                {/* Action Hint */}
                <Box
                  sx={{
                    py: 1.5,
                    bgcolor: docType.color,
                    color: "white",
                    textAlign: "center",
                  }}
                >
                  <Typography variant="button" sx={{ fontWeight: 600 }}>
                    ຄລິກເພື່ອເບິ່ງ →
                  </Typography>
                </Box>
              </CardActionArea>
            </Card>
          ))}
        </Box>

        {/* Document ID Info */}
        <Box sx={{ textAlign: "center", mt: 4 }}>
          <Typography
            variant="caption"
            sx={{
              color: "#888",
              bgcolor: "rgba(255,255,255,0.7)",
              px: 2,
              py: 0.5,
              borderRadius: 2,
            }}
          >
            ລະຫັດເອກະສານ: {data?.document_number}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}

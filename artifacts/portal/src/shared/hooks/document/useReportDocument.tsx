import { useState } from "react";
import { useParams } from "next/navigation";
import { reportDocumentService } from "@/shared/hooks/document/useReportDocService";
import { MonthlyReport } from "@/shared/types/report/custom/reportCustom";
import axios from "@/shared/services/axios";
import axiosAdmin from "@/shared/services/ApiBaseAdmin";
import { notification } from "../global";
export interface DocTypeOption {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  gradient: string;
  path: string;
}
export const useReportDocument = () => {
  const params = useParams();
  const [loading, setLoading] = useState(false);
  const [selectedType, setSelectedType] = useState<DocTypeOption | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [documentData, setDocumentData] = useState<MonthlyReport | null>(null);

  const getDataDocument = async () => {
    setLoading(true);
    try {
      const data = await reportDocumentService.getDocumentById(
        params.id as string,
      );
      setDocumentData(data);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching document data:", error);
      setLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!username || !password || !selectedType) return;
    if (selectedType?.id === "exporter") {
      await loginExport();
    } else {
      await loginAdmin();
    }
  };
  // MTS Exportrt
  const loginExport = async () => {
    try {
      setLoading(true);
      await axios.post("/api/v1/auth/login", {
        email: username,
        password: password,
      });
      setLoading(false);
      const url = documentData?.pdf_path || "";
      window.open(url || "");
    } catch (err: any) {
      setLoading(false);
      notification("error", err?.response?.data?.message, null);
    }
  };
  const loginAdmin = async () => {
    try {
      setLoading(true);
      await axiosAdmin.post("/api/v1/auth/login", {
        email: username,
        password: password,
      });
      setLoading(false);
      const url = documentData?.pdf_path || "";
      window.open(url || "");
    } catch (err: any) {
      setLoading(false);
      console.log(err);
      notification("error", err?.response?.data?.message, null);
    }
  };

  return {
    loading,
    documentData,
    username,
    setUsername,
    password,
    setPassword,
    selectedType,
    setSelectedType,
    getDataDocument,
    loginExport,
    handleLogin,
  };
};

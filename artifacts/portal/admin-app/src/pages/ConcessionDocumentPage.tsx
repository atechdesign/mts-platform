import { useState } from "react";
import { Link, useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftIcon, PrinterIcon } from "lucide-react";
import Concession from "@admin/components/certificate/concession-project/Concession";
import Fundraising from "@admin/components/certificate/concession-project/Fundraising";
import Certificate from "@admin/components/certificate/concession-project/Certificate";
import { Button } from "@admin/components/ui/button";

export function ConcessionDocumentPage() {
  const [, params] = useRoute("/concession-project/:id/document");
  const projectId = params?.id ? Number(params.id) : null;

  const { data: projects = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/concession-projects"],
    queryFn: async () => {
      const res = await fetch("/api/concession-projects", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load projects");
      const json = await res.json();
      return json.data;
    },
  });

  const project = projects.find((c) => c.id === projectId);

  // Determine which tab to show from URL search params
  const searchParams = new URLSearchParams(window.location.search);
  const initialTab = searchParams.get("tab") || "concession";
  const [activeTab, setActiveTab] = useState<string>(initialTab);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#f3f4f6] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#4f46e5] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-[#f3f4f6] flex flex-col items-center justify-center">
        <h2 className="text-xl font-bold text-gray-800 mb-4">
          Project Not Found
        </h2>
        <Link to="/concession-project">
          <Button variant="outline">
            <ArrowLeftIcon className="w-4 h-4 mr-2" /> Back
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#e5e7eb] font-['Inter','Noto_Sans_Lao',sans-serif]">
      {/* ── TOP BAR (Hidden on Print) ── */}
      <div className="bg-white dark:bg-[#1a1d2e] border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-40 print:hidden shadow-sm">
        <div className="flex items-center gap-4">
          <Link to="/concession-project">
            <button className="flex items-center justify-center w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors">
              <ArrowLeftIcon className="w-4 h-4" />
            </button>
          </Link>
          <div>
            <h1 className="text-sm font-bold text-gray-900">
              {project.nameLao || "Unnamed Project"}
            </h1>
            <p className="text-xs text-gray-500">Document Viewer</p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab("concession")}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === "concession"
                ? "bg-white dark:bg-[#1a1d2e] text-[#4f46e5] shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            ໜັງສືແຈ້ງສຳປະທານ
          </button>
          <button
            onClick={() => setActiveTab("fund")}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === "fund"
                ? "bg-white dark:bg-[#1a1d2e] text-[#4f46e5] shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            ຮ່ວງທຶນຕ່າງໆ
          </button>
          <button
            onClick={() => setActiveTab("cert")}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === "cert"
                ? "bg-white dark:bg-[#1a1d2e] text-[#4f46e5] shadow-sm"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            ໃບຢັ້ງຢືນສຳປະທານ
          </button>
        </div>

        <div>
          <Button
            onClick={() => window.print()}
            className="bg-[#4f46e5] hover:bg-[#4338ca] text-white gap-2 flex items-center h-9 shadow-sm"
          >
            <PrinterIcon className="w-4 h-4" /> Print PDF
          </Button>
        </div>
      </div>

      {/* ── DOCUMENT RENDERER ── */}
      <div className="pt-8 pb-16 print:p-0 flex justify-center w-full">
        {/* Shadow and paper wrapper styling. The A4 paper must always render
            white — inline styles override the app's dark-mode bg-white→#1a1d2e
            remap so the document reads correctly on screen and when printed. */}
        <div
          className="w-[210mm] min-h-[297mm] shadow-xl print:shadow-none"
          style={{ backgroundColor: "#ffffff", colorScheme: "light" }}
        >
          {activeTab === "concession" && <Concession project={project} />}
          {activeTab === "fund" && <Fundraising project={project} />}
          {activeTab === "cert" && <Certificate project={project} />}
        </div>
      </div>
    </div>
  );
}

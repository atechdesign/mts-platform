"use client";

import CardFile from "@/shared/components/global/CardFile";
import { Button, Chip, Dialog } from "@mui/material";
import { useCompanyInfo } from "../../hook/useCompanyInfo";
import { useConcession } from "./hook/useConcession";
import FormEditConcession from "./FormEditConcession";
import { ConcessionProjectData } from "./type/concessionType";
import { useEffect, useState } from "react";
import {
  formatDate,
  formatNumber,
  getColorStatus,
  getFileTypeFromPath,
  getImage,
  getTextStatus,
} from "@/shared/hooks/global";
import MapPolygonPicker from "@/shared/components/global/MapPolygonPicker";
import { EditOutlined } from "@mui/icons-material";

export default function ConcessionInfo() {
  const { companyData } = useCompanyInfo();
  const { updateConcessionProject } = useConcession();
  const [openEdit, setOpenEdit] = useState(false);
  const [formData, setFormData] = useState<ConcessionProjectData | null>(null);

  const handleUpdate = async (data: ConcessionProjectData) => {
    setFormData(data);
    await updateConcessionProject(data);
    setOpenEdit(false);
  };

  useEffect(() => {
    if (companyData?.company_verification?.step3) {
      const step3 = companyData.company_verification.step3;
      setFormData({
        contract_project_number: step3.contract_project_number || "",
        contract_project_name: step3.contract_project_name || "",
        mineral_type: step3.mineral_type || "",
        contract_area: step3.contract_area || "",
        project_start_date: step3.project_start_date || "",
        project_end_date: step3.project_end_date || "",
        project_location: step3.project_location || "",
        location_details: step3.location_details || [],
      });
    }
  }, [companyData]);

  return (
    <div className="bg-white rounded-[12px] shadow-company p-4 md:p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h4 className="text-[#202020] font-bold text-lg md:text-xl">
            ຂໍ້ມູນໂຄງການສຳປະທານ
          </h4>

          <Chip
            label={getTextStatus(
              companyData?.company_verification?.section_approvals
                ?.step3_contract_project?.status || "",
            )}
            size="small"
            className={`${getColorStatus(
              companyData?.company_verification?.section_approvals
                ?.step3_contract_project?.status || "",
            )} !font-medium !rounded-full`}
          />
        </div>
        <Button
          variant="outlined"
          startIcon={<EditOutlined />}
          size="small"
          className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50"
          data-testid="edit-concession-info"
          onClick={() => setOpenEdit(true)}
        >
          ແກ້ໄຂ
        </Button>
      </div>

      <Dialog
        open={openEdit}
        onClose={() => setOpenEdit(false)}
        maxWidth="md"
        fullWidth
      >
        <div className="p-6 overflow-y-auto">
          <h3 className="text-xl font-bold mb-4">ແກ້ໄຂຂໍ້ມູນໂຄງການສຳປະທານ</h3>
          <FormEditConcession
            onClose={() => setOpenEdit(false)}
            onSubmit={handleUpdate}
            formDataProps={formData}
          />
        </div>
      </Dialog>

      <div className="border border-[#DEDDFF] rounded-[12px] p-4 md:p-6">
        <div className=" grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-[#616161] mb-1">ເລກທີໂຄງການສຳປະທານ</p>
            <p className="font-bold">
              {formData?.contract_project_number || "-"}
            </p>
          </div>
          <div>
            <p className="text-[#616161] mb-1">ຊື່ໂຄງການສຳປະທານ</p>
            <p className="font-bold">
              {formData?.contract_project_name || "-"}
            </p>
          </div>
          <div>
            <p className="text-[#616161] mb-1">ປະເພດແຮ່ທາດ</p>
            <p className="font-bold">{formData?.mineral_type || "-"}</p>
          </div>
          <div>
            <p className="text-[#616161] mb-1">ຂະໜາດເນື້ອທີ່ສຳປະທານ</p>
            <p className="font-bold">
              {formatNumber(formData?.contract_area, { fallback: "-" })}
            </p>
          </div>
          <div>
            <p className="text-[#616161] mb-1">ໄລຍະເວລາຂອງໂຄງການ</p>
            <p className="font-bold">
              {formatDate(formData?.project_start_date || "") || "-"}
              {"-"}
              {formatDate(formData?.project_end_date || "") || "-"}
            </p>
          </div>
          <div>
            <p className="text-[#616161] mb-1">ທີ່ຕັ້ງໂຄງການສຳປະທານ</p>
            <p className="font-bold">{formData?.project_location || "-"}</p>
          </div>
          <div className="md:col-span-2">
            <p className="text-[#616161] mb-1">ທີ່ຕັ້ງໂຄງການສຳປະທານ</p>
            <p className="font-bold mb-2">
              {formData?.location_details?.map((item, idx, arr) => (
                <span key={"coord-" + idx}>
                  {`[${item?.[0]}, ${item?.[1]}]`}
                  {idx < arr.length - 1 && ", "}
                </span>
              ))}
            </p>
            <MapPolygonPicker
              disable
              initialCoordinates={
                formData?.location_details?.map((item) => ({
                  lng: item?.[1],
                  lat: item?.[0],
                })) || []
              }
              height={380}
              center={[102.6265615, 17.9637419]}
              zoom={13}
              data-testid="map_polygon_picker"
            />
          </div>
        </div>
      </div>
      <p className="text-[#616161] mb-2 mt-4">ອັບໂຫຼດເອກະສານທີ່ກ່ຽວຂ້ອງ</p>
      {companyData?.company_verification?.step3?.related_documents?.length ===
      0 ? (
        <p className="text-[#616161] mb-2">ບໍ່ມີເອກະສານທີ່ກ່ຽວຂ້ອງ</p>
      ) : (
        companyData?.company_verification?.step3?.related_documents?.map(
          (file, idx) => (
            <div key={"key" + idx}>
              <CardFile
                fileName="document"
                fileUrl={getImage(file || "") || ""}
                fileType={getFileTypeFromPath(file || "")}
                fileSize={0}
              />
            </div>
          ),
        )
      )}
    </div>
  );
}

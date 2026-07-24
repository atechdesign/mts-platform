"use client";

import { useState, useEffect, useMemo } from "react";
import DatePicker from "@/shared/components/global/DatePicker";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { Button } from "@mui/material";
import { ConcessionProjectData } from "./type/concessionType";
import MapPolygonPicker, {
  PolygonCoordinate,
} from "@/shared/components/global/MapPolygonPicker";

interface Props {
  onClose: () => void;
  onSubmit: (data: ConcessionProjectData) => void;
  formDataProps: ConcessionProjectData | null;
}

export default function FormEditConcession({
  onClose,
  onSubmit,
  formDataProps,
}: Readonly<Props>) {
  const [formData, setFormData] = useState<ConcessionProjectData>({
    contract_project_number: "",
    contract_project_name: "",
    mineral_type: "",
    contract_area: "",
    project_start_date: "",
    project_end_date: "",
    project_location: "",
    location_details: [],
  });

  useEffect(() => {
    const step3 = formDataProps;
    if (step3) {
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
  }, [formDataProps]);

  const handleChange = (field: keyof ConcessionProjectData, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handlePolygonChange = (coordinates: PolygonCoordinate[]) => {
    const formattedCoords = coordinates.map((coord) => [coord.lat, coord.lng]);
    handleChange("location_details", formattedCoords);
  };

  const initialCoordinates = useMemo(() => {
    if (!formData.location_details || formData?.location_details?.length === 0)
      return [];
    return formData.location_details.map((coord) => ({
      lat: coord[0],
      lng: coord[1],
    }));
  }, [formData.location_details]);

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto">
        <div className="md:col-span-2 flex justify-end gap-4">
          <Button
            variant="outlined"
            color="primary"
            disableElevation
            className="!w-24"
            onClick={onClose}
            data-testid="close-edit-concession"
          >
            ຍົກເລີກ
          </Button>
          <Button
            variant="contained"
            color="primary"
            disableElevation
            className="!w-32"
            onClick={() => onSubmit(formData)}
            data-testid="save-edit-concession"
          >
            ບັນທຶກ
          </Button>
        </div>

        <div>
          <InputTextfield
            label="ເລກທີໂຄງການສຳປະທານ"
            placeholder="ກະລຸນາປ້ອນເລກທີໂຄງການ"
            required
            value={formData.contract_project_number}
            onChange={(value) => handleChange("contract_project_number", value)}
          />
        </div>
        <div>
          <InputTextfield
            label="ຊື່ໂຄງການສຳປະທານ"
            placeholder="ກະລຸນາປ້ອນຊື່ໂຄງການ"
            required
            value={formData.contract_project_name}
            onChange={(value) => handleChange("contract_project_name", value)}
          />
        </div>
        <div>
          <InputTextfield
            label="ປະເພດແຮ່ທາດ"
            placeholder="ກະລຸນາປ້ອນປະເພດແຮ່ທາດ"
            required
            value={formData.mineral_type}
            onChange={(value) => handleChange("mineral_type", value)}
          />
        </div>
        <div>
          <InputTextfield
            label="ຂະໜາດເນື້ອທີ່ສຳປະທານ"
            placeholder="ກະລຸນາປ້ອນຂະໜາດເນື້ອທີ່"
            required
            value={formData.contract_area}
            onChange={(value) => handleChange("contract_area", value)}
          />
        </div>
        <div>
          <DatePicker
            label="ວັນທີເລີ່ມຕົ້ນໂຄງການ"
            required
            value={formData.project_start_date}
            onChange={(value) => handleChange("project_start_date", value)}
          />
        </div>
        <div>
          <DatePicker
            label="ວັນທີສິ້ນສຸດໂຄງການ"
            required
            value={formData.project_end_date}
            onChange={(value) => handleChange("project_end_date", value)}
          />
        </div>
        <div className="md:col-span-2">
          <InputTextfield
            label="ທີ່ຕັ້ງໂຄງການສຳປະທານ"
            placeholder="ກະລຸນາປ້ອນທີ່ຕັ້ງໂຄງການ"
            required
            value={formData.project_location}
            onChange={(value) => handleChange("project_location", value)}
          />
        </div>

        <div className="md:col-span-2">
          <label className="text-[#616161] font-medium block mb-2">
            ທີ່ຕັ້ງໂຄງການສຳປະທານ (ແຜນທີ່) {JSON.stringify(initialCoordinates)}
            <span className="text-red-500">*</span>
          </label>
          {/* We must wait for data to be loaded before rendering map to avoid re-initialization issues with empty coords initially if data comes later */}
          {formData.location_details !== undefined && (
            <MapPolygonPicker
              initialCoordinates={initialCoordinates}
              onCoordinatesChange={handlePolygonChange}
              height={400}
              center={[102.6265615, 17.9637419]}
              zoom={13}
            />
          )}
        </div>
      </div>
    </div>
  );
}

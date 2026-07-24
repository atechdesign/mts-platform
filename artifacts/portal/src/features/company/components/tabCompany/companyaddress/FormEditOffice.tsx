"use client";

import InputAutocomplete from "@/shared/components/global/InputAutocomplete";
import InputTextfield from "@/shared/components/global/InputTextfield";
import MapPreview, {
  MapCoordinates,
} from "@/shared/components/global/MapPreview";
import code_country from "@/shared/constants/code_country.json";
import { useCompanyInfo } from "@/features/company/hook/useCompanyInfo";
import { Button } from "@mui/material";
import { useState, useEffect } from "react";
import { DataFormEditOffice } from "./type/type";

interface FormEditOfficeProps {
  onClose: () => void;
  isInsert?: boolean;
  officeType?: "headquarters" | "local"; // ประเภทสำนักงาน
  onUpdate: (data: DataFormEditOffice) => void;
}

export default function FormEditOffice({
  onClose,
  isInsert,
  officeType = "headquarters",
  onUpdate,
}: Readonly<FormEditOfficeProps>) {
  const { companyData } = useCompanyInfo();
  const step2 = companyData?.company_verification?.step2;

  // State สำหรับ form fields
  const [formData, setFormData] = useState<DataFormEditOffice>({
    address: "",
    website: "",
    phone: "",
    countryCode: "+856",
    email: "",
    officeName: "", // สำหรับ local office
    lat: undefined as number | undefined,
    lng: undefined as number | undefined,
  });

  // Map data จาก companyData เข้า form เมื่อ edit (ไม่ใช่ insert)
  useEffect(() => {
    if (!isInsert && step2) {
      if (officeType === "headquarters") {
        setFormData({
          address: step2.headquarters_address || "",
          website: step2.website || "",
          phone: step2.contact_phone || "",
          countryCode: "+856",
          email: step2.email || "",
          officeName: "",
          lat: step2.headquarters_location_lat,
          lng: step2.headquarters_location_long,
        });
      } else if (officeType === "local") {
        setFormData({
          address: step2.local_office_address || "",
          website: "",
          phone: step2.local_office_phone || "",
          countryCode: "+856",
          email: step2.local_office_email || "",
          officeName: step2.local_office_name || "",
          lat: step2.local_office_location_lat,
          lng: step2.local_office_location_long,
        });
      }
    }
  }, [isInsert, step2, officeType]);

  const handleChange = (field: string) => (value: string | null) => {
    setFormData((prev) => ({ ...prev, [field]: value || "" }));
  };

  // Handle coordinate input change (format: "lat, lng")
  const handleCoordinateChange = (value: string | null) => {
    if (!value) {
      setFormData((prev) => ({ ...prev, lat: undefined, lng: undefined }));
      return;
    }
    const parts = value.split(",").map((s) => s.trim());
    if (parts.length === 2) {
      const lat = Number.parseFloat(parts[0]);
      const lng = Number.parseFloat(parts[1]);
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
        setFormData((prev) => ({ ...prev, lat, lng }));
      }
    }
  };

  // Handle map location change (from MapPreview click/drag)
  const handleMapLocationChange = (coords: MapCoordinates) => {
    setFormData((prev) => ({ ...prev, lat: coords.lat, lng: coords.lng }));
  };

  return (
    <div>
      <div className=" grid grid-cols-1 md:grid-cols-2 gap-4">
        {!isInsert && (
          <div className=" md:col-span-2 flex justify-end items-center gap-4">
            {/* btn close */}
            <Button
              variant="outlined"
              color="primary"
              className="!w-24"
              onClick={onClose}
              data-testid="close-button"
            >
              ຍົກເລີກ
            </Button>
            {/* btn save */}
            <Button
              variant="contained"
              color="primary"
              className="!w-32"
              disableElevation
              onClick={() => onUpdate(formData)}
              data-testid="save-button"
            >
              ບັນທຶກ
            </Button>
          </div>
        )}
        {/* แสดงชื่อสำนักงานเฉพาะ local office */}
        {officeType === "local" && (
          <div>
            <InputTextfield
              label="ຊື່ຫ້ອງການສຳນັກງານທ້ອງຖີ່ນ"
              placeholder="ກະລຸນາປ້ອນຊື່ຫ້ອງການ"
              required
              value={formData.officeName}
              onChange={handleChange("officeName")}
              data_testid="office-name"
            />
          </div>
        )}
        <div>
          <InputTextfield
            label={
              officeType === "headquarters"
                ? "ທີ່ຢູ່ສຳນັກງານໃຫຍ່"
                : "ທີ່ຢູ່ສຳນັກງານທ້ອງຖີ່ນ"
            }
            placeholder={
              officeType === "headquarters"
                ? "ກະລຸນາປ້ອນທີ່ຢູ່ສຳນັກງານໃຫຍ່"
                : "ກະລຸນາປ້ອນທີ່ຢູ່ສຳນັກງານທ້ອງຖີ່ນ"
            }
            required
            value={formData.address}
            onChange={handleChange("address")}
            data_testid="address"
          />
        </div>
        {officeType === "headquarters" && (
          <div>
            <InputTextfield
              label="ເວັບໄຊທ໌"
              placeholder="ກະລຸນາປ້ອນເວັບໄຊທ໌"
              required
              value={formData.website}
              onChange={handleChange("website")}
              data_testid="website"
            />
          </div>
        )}
        <div className="grid grid-cols-12 gap-2">
          <p className="col-span-12 text-sm">
            ເບີໂທຕິດຕໍ່ (ບໍລິສັດ/ສ່ວນຕົວ) ຫຼື WhatsApp{" "}
            <span className="text-red-500">*</span>
          </p>
          <div className="col-span-3">
            <InputAutocomplete
              items={code_country.Country}
              item_text="phoneCode"
              item_value="phoneCode"
              value={formData.countryCode}
              onChange={(val) => handleChange("countryCode")(String(val))}
              data_testid="country_code"
            />
          </div>
          <div className="col-span-9">
            <InputTextfield
              placeholder="20 xxxx xxxx"
              value={formData.phone}
              onChange={handleChange("phone")}
              data_testid="phone"
            />
          </div>
        </div>
        <div>
          <InputTextfield
            label="ອີເມວ"
            placeholder="ກະລຸນາປ້ອນອີເມວ"
            required
            value={formData.email}
            onChange={handleChange("email")}
            data_testid="email"
          />
        </div>
        <div className="md:col-span-2">
          <InputTextfield
            label="ປ້ອນຕຳແໜ່ງແຜນທີ່"
            placeholder="ຕົວຢ່າງ: 16.463664, 102.602789"
            required
            value={
              formData.lat && formData.lng
                ? `${formData.lat}, ${formData.lng}`
                : ""
            }
            onChange={handleCoordinateChange}
            data_testid="map-search"
          />
          <div className="mt-4">
            <MapPreview
              lat={formData.lat}
              lng={formData.lng}
              draggable={true}
              onLocationChange={handleMapLocationChange}
            />
          </div>
        </div>
        {isInsert && (
          <div className=" md:col-span-2 flex justify-end items-center gap-4">
            {/* btn close */}
            <Button
              variant="outlined"
              color="primary"
              className="!w-24"
              onClick={onClose}
              data-testid="close-button"
            >
              ຍົກເລີກ
            </Button>
            {/* btn save */}
            <Button
              variant="contained"
              color="primary"
              className="!w-32"
              disableElevation
              onClick={onClose}
              data-testid="save-button"
            >
              ບັນທຶກ
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

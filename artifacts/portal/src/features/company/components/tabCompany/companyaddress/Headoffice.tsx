"use client";

import MapPreview from "@/shared/components/global/MapPreview";
import { EditOutlined } from "@mui/icons-material";
import { Button, Chip } from "@mui/material";
import { useEffect, useState } from "react";
import FormEditOffice from "./FormEditOffice";
import { useCompanyInfo } from "@/features/company/hook/useCompanyInfo";
import { getColorStatus, getTextStatus } from "@/shared/hooks/global";
import { DataFormEditOffice } from "./type/type";
import { useCompanyaddress } from "./hook/useCompanyaddress";

export default function Headoffice() {
  const [isEdit, setIsEdit] = useState(false);
  const { companyData } = useCompanyInfo();
  const { updateOfficeHead } = useCompanyaddress();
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
  const onUpdate = (data: DataFormEditOffice) => {
    setFormData(data);
    updateOfficeHead(data);
    setIsEdit(false);
  };
  useEffect(() => {
    setFormData({
      address:
        companyData?.company_verification?.step2?.headquarters_address || "",
      website: companyData?.company_verification?.step2?.website || "",
      phone: companyData?.company_verification?.step2?.contact_phone || "",
      countryCode: "+856",
      email: companyData?.company_verification?.step2?.email || "",
      officeName: "", // สำหรับ local office
      lat: companyData?.company_verification?.step2?.headquarters_location_lat,
      lng: companyData?.company_verification?.step2?.headquarters_location_long,
    });
  }, [companyData]);
  return (
    <div className="md:border border-[#DEDDFF] rounded-[12px] md:p-4">
      {isEdit ? (
        <FormEditOffice
          onClose={() => setIsEdit(false)}
          onUpdate={onUpdate}
          officeType="headquarters"
        />
      ) : (
        <div>
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2">
              <h6 className="text-md md:text-lg !font-bold !text-[#202020]">
                ທີ່ຢູ່ສຳນັກງານໃຫຍ່
              </h6>
              <Chip
                label={getTextStatus(
                  companyData?.company_verification?.section_approvals
                    ?.step2_headquarters?.status || "",
                )}
                size="small"
                className={`${getColorStatus(
                  companyData?.company_verification?.section_approvals
                    ?.step2_headquarters?.status || "",
                )} !font-medium !rounded-full`}
              />
            </div>
            <Button
              size="small"
              variant="outlined"
              startIcon={<EditOutlined />}
              className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !px-6 !normal-case !bg-white"
              onClick={() => setIsEdit(true)}
              data-testid="edit-button"
            >
              ແກ້ໄຂ
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h6 className="text-[#616161] !mb-1">ທີ່ຢູ່ສຳນັກງານໃຫຍ່</h6>
              <p className="!font-bold text-[#202020]">
                {formData?.address || "-"}
              </p>
            </div>
            <div>
              <h6 className="text-[#616161] !mb-1">ເວັບໄຊທ໌</h6>
              <p className="!font-bold text-[#202020]">
                {formData?.website || "-"}
              </p>
            </div>
            <div>
              <h6 className="text-[#616161] !mb-1">
                ເບີໂທຕິດຕໍ່ (ບໍລິສັດ/ສ່ວນຕົວ) ຫຼື WhatsApp
              </h6>
              <p className="!font-bold text-[#202020]">
                {formData?.phone || "-"}
              </p>
            </div>
            {/* email */}
            <div>
              <h6 className="text-[#616161] !mb-1">ອີເມວ</h6>
              <p className="!font-bold text-[#202020]">
                {formData?.email || "-"}
              </p>
            </div>
            <div className="md:col-span-2">
              <p className="text-[#616161] mb-2">ແຜນທີ່</p>
              {/* show maps */}
              <MapPreview
                lat={formData?.lat}
                lng={formData?.lng}
                disableClick
                draggable={false}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

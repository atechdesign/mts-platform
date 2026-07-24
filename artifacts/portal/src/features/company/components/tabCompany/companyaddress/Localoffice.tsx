"use client";

import MapPreview from "@/shared/components/global/MapPreview";
import { DeleteOutlined, EditOutlined } from "@mui/icons-material";
import { Button, Chip } from "@mui/material";
import { useEffect, useState } from "react";
import FormEditOffice from "./FormEditOffice";
import { useCompanyInfo } from "@/features/company/hook/useCompanyInfo";
import { getColorStatus, getTextStatus } from "@/shared/hooks/global";
import { DataFormEditOffice } from "./type/type";
import { useCompanyaddress } from "./hook/useCompanyaddress";

export default function Localoffice() {
  const { companyData } = useCompanyInfo();
  const { updateOfficeLocal } = useCompanyaddress();
  const [isEdit, setIsEdit] = useState<boolean>(false);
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
    updateOfficeLocal(data);
    setIsEdit(false);
  };

  useEffect(() => {
    setFormData({
      address:
        companyData?.company_verification?.step2?.local_office_address || "",
      website: "",
      phone: companyData?.company_verification?.step2?.local_office_phone || "",
      countryCode: "+856",
      email: companyData?.company_verification?.step2?.local_office_email || "",
      officeName:
        companyData?.company_verification?.step2?.local_office_name || "", // สำหรับ local office
      lat: companyData?.company_verification?.step2?.local_office_location_lat,
      lng: companyData?.company_verification?.step2?.local_office_location_long,
    });
  }, [companyData]);

  return (
    <div>
      {isEdit ? (
        <FormEditOffice
          onClose={() => setIsEdit(false)}
          officeType="local"
          onUpdate={onUpdate}
        />
      ) : (
        <div>
          <div className="flex justify-between items-center !pt-4 mb-4">
            <div className="flex items-center gap-2">
              <h4 className="text-[#202020] font-bold text-lg md:text-xl mb-3">
                ຂໍ້ມູນຫ້ອງການສຳນັກງານທ້ອງຖີ່ນ
              </h4>
              <Chip
                label={getTextStatus(
                  companyData?.company_verification?.section_approvals
                    ?.step2_local_office?.status || "",
                )}
                size="small"
                className={`${getColorStatus(
                  companyData?.company_verification?.section_approvals
                    ?.step2_local_office?.status || "",
                )} !font-medium !rounded-full`}
              />
            </div>
            {/* btn add local office */}
            {/* <Button
              variant="outlined"
              startIcon={<AddOutlined />}
              className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white"
              onClick={() => setOpenInsert(true)}
              data-testid="add-button"
            >
              ເພີ່ມຫ້ອງການທ້ອງຖີ່ນ
            </Button> */}
          </div>
          <div className="border border-[#DEDDFF] rounded-[12px] p-4">
            <div className="flex justify-between items-center mb-4">
              <h6 className="text-md md:text-lg !font-bold !text-[#202020]">
                ຂໍ້ມູນທີ່ຕັ້ງສຳນັກງານ
              </h6>
              <div className="flex items-center gap-2 mb-4">
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<EditOutlined />}
                  className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white"
                  onClick={() => setIsEdit(true)}
                  data-testid="edit-button"
                >
                  ແກ້ໄຂ
                </Button>
                {/* delete */}
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<DeleteOutlined />}
                  className="!rounded-xl !border-[#FEC4C4] !text-[#FC4242] !normal-case !bg-white"
                  data-testid="delete-button"
                >
                  ລຶບ
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h6 className="text-[#616161] !mb-1">
                  ຊື່ຫ້ອງການສຳນັກງານທ້ອງຖີ່ນ
                </h6>
                <p className="!font-bold text-[#202020]">
                  {formData?.officeName || "-"}
                </p>
              </div>
              <div>
                <h6 className="text-[#616161] !mb-1">ທີ່ຢູ່ສຳນັກງານໃຫຍ່</h6>
                <p className="!font-bold text-[#202020]">
                  {formData?.address || "-"}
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
                  disableClick
                  draggable={false}
                  lat={formData?.lat}
                  lng={formData?.lng}
                />
              </div>
            </div>
          </div>
        </div>
      )}
      {/* dialoginsert */}
      {/* <Dialog
        open={openInsert}
        onClose={() => setOpenInsert(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle className="flex justify-between items-center">
          ເພີ່ມຫ້ອງການທ້ອງຖີ່ນ
          <IconButton
            onClick={() => setOpenInsert(false)}
            data-testid="close-button"
            size="small"
          >
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <FormEditOffice
            onClose={() => setOpenInsert(false)}
            isInsert
            officeType="local"
            onUpdate={onUpdate}
          />
        </DialogContent>
      </Dialog> */}
    </div>
  );
}

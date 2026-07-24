"use client";

import { useCompanyVerify } from "../hook/useCompanyVerify";
import { Box, Button } from "@mui/material";
import {
  CheckBox,
  CheckBoxOutlineBlankOutlined,
  EastOutlined,
  WestOutlined,
} from "@mui/icons-material";
export default function VerifyStep1() {
  const { listType, selectType, handleSelectType, nextStep } =
    useCompanyVerify();

  return (
    <div>
      <div className=" container max-w-screen-xl mx-auto px-4 mt-6">
        <div className="shadow-verify rounded-[12px] p-4 md:p-6 bg-white">
          <h4 className="text-md md:text-xl font-bold">ປະເພດຜູ້ໃຊ້ງານ</h4>
          <p className="text-sm md:text-md mt-1">
            ກະລຸນນາເລືອກປະເພດຜູ້ໃຊ້ງານ (ທ່ານສາມາດເລືອກໄດ້ຫຼາຍກວ່າ 1ລາຍການ)
          </p>
          {/* list type */}

          <div className=" grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
            {listType.map((type) => (
              <Box
                key={type?.value}
                className={`p-3 rounded-[12px] border border-[#BDBDBD] cursor-pointer hover:bg-[#F1F0FF] ${selectType.includes(type.value) ? "bg-[#F1F0FF] border-primary" : ""}`}
                onClick={() => handleSelectType(type.value)}
                data-testid={`select-type-${type.value}`}
              >
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <div
                      className={`h-10 w-10 flex justify-center items-center rounded-lg ${selectType.includes(type.value) ? "bg-[#DEDDFF]" : "bg-[#F5F5F5]"}`}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        height="24px"
                        viewBox="0 -960 960 960"
                        width="24px"
                        fill={
                          selectType.includes(type.value)
                            ? "#4F46E5"
                            : "#616161"
                        }
                      >
                        <path d="M440-183v-274L200-596v274l240 139Zm80 0 240-139v-274L520-457v274Zm-80 92L160-252q-19-11-29.5-29T120-321v-318q0-22 10.5-40t29.5-29l280-161q19-11 40-11t40 11l280 161q19 11 29.5 29t10.5 40v318q0 22-10.5 40T800-252L520-91q-19 11-40 11t-40-11Zm200-528 77-44-237-137-78 45 238 136Zm-160 93 78-45-237-137-78 45 237 137Z" />
                      </svg>
                    </div>
                    <h5 className=" font-bold text-[#202020] text-md">
                      {type.label}
                    </h5>
                  </div>
                  {selectType.includes(type.value) ? (
                    <CheckBox className="!text-primary" />
                  ) : (
                    <CheckBoxOutlineBlankOutlined className="!text-[#BDBDBD]" />
                  )}
                </div>
                <p className="text-[#616161] mt-2">{type?.info}</p>
              </Box>
            ))}
          </div>
        </div>
        {/* action buttons */}
        <div className="flex justify-between items-center mt-6 pb-40">
          <Button
            variant="outlined"
            disableElevation
            size="small"
            aria-label="close"
            className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
            data-testid="close-step-button"
            startIcon={<WestOutlined />}
          >
            ຍົກເລີກ
          </Button>
          <Button
            disabled={!selectType?.length}
            variant="contained"
            color="primary"
            disableElevation
            size="small"
            aria-label="next-step"
            data-testid="next-step"
            className="!rounded-[12px]"
            endIcon={<EastOutlined />}
            onClick={() => nextStep(1)}
          >
            ດຳເນີນການຕໍ່
          </Button>
        </div>
      </div>
    </div>
  );
}

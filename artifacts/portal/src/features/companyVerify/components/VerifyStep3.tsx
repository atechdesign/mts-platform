"use client";

import {
  AddCircleOutline,
  DeleteOutline,
  EastOutlined,
  WestOutlined,
} from "@mui/icons-material";
import { Button, IconButton, TextField } from "@mui/material";
import { useCompanyVerify } from "../hook/useCompanyVerify";
import InputTextfield from "@/shared/components/global/InputTextfield";
import InputSelect from "@/shared/components/global/InputSelect";
import FileUploadBox from "@/shared/components/global/FileUploadBox";
import MapPolygonPicker from "@/shared/components/global/MapPolygonPicker";

// Form imports
import { Controller } from "react-hook-form";
import { useStep3Form } from "../hook/useStep3Form";
import DatePicker from "@/shared/components/global/DatePicker";
import { useEffect } from "react";
import { MINERAL_TYPES, PROJECT_TYPE } from "@/shared/constants/verifyCompany";

export default function VerifyStep3() {
  const { nextStep, CURRENCY_LIST } = useCompanyVerify();
  const {
    getDataStep3,
    // Form
    control,
    handleSubmit,
    errors,
    fields,
    handleAddStockyard,
    handleRemoveStockyard,
    onSubmit,
    STOCKYARD_TYPES,
    OWNERSHIP_TYPES,
    INVESTMENT_FORMS,
    ENTERPRISE_TYPES,
    // File upload handlers
    concessionDocuments,
    handleConcessionDocumentsChange,
    handleStockyardDocumentsChange,
    getStockyardDocuments,
    // Polygon coordinates
    concessionPolygonCoordinates,
    handlePolygonCoordinatesChange,
    // Two-way binding for mine coordinates
    mapCenter,
    handleCoordinatesInputChange,
    handlePolygonToCoordinatesInput,
    getFilesFromIndexedDB,
  } = useStep3Form();

  useEffect(() => {
    getDataStep3();
    getFilesFromIndexedDB();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="container max-w-screen-xl mx-auto px-4 mt-6 pb-40">
          {/* ข้อมูลการลงทุน */}
          <div className="p-4 md:p-6 rounded-[12px] bg-white shadow-verify">
            <h4 className="text-lg md:text-xl font-bold mb-4">
              ຂໍ້ມູນການລົງທຶນ
            </h4>
            <div className="border border-[#DEDDFF] rounded-[12px] p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Controller
                    name="investment_form"
                    control={control}
                    render={({ field }) => (
                      <InputSelect
                        label="ຮູບການລົງທຶນ"
                        placeholder="ກະລຸນາປ້ອນຮູບການລົງທຶນ"
                        required
                        optionValueKey="name"
                        optionLabelKey="name"
                        items={INVESTMENT_FORMS}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={() => field.onBlur()}
                        error={!!errors.investment_form}
                        helperText={errors.investment_form?.message}
                        data-testid="investment_form"
                      />
                    )}
                  />
                </div>
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-12 md:col-span-3">
                    <Controller
                      name="registered_capital_currency"
                      control={control}
                      render={({ field }) => (
                        <InputSelect
                          label="ສະກຸນເງິນ"
                          placeholder="ເລືອກ"
                          required
                          items={CURRENCY_LIST}
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={() => field.onBlur()}
                          error={!!errors.registered_capital_currency}
                          helperText={
                            errors.registered_capital_currency?.message
                          }
                          data-testid="registered_capital_currency"
                        />
                      )}
                    />
                  </div>
                  <div className="col-span-12 md:col-span-9">
                    <Controller
                      name="registered_capital"
                      control={control}
                      render={({ field }) => (
                        <InputTextfield
                          label="ທຶນຈົດທະບຽນ"
                          placeholder="ທຶນຈົດທະບຽນ"
                          type="number"
                          required
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={() => field.onBlur()}
                          error={!!errors.registered_capital}
                          helperText={errors.registered_capital?.message}
                          data-testid="registered_capital"
                        />
                      )}
                    />
                  </div>
                </div>
                <div>
                  <Controller
                    name="enterprise_type"
                    control={control}
                    render={({ field }) => (
                      <InputSelect
                        label="ປະເພດວິສາຫະກິດ"
                        placeholder="ກະລຸນາປ້ອນປະເພດວິສາຫະກິດ"
                        required
                        optionValueKey="name"
                        optionLabelKey="name"
                        items={ENTERPRISE_TYPES}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={() => field.onBlur()}
                        error={!!errors.enterprise_type}
                        helperText={errors.enterprise_type?.message}
                        data-testid="enterprise_type"
                      />
                    )}
                  />
                </div>
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-6 md:col-span-4">
                    <Controller
                      name="shareholder_country_1"
                      control={control}
                      render={({ field }) => (
                        <InputTextfield
                          label="ປະເທດ"
                          placeholder="ກະລຸນາປ້ອນປະເທດ"
                          required
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={() => field.onBlur()}
                          error={!!errors.shareholder_country_1}
                          helperText={errors.shareholder_country_1?.message}
                          data-testid="shareholder_country_1"
                        />
                      )}
                    />
                  </div>
                  <div className="col-span-6 md:col-span-2">
                    <Controller
                      name="shareholder_percentage_1"
                      control={control}
                      render={({ field }) => (
                        <InputTextfield
                          type="number"
                          label="ຖືຫຸ້ນ/ເປີເຊັນ"
                          placeholder="ກະລຸນາປ້ອນຈຳນວນ"
                          required
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={() => field.onBlur()}
                          error={!!errors.shareholder_percentage_1}
                          helperText={errors.shareholder_percentage_1?.message}
                          data-testid="shareholder_percentage_1"
                        />
                      )}
                    />
                  </div>
                  <div className="col-span-6 md:col-span-4">
                    <Controller
                      name="shareholder_country_2"
                      control={control}
                      render={({ field }) => (
                        <InputTextfield
                          label="ປະເທດ"
                          placeholder="ກະລຸນາປ້ອນປະເທດ"
                          required
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={() => field.onBlur()}
                          error={!!errors.shareholder_country_2}
                          helperText={errors.shareholder_country_2?.message}
                          data-testid="shareholder_country_2"
                        />
                      )}
                    />
                  </div>
                  <div className="col-span-6 md:col-span-2">
                    <Controller
                      name="shareholder_percentage_2"
                      control={control}
                      render={({ field }) => (
                        <InputTextfield
                          type="number"
                          label="ຖືຫຸ້ນ/ເປີເຊັນ"
                          placeholder="ກະລຸນາປ້ອນຈຳນວນ"
                          required
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={() => field.onBlur()}
                          error={!!errors.shareholder_percentage_2}
                          helperText={errors.shareholder_percentage_2?.message}
                          data-testid="shareholder_percentage_2"
                        />
                      )}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-12 md:col-span-3">
                    <Controller
                      name="investment_value_currency"
                      control={control}
                      render={({ field }) => (
                        <InputSelect
                          label="ສະກຸນເງິນ"
                          placeholder="ເລືອກ"
                          required
                          items={CURRENCY_LIST}
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={() => field.onBlur()}
                          error={!!errors.investment_value_currency}
                          helperText={errors.investment_value_currency?.message}
                          data-testid="investment_value_currency"
                        />
                      )}
                    />
                  </div>
                  <div className="col-span-12 md:col-span-9">
                    <Controller
                      name="investment_value"
                      control={control}
                      render={({ field }) => (
                        <InputTextfield
                          label="ມູນຄ່າການລົງທຶນ"
                          placeholder="ກະລຸນາປ້ອນມູນຄ່າການລົງທຶນ"
                          type="number"
                          required
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={() => field.onBlur()}
                          error={!!errors.investment_value}
                          helperText={errors.investment_value?.message}
                          data-testid="investment_value"
                        />
                      )}
                    />
                  </div>
                </div>
                <div>
                  <Controller
                    name="investment_license_no"
                    control={control}
                    render={({ field }) => (
                      <InputTextfield
                        label="ໃບອະນຸຍາດລົງທຶນ ເລກທີ"
                        placeholder="ກະລຸນາລະບຸໃບອະນຸຍາດລົງທຶນ ເລກທີ"
                        required
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={() => field.onBlur()}
                        error={!!errors.investment_license_no}
                        helperText={errors.investment_license_no?.message}
                        data-testid="investment_license_no"
                      />
                    )}
                  />
                </div>
                <div>
                  <Controller
                    name="investment_license_date"
                    control={control}
                    render={({ field }) => (
                      <DatePicker
                        label="ໃບອະນຸຍາດລົງທຶນ ລົງວັນທີ"
                        required
                        value={field.value}
                        onChange={field.onChange}
                        error={!!errors.investment_license_date}
                        helperText={errors.investment_license_date?.message}
                        data-testid="investment_license_date"
                      />
                    )}
                  />
                </div>
                <div>
                  <Controller
                    name="project_phase"
                    control={control}
                    render={({ field }) => (
                      <InputTextfield
                        label="ຢູ່ໃນໄລຍະ"
                        placeholder="ກະລຸນາປ້ອນໄລຍະໂຄງການ"
                        required
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={() => field.onBlur()}
                        error={!!errors.project_phase}
                        helperText={errors.project_phase?.message}
                        data-testid="project_phase"
                      />
                    )}
                  />
                </div>
                <div>
                  {/* ປະເພດຂອງໂຄງການ */}
                  <Controller
                    name="project_type"
                    control={control}
                    render={({ field }) => (
                      <InputSelect
                        label="ປະເພດຂອງໂຄງການ"
                        placeholder="ເລືອກປະເພດຂອງໂຄງການ"
                        required
                        items={PROJECT_TYPE}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={() => field.onBlur()}
                        error={!!errors.project_type}
                        helperText={errors.project_type?.message}
                        data-testid="project_type"
                      />
                    )}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ข้อมูลโครงการสัมปทาน */}
          <div className="p-4 md:p-6 rounded-[12px] bg-white shadow-verify my-4">
            <h4 className="text-lg md:text-xl font-bold mb-4">
              ຂໍ້ມູນໂຄງການສຳປະທານ
            </h4>
            {/* content */}
            <div className="mt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                <div>
                  <Controller
                    name="concession_project_no"
                    control={control}
                    render={({ field }) => (
                      <InputTextfield
                        label="ເລກທີໂຄງການສຳປະທານ"
                        placeholder="ປ້ອນເລກທີໂຄງການສຳປະທານ"
                        required
                        value={field.value || ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        error={!!errors.concession_project_no}
                        helperText={errors.concession_project_no?.message}
                        data-testid="concession_project_no"
                      />
                    )}
                  />
                </div>
                <div>
                  <Controller
                    name="concession_project_name"
                    control={control}
                    render={({ field }) => (
                      <InputTextfield
                        label="ຊື່ໂຄງການສຳປະທານ"
                        placeholder="ປ້ອນຊື່ໂຄງການສຳປະທານ"
                        required
                        value={field.value || ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        error={!!errors.concession_project_name}
                        helperText={errors.concession_project_name?.message}
                        data-testid="concession_project_name"
                      />
                    )}
                  />
                </div>
                <div className="text-sm">
                  <Controller
                    name="mineral_type"
                    control={control}
                    render={({ field }) => (
                      <InputSelect
                        label="ປະເພດແຮ່ທາດ"
                        placeholder="ເລືອກປະເພດແຮ່ທາດ"
                        required
                        optionValueKey="name"
                        optionLabelKey="name"
                        items={MINERAL_TYPES}
                        value={field.value || ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        error={!!errors.mineral_type}
                        helperText={errors.mineral_type?.message}
                        data-testid="mineral_type"
                      />
                    )}
                  />
                </div>
                <div className="text-sm">
                  <Controller
                    name="concession_area"
                    control={control}
                    render={({ field }) => (
                      <InputTextfield
                        label="ຂະໜາດເນື້ອທີ່ສຳປະທານ"
                        placeholder="ປ້ອນຂະໜາດເນື້ອທີ່ສຳປະທານ"
                        required
                        value={field.value || ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        error={!!errors.concession_area}
                        helperText={errors.concession_area?.message}
                        data-testid="concession_area"
                      />
                    )}
                  />
                </div>
                <div>
                  <p className="font-bold text-sm mb-1">
                    ໄລຍະເວລາຂອງໂຄງການ {""}
                    <span className="text-red-500">*</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Controller
                        name="project_start_date"
                        control={control}
                        render={({ field }) => (
                          <DatePicker
                            label="ວັນທີເລີ່ມຕົ້ນ"
                            value={field.value}
                            onChange={field.onChange}
                            error={!!errors.project_start_date}
                            helperText={errors.project_start_date?.message}
                            data-testid="project_start_date"
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name="project_end_date"
                        control={control}
                        render={({ field }) => (
                          <DatePicker
                            label="ວັນທີສິ້ນສຸດ"
                            value={field.value}
                            onChange={field.onChange}
                            error={!!errors.project_end_date}
                            helperText={errors.project_end_date?.message}
                            data-testid="project_end_date"
                          />
                        )}
                      />
                    </div>
                  </div>
                </div>
                <div className="text-sm">
                  <Controller
                    name="concession_location"
                    control={control}
                    render={({ field }) => (
                      <InputTextfield
                        label="ທີ່ຕັ້ງໂຄງການສຳປະທານ"
                        placeholder="ປ້ອນທີ່ຕັ້ງໂຄງການສຳປະທານ"
                        required
                        value={field.value || ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        error={!!errors.concession_location}
                        helperText={errors.concession_location?.message}
                        data-testid="concession_location"
                      />
                    )}
                  />
                </div>
                <div className="md:col-span-2">
                  <p className="text-sm text-[#616161] mb-2">
                    ລາຍລະອຽດຈຸດທີ່ຕັ້ງຂອງເໝືອງ{" "}
                    <span className="text-red-500">*</span>
                  </p>

                  <Controller
                    name="mine_coordinates"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        fullWidth
                        multiline
                        rows={3}
                        variant="outlined"
                        size="small"
                        placeholder="[lng, lat], [lng, lat], ... ຫຼື ວາດໃນແຜນທີ່ດ້ານລຸ່ມ"
                        value={field.value || ""}
                        onChange={(e) => {
                          const value = e.target.value;
                          field.onChange(value);
                          // Parse coordinates and update map when user types
                          if (value) {
                            handleCoordinatesInputChange(value);
                          }
                        }}
                        onBlur={() => field.onBlur()}
                        error={!!errors.mine_coordinates}
                        helperText={errors.mine_coordinates?.message}
                        sx={{
                          "& .MuiOutlinedInput-root": {
                            borderRadius: "8px",
                            fontSize: "14px",
                          },
                        }}
                        data-testid="mine_coordinates"
                      />
                    )}
                  />
                </div>
                <div className="md:col-span-2">
                  <p className="text-sm text-[#616161] mb-2">
                    ແຜນທີ່ດິນ (ກົດເພື່ອເລືອກຈຸດ ຫຼື ວາດພື້ນທີ່)
                  </p>
                  <MapPolygonPicker
                    initialCoordinates={concessionPolygonCoordinates}
                    onCoordinatesChange={(coords) => {
                      handlePolygonCoordinatesChange(coords);
                      // Update mine_coordinates input when polygon changes
                      handlePolygonToCoordinatesInput(coords);
                    }}
                    height={380}
                    center={mapCenter}
                    zoom={13}
                    data-testid="map_polygon_picker"
                  />
                  {errors.concession_polygon_coordinates && (
                    <p className="text-red-500 text-sm mt-1">
                      {errors.concession_polygon_coordinates.message}
                    </p>
                  )}
                </div>
              </div>
            </div>
            {/* file input */}
            <div className="mt-4">
              <FileUploadBox
                files={concessionDocuments}
                onFilesChange={handleConcessionDocumentsChange}
                maxSizeMB={30}
                label="ເອກະສານທີກ່ຽວຂ້ອງ"
                required
                error={!!errors.concession_documents}
                helperText={errors.concession_documents?.message}
                data-testid="concession_documents"
              />
            </div>
          </div>

          {/* ข้อมูลลานพักแร่ธาตุ */}
          <div className="p-4 md:p-6 rounded-[12px] bg-white shadow-verify">
            <div className="mb-4 flex justify-between items-center">
              <h4 className="text-lg md:text-xl font-bold">
                ຂໍ້ມູນລານພັກແຮ່ທາດ
              </h4>
              <Button
                variant="outlined"
                disableElevation
                color="primary"
                startIcon={<AddCircleOutline />}
                className="!rounded-lg"
                type="button"
                onClick={handleAddStockyard}
                data-testid="add_stockyard"
              >
                ເພີ່ມລານພັກແຮ່ທາດ
              </Button>
            </div>
            {errors.mineral_stockyards &&
              !Array.isArray(errors.mineral_stockyards) && (
                <p className="text-red-500 text-sm mb-4">
                  {errors.mineral_stockyards.message}
                </p>
              )}
            <div className="space-y-4">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="border border-[#DEDDFF] rounded-[12px] p-4"
                >
                  <div className="flex justify-between items-center mb-4">
                    <h5 className="font-semibold">ລານພັກແຮ່ທາດ #{index + 1}</h5>
                    {fields.length > 1 && (
                      <IconButton
                        color="error"
                        onClick={() => handleRemoveStockyard(index)}
                        size="small"
                        data-testid="remove_stockyard"
                      >
                        <DeleteOutline />
                      </IconButton>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Controller
                        name={`mineral_stockyards.${index}.stockyard_name`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            label="ຊື່ລານພັກແຮ່ທາດ"
                            placeholder="ກະລຸນາປ້ອນລານພັກແຮ່ທາດ"
                            required
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={() => inputField.onBlur()}
                            error={
                              !!errors.mineral_stockyards?.[index]
                                ?.stockyard_name
                            }
                            helperText={
                              errors.mineral_stockyards?.[index]?.stockyard_name
                                ?.message
                            }
                            data-testid="stockyard_name"
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`mineral_stockyards.${index}.stockyard_type`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputSelect
                            label="ປະເພດລານພັກແຮ່ທາດ"
                            placeholder="ເລືອກປະເພດ"
                            required
                            items={STOCKYARD_TYPES}
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={() => inputField.onBlur()}
                            error={
                              !!errors.mineral_stockyards?.[index]
                                ?.stockyard_type
                            }
                            helperText={
                              errors.mineral_stockyards?.[index]?.stockyard_type
                                ?.message
                            }
                            data-testid="stockyard_type"
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`mineral_stockyards.${index}.stockyard_address`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            label="ທີ່ຕັ້ງລານພັກແຮ່ທາດ"
                            placeholder="ບ້ານ, ເມືອງ, ແຂວງ"
                            required
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={() => inputField.onBlur()}
                            error={
                              !!errors.mineral_stockyards?.[index]
                                ?.stockyard_address
                            }
                            helperText={
                              errors.mineral_stockyards?.[index]
                                ?.stockyard_address?.message
                            }
                            data-testid="stockyard_address"
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`mineral_stockyards.${index}.stockyard_location`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            label="ຕຳແໜ່ງທີ່ຕັ້ງ"
                            placeholder="ກະລຸນາປ້ອນຕຳແໜ່ງທີ່ຕັ້ງ"
                            required
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={() => inputField.onBlur()}
                            error={
                              !!errors.mineral_stockyards?.[index]
                                ?.stockyard_location
                            }
                            helperText={
                              errors.mineral_stockyards?.[index]
                                ?.stockyard_location?.message
                            }
                            data-testid="stockyard_location"
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`mineral_stockyards.${index}.stockyard_area`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            label="ເນື້ອທີ່ລານພັກແຮ່ທາດ (HA)"
                            placeholder="ກະລຸນາປ້ອນເນື້ອທີ່ລານພັກແຮ່ທາດ"
                            required
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={() => inputField.onBlur()}
                            error={
                              !!errors.mineral_stockyards?.[index]
                                ?.stockyard_area
                            }
                            helperText={
                              errors.mineral_stockyards?.[index]?.stockyard_area
                                ?.message
                            }
                            data-testid="stockyard_area"
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`mineral_stockyards.${index}.stockyard_capacity`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            label="ປະລິມານແຮ່ທາດທີ່ສາມາດຈັດເກັບໄດ້ (Tons)"
                            placeholder="ກະລຸນາປ້ອນປະລິມານ"
                            required
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={() => inputField.onBlur()}
                            error={
                              !!errors.mineral_stockyards?.[index]
                                ?.stockyard_capacity
                            }
                            helperText={
                              errors.mineral_stockyards?.[index]
                                ?.stockyard_capacity?.message
                            }
                            data-testid="stockyard_capacity"
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`mineral_stockyards.${index}.ownership_type`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputSelect
                            label="ລັກສະນະການເປັນເຈົ້າຂອງ"
                            placeholder="ເລືອກລັກສະນະ"
                            items={OWNERSHIP_TYPES}
                            required
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={() => inputField.onBlur()}
                            error={
                              !!errors.mineral_stockyards?.[index]
                                ?.ownership_type
                            }
                            helperText={
                              errors.mineral_stockyards?.[index]?.ownership_type
                                ?.message
                            }
                            data-testid="ownership_type"
                          />
                        )}
                      />
                    </div>
                    {/* file input */}
                    <div className="md:col-span-2">
                      <FileUploadBox
                        files={getStockyardDocuments(index)}
                        onFilesChange={(files) =>
                          handleStockyardDocumentsChange(index, files)
                        }
                        maxSizeMB={30}
                        label="ເອກະສານທີກ່ຽວຂ້ອງ"
                        required
                        error={!!errors.mineral_stockyards?.[index]?.documents}
                        helperText={
                          errors.mineral_stockyards?.[index]?.documents?.message
                        }
                        data-testid="stockyard_documents"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* action */}
          <div className="flex justify-between items-center mt-6">
            <Button
              onClick={() => nextStep(1)}
              variant="outlined"
              disableElevation
              size="small"
              aria-label="close"
              className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
              data-testid="close-step-button"
              startIcon={<WestOutlined />}
              type="button"
            >
              ກັບຄືນ
            </Button>
            <Button
              variant="contained"
              color="primary"
              disableElevation
              size="small"
              aria-label="next-step"
              data-testid="next-step"
              className="!rounded-[12px]"
              endIcon={<EastOutlined />}
              type="submit"
            >
              ດຳເນີນການຕໍ່
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}

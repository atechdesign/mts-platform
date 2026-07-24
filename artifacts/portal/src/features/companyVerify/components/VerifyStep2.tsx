"use client";

import { useEffect, useState } from "react";
import { Controller } from "react-hook-form";
import { Box, Button } from "@mui/material";
import { useCompanyVerify } from "../hook/useCompanyVerify";
import { useStep2Form } from "../hook/useStep2Form";
import {
  AddCircleOutline,
  EastOutlined,
  WestOutlined,
} from "@mui/icons-material";
import Image from "next/image";
import Delete from "@/assets/icons/register/delete.svg";

import code_country from "@/shared/constants/code_country.json";

import InputTextfield from "@/shared/components/global/InputTextfield";
import InputAutocomplete from "@/shared/components/global/InputAutocomplete";
import InputSelect from "@/shared/components/global/InputSelect";
import InputMapSearch, {
  MapLocation,
} from "@/shared/components/global/InputMapSearch";
import MapPreview, {
  MapCoordinates,
} from "@/shared/components/global/MapPreview";

export default function VerifyStep2() {
  const { nextStep, BANK_LIST, BANK_ACCOUNT_TYPES, CURRENCY_LIST } =
    useCompanyVerify();

  // State สำหรับเก็บตำแหน่งแผนที่
  const [headquartersMapLocation, setHeadquartersMapLocation] =
    useState<MapLocation | null>(null);
  const [localOfficesMapLocations, setLocalOfficesMapLocations] = useState<
    Record<number, MapLocation | null>
  >({});

  const {
    getDataStep2,
    //
    control,
    handleSubmit,
    errors,
    isSubmitting,
    setValue,
    // Local offices
    localOfficeFields,
    handleAddLocalOffice,
    handleRemoveLocalOffice,
    // Import/Export accounts
    importExportAccountFields,
    handleAddImportExportAccount,
    handleRemoveImportExportAccount,
    // Guarantee accounts
    guaranteeAccountFields,
    handleAddGuaranteeAccount,
    handleRemoveGuaranteeAccount,
    onSubmit,
  } = useStep2Form();

  // Handler for map location change from MapPreview (click/drag)
  const handleHeadquartersMapChange = (coords: MapCoordinates) => {
    const location: MapLocation = {
      place_name: `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`,
      lat: coords.lat,
      lng: coords.lng,
    };
    setHeadquartersMapLocation(location);
    setValue("map_location", `${coords.lat}, ${coords.lng}`);
  };

  const handleLocalOfficeMapChange = (
    index: number,
    coords: MapCoordinates,
  ) => {
    const location: MapLocation = {
      place_name: `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`,
      lat: coords.lat,
      lng: coords.lng,
    };
    setLocalOfficesMapLocations((prev) => ({
      ...prev,
      [index]: location,
    }));
    setValue(
      `local_offices.${index}.map_location`,
      `${coords.lat}, ${coords.lng}`,
    );
  };

  const handleLocalOfficeMapSearchChange = (
    index: number,
    location: MapLocation | null,
    onChange: (value: string) => void,
  ) => {
    setLocalOfficesMapLocations((prev) => ({
      ...prev,
      [index]: location,
    }));
    onChange(location ? `${location.lat}, ${location.lng}` : "");
  };

  useEffect(() => {
    getDataStep2();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="container max-w-screen-xl mx-auto px-4 mt-6 pb-40">
          {/* ຂໍ້ມູນທີ່ຢູ່ບໍລິສັດ */}
          <div className="p-4 md:p-6 rounded-[12px] bg-white shadow-verify">
            <h4 className="text-lg md:text-xl font-bold mb-4">
              ຂໍ້ມູນທີ່ຢູ່ບໍລິສັດ
            </h4>

            {/* ທີ່ຢູ່ສຳນັກງານໃຫຍ່ */}
            <div className="p-4 rounded-[12px] border border-[#DEDDFF]">
              <h5 className="text-md md:text-lg font-bold mb-4">
                ທີ່ຢູ່ສຳນັກງານໃຫຍ່
              </h5>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Controller
                    name="headquarters_address"
                    control={control}
                    render={({ field }) => (
                      <InputTextfield
                        label="ທີ່ຢູ່ສຳນັກງານໃຫຍ່"
                        placeholder="ກະລຸນາລະບຸທີ່ຢູ່ສຳນັກງານໃຫຍ່"
                        required
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        error={!!errors.headquarters_address}
                        helperText={errors.headquarters_address?.message}
                        data-testid="headquarters_address"
                      />
                    )}
                  />
                </div>
                <div>
                  <Controller
                    name="website"
                    control={control}
                    render={({ field }) => (
                      <InputTextfield
                        label="ເວັບໄຊທ໌"
                        placeholder="https://example.com"
                        required
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        error={!!errors.website}
                        helperText={errors.website?.message}
                        data-testid="website"
                      />
                    )}
                  />
                </div>
                <div className="grid grid-cols-12 gap-2">
                  <p className="col-span-12 text-sm">
                    ເບີໂທຕິດຕໍ່ (ບໍລິສັດ/ສ່ວນຕົວ) ຫຼື WhatsApp{" "}
                    <span className="text-red-500">*</span>
                  </p>
                  <div className="col-span-3">
                    <Controller
                      name="country_code"
                      control={control}
                      render={({ field }) => (
                        <InputAutocomplete
                          items={code_country.Country}
                          item_text="phoneCode"
                          item_value="phoneCode"
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          error={!!errors.country_code}
                          helperText={errors.country_code?.message}
                          data-testid="country_code"
                        />
                      )}
                    />
                  </div>
                  <div className="col-span-9">
                    <Controller
                      name="phone"
                      control={control}
                      render={({ field }) => (
                        <InputTextfield
                          placeholder="20 xxxx xxxx"
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          error={!!errors.phone}
                          helperText={errors.phone?.message}
                          data-testid="phone"
                        />
                      )}
                    />
                  </div>
                </div>
                <div>
                  <Controller
                    name="email"
                    control={control}
                    render={({ field }) => (
                      <InputTextfield
                        label="ອີເມວ"
                        placeholder="example@company.com"
                        required
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        error={!!errors.email}
                        helperText={errors.email?.message}
                        data-testid="email"
                      />
                    )}
                  />
                </div>
                <div className="md:col-span-2">
                  <Controller
                    name="map_location"
                    control={control}
                    render={({ field }) => (
                      <InputMapSearch
                        label="ແຜນທີ່"
                        placeholder="ຄົ້ນຫາສະຖານທີ່ ຫຼື ປ້ອນ lat, lng"
                        required
                        value={headquartersMapLocation}
                        onChange={(location) => {
                          setHeadquartersMapLocation(location);
                          field.onChange(
                            location ? `${location.lat}, ${location.lng}` : "",
                          );
                        }}
                        onBlur={field.onBlur}
                        error={!!errors.map_location}
                        helperText={errors.map_location?.message}
                        data-testid="map_location"
                      />
                    )}
                  />
                </div>
                <div className="md:col-span-2">
                  <MapPreview
                    lat={headquartersMapLocation?.lat || 17.964214}
                    lng={headquartersMapLocation?.lng || 102.620205}
                    height={300}
                    draggable
                    onLocationChange={handleHeadquartersMapChange}
                    data-testid="map_preview"
                  />
                </div>
              </div>
            </div>

            {/* ຫ້ອງການທ້ອງຖີ່ນ */}
            <div className="mt-6 mb-4 flex flex-col md:flex-row gap-4 justify-between items-center">
              <h4 className="text-lg md:text-xl font-bold">
                ຂໍ້ມູນຫ້ອງການສຳນັກງານທ້ອງຖີ່ນ
              </h4>
              {localOfficeFields?.length <= 0 && (
                <Button
                  variant="outlined"
                  disableElevation
                  color="primary"
                  startIcon={<AddCircleOutline />}
                  className="!rounded-lg !w-full md:!w-auto"
                  onClick={handleAddLocalOffice}
                  type="button"
                  data-testid="add-local-office-local"
                >
                  ເພີ່ມຫ້ອງການທ້ອງຖີ່ນ
                </Button>
              )}
            </div>

            {localOfficeFields.map((field, index) => (
              <div
                key={field.id}
                className="p-4 rounded-[12px] border border-[#DEDDFF] mb-4"
              >
                <div className="flex justify-between items-center mb-4">
                  <h5 className="text-md md:text-lg font-bold">
                    ຫ້ອງການທ້ອງຖີ່ນ #{index + 1}
                  </h5>
                  <Box
                    className="border-2 h-10 w-10 flex justify-center items-center cursor-pointer border-[#FFECEC] rounded-xl active:bg-red-50"
                    onClick={() => handleRemoveLocalOffice(index)}
                    data-testid="remove-local-office-local"
                  >
                    <Image
                      src={Delete}
                      height={24}
                      width={24}
                      className="w-6 h-6"
                      alt="delete"
                    />
                  </Box>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Controller
                      name={`local_offices.${index}.office_name`}
                      control={control}
                      render={({ field: inputField }) => (
                        <InputTextfield
                          label="ຊື່ຫ້ອງການສຳນັກງານທ້ອງຖີ່ນ"
                          placeholder="ກະລຸນາລະບຸຊື່ຫ້ອງການສຳນັກງານທ້ອງຖີ່ນ"
                          required
                          value={inputField.value}
                          onChange={inputField.onChange}
                          onBlur={inputField.onBlur}
                          error={!!errors.local_offices?.[index]?.office_name}
                          helperText={
                            errors.local_offices?.[index]?.office_name?.message
                          }
                          data-testid="office_name_local"
                        />
                      )}
                    />
                  </div>
                  <div>
                    <Controller
                      name={`local_offices.${index}.address`}
                      control={control}
                      render={({ field: inputField }) => (
                        <InputTextfield
                          label="ທີ່ຢູ່ຫ້ອງການ"
                          placeholder="ທີ່ຢູ່ຫ້ອງການ"
                          required
                          value={inputField.value}
                          onChange={inputField.onChange}
                          onBlur={inputField.onBlur}
                          error={!!errors.local_offices?.[index]?.address}
                          helperText={
                            errors.local_offices?.[index]?.address?.message
                          }
                          data-testid="address_local"
                        />
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-12 gap-2">
                    <p className="col-span-12 text-sm">
                      ເບີໂທຕິດຕໍ່ (ບໍລິສັດ/ສ່ວນຕົວ) ຫຼື WhatsApp{" "}
                      <span className="text-red-500">*</span>
                    </p>
                    <div className="col-span-3">
                      <Controller
                        name={`local_offices.${index}.country_code`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputAutocomplete
                            items={code_country.Country}
                            item_text="phoneCode"
                            item_value="phoneCode"
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={inputField.onBlur}
                            error={
                              !!errors.local_offices?.[index]?.country_code
                            }
                            helperText={
                              errors.local_offices?.[index]?.country_code
                                ?.message
                            }
                            data-testid="country_code_local"
                          />
                        )}
                      />
                    </div>
                    <div className="col-span-9">
                      <Controller
                        name={`local_offices.${index}.phone`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            placeholder="20 xxxx xxxx"
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={inputField.onBlur}
                            error={!!errors.local_offices?.[index]?.phone}
                            helperText={
                              errors.local_offices?.[index]?.phone?.message
                            }
                            data-testid="phone_local"
                          />
                        )}
                      />
                    </div>
                  </div>
                  <div>
                    <Controller
                      name={`local_offices.${index}.email`}
                      control={control}
                      render={({ field: inputField }) => (
                        <InputTextfield
                          label="ອີເມວ"
                          placeholder="example@company.com"
                          required
                          value={inputField.value}
                          onChange={inputField.onChange}
                          onBlur={inputField.onBlur}
                          error={!!errors.local_offices?.[index]?.email}
                          helperText={
                            errors.local_offices?.[index]?.email?.message
                          }
                          data-testid="email_local"
                        />
                      )}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Controller
                      name={`local_offices.${index}.map_location`}
                      control={control}
                      render={({ field: inputField }) => (
                        <InputMapSearch
                          label="ແຜນທີ່"
                          placeholder="ຄົ້ນຫາສະຖານທີ່ ຫຼື ປ້ອນ lat, lng"
                          value={localOfficesMapLocations[index] ?? null}
                          onChange={(location) =>
                            handleLocalOfficeMapSearchChange(
                              index,
                              location,
                              inputField.onChange,
                            )
                          }
                          onBlur={inputField.onBlur}
                          error={!!errors.local_offices?.[index]?.map_location}
                          helperText={
                            errors.local_offices?.[index]?.map_location?.message
                          }
                          data-testid="map_location_local"
                        />
                      )}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <MapPreview
                      lat={localOfficesMapLocations[index]?.lat ?? 17.964214}
                      lng={localOfficesMapLocations[index]?.lng ?? 102.620205}
                      height={250}
                      draggable
                      onLocationChange={(coords) =>
                        handleLocalOfficeMapChange(index, coords)
                      }
                      data-testid="map-preview-local"
                    />
                  </div>
                </div>
              </div>
            ))}

            {localOfficeFields.length === 0 && (
              <div className="p-8 rounded-[12px] border border-dashed border-[#DEDDFF] text-center text-gray-500">
                ຍັງບໍ່ມີຂໍ້ມູນຫ້ອງການທ້ອງຖີ່ນ, ກະລຸນາກົດ
                &quot;ເພີ່ມຫ້ອງການທ້ອງຖີ່ນ&quot; ເພື່ອເພີ່ມຂໍ້ມູນ
              </div>
            )}
          </div>

          {/* ຂໍ້ມູນບັນຊີທະນາຄານ */}
          <div className="p-4 md:p-6 rounded-[12px] bg-white shadow-verify mt-6">
            <h4 className="text-lg md:text-xl font-bold mb-4">
              ຂໍ້ມູນບັນຊີທະນາຄານ
            </h4>

            {/* ບັນຊີສຳລັບການນຳເຂົ້າ ແລະ ສົ່ງອອກ */}
            <div className="mt-6 mb-4 flex flex-col md:flex-row gap-4 justify-between items-center">
              <h4 className="text-lg md:text-xl font-bold">
                ບັນຊີສຳລັບການນຳເຂົ້າ ແລະ ສົ່ງອອກ
              </h4>
              <Button
                variant="outlined"
                disableElevation
                color="primary"
                startIcon={<AddCircleOutline />}
                className="!rounded-lg !w-full md:!w-auto"
                onClick={handleAddImportExportAccount}
                type="button"
                data-testid="add-import-export-account"
              >
                ເພີ່ມບັນຊີທະນາຄານ
              </Button>
            </div>

            {importExportAccountFields.map((field, index) => (
              <div
                key={field.id}
                className="p-4 rounded-[12px] border border-[#DEDDFF] mb-4"
              >
                <div className="flex justify-between items-center mb-4">
                  <h5 className="text-md font-bold text-[#202020]">
                    ບັນຊີ #{index + 1}
                  </h5>
                  {importExportAccountFields.length > 1 && (
                    <Box
                      className="border-2 h-10 w-10 flex justify-center items-center cursor-pointer border-[#FFECEC] rounded-xl active:bg-red-50"
                      onClick={() => handleRemoveImportExportAccount(index)}
                      data-testid={`remove-import-export-account-${index}`}
                    >
                      <Image
                        src={Delete}
                        height={24}
                        width={24}
                        className="w-6 h-6"
                        alt="delete"
                      />
                    </Box>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Controller
                      name={`import_export_accounts.${index}.bank_name`}
                      control={control}
                      render={({ field: inputField }) => (
                        <InputAutocomplete
                          label="ຊື່ທະນາຄານ"
                          placeholder="ເລືອກທະນາຄານ"
                          items={BANK_LIST}
                          item_value="name"
                          item_text="name"
                          required
                          value={inputField.value}
                          onChange={inputField.onChange}
                          onBlur={inputField.onBlur}
                          error={
                            !!errors.import_export_accounts?.[index]?.bank_name
                          }
                          helperText={
                            errors.import_export_accounts?.[index]?.bank_name
                              ?.message
                          }
                          data-testid={`bank_name_import_export_account-${index}`}
                        />
                      )}
                    />
                  </div>
                  <div>
                    <Controller
                      name={`import_export_accounts.${index}.account_type`}
                      control={control}
                      render={({ field: inputField }) => (
                        <InputSelect
                          label="ປະເພດບັນຊີ"
                          placeholder="ເລືອກປະເພດບັນຊີ"
                          items={BANK_ACCOUNT_TYPES}
                          required
                          value={inputField.value}
                          onChange={inputField.onChange}
                          onBlur={inputField.onBlur}
                          error={
                            !!errors.import_export_accounts?.[index]
                              ?.account_type
                          }
                          helperText={
                            errors.import_export_accounts?.[index]?.account_type
                              ?.message
                          }
                          data-testid={`account_type_import_export_account-${index}`}
                        />
                      )}
                    />
                  </div>
                  <div>
                    <Controller
                      name={`import_export_accounts.${index}.account_name`}
                      control={control}
                      render={({ field: inputField }) => (
                        <InputTextfield
                          label="ຊື່ບັນຊີ"
                          placeholder="ກະລຸນາປ້ອນຊື່ບັນຊີ"
                          required
                          value={inputField.value}
                          onChange={inputField.onChange}
                          onBlur={inputField.onBlur}
                          error={
                            !!errors.import_export_accounts?.[index]
                              ?.account_name
                          }
                          helperText={
                            errors.import_export_accounts?.[index]?.account_name
                              ?.message
                          }
                          data-testid={`account_name_import_export_account-${index}`}
                        />
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-3">
                      <Controller
                        name={`import_export_accounts.${index}.currency`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputSelect
                            label="ສະກຸນເງິນ"
                            placeholder="ເລືອກ"
                            items={CURRENCY_LIST}
                            required
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={inputField.onBlur}
                            error={
                              !!errors.import_export_accounts?.[index]?.currency
                            }
                            helperText={
                              errors.import_export_accounts?.[index]?.currency
                                ?.message
                            }
                            data-testid={`currency_import_export_account-${index}`}
                          />
                        )}
                      />
                    </div>
                    <div className="col-span-9">
                      <Controller
                        name={`import_export_accounts.${index}.account_number`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            label="ເລກບັນຊີ"
                            placeholder="ກະລຸນາປ້ອນເລກບັນຊີ"
                            required
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={inputField.onBlur}
                            error={
                              !!errors.import_export_accounts?.[index]
                                ?.account_number
                            }
                            helperText={
                              errors.import_export_accounts?.[index]
                                ?.account_number?.message
                            }
                            data-testid={`account_number_import_export_account-${index}`}
                          />
                        )}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {/* ບັນຊີສຳລັບເງິນຄ້ຳປະກັນ */}
            <div className="mt-6 mb-4 flex flex-col md:flex-row gap-4 justify-between items-center">
              <h4 className="text-lg md:text-xl font-bold">
                ບັນຊີສຳລັບເງິນຄ້ຳປະກັນ
              </h4>
              <Button
                variant="outlined"
                disableElevation
                color="primary"
                startIcon={<AddCircleOutline />}
                className="!rounded-lg !w-full md:!w-auto"
                onClick={handleAddGuaranteeAccount}
                type="button"
                data-testid="add-guarantee-account"
              >
                ເພີ່ມບັນຊີທະນາຄານ
              </Button>
            </div>

            {guaranteeAccountFields.map((field, index) => (
              <div
                key={field.id}
                className="p-4 rounded-[12px] border border-[#DEDDFF] mb-4"
              >
                <div className="flex justify-between items-center mb-4">
                  <h5 className="text-md font-bold text-[#202020]">
                    ບັນຊີ #{index + 1}
                  </h5>
                  {guaranteeAccountFields.length > 1 && (
                    <Box
                      className="border-2 h-10 w-10 flex justify-center items-center cursor-pointer border-[#FFECEC] rounded-xl active:bg-red-50"
                      onClick={() => handleRemoveGuaranteeAccount(index)}
                      data-testid={`remove-guarantee-account-${index}`}
                    >
                      <Image
                        src={Delete}
                        height={24}
                        width={24}
                        className="w-6 h-6"
                        alt="delete"
                      />
                    </Box>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Controller
                      name={`guarantee_accounts.${index}.bank_name`}
                      control={control}
                      render={({ field: inputField }) => (
                        <InputAutocomplete
                          label="ຊື່ທະນາຄານ"
                          placeholder="ເລືອກທະນາຄານ"
                          items={BANK_LIST}
                          item_value="name"
                          item_text="name"
                          required
                          value={inputField.value}
                          onChange={inputField.onChange}
                          onBlur={inputField.onBlur}
                          error={
                            !!errors.guarantee_accounts?.[index]?.bank_name
                          }
                          helperText={
                            errors.guarantee_accounts?.[index]?.bank_name
                              ?.message
                          }
                          data-testid={`bank_name_guarantee_account-${index}`}
                        />
                      )}
                    />
                  </div>
                  <div>
                    <Controller
                      name={`guarantee_accounts.${index}.account_type`}
                      control={control}
                      render={({ field: inputField }) => (
                        <InputSelect
                          label="ປະເພດບັນຊີ"
                          placeholder="ເລືອກປະເພດບັນຊີ"
                          items={BANK_ACCOUNT_TYPES}
                          required
                          value={inputField.value}
                          onChange={inputField.onChange}
                          onBlur={inputField.onBlur}
                          error={
                            !!errors.guarantee_accounts?.[index]?.account_type
                          }
                          helperText={
                            errors.guarantee_accounts?.[index]?.account_type
                              ?.message
                          }
                          data-testid={`account_type_guarantee_account-${index}`}
                        />
                      )}
                    />
                  </div>
                  <div>
                    <Controller
                      name={`guarantee_accounts.${index}.account_name`}
                      control={control}
                      render={({ field: inputField }) => (
                        <InputTextfield
                          label="ຊື່ບັນຊີ"
                          placeholder="ກະລຸນາປ້ອນຊື່ບັນຊີ"
                          required
                          value={inputField.value}
                          onChange={inputField.onChange}
                          onBlur={inputField.onBlur}
                          error={
                            !!errors.guarantee_accounts?.[index]?.account_name
                          }
                          helperText={
                            errors.guarantee_accounts?.[index]?.account_name
                              ?.message
                          }
                          data-testid={`account_name_guarantee_account-${index}`}
                        />
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-3">
                      <Controller
                        name={`guarantee_accounts.${index}.currency`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputSelect
                            label="ສະກຸນເງິນ"
                            placeholder="ເລືອກ"
                            items={CURRENCY_LIST}
                            required
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={inputField.onBlur}
                            error={
                              !!errors.guarantee_accounts?.[index]?.currency
                            }
                            helperText={
                              errors.guarantee_accounts?.[index]?.currency
                                ?.message
                            }
                            data-testid={`currency_guarantee_account-${index}`}
                          />
                        )}
                      />
                    </div>
                    <div className="col-span-9">
                      <Controller
                        name={`guarantee_accounts.${index}.account_number`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            label="ເລກບັນຊີ"
                            placeholder="ກະລຸນາປ້ອນເລກບັນຊີ"
                            required
                            value={inputField.value}
                            onChange={inputField.onChange}
                            onBlur={inputField.onBlur}
                            error={
                              !!errors.guarantee_accounts?.[index]
                                ?.account_number
                            }
                            helperText={
                              errors.guarantee_accounts?.[index]?.account_number
                                ?.message
                            }
                            data-testid={`account_number_guarantee_account-${index}`}
                          />
                        )}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Action buttons */}
          <div className="flex justify-between items-center mt-6">
            <Button
              variant="outlined"
              disableElevation
              size="small"
              aria-label="close"
              className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
              data-testid="close-step-button"
              startIcon={<WestOutlined />}
              onClick={() => nextStep(0)}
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
              disabled={isSubmitting}
            >
              ດຳເນີນການຕໍ່
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}

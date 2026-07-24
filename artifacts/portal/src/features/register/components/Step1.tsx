"use client";

import { useRegister } from "@/features/register/hooks/useRegister";
import {
  RadioButtonUnchecked,
  RadioButtonChecked,
  ErrorOutlineOutlined,
  Close,
  VerticalAlignTopRounded,
  EastOutlined,
  WestOutlined,
  SdCardAlertOutlined,
} from "@mui/icons-material";
import InputTextfield from "@/shared/components/global/InputTextfield";
import code_country from "@/shared/constants/code_country.json";
import InputAutocomplete from "@/shared/components/global/InputAutocomplete";
import Datepicker from "@/shared/components/global/DatePicker";
import exCard from "@/assets/images/register/ex-card.png";
import exPassprot from "@/assets/images/register/ex-passport.png";
import exImageCard from "@/assets/images/register/ex-image-card.png";
import exImagePassport from "@/assets/images/register/ex-image-passport.svg";
import Image from "next/image";
import { IconButton, Dialog, DialogContent, Button, Box } from "@mui/material";
import { Controller } from "react-hook-form";
import { useEffect } from "react";
import SearchCompany from "@/assets/icons/register/search-company.svg";
import TableDetailCpn from "./TableDetailCpn";
import CardListFile from "@/shared/components/global/CardListFile";
import enterprise from "@/assets/images/register/ex-interprise.webp";
import { useTranslation } from "react-i18next";

export default function Step1() {
  const { t } = useTranslation();
  const {
    notFound,
    typeInfo,
    loading,
    list_typeInfo,
    form_1,
    // isCardDialogOpen,
    // setIsCardDialogOpen,
    handleUploadClick,
    logoInputRef,
    enterpriseInputRef,
    fileInputRef,
    userInputRef,
    handleFileChange,
    delPdf,
    delImage,
    showImageFull,
    setShowImageFull,
    showPdfDialog,
    setShowPdfDialog,
    imageUrl,
    setImageUrl,
    pdfUrl,
    openPDF,
    control,
    handleSubmit,
    onNextStep,
    getDataFormStep1,
    // search company
    businessId,
    setBusinessId,
    companyInfo,
    searchCompanyId,
  } = useRegister();

  const onCloseStep = () => {
    sessionStorage.setItem("isAccepted", "0");
    globalThis.location.reload();
  };
  useEffect(() => {
    getDataFormStep1();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section>
      {/* info company */}
      <div className="p-4 md:p-6 rounded-[12px] bg-white shadow-register">
        <h4 className="text-xl font-bold mb-1">
          {t("register.step1.enterprise_info")}
        </h4>
        <p className="text-[#171717] text-sm">
          {t("register.step1.enterprise_info_desc")}
        </p>
        <div className="mt-3 border border-[#DEDDFF] rounded-[12px] p-3 md:p-6">
          <div className="p-3 md:p-6 bg-[#F1F0FF] rounded-lg">
            <div className="sm:flex items-end gap-4">
              <div className="w-full sm:max-w-[80%]">
                <InputTextfield
                  label={t("register.step1.enterprise_id")}
                  required
                  placeholder={t("register.step1.enterprise_id_placeholder")}
                  data-testid="input-search-company-id"
                  value={businessId}
                  onChange={setBusinessId}
                  disabled={loading}
                />
              </div>
              <Button
                disabled={!businessId || loading}
                color="primary"
                variant="contained"
                disableElevation
                className="!rounded-lg !w-full !min-w-[200px] sm:!w-[200px] !mt-4 sm:mt-0"
                data-testid="btn-search-company-id"
                onClick={searchCompanyId}
              >
                <Image
                  src={SearchCompany}
                  height={20}
                  width={20}
                  className="h-5 w-5 mr-2"
                  alt="search-company"
                />
                {t("register.step1.verify_company")}
              </Button>
            </div>
            {loading && (
              <div className="flex justify-center mt-4">
                <div className="loader"></div>
              </div>
            )}
            {/* not found */}
            {notFound && (
              <div className="p-2 mt-4 flex items-center gap-2 text-sm border border-[#FEC4C4] text-[#FC4242] bg-[#FFECEC] rounded-lg">
                <SdCardAlertOutlined />
                {t("register.step1.company_not_found")}
              </div>
            )}
            {/* content */}
            {companyInfo && <TableDetailCpn companyInfo={companyInfo} />}
          </div>
          <div className="mt-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 gap-y-3">
              <div>
                {/* phone */}
                <div className="grid grid-cols-12 gap-2">
                  <p className="col-span-12 text-sm">
                    {t("register.step1.phone_info")}{" "}
                    <span className="text-red-500">*</span>
                  </p>
                  <div className="col-span-3">
                    <Controller
                      name="code_phone"
                      control={control}
                      render={({ field, fieldState }) => (
                        <InputAutocomplete
                          disabled={loading}
                          items={code_country.Country}
                          value={field.value}
                          onChange={field.onChange}
                          item_text="phoneCode"
                          item_value="phoneCode"
                          error={!!fieldState.error}
                          helperText={fieldState.error?.message}
                          data-testid="code_phone_autocomplete"
                        />
                      )}
                    />
                  </div>
                  <div className="col-span-9">
                    <Controller
                      name="phone"
                      control={control}
                      render={({ field, fieldState }) => (
                        <InputTextfield
                          disabled={loading}
                          required
                          placeholder={t("register.step1.phone_placeholder")}
                          value={field.value}
                          onChange={field.onChange}
                          error={!!fieldState.error}
                          helperText={fieldState.error?.message}
                          data-testid="phone_input"
                        />
                      )}
                    />
                  </div>
                </div>
                <p className="text-sm text-primary mt-1">
                  {t("register.step1.phone_match_warning")}
                </p>
              </div>
              <div>
                {/* email */}
                <Controller
                  name="email"
                  control={control}
                  render={({ field, fieldState }) => (
                    <InputTextfield
                      disabled={loading}
                      label={t("register.step1.email_label")}
                      placeholder={t("register.step1.email_placeholder")}
                      value={field.value}
                      onChange={field.onChange}
                      error={!!fieldState.error}
                      helperText={fieldState.error?.message}
                      data-testid="input_email"
                    />
                  )}
                />
              </div>
            </div>
          </div>
          {/* input file logo */}

          <p className="mt-4 mb-1 text-sm">{t("register.step1.logo_label")}</p>
          <Box
            className="mb-4 border border-dashed border-[#DEDDFF] rounded-lg py-6 flex justify-center items-center cursor-pointer hover:border-primary"
            onClick={() => handleUploadClick(1)}
          >
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg,.pdf"
              multiple
              style={{ display: "none" }}
              onChange={(e) => handleFileChange(e, 1)}
            />
            <div className="text-center">
              <div className="p-3 bg-[#F5F5F5] rounded-lg items-center inline-block mb-2">
                <VerticalAlignTopRounded className="!text-[#616161]" />
              </div>
              <p className="font-medium">{t("register.step1.upload_file")}</p>
              <p className="text-xs sm:text-sm text-[#BDBDBD]">
                {t("register.step1.supported_files")}
              </p>
            </div>
          </Box>
          {form_1.logoFiles?.map((item, idx) => (
            <div key={item.url} className="mt-4">
              <CardListFile
                fileType={1}
                fileName={item?.file?.name}
                fileSize={item.file?.size}
                openFile={() => {
                  setImageUrl(item?.url);
                  setShowImageFull(true);
                }}
                deleteFile={() => delImage(idx, 1)}
              />
            </div>
          ))}
          {form_1.logoFilesPdf?.map((item, idx) => (
            <div key={item.url}>
              <CardListFile
                fileType={2}
                fileName={item?.file?.name}
                fileSize={item.file?.size}
                openFile={() => {
                  openPDF(item);
                }}
                deleteFile={() => {
                  delPdf(idx, 1);
                }}
              />
            </div>
          ))}

          {/* input file enterprise */}

          <p className="mt-4 mb-1 text-sm">
            {t("register.step1.enterprise_cert_label")}{" "}
            <span className="text-red-500">*</span>
          </p>
          <div className="flex flex-col md:flex-row items-center gap-3">
            <div className="flex justify-center items-center h-[150px] w-[200px] border border-[#E3F1FF] bg-[#F5FAFF] rounded-lg">
              <Image
                src={enterprise}
                height={123}
                width={79}
                className="h-[129px] w-[80px]"
                alt="ex-enterprise"
              />
            </div>
            <Box
              className="w-full h-[150px] border border-dashed border-[#DEDDFF] rounded-lg flex justify-center items-center cursor-pointer hover:border-primary"
              onClick={() => handleUploadClick(2)}
              data-testid="upload-enterprise-file-button"
            >
              <input
                ref={enterpriseInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,.pdf"
                multiple
                style={{ display: "none" }}
                onChange={(e) => handleFileChange(e, 2)}
              />
              <div className="text-center">
                <div className="p-3 bg-[#F5F5F5] rounded-lg items-center inline-block mb-2">
                  <VerticalAlignTopRounded className="!text-[#616161]" />
                </div>
                <p className="font-medium">{t("register.step1.upload_file")}</p>
                <p className="text-xs sm:text-sm text-[#BDBDBD]">
                  {t("register.step1.supported_files")}
                </p>
              </div>
            </Box>
          </div>
          {form_1.enterpriseFiles?.map((item, idx) => (
            <div key={item.url} className="mt-4">
              <CardListFile
                fileType={1}
                fileName={item?.file?.name}
                fileSize={item.file?.size}
                openFile={() => {
                  setImageUrl(item?.url);
                  setShowImageFull(true);
                }}
                deleteFile={() => delImage(idx, 2)}
              />
            </div>
          ))}
          {form_1.enterpriseFilesPdf?.map((item, idx) => (
            <div key={item.url}>
              <CardListFile
                fileType={2}
                fileName={item?.file?.name}
                fileSize={item.file?.size}
                openFile={() => {
                  openPDF(item);
                }}
                deleteFile={() => {
                  delPdf(idx, 2);
                }}
              />
            </div>
          ))}
        </div>
      </div>
      {/* info user */}
      <div className="p-4 lg:p-6 my-4 rounded-[12px] bg-white shadow-register">
        <h4 className="text-xl font-bold mb-1">
          {t("register.step1.personal_info")}
        </h4>
        <h5 className="text-md font-bold mb-1">
          {t("register.step1.owner_info")}
        </h5>
        <p className="text-[#171717] text-sm mb-1">
          {t("register.step1.personal_info_desc")}
        </p>
        <div className="border border-[#DEDDFF] rounded-[12px] p-3 md:p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 gap-y-3">
            {/* full name laos */}
            <div>
              <Controller
                name="name"
                control={control}
                render={({ field, fieldState }) => (
                  <InputTextfield
                    required
                    disabled={loading}
                    label={t("register.step1.name_label")}
                    placeholder={t("register.step1.name_placeholder")}
                    value={field.value}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    data-testid="name_lao_input"
                  />
                )}
              />
            </div>
            <div>
              <Controller
                name="last_name"
                control={control}
                render={({ field, fieldState }) => (
                  <InputTextfield
                    disabled={loading}
                    label={t("register.step1.surname_label")}
                    required
                    placeholder={t("register.step1.surname_placeholder")}
                    value={field.value}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    data-testid="last_name_lao_input"
                  />
                )}
              />
            </div>
            {/* contact */}
            <div>
              <div className="grid grid-cols-12 gap-2">
                <p className="col-span-12 text-sm">
                  {t("register.step1.contact_phone_label")}{" "}
                  <span className="text-red-500">*</span>
                </p>
                <div className="col-span-3">
                  <Controller
                    name="code_phone_contact"
                    control={control}
                    render={({ field, fieldState }) => (
                      <InputAutocomplete
                        disabled={loading}
                        items={code_country.Country}
                        value={field.value}
                        onChange={field.onChange}
                        item_text="phoneCode"
                        item_value="phoneCode"
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message}
                        data-testid="code_phone_contact_autocomplete"
                      />
                    )}
                  />
                </div>
                <div className="col-span-9">
                  <Controller
                    name="phone_contact"
                    control={control}
                    render={({ field, fieldState }) => (
                      <InputTextfield
                        disabled={loading}
                        required
                        placeholder={t(
                          "register.step1.contact_phone_placeholder",
                        )}
                        value={field.value}
                        onChange={field.onChange}
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message}
                        data-testid="phone_contact_input"
                      />
                    )}
                  />
                </div>
              </div>
            </div>
            <div>
              <Controller
                name="address"
                control={control}
                render={({ field, fieldState }) => (
                  <InputTextfield
                    label={t("register.step1.address_label")}
                    required
                    disabled={loading}
                    placeholder={t("register.step1.address_placeholder")}
                    value={field.value}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    data-testid="address_input"
                  />
                )}
              />
            </div>
          </div>
        </div>
        <div className="mt-6">
          <h4 className="text-md font-bold mb-1">
            {t("register.step1.id_doc_label")}{" "}
            <span className="text-red-500">*</span>
          </h4>
          <p className="text-[#171717] text-sm mb-1">
            {t("register.step1.id_doc_desc")}
          </p>
          <Controller
            name="type_info"
            control={control}
            render={({ field, fieldState }) => (
              <div className="mt-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {list_typeInfo.map((item, index) => (
                    <Box
                      className={`!rounded-[12px]!border !border-[#BDBDBD] !p-3 !cursor-pointer rounded-lg ${
                        field.value === index + 1
                          ? "!border-primary !bg-[#4F46E50D]"
                          : "hover:!border-primary"
                      } ${fieldState.error ? "!border-red-500" : ""}`}
                      key={item.title}
                      onClick={() => field.onChange(index + 1)}
                    >
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-3">
                          <div
                            className={`content-center rounded-lg p-2 ${
                              field.value === index + 1
                                ? "bg-[#4F46E526] text-primary"
                                : "bg-[#1717170D] text-[#17171780]"
                            }`}
                          >
                            {item.icon}
                          </div>
                          <div>
                            <h4 className="text-lg font-bold">{item.title}</h4>
                            <p className="text-md">{item.description}</p>
                          </div>
                        </div>
                        {field.value === index + 1 ? (
                          <RadioButtonChecked className="!text-[30px] text-primary" />
                        ) : (
                          <RadioButtonUnchecked className="!text-[30px] text-[#17171780]" />
                        )}
                      </div>
                    </Box>
                  ))}
                </div>
                {fieldState.error && (
                  <p className="text-red-500 text-sm mt-2">
                    {fieldState.error.message}
                  </p>
                )}
              </div>
            )}
          />

          {/* <div className="mt-6 grid grid-cols-1 md:grid-cols-2">
            <div className="flex gap-6 items-center">
              <h4 className="text-md font-bold">
                {t("register.step1.digital_id")}
              </h4>
              <FormControlLabel
                control={
                  <IOSSwitch
                    checked={isCardDialogOpen}
                    onChange={handleChange}
                  />
                }
                label=""
              />
            </div>
          </div> */}

          <div className="p-3 md:p-6 border border-[#DEDDFF] rounded-[12px] mt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 gap-y-3">
              <div>
                <Controller
                  name={typeInfo === 1 ? "card_no" : "passport_no"}
                  control={control}
                  render={({ field, fieldState }) => (
                    <InputTextfield
                      label={
                        typeInfo === 1
                          ? t("register.step1.id_card_no_label")
                          : t("register.step1.passport_no_label")
                      }
                      required
                      disabled={loading}
                      placeholder={
                        typeInfo === 1
                          ? t("register.step1.id_card_no_placeholder")
                          : t("register.step1.passport_no_placeholder")
                      }
                      value={field.value}
                      onChange={field.onChange}
                      error={!!fieldState.error}
                      helperText={fieldState.error?.message}
                      data-testid="idInfoinput"
                    />
                  )}
                />
              </div>
              {typeInfo === 2 && (
                <>
                  <div></div>
                  <div>
                    <Controller
                      name="passport_startDate"
                      control={control}
                      render={({ field, fieldState }) => (
                        <Datepicker
                          label={t("register.step1.issued_date_label")}
                          required
                          value={field.value}
                          onChange={field.onChange}
                          error={!!fieldState.error}
                          helperText={fieldState.error?.message}
                          data-testid="passport_start_date_picker"
                        />
                      )}
                    />
                  </div>
                </>
              )}
              <div>
                <Controller
                  name={typeInfo === 1 ? "card_expired" : "passport_expired"}
                  control={control}
                  render={({ field, fieldState }) => (
                    <Datepicker
                      label={t("register.step1.expired_date_label")}
                      required
                      value={field.value}
                      onChange={field.onChange}
                      error={!!fieldState.error}
                      helperText={fieldState.error?.message}
                      data-testid="id_expired_date_picker"
                    />
                  )}
                />
              </div>
            </div>
            {/* upload info */}

            <p className="mt-4 mb-1 text-sm">
              {typeInfo == 1
                ? t("register.step1.id_card_file_label")
                : t("register.step1.passport_file_label")}{" "}
              <span className="text-red-500">*</span>
            </p>
            <div className="flex flex-col md:flex-row items-center gap-3">
              <div className="flex justify-center items-center h-[150px] w-[200px] border border-[#E3F1FF] bg-[#F5FAFF] rounded-lg">
                <Image
                  src={typeInfo === 1 ? exCard : exPassprot}
                  height={123}
                  width={79}
                  className={`${typeInfo === 1 ? "h-[64px]" : "h-[120px]"} w-auto max-w-[120px]`}
                  alt="ex-enterprise"
                />
              </div>
              <Box
                className="w-full h-[150px] border border-dashed border-[#DEDDFF] rounded-lg flex justify-center items-center cursor-pointer hover:border-primary"
                onClick={() => handleUploadClick(3)}
                data-testid="upload-id-file-button-info"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,.pdf"
                  multiple
                  style={{ display: "none" }}
                  onChange={(e) => handleFileChange(e, 3)}
                />
                <div className="text-center">
                  <div className="p-3 bg-[#F5F5F5] rounded-lg items-center inline-block mb-2">
                    <VerticalAlignTopRounded className="!text-[#616161]" />
                  </div>
                  <p className="font-medium">
                    {t("register.step1.upload_file")}
                  </p>
                  <p className="text-xs sm:text-sm text-[#BDBDBD]">
                    {t("register.step1.supported_files")}
                  </p>
                </div>
              </Box>
            </div>
            {form_1.imageFiles?.map((item, idx) => (
              <div key={item.url} className="mt-4">
                <CardListFile
                  fileType={1}
                  fileName={item?.file?.name}
                  fileSize={item.file?.size}
                  openFile={() => {
                    setImageUrl(item?.url);
                    setShowImageFull(true);
                  }}
                  deleteFile={() => delImage(idx, 3)}
                />
              </div>
            ))}
            {form_1.pdfFiles?.map((item, idx) => (
              <div key={item.url}>
                <CardListFile
                  fileType={2}
                  fileName={item?.file?.name}
                  fileSize={item.file?.size}
                  openFile={() => {
                    openPDF(item);
                  }}
                  deleteFile={() => {
                    delPdf(idx, 3);
                  }}
                />
              </div>
            ))}

            {/* upload image */}

            <p className="mt-4 text-sm">
              {t("register.step1.id_verify_image_label")}{" "}
              <span className="text-red-500">*</span>
            </p>
            <div className="p-3 border-2 my-3 border-[#DEDDFF] rounded-[12px] bg-[#F1F0FF] text-[#616161] flex items-center gap-2">
              <ErrorOutlineOutlined className="text-primary" />
              <p className="text-xs mf:text-sm">
                {typeInfo === 1
                  ? t("register.step1.id_verify_image_desc_card")
                  : t("register.step1.id_verify_image_desc_passport")}
              </p>
            </div>
            <div className="flex flex-col md:flex-row items-center gap-3">
              <div className="flex justify-center items-center h-[150px] w-[200px] border border-[#E3F1FF] bg-[#F5FAFF] rounded-lg">
                <Image
                  src={typeInfo === 1 ? exImageCard : exImagePassport}
                  height={132}
                  width={132}
                  className="h-[132px] w-[132px]"
                  alt="ex-image"
                />
              </div>
              <Box
                className="w-full h-[150px] border border-dashed border-[#DEDDFF] rounded-lg flex justify-center items-center cursor-pointer hover:border-primary"
                onClick={() => handleUploadClick(4)}
                data-testid="upload-user-image-file-button-userinfo"
              >
                <input
                  ref={userInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,.pdf"
                  multiple
                  style={{ display: "none" }}
                  onChange={(e) => handleFileChange(e, 4)}
                />
                <div className="text-center">
                  <div className="p-3 bg-[#F5F5F5] rounded-lg items-center inline-block mb-2">
                    <VerticalAlignTopRounded className="!text-[#616161]" />
                  </div>
                  <p className="font-medium">
                    {t("register.step1.upload_file")}
                  </p>
                  <p className="text-xs sm:text-sm text-[#BDBDBD]">
                    {t("register.step1.supported_files")}
                  </p>
                </div>
              </Box>
            </div>
            {form_1.userImageFiles?.map((item, idx) => (
              <div key={item.url} className="mt-4">
                <CardListFile
                  fileType={1}
                  fileName={item?.file?.name}
                  fileSize={item.file?.size}
                  openFile={() => {
                    setImageUrl(item?.url);
                    setShowImageFull(true);
                  }}
                  deleteFile={() => delImage(idx, 4)}
                />
              </div>
            ))}
            {form_1.userPdfFiles?.map((item, idx) => (
              <div key={item.url}>
                <CardListFile
                  fileType={2}
                  fileName={item?.file?.name}
                  fileSize={item.file?.size}
                  openFile={() => {
                    openPDF(item);
                  }}
                  deleteFile={() => {
                    delPdf(idx, 4);
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex justify-between items-center mt-10 mb-20">
        <Button
          variant="outlined"
          disableElevation
          size="small"
          aria-label="close"
          data-testid="close-step"
          disabled={loading}
          className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
          startIcon={<WestOutlined />}
          onClick={onCloseStep}
        >
          {t("register.step1.cancel_btn")}
        </Button>
        <Button
          variant="contained"
          color="primary"
          disableElevation
          size="small"
          aria-label="next-step"
          data-testid="next-step"
          onClick={handleSubmit(onNextStep)}
          disabled={loading || !companyInfo}
          className="!rounded-[12px]"
          endIcon={<EastOutlined />}
        >
          {t("register.step1.continue_btn")}
        </Button>
      </div>

      {/* Image Preview Dialog */}
      <Dialog
        open={showImageFull}
        onClose={() => setShowImageFull(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogContent className="!p-0 relative">
          <IconButton
            className="!absolute top-2 right-2 !bg-white !bg-opacity-80 hover:!bg-opacity-100"
            onClick={() => setShowImageFull(false)}
            size="small"
          >
            <Close />
          </IconButton>
          {imageUrl && (
            <Image
              src={imageUrl}
              alt="Preview"
              width={800}
              height={600}
              className="w-full h-auto max-h-[90vh] object-contain"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* PDF Preview Dialog */}
      <Dialog
        open={showPdfDialog}
        onClose={() => setShowPdfDialog(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogContent className="!p-0 relative h-[80vh]">
          <IconButton
            className="!absolute top-2 right-2 !bg-white !bg-opacity-80 hover:!bg-opacity-100 !z-10"
            onClick={() => setShowPdfDialog(false)}
            size="small"
          >
            <Close />
          </IconButton>
          {pdfUrl && (
            <iframe
              src={pdfUrl}
              width="100%"
              height="100%"
              style={{ border: "none" }}
              title="PDF Preview"
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

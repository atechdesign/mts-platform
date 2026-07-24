"use client";
import { useRegister } from "@/features/register/hooks/useRegister";
import { useEffect } from "react";
import ImageUser from "@/assets/icons/register/image-user.svg";
import Image from "next/image";
import { Controller } from "react-hook-form";
import InputTextfield from "@/shared/components/global/InputTextfield";
import {
  CloseOutlined,
  ControlPointOutlined,
  EastOutlined,
  WestOutlined,
} from "@mui/icons-material";
import { Box, Button } from "@mui/material";
import InputAutocomplete from "@/shared/components/global/InputAutocomplete";
import code_country from "@/shared/constants/code_country.json";
import CardAssistant from "./CardAssistant";
import { useTranslation } from "react-i18next";

export default function Step3() {
  const { t } = useTranslation();
  const {
    controlStep3,
    userSignin,
    loading,
    userImageInputRef,
    userProfile,
    handleUserImageClick,
    handleUserImageChange,
    nextStep,
    // step 3 add assistant
    controlAssistant,
    handleSubmitAssistant,
    resetStepAssistant,
    onAddAssistant,
    listAssistant,
    onDeleteAssistant,
    dialogAssistant,
    setDialogAssistant,
    assistantImageInputRef,
    handleAssistantImageClick,
    handleAssistantImageChange,
    fileImage,
    setFileImage,
    // edit assistant
    editAssistantIndex,
    setEditAssistantIndex,
    onEditAssistant,
    onUpdateAssistant,
    defaultValuesAssistant,
    getDataSummit,
    // step 3 summit
    handleSubmitStep3,
    summitRegister,
  } = useRegister();
  const iseDitAssistantIndex = (isAss: number | null) => {
    if (isAss !== null) return true;
    return false;
  };
  useEffect(() => {
    getDataSummit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section>
      <div className="p-4 md:p-6 rounded-[12px] bg-white shadow-register">
        <h4 className="text-md md:text-xl font-bold mb-3">
          {t("register.step3.user_system_info_title")}{" "}
          <span className="text-red-500">*</span>
        </h4>

        <div className="border border-[#DEDDFF] p-4 md:p-6 rounded-[12px]">
          <div className="flex justify-center md:justify-start">
            <Box
              onClick={handleUserImageClick}
              data-testid="upload-user-image-file-button"
              className="cursor-pointer border border-dashed border-[#DEDDFF] hover:border-blue-400 bg-[#f8faff] text-center p-4 rounded-lg mx-auto md:mx-0"
            >
              {userProfile ? (
                <Image
                  src={userProfile?.url || ""}
                  height={24}
                  width={24}
                  alt="image user"
                  className="mx-auto h-20 w-20 rounded-lg object-cover"
                />
              ) : (
                <>
                  <div className="mx-auto p-2 inline-block bg-[#F5F5F5] rounded-lg">
                    <Image
                      src={ImageUser}
                      height={24}
                      width={24}
                      alt="image user"
                      className="mx-auto h-6 w-6"
                    />
                  </div>
                  <h5 className="text-md">
                    {t("register.step3.upload_image")}
                  </h5>
                </>
              )}
              <input
                ref={userImageInputRef}
                type="file"
                accept="image/png, image/jpg, image/jpeg"
                className="hidden"
                onChange={handleUserImageChange}
                data-testid="upload-user-image-file-input"
              />
            </Box>
          </div>

          {/* form */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 gap-y-3 mt-3">
            {/* name */}
            <div>
              <Controller
                name="name"
                control={controlStep3}
                defaultValue={userSignin.name}
                render={({ field, fieldState }) => (
                  <InputTextfield
                    disabled={loading}
                    label={t("register.step3.name_label")}
                    placeholder={t("register.step3.name_placeholder")}
                    required
                    value={field.value}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    data-testid="input_name_step3"
                  />
                )}
              />
            </div>
            {/* last name */}
            <div>
              <Controller
                name="lastName"
                control={controlStep3}
                defaultValue={userSignin.lastName}
                render={({ field, fieldState }) => (
                  <InputTextfield
                    disabled={loading}
                    label={t("register.step3.lastname_label")}
                    placeholder={t("register.step3.lastname_placeholder")}
                    required
                    value={field.value}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    data-testid="input_lastname_step3"
                  />
                )}
              />
            </div>
            {/* position */}
            <div className="md:col-span-2">
              <Controller
                name="position"
                control={controlStep3}
                defaultValue={userSignin.position}
                render={({ field, fieldState }) => (
                  <InputTextfield
                    disabled={loading}
                    label={t("register.step3.position_label")}
                    placeholder={t("register.step3.position_placeholder")}
                    required
                    value={field.value}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    data-testid="input_position_step3"
                  />
                )}
              />
            </div>
            {/* email */}
            <div>
              <Controller
                name="email"
                control={controlStep3}
                defaultValue={userSignin.email}
                render={({ field, fieldState }) => (
                  <InputTextfield
                    disabled={loading}
                    label={t("register.step3.email_label")}
                    placeholder={t("register.step3.email_placeholder")}
                    required
                    value={field.value}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    data-testid="input_email_step3"
                  />
                )}
              />
              <p className="text-primary text-xs md:text-sm mt-2">
                {t("register.step3.email_note")}
              </p>
            </div>
            {/* password */}
            <div>
              <Controller
                name="password"
                control={controlStep3}
                defaultValue={userSignin.password}
                render={({ field, fieldState }) => (
                  <InputTextfield
                    disabled={loading}
                    label={t("register.step3.password_label")}
                    placeholder={t("register.step3.password_placeholder")}
                    type="password"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    data-testid="input_password_step3"
                  />
                )}
              />
              <ul className="text-primary text-xs md:text-sm mt-2 list-disc ml-4">
                <li>{t("register.step3.password_rule1")}</li>
                {/* <li>{t("register.step3.password_rule2")}</li> */}
                {/* <li>{t("register.step3.password_rule3")}</li> */}
              </ul>
            </div>
          </div>
        </div>
      </div>
      <div className="p-4 md:p-6 rounded-[12px] bg-white shadow-register mt-6">
        <div className="flex justify-between items-center">
          <div>
            <h4 className="text-md md:text-xl font-bold">
              {t("register.step3.assistant_info_title")}{" "}
              <span className="text-red-500">*</span>
            </h4>
            <p className="text-xs md:text-sm mt-1">
              {t("register.step3.assistant_info_desc")}
            </p>
          </div>
          <Button
            disabled={loading || listAssistant?.length >= 2}
            onClick={() => {
              resetStepAssistant(defaultValuesAssistant);
              setDialogAssistant(true);
            }}
            variant="outlined"
            color="primary"
            disableElevation
            className="!rounded-[12px] !text-sm md:!text-lg"
            startIcon={<ControlPointOutlined />}
            data-testid="button_add_user_helper"
          >
            {t("register.step3.add_assistant_btn")}
          </Button>
        </div>

        {/* list assistant */}
        {!listAssistant?.length && (
          <p className="text-center mt-4">
            {t("register.step3.no_assistants")}
          </p>
        )}
        {listAssistant?.length > 0 && (
          <>
            {listAssistant?.map((assistant, index) => (
              <div
                key={assistant.name}
                className="p-4 md:p-6 border border-[#DEDDFF] rounded-lg mt-3"
              >
                <CardAssistant
                  assistant={assistant}
                  index={index + 1}
                  onEdit={() => onEditAssistant(index)}
                  onDelete={() => onDeleteAssistant(index)}
                />
              </div>
            ))}
          </>
        )}
      </div>

      {/* dialog for adding assistant (with transition) */}
      <div
        // overlay - always in DOM to allow transition on mount/unmount
        className={`fixed inset-0 z-[9999] flex justify-center items-center transition-opacity duration-300 ease-out
    ${
      dialogAssistant
        ? "opacity-100 pointer-events-auto"
        : "opacity-0 pointer-events-none"
    }`}
        aria-hidden={!dialogAssistant}
      >
        {/* backdrop */}
        <div
          className={`absolute inset-0 bg-black transition-opacity duration-300 ease-out
      ${dialogAssistant ? "bg-opacity-30" : "bg-opacity-0"}`}
          aria-hidden="true"
        />

        {/* modal container */}
        <dialog
          open={dialogAssistant}
          className={`relative w-full max-w-[800px] mx-4 transform transition-all duration-300 ease-out motion-reduce:transition-none bg-white rounded-lg p-6 shadow
      ${
        dialogAssistant
          ? "opacity-100 translate-y-0 scale-100"
          : "opacity-0 translate-y-4 scale-95"
      }`}
        >
          <div className="flex justify-between items-center mb-4">
            <h4 className="text-md md:text-[24px] font-bold">
              {t("register.step3.add_assistant_dialog_title")}
            </h4>
            <button
              onClick={() => setDialogAssistant(false)}
              className="text-red-500 hover:text-red-700 border border-[#FFECEC] rounded-[12px] p-2 hover:bg-[#FFF5F5]"
              aria-label="close add assistant dialog"
              data-testid="close_add_assistant_dialog"
            >
              <CloseOutlined />
            </button>
          </div>

          <form
            onSubmit={handleSubmitAssistant(onAddAssistant)}
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {/* profile image */}
            <div className="flex justify-center md:justify-start md:col-span-2">
              <Box
                onClick={handleAssistantImageClick}
                data-testid="upload-assistant-image-file-button"
                className="cursor-pointer border border-dashed border-[#DEDDFF] hover:border-blue-400 bg-[#f8faff] text-center p-4 rounded-lg mx-auto md:mx-0"
              >
                {fileImage ? (
                  <Image
                    src={fileImage?.url || ""}
                    height={24}
                    width={24}
                    alt="image user"
                    className="mx-auto h-20 w-full max-w-[200px] rounded-lg object-cover"
                  />
                ) : (
                  <>
                    <div className="mx-auto p-2 inline-block bg-[#F5F5F5] rounded-lg">
                      <Image
                        src={ImageUser}
                        height={24}
                        width={24}
                        alt="image user"
                        className="mx-auto h-6 w-6"
                      />
                    </div>
                    <h5 className="text-md">
                      {t("register.step3.upload_image")}
                    </h5>
                  </>
                )}
                <input
                  ref={assistantImageInputRef}
                  type="file"
                  accept="image/png, image/jpg, image/jpeg"
                  className="hidden"
                  onChange={handleAssistantImageChange}
                  data-testid="upload-assistant-image-file-input"
                />
              </Box>
            </div>
            {/* name */}
            <Controller
              name="name"
              control={controlAssistant}
              render={({ field, fieldState }) => (
                <InputTextfield
                  disabled={loading}
                  label={t("register.step3.name_label")}
                  placeholder={t("register.step3.name_placeholder")}
                  required
                  value={field.value}
                  onChange={field.onChange}
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                  data-testid="input_name_assistant"
                />
              )}
            />
            {/* last name */}
            <Controller
              name="lastName"
              control={controlAssistant}
              render={({ field, fieldState }) => (
                <InputTextfield
                  disabled={loading}
                  label={t("register.step3.lastname_label")}
                  placeholder={t("register.step3.lastname_placeholder")}
                  required
                  value={field.value}
                  onChange={field.onChange}
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                  data-testid="input_lastname_assistant"
                />
              )}
            />
            {/* position */}
            <div className="md:col-span-2">
              <Controller
                name="position"
                control={controlAssistant}
                render={({ field, fieldState }) => (
                  <InputTextfield
                    disabled={loading}
                    label={t("register.step3.position_label")}
                    placeholder={t("register.step3.position_placeholder")}
                    required
                    value={field.value}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    data-testid="input_position_assistant"
                  />
                )}
              />
            </div>
            {/* email */}
            <Controller
              name="email"
              control={controlAssistant}
              render={({ field, fieldState }) => (
                <InputTextfield
                  disabled={loading}
                  label={t("register.step3.email_label")}
                  placeholder={t("register.step3.email_placeholder")}
                  required
                  value={field.value}
                  onChange={field.onChange}
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                  data-testid="input_email_assistant"
                />
              )}
            />
            {/* phone */}
            <div>
              <div className="grid grid-cols-12 gap-2">
                <p className="col-span-12 text-sm">
                  {t("register.step3.phone_label")}
                  <span className="text-red-500">*</span>
                </p>
                <div className="col-span-5">
                  <Controller
                    name="code_phone"
                    control={controlAssistant}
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
                        data-testid="input_code_phone_assistant"
                      />
                    )}
                  />
                </div>
                <div className="col-span-7">
                  <Controller
                    name="phone"
                    control={controlAssistant}
                    render={({ field, fieldState }) => (
                      <InputTextfield
                        disabled={loading}
                        required
                        placeholder={t("register.step3.phone_placeholder")}
                        value={field.value}
                        onChange={field.onChange}
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message}
                        data-testid="input_phone_assistant"
                      />
                    )}
                  />
                </div>
              </div>
            </div>
            {/* action */}
            <div className="md:col-span-2">
              <div className="flex justify-center md:justify-end space-x-4 mt-4">
                <Button
                  variant="outlined"
                  disableElevation
                  size="small"
                  className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF] !w-full !h-10 !max-w-[150px]"
                  onClick={() => {
                    setFileImage(null);
                    setDialogAssistant(false);
                    resetStepAssistant();
                  }}
                  disabled={loading}
                  data-testid="cancel_add_assistant"
                >
                  {t("register.step3.cancel_btn")}
                </Button>
                <Button
                  variant="contained"
                  color="primary"
                  disableElevation
                  size="small"
                  className="!rounded-[12px] !w-full !max-w-[150px] !h-10"
                  type="submit"
                  disabled={loading}
                  data-testid="submit_add_assistant"
                >
                  {t("register.step3.add_btn")}
                </Button>
              </div>
            </div>
          </form>
        </dialog>
      </div>

      {/* dialog for editing assistant */}
      <div
        // overlay - always in DOM to allow transition on mount/unmount
        className={`fixed inset-0 z-[9999] flex justify-center items-center transition-opacity duration-300 ease-out
    ${
      iseDitAssistantIndex(editAssistantIndex)
        ? "opacity-100 pointer-events-auto"
        : "opacity-0 pointer-events-none"
    }`}
        aria-hidden={editAssistantIndex === null}
      >
        {/* backdrop */}
        <div
          className={`absolute inset-0 bg-black transition-opacity duration-300 ease-out
      ${
        iseDitAssistantIndex(editAssistantIndex)
          ? "bg-opacity-30"
          : "bg-opacity-0"
      }`}
          aria-hidden="true"
        />

        {/* modal container */}
        <dialog
          open={editAssistantIndex !== null}
          className={`relative w-full max-w-[800px] mx-4 transform transition-all duration-300 ease-out motion-reduce:transition-none bg-white rounded-lg p-6 shadow
      ${
        iseDitAssistantIndex(editAssistantIndex)
          ? "opacity-100 translate-y-0 scale-100"
          : "opacity-0 translate-y-4 scale-95"
      }`}
        >
          <div className="flex justify-between items-center mb-4">
            <h4 className="text-md md:text-[24px] font-bold">
              {t("register.step3.edit_assistant_dialog_title")}
            </h4>
            <button
              onClick={() => {
                setFileImage(null);
                setEditAssistantIndex(null);
                resetStepAssistant();
                setDialogAssistant(false);
              }}
              className="text-red-500 hover:text-red-700 border border-[#FFECEC] rounded-[12px] p-2 hover:bg-[#FFF5F5]"
              aria-label="close edit assistant dialog"
              data-testid="close_edit_assistant_dialog"
            >
              <CloseOutlined />
            </button>
          </div>

          <form
            onSubmit={handleSubmitAssistant(onUpdateAssistant)}
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
            data-testid="form_edit_assistant"
          >
            {/* profile image */}
            <div className="flex justify-center md:justify-start md:col-span-2">
              <Box
                onClick={handleAssistantImageClick}
                className="cursor-pointer border border-dashed border-[#DEDDFF] hover:border-blue-400 bg-[#f8faff] text-center p-4 rounded-lg mx-auto md:mx-0"
                data-testid="upload-assistant-image-file-button-edit"
              >
                {fileImage ? (
                  <Image
                    src={fileImage?.url || ""}
                    height={24}
                    width={24}
                    alt="image user"
                    className="mx-auto h-20 w-full max-w-[200px] rounded-lg object-cover"
                  />
                ) : (
                  <>
                    <div className="mx-auto p-2 inline-block bg-[#F5F5F5] rounded-lg">
                      <Image
                        src={ImageUser}
                        height={24}
                        width={24}
                        alt="image user"
                      />
                    </div>
                    <h5 className="text-md">
                      {t("register.step3.upload_image")}
                    </h5>
                  </>
                )}
                <input
                  ref={assistantImageInputRef}
                  type="file"
                  accept="image/png, image/jpg, image/jpeg"
                  className="hidden"
                  onChange={handleAssistantImageChange}
                  data-testid="upload-assistant-image-file-input-edit"
                />
              </Box>
            </div>
            {/* name */}
            <Controller
              name="name"
              control={controlAssistant}
              render={({ field, fieldState }) => (
                <InputTextfield
                  disabled={loading}
                  label={t("register.step3.name_label")}
                  placeholder={t("register.step3.name_placeholder")}
                  required
                  value={field.value}
                  onChange={field.onChange}
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                  data-testid="input_name_assistant"
                />
              )}
            />
            {/* last name */}
            <Controller
              name="lastName"
              control={controlAssistant}
              render={({ field, fieldState }) => (
                <InputTextfield
                  disabled={loading}
                  label={t("register.step3.lastname_label")}
                  placeholder={t("register.step3.lastname_placeholder")}
                  required
                  value={field.value}
                  onChange={field.onChange}
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                  data-testid="input_lastname_assistant"
                />
              )}
            />
            {/* position */}
            <div className="md:col-span-2">
              <Controller
                name="position"
                control={controlAssistant}
                render={({ field, fieldState }) => (
                  <InputTextfield
                    disabled={loading}
                    label={t("register.step3.position_label")}
                    placeholder={t("register.step3.position_placeholder")}
                    required
                    value={field.value}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                    data-testid="input_position_assistant"
                  />
                )}
              />
            </div>
            {/* email */}
            <Controller
              name="email"
              control={controlAssistant}
              render={({ field, fieldState }) => (
                <InputTextfield
                  disabled={loading}
                  label={t("register.step3.email_label")}
                  placeholder={t("register.step3.email_placeholder")}
                  required
                  value={field.value}
                  onChange={field.onChange}
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                  data-testid="input_email_assistant"
                />
              )}
            />
            {/* phone */}
            <div>
              <div className="grid grid-cols-12 gap-2">
                <p className="col-span-12 text-sm">
                  {t("register.step3.phone_label")}
                  <span className="text-red-500">*</span>
                </p>
                <div className="col-span-5">
                  <Controller
                    name="code_phone"
                    control={controlAssistant}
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
                        data-testid="input_code_phone_assistant"
                      />
                    )}
                  />
                </div>
                <div className="col-span-7">
                  <Controller
                    name="phone"
                    control={controlAssistant}
                    render={({ field, fieldState }) => (
                      <InputTextfield
                        disabled={loading}
                        required
                        placeholder={t("register.step3.phone_placeholder")}
                        value={field.value}
                        onChange={field.onChange}
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message}
                        data-testid="input_phone_assistant"
                      />
                    )}
                  />
                </div>
              </div>
            </div>
            {/* action */}
            <div className="md:col-span-2">
              <div className="flex justify-center md:justify-end space-x-4 mt-4">
                <Button
                  variant="outlined"
                  disableElevation
                  size="small"
                  className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF] !w-full !h-10 !max-w-[150px]"
                  onClick={() => {
                    setFileImage(null);
                    setEditAssistantIndex(null);
                    resetStepAssistant();
                    setDialogAssistant(false);
                  }}
                  disabled={loading}
                  data-testid="cancel_edit_assistant"
                >
                  {t("register.step3.cancel_btn")}
                </Button>
                <Button
                  variant="contained"
                  color="primary"
                  disableElevation
                  size="small"
                  className="!rounded-[12px] !w-full !max-w-[150px] !h-10"
                  type="submit"
                  disabled={loading}
                  data-testid="submit_edit_assistant"
                >
                  {t("register.step3.edit_btn")}
                </Button>
              </div>
            </div>
          </form>
        </dialog>
      </div>

      {/* action buttons */}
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
          onClick={() => nextStep(1)}
        >
          {t("register.step3.cancel_btn")}
        </Button>
        <Button
          onClick={handleSubmitStep3(summitRegister)}
          variant="contained"
          color="primary"
          disableElevation
          size="small"
          aria-label="next-step"
          data-testid="next-step"
          className="!rounded-[12px]"
          endIcon={<EastOutlined />}
        >
          {loading
            ? t("register.step3.submitting")
            : t("register.step3.submit_registration_btn")}
        </Button>
      </div>
    </section>
  );
}

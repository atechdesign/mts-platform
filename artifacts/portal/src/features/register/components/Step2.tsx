"use client";
import { Box, Button, Card, CardContent, TextField } from "@mui/material";
import {
  PhoneAndroid,
  RadioButtonUncheckedOutlined,
  RadioButtonCheckedOutlined,
  EmailOutlined,
  EastOutlined,
  WestOutlined,
} from "@mui/icons-material";
import { useRegister } from "@/features/register/hooks/useRegister";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

export default function Step2() {
  const { t } = useTranslation();
  const {
    typeSend,
    setTypeSend,
    form_1,
    loading,
    sentOtp,
    inputOtp,
    timeOtp,
    isOtp,
    setTimeOtp,
    setSentOtp,
    onSentOTP,
    onConfirmOTP,
    inputRefs,
    handleOtpChange,
    handleKeyDown,
    handlePaste,
    nextStep,
    getCheckStep2,
    clearOtpTimer,
  } = useRegister();
  const setMessage = (type: number) => {
    if (type === 1) {
      return `${t("register.step2.to_phone")} ${form_1?.phone_contact}`;
    }
    return `${t("register.step2.to_email")} ${form_1?.email}`;
  };
  const isDisabled = () => {
    return inputOtp.includes(" ");
  };
  useEffect(() => {
    getCheckStep2();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section className="pb-[10rem]">
      <Card
        className="shadow-register !pt-0"
        sx={{
          borderRadius: "12px",
          minHeight: "440px",
          height: "100%",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          padding: 3,
        }}
      >
        <CardContent className="w-full">
          <div className="text-center">
            <PhoneAndroid
              color="primary"
              sx={{ fontSize: "80px", marginBottom: 3 }}
            />
            <h4
              className="font-bold text-xl sm:text-2xl mb-2"
              style={{ color: "#4b465c" }}
            >
              {t("register.step2.title_verification")}
            </h4>
            <p className="text-sm sm:text-base mb-6 text-[#616161]">
              {sentOtp
                ? `${t("register.step2.otp_sent_msg_part1")} ${setMessage(typeSend)}${t("register.step2.otp_sent_msg_part2")}`
                : t("register.step2.select_otp_method")}
            </p>
          </div>

          {!sentOtp && (
            <div className="w-full max-w-[500px] mx-auto">
              <Box
                onClick={() => setTypeSend(1)}
                data-testid="select-phone-send-otp"
                className={`p-3 cursor-pointer rounded-[12px] border flex justify-between items-center ${typeSend === 1 ? "border-primary bg-[#F1F0FF]" : "hover:bg-[#F1F0FF]"}`}
              >
                <div className="flex gap-3">
                  <PhoneAndroid />
                  <div>
                    <h5 className="text-[#202020] font-bold text-lg">
                      {t("register.step2.phone_number")}
                    </h5>
                    <p className="text-sm">
                      {t("register.step2.send_to_phone")} {form_1?.phone}
                    </p>
                  </div>
                </div>
                {typeSend === 1 ? (
                  <RadioButtonCheckedOutlined color="primary" />
                ) : (
                  <RadioButtonUncheckedOutlined />
                )}
              </Box>
              <Box
                onClick={() => setTypeSend(2)}
                data-testid="select-email-send-otp"
                className={`p-3 mt-3 cursor-pointer rounded-[12px] border flex justify-between items-center ${typeSend === 2 ? "border-primary bg-[#F1F0FF]" : "hover:bg-[#F1F0FF]"}`}
              >
                <div className="flex gap-3">
                  <EmailOutlined />
                  <div>
                    <h5 className="text-[#202020] font-bold text-lg">
                      {t("register.step2.email")}
                    </h5>
                    <p className="text-sm">
                      {t("register.step2.send_to_email")} {form_1?.email}
                    </p>
                  </div>
                </div>
                {typeSend === 2 ? (
                  <RadioButtonCheckedOutlined color="primary" />
                ) : (
                  <RadioButtonUncheckedOutlined />
                )}
              </Box>
            </div>
          )}

          <div className="mt-6">
            {/* sentOtp */}
            {sentOtp ? (
              <>
                <Box
                  display="flex"
                  justifyContent="center"
                  gap={1}
                  mb={3}
                  onPaste={handlePaste}
                >
                  {inputOtp.map((digit, index) => (
                    <TextField
                      color="primary"
                      key={digit + index}
                      inputRef={(el) => (inputRefs.current[index] = el)}
                      value={digit}
                      onChange={(e) => handleOtpChange(index, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(index, e)}
                      data-testid={`otp-input-${index}`}
                      inputProps={{
                        maxLength: 1,
                        style: {
                          textAlign: "center",
                          fontSize: "20px",
                          fontWeight: "bold",
                        },
                      }}
                      sx={{
                        width: "60px",
                        "& .MuiOutlinedInput-root": {
                          "&.Mui-focused fieldset": {
                            borderColor: "primary.main",
                            borderWidth: "2px",
                          },
                        },
                      }}
                      variant="outlined"
                      size="small"
                    />
                  ))}
                </Box>

                {timeOtp > 0 ? (
                  <p className="mt-4 text-center">
                    {t("register.step2.please_wait")} {timeOtp}{" "}
                    {t("register.step2.seconds_to_resend")}
                  </p>
                ) : (
                  <p className="mt-4 text-center">
                    {t("register.step2.did_not_receive")}{" "}
                    <button
                      onClick={onSentOTP}
                      type="button"
                      className="text-primary font-bold cursor-pointer underline"
                    >
                      {t("register.step2.resend_code")}
                    </button>
                  </p>
                )}
                <div className="flex flex-col items-center justify-center">
                  <Button
                    disabled={isDisabled() || loading}
                    onClick={onConfirmOTP}
                    variant="contained"
                    color="primary"
                    disableElevation
                    size="large"
                    className="!mt-10 w-full max-w-[500px] !rounded-lg"
                    data-testid="confirm-otp-button"
                  >
                    {loading
                      ? t("register.step2.verifying")
                      : t("register.step2.verify_otp")}
                  </Button>
                  <Button
                    onClick={() => {
                      setTimeOtp(0);
                      clearOtpTimer();
                      setSentOtp(false);
                    }}
                    disabled={loading}
                    variant="outlined"
                    className="w-full max-w-[500px] !rounded-lg !mt-3 !border-[#DEDDFF]"
                    data-testid="change-otp-method-button"
                  >
                    {t("register.step2.change_otp_method")}
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex justify-center">
                <Button
                  onClick={onSentOTP}
                  variant="contained"
                  color="primary"
                  disableElevation
                  size="large"
                  disabled={
                    loading ||
                    (!form_1?.phone && typeSend === 1) ||
                    (!form_1?.email && typeSend === 2)
                  }
                  className="!mt-4 w-full max-w-[500px] !rounded-lg"
                  data-testid="send-otp-button"
                >
                  {loading
                    ? t("register.step2.sending")
                    : t("register.step2.get_otp")}
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
      <div className="flex justify-between items-center mt-10 mb-20">
        <Button
          variant="outlined"
          disableElevation
          size="small"
          aria-label="close"
          disabled={loading}
          className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
          data-testid="close-step-button"
          startIcon={<WestOutlined />}
          onClick={() => nextStep(0)}
        >
          {t("register.step2.cancel")}
        </Button>
        <Button
          variant="contained"
          color="primary"
          disableElevation
          size="small"
          aria-label="next-step"
          data-testid="next-step"
          onClick={() => nextStep(2)}
          disabled={!isOtp || loading}
          className="!rounded-[12px]"
          endIcon={<EastOutlined />}
        >
          {t("register.step2.continue")}
        </Button>
      </div>
    </section>
  );
}

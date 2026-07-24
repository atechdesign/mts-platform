import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Step6FormInput } from "@/shared/types/companyVerify";
import { step6Schema, step6DefaultValues } from "../schemas/step6Schema";
import { useCompanyVerify } from "./useCompanyVerify";
import { useAppDispatch, useAppSelector, setDataStep6 } from "@/shared/store";
import { notification } from "@/shared/hooks/global";

export const useStep6Form = () => {
  const dispatch = useAppDispatch();
  const { dataStep6 } = useAppSelector((state) => state.companyVerify);
  const { nextStep } = useCompanyVerify();

  // Form setup
  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    reset,
  } = useForm<Step6FormInput>({
    resolver: yupResolver(step6Schema) as never,
    defaultValues: step6DefaultValues,
    mode: "onBlur",
  });

  // Watch values
  const hasInternet = watch("has_internet");
  const egateSystem = watch("egate_system");
  const cctvSystem = watch("cctv_system");
  const scaleSystem = watch("scale_system");

  // Get data from store
  const getDataStep6 = () => {
    if (dataStep6) {
      reset({ ...dataStep6 });
    }
  };

  // Toggle internet
  const handleInternetChange = (value: boolean) => {
    setValue("has_internet", value, { shouldValidate: true });
    if (!value) {
      setValue("internet_provider", null);
    }
  };

  // Toggle system
  const handleSystemChange = (
    systemKey: "egate_system" | "cctv_system" | "scale_system",
    value: boolean
  ) => {
    setValue(`${systemKey}.has_system`, value, { shouldValidate: true });
    if (!value) {
      setValue(`${systemKey}.quantity`, null);
      setValue(`${systemKey}.details`, null);
    }
  };

  // Form submit handler
  const onSubmit = (data: Step6FormInput) => {
    dispatch(setDataStep6(data));
    notification("success", "ບັນທຶກຂໍ້ມູນສຳເລັດ", null);
    nextStep(6);
  };

  return {
    getDataStep6,
    // Form
    control,
    handleSubmit,
    errors,
    onSubmit,
    // Watch values
    hasInternet,
    egateSystem,
    cctvSystem,
    scaleSystem,
    // Handlers
    handleInternetChange,
    handleSystemChange,
  };
};

import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { Step2FormData } from "@/features/companyVerify/schemas/step2Schema";
import {
  Step3FormInput,
  Step5FormInput,
  Step6FormInput,
  Step7FormInput,
} from "@/shared/types/companyVerify";
import { Step4FormInput } from "@/features/companyVerify/schemas/step4Schema";

interface CompanyVerifyState {
  verifyStep: number;
  selectType: number[];
  dataStep2: Step2FormData | null;
  dataStep3: Step3FormInput | null;
  dataStep4: Step4FormInput | null;
  dataStep5: Step5FormInput | null;
  dataStep6: Step6FormInput | null;
  dataStep7: Step7FormInput | null;
}

const initialState: CompanyVerifyState = {
  verifyStep: 0,
  selectType: [],
  dataStep2: null,
  dataStep3: null,
  dataStep4: null,
  dataStep5: null,
  dataStep6: null,
  dataStep7: null,
};

const companyVerifySlice = createSlice({
  name: "companyVerify",
  initialState,
  reducers: {
    setVerifyStep: (state, action: PayloadAction<number>) => {
      state.verifyStep = action.payload;
    },
    setSelectType: (state, action: PayloadAction<number[]>) => {
      state.selectType = action.payload;
    },
    setDataStep2: (state, action: PayloadAction<Step2FormData | null>) => {
      state.dataStep2 = action.payload;
    },
    setDataStep3: (state, action: PayloadAction<Step3FormInput | null>) => {
      state.dataStep3 = action.payload;
    },
    setDataStep4: (state, action: PayloadAction<Step4FormInput | null>) => {
      state.dataStep4 = action.payload;
    },
    setDataStep5: (state, action: PayloadAction<Step5FormInput | null>) => {
      state.dataStep5 = action.payload;
    },
    setDataStep6: (state, action: PayloadAction<Step6FormInput | null>) => {
      state.dataStep6 = action.payload;
    },
    setDataStep7: (state, action: PayloadAction<Step7FormInput | null>) => {
      state.dataStep7 = action.payload;
    },
  },
});

export const {
  setVerifyStep,
  setSelectType,
  setDataStep2,
  setDataStep3,
  setDataStep4,
  setDataStep5,
  setDataStep6,
  setDataStep7,
} = companyVerifySlice.actions;
export default companyVerifySlice.reducer;

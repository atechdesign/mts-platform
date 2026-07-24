import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { DataUser } from "../types";

interface GlobalState {
  policyAccepted: boolean;
  step: number;
  verifyStep: number;
  phone_reg: string | null;
  business_id: string | null;
  dataUser: DataUser | null;
}

const initialState: GlobalState = {
  policyAccepted: false,
  step: 0,
  verifyStep: 0,
  phone_reg: null,
  business_id: null,
  dataUser: null,
};

const globalSlice = createSlice({
  name: "global",
  initialState,
  reducers: {
    setPolicyAccepted: (state, action: PayloadAction<boolean>) => {
      state.policyAccepted = action.payload;
    },
    setStep: (state, action: PayloadAction<number>) => {
      state.step = action.payload;
    },
    setVerifyStep: (state, action: PayloadAction<number>) => {
      state.verifyStep = action.payload;
    },
    setPhoneReg: (state, action: PayloadAction<string | null>) => {
      state.phone_reg = action.payload;
    },
    setBusinessId: (state, action: PayloadAction<string | null>) => {
      state.business_id = action.payload;
    },
    setDataUser: (state, action: PayloadAction<DataUser | null>) => {
      state.dataUser = action.payload;
    },
  },
});

export const {
  setPolicyAccepted,
  setStep,
  setVerifyStep,
  setPhoneReg,
  setBusinessId,
  setDataUser,
} = globalSlice.actions;
export default globalSlice.reducer;

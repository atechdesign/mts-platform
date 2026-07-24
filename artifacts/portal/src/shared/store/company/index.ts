import { CompanyData } from "@/shared/types/compony";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

interface CompanyDataType {
  companyData: CompanyData | null;
}

const initialState: CompanyDataType = {
  companyData: null,
};

const companySlice = createSlice({
  name: "company",
  initialState,
  reducers: {
    setCompanyData: (state, action: PayloadAction<CompanyData | null>) => {
      state.companyData = action.payload;
    },
  },
});

export const { setCompanyData } = companySlice.actions;
export default companySlice.reducer;

import { ReportStep1FormData } from "@/features/report/reportCustom/schemas/reportStep1Schema";
import { ReportStep2FormData } from "@/features/report/reportCustom/schemas/reportStep2Schema";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { MineralData } from "@/features/report/reportCustom/types/mineralTypes";
import { SaleExportData } from "@/features/report/reportCustom/types/saleExportTypes";
import { BeneficiaryData } from "@/features/report/reportCustom/hook/useReportStep4Form";
import { PlanData } from "@/features/report/reportCustom/types/planTypes";
import { Step6FormSchemaData } from "@/features/report/reportCustom/schemas/step6FormSchema";
import { generateId } from "@/shared/utils/generateId";

interface CustomReportState {
  reportStep: number;
  reportStep1Data: ReportStep1FormData | null;
  // report step2
  reportStep2Data: ReportStep2FormData | null;
  mineralList: MineralData[];
  mineralProductionList: MineralData[];
  // report step3
  saleLocalList: MineralData[];
  saleExportList: SaleExportData[];
  // report step4
  reportStep4Data: BeneficiaryData[];
  // report step5
  reportStep5Data: PlanData[];
  // report step6
  reportStep6Data: Step6FormSchemaData | null;
}

const initialState: CustomReportState = {
  reportStep: 0,
  reportStep1Data: null,
  reportStep2Data: null,
  mineralList: [],
  mineralProductionList: [],
  saleLocalList: [],
  saleExportList: [],
  reportStep4Data: [
    {
      id: generateId(),
      receiver: "",
      obligations: [],
    },
  ],
  reportStep5Data: [],
  reportStep6Data: null,
};

const customReportSlice = createSlice({
  name: "customReport",
  initialState,
  reducers: {
    setReportStep(state, action: PayloadAction<number>) {
      state.reportStep = action.payload;
    },
    setReportStep1Data(
      state,
      action: PayloadAction<ReportStep1FormData | null>
    ) {
      state.reportStep1Data = action.payload;
    },
    setReportStep2Data(
      state,
      action: PayloadAction<ReportStep2FormData | null>
    ) {
      state.reportStep2Data = action.payload;
    },
    setMineralList(state, action: PayloadAction<MineralData[]>) {
      state.mineralList = action.payload;
    },
    setMineralProductionList(state, action: PayloadAction<MineralData[]>) {
      state.mineralProductionList = action.payload;
    },
    setSaleLocalList(state, action: PayloadAction<MineralData[]>) {
      state.saleLocalList = action.payload;
    },
    setSaleExportList(state, action: PayloadAction<SaleExportData[]>) {
      state.saleExportList = action.payload;
    },
    setReportStep4Data(state, action: PayloadAction<BeneficiaryData[]>) {
      state.reportStep4Data = action.payload;
    },
    setReportStep5Data(state, action: PayloadAction<PlanData[]>) {
      state.reportStep5Data = action.payload;
    },
    setReportStep6Data(
      state,
      action: PayloadAction<Step6FormSchemaData | null>
    ) {
      state.reportStep6Data = action.payload;
    },
  },
});

export const {
  setReportStep,
  setReportStep1Data,
  setReportStep2Data,
  setMineralList,
  setMineralProductionList,
  setSaleLocalList,
  setSaleExportList,
  setReportStep4Data,
  setReportStep5Data,
  setReportStep6Data,
} = customReportSlice.actions;
export default customReportSlice.reducer;

// src/store/store.ts
import { configureStore, combineReducers } from "@reduxjs/toolkit";
import { useDispatch, useSelector, TypedUseSelectorHook } from "react-redux";
import { persistStore, persistReducer } from "redux-persist";
import storage from "redux-persist/lib/storage";

// Import reducers
import globalReducer from "./global";
import authReducer from "./slices/authSlice";
import uiReducer from "./slices/uiSlice";
import settingsReducer from "./slices/settingsSlice";
import { baseApi } from "./api/baseApi";
// company reducer
import companyReducer from "./company/index";
// company verify reducer
import companyVerifyReducer from "./companyverify/index";
// custom report reducer
import customReportReducer from "./reports/custom";

// Persist configuration
const persistConfig = {
  key: "root",
  storage,
  whitelist: ["auth", "settings", "global", "companyVerify", "customReport"], // Only persist these slices
  blacklist: ["ui"], // Don't persist UI state
};

// Root reducer
const rootReducer = combineReducers({
  global: globalReducer,
  auth: authReducer,
  ui: uiReducer,
  settings: settingsReducer,
  company: companyReducer,
  companyVerify: companyVerifyReducer,
  customReport: customReportReducer,
  [baseApi.reducerPath]: baseApi.reducer,
});

// Persisted reducer
const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ["persist/PERSIST", "persist/REHYDRATE"],
      },
    }).concat(baseApi.middleware),
  devTools: process.env.NODE_ENV !== "production",
});

// Create persistor
export const persistor = persistStore(store);

// Types
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Custom hooks
export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

// Export store as default
export default store;

// Re-export actions for convenience
export {
  setPolicyAccepted,
  setStep,
  setPhoneReg,
  setBusinessId,
} from "./global";
export {
  loginStart,
  loginSuccess,
  loginFailure,
  logout,
  updateUserProfile,
  updatePermissions,
  clearAuthError,
  initializeAuth,
  setAuthLoading,
} from "./slices/authSlice";
export {
  setTheme,
  toggleTheme,
  setSidebarOpen,
  toggleSidebar,
  addNotification,
  removeNotification,
  openModal,
  closeModal,
  setPageTitle,
  setBreadcrumbs,
} from "./slices/uiSlice";
export {
  setLanguage,
  updateSetting,
  updateSettings,
  resetToDefaults,
  setDefaultExportFormat,
  setDefaultPageSize,
} from "./slices/settingsSlice";
// company verify actions
export {
  setVerifyStep,
  setSelectType,
  setDataStep2,
  setDataStep3,
  setDataStep4,
  setDataStep5,
  setDataStep6,
  setDataStep7,
} from "./companyverify/index";
// custom report actions
export { setReportStep } from "./reports/custom";

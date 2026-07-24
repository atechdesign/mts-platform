import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { SupportedLanguage } from '@/shared/types';

export interface AppSettings {
  // Language & Localization
  language: SupportedLanguage;
  dateFormat: 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
  timeFormat: '12h' | '24h';
  timezone: string;
  
  // Notifications
  emailNotifications: boolean;
  pushNotifications: boolean;
  exportCompleteNotifications: boolean;
  errorNotifications: boolean;
  weeklyReports: boolean;
  
  // Export Preferences
  defaultExportFormat: 'csv' | 'excel' | 'json' | 'xml' | 'pdf';
  defaultPageSize: number;
  autoDownload: boolean;
  compressionEnabled: boolean;
  
  // Security
  sessionTimeout: number; // minutes
  requirePasswordChange: boolean;
  twoFactorEnabled: boolean;
  
  // Performance
  cacheEnabled: boolean;
  prefetchData: boolean;
  
  // Accessibility
  highContrast: boolean;
  reduceMotion: boolean;
  fontSize: 'small' | 'medium' | 'large';
  
  // Developer
  debugMode: boolean;
  showPerformanceMetrics: boolean;
}

export interface SettingsState {
  settings: AppSettings;
  loading: boolean;
  error: string | null;
  lastSavedAt: string | null;
  isDirty: boolean;
}

const defaultSettings: AppSettings = {
  // Language & Localization
  language: 'en',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '24h',
  timezone: 'Asia/Vientiane',
  
  // Notifications
  emailNotifications: true,
  pushNotifications: true,
  exportCompleteNotifications: true,
  errorNotifications: true,
  weeklyReports: false,
  
  // Export Preferences
  defaultExportFormat: 'csv',
  defaultPageSize: 25,
  autoDownload: false,
  compressionEnabled: true,
  
  // Security
  sessionTimeout: 30,
  requirePasswordChange: false,
  twoFactorEnabled: false,
  
  // Performance
  cacheEnabled: true,
  prefetchData: true,
  
  // Accessibility
  highContrast: false,
  reduceMotion: false,
  fontSize: 'medium',
  
  // Developer
  debugMode: false,
  showPerformanceMetrics: false,
};

const initialState: SettingsState = {
  settings: defaultSettings,
  loading: false,
  error: null,
  lastSavedAt: null,
  isDirty: false,
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    // Loading states
    setSettingsLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },

    // Load settings
    loadSettingsSuccess: (state, action: PayloadAction<AppSettings>) => {
      state.settings = { ...defaultSettings, ...action.payload };
      state.loading = false;
      state.error = null;
      state.isDirty = false;
    },

    loadSettingsFailure: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },

    // Update individual setting
    updateSetting: <K extends keyof AppSettings>(
      state: SettingsState,
      action: PayloadAction<{ key: K; value: AppSettings[K] }>
    ) => {
      state.settings[action.payload.key] = action.payload.value;
      state.isDirty = true;
    },

    // Update multiple settings
    updateSettings: (state, action: PayloadAction<Partial<AppSettings>>) => {
      state.settings = { ...state.settings, ...action.payload };
      state.isDirty = true;
    },

    // Save settings
    saveSettingsSuccess: (state) => {
      state.loading = false;
      state.error = null;
      state.lastSavedAt = new Date().toISOString();
      state.isDirty = false;
    },

    saveSettingsFailure: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.error = action.payload;
    },

    // Reset to defaults
    resetToDefaults: (state) => {
      state.settings = defaultSettings;
      state.isDirty = true;
    },

    // Clear error
    clearSettingsError: (state) => {
      state.error = null;
    },

    // Language shortcuts
    setLanguage: (state, action: PayloadAction<SupportedLanguage>) => {
      state.settings.language = action.payload;
      state.isDirty = true;
    },

    // Notification shortcuts
    toggleEmailNotifications: (state) => {
      state.settings.emailNotifications = !state.settings.emailNotifications;
      state.isDirty = true;
    },

    togglePushNotifications: (state) => {
      state.settings.pushNotifications = !state.settings.pushNotifications;
      state.isDirty = true;
    },

    // Export preferences shortcuts
    setDefaultExportFormat: (state, action: PayloadAction<AppSettings['defaultExportFormat']>) => {
      state.settings.defaultExportFormat = action.payload;
      state.isDirty = true;
    },

    setDefaultPageSize: (state, action: PayloadAction<number>) => {
      state.settings.defaultPageSize = action.payload;
      state.isDirty = true;
    },

    // Security shortcuts
    setSessionTimeout: (state, action: PayloadAction<number>) => {
      state.settings.sessionTimeout = action.payload;
      state.isDirty = true;
    },

    toggleTwoFactor: (state) => {
      state.settings.twoFactorEnabled = !state.settings.twoFactorEnabled;
      state.isDirty = true;
    },

    // Accessibility shortcuts
    toggleHighContrast: (state) => {
      state.settings.highContrast = !state.settings.highContrast;
      state.isDirty = true;
    },

    setFontSize: (state, action: PayloadAction<AppSettings['fontSize']>) => {
      state.settings.fontSize = action.payload;
      state.isDirty = true;
    },

    // Developer shortcuts
    toggleDebugMode: (state) => {
      state.settings.debugMode = !state.settings.debugMode;
      state.isDirty = true;
    },
  },
});

export const {
  setSettingsLoading,
  loadSettingsSuccess,
  loadSettingsFailure,
  updateSetting,
  updateSettings,
  saveSettingsSuccess,
  saveSettingsFailure,
  resetToDefaults,
  clearSettingsError,
  setLanguage,
  toggleEmailNotifications,
  togglePushNotifications,
  setDefaultExportFormat,
  setDefaultPageSize,
  setSessionTimeout,
  toggleTwoFactor,
  toggleHighContrast,
  setFontSize,
  toggleDebugMode,
} = settingsSlice.actions;

export default settingsSlice.reducer;

// Selectors
export const selectSettings = (state: { settings: SettingsState }) => state.settings;
export const selectAppSettings = (state: { settings: SettingsState }) => state.settings.settings;
export const selectLanguage = (state: { settings: SettingsState }) => state.settings.settings.language;
export const selectDateFormat = (state: { settings: SettingsState }) => state.settings.settings.dateFormat;
export const selectTimeFormat = (state: { settings: SettingsState }) => state.settings.settings.timeFormat;
export const selectDefaultExportFormat = (state: { settings: SettingsState }) => state.settings.settings.defaultExportFormat;
export const selectDefaultPageSize = (state: { settings: SettingsState }) => state.settings.settings.defaultPageSize;
export const selectSessionTimeout = (state: { settings: SettingsState }) => state.settings.settings.sessionTimeout;
export const selectNotificationSettings = (state: { settings: SettingsState }) => ({
  email: state.settings.settings.emailNotifications,
  push: state.settings.settings.pushNotifications,
  exportComplete: state.settings.settings.exportCompleteNotifications,
  error: state.settings.settings.errorNotifications,
  weeklyReports: state.settings.settings.weeklyReports,
});
export const selectAccessibilitySettings = (state: { settings: SettingsState }) => ({
  highContrast: state.settings.settings.highContrast,
  reduceMotion: state.settings.settings.reduceMotion,
  fontSize: state.settings.settings.fontSize,
});
export const selectSettingsLoading = (state: { settings: SettingsState }) => state.settings.loading;
export const selectSettingsError = (state: { settings: SettingsState }) => state.settings.error;
export const selectIsDirty = (state: { settings: SettingsState }) => state.settings.isDirty;
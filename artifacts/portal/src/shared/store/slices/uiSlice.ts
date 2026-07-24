import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export type ThemeMode = "light" | "dark" | "system";
export type NotificationType = "success" | "error" | "warning" | "info";

export interface Notification {
  id: string;
  type: NotificationType;
  message: string;
  title?: string;
  duration?: number;
  persistent?: boolean;
  actions?: Array<{
    label: string;
    action: () => void;
  }>;
}

export interface Modal {
  id: string;
  isOpen: boolean;
  data?: any;
}

export interface UIState {
  // Theme
  theme: ThemeMode;

  // Layout
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;

  // Loading states
  globalLoading: boolean;
  loadingStates: Record<string, boolean>;

  // Notifications
  notifications: Notification[];

  // Modals
  modals: Record<string, Modal>;

  // Mobile/responsive
  isMobile: boolean;
  isTablet: boolean;

  // Page states
  pageTitle: string;
  breadcrumbs: Array<{ label: string; href?: string }>;

  // Settings panel
  settingsPanelOpen: boolean;

  // Search
  globalSearchOpen: boolean;
  globalSearchQuery: string;
}

const initialState: UIState = {
  theme: "light",
  sidebarOpen: true,
  sidebarCollapsed: false,
  globalLoading: false,
  loadingStates: {},
  notifications: [],
  modals: {},
  isMobile: false,
  isTablet: false,
  pageTitle: "",
  breadcrumbs: [],
  settingsPanelOpen: false,
  globalSearchOpen: false,
  globalSearchQuery: "",
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    // Theme actions
    setTheme: (state, action: PayloadAction<ThemeMode>) => {
      state.theme = action.payload;
    },

    toggleTheme: (state) => {
      state.theme = state.theme === "light" ? "dark" : "light";
    },

    // Sidebar actions
    setSidebarOpen: (state, action: PayloadAction<boolean>) => {
      state.sidebarOpen = action.payload;
    },

    toggleSidebar: (state) => {
      state.sidebarOpen = !state.sidebarOpen;
    },

    setSidebarCollapsed: (state, action: PayloadAction<boolean>) => {
      state.sidebarCollapsed = action.payload;
    },

    toggleSidebarCollapsed: (state) => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },

    // Loading actions
    setGlobalLoading: (state, action: PayloadAction<boolean>) => {
      state.globalLoading = action.payload;
    },

    setLoading: (
      state,
      action: PayloadAction<{ key: string; loading: boolean }>,
    ) => {
      state.loadingStates[action.payload.key] = action.payload.loading;
    },

    clearLoadingState: (state, action: PayloadAction<string>) => {
      delete state.loadingStates[action.payload];
    },

    // Notification actions
    addNotification: (
      state,
      action: PayloadAction<Omit<Notification, "id">>,
    ) => {
      const notification: Notification = {
        ...action.payload,
        id: `notification_${Date.now()}`,
      };
      state.notifications.push(notification);
    },

    removeNotification: (state, action: PayloadAction<string>) => {
      state.notifications = state.notifications.filter(
        (notification) => notification.id !== action.payload,
      );
    },

    clearAllNotifications: (state) => {
      state.notifications = [];
    },

    // Modal actions
    openModal: (state, action: PayloadAction<{ id: string; data?: any }>) => {
      state.modals[action.payload.id] = {
        id: action.payload.id,
        isOpen: true,
        data: action.payload.data,
      };
    },

    closeModal: (state, action: PayloadAction<string>) => {
      if (state.modals[action.payload]) {
        state.modals[action.payload].isOpen = false;
      }
    },

    closeAllModals: (state) => {
      Object.keys(state.modals).forEach((key) => {
        state.modals[key].isOpen = false;
      });
    },

    // Responsive actions
    setIsMobile: (state, action: PayloadAction<boolean>) => {
      state.isMobile = action.payload;
    },

    setIsTablet: (state, action: PayloadAction<boolean>) => {
      state.isTablet = action.payload;
    },

    // Page actions
    setPageTitle: (state, action: PayloadAction<string>) => {
      state.pageTitle = action.payload;
    },

    setBreadcrumbs: (
      state,
      action: PayloadAction<Array<{ label: string; href?: string }>>,
    ) => {
      state.breadcrumbs = action.payload;
    },

    // Settings panel
    setSettingsPanelOpen: (state, action: PayloadAction<boolean>) => {
      state.settingsPanelOpen = action.payload;
    },

    toggleSettingsPanel: (state) => {
      state.settingsPanelOpen = !state.settingsPanelOpen;
    },

    // Global search
    setGlobalSearchOpen: (state, action: PayloadAction<boolean>) => {
      state.globalSearchOpen = action.payload;
    },

    setGlobalSearchQuery: (state, action: PayloadAction<string>) => {
      state.globalSearchQuery = action.payload;
    },

    toggleGlobalSearch: (state) => {
      state.globalSearchOpen = !state.globalSearchOpen;
      if (!state.globalSearchOpen) {
        state.globalSearchQuery = "";
      }
    },
  },
});

export const {
  setTheme,
  toggleTheme,
  setSidebarOpen,
  toggleSidebar,
  setSidebarCollapsed,
  toggleSidebarCollapsed,
  setGlobalLoading,
  setLoading,
  clearLoadingState,
  addNotification,
  removeNotification,
  clearAllNotifications,
  openModal,
  closeModal,
  closeAllModals,
  setIsMobile,
  setIsTablet,
  setPageTitle,
  setBreadcrumbs,
  setSettingsPanelOpen,
  toggleSettingsPanel,
  setGlobalSearchOpen,
  setGlobalSearchQuery,
  toggleGlobalSearch,
} = uiSlice.actions;

export default uiSlice.reducer;

// Selectors
export const selectUI = (state: { ui: UIState }) => state.ui;
export const selectTheme = (state: { ui: UIState }) => state.ui.theme;
export const selectSidebarOpen = (state: { ui: UIState }) =>
  state.ui.sidebarOpen;
export const selectSidebarCollapsed = (state: { ui: UIState }) =>
  state.ui.sidebarCollapsed;
export const selectGlobalLoading = (state: { ui: UIState }) =>
  state.ui.globalLoading;
export const selectLoadingState = (key: string) => (state: { ui: UIState }) =>
  state.ui.loadingStates[key] || false;
export const selectNotifications = (state: { ui: UIState }) =>
  state.ui.notifications;
export const selectModal = (id: string) => (state: { ui: UIState }) =>
  state.ui.modals[id];
export const selectIsMobile = (state: { ui: UIState }) => state.ui.isMobile;
export const selectIsTablet = (state: { ui: UIState }) => state.ui.isTablet;
export const selectPageTitle = (state: { ui: UIState }) => state.ui.pageTitle;
export const selectBreadcrumbs = (state: { ui: UIState }) =>
  state.ui.breadcrumbs;

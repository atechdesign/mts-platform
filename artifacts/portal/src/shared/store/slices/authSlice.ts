import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { User } from "@/shared/types";

export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  permissions: string[];
  loading: boolean;
  error: string | null;
  loginAttempts: number;
  lastLoginAt: string | null;
}

const initialState: AuthState = {
  isAuthenticated: false,
  user: null,
  permissions: [],
  loading: false,
  error: null,
  loginAttempts: 0,
  lastLoginAt: null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    // Login actions
    loginStart: (state) => {
      state.loading = true;
      state.error = null;
    },

    loginSuccess: (
      state,
      action: PayloadAction<{ user: User; permissions: string[] }>
    ) => {
      state.loading = false;
      state.isAuthenticated = true;
      state.user = action.payload.user;
      state.permissions = action.payload.permissions;
      state.error = null;
      state.loginAttempts = 0;
      state.lastLoginAt = new Date().toISOString();
    },

    loginFailure: (state, action: PayloadAction<string>) => {
      state.loading = false;
      state.isAuthenticated = false;
      state.user = null;
      state.permissions = [];
      state.error = action.payload;
      state.loginAttempts += 1;
    },

    // Logout action
    logout: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.permissions = [];
      state.loading = false;
      state.error = null;
      state.loginAttempts = 0;
      state.lastLoginAt = null;
    },

    // Update user profile
    updateUserProfile: (state, action: PayloadAction<Partial<User>>) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
      }
    },

    // Update permissions
    updatePermissions: (state, action: PayloadAction<string[]>) => {
      state.permissions = action.payload;
    },

    // Clear auth error
    clearAuthError: (state) => {
      state.error = null;
    },

    // Initialize auth from stored data
    initializeAuth: (
      state,
      action: PayloadAction<{ user: User; permissions: string[] } | null>
    ) => {
      if (action.payload) {
        state.isAuthenticated = true;
        state.user = action.payload.user;
        state.permissions = action.payload.permissions;
      } else {
        state.isAuthenticated = false;
        state.user = null;
        state.permissions = [];
      }
      state.loading = false;
    },

    // Set loading state
    setAuthLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
  },
});

export const {
  loginStart,
  loginSuccess,
  loginFailure,
  logout,
  updateUserProfile,
  updatePermissions,
  clearAuthError,
  initializeAuth,
  setAuthLoading,
} = authSlice.actions;

export default authSlice.reducer;

// Selectors
export const selectAuth = (state: { auth: AuthState }) => state.auth;
export const selectIsAuthenticated = (state: { auth: AuthState }) =>
  state.auth.isAuthenticated;
export const selectUser = (state: { auth: AuthState }) => state.auth.user;
export const selectPermissions = (state: { auth: AuthState }) =>
  state.auth.permissions;
export const selectAuthLoading = (state: { auth: AuthState }) =>
  state.auth.loading;
export const selectAuthError = (state: { auth: AuthState }) => state.auth.error;

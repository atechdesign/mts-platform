import { useDispatch, useSelector, TypedUseSelectorHook } from 'react-redux';
import { useCallback } from 'react';
import type { RootState, AppDispatch } from '../store';
import { SupportedLanguage } from '../types';
import { Language } from '../constants';

// Use throughout your app instead of plain `useDispatch` and `useSelector`
export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

// Specific selectors
export const useGlobal = () => {
  return useAppSelector((state) => state.global);
};

// Auth selector
export const useAuth = () => {
  return useAppSelector((state) => state.auth);
};

// UI selector
export const useUI = () => {
  return useAppSelector((state) => state.ui);
};

// Settings selector
export const useSettings = () => {
  return useAppSelector((state) => state.settings.settings);
};

// Permission check hook
export const usePermissions = () => {
  const { permissions, isAuthenticated } = useAuth();
  
  const hasPermission = useCallback((permission: string) => {
    if (!isAuthenticated) return false;
    return permissions.includes(permission) || permissions.includes('admin.all');
  }, [isAuthenticated, permissions]);
  
  const hasAnyPermission = useCallback((permissionsList: string[]) => {
    return permissionsList.some(permission => hasPermission(permission));
  }, [hasPermission]);
  
  const hasAllPermissions = useCallback((permissionsList: string[]) => {
    return permissionsList.every(permission => hasPermission(permission));
  }, [hasPermission]);
  
  return { 
    hasPermission, 
    hasAnyPermission, 
    hasAllPermissions,
    permissions,
    isAuthenticated 
  };
};

// Language hook
export const useLanguage = () => {
  const { language } = useSettings();
  const dispatch = useAppDispatch();
  
  const changeLanguage = useCallback((newLanguage: SupportedLanguage) => {
    dispatch({ type: 'settings/setLanguage', payload: newLanguage });
  }, [dispatch]);
  
  return {
    currentLanguage: language,
    changeLanguage,
    isLao: language === Language.LAOTION,
    isEnglish: language === Language.ENGLISH,
  };
};

// Theme hook
export const useTheme = () => {
  const { theme, isMobile, isTablet } = useUI();
  const dispatch = useAppDispatch();
  
  const toggleTheme = useCallback(() => {
    dispatch({ type: 'ui/toggleTheme' });
  }, [dispatch]);
  
  const setTheme = useCallback((newTheme: 'light' | 'dark' | 'system') => {
    dispatch({ type: 'ui/setTheme', payload: newTheme });
  }, [dispatch]);
  
  // Helper function for consistent spacing
  const getSpacing = useCallback((multiplier: number = 1) => {
    return `${8 * multiplier}px`;
  }, []);
  
  return {
    theme,
    isMobile,
    isTablet,
    toggleTheme,
    setTheme,
    getSpacing,
    isDark: theme === 'dark',
    isLight: theme === 'light',
  };
};

// Notifications hook
export const useNotifications = () => {
  const { notifications } = useUI();
  const dispatch = useAppDispatch();
  
  const addNotification = useCallback((notification: {
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
    title?: string;
    duration?: number;
    persistent?: boolean;
  }) => {
    dispatch({ type: 'ui/addNotification', payload: notification });
  }, [dispatch]);
  
  const removeNotification = useCallback((id: string) => {
    dispatch({ type: 'ui/removeNotification', payload: id });
  }, [dispatch]);
  
  const clearAllNotifications = useCallback(() => {
    dispatch({ type: 'ui/clearAllNotifications' });
  }, [dispatch]);
  
  return {
    notifications,
    addNotification,
    removeNotification,
    clearAllNotifications,
  };
};

// Loading states hook
export const useLoading = () => {
  const { globalLoading, loadingStates } = useUI();
  const dispatch = useAppDispatch();
  
  const setLoading = useCallback((key: string, loading: boolean) => {
    dispatch({ type: 'ui/setLoading', payload: { key, loading } });
  }, [dispatch]);
  
  const getLoadingState = useCallback((key: string) => {
    return loadingStates[key] || false;
  }, [loadingStates]);
  
  const setGlobalLoading = useCallback((loading: boolean) => {
    dispatch({ type: 'ui/setGlobalLoading', payload: loading });
  }, [dispatch]);
  
  return {
    globalLoading,
    setLoading,
    getLoadingState,
    setGlobalLoading,
  };
};
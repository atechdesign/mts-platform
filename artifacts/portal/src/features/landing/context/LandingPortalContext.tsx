"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { landingService } from "@/features/landing/services/landingService";
import type { Portal } from "@/shared/types/landingPage";

interface LandingPortalContextValue {
  readonly portal: Portal | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly refreshPortal: () => Promise<void>;
}

const defaultContextValue: LandingPortalContextValue = {
  portal: null,
  loading: false,
  error: null,
  refreshPortal: async () => undefined,
};

const LandingPortalContext =
  createContext<LandingPortalContextValue>(defaultContextValue);

interface LandingPortalProviderProps {
  readonly children: ReactNode;
}

export function LandingPortalProvider({
  children,
}: LandingPortalProviderProps): JSX.Element {
  const [portal, setPortal] = useState<Portal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshPortal = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await landingService.getPortal();
      setPortal(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to fetch portal content";
      setError(message);
      console.error("Failed to fetch portal content:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshPortal();
  }, [refreshPortal]);

  const value = useMemo<LandingPortalContextValue>(
    () => ({
      portal,
      loading,
      error,
      refreshPortal,
    }),
    [error, loading, portal, refreshPortal],
  );

  return (
    <LandingPortalContext.Provider value={value}>
      {children}
    </LandingPortalContext.Provider>
  );
}

export function useLandingPortal(): LandingPortalContextValue {
  return useContext(LandingPortalContext);
}

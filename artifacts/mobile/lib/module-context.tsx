import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { INITIAL_ENHANCED_MODULES, type EnhancedModule } from "@/components/ModuleManagementView";

const MODULES_KEY = "public_work_modules";

interface ModuleContextValue {
  modules: EnhancedModule[];
  setModules: React.Dispatch<React.SetStateAction<EnhancedModule[]>>;
  isLoaded: boolean;
}

const ModuleContext = createContext<ModuleContextValue | null>(null);

export function ModuleProvider({ children }: { children: ReactNode }) {
  const [modules, setModulesState] = useState<EnhancedModule[]>(INITIAL_ENHANCED_MODULES);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(MODULES_KEY);
        if (stored) {
          const parsed: EnhancedModule[] = JSON.parse(stored);
          const merged = INITIAL_ENHANCED_MODULES.map((initial) => {
            const saved = parsed.find((p) => p.id === initial.id);
            if (saved) {
              return { ...initial, enabled: saved.enabled, clients: saved.clients };
            }
            return initial;
          });
          setModulesState(merged);
        }
      } catch {}
      setIsLoaded(true);
    })();
  }, []);

  const setModules: React.Dispatch<React.SetStateAction<EnhancedModule[]>> = useCallback((action) => {
    setModulesState((prev) => {
      const next = typeof action === "function" ? action(prev) : action;
      AsyncStorage.setItem(MODULES_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ modules, setModules, isLoaded }),
    [modules, setModules, isLoaded]
  );

  return (
    <ModuleContext.Provider value={value}>
      {children}
    </ModuleContext.Provider>
  );
}

export function useModules() {
  const ctx = useContext(ModuleContext);
  if (!ctx) throw new Error("useModules must be inside ModuleProvider");
  return ctx;
}

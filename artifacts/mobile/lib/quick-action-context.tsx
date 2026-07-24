import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "public_work_quick_actions";

export interface QuickActionConfig {
  id: string;
  moduleId: string;
  groupId: string;
  labelLo: string;
  labelEn: string;
  icon: string;
  color: string;
  route: string;
  enabled: boolean;
  order: number;
}

const DEFAULT_QUICK_ACTIONS: QuickActionConfig[] = [
  { id: "qa_1", moduleId: "construction_permit", groupId: "construction", labelLo: "ຂໍໃບອະນຸຍາດ", labelEn: "Permit", icon: "document-text", color: "#0035BD", route: "/construction-permit", enabled: true, order: 0 },
  { id: "qa_2", moduleId: "water_utility", groupId: "water", labelLo: "ນ້ຳປະປາ", labelEn: "Water", icon: "water", color: "#3b82f6", route: "/water-service", enabled: true, order: 1 },
  { id: "qa_3", moduleId: "waste_collection", groupId: "waste", labelLo: "ຂີ້ເຫຍື້ອ", labelEn: "Garbage", icon: "leaf", color: "#10b981", route: "/garbage-service", enabled: true, order: 2 },
  { id: "qa_4", moduleId: "pw_payment_billing", groupId: "pw_payment", labelLo: "ຊຳລະເງິນ", labelEn: "Pay Bills", icon: "card", color: "#f59e0b", route: "/(tabs)/payments", enabled: true, order: 3 },
  { id: "qa_5", moduleId: "complaint_report", groupId: "complaint", labelLo: "ແຈ້ງບັນຫາ", labelEn: "Report", icon: "megaphone", color: "#ef4444", route: "/service-detail?serviceId=complaint", enabled: true, order: 4 },
  { id: "qa_6", moduleId: "_track_status", groupId: "_system", labelLo: "ກວດສອບ", labelEn: "Track", icon: "search", color: "#8b5cf6", route: "/(tabs)/requests", enabled: true, order: 5 },
  { id: "qa_7", moduleId: "road_maintenance", groupId: "road", labelLo: "ຖະໜົນ", labelEn: "Road", icon: "car", color: "#6366f1", route: "/service-detail?serviceId=road", enabled: true, order: 6 },
  { id: "qa_8", moduleId: "vehicle_sell_buy", groupId: "buy_sell", labelLo: "ປ້າຍທະບຽນ", labelEn: "License Plate", icon: "car-sport", color: "#0ea5e9", route: "/lvis-verification", enabled: true, order: 7 },
];

interface QuickActionContextValue {
  quickActions: QuickActionConfig[];
  setQuickActions: (actions: QuickActionConfig[]) => void;
  activeQuickActions: QuickActionConfig[];
  isLoaded: boolean;
}

const QuickActionContext = createContext<QuickActionContextValue | null>(null);

export function QuickActionProvider({ children }: { children: ReactNode }) {
  const [quickActions, setQuickActionsState] = useState<QuickActionConfig[]>(DEFAULT_QUICK_ACTIONS);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed: QuickActionConfig[] = JSON.parse(stored);
          setQuickActionsState(parsed);
        }
      } catch {}
      setIsLoaded(true);
    })();
  }, []);

  const setQuickActions = useCallback((actions: QuickActionConfig[]) => {
    setQuickActionsState(actions);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(actions)).catch(() => {});
  }, []);

  const activeQuickActions = useMemo(
    () => quickActions.filter((qa) => qa.enabled).sort((a, b) => a.order - b.order),
    [quickActions]
  );

  const value = useMemo(
    () => ({ quickActions, setQuickActions, activeQuickActions, isLoaded }),
    [quickActions, setQuickActions, activeQuickActions, isLoaded]
  );

  return (
    <QuickActionContext.Provider value={value}>
      {children}
    </QuickActionContext.Provider>
  );
}

export function useQuickActions() {
  const ctx = useContext(QuickActionContext);
  if (!ctx) throw new Error("useQuickActions must be inside QuickActionProvider");
  return ctx;
}

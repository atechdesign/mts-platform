import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";

const BANNERS_KEY = "public_work_banners";

export interface BannerData {
  id: string;
  titleLo: string;
  titleEn: string;
  subtitleLo: string;
  subtitleEn: string;
  icon: keyof typeof Ionicons.glyphMap;
  gradientStart: string;
  gradientEnd: string;
  enabled: boolean;
  order: number;
  imageUri?: string;
}

export const DEFAULT_BANNERS: BannerData[] = [
  {
    id: "default_1",
    titleLo: "ຂໍໃບອະນຸຍາດປຸກສ້າງ",
    titleEn: "Construction Permits",
    subtitleLo: "ຍື່ນຄຳຮ້ອງຂໍໃບອະນຸຍາດປຸກສ້າງອອນລາຍ ງ່າຍ ແລະ ວ່ອງໄວ",
    subtitleEn: "Apply for building permits online - fast and easy",
    icon: "construct",
    gradientStart: "#0035BD",
    gradientEnd: "#1a5ae8",
    enabled: true,
    order: 0,
  },
  {
    id: "default_2",
    titleLo: "ບໍລິການນ້ຳປະປາ",
    titleEn: "Water Services",
    subtitleLo: "ເຊື່ອມຕໍ່ນ້ຳປະປາ ຊຳລະຄ່ານ້ຳ ແລະ ແຈ້ງບັນຫາ",
    subtitleEn: "Connect water supply, pay bills and report issues",
    icon: "water",
    gradientStart: "#0891b2",
    gradientEnd: "#06b6d4",
    enabled: true,
    order: 1,
  },
  {
    id: "default_3",
    titleLo: "ສູນແຈ້ງບັນຫາ",
    titleEn: "Complaint Center",
    subtitleLo: "ແຈ້ງບັນຫາດ້ານໂຄງສ້າງພື້ນຖານ ແລະ ຕິດຕາມສະຖານະ",
    subtitleEn: "Report infrastructure issues and track status",
    icon: "megaphone",
    gradientStart: "#dc2626",
    gradientEnd: "#ef4444",
    enabled: true,
    order: 2,
  },
];

interface BannerContextType {
  banners: BannerData[];
  activeBanners: BannerData[];
  setBanners: (banners: BannerData[]) => void;
  addBanner: (banner: Omit<BannerData, "id" | "order">) => void;
  updateBanner: (id: string, updates: Partial<BannerData>) => void;
  deleteBanner: (id: string) => void;
  toggleBanner: (id: string) => void;
  reorderBanners: (banners: BannerData[]) => void;
}

const BannerContext = createContext<BannerContextType>({
  banners: DEFAULT_BANNERS,
  activeBanners: DEFAULT_BANNERS,
  setBanners: () => {},
  addBanner: () => {},
  updateBanner: () => {},
  deleteBanner: () => {},
  toggleBanner: () => {},
  reorderBanners: () => {},
});

export function BannerProvider({ children }: { children: ReactNode }) {
  const [banners, setBannersState] = useState<BannerData[]>(DEFAULT_BANNERS);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(BANNERS_KEY);
        if (stored) {
          setBannersState(JSON.parse(stored));
        }
      } catch {}
    })();
  }, []);

  const persist = useCallback(async (data: BannerData[]) => {
    setBannersState(data);
    await AsyncStorage.setItem(BANNERS_KEY, JSON.stringify(data));
  }, []);

  const setBanners = useCallback((data: BannerData[]) => {
    persist(data);
  }, [persist]);

  const addBanner = useCallback((banner: Omit<BannerData, "id" | "order">) => {
    setBannersState((prev) => {
      const newBanner: BannerData = {
        ...banner,
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        order: prev.length,
      };
      const updated = [...prev, newBanner];
      AsyncStorage.setItem(BANNERS_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const updateBanner = useCallback((id: string, updates: Partial<BannerData>) => {
    setBannersState((prev) => {
      const updated = prev.map((b) => (b.id === id ? { ...b, ...updates } : b));
      AsyncStorage.setItem(BANNERS_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const deleteBanner = useCallback((id: string) => {
    setBannersState((prev) => {
      const updated = prev.filter((b) => b.id !== id);
      AsyncStorage.setItem(BANNERS_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const toggleBanner = useCallback((id: string) => {
    setBannersState((prev) => {
      const updated = prev.map((b) => (b.id === id ? { ...b, enabled: !b.enabled } : b));
      AsyncStorage.setItem(BANNERS_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const reorderBanners = useCallback((reordered: BannerData[]) => {
    const updated = reordered.map((b, i) => ({ ...b, order: i }));
    persist(updated);
  }, [persist]);

  const activeBanners = useMemo(
    () => banners.filter((b) => b.enabled).sort((a, b) => a.order - b.order),
    [banners]
  );

  const value = useMemo(
    () => ({ banners, activeBanners, setBanners, addBanner, updateBanner, deleteBanner, toggleBanner, reorderBanners }),
    [banners, activeBanners, setBanners, addBanner, updateBanner, deleteBanner, toggleBanner, reorderBanners]
  );

  return (
    <BannerContext.Provider value={value}>
      {children}
    </BannerContext.Provider>
  );
}

export function useBanners() {
  return useContext(BannerContext);
}

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";

const NEWS_KEY = "public_work_news";
const LIKED_KEY = "user_liked_news_v2";
const SAVED_KEY = "user_saved_news_v2";

export interface NewsArticle {
  id: string;
  titleLo: string;
  titleEn: string;
  contentLo: string;
  contentEn: string;
  fullContentLo: string;
  fullContentEn: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  categoryLo: string;
  categoryEn: string;
  department: string;
  authorName: string;
  date: string;
  published: boolean;
  likeCount: number;
}

interface NewsContextType {
  news: NewsArticle[];
  publishedNews: NewsArticle[];
  addNews: (article: Omit<NewsArticle, "id" | "likeCount">) => void;
  updateNews: (id: string, updates: Partial<NewsArticle>) => void;
  deleteNews: (id: string) => void;
  togglePublish: (id: string) => void;
  getNewsByDepartment: (dept: string) => NewsArticle[];
  likedIds: string[];
  savedIds: string[];
  toggleLike: (id: string) => void;
  toggleSave: (id: string) => void;
  isLiked: (id: string) => boolean;
  isSaved: (id: string) => boolean;
}

const NewsContext = createContext<NewsContextType>({
  news: [],
  publishedNews: [],
  addNews: () => {},
  updateNews: () => {},
  deleteNews: () => {},
  togglePublish: () => {},
  getNewsByDepartment: () => [],
  likedIds: [],
  savedIds: [],
  toggleLike: () => {},
  toggleSave: () => {},
  isLiked: () => false,
  isSaved: () => false,
});

// Map a row from /api/ai-knowledge-entries to the legacy NewsArticle shape.
// We treat published news as `status === "published"`; everything else is hidden.
const DEPT_PALETTE: Record<string, { color: string; icon: keyof typeof Ionicons.glyphMap; lo: string; en: string }> = {
  building_control: { color: "#0035BD", icon: "construct", lo: "ກໍ່ສ້າງ", en: "Construction" },
  water_authority:  { color: "#0891b2", icon: "water",     lo: "ນ້ຳປະປາ", en: "Water" },
  waste_management: { color: "#10b981", icon: "trash",     lo: "ຂີ້ເຫຍື້ອ", en: "Waste" },
  road_dept:        { color: "#f59e0b", icon: "car",       lo: "ຖະໜົນ",   en: "Road" },
  urban_planning:   { color: "#8b5cf6", icon: "map",       lo: "ຜັງເມືອງ",  en: "Planning" },
  finance:          { color: "#ef4444", icon: "cash",      lo: "ການເງິນ",   en: "Finance" },
  transport:        { color: "#0ea5e9", icon: "bus",       lo: "ຂົນສົ່ງ",    en: "Transport" },
};
function mapKnowledgeToNews(row: any, i: number): NewsArticle {
  const cat = String(row.category ?? "");
  const palette = DEPT_PALETTE[cat] ?? DEPT_PALETTE.finance;
  const target = String(row.target_role ?? "");
  const dept = DEPT_PALETTE[target] ? target : cat;
  return {
    id: `kb_${row.id ?? i}`,
    titleLo: row.title ?? "",
    titleEn: row.title_en || row.title || "",
    contentLo: (row.content ?? "").slice(0, 120),
    contentEn: (row.content ?? "").slice(0, 120),
    fullContentLo: row.content ?? "",
    fullContentEn: row.content ?? "",
    icon: palette.icon,
    color: palette.color,
    categoryLo: palette.lo,
    categoryEn: palette.en,
    department: dept,
    authorName: row.created_by || "",
    date: row.created_at ? new Date(row.created_at).toLocaleDateString("en-GB") : "",
    published: String(row.status ?? "").toLowerCase() === "published",
    likeCount: 0,
  };
}

export function NewsProvider({ children }: { children: ReactNode }) {
  const [news, setNewsState] = useState<NewsArticle[]>([]);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);

  // Fetch published knowledge-base entries from mts-api. When the API returns
  // rows we use them; otherwise we fall back to any locally-cached edits in
  // AsyncStorage, and if that is empty too the list stays empty (empty-state).
  const { data: kbRaw } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/ai-knowledge-entries"],
  });

  useEffect(() => {
    const rows = Array.isArray(kbRaw) ? kbRaw : (kbRaw?.data ?? []);
    if (rows.length > 0) {
      const fromApi = rows.map(mapKnowledgeToNews);
      setNewsState(fromApi);
      return;
    }
    // Fall back to cached AsyncStorage edits; if none, the list stays empty.
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(NEWS_KEY);
        if (stored) {
          const parsed: NewsArticle[] = JSON.parse(stored);
          const merged = parsed.map((n) => ({ ...n, likeCount: n.likeCount ?? 0 }));
          setNewsState(merged);
        }
      } catch {}
    })();
  }, [kbRaw]);

  useEffect(() => {
    (async () => {
      try {
        const liked = await AsyncStorage.getItem(LIKED_KEY);
        if (liked) setLikedIds(JSON.parse(liked));
        const saved = await AsyncStorage.getItem(SAVED_KEY);
        if (saved) setSavedIds(JSON.parse(saved));
      } catch {}
    })();
  }, []);

  const persist = useCallback(async (data: NewsArticle[]) => {
    setNewsState(data);
    await AsyncStorage.setItem(NEWS_KEY, JSON.stringify(data));
  }, []);

  const addNews = useCallback((article: Omit<NewsArticle, "id" | "likeCount">) => {
    setNewsState((prev) => {
      const newArticle: NewsArticle = {
        ...article,
        id: "news_" + Date.now().toString() + Math.random().toString(36).substr(2, 9),
        likeCount: 0,
      };
      const updated = [newArticle, ...prev];
      AsyncStorage.setItem(NEWS_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const updateNews = useCallback((id: string, updates: Partial<NewsArticle>) => {
    setNewsState((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, ...updates } : n));
      AsyncStorage.setItem(NEWS_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const deleteNews = useCallback((id: string) => {
    setNewsState((prev) => {
      const updated = prev.filter((n) => n.id !== id);
      AsyncStorage.setItem(NEWS_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const togglePublish = useCallback((id: string) => {
    setNewsState((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, published: !n.published } : n));
      AsyncStorage.setItem(NEWS_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const getNewsByDepartment = useCallback((dept: string) => {
    return news.filter((n) => n.department === dept);
  }, [news]);

  const toggleLike = useCallback((id: string) => {
    setLikedIds((prev) => {
      const isLiked = prev.includes(id);
      const updated = isLiked ? prev.filter((x) => x !== id) : [...prev, id];
      AsyncStorage.setItem(LIKED_KEY, JSON.stringify(updated));
      setNewsState((ns) => {
        const u = ns.map((n) =>
          n.id === id ? { ...n, likeCount: Math.max(0, n.likeCount + (isLiked ? -1 : 1)) } : n
        );
        AsyncStorage.setItem(NEWS_KEY, JSON.stringify(u));
        return u;
      });
      return updated;
    });
  }, []);

  const toggleSave = useCallback((id: string) => {
    setSavedIds((prev) => {
      const updated = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      AsyncStorage.setItem(SAVED_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const isLiked = useCallback((id: string) => likedIds.includes(id), [likedIds]);
  const isSaved = useCallback((id: string) => savedIds.includes(id), [savedIds]);

  const publishedNews = useMemo(() => news.filter((n) => n.published), [news]);

  const value = useMemo(
    () => ({
      news, publishedNews, addNews, updateNews, deleteNews, togglePublish, getNewsByDepartment,
      likedIds, savedIds, toggleLike, toggleSave, isLiked, isSaved,
    }),
    [
      news, publishedNews, addNews, updateNews, deleteNews, togglePublish, getNewsByDepartment,
      likedIds, savedIds, toggleLike, toggleSave, isLiked, isSaved,
    ]
  );

  return (
    <NewsContext.Provider value={value}>
      {children}
    </NewsContext.Provider>
  );
}

export function useNews() {
  return useContext(NewsContext);
}

import React, { useState, useMemo } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  TextInput,
  Modal,
  Alert,
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";
import { usePermitRequests } from "@/lib/use-permit-requests";
import { formatNumber } from "@/lib/format";

const COMPANY_COLOR = "#0891b2";
const H_PAD = 20;

type ReqCategory = "quota" | "transport" | "sales" | "license";
type ReqStatus = "draft" | "submitted" | "reviewing" | "approved" | "rejected";

interface CompanyRequest {
  id: string;
  ref: string;
  category: ReqCategory;
  mineral: string;
  volume: string;
  date: string;
  status: ReqStatus;
  location: string;
  note?: string;
}

const STATUS_CFG: Record<ReqStatus, { color: string; bg: string; lo: string; en: string; icon: keyof typeof Ionicons.glyphMap }> = {
  draft:     { color: "#94a3b8", bg: "rgba(148,163,184,0.12)", lo: "ຮ່າງ", en: "Draft", icon: "document-outline" },
  submitted: { color: "#f59e0b", bg: "rgba(245,158,11,0.12)", lo: "ສົ່ງແລ້ວ", en: "Submitted", icon: "time" },
  reviewing: { color: "#3b82f6", bg: "rgba(59,130,246,0.12)", lo: "ກວດສອບ", en: "Reviewing", icon: "search" },
  approved:  { color: "#059669", bg: "rgba(5,150,105,0.12)", lo: "ອະນຸມັດ", en: "Approved", icon: "checkmark-circle" },
  rejected:  { color: "#dc2626", bg: "rgba(220,38,38,0.12)", lo: "ປະຕິເສດ", en: "Rejected", icon: "close-circle" },
};

const CAT_CFG: Record<ReqCategory, { lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  quota:     { lo: "ໂຄຕ້າ", en: "Quota", icon: "bar-chart", color: "#0035BD" },
  transport: { lo: "ຂົນສົ່ງ LP", en: "Transport LP", icon: "car", color: "#0891b2" },
  sales:     { lo: "ຈຳໜ່າຍ", en: "Sales", icon: "cash", color: "#059669" },
  license:   { lo: "ໃບອະນຸຍາດ", en: "License", icon: "shield-checkmark", color: "#d97706" },
};

// Date-range presets for the "ຊ່ວງວັນທີ" filter. Each returns the inclusive
// lower bound (ms) a row's date must be ≥, or null for "all".
type RangeKey = "all" | "month" | "quarter" | "year" | "d30";

const RANGE_CFG: Record<RangeKey, { lo: string; en: string }> = {
  all:     { lo: "ທັງໝົດ", en: "All time" },
  month:   { lo: "ເດືອນນີ້", en: "This month" },
  quarter: { lo: "ໄຕມາດນີ້", en: "This quarter" },
  year:    { lo: "ປີນີ້", en: "This year" },
  d30:     { lo: "30 ວັນຜ່ານມາ", en: "Last 30 days" },
};

// Parse the row's `submittedDate`, which is day-first "DD/MM/YYYY" (produced by
// use-permit-requests.formatSubmittedDate). Guard every step — never .split an
// unguarded value — and fall back to Date parsing for any ISO stragglers.
function parseReqDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const d = new Date(year, month - 1, day);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const iso = new Date(value);
  return Number.isNaN(iso.getTime()) ? null : iso;
}

// Lower bound (Date) a row must be on/after to pass the range filter, or null.
function rangeLowerBound(key: RangeKey, now: Date): Date | null {
  switch (key) {
    case "month":
      return new Date(now.getFullYear(), now.getMonth(), 1);
    case "quarter":
      return new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
    case "year":
      return new Date(now.getFullYear(), 0, 1);
    case "d30": {
      const d = new Date(now);
      d.setDate(d.getDate() - 30);
      return d;
    }
    default:
      return null;
  }
}

export default function CompanyRequests() {
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const lo = language === "lo";

  // Live permits from /api/permits, mapped into the legacy CompanyRequest
  // shape that the existing UI consumes. Empty API result renders empty state.
  const { data: remoteRequests } = usePermitRequests();
  const MY_REQUESTS: CompanyRequest[] = useMemo(() => {
    const rows = Array.isArray(remoteRequests) ? remoteRequests : [];
    return rows.slice(0, 100).map((r: any) => {
      const cat: ReqCategory =
        r.category === "quota" ? "quota" :
        r.category === "sales" ? "sales" : "transport";
      const status: ReqStatus =
        r.status === "rejected" ? "rejected" :
        r.status === "completed" ? "approved" :
        r.status === "paid" ? "approved" :
        r.status === "in_transit" ? "approved" :
        r.status === "pending_review" || r.status === "pending" ? "reviewing" :
        "submitted";
      return {
        id: r.id,
        ref: r.ref,
        category: cat,
        mineral: r.mineralType,
        volume: `${formatNumber(r.volumeTon)}t`,
        date: r.submittedDate,
        status,
        location: r.location || "—",
      };
    });
  }, [remoteRequests]);

  const [activeFilter, setActiveFilter] = useState<"all" | ReqCategory>("all");
  const [search, setSearch] = useState("");
  const [detailItem, setDetailItem] = useState<CompanyRequest | null>(null);
  // Real data filters (see reference pattern in app/quota-sales.tsx).
  const [filterStatus, setFilterStatus] = useState<"all" | ReqStatus>("all");
  const [filterMineral, setFilterMineral] = useState<"all" | string>("all");
  const [filterRange, setFilterRange] = useState<RangeKey>("all");
  // Which filter picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "status" | "mineral" | "range">(null);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // Distinct minerals present in the current category view — feeds the mineral
  // picker so options match what's actually on screen.
  const mineralOptions = useMemo(() => {
    const src = activeFilter === "all"
      ? MY_REQUESTS
      : MY_REQUESTS.filter(r => r.category === activeFilter);
    return Array.from(new Set(src.map(r => r.mineral).filter(Boolean))).sort();
  }, [MY_REQUESTS, activeFilter]);

  const filtered = useMemo(() => {
    const lowerBound = rangeLowerBound(filterRange, new Date());
    return MY_REQUESTS.filter(r => {
      if (activeFilter !== "all" && r.category !== activeFilter) return false;
      if (filterStatus !== "all" && r.status !== filterStatus) return false;
      if (filterMineral !== "all" && r.mineral !== filterMineral) return false;
      if (lowerBound) {
        const d = parseReqDate(r.date);
        if (!d || d.getTime() < lowerBound.getTime()) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!r.ref.toLowerCase().includes(q) && !r.mineral.toLowerCase().includes(q) && !r.location.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [MY_REQUESTS, activeFilter, filterStatus, filterMineral, filterRange, search]);

  const pending = MY_REQUESTS.filter(r => r.status === "submitted" || r.status === "reviewing").length;

  // permit_requests only carries quota / sales / transport categories (see
  // categoryFromId in use-permit-requests). Dropping the "license" chip — it
  // could never match a row, so it read as a dead filter.
  const catFilters: { key: "all" | ReqCategory; lo: string; en: string }[] = [
    { key: "all", lo: "ທັງໝົດ", en: "All" },
    { key: "quota", lo: "ໂຄຕ້າ", en: "Quota" },
    { key: "transport", lo: "LP", en: "LP" },
    { key: "sales", lo: "ຈຳໜ່າຍ", en: "Sales" },
  ];

  return (
    <GradientBackground>
      <View style={[st.header, { paddingTop: insets.top + webTop + 12 }]}>
        <Text style={[st.headerLabel, { color: isDark ? "rgba(147,197,253,0.65)" : "rgba(8,145,178,0.55)" }]}>
          {lo ? "ບໍລິສັດ" : "COMPANY"}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={[st.headerTitle, { color: colors.text }]}>{lo ? "ຄຳຂໍຂອງຂ້ອຍ" : "My Requests"}</Text>
            {pending > 0 && (
              <View style={[st.titleBadge, { backgroundColor: "#f59e0b" }]}>
                <Text style={st.titleBadgeText}>{pending}</Text>
              </View>
            )}
          </View>
          <Pressable onPress={haptic} style={[st.newBtn, { backgroundColor: COMPANY_COLOR }]}>
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#fff" }}>{lo ? "ສ້າງໃໝ່" : "New"}</Text>
          </Pressable>
        </View>

        <View style={[st.searchBar, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(8,145,178,0.05)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(8,145,178,0.12)" }]}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput style={[st.searchInput, { color: colors.text }]} placeholder={lo ? "ຄົ້ນຫາ..." : "Search requests..."}
            placeholderTextColor={colors.textMuted} value={search} onChangeText={setSearch} />
          {search.length > 0 && <Pressable onPress={() => setSearch("")} hitSlop={8}><Ionicons name="close-circle" size={16} color={colors.textMuted} /></Pressable>}
        </View>
      </View>

      {/* Category filters — flexGrow:0 keeps this horizontal strip at its
          content height; without it the ScrollView (a direct child of the
          flex:1 column) expands vertically and the chips stretch with it. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ flexDirection: "row", alignItems: "center", paddingHorizontal: H_PAD, gap: 8, paddingBottom: 10 }}>
        {catFilters.map(f => (
          <Pressable key={f.key} onPress={() => { haptic(); setActiveFilter(f.key); setFilterMineral("all"); }}
            style={[st.filterChip, activeFilter === f.key ? { backgroundColor: COMPANY_COLOR, borderColor: COMPANY_COLOR } : { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#fff", borderColor: isDark ? "rgba(255,255,255,0.12)" : "#e2e8f0" }]}>
            <Text style={[st.filterChipText, { color: activeFilter === f.key ? "#fff" : colors.textMuted }]}>{lo ? f.lo : f.en}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Data filters — status / mineral / date-range (open a picker sheet) */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ flexDirection: "row", alignItems: "center", paddingHorizontal: H_PAD, gap: 8, paddingBottom: 12 }}>
        {([
          {
            key: "status" as const,
            icon: "shield-checkmark-outline" as const,
            active: filterStatus !== "all",
            label: filterStatus === "all"
              ? (lo ? "ສະຖານະ" : "Status")
              : (lo ? STATUS_CFG[filterStatus].lo : STATUS_CFG[filterStatus].en),
          },
          {
            key: "mineral" as const,
            icon: "diamond-outline" as const,
            active: filterMineral !== "all",
            label: filterMineral === "all" ? (lo ? "ແຮ່ທາດ" : "Mineral") : filterMineral,
          },
          {
            key: "range" as const,
            icon: "calendar-outline" as const,
            active: filterRange !== "all",
            label: filterRange === "all"
              ? (lo ? "ຊ່ວງວັນທີ" : "Date range")
              : (lo ? RANGE_CFG[filterRange].lo : RANGE_CFG[filterRange].en),
          },
        ]).map(chip => (
          <Pressable
            key={chip.key}
            onPress={() => { haptic(); setFilterSheet(chip.key); }}
            style={[
              st.dataChip,
              chip.active
                ? { backgroundColor: COMPANY_COLOR + "18", borderColor: COMPANY_COLOR }
                : { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#fff", borderColor: isDark ? "rgba(255,255,255,0.12)" : "#e2e8f0" },
            ]}
          >
            <Ionicons name={chip.icon} size={13} color={chip.active ? COMPANY_COLOR : colors.textMuted} />
            <Text style={[st.dataChipText, { color: chip.active ? COMPANY_COLOR : colors.textMuted }]} numberOfLines={1}>
              {chip.label}
            </Text>
            <Ionicons name="chevron-down" size={11} color={chip.active ? COMPANY_COLOR : colors.textMuted} />
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: insets.bottom + 100, gap: 10 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {filtered.length === 0 ? (
          <View style={st.empty}>
            <View style={[st.emptyIcon, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#f4f5f7" }]}>
              <Ionicons name="document-outline" size={28} color={colors.textMuted} />
            </View>
            <Text style={[st.emptyText, { color: colors.textMuted }]}>{lo ? "ບໍ່ພົບຄຳຂໍ" : "No requests found"}</Text>
          </View>
        ) : (
          filtered.map(req => {
            const sc = STATUS_CFG[req.status];
            const cc = CAT_CFG[req.category];
            return (
              <GlassCard key={req.id} style={{ borderLeftWidth: req.status === "rejected" ? 3 : 0, borderLeftColor: "#dc2626" }}>
                <Pressable onPress={() => { haptic(); setDetailItem(req); }}>
                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                    <View style={[st.catIcon, { backgroundColor: cc.color + "14" }]}>
                      <Ionicons name={cc.icon} size={20} color={cc.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <View style={{ backgroundColor: cc.color + "14", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                          <Text style={{ fontSize: 9, fontWeight: "700", color: cc.color }}>{lo ? cc.lo : cc.en}</Text>
                        </View>
                        <Text style={[{ fontSize: 13, fontWeight: "700" }, { color: colors.text }]}>{req.ref}</Text>
                      </View>
                      <Text style={[{ fontSize: 12, marginTop: 2 }, { color: colors.textMuted }]} numberOfLines={1}>{req.mineral} · {formatNumber(req.volume)}</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
                        <Ionicons name="location-outline" size={11} color={colors.textMuted} />
                        <Text style={[{ fontSize: 11 }, { color: colors.textMuted }]} numberOfLines={1}>{req.location}</Text>
                      </View>
                    </View>
                    <View style={[{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 9, backgroundColor: sc.bg }]}>
                      <Text style={{ fontSize: 10, fontWeight: "700", color: sc.color }}>{lo ? sc.lo : sc.en}</Text>
                    </View>
                  </View>
                  {req.note && (
                    <View style={{ flexDirection: "row", gap: 6, marginTop: 8, backgroundColor: "rgba(220,38,38,0.07)", borderRadius: 8, padding: 8 }}>
                      <Ionicons name="information-circle" size={14} color="#dc2626" />
                      <Text style={{ fontSize: 11, color: "#dc2626", flex: 1 }}>{req.note}</Text>
                    </View>
                  )}
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }}>
                    <Text style={[{ fontSize: 11 }, { color: colors.textMuted }]}>{req.date}</Text>
                    <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                  </View>
                </Pressable>
              </GlassCard>
            );
          })
        )}
      </ScrollView>

      {/* Detail modal */}
      {detailItem && (
        <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setDetailItem(null)}>
          <View style={{ flex: 1, backgroundColor: isDark ? "#0a0e1f" : "#f4f6fb" }}>
            <View style={{ width: 38, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 12, marginBottom: 8, backgroundColor: isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.15)" }} />
            <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)" }}>
              <Pressable onPress={() => setDetailItem(null)} hitSlop={8} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="chevron-down" size={22} color={colors.text} />
              </Pressable>
              <Text style={{ flex: 1, textAlign: "center", fontSize: 16, fontWeight: "700", color: colors.text }}>{detailItem.ref}</Text>
              <View style={{ width: 40 }} />
            </View>
            <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
              {/* Approval timeline */}
              <GlassCard>
                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.text, marginBottom: 14 }}>
                  {lo ? "ຂັ້ນຕອນການອະນຸມັດ" : "Approval Timeline"}
                </Text>
                {[
                  { lo: "ສ້າງຄຳຂໍ", en: "Created", done: true },
                  { lo: "ສົ່ງໃຫ້ກວດ", en: "Submitted", done: ["submitted", "reviewing", "approved", "rejected"].includes(detailItem.status) },
                  { lo: "ກວດສອບ", en: "Under Review", done: ["reviewing", "approved", "rejected"].includes(detailItem.status) },
                  { lo: "ຕັດສິນໃຈ", en: "Decision", done: ["approved", "rejected"].includes(detailItem.status) },
                ].map((step, i) => (
                  <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 }}>
                    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: step.done ? STATUS_CFG[detailItem.status].bg : (isDark ? "rgba(255,255,255,0.07)" : "#f1f5f9"), alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name={step.done ? "checkmark" : "ellipse-outline"} size={14} color={step.done ? STATUS_CFG[detailItem.status].color : colors.textMuted} />
                    </View>
                    <Text style={{ fontSize: 13, color: step.done ? colors.text : colors.textMuted, fontWeight: step.done ? "600" : "400" }}>
                      {lo ? step.lo : step.en}
                    </Text>
                  </View>
                ))}
              </GlassCard>

              <GlassCard>
                {[
                  { label: lo ? "ປະເພດ" : "Category", value: lo ? CAT_CFG[detailItem.category].lo : CAT_CFG[detailItem.category].en },
                  { label: lo ? "ແຮ່ທາດ" : "Mineral", value: detailItem.mineral },
                  { label: lo ? "ປະລິມານ" : "Volume", value: detailItem.volume },
                  { label: lo ? "ສະຖານທີ່" : "Location", value: detailItem.location },
                  { label: lo ? "ວັນທີ" : "Date", value: detailItem.date },
                ].map((row, i) => (
                  <View key={i} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)" }}>
                    <Text style={{ fontSize: 13, color: colors.textMuted }}>{row.label}</Text>
                    <Text style={{ fontSize: 13, fontWeight: "600", color: colors.text }}>{row.value}</Text>
                  </View>
                ))}
              </GlassCard>

              {detailItem.status === "draft" && (
                <Pressable onPress={() => { haptic(); setDetailItem(null); }} style={({ pressed }) => [{ backgroundColor: COMPANY_COLOR, borderRadius: 16, paddingVertical: 16, alignItems: "center", opacity: pressed ? 0.85 : 1 }]}>
                  <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>{lo ? "ສົ່ງຄຳຂໍ" : "Submit Request"}</Text>
                </Pressable>
              )}
            </ScrollView>
          </View>
        </Modal>
      )}

      {/* Filter picker sheet — Status / Mineral / Date-range */}
      <Modal
        visible={filterSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheet(null)}
      >
        <Pressable style={st.sheetBackdrop} onPress={() => setFilterSheet(null)} />
        <View
          style={[
            st.sheet,
            { backgroundColor: isDark ? "#0f172a" : "#ffffff", paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={[st.sheetHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }]} />
          <Text style={[st.sheetTitle, { color: colors.text }]}>
            {filterSheet === "status"
              ? (lo ? "ເລືອກສະຖານະ" : "Select Status")
              : filterSheet === "mineral"
                ? (lo ? "ເລືອກແຮ່ທາດ" : "Select Mineral")
                : (lo ? "ເລືອກຊ່ວງວັນທີ" : "Select Date Range")}
          </Text>
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {(() => {
              type Opt = { value: string; label: string };
              let current: string;
              let options: Opt[];
              if (filterSheet === "status") {
                current = filterStatus;
                options = [
                  { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                  ...(Object.keys(STATUS_CFG) as ReqStatus[]).map(s => ({
                    value: s,
                    label: lo ? STATUS_CFG[s].lo : STATUS_CFG[s].en,
                  })),
                ];
              } else if (filterSheet === "mineral") {
                current = filterMineral;
                options = [
                  { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                  ...mineralOptions.map(m => ({ value: m, label: m })),
                ];
              } else {
                current = filterRange;
                options = (Object.keys(RANGE_CFG) as RangeKey[]).map(k => ({
                  value: k,
                  label: lo ? RANGE_CFG[k].lo : RANGE_CFG[k].en,
                }));
              }
              return options.map(opt => {
                const selected = current === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptic();
                      if (filterSheet === "status") setFilterStatus(opt.value as "all" | ReqStatus);
                      else if (filterSheet === "mineral") setFilterMineral(opt.value);
                      else setFilterRange(opt.value as RangeKey);
                      setFilterSheet(null);
                    }}
                    style={({ pressed }) => [
                      st.sheetRow,
                      {
                        borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                        backgroundColor: selected
                          ? COMPANY_COLOR + "14"
                          : pressed
                            ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)")
                            : "transparent",
                      },
                    ]}
                  >
                    <Text style={[st.sheetRowText, { color: selected ? COMPANY_COLOR : colors.text }]}>
                      {opt.label}
                    </Text>
                    {selected && <Ionicons name="checkmark" size={18} color={COMPANY_COLOR} />}
                  </Pressable>
                );
              });
            })()}
          </ScrollView>
        </View>
      </Modal>
    </GradientBackground>
  );
}

const st = StyleSheet.create({
  header: { paddingHorizontal: H_PAD, paddingBottom: 12 },
  headerLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 2 },
  headerTitle: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  titleBadge: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, minWidth: 22, alignItems: "center" },
  titleBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  newBtn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 14, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  filterChipText: { fontSize: 12, fontWeight: "700" },
  dataChip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  dataChipText: { fontSize: 12, fontWeight: "700", maxWidth: 140 },
  sheetBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  sheetTitle: { fontSize: 16, fontWeight: "800", marginBottom: 12 },
  sheetRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 12, paddingVertical: 14, borderRadius: 12, borderWidth: 1, marginBottom: 8 },
  sheetRowText: { fontSize: 14, fontWeight: "700", flex: 1 },
  catIcon: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 15, fontWeight: "500" },
});

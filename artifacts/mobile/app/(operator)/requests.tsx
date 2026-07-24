import React, { useState, useMemo } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  Modal,
  TextInput,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { usePermitRequests } from "@/lib/use-permit-requests";
import { formatNumber } from "@/lib/format";

const OPERATOR_COLOR = "#059669";
const H_PAD = 20;

type ReqCategory = "quota" | "transport" | "sales";
type ReqStatus = "pending" | "approved" | "rejected" | "in_transit" | "completed";

interface MineralRequest {
  id: string;
  ref: string;
  category: ReqCategory;
  company: string;
  mineral: string;
  volume: string;
  date: string;
  status: ReqStatus;
  location: string;
  aiRisk: "low" | "medium" | "high";
}

const STATUS_CFG: Record<ReqStatus, { color: string; bg: string; lo: string; en: string; icon: keyof typeof Ionicons.glyphMap }> = {
  pending:    { color: "#f59e0b", bg: "rgba(245,158,11,0.12)", lo: "ລໍຖ້າ", en: "Pending", icon: "time" },
  approved:   { color: "#059669", bg: "rgba(5,150,105,0.12)", lo: "ອະນຸມັດ", en: "Approved", icon: "checkmark-circle" },
  rejected:   { color: "#dc2626", bg: "rgba(220,38,38,0.12)", lo: "ປະຕິເສດ", en: "Rejected", icon: "close-circle" },
  in_transit: { color: "#3b82f6", bg: "rgba(59,130,246,0.12)", lo: "ໃນການຂົນ", en: "In Transit", icon: "car" },
  completed:  { color: "#1a5ae8", bg: "rgba(26,90,232,0.12)", lo: "ສຳເລັດ", en: "Completed", icon: "checkmark-done-circle" },
};

const CAT_CFG: Record<ReqCategory, { lo: string; en: string; icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  quota:     { lo: "ໂຄຕ້າ", en: "Quota", icon: "bar-chart", color: "#0035BD" },
  transport: { lo: "ຂົນສົ່ງ", en: "Transport", icon: "car", color: "#0891b2" },
  sales:     { lo: "ຈຳໜ່າຍ", en: "Sales", icon: "cash", color: "#059669" },
};

const RISK_CFG = {
  low:    { color: "#059669", bg: "rgba(5,150,105,0.1)", lo: "ຕ່ຳ", en: "Low" },
  medium: { color: "#d97706", bg: "rgba(217,119,6,0.1)", lo: "ກາງ", en: "Med" },
  high:   { color: "#dc2626", bg: "rgba(220,38,38,0.1)", lo: "ສູງ", en: "High" },
};

// ─── Date-range filter (preset, no calendar lib) ──────────────────────────
type DateRangeKey = "all" | "month" | "quarter" | "year" | "d30";

const RANGE_CFG: Record<DateRangeKey, { lo: string; en: string }> = {
  all:     { lo: "ທັງໝົດ",        en: "All" },
  month:   { lo: "ເດືອນນີ້",      en: "This month" },
  quarter: { lo: "ໄຕມາດນີ້",     en: "This quarter" },
  year:    { lo: "ປີນີ້",          en: "This year" },
  d30:     { lo: "30 ວັນຜ່ານມາ",  en: "Last 30 days" },
};

// Rows carry submittedDate as day-first "DD/MM/YYYY" (see mapPermitRequest);
// accept ISO too. Returns null when unparseable so the guard drops the row
// only when a range filter is active — never crashes on null/blank.
function parseRowDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const s = String(raw).trim();
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const d = new Date(year, month - 1, day);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function matchesRange(raw: string | null | undefined, key: DateRangeKey): boolean {
  if (key === "all") return true;
  const d = parseRowDate(raw);
  if (!d) return false;
  const now = new Date();
  if (key === "month") {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }
  if (key === "quarter") {
    return d.getFullYear() === now.getFullYear()
      && Math.floor(d.getMonth() / 3) === Math.floor(now.getMonth() / 3);
  }
  if (key === "year") {
    return d.getFullYear() === now.getFullYear();
  }
  // d30 — within the last 30 days (inclusive)
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - 30);
  return d.getTime() >= cutoff.getTime() && d.getTime() <= now.getTime();
}

export default function OperatorRequests() {
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const lo = language === "lo";

  const [activeFilter, setActiveFilter] = useState<"all" | ReqCategory>("all");
  const [activeStatus, setActiveStatus] = useState<"all" | ReqStatus>("all");
  const [filterMineral, setFilterMineral] = useState<"all" | string>("all");
  const [filterCompany, setFilterCompany] = useState<"all" | string>("all");
  const [filterRange, setFilterRange] = useState<DateRangeKey>("all");
  // Which filter picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "status" | "mineral" | "company" | "range">(null);
  const [detailItem, setDetailItem] = useState<MineralRequest | null>(null);
  const [search, setSearch] = useState("");

  // Live permit feed — /api/permits returns all categories (transport/quota/
  // sales) under one table; we map to MineralRequest shape for the existing UI.
  const { data: remotePermits } = usePermitRequests();
  const REQUESTS: MineralRequest[] = useMemo(() => {
    const rows = Array.isArray(remotePermits) ? remotePermits : [];
    return rows.slice(0, 50).map((r: any) => {
      const cat: ReqCategory =
        r.category === "quota" ? "quota" : r.category === "sales" ? "sales" : "transport";
      const status: ReqStatus =
        r.status === "rejected" ? "rejected" :
        r.status === "completed" ? "completed" :
        r.status === "in_transit" ? "in_transit" :
        r.status === "paid" ? "approved" : "pending";
      return {
        id: r.id,
        ref: r.ref,
        category: cat,
        company: r.companyName,
        mineral: r.mineralType,
        volume: `${formatNumber(r.volumeTon)}t`,
        date: r.submittedDate,
        status,
        location: r.location || "—",
        aiRisk: (r.aiRisk ?? "low") as "low" | "medium" | "high",
      };
    });
  }, [remotePermits]);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // Distinct minerals / companies present in the current data — feed the
  // pickers so options always match what's actually on screen.
  const mineralOptions = useMemo(
    () => Array.from(new Set(REQUESTS.map(r => r.mineral).filter(Boolean))).sort(),
    [REQUESTS],
  );
  const companyOptions = useMemo(
    () => Array.from(new Set(REQUESTS.map(r => r.company).filter(Boolean))).sort(),
    [REQUESTS],
  );

  const filtered = useMemo(() => {
    return REQUESTS.filter(r => {
      if (activeFilter !== "all" && r.category !== activeFilter) return false;
      if (activeStatus !== "all" && r.status !== activeStatus) return false;
      if (filterMineral !== "all" && r.mineral !== filterMineral) return false;
      if (filterCompany !== "all" && r.company !== filterCompany) return false;
      if (!matchesRange(r.date, filterRange)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!r.ref.toLowerCase().includes(q) && !r.company.toLowerCase().includes(q) && !r.mineral.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [REQUESTS, activeFilter, activeStatus, filterMineral, filterCompany, filterRange, search]);

  const pendingCount = REQUESTS.filter(r => r.status === "pending").length;

  const catFilters: { key: "all" | ReqCategory; lo: string; en: string }[] = [
    { key: "all", lo: "ທັງໝົດ", en: "All" },
    { key: "transport", lo: "ຂົນສົ່ງ", en: "Transport" },
    { key: "quota", lo: "ໂຄຕ້າ", en: "Quota" },
    { key: "sales", lo: "ຈຳໜ່າຍ", en: "Sales" },
  ];

  return (
    <GradientBackground>
      <View style={[st.header, { paddingTop: insets.top + webTop + 12 }]}>
        <View style={st.titleRow}>
          <View>
            <Text style={[st.headerLabel, { color: isDark ? "rgba(52,211,153,0.65)" : "rgba(5,150,105,0.55)" }]}>
              {lo ? "ຜູ້ດຳເນີນງານ" : "OPERATOR"}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={[st.headerTitle, { color: colors.text }]}>{lo ? "ຄຳຂໍ" : "Requests"}</Text>
              {pendingCount > 0 && (
                <View style={st.titleBadge}>
                  <Text style={st.titleBadgeText}>{formatNumber(pendingCount)}</Text>
                </View>
              )}
            </View>
          </View>
        </View>
        <View style={[st.searchBar, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(5,150,105,0.05)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(5,150,105,0.12)" }]}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput style={[st.searchInput, { color: colors.text }]} placeholder={lo ? "ຄົ້ນຫາ..." : "Search..."}
            placeholderTextColor={colors.textMuted} value={search} onChangeText={setSearch} />
          {search.length > 0 && <Pressable onPress={() => setSearch("")} hitSlop={8}><Ionicons name="close-circle" size={16} color={colors.textMuted} /></Pressable>}
        </View>
      </View>

      {/* Category filters — flexGrow:0 keeps this horizontal strip at its
          content height; without it the ScrollView (a direct child of the
          flex:1 column) expands vertically and the chips stretch with it. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ flexDirection: "row", alignItems: "center", paddingHorizontal: H_PAD, gap: 8, paddingBottom: 12 }}>
        {catFilters.map(f => (
          <Pressable key={f.key} onPress={() => { haptic(); setActiveFilter(f.key); setFilterMineral("all"); setFilterCompany("all"); }}
            style={[st.filterChip, activeFilter === f.key ? { backgroundColor: OPERATOR_COLOR, borderColor: OPERATOR_COLOR } : { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#fff", borderColor: isDark ? "rgba(255,255,255,0.12)" : "#e2e8f0" }]}>
            <Text style={[st.filterChipText, { color: activeFilter === f.key ? "#fff" : colors.textMuted }]}>{lo ? f.lo : f.en}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Data filter chips — Status / Mineral / Company / Date-range. Each
          opens a bottom-sheet picker; an active filter tints the chip and
          shows the selected value. All four feed the `filtered` predicate. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ flexDirection: "row", alignItems: "center", paddingHorizontal: H_PAD, gap: 8, paddingBottom: 12 }}>
        {([
          {
            key: "status" as const, icon: "shield-checkmark-outline" as const,
            active: activeStatus !== "all",
            label: activeStatus === "all" ? (lo ? "ສະຖານະ" : "Status") : (lo ? STATUS_CFG[activeStatus].lo : STATUS_CFG[activeStatus].en),
          },
          {
            key: "mineral" as const, icon: "diamond-outline" as const,
            active: filterMineral !== "all",
            label: filterMineral === "all" ? (lo ? "ແຮ່ທາດ" : "Mineral") : filterMineral,
          },
          {
            key: "company" as const, icon: "business-outline" as const,
            active: filterCompany !== "all",
            label: filterCompany === "all" ? (lo ? "ທຸກບໍລິສັດ" : "All companies") : filterCompany,
          },
          {
            key: "range" as const, icon: "calendar-outline" as const,
            active: filterRange !== "all",
            label: filterRange === "all" ? (lo ? "ຊ່ວງວັນທີ" : "Date range") : (lo ? RANGE_CFG[filterRange].lo : RANGE_CFG[filterRange].en),
          },
        ]).map(f => (
          <Pressable key={f.key} onPress={() => { haptic(); setFilterSheet(f.key); }}
            style={[st.dataChip, f.active
              ? { backgroundColor: OPERATOR_COLOR + "15", borderColor: OPERATOR_COLOR }
              : { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#fff", borderColor: isDark ? "rgba(255,255,255,0.12)" : "#e2e8f0" }]}>
            <Ionicons name={f.icon} size={13} color={f.active ? OPERATOR_COLOR : colors.textMuted} />
            <Text style={[st.dataChipText, { color: f.active ? OPERATOR_COLOR : colors.text }]} numberOfLines={1}>{f.label}</Text>
            <Ionicons name="chevron-down" size={11} color={f.active ? OPERATOR_COLOR : colors.textMuted} />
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
            <Text style={[st.emptyText, { color: colors.textMuted }]}>{lo ? "ບໍ່ພົບຂໍ້ມູນ" : "No requests found"}</Text>
          </View>
        ) : (
          filtered.map(req => {
            const sc = STATUS_CFG[req.status];
            const cc = CAT_CFG[req.category];
            const rc = RISK_CFG[req.aiRisk];
            return (
              <GlassCard key={req.id}>
                <Pressable onPress={() => { haptic(); setDetailItem(req); }}>
                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                    <View style={[st.catIcon, { backgroundColor: cc.color + "14" }]}>
                      <Ionicons name={cc.icon} size={20} color={cc.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <Text style={[{ fontSize: 11, fontWeight: "700" }, { color: cc.color }]}>{lo ? cc.lo : cc.en}</Text>
                        <Text style={[{ fontSize: 13, fontWeight: "700" }, { color: colors.text }]}>{req.ref}</Text>
                      </View>
                      <Text style={[{ fontSize: 12 }, { color: colors.textMuted }]} numberOfLines={1}>{req.company} · {req.mineral} {formatNumber(req.volume)}</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 }}>
                        <Ionicons name="location-outline" size={11} color={colors.textMuted} />
                        <Text style={[{ fontSize: 11 }, { color: colors.textMuted }]} numberOfLines={1}>{req.location}</Text>
                      </View>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 5 }}>
                      <View style={[{ paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, backgroundColor: sc.bg }]}>
                        <Text style={{ fontSize: 10, fontWeight: "700", color: sc.color }}>{lo ? sc.lo : sc.en}</Text>
                      </View>
                      <View style={[{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 7, backgroundColor: rc.bg }]}>
                        <Text style={{ fontSize: 9, fontWeight: "700", color: rc.color }}>
                          AI {lo ? rc.lo : rc.en}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }}>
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
              {/* Status badge */}
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={[{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: STATUS_CFG[detailItem.status].bg }]}>
                  <Text style={{ fontWeight: "700", color: STATUS_CFG[detailItem.status].color }}>{lo ? STATUS_CFG[detailItem.status].lo : STATUS_CFG[detailItem.status].en}</Text>
                </View>
                <View style={[{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: RISK_CFG[detailItem.aiRisk].bg }]}>
                  <Text style={{ fontWeight: "700", color: RISK_CFG[detailItem.aiRisk].color }}>AI: {lo ? RISK_CFG[detailItem.aiRisk].lo : RISK_CFG[detailItem.aiRisk].en}</Text>
                </View>
              </View>
              <GlassCard>
                {[
                  { label: lo ? "ບໍລິສັດ" : "Company", value: detailItem.company },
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
            </ScrollView>
          </View>
        </Modal>
      )}

      {/* Filter picker sheet — Status / Mineral / Company / Date-range */}
      <Modal
        visible={filterSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheet(null)}
      >
        <Pressable style={st.sheetBackdrop} onPress={() => setFilterSheet(null)} />
        <View style={[st.sheet, { backgroundColor: isDark ? "#0f172a" : "#ffffff", paddingBottom: insets.bottom + 24 }]}>
          <View style={[st.sheetHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }]} />
          <Text style={[st.sheetTitle, { color: colors.text }]}>
            {filterSheet === "status"  ? (lo ? "ເລືອກສະຖານະ" : "Select Status")
              : filterSheet === "mineral" ? (lo ? "ເລືອກແຮ່ທາດ" : "Select Mineral")
              : filterSheet === "company" ? (lo ? "ເລືອກບໍລິສັດ" : "Select Company")
              : (lo ? "ເລືອກຊ່ວງວັນທີ" : "Select Date Range")}
          </Text>
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {(() => {
              const current: string =
                filterSheet === "status"  ? activeStatus
                : filterSheet === "mineral" ? filterMineral
                : filterSheet === "company" ? filterCompany
                : filterRange;
              const all = { value: "all", label: lo ? "ທັງໝົດ" : "All" };
              const options: { value: string; label: string }[] =
                filterSheet === "status"
                  ? [all, ...(Object.keys(STATUS_CFG) as ReqStatus[]).map(k => ({ value: k, label: lo ? STATUS_CFG[k].lo : STATUS_CFG[k].en }))]
                  : filterSheet === "mineral"
                    ? [all, ...mineralOptions.map(m => ({ value: m, label: m }))]
                    : filterSheet === "company"
                      ? [all, ...companyOptions.map(c => ({ value: c, label: c }))]
                      : (Object.keys(RANGE_CFG) as DateRangeKey[]).map(k => ({ value: k, label: lo ? RANGE_CFG[k].lo : RANGE_CFG[k].en }));
              return options.map(opt => {
                const selected = current === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptic();
                      if (filterSheet === "status") setActiveStatus(opt.value as "all" | ReqStatus);
                      else if (filterSheet === "mineral") setFilterMineral(opt.value);
                      else if (filterSheet === "company") setFilterCompany(opt.value);
                      else setFilterRange(opt.value as DateRangeKey);
                      setFilterSheet(null);
                    }}
                    style={({ pressed }) => [
                      st.sheetRow,
                      {
                        borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                        backgroundColor: selected
                          ? OPERATOR_COLOR + "14"
                          : pressed
                            ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)")
                            : "transparent",
                      },
                    ]}
                  >
                    <Text style={[st.sheetRowText, { color: selected ? OPERATOR_COLOR : colors.text }]} numberOfLines={1}>
                      {opt.label}
                    </Text>
                    {selected && <Ionicons name="checkmark" size={18} color={OPERATOR_COLOR} />}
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
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  headerLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 2 },
  headerTitle: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  titleBadge: { backgroundColor: "#f59e0b", borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, minWidth: 22, alignItems: "center" },
  titleBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 9, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 14, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  filterChipText: { fontSize: 12, fontWeight: "700" },
  dataChip: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, maxWidth: 180 },
  dataChipText: { fontSize: 12, fontWeight: "700" },
  catIcon: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 15, fontWeight: "500" },

  // Filter picker sheet
  sheetBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  sheetTitle: { fontSize: 16, fontWeight: "800", marginBottom: 12 },
  sheetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  sheetRowText: { fontSize: 14, fontWeight: "700", flex: 1 },
});

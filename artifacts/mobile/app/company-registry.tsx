import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  TextInput,
  Modal,
  Image,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import Colors from "@/constants/colors";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiUrl } from "@/lib/query-client";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const H_PAD = 16;

// Generic status → label + colour. Labels fall back to the raw status value so
// any status the API emits still renders sensibly without hardcoding.
const STATUS_CFG: Record<string, { lo: string; en: string; color: string }> = {
  active: { lo: "ໃຊ້ງານ", en: "Active", color: "#059669" },
  verified: { lo: "ຢັ້ງຢືນແລ້ວ", en: "Verified", color: "#0284c7" },
  pending: { lo: "ລໍຖ້າ", en: "Pending", color: "#d97706" },
  pending_verification: { lo: "ລໍຖ້າຢັ້ງຢືນ", en: "Pending Verification", color: "#d97706" },
  suspended: { lo: "ໂຈະ", en: "Suspended", color: "#dc2626" },
  inactive: { lo: "ບໍ່ໃຊ້ງານ", en: "Inactive", color: "#64748b" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected", color: "#dc2626" },
  draft: { lo: "ຮ່າງ", en: "Draft", color: "#94a3b8" },
};

const statusColor = (status: string, fallback: string) =>
  STATUS_CFG[status]?.color ?? fallback;

const statusLabel = (status: string, lo: boolean) => {
  const cfg = STATUS_CFG[status];
  if (cfg) return lo ? cfg.lo : cfg.en;
  return status ? status.replace(/_/g, " ") : lo ? "ບໍ່ມີສະຖານະ" : "Unknown";
};

const absLogo = (logoUrl?: string | null): string | null => {
  if (!logoUrl) return null;
  if (logoUrl.startsWith("/")) return new URL(logoUrl, getApiUrl()).toString();
  return logoUrl;
};

const initials = (name?: string): string => {
  const t = String(name ?? "").trim();
  if (!t) return "?";
  const parts = t.split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]).join("").toUpperCase();
};

interface CompanyRow {
  id: any;
  tin?: string;
  nameLao?: string;
  concessionName?: string;
  province?: string;
  stage?: string;
  status?: string;
  statusType?: string;
  minerals?: string[];
  logoUrl?: string | null;
  email?: string;
  phone?: string;
  director?: string;
}

export default function CompanyRegistryScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const qc = useQueryClient();

  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<CompanyRow | null>(null);
  // Data filters (each defaults to "all" = no filter).
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterProvince, setFilterProvince] = useState<string>("all");
  const [filterMineral, setFilterMineral] = useState<string>("all");
  // Which filter picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "status" | "province" | "mineral">(null);

  const { data: raw, isLoading } = useQuery<any>({
    queryKey: ["/api/companies", "?pageSize=100"],
  });

  const rows: CompanyRow[] = useMemo(() => {
    const list = Array.isArray(raw) ? raw : raw && raw.data ? raw.data : [];
    return Array.isArray(list) ? (list as CompanyRow[]) : [];
  }, [raw]);

  const haptic = useCallback(() => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await qc.invalidateQueries({ queryKey: ["/api/companies", "?pageSize=100"] });
    setRefreshing(false);
  }, [qc]);

  // Distinct provinces / statuses / minerals present in the data — feed the
  // filter pickers so options always match what's actually on screen.
  const provinceOptions = useMemo(
    () => Array.from(new Set(rows.map((c) => String(c.province ?? "").trim()).filter(Boolean))).sort(),
    [rows],
  );
  const statusOptions = useMemo(
    () => Array.from(new Set(rows.map((c) => String(c.status ?? "").trim()).filter(Boolean))).sort(),
    [rows],
  );
  const mineralOptions = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((c) => {
      (Array.isArray(c.minerals) ? c.minerals : []).forEach((m) => {
        const v = String(m ?? "").trim();
        if (v) set.add(v);
      });
    });
    return Array.from(set).sort();
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((c) => {
      const matchSearch =
        !q || [c.nameLao, c.tin, c.province].filter(Boolean).join(" ").toLowerCase().includes(q);
      const matchStatus = filterStatus === "all" || String(c.status ?? "").trim() === filterStatus;
      const matchProvince =
        filterProvince === "all" || String(c.province ?? "").trim() === filterProvince;
      const matchMineral =
        filterMineral === "all" ||
        (Array.isArray(c.minerals) &&
          c.minerals.some((m) => String(m ?? "").trim() === filterMineral));
      return matchSearch && matchStatus && matchProvince && matchMineral;
    });
  }, [rows, search, filterStatus, filterProvince, filterMineral]);

  // Roster KPIs: total + counts grouped by status, derived from the data.
  const kpis = useMemo(() => {
    const counts: Record<string, number> = {};
    rows.forEach((c) => {
      const k = String(c.status ?? "").trim() || "unknown";
      counts[k] = (counts[k] ?? 0) + 1;
    });
    const grouped = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([status, count]) => ({
        key: status,
        label: status === "unknown" ? (lo ? "ອື່ນໆ" : "Other") : statusLabel(status, lo),
        count,
        color: statusColor(status, colors.textMuted),
      }));
    return [
      { key: "__total", label: lo ? "ທັງໝົດ" : "Total", count: rows.length, color: PRIMARY },
      ...grouped,
    ];
  }, [rows, lo, colors.textMuted]);

  const cardBg = isDark ? "rgba(255,255,255,0.05)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

  const openDetail = (c: CompanyRow) => {
    haptic();
    setSelected(c);
  };

  const renderAvatar = (c: CompanyRow, size: number) => {
    const uri = absLogo(c.logoUrl);
    if (uri) {
      return (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: size / 4, backgroundColor: cardBorder }}
        />
      );
    }
    return (
      <View
        style={[
          s.avatarFallback,
          { width: size, height: size, borderRadius: size / 4, backgroundColor: PRIMARY + "18" },
        ]}
      >
        {c.nameLao ? (
          <Text style={[s.avatarInitials, { color: PRIMARY, fontSize: size * 0.34 }]}>
            {initials(c.nameLao)}
          </Text>
        ) : (
          <Ionicons name="business" size={size * 0.42} color={PRIMARY} />
        )}
      </View>
    );
  };

  return (
    <GradientBackground>
      <View style={[s.header, { paddingTop: insets.top + 4 }]}>
        <Pressable
          onPress={() => {
            haptic();
            router.back();
          }}
          style={[s.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)" }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {lo ? "ທະບຽນບໍລິສັດ" : "Company Registry"}
          </Text>
          <Text style={[s.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
            {lo ? "ຄົ້ນຫາ ແລະ ເບິ່ງຂໍ້ມູນບໍລິສັດ" : "Lookup & view company records"}
          </Text>
        </View>
      </View>

      {isLoading && !raw ? (
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={PRIMARY} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: H_PAD, paddingBottom: insets.bottom + 100, gap: 12 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        >
          {/* Search */}
          <View
            style={[
              s.searchBar,
              { backgroundColor: cardBg, borderColor: cardBorder },
            ]}
          >
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={lo ? "ຄົ້ນຫາ ຊື່, TIN, ແຂວງ" : "Search name, TIN, province"}
              placeholderTextColor={colors.textMuted}
              style={[s.searchInput, { color: colors.text }]}
              autoCorrect={false}
              autoCapitalize="none"
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch("")} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </Pressable>
            )}
          </View>

          {/* Filter chips — Status / Province / Mineral */}
          <View style={s.filterRow}>
            {([
              {
                key: "status" as const,
                icon: "shield-checkmark-outline" as const,
                active: filterStatus !== "all",
                label:
                  filterStatus === "all"
                    ? lo
                      ? "ສະຖານະ"
                      : "Status"
                    : statusLabel(filterStatus, lo),
              },
              {
                key: "province" as const,
                icon: "location-outline" as const,
                active: filterProvince !== "all",
                label: filterProvince === "all" ? (lo ? "ແຂວງ" : "Province") : filterProvince,
              },
              {
                key: "mineral" as const,
                icon: "diamond-outline" as const,
                active: filterMineral !== "all",
                label: filterMineral === "all" ? (lo ? "ແຮ່ທາດ" : "Mineral") : filterMineral,
              },
            ]).map((f) => (
              <Pressable
                key={f.key}
                onPress={() => {
                  haptic();
                  setFilterSheet(f.key);
                }}
                style={({ pressed }) => [
                  s.filterChip,
                  f.active
                    ? { backgroundColor: PRIMARY + "15", borderColor: PRIMARY }
                    : { backgroundColor: cardBg, borderColor: cardBorder },
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Ionicons name={f.icon} size={13} color={f.active ? PRIMARY : colors.textMuted} />
                <Text
                  style={[s.filterChipText, { color: f.active ? PRIMARY : colors.text }]}
                  numberOfLines={1}
                >
                  {f.label}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={11}
                  color={f.active ? PRIMARY : colors.textMuted}
                />
              </Pressable>
            ))}
          </View>

          {/* Roster KPIs */}
          <View style={s.kpiGrid}>
            {kpis.map((k) => (
              <View key={k.key} style={[s.kpiCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                <Text style={[s.kpiValue, { color: k.color }]}>{formatNumber(k.count)}</Text>
                <Text style={[s.kpiLabel, { color: colors.textMuted }]} numberOfLines={1}>
                  {k.label}
                </Text>
              </View>
            ))}
          </View>

          {/* Result count */}
          <Text style={[s.sectionHeader, { color: colors.text }]}>
            {lo ? "ບໍລິສັດ" : "Companies"} ({filtered.length})
          </Text>

          {/* List */}
          {filtered.length === 0 ? (
            <View
              style={[
                s.card,
                { backgroundColor: cardBg, borderColor: cardBorder, alignItems: "center", paddingVertical: 28 },
              ]}
            >
              <Ionicons name="business-outline" size={40} color={colors.textMuted} />
              <Text style={[s.muted, { color: colors.textMuted, marginTop: 8 }]}>
                {search
                  ? lo
                    ? "ບໍ່ພົບບໍລິສັດທີ່ກົງ"
                    : "No matching companies"
                  : lo
                  ? "ບໍ່ມີຂໍ້ມູນບໍລິສັດ"
                  : "No companies"}
              </Text>
            </View>
          ) : (
            filtered.map((c) => {
              const minerals = Array.isArray(c.minerals) ? c.minerals : [];
              const stColor = statusColor(String(c.status ?? ""), colors.textMuted);
              return (
                <Pressable
                  key={String(c.id)}
                  onPress={() => openDetail(c)}
                  style={({ pressed }) => [
                    s.card,
                    { backgroundColor: cardBg, borderColor: cardBorder, opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <View style={s.rowTop}>
                    {renderAvatar(c, 44)}
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={s.rowBetween}>
                        <Text style={[s.companyName, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                          {c.nameLao || (lo ? "ບໍ່ມີຊື່" : "Unnamed")}
                        </Text>
                        <View style={[s.statusPill, { backgroundColor: stColor + "1a" }]}>
                          <Text style={[s.statusText, { color: stColor }]} numberOfLines={1}>
                            {statusLabel(String(c.status ?? ""), lo)}
                          </Text>
                        </View>
                      </View>
                      <Text style={[s.muted, { color: colors.textMuted }]} numberOfLines={1}>
                        {[c.province, c.stage].filter(Boolean).join(" · ") || (lo ? "ບໍ່ມີຂໍ້ມູນ" : "—")}
                      </Text>
                      <Text style={[s.tin, { color: colors.textMuted }]} numberOfLines={1}>
                        TIN: {c.tin || "—"}
                      </Text>
                    </View>
                  </View>
                  {minerals.length > 0 && (
                    <View style={s.chipRow}>
                      {minerals.slice(0, 3).map((m, i) => (
                        <View
                          key={i}
                          style={[s.chip, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)" }]}
                        >
                          <Text style={[s.chipText, { color: isDark ? colors.text : PRIMARY }]} numberOfLines={1}>
                            {m}
                          </Text>
                        </View>
                      ))}
                      {minerals.length > 3 && (
                        <Text style={[s.muted, { color: colors.textMuted, alignSelf: "center" }]}>
                          +{minerals.length - 3}
                        </Text>
                      )}
                    </View>
                  )}
                </Pressable>
              );
            })
          )}

          <Text style={[s.footNote, { color: colors.textMuted }]}>
            {lo
              ? "ການແກ້ໄຂ ແລະ KYC ເຕັມຮູບແບບ ເຮັດຢູ່ໜ້າເວັບແອັດມິນ"
              : "Full editing & KYC are managed on the web admin."}
          </Text>
        </ScrollView>
      )}

      {/* Detail modal */}
      <Modal visible={!!selected} transparent animationType="fade" onRequestClose={() => setSelected(null)}>
        <Pressable style={s.backdrop} onPress={() => setSelected(null)}>
          <Pressable
            style={[s.modal, { backgroundColor: isDark ? "#0f1224" : "#ffffff" }]}
            onPress={(e) => e.stopPropagation()}
          >
            {selected && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ alignItems: "center" }}>
                {renderAvatar(selected, 64)}
                <Text style={[s.modalTitle, { color: colors.text }]} numberOfLines={2}>
                  {selected.nameLao || (lo ? "ບໍ່ມີຊື່" : "Unnamed")}
                </Text>
                <View
                  style={[
                    s.statusPill,
                    { backgroundColor: statusColor(String(selected.status ?? ""), colors.textMuted) + "1a", marginBottom: 14 },
                  ]}
                >
                  <Text
                    style={[
                      s.statusText,
                      { color: statusColor(String(selected.status ?? ""), colors.textMuted) },
                    ]}
                  >
                    {statusLabel(String(selected.status ?? ""), lo)}
                  </Text>
                </View>

                <View style={{ width: "100%" }}>
                  {[
                    { label: lo ? "ເລກ TIN" : "TIN", value: selected.tin },
                    { label: lo ? "ແຂວງ" : "Province", value: selected.province },
                    { label: lo ? "ໄລຍະ" : "Stage", value: selected.stage },
                    { label: lo ? "ສຳປະທານ" : "Concession", value: selected.concessionName },
                    { label: lo ? "ຜູ້ອຳນວຍການ" : "Director", value: selected.director },
                    { label: lo ? "ອີເມວ" : "Email", value: selected.email },
                    { label: lo ? "ໂທລະສັບ" : "Phone", value: selected.phone },
                  ].map((f, i) => (
                    <View
                      key={f.label}
                      style={[s.detailRow, i > 0 && { borderTopWidth: 1, borderTopColor: cardBorder }]}
                    >
                      <Text style={[s.detailLabel, { color: colors.textMuted }]}>{f.label}</Text>
                      <Text style={[s.detailValue, { color: colors.text }]} numberOfLines={2}>
                        {f.value || "—"}
                      </Text>
                    </View>
                  ))}
                </View>

                {Array.isArray(selected.minerals) && selected.minerals.length > 0 && (
                  <View style={{ width: "100%", marginTop: 14 }}>
                    <Text style={[s.detailLabel, { color: colors.textMuted, marginBottom: 8 }]}>
                      {lo ? "ແຮ່ທາດ" : "Minerals"}
                    </Text>
                    <View style={s.chipRow}>
                      {selected.minerals.map((m, i) => (
                        <View
                          key={i}
                          style={[s.chip, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)" }]}
                        >
                          <Text style={[s.chipText, { color: isDark ? colors.text : PRIMARY }]}>{m}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                <Text style={[s.footNote, { color: colors.textMuted, marginTop: 16 }]}>
                  {lo
                    ? "ການແກ້ໄຂ ແລະ KYC ເຕັມຮູບແບບ ເຮັດຢູ່ໜ້າເວັບແອັດມິນ"
                    : "Full editing & KYC are managed on the web admin."}
                </Text>

                <Pressable
                  onPress={() => setSelected(null)}
                  style={[s.closeBtn, { borderColor: cardBorder }]}
                >
                  <Text style={[s.closeBtnText, { color: colors.text }]}>{lo ? "ປິດ" : "Close"}</Text>
                </Pressable>
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Filter picker sheet — Status / Province / Mineral */}
      <Modal
        visible={filterSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheet(null)}
      >
        <Pressable style={s.sheetBackdrop} onPress={() => setFilterSheet(null)} />
        <View
          style={[
            s.sheet,
            { backgroundColor: isDark ? "#0f1224" : "#ffffff", paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View
            style={[
              s.sheetHandle,
              { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" },
            ]}
          />
          <Text style={[s.sheetTitle, { color: colors.text }]}>
            {filterSheet === "status"
              ? lo
                ? "ເລືອກສະຖານະ"
                : "Select Status"
              : filterSheet === "province"
              ? lo
                ? "ເລືອກແຂວງ"
                : "Select Province"
              : lo
              ? "ເລືອກແຮ່ທາດ"
              : "Select Mineral"}
          </Text>
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {(() => {
              let current = "all";
              let apply: (v: string) => void = () => {};
              let options: { value: string; label: string }[] = [];
              if (filterSheet === "status") {
                current = filterStatus;
                apply = setFilterStatus;
                options = [
                  { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                  ...statusOptions.map((v) => ({ value: v, label: statusLabel(v, lo) })),
                ];
              } else if (filterSheet === "province") {
                current = filterProvince;
                apply = setFilterProvince;
                options = [
                  { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                  ...provinceOptions.map((v) => ({ value: v, label: v })),
                ];
              } else if (filterSheet === "mineral") {
                current = filterMineral;
                apply = setFilterMineral;
                options = [
                  { value: "all", label: lo ? "ທັງໝົດ" : "All" },
                  ...mineralOptions.map((v) => ({ value: v, label: v })),
                ];
              }
              if (options.length <= 1) {
                return (
                  <View style={s.sheetEmpty}>
                    <Text style={[s.muted, { color: colors.textMuted }]}>
                      {lo ? "ບໍ່ມີຕົວເລືອກ" : "No options"}
                    </Text>
                  </View>
                );
              }
              return options.map((opt) => {
                const isSelected = current === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      haptic();
                      apply(opt.value);
                      setFilterSheet(null);
                    }}
                    style={({ pressed }) => [
                      s.sheetRow,
                      {
                        borderColor: cardBorder,
                        backgroundColor: isSelected
                          ? PRIMARY + "12"
                          : pressed
                          ? isDark
                            ? "rgba(255,255,255,0.05)"
                            : "rgba(0,0,0,0.03)"
                          : "transparent",
                      },
                    ]}
                  >
                    <Text
                      style={[s.sheetRowText, { color: isSelected ? PRIMARY : colors.text }]}
                      numberOfLines={1}
                    >
                      {opt.label}
                    </Text>
                    {isSelected && <Ionicons name="checkmark" size={18} color={PRIMARY} />}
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

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: H_PAD, paddingBottom: 12, gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 18, fontWeight: "800", letterSpacing: -0.2 },
  headerSub: { fontSize: 11, marginTop: 2 },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === "ios" ? 11 : 4,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 4 },
  filterRow: { flexDirection: "row", gap: 8 },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
  },
  filterChipText: { fontSize: 11, fontWeight: "700", flexShrink: 1 },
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
  sheetEmpty: { alignItems: "center", paddingVertical: 24 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8, columnGap: 8 },
  kpiCard: { width: "48.5%", borderRadius: 14, borderWidth: 1, padding: 12, gap: 2 },
  kpiValue: { fontSize: 22, fontWeight: "800", letterSpacing: -0.3 },
  kpiLabel: { fontSize: 11, fontWeight: "500" },
  sectionHeader: { fontSize: 14, fontWeight: "800", marginTop: 6, marginBottom: 2, paddingHorizontal: 2 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  companyName: { fontSize: 15, fontWeight: "700" },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, maxWidth: 130 },
  statusText: { fontSize: 10, fontWeight: "700" },
  muted: { fontSize: 11 },
  tin: { fontSize: 11, fontWeight: "600" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, maxWidth: 150 },
  chipText: { fontSize: 11, fontWeight: "600" },
  avatarFallback: { alignItems: "center", justifyContent: "center" },
  avatarInitials: { fontWeight: "800" },
  footNote: { fontSize: 11, textAlign: "center", paddingHorizontal: 20, lineHeight: 16, marginTop: 4 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", padding: 24 },
  modal: { width: "100%", maxWidth: 400, maxHeight: "85%", borderRadius: 20, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: "800", marginTop: 12, marginBottom: 8, textAlign: "center" },
  detailRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12, paddingVertical: 10 },
  detailLabel: { fontSize: 12, fontWeight: "600" },
  detailValue: { fontSize: 13, fontWeight: "600", flex: 1, textAlign: "right" },
  closeBtn: { marginTop: 18, width: "100%", height: 46, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  closeBtnText: { fontSize: 14, fontWeight: "700" },
});

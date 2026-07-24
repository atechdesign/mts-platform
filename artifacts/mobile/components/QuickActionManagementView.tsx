import React, { useState, useMemo } from "react";
import {
  View,
  StyleSheet,
  Pressable,
  Switch,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText as Text } from "@/components/LaoText";
import { useModules } from "@/lib/module-context";
import { MODULE_GROUPS } from "@/components/ModuleManagementView";
import { useQuickActions, type QuickActionConfig } from "@/lib/quick-action-context";
import Colors from "@/constants/colors";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;

const MODULE_ROUTE_MAP: Record<string, string> = {
  construction_permit: "/construction-permit",
  building_inspection: "/service-detail?serviceId=construction",
  designer_license: "/service-detail?serviceId=construction",
  water_utility: "/water-service",
  water_quality: "/service-detail?serviceId=water",
  garbage_collection: "/garbage-service",
  environmental_report: "/service-detail?serviceId=waste",
  road_permit: "/service-detail?serviceId=road",
  road_maintenance: "/service-detail?serviceId=road",
  project_registration: "/service-detail?serviceId=project",
  pw_payment_module: "/(tabs)/payments",
  complaint_center: "/service-detail?serviceId=complaint",
  consulting_construction: "/service-detail?serviceId=consultant",
  consulting_design: "/service-detail?serviceId=consultant",
  consulting_structural: "/service-detail?serviceId=consultant",
  consulting_environmental: "/service-detail?serviceId=consultant",
  consulting_road: "/service-detail?serviceId=consultant",
  consulting_survey: "/service-detail?serviceId=consultant",
  consulting_water: "/service-detail?serviceId=consultant",
  lvis_reg_renew: "/lvis-verification",
  lvis_new_plate: "/lvis-verification",
  lvis_reg_status: "/lvis-verification",
  lvis_new_license: "/service-detail?serviceId=driver_license",
  lvis_renew_license: "/service-detail?serviceId=driver_license",
  lvis_change_type: "/service-detail?serviceId=driver_license",
  lvis_check_points: "/service-detail?serviceId=driver_license",
  lvis_annual_inspect: "/service-detail?serviceId=inspection_fee",
  lvis_pay_fines: "/service-detail?serviceId=inspection_fee",
  lvis_outstanding: "/service-detail?serviceId=inspection_fee",
  lvis_auction: "/lvis-verification",
  lvis_history_check: "/service-detail?serviceId=buy_sell",
  lvis_doc_copy: "/service-detail?serviceId=buy_sell",
  lvis_insurance: "/service-detail?serviceId=vehicle_service",
  lvis_repair: "/service-detail?serviceId=vehicle_service",
  lvis_roadside: "/service-detail?serviceId=vehicle_service",
  lvis_accident: "/service-detail?serviceId=incident_report",
  lvis_theft: "/service-detail?serviceId=incident_report",
  lvis_track_incident: "/service-detail?serviceId=incident_report",
  lvis_book_inspect: "/service-detail?serviceId=appointment",
  lvis_book_test: "/service-detail?serviceId=appointment",
  lvis_track_queue: "/service-detail?serviceId=appointment",
  lvis_payment_module: "/(tabs)/payments",
  my_garage_module: "/service-detail?serviceId=my_garage",
};

function getRouteForModule(moduleId: string, groupId: string): string {
  if (MODULE_ROUTE_MAP[moduleId]) return MODULE_ROUTE_MAP[moduleId];
  return `/service-detail?serviceId=${groupId}`;
}

export default function QuickActionManagementView() {
  const { language } = useLanguage();
  const lo = language === "lo";
  const { colors, isDark } = useTheme();
  const { modules } = useModules();
  const { quickActions, setQuickActions } = useQuickActions();
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);

  const haptic = (style: any = Haptics.ImpactFeedbackStyle.Medium) => {
    if (Platform.OS !== "web") Haptics.impactAsync(style);
  };

  const enabledModules = useMemo(() => {
    return modules.filter((m) => m.enabled && m.services.some((sv) => sv.audience === "citizen"));
  }, [modules]);

  const qaMap = useMemo(() => {
    const map = new Map<string, QuickActionConfig>();
    for (const qa of quickActions) {
      map.set(qa.moduleId, qa);
    }
    return map;
  }, [quickActions]);

  const groupedModules = useMemo(() => {
    const groups: { group: typeof MODULE_GROUPS[0]; mods: typeof enabledModules }[] = [];
    for (const g of MODULE_GROUPS) {
      const mods = enabledModules.filter((m) => m.groupId === g.id);
      if (mods.length > 0) groups.push({ group: g, mods });
    }
    return groups;
  }, [enabledModules]);

  const enabledCount = quickActions.filter((qa) => qa.enabled).length;
  const totalEnabled = enabledModules.length;

  const toggleModule = (moduleId: string) => {
    haptic(Haptics.ImpactFeedbackStyle.Light);
    const existing = qaMap.get(moduleId);
    if (existing) {
      if (existing.enabled) {
        const updated = quickActions.map((qa) =>
          qa.moduleId === moduleId ? { ...qa, enabled: false } : qa
        );
        setQuickActions(updated);
      } else {
        const updated = quickActions.map((qa) =>
          qa.moduleId === moduleId ? { ...qa, enabled: true } : qa
        );
        setQuickActions(updated);
      }
    } else {
      const mod = enabledModules.find((m) => m.id === moduleId);
      if (!mod) return;
      const group = MODULE_GROUPS.find((g) => g.id === mod.groupId);
      const maxOrder = quickActions.reduce((max, qa) => Math.max(max, qa.order), -1);
      const newAction: QuickActionConfig = {
        id: "qa_" + Date.now().toString() + Math.random().toString(36).substr(2, 5),
        moduleId: mod.id,
        groupId: mod.groupId,
        labelLo: mod.name.lo,
        labelEn: mod.name.en,
        icon: mod.icon,
        color: mod.color || group?.color || PRIMARY,
        route: getRouteForModule(mod.id, mod.groupId),
        enabled: true,
        order: maxOrder + 1,
      };
      setQuickActions([...quickActions, newAction]);
    }
  };

  const enableAll = () => {
    haptic();
    let updated = [...quickActions];
    let maxOrder = updated.reduce((max, qa) => Math.max(max, qa.order), -1);

    for (const mod of enabledModules) {
      const existing = updated.find((qa) => qa.moduleId === mod.id);
      if (existing) {
        if (!existing.enabled) {
          updated = updated.map((qa) =>
            qa.moduleId === mod.id ? { ...qa, enabled: true } : qa
          );
        }
      } else {
        const group = MODULE_GROUPS.find((g) => g.id === mod.groupId);
        maxOrder += 1;
        updated.push({
          id: "qa_" + Date.now().toString() + Math.random().toString(36).substr(2, 5) + mod.id,
          moduleId: mod.id,
          groupId: mod.groupId,
          labelLo: mod.name.lo,
          labelEn: mod.name.en,
          icon: mod.icon,
          color: mod.color || group?.color || PRIMARY,
          route: getRouteForModule(mod.id, mod.groupId),
          enabled: true,
          order: maxOrder,
        });
      }
    }
    setQuickActions(updated);
  };

  const disableAll = () => {
    haptic();
    const updated = quickActions.map((qa) => ({ ...qa, enabled: false }));
    setQuickActions(updated);
  };

  const allOn = enabledModules.every((m) => {
    const qa = qaMap.get(m.id);
    return qa && qa.enabled;
  });

  const sortedActive = useMemo(() => {
    return quickActions
      .filter((qa) => qa.enabled && enabledModules.some((m) => m.id === qa.moduleId))
      .sort((a, b) => a.order - b.order);
  }, [quickActions, enabledModules]);

  const enabledModuleIds = useMemo(() => new Set(enabledModules.map((m) => m.id)), [enabledModules]);

  const moveUp = (moduleId: string) => {
    haptic(Haptics.ImpactFeedbackStyle.Light);
    const sorted = [...quickActions]
      .filter((q) => q.enabled && enabledModuleIds.has(q.moduleId))
      .sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((qa) => qa.moduleId === moduleId);
    if (idx <= 0) return;
    const prevOrder = sorted[idx - 1].order;
    const curOrder = sorted[idx].order;
    const updated = quickActions.map((qa) => {
      if (qa.id === sorted[idx - 1].id) return { ...qa, order: curOrder };
      if (qa.moduleId === moduleId) return { ...qa, order: prevOrder };
      return qa;
    });
    setQuickActions(updated);
  };

  const moveDown = (moduleId: string) => {
    haptic(Haptics.ImpactFeedbackStyle.Light);
    const sorted = [...quickActions]
      .filter((q) => q.enabled && enabledModuleIds.has(q.moduleId))
      .sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((qa) => qa.moduleId === moduleId);
    if (idx >= sorted.length - 1) return;
    const nextOrder = sorted[idx + 1].order;
    const curOrder = sorted[idx].order;
    const updated = quickActions.map((qa) => {
      if (qa.id === sorted[idx + 1].id) return { ...qa, order: curOrder };
      if (qa.moduleId === moduleId) return { ...qa, order: nextOrder };
      return qa;
    });
    setQuickActions(updated);
  };

  return (
    <View style={s.container}>
      <View style={[s.statsCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <View style={s.statItem}>
          <Text style={[s.statNum, { color: PRIMARY }]}>{formatNumber(totalEnabled)}</Text>
          <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ບໍລິການ" : "Services"}</Text>
        </View>
        <View style={[s.statDivider, { backgroundColor: colors.divider }]} />
        <View style={s.statItem}>
          <Text style={[s.statNum, { color: "#10b981" }]}>{formatNumber(enabledCount)}</Text>
          <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ເປີດໃຊ້" : "Active"}</Text>
        </View>
        <View style={[s.statDivider, { backgroundColor: colors.divider }]} />
        <View style={s.statItem}>
          <Text style={[s.statNum, { color: colors.textMuted }]}>{totalEnabled - enabledCount}</Text>
          <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ປິດໃຊ້" : "Hidden"}</Text>
        </View>
      </View>

      <View style={s.bulkRow}>
        <Pressable
          style={({ pressed }) => [s.bulkBtn, { backgroundColor: allOn ? (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)") : PRIMARY }, pressed && { opacity: 0.9 }]}
          onPress={allOn ? disableAll : enableAll}
        >
          <Ionicons name={allOn ? "toggle-outline" : "toggle"} size={18} color={allOn ? colors.textMuted : "#fff"} />
          <Text style={[s.bulkBtnText, { color: allOn ? colors.textMuted : "#fff" }]}>
            {allOn ? (lo ? "ປິດທັງໝົດ" : "Disable All") : (lo ? "ເປີດທັງໝົດ" : "Enable All")}
          </Text>
        </Pressable>
      </View>

      <Text style={[s.sectionLabel, { color: colors.textMuted }]}>
        {lo ? "ເລືອກໂມດູນ" : "SELECT MODULES"} ({formatNumber(totalEnabled)})
      </Text>
      <Text style={[s.sectionDesc, { color: colors.textMuted }]}>
        {lo ? "ເປີດ/ປິດ ໂມດູນທີ່ເປີດໃຊ້ຢູ່ໃນເມນູບໍລິການ" : "Toggle modules enabled in the services menu"}
      </Text>

      {groupedModules.map(({ group, mods }) => {
        const isExpanded = expandedGroup === group.id;
        const activeInGroup = mods.filter((m) => {
          const qa = qaMap.get(m.id);
          return qa && qa.enabled;
        }).length;

        return (
          <View key={group.id} style={[s.groupCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Pressable
              style={s.groupRow}
              onPress={() => {
                haptic(Haptics.ImpactFeedbackStyle.Light);
                setExpandedGroup(isExpanded ? null : group.id);
              }}
            >
              <View style={[s.groupIcon, { backgroundColor: group.color + "14" }]}>
                <Ionicons name={group.icon as keyof typeof Ionicons.glyphMap} size={18} color={group.color} />
              </View>
              <View style={s.groupInfo}>
                <Text style={[s.groupName, { color: colors.text }]} numberOfLines={1}>
                  {lo ? group.name.lo : group.name.en}
                </Text>
                <Text style={[s.groupCount, { color: colors.textMuted }]}>
                  {activeInGroup}/{mods.length} {lo ? "ເປີດໃຊ້" : "active"}
                </Text>
              </View>
              <View style={[s.badge, { backgroundColor: activeInGroup > 0 ? "#10b981" + "20" : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)") }]}>
                <Text style={[s.badgeText, { color: activeInGroup > 0 ? "#10b981" : colors.textMuted }]}>
                  {activeInGroup}
                </Text>
              </View>
              <Ionicons
                name={isExpanded ? "chevron-up" : "chevron-down"}
                size={18}
                color={colors.textMuted}
              />
            </Pressable>

            {isExpanded && (
              <View style={[s.groupModules, { borderTopColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)" }]}>
                {mods.map((mod) => {
                  const qa = qaMap.get(mod.id);
                  const isOn = qa ? qa.enabled : false;
                  return (
                    <View key={mod.id} style={[s.moduleRow, { borderBottomColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)" }]}>
                      <View style={[s.moduleIcon, { backgroundColor: mod.color + "14" }]}>
                        <Ionicons name={mod.icon as keyof typeof Ionicons.glyphMap} size={18} color={mod.color} />
                      </View>
                      <View style={s.moduleInfo}>
                        <Text style={[s.moduleName, { color: colors.text }]} numberOfLines={1}>
                          {lo ? mod.name.lo : mod.name.en}
                        </Text>
                        <Text style={[s.moduleDesc, { color: colors.textMuted }]} numberOfLines={1}>
                          {lo ? mod.desc.lo : mod.desc.en}
                        </Text>
                      </View>
                      <Switch
                        value={isOn}
                        onValueChange={() => toggleModule(mod.id)}
                        trackColor={{ false: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)", true: mod.color + "50" }}
                        thumbColor={isOn ? mod.color : isDark ? "#666" : "#ccc"}
                      />
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        );
      })}

      {sortedActive.length > 0 && (
        <>
          <Text style={[s.sectionLabel, { color: colors.textMuted, marginTop: 20 }]}>
            {lo ? "ລຳດັບການສະແດງ" : "DISPLAY ORDER"} ({sortedActive.length})
          </Text>
          {sortedActive.map((action, idx) => {
            const group = MODULE_GROUPS.find((g) => g.id === action.groupId);
            return (
              <View key={action.id} style={[s.orderCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <View style={s.orderNum}>
                  <Text style={[s.orderNumText, { color: PRIMARY }]}>{idx + 1}</Text>
                </View>
                <View style={[s.orderIcon, { backgroundColor: action.color + "14" }]}>
                  <Ionicons name={action.icon as keyof typeof Ionicons.glyphMap} size={16} color={action.color} />
                </View>
                <View style={s.orderInfo}>
                  <Text style={[s.orderName, { color: colors.text }]} numberOfLines={1}>
                    {lo ? action.labelLo : action.labelEn}
                  </Text>
                  <Text style={[s.orderGroup, { color: colors.textMuted }]} numberOfLines={1}>
                    {group ? (lo ? group.name.lo : group.name.en) : ""}
                  </Text>
                </View>
                <View style={s.orderBtns}>
                  <Pressable
                    onPress={() => moveUp(action.moduleId)}
                    style={[s.orderBtn, { opacity: idx === 0 ? 0.3 : 1 }]}
                    disabled={idx === 0}
                  >
                    <Ionicons name="chevron-up" size={18} color={colors.textMuted} />
                  </Pressable>
                  <Pressable
                    onPress={() => moveDown(action.moduleId)}
                    style={[s.orderBtn, { opacity: idx === sortedActive.length - 1 ? 0.3 : 1 }]}
                    disabled={idx === sortedActive.length - 1}
                  >
                    <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
                  </Pressable>
                </View>
              </View>
            );
          })}
        </>
      )}

      {groupedModules.length === 0 && (
        <View style={s.emptyState}>
          <Ionicons name="flash-outline" size={48} color={colors.textMuted} />
          <Text style={[s.emptyText, { color: colors.textMuted }]}>
            {lo ? "ບໍ່ມີໂມດູນເປີດໃຊ້ໃນເມນູບໍລິການ" : "No modules enabled in the services menu"}
          </Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingTop: 8 },
  statsCard: { flexDirection: "row", borderRadius: 14, padding: 14, borderWidth: 1, marginBottom: 14 },
  statItem: { flex: 1, alignItems: "center" },
  statNum: { fontSize: 22, fontWeight: "800" },
  statLabel: { fontSize: 11, marginTop: 2 },
  statDivider: { width: 1, marginHorizontal: 8 },
  bulkRow: { marginBottom: 16 },
  bulkBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 13, borderRadius: 14 },
  bulkBtnText: { fontSize: 14, fontWeight: "700" },
  sectionLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.8, marginBottom: 4, textTransform: "uppercase" },
  sectionDesc: { fontSize: 12, marginBottom: 12 },
  groupCard: { borderRadius: 14, borderWidth: 1, marginBottom: 10, overflow: "hidden" },
  groupRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12 },
  groupIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  groupInfo: { flex: 1, gap: 1 },
  groupName: { fontSize: 13, fontWeight: "700" },
  groupCount: { fontSize: 11 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, minWidth: 28, alignItems: "center" },
  badgeText: { fontSize: 12, fontWeight: "700" },
  groupModules: { borderTopWidth: 1 },
  moduleRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 0.5 },
  moduleIcon: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  moduleInfo: { flex: 1, gap: 1 },
  moduleName: { fontSize: 13, fontWeight: "600" },
  moduleDesc: { fontSize: 10 },
  orderCard: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1, padding: 10, marginBottom: 6 },
  orderNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: "rgba(0,53,189,0.08)", alignItems: "center", justifyContent: "center" },
  orderNumText: { fontSize: 12, fontWeight: "800" },
  orderIcon: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  orderInfo: { flex: 1, gap: 1 },
  orderName: { fontSize: 12, fontWeight: "600" },
  orderGroup: { fontSize: 10 },
  orderBtns: { flexDirection: "column", gap: 2 },
  orderBtn: { padding: 2 },
  emptyState: { alignItems: "center", paddingTop: 40, gap: 12 },
  emptyText: { fontSize: 14, textAlign: "center" },
});

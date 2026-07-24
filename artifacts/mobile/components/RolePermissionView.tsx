import React, { useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Switch,
  Modal,
  TextInput,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText as Text } from "@/components/LaoText";
import Colors from "@/constants/colors";
import { MODULE_GROUPS, type EnhancedModule } from "@/components/ModuleManagementView";
import { usePermissions, ADMIN_MENUS, USER_TABS, type RolePermissionData, type ModulePermission } from "@/lib/permissions-context";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;

export type CustomRole = RolePermissionData;

const ROLE_COLORS = ["#3b82f6", "#0891b2", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#0891b2", "#1a5ae8"];
const ROLE_ICONS = ["person", "shield", "briefcase", "hammer", "eye", "create", "people", "business"];

const createDefaultModulePerms = (modules: EnhancedModule[], allView: boolean, allManage: boolean) =>
  modules.map(m => ({ moduleId: m.id, canView: allView, canManage: allManage }));

const createDefaultMenuPerms = (allEnabled: boolean) =>
  ADMIN_MENUS.map(m => ({ menuId: m.id, enabled: allEnabled }));

const createDefaultTabPerms = (allEnabled: boolean) =>
  USER_TABS.map(t => ({ tabId: t.id, enabled: allEnabled }));

interface Props {
  modules: EnhancedModule[];
}

type TabType = "modules" | "menus" | "tabs";

export function RolePermissionView({ modules }: Props) {
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const lo = language === "lo";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)";
  const inputBorder = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";
  const modalBg = isDark ? "#1a1d35" : "#fff";
  const cardBg = isDark ? "rgba(255,255,255,0.06)" : "#fff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

  const { roles, setRoles } = usePermissions();
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<TabType>("modules");
  const [showCreateRole, setShowCreateRole] = useState(false);
  const [editingRole, setEditingRole] = useState<CustomRole | null>(null);
  const [newRoleLo, setNewRoleLo] = useState("");
  const [newRoleEn, setNewRoleEn] = useState("");
  const [newRoleColor, setNewRoleColor] = useState(ROLE_COLORS[0]);
  const [newRoleIcon, setNewRoleIcon] = useState(ROLE_ICONS[0]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [detailRole, setDetailRole] = useState<CustomRole | null>(null);

  const haptic = (style: any = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== "web") Haptics.impactAsync(style);
  };

  const selectedRole = roles.find(r => r.id === selectedRoleId);

  const toggleModulePerm = (moduleId: string, field: "canView" | "canManage") => {
    haptic();
    setRoles(prev => prev.map(r => {
      if (r.id !== selectedRoleId) return r;
      const updated = r.modulePermissions.map(mp => {
        if (mp.moduleId !== moduleId) return mp;
        if (field === "canManage") {
          const newVal = !mp.canManage;
          return { ...mp, canManage: newVal, canView: newVal ? true : mp.canView };
        }
        const newVal = !mp.canView;
        return { ...mp, canView: newVal, canManage: newVal ? mp.canManage : false };
      });
      return { ...r, modulePermissions: updated };
    }));
  };

  const toggleMenuPerm = (menuId: string) => {
    haptic();
    setRoles(prev => prev.map(r => {
      if (r.id !== selectedRoleId) return r;
      const updated = r.menuPermissions.map(mp =>
        mp.menuId === menuId ? { ...mp, enabled: !mp.enabled } : mp
      );
      return { ...r, menuPermissions: updated };
    }));
  };

  const toggleTabPerm = (tabId: string) => {
    haptic();
    setRoles(prev => prev.map(r => {
      if (r.id !== selectedRoleId) return r;
      const updated = (r.tabPermissions || []).map(tp =>
        tp.tabId === tabId ? { ...tp, enabled: !tp.enabled } : tp
      );
      return { ...r, tabPermissions: updated };
    }));
  };

  const toggleAllTabs = () => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    if (!selectedRole) return;
    const allOn = (selectedRole.tabPermissions || []).every(tp => tp.enabled);
    setRoles(prev => prev.map(r => {
      if (r.id !== selectedRoleId) return r;
      return { ...r, tabPermissions: (r.tabPermissions || []).map(tp => ({ ...tp, enabled: !allOn })) };
    }));
  };

  const toggleAllModules = (field: "canView" | "canManage") => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    if (!selectedRole) return;
    const allOn = selectedRole.modulePermissions.every(mp => mp[field]);
    setRoles(prev => prev.map(r => {
      if (r.id !== selectedRoleId) return r;
      const updated = r.modulePermissions.map(mp => {
        if (field === "canManage") {
          return { ...mp, canManage: !allOn, canView: !allOn ? true : mp.canView };
        }
        return { ...mp, canView: !allOn, canManage: !allOn ? mp.canManage : false };
      });
      return { ...r, modulePermissions: updated };
    }));
  };

  const toggleAllMenus = () => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    if (!selectedRole) return;
    const allOn = selectedRole.menuPermissions.every(mp => mp.enabled);
    setRoles(prev => prev.map(r => {
      if (r.id !== selectedRoleId) return r;
      return { ...r, menuPermissions: r.menuPermissions.map(mp => ({ ...mp, enabled: !allOn })) };
    }));
  };

  const openCreateRole = () => {
    setEditingRole(null);
    setNewRoleLo("");
    setNewRoleEn("");
    setNewRoleColor(ROLE_COLORS[0]);
    setNewRoleIcon(ROLE_ICONS[0]);
    setShowCreateRole(true);
  };

  const openEditRole = (role: CustomRole) => {
    setEditingRole(role);
    setNewRoleLo(role.name.lo);
    setNewRoleEn(role.name.en);
    setNewRoleColor(role.color);
    setNewRoleIcon(role.icon);
    setShowCreateRole(true);
  };

  const saveRole = () => {
    if (!newRoleLo.trim() && !newRoleEn.trim()) return;
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    if (editingRole) {
      setRoles(prev => prev.map(r =>
        r.id === editingRole.id
          ? { ...r, name: { lo: newRoleLo.trim() || newRoleEn.trim(), en: newRoleEn.trim() || newRoleLo.trim() }, color: newRoleColor, icon: newRoleIcon }
          : r
      ));
    } else {
      const newRole: CustomRole = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
        name: { lo: newRoleLo.trim() || newRoleEn.trim(), en: newRoleEn.trim() || newRoleLo.trim() },
        color: newRoleColor,
        icon: newRoleIcon,
        isSystem: false,
        modulePermissions: createDefaultModulePerms(modules, false, false),
        menuPermissions: createDefaultMenuPerms(false),
        tabPermissions: createDefaultTabPerms(true),
      };
      setRoles(prev => [...prev, newRole]);
      setSelectedRoleId(newRole.id);
    }
    setShowCreateRole(false);
  };

  const deleteRole = (roleId: string) => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    setRoles(prev => prev.filter(r => r.id !== roleId));
    if (selectedRoleId === roleId) {
      setSelectedRoleId("");
    }
    setShowDeleteConfirm(null);
  };

  const toggleGroupCollapse = (groupId: string) => {
    haptic();
    setCollapsedGroups(prev => {
      const n = new Set(prev);
      n.has(groupId) ? n.delete(groupId) : n.add(groupId);
      return n;
    });
  };

  const getModulePerm = (moduleId: string): ModulePermission => {
    return selectedRole?.modulePermissions.find(mp => mp.moduleId === moduleId) || { moduleId, canView: false, canManage: false };
  };

  const getMenuPerm = (menuId: string): boolean => {
    return selectedRole?.menuPermissions.find(mp => mp.menuId === menuId)?.enabled || false;
  };

  const viewCount = selectedRole?.modulePermissions.filter(mp => mp.canView).length || 0;
  const manageCount = selectedRole?.modulePermissions.filter(mp => mp.canManage).length || 0;
  const menuCount = selectedRole?.menuPermissions.filter(mp => mp.enabled).length || 0;
  const tabCount = (selectedRole?.tabPermissions || []).filter(tp => tp.enabled).length || 0;

  const getTabPerm = (tabId: string): boolean => {
    return (selectedRole?.tabPermissions || []).find(tp => tp.tabId === tabId)?.enabled !== false;
  };

  const groupedModules = MODULE_GROUPS.filter(g => g.system === "mts").map(group => ({
    ...group,
    modules: modules.filter(m => m.groupId === group.id),
  })).filter(g => g.modules.length > 0);

  const openFullScreenRole = (role: CustomRole) => {
    setSelectedRoleId(role.id);
    setDetailRole(role);
    setActiveTab("modules");
    haptic();
  };

  const closeFullScreenRole = () => {
    setDetailRole(null);
  };

  const renderFullScreenDetail = () => {
    if (!detailRole) return null;
    const dr = roles.find(r => r.id === detailRole.id) || detailRole;
    const drViewCount = dr.modulePermissions.filter(mp => mp.canView).length;
    const drManageCount = dr.modulePermissions.filter(mp => mp.canManage).length;
    const drMenuCount = dr.menuPermissions.filter(mp => mp.enabled).length;
    const drTabCount = (dr.tabPermissions || []).filter(tp => tp.enabled).length;
    const totalModules = modules.filter(m => MODULE_GROUPS.find(g => g.system === "mts" && g.id === m.groupId)).length;

    return (
      <Modal visible={detailRole !== null} transparent={false} animationType="slide" presentationStyle="fullScreen">
        <View style={[s.fsContainer, { backgroundColor: isDark ? "#030912" : "#f0f2f5" }]}>
          <View style={[s.fsTopBar, { backgroundColor: isDark ? "#040a16" : "#fff", borderBottomColor: cardBorder }]}>
            <Pressable onPress={closeFullScreenRole} hitSlop={12} style={s.fsBackBtn}>
              <Ionicons name="arrow-back" size={22} color={colors.text} />
            </Pressable>
            <View style={{ flex: 1, alignItems: "center" }}>
              <Text style={[s.fsTopTitle, { color: colors.text }]}>{dr.name[language]}</Text>
              <Text style={[s.fsTopSub, { color: colors.textSecondary }]}>{dr.name[language === "lo" ? "en" : "lo"]}</Text>
            </View>
            {!dr.isSystem && (
              <Pressable onPress={() => { closeFullScreenRole(); setTimeout(() => openEditRole(dr), 300); }} hitSlop={12} style={s.fsBackBtn}>
                <Ionicons name="create-outline" size={20} color={PRIMARY} />
              </Pressable>
            )}
            {dr.isSystem && <View style={{ width: 40 }} />}
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.fsScrollContent}>
            <View style={s.fsHeaderCard}>
              <View style={[s.detailIconLarge, { backgroundColor: dr.color + "15" }]}>
                <Ionicons name={dr.icon as any} size={32} color={dr.color} />
              </View>
              <Text style={[s.fsRoleName, { color: colors.text }]}>{dr.name[language]}</Text>
              {dr.isSystem && (
                <View style={[s.systemBadge, { backgroundColor: dr.color + "15", marginTop: 6 }]}>
                  <Text style={[s.systemBadgeText, { color: dr.color }]}>{lo ? "ບົດບາດລະບົບ" : "System Role"}</Text>
                </View>
              )}
            </View>

            <View style={s.detailStatsRow}>
              <View style={[s.detailStatBox, { backgroundColor: isDark ? "rgba(16,185,129,0.1)" : "#e6faf2" }]}>
                <Ionicons name="eye" size={18} color="#10b981" />
                <Text style={[s.detailStatNum, { color: "#10b981" }]}>{formatNumber(drViewCount)}</Text>
                <Text style={[s.detailStatLabel, { color: colors.textMuted }]}>{lo ? "ເບິ່ງໄດ້" : "View"}</Text>
              </View>
              <View style={[s.detailStatBox, { backgroundColor: isDark ? "rgba(245,158,11,0.1)" : "#fef3c7" }]}>
                <Ionicons name="settings" size={18} color="#f59e0b" />
                <Text style={[s.detailStatNum, { color: "#f59e0b" }]}>{formatNumber(drManageCount)}</Text>
                <Text style={[s.detailStatLabel, { color: colors.textMuted }]}>{lo ? "ຈັດການ" : "Manage"}</Text>
              </View>
              <View style={[s.detailStatBox, { backgroundColor: isDark ? "rgba(8,145,178,0.1)" : "rgba(8,145,178,0.08)" }]}>
                <Ionicons name="menu" size={18} color="#0891b2" />
                <Text style={[s.detailStatNum, { color: "#0891b2" }]}>{formatNumber(drMenuCount)}</Text>
                <Text style={[s.detailStatLabel, { color: colors.textMuted }]}>{lo ? "ເມນູ" : "Menus"}</Text>
              </View>
              <View style={[s.detailStatBox, { backgroundColor: isDark ? "rgba(59,130,246,0.1)" : "rgba(59,130,246,0.08)" }]}>
                <Ionicons name="apps-outline" size={18} color="#3b82f6" />
                <Text style={[s.detailStatNum, { color: "#3b82f6" }]}>{drTabCount}</Text>
                <Text style={[s.detailStatLabel, { color: colors.textMuted }]}>{lo ? "ແຖບ" : "Tabs"}</Text>
              </View>
            </View>

            <View style={[s.tabBar, { borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)", marginBottom: 14 }]}>
              <Pressable style={[s.tabBtn, activeTab === "modules" && { backgroundColor: PRIMARY }]} onPress={() => { setActiveTab("modules"); haptic(); }}>
                <Ionicons name="apps" size={16} color={activeTab === "modules" ? "#fff" : colors.textMuted} />
                <Text style={[s.tabBtnText, { color: activeTab === "modules" ? "#fff" : colors.textMuted }]}>{lo ? "ໂມດູນ" : "Modules"} ({formatNumber(drViewCount)}/{formatNumber(totalModules)})</Text>
              </Pressable>
              <Pressable style={[s.tabBtn, activeTab === "menus" && { backgroundColor: PRIMARY }]} onPress={() => { setActiveTab("menus"); haptic(); }}>
                <Ionicons name="menu" size={16} color={activeTab === "menus" ? "#fff" : colors.textMuted} />
                <Text style={[s.tabBtnText, { color: activeTab === "menus" ? "#fff" : colors.textMuted }]}>{lo ? "ເມນູ" : "Menus"} ({formatNumber(drMenuCount)}/{ADMIN_MENUS.length})</Text>
              </Pressable>
              <Pressable style={[s.tabBtn, activeTab === "tabs" && { backgroundColor: PRIMARY }]} onPress={() => { setActiveTab("tabs"); haptic(); }}>
                <Ionicons name="apps-outline" size={16} color={activeTab === "tabs" ? "#fff" : colors.textMuted} />
                <Text style={[s.tabBtnText, { color: activeTab === "tabs" ? "#fff" : colors.textMuted }]}>{lo ? "ແຖບ" : "Tabs"} ({drTabCount}/{USER_TABS.length})</Text>
              </Pressable>
            </View>

            {activeTab === "modules" && (
              <View>
                <View style={s.bulkRow}>
                  <Pressable style={[s.bulkBtn, { backgroundColor: isDark ? "rgba(16,185,129,0.15)" : "#e6faf2" }]} onPress={() => toggleAllModules("canView")}>
                    <Ionicons name="eye" size={16} color="#10b981" />
                    <Text style={[s.bulkBtnText, { color: "#10b981" }]}>{lo ? "ເບິ່ງທັງໝົດ" : "View All"}</Text>
                  </Pressable>
                  <Pressable style={[s.bulkBtn, { backgroundColor: isDark ? "rgba(245,158,11,0.15)" : "#fef3c7" }]} onPress={() => toggleAllModules("canManage")}>
                    <Ionicons name="settings" size={16} color="#f59e0b" />
                    <Text style={[s.bulkBtnText, { color: "#f59e0b" }]}>{lo ? "ຈັດການທັງໝົດ" : "Manage All"}</Text>
                  </Pressable>
                </View>

                {groupedModules.map(group => {
                  const collapsed = collapsedGroups.has(group.id);
                  const groupViewCount = group.modules.filter(m => getModulePerm(m.id).canView).length;
                  return (
                    <View key={group.id} style={[s.groupCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                      <Pressable style={s.groupHeader} onPress={() => toggleGroupCollapse(group.id)}>
                        <View style={[s.groupIcon, { backgroundColor: group.color + "15" }]}>
                          <Ionicons name={group.icon as any} size={16} color={group.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[s.groupName, { color: colors.text }]} numberOfLines={1}>{group.name[language]}</Text>
                        </View>
                        <View style={[s.groupBadge, { backgroundColor: groupViewCount > 0 ? "#10b981" + "15" : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)") }]}>
                          <Text style={[s.groupBadgeText, { color: groupViewCount > 0 ? "#10b981" : colors.textMuted }]}>{formatNumber(groupViewCount)}/{group.modules.length}</Text>
                        </View>
                        <Ionicons name={collapsed ? "chevron-forward" : "chevron-down"} size={16} color={colors.textMuted} />
                      </Pressable>
                      {!collapsed && group.modules.map(mod => {
                        const perm = getModulePerm(mod.id);
                        return (
                          <View key={mod.id} style={[s.moduleRow, { borderTopColor: colors.divider }]}>
                            <View style={[s.moduleIcon, { backgroundColor: mod.color + "12" }]}>
                              <Ionicons name={mod.icon as any} size={16} color={mod.color} />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={[s.moduleName, { color: colors.text }]} numberOfLines={1}>{mod.name[language]}</Text>
                            </View>
                            <View style={s.permToggles}>
                              <Pressable
                                style={[s.permToggle, { backgroundColor: perm.canView ? "#10b981" + "15" : (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"), borderColor: perm.canView ? "#10b981" + "40" : "transparent" }]}
                                onPress={() => toggleModulePerm(mod.id, "canView")}
                              >
                                <Ionicons name={perm.canView ? "eye" : "eye-off"} size={14} color={perm.canView ? "#10b981" : colors.textMuted} />
                              </Pressable>
                              <Pressable
                                style={[s.permToggle, { backgroundColor: perm.canManage ? "#f59e0b" + "15" : (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"), borderColor: perm.canManage ? "#f59e0b" + "40" : "transparent" }]}
                                onPress={() => toggleModulePerm(mod.id, "canManage")}
                              >
                                <Ionicons name={perm.canManage ? "settings" : "settings-outline"} size={14} color={perm.canManage ? "#f59e0b" : colors.textMuted} />
                              </Pressable>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  );
                })}

                <View style={s.legendRow}>
                  <View style={s.legendItem}>
                    <Ionicons name="eye" size={14} color="#10b981" />
                    <Text style={[s.legendText, { color: colors.textMuted }]}>{lo ? "ເບິ່ງ" : "View"}</Text>
                  </View>
                  <View style={s.legendItem}>
                    <Ionicons name="settings" size={14} color="#f59e0b" />
                    <Text style={[s.legendText, { color: colors.textMuted }]}>{lo ? "ຈັດການ" : "Manage"}</Text>
                  </View>
                </View>
              </View>
            )}

            {activeTab === "menus" && (
              <View>
                <View style={s.bulkRow}>
                  <Pressable style={[s.bulkBtn, { backgroundColor: isDark ? "rgba(8,145,178,0.15)" : "rgba(8,145,178,0.08)" }]} onPress={toggleAllMenus}>
                    <Ionicons name="checkbox" size={16} color="#0891b2" />
                    <Text style={[s.bulkBtnText, { color: "#0891b2" }]}>{lo ? "ສະຫຼັບທັງໝົດ" : "Toggle All"}</Text>
                  </Pressable>
                </View>
                <View style={[s.menuListCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                  {ADMIN_MENUS.map((menu, idx) => {
                    const enabled = getMenuPerm(menu.id);
                    return (
                      <Pressable key={menu.id} style={[s.menuItem, idx > 0 && { borderTopWidth: 1, borderTopColor: colors.divider }]} onPress={() => toggleMenuPerm(menu.id)}>
                        <View style={[s.menuItemIcon, { backgroundColor: menu.color + "12" }]}>
                          <Ionicons name={menu.icon as any} size={18} color={enabled ? menu.color : colors.textMuted} />
                        </View>
                        <Text style={[s.menuItemText, { color: enabled ? colors.text : colors.textMuted }]}>{menu.name[language]}</Text>
                        <Switch value={enabled} onValueChange={() => toggleMenuPerm(menu.id)} trackColor={{ false: isDark ? "#333" : "#ddd", true: PRIMARY + "80" }} thumbColor={enabled ? PRIMARY : isDark ? "#666" : "#ccc"} />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {activeTab === "tabs" && (
              <View>
                <View style={s.bulkRow}>
                  <Pressable style={[s.bulkBtn, { backgroundColor: isDark ? "rgba(59,130,246,0.15)" : "rgba(59,130,246,0.08)" }]} onPress={toggleAllTabs}>
                    <Ionicons name="checkbox" size={16} color="#3b82f6" />
                    <Text style={[s.bulkBtnText, { color: "#3b82f6" }]}>{lo ? "ສະຫຼັບທັງໝົດ" : "Toggle All"}</Text>
                  </Pressable>
                </View>
                <View style={[s.menuListCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                  {USER_TABS.map((tab, idx) => {
                    const enabled = getTabPerm(tab.id);
                    return (
                      <Pressable key={tab.id} style={[s.menuItem, idx > 0 && { borderTopWidth: 1, borderTopColor: colors.divider }]} onPress={() => toggleTabPerm(tab.id)}>
                        <View style={[s.menuItemIcon, { backgroundColor: tab.color + "12" }]}>
                          <Ionicons name={tab.icon as any} size={18} color={enabled ? tab.color : colors.textMuted} />
                        </View>
                        <Text style={[s.menuItemText, { color: enabled ? colors.text : colors.textMuted }]}>{tab.name[language]}</Text>
                        <Switch value={enabled} onValueChange={() => toggleTabPerm(tab.id)} trackColor={{ false: isDark ? "#333" : "#ddd", true: PRIMARY + "80" }} thumbColor={enabled ? PRIMARY : isDark ? "#666" : "#ccc"} />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {!dr.isSystem && (
              <Pressable
                style={[s.fsDeleteBtn, { backgroundColor: isDark ? "rgba(239,68,68,0.12)" : "rgba(239,68,68,0.06)" }]}
                onPress={() => { closeFullScreenRole(); setTimeout(() => setShowDeleteConfirm(dr.id), 300); }}
              >
                <Ionicons name="trash-outline" size={18} color="#ef4444" />
                <Text style={[s.fsDeleteBtnText, { color: "#ef4444" }]}>{lo ? "ລຶບບົດບາດນີ້" : "Delete This Role"}</Text>
              </Pressable>
            )}

            <View style={{ height: 40 }} />
          </ScrollView>
        </View>
      </Modal>
    );
  };

  return (
    <View style={s.container}>
      <View style={s.sectionHeader}>
        <View style={[s.sectionIconWrap, { backgroundColor: isDark ? "rgba(16,185,129,0.15)" : "rgba(16,185,129,0.08)" }]}>
          <Ionicons name="shield-checkmark" size={22} color="#10b981" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.sectionTitle, { color: colors.text }]}>{lo ? "ຈັດການສິດ & ບົດບາດ" : "Roles & Permissions"}</Text>
          <Text style={[s.sectionSubtitle, { color: colors.textSecondary }]}>{lo ? "ສ້າງບົດບາດ ແລະ ກຳນົດສິດເຂົ້າເຖິງ" : "Create roles and configure access rights"}</Text>
        </View>
      </View>

      <View style={s.statsRow}>
        <View style={[s.statCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <Text style={[s.statNum, { color: PRIMARY }]}>{roles.length}</Text>
          <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ບົດບາດ" : "Roles"}</Text>
        </View>
        <View style={[s.statCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <Text style={[s.statNum, { color: "#10b981" }]}>{formatNumber(viewCount)}</Text>
          <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ເບິ່ງໄດ້" : "Can View"}</Text>
        </View>
        <View style={[s.statCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <Text style={[s.statNum, { color: "#f59e0b" }]}>{formatNumber(manageCount)}</Text>
          <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ຈັດການ" : "Manage"}</Text>
        </View>
        <View style={[s.statCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <Text style={[s.statNum, { color: "#0891b2" }]}>{formatNumber(menuCount)}</Text>
          <Text style={[s.statLabel, { color: colors.textMuted }]}>{lo ? "ເມນູ" : "Menus"}</Text>
        </View>
      </View>

      <Pressable style={[s.createBtn, { backgroundColor: PRIMARY }]} onPress={openCreateRole}>
        <Ionicons name="add-circle" size={20} color="#fff" />
        <Text style={s.createBtnText}>{lo ? "ສ້າງບົດບາດໃໝ່" : "Create New Role"}</Text>
      </Pressable>

      {roles.map(role => {
        const rViewCount = role.modulePermissions.filter(mp => mp.canView).length;
        const rManageCount = role.modulePermissions.filter(mp => mp.canManage).length;
        const rMenuCount = role.menuPermissions.filter(mp => mp.enabled).length;
        const rTabCount = (role.tabPermissions || []).filter(tp => tp.enabled).length;
        const isSelected = selectedRoleId === role.id;
        return (
          <Pressable
            key={role.id}
            style={[s.roleCard, { backgroundColor: cardBg, borderColor: isSelected ? role.color : cardBorder, borderWidth: isSelected ? 1.5 : 1 }]}
            onPress={() => openFullScreenRole(role)}
          >
            <View style={s.roleCardTop}>
              <View style={[s.roleCardIcon, { backgroundColor: role.color + "15" }]}>
                <Ionicons name={role.icon as any} size={22} color={role.color} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={[s.roleCardName, { color: colors.text }]}>{role.name[language]}</Text>
                  {role.isSystem && (
                    <View style={[s.systemBadge, { backgroundColor: role.color + "15" }]}>
                      <Text style={[s.systemBadgeText, { color: role.color }]}>{lo ? "ລະບົບ" : "System"}</Text>
                    </View>
                  )}
                </View>
                <Text style={[s.roleCardSub, { color: colors.textSecondary }]}>
                  {lo ? `${rViewCount} ເບິ່ງ · ${rManageCount} ຈັດການ · ${rMenuCount} ເມນູ` : `${rViewCount} view · ${rManageCount} manage · ${rMenuCount} menus`}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
            <View style={s.roleCardStats}>
              <View style={[s.roleStatPill, { backgroundColor: "#10b981" + "12" }]}>
                <Ionicons name="eye" size={12} color="#10b981" />
                <Text style={[s.roleStatPillText, { color: "#10b981" }]}>{formatNumber(rViewCount)}</Text>
              </View>
              <View style={[s.roleStatPill, { backgroundColor: "#f59e0b" + "12" }]}>
                <Ionicons name="settings" size={12} color="#f59e0b" />
                <Text style={[s.roleStatPillText, { color: "#f59e0b" }]}>{formatNumber(rManageCount)}</Text>
              </View>
              <View style={[s.roleStatPill, { backgroundColor: "#0891b2" + "12" }]}>
                <Ionicons name="menu" size={12} color="#0891b2" />
                <Text style={[s.roleStatPillText, { color: "#0891b2" }]}>{formatNumber(rMenuCount)}</Text>
              </View>
              <View style={[s.roleStatPill, { backgroundColor: "#3b82f6" + "12" }]}>
                <Ionicons name="apps-outline" size={12} color="#3b82f6" />
                <Text style={[s.roleStatPillText, { color: "#3b82f6" }]}>{rTabCount}</Text>
              </View>
            </View>
          </Pressable>
        );
      })}

      {renderFullScreenDetail()}

      <Modal visible={showCreateRole} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={[s.modalSheet, { backgroundColor: modalBg }]}>
            <View style={s.modalHandle} />
            <Text style={[s.modalTitle, { color: colors.text }]}>
              {editingRole ? (lo ? "ແກ້ໄຂບົດບາດ" : "Edit Role") : (lo ? "ສ້າງບົດບາດໃໝ່" : "Create New Role")}
            </Text>

            <View style={s.formGroup}>
              <Text style={[s.formLabel, { color: colors.textSecondary }]}>{lo ? "ຊື່ (ລາວ)" : "Name (Lao)"}</Text>
              <TextInput
                style={[s.formInput, { backgroundColor: inputBg, borderColor: inputBorder, color: colors.text }]}
                value={newRoleLo}
                onChangeText={setNewRoleLo}
                placeholder={lo ? "ຊື່ບົດບາດ" : "Role name in Lao"}
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={s.formGroup}>
              <Text style={[s.formLabel, { color: colors.textSecondary }]}>{lo ? "ຊື່ (ອັງກິດ)" : "Name (English)"}</Text>
              <TextInput
                style={[s.formInput, { backgroundColor: inputBg, borderColor: inputBorder, color: colors.text }]}
                value={newRoleEn}
                onChangeText={setNewRoleEn}
                placeholder={lo ? "ຊື່ເປັນພາສາອັງກິດ" : "Role name in English"}
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={s.formGroup}>
              <Text style={[s.formLabel, { color: colors.textSecondary }]}>{lo ? "ສີ" : "Color"}</Text>
              <View style={s.colorRow}>
                {ROLE_COLORS.map(c => (
                  <Pressable key={c} style={[s.colorDot, { backgroundColor: c, borderWidth: newRoleColor === c ? 3 : 0, borderColor: "#fff" }]} onPress={() => setNewRoleColor(c)}>
                    {newRoleColor === c && <Ionicons name="checkmark" size={14} color="#fff" />}
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={s.formGroup}>
              <Text style={[s.formLabel, { color: colors.textSecondary }]}>{lo ? "ໄອຄອນ" : "Icon"}</Text>
              <View style={s.iconRow}>
                {ROLE_ICONS.map(ic => (
                  <Pressable
                    key={ic}
                    style={[s.iconOption, {
                      backgroundColor: newRoleIcon === ic ? newRoleColor + "15" : (isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)"),
                      borderColor: newRoleIcon === ic ? newRoleColor : "transparent",
                    }]}
                    onPress={() => setNewRoleIcon(ic)}
                  >
                    <Ionicons name={ic as any} size={20} color={newRoleIcon === ic ? newRoleColor : colors.textMuted} />
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={s.modalFooter}>
              <Pressable style={[s.modalBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]} onPress={() => setShowCreateRole(false)}>
                <Text style={[s.modalBtnText, { color: colors.text }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable style={[s.modalBtn, { backgroundColor: PRIMARY }]} onPress={saveRole}>
                <Text style={[s.modalBtnText, { color: "#fff" }]}>{editingRole ? (lo ? "ບັນທຶກ" : "Save") : (lo ? "ສ້າງ" : "Create")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showDeleteConfirm !== null} transparent animationType="fade">
        <View style={[s.modalOverlay, { justifyContent: "center" }]}>
          <View style={[s.confirmModal, { backgroundColor: modalBg }]}>
            <Ionicons name="warning" size={40} color="#ef4444" style={{ marginBottom: 12 }} />
            <Text style={[s.confirmTitle, { color: colors.text }]}>{lo ? "ລຶບບົດບາດ?" : "Delete Role?"}</Text>
            <Text style={[s.confirmDesc, { color: colors.textSecondary }]}>
              {lo ? "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບບົດບາດນີ້?" : "Are you sure you want to delete this role?"}
            </Text>
            <View style={s.confirmBtns}>
              <Pressable style={[s.modalBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]} onPress={() => setShowDeleteConfirm(null)}>
                <Text style={[s.modalBtnText, { color: colors.text }]}>{lo ? "ຍົກເລີກ" : "Cancel"}</Text>
              </Pressable>
              <Pressable style={[s.modalBtn, { backgroundColor: "#ef4444" }]} onPress={() => showDeleteConfirm && deleteRole(showDeleteConfirm)}>
                <Text style={[s.modalBtnText, { color: "#fff" }]}>{lo ? "ລຶບ" : "Delete"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { paddingTop: 4 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  sectionIconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  sectionTitle: { fontSize: 18, fontWeight: "700" as const },
  sectionSubtitle: { fontSize: 13, marginTop: 2 },
  statsRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  statCard: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 14, borderWidth: 1 },
  statNum: { fontSize: 20, fontWeight: "800" as const },
  statLabel: { fontSize: 11, fontWeight: "500" as const, marginTop: 2 },
  createBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, paddingVertical: 13, marginBottom: 14 },
  createBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" as const },
  roleScrollRow: { marginBottom: 14 },
  roleChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  roleChipText: { fontSize: 13, fontWeight: "600" as const },
  systemBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  systemBadgeText: { fontSize: 9, fontWeight: "700" as const },
  selectedRoleCard: { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 14 },
  selectedRoleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  selectedRoleIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  selectedRoleName: { fontSize: 16, fontWeight: "700" as const },
  selectedRoleSub: { fontSize: 12, marginTop: 2 },
  editBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  tabBar: { flexDirection: "row", gap: 8, borderWidth: 1, borderRadius: 14, padding: 3, marginBottom: 14 },
  tabBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12 },
  tabBtnText: { fontSize: 13, fontWeight: "700" as const },
  bulkRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  bulkBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12 },
  bulkBtnText: { fontSize: 12, fontWeight: "600" as const },
  groupCard: { borderRadius: 16, borderWidth: 1, marginBottom: 12, overflow: "hidden" },
  groupHeader: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14 },
  groupIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  groupName: { fontSize: 13, fontWeight: "700" as const },
  groupBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  groupBadgeText: { fontSize: 11, fontWeight: "700" as const },
  moduleRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 1 },
  moduleIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  moduleName: { fontSize: 13, fontWeight: "500" as const },
  permToggles: { flexDirection: "row", gap: 6 },
  permToggle: { width: 36, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  legendRow: { flexDirection: "row", justifyContent: "center", gap: 20, paddingVertical: 12 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendText: { fontSize: 12, fontWeight: "500" as const },
  menuListCard: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  menuItem: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  menuItemIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  menuItemText: { flex: 1, fontSize: 14, fontWeight: "600" as const },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "85%" },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "rgba(128,128,128,0.3)", alignSelf: "center", marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: "700" as const, marginBottom: 16 },
  formGroup: { marginBottom: 14 },
  formLabel: { fontSize: 12, fontWeight: "600" as const, marginBottom: 6 },
  formInput: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  colorRow: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  colorDot: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  iconRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  iconOption: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1.5 },
  modalFooter: { flexDirection: "row", gap: 12, marginTop: 16 },
  modalBtn: { flex: 1, alignItems: "center", paddingVertical: 14, borderRadius: 14 },
  modalBtnText: { fontSize: 14, fontWeight: "700" as const },
  confirmModal: { borderRadius: 20, padding: 24, alignItems: "center", margin: 40 },
  confirmTitle: { fontSize: 18, fontWeight: "700" as const, marginBottom: 8 },
  confirmDesc: { fontSize: 14, textAlign: "center", marginBottom: 20 },
  confirmBtns: { flexDirection: "row", gap: 12, width: "100%" },
  roleCard: { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 10 },
  roleCardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  roleCardIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  roleCardName: { fontSize: 15, fontWeight: "700" as const },
  roleCardSub: { fontSize: 12, marginTop: 2 },
  roleCardStats: { flexDirection: "row", gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(128,128,128,0.1)" },
  roleStatPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  roleStatPillText: { fontSize: 12, fontWeight: "700" as const },
  selectedRoleNameBold: { fontSize: 15, fontWeight: "700" as const, marginTop: 2 },
  detailHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  detailIconLarge: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  detailName: { fontSize: 18, fontWeight: "700" as const },
  detailNameSub: { fontSize: 13, marginTop: 2 },
  detailStatsRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  detailStatBox: { flex: 1, alignItems: "center", paddingVertical: 12, borderRadius: 14 },
  detailStatNum: { fontSize: 22, fontWeight: "800" as const, marginTop: 4 },
  detailStatLabel: { fontSize: 11, fontWeight: "500" as const, marginTop: 2 },
  detailSectionLabel: { fontSize: 13, fontWeight: "700" as const, textTransform: "uppercase" as const, letterSpacing: 0.5, marginBottom: 8 },
  detailEmpty: { fontSize: 13, fontStyle: "italic" as const, marginBottom: 8 },
  detailList: { borderRadius: 14, borderWidth: 1, overflow: "hidden", marginBottom: 4 },
  detailListItem: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 14 },
  detailListIcon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  detailListText: { flex: 1, fontSize: 13, fontWeight: "500" as const },
  detailPermBadge: { width: 24, height: 24, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  fsContainer: { flex: 1 },
  fsTopBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 6, paddingTop: Platform.OS === "web" ? 67 : 50, paddingBottom: 10, borderBottomWidth: 1 },
  fsBackBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 12 },
  fsTopTitle: { fontSize: 15, fontWeight: "700" as const },
  fsTopSub: { fontSize: 11, marginTop: 1 },
  fsScrollContent: { padding: 16 },
  fsHeaderCard: { alignItems: "center", paddingVertical: 16, marginBottom: 12 },
  fsRoleName: { fontSize: 20, fontWeight: "800" as const, marginTop: 10 },
  fsDeleteBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 14, marginTop: 20 },
  fsDeleteBtnText: { fontSize: 14, fontWeight: "600" as const },
});

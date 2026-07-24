import React from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;

const DEPT_COLORS: Record<string, string> = {
  building_control: "#0035BD",
  water_authority: "#06b6d4",
  waste_management: "#10b981",
  road_dept: "#f59e0b",
  urban_planning: "#0891b2",
  finance: "#ef4444",
  transport: "#0ea5e9",
};

const DEPT_KEY_MAP: Record<string, string> = {
  building_control: "buildingControl",
  water_authority: "waterAuthority",
  waste_management: "wasteManagement",
  road_dept: "roadDept",
  urban_planning: "urbanPlanning",
  finance: "finance",
  transport: "transport",
};

/**
 * Organization Info — full-screen detail page styled to match Personal Info.
 *
 * Layout:
 *   - Header: back + title + edit button (read-only here, edit currently
 *     a no-op affordance kept for visual parity)
 *   - Avatar block: org initials in a rounded square + dept pill
 *   - Card 1: Org name + position + department
 *   - Card 2: Contact (phone, email, address)
 *   - Card 3: Employee ID + access level
 */
export default function OrgInfoScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const lo = language === "lo";

  const dept = user?.department || "building_control";
  const isCompany = user?.role === "company";
  // For companies the department palette doesn't apply — use the primary
  // brand colour so the chip reads as "business" rather than as a tinted
  // government dept.
  const deptColor = isCompany ? PRIMARY : (DEPT_COLORS[dept] || PRIMARY);
  const deptTransKey = DEPT_KEY_MAP[dept] || "buildingControl";
  const deptName = isCompany
    ? (lo ? "ບໍລິສັດກໍ່ສ້າງ" : "Construction Company")
    : ((t.officer as any)[deptTransKey] || dept);

  // Org name flips between the ministry label and the company name itself.
  // For the company demo account, firstName + lastName carries the full
  // company name ("ວິສາຫະກິດ ລາວກໍ່ສ້າງ").
  const orgName = isCompany
    ? `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || (lo ? "ວິສາຫະກິດ" : "Company")
    : t.officer.ministryName;
  const companyInfo = (user ?? {}) as any;
  const firstKnown = (...values: unknown[]) => {
    for (const value of values) {
      if (typeof value === "string" && value.trim()) return value.trim();
      if (typeof value === "number") return String(value);
    }
    return "-";
  };

  // Org initials for the avatar — first letters of the two longest words
  // in the org name.
  const initials = (() => {
    const words = orgName.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return isCompany ? "C" : "M";
    if (words.length === 1) return words[0].slice(0, 2);
    return words[0][0] + words[1][0];
  })();

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // Field groups — each rendered as a separate Card to mirror Personal Info.
  // The Org card swaps its rows entirely for company users so the page
  // reads as a business profile (TIN, license, business type) instead of
  // a government employment record.
  const orgFields = isCompany
    ? [
        {
          icon: "storefront-outline" as const,
          label: lo ? "ຊື່ບໍລິສັດ" : "Company Name",
          value: orgName,
        },
        {
          icon: "business-outline" as const,
          label: lo ? "ປະເພດທຸລະກິດ" : "Business Type",
          value: deptName,
        },
        {
          icon: "briefcase-outline" as const,
          label: lo ? "ຕຳແໜ່ງ" : "Position",
          value: lo ? "ຜູ້ຕາງໜ້າບໍລິສັດ" : "Company Representative",
        },
      ]
    : [
        {
          icon: "business-outline" as const,
          label: lo ? "ອົງກອນ" : "Organization",
          value: orgName,
        },
        {
          icon: "briefcase-outline" as const,
          label: lo ? "ຕຳແໜ່ງ" : "Position",
          value: lo ? "ເຈົ້າໜ້າທີ່ກະຊວງ" : "Ministry Officer",
        },
        {
          icon: "people-outline" as const,
          label: lo ? "ກົມ/ພະແນກ" : "Department",
          value: deptName,
        },
      ];

  const contactFields = [
    {
      icon: "call-outline" as const,
      label: lo ? "ເບີໂທ" : "Phone",
      value: user?.phone || "-",
    },
    {
      icon: "mail-outline" as const,
      label: lo ? "ອີເມວ" : "Email",
      value: user?.email || "-",
    },
    {
      icon: "location-outline" as const,
      label: lo ? "ທີ່ຢູ່" : "Address",
      value: user?.address || (lo
        ? (isCompany ? "ບ້ານ ທົ່ງຂັນຄຳ, ເມືອງສີໂຄດຕະບອງ, ນະຄອນຫຼວງວຽງຈັນ" : "ຍັງບໍ່ໄດ້ລະບຸ")
        : (isCompany ? "Thongkhankham, Sikhottabong, Vientiane Capital" : "Not specified")),
    },
  ];

  // The third card switches between an employee badge (officers) and a
  // business registration block (companies). Missing backend fields render
  // as "-" instead of fabricated registry data.
  const accessFields = isCompany
    ? [
        {
          icon: "document-text-outline" as const,
          label: lo ? "ເລກທີ່ຜູ້ເສຍພາສີ (TIN)" : "Tax ID (TIN)",
          value: firstKnown(companyInfo.companyTin, companyInfo.company_tin, companyInfo.tin, companyInfo.taxId, companyInfo.tax_id),
        },
        {
          icon: "shield-checkmark-outline" as const,
          label: lo ? "ໃບອະນຸຍາດທຸລະກິດ" : "Business License",
          value: firstKnown(companyInfo.businessLicense, companyInfo.business_license, companyInfo.licenseNo, companyInfo.license_no),
        },
        {
          icon: "calendar-outline" as const,
          label: lo ? "ປີຈົດທະບຽນ" : "Registered",
          value: firstKnown(companyInfo.registrationYear, companyInfo.registration_year, companyInfo.registrationDate, companyInfo.registration_date),
        },
      ]
    : [
        {
          icon: "id-card-outline" as const,
          label: lo ? "ລະຫັດພະນັກງານ" : "Employee ID",
          value: `EMP-${(user?.phone || "").slice(-4) || "0001"}`,
        },
        {
          icon: "shield-checkmark-outline" as const,
          label: lo ? "ລະດັບການເຂົ້າເຖິງ" : "Access Level",
          value: lo ? "ເຈົ້າໜ້າທີ່ (ລະດັບ 2)" : "Officer (Level 2)",
        },
      ];

  const renderCard = (
    fields: Array<{ icon: keyof typeof Ionicons.glyphMap; label: string; value: string }>,
    keyPrefix: string,
    marginTop = 0,
  ) => (
    <View
      style={[
        st.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.cardBorder,
          marginTop,
        },
      ]}
    >
      {fields.map((field, i) => (
        <View
          key={`${keyPrefix}-${i}`}
          style={[
            st.fieldRow,
            i < fields.length - 1 && {
              borderBottomWidth: 1,
              borderBottomColor: colors.divider,
            },
          ]}
        >
          <View style={[st.fieldIcon, { backgroundColor: PRIMARY + "12" }]}>
            <Ionicons name={field.icon} size={18} color={PRIMARY} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[st.fieldLabel, { color: colors.textMuted }]}>{field.label}</Text>
            <Text style={[st.fieldValue, { color: colors.text }]}>{field.value || "-"}</Text>
          </View>
        </View>
      ))}
    </View>
  );

  return (
    <GradientBackground>
      <View style={[st.header, { paddingTop: insets.top + webTopInset + 8 }]}>
        <Pressable
          onPress={() => { haptic(); router.back(); }}
          style={st.backBtn}
          hitSlop={12}
        >
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[st.headerTitle, { color: colors.text }]}>
          {lo ? "ຂໍ້ມູນອົງກອນ" : "Organization Info"}
        </Text>
        {/* Right-side spacer keeps the title centered. The org-info screen
            is read-only for now — no edit affordance needed. */}
        <View style={st.headerSpacer} />
      </View>

      <ScrollView
        style={st.scroll}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + webBottomInset + 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Avatar block — square initials tile + department pill below */}
        <View style={st.avatarSection}>
          <View
            style={[
              st.avatarTile,
              {
                borderColor: deptColor + "40",
                backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,53,189,0.06)",
              },
            ]}
          >
            <Text style={[st.avatarInitials, { color: deptColor }]}>
              {initials}
            </Text>
          </View>

          <Text style={[st.orgName, { color: colors.text }]} numberOfLines={1}>
            {orgName}
          </Text>

          <View style={[st.deptPill, { backgroundColor: deptColor + "12" }]}>
            <Ionicons name="business" size={12} color={deptColor} />
            <Text style={[st.deptText, { color: deptColor }]}>{deptName}</Text>
          </View>
        </View>

        {renderCard(orgFields, "org")}
        {renderCard(contactFields, "contact", 16)}
        {renderCard(accessFields, "access", 16)}
      </ScrollView>
    </GradientBackground>
  );
}

const st = StyleSheet.create({
  // Header — matches personal-info.tsx layout (back + title + right slot).
  header: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  backBtn: { width: 40, height: 40, alignItems: "center" as const, justifyContent: "center" as const },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: "700" as const, textAlign: "center" as const },
  headerSpacer: { width: 40 },

  scroll: { flex: 1 },

  // Avatar block — rounded square (not a circle) so it reads "organization"
  // not "person", matching the personal-info aesthetic but distinct.
  avatarSection: { alignItems: "center" as const, paddingVertical: 20 },
  avatarTile: {
    width: 96,
    height: 96,
    borderRadius: 22,
    borderWidth: 3,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginBottom: 14,
  },
  avatarInitials: { fontSize: 32, fontWeight: "800" as const, letterSpacing: 1 },
  orgName: { fontSize: 16, fontWeight: "700" as const, marginBottom: 8, textAlign: "center" as const },
  deptPill: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  deptText: { fontSize: 11, fontWeight: "700" as const },

  // Cards — same shape and rhythm as personal-info field cards.
  card: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden" as const,
  },
  fieldRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  fieldIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  fieldLabel: { fontSize: 11, marginBottom: 2 },
  fieldValue: { fontSize: 14, fontWeight: "500" as const },
});

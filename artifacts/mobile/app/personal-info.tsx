import React, { useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  TextInput,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { LaoText as Text } from "@/components/LaoText";
import { GradientBackground } from "@/components/GradientBackground";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;

export default function PersonalInfoScreen() {
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const { user, updateUser } = useAuth();
  const insets = useSafeAreaInsets();
  const lo = language === "lo";
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;

  const [isEditing, setIsEditing] = useState(false);
  const [firstName, setFirstName] = useState(user?.firstName || "");
  const [lastName, setLastName] = useState(user?.lastName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [email, setEmail] = useState(user?.email || "");
  const [address, setAddress] = useState(user?.address || "");
  const [profileImage, setProfileImage] = useState<string | null>(user?.profileImage || null);

  const haptic = (style?: Haptics.ImpactFeedbackStyle) => {
    if (Platform.OS !== "web") Haptics.impactAsync(style || Haptics.ImpactFeedbackStyle.Light);
  };

  const pickImage = async () => {
    haptic();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setProfileImage(result.assets[0].uri);
    }
  };

  const roleLabel = lo ? "ຜູ້ໃຊ້ທົ່ວໄປ" : "General User";

  const toggleEdit = async () => {
    if (isEditing) {
      haptic(Haptics.ImpactFeedbackStyle.Medium);
      await updateUser({
        firstName,
        lastName,
        phone,
        email,
        address,
        profileImage: profileImage || undefined,
      });
    } else {
      haptic();
      setFirstName(user?.firstName || "");
      setLastName(user?.lastName || "");
      setPhone(user?.phone || "");
      setEmail(user?.email || "");
      setAddress(user?.address || "");
      setProfileImage(user?.profileImage || null);
    }
    setIsEditing(!isEditing);
  };

  const infoFields = [
    { icon: "person-outline" as const, label: lo ? "ຊື່" : "First Name", value: firstName, setter: setFirstName, key: "firstName" },
    { icon: "person-outline" as const, label: lo ? "ນາມສະກຸນ" : "Last Name", value: lastName, setter: setLastName, key: "lastName" },
    { icon: "call-outline" as const, label: lo ? "ເບີໂທ" : "Phone", value: phone, setter: setPhone, key: "phone" },
    { icon: "mail-outline" as const, label: lo ? "ອີເມວ" : "Email", value: email, setter: setEmail, key: "email" },
    { icon: "location-outline" as const, label: lo ? "ທີ່ຢູ່" : "Address", value: address, setter: setAddress, key: "address" },
  ];

  return (
    <GradientBackground>
      <View style={[st.header, { paddingTop: insets.top + webTopInset + 8 }]}>
        <Pressable onPress={() => { haptic(); router.back(); }} style={st.backBtn} hitSlop={12}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[st.headerTitle, { color: colors.text }]}>{lo ? "ຂໍ້ມູນສ່ວນຕົວ" : "Personal Info"}</Text>
        <Pressable onPress={toggleEdit} style={st.editBtn} hitSlop={12}>
          <Ionicons name={isEditing ? "checkmark" : "create-outline"} size={20} color={isEditing ? "#10b981" : PRIMARY} />
          <Text style={[st.editBtnText, { color: isEditing ? "#10b981" : PRIMARY }]}>{isEditing ? (lo ? "ບັນທຶກ" : "Save") : (lo ? "ແກ້ໄຂ" : "Edit")}</Text>
        </Pressable>
      </View>

      <ScrollView
        style={st.scroll}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + webBottomInset + 40 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={st.avatarSection}>
          <Pressable onPress={isEditing ? pickImage : undefined} disabled={!isEditing} style={st.avatarWrapper}>
            <View style={[st.avatarCircle, { borderColor: PRIMARY + "30" }]}>
              {profileImage ? (
                <Image source={{ uri: profileImage }} style={st.avatarImage} />
              ) : (
                <Ionicons name="person" size={44} color={PRIMARY} />
              )}
            </View>
            {isEditing && (
              <View style={[st.cameraBtn, { backgroundColor: PRIMARY }]}>
                <Ionicons name="camera" size={14} color="#fff" />
              </View>
            )}
          </Pressable>
          <Text style={[st.userName, { color: colors.text }]}>{[user?.firstName, user?.lastName].filter(Boolean).join(" ") || "-"}</Text>
          <View style={[st.rolePill, { backgroundColor: PRIMARY + "12" }]}>
            <Ionicons name="shield-checkmark" size={12} color={PRIMARY} />
            <Text style={[st.roleText, { color: PRIMARY }]}>{roleLabel}</Text>
          </View>
        </View>

        <View style={[st.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          {infoFields.map((field, i) => (
            <View
              key={field.key}
              style={[
                st.fieldRow,
                i < infoFields.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
              ]}
            >
              <View style={[st.fieldIcon, { backgroundColor: PRIMARY + "12" }]}>
                <Ionicons name={field.icon} size={18} color={PRIMARY} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[st.fieldLabel, { color: colors.textMuted }]}>{field.label}</Text>
                {isEditing ? (
                  <TextInput
                    style={[st.fieldInput, { backgroundColor: colors.inputBg, borderColor: colors.searchBorder, color: colors.text }]}
                    value={field.value}
                    onChangeText={field.setter}
                    placeholder={field.label}
                    placeholderTextColor={colors.textMuted}
                  />
                ) : (
                  <Text style={[st.fieldValue, { color: colors.text }]}>{field.value || "-"}</Text>
                )}
              </View>
            </View>
          ))}
        </View>

        <View style={[st.card, { backgroundColor: colors.card, borderColor: colors.cardBorder, marginTop: 16 }]}>
          <View style={st.fieldRow}>
            <View style={[st.fieldIcon, { backgroundColor: "#10b98112" }]}>
              <Ionicons name="shield-checkmark-outline" size={18} color="#10b981" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[st.fieldLabel, { color: colors.textMuted }]}>{lo ? "ສະຖານະບັນຊີ" : "Account Status"}</Text>
              <View style={[st.statusPill, { backgroundColor: "rgba(16,185,129,0.1)", alignSelf: "flex-start", marginTop: 4 }]}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#10b981" }} />
                <Text style={[st.statusText, { color: "#10b981" }]}>{lo ? "ເປີດໃຊ້ງານ" : "Active"}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={[st.card, { backgroundColor: colors.card, borderColor: colors.cardBorder, marginTop: 16 }]}>
          <View style={st.fieldRow}>
            <View style={[st.fieldIcon, { backgroundColor: "#1a5ae812" }]}>
              <Ionicons name="calendar-outline" size={18} color="#1a5ae8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[st.fieldLabel, { color: colors.textMuted }]}>{lo ? "ວັນທີ່ສະໝັກ" : "Registration Date"}</Text>
              <Text style={[st.fieldValue, { color: colors.text }]}>2025-01-15</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </GradientBackground>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  backBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: "700", textAlign: "center" },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8 },
  editBtnText: { fontSize: 13, fontWeight: "600" },
  scroll: { flex: 1 },
  avatarSection: { alignItems: "center", paddingVertical: 24 },
  avatarWrapper: { position: "relative" as const, marginBottom: 12 },
  avatarCircle: { width: 96, height: 96, borderRadius: 18, borderWidth: 3, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,53,189,0.06)", overflow: "hidden" },
  avatarImage: { width: 96, height: 96, borderRadius: 18 },
  cameraBtn: { position: "absolute" as const, bottom: 0, right: 0, width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },
  userName: { fontSize: 20, fontWeight: "700", marginBottom: 6 },
  rolePill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12 },
  roleText: { fontSize: 12, fontWeight: "600" },
  card: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  fieldRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  fieldIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  fieldLabel: { fontSize: 11, marginBottom: 2 },
  fieldValue: { fontSize: 14, fontWeight: "500" },
  fieldInput: { fontSize: 14, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginTop: 2 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText: { fontSize: 11, fontWeight: "600" },
});

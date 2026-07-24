import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  ActivityIndicator,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, getApiUrl } from "@/lib/query-client";
import { useLanguage } from "@/lib/language-context";

const PRIMARY = "#0035BD";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { colors, isDark } = useTheme();
  const { login, lastUser, clearLastUser } = useAuth();
  const { t, language } = useLanguage();

  const [authMode, setAuthMode] = useState<"password" | "pin" | "otp">("password");
  const [loginMode, setLoginMode] = useState<"phone" | "email">("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isReturningUser = !!lastUser;

  useEffect(() => {
    if (lastUser) {
      if (lastUser.email) {
        setEmail(lastUser.email);
        setLoginMode("email");
      } else if (lastUser.phone) {
        const phoneNum = lastUser.phone.replace("+856 ", "").replace("+856", "");
        setPhone(phoneNum);
        setLoginMode("phone");
      }
      if (lastUser.pinEnabled) {
        setAuthMode("pin");
      } else {
        setAuthMode("password");
      }
    }
  }, [lastUser]);

  const fullPhone = "+856 " + phone;

  const handleLogin = async () => {
    if (authMode === "pin") {
      if (pinInput.length !== 6) {
        setError(language === "lo" ? "ກະລຸນາປ້ອນລະຫັດ PIN 6 ຕົວ" : "Please enter your 6-digit PIN");
        return;
      }
      setLoading(true);
      setError("");
      try {
        const storedPin = await AsyncStorage.getItem("magic_space_pin_" + lastUser?.id);
        if (storedPin !== pinInput) {
          setError(language === "lo" ? "ລະຫັດ PIN ບໍ່ຖືກຕ້ອງ" : "Invalid PIN");
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          setLoading(false);
          return;
        }
        const body = lastUser?.email
          ? { email: lastUser.email, loginWithPin: true, userId: lastUser.id }
          : { phone: lastUser?.phone, loginWithPin: true, userId: lastUser?.id };
        const res = await apiRequest("POST", "/api/auth/login", body);
        const userData = await res.json();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await login(userData);
      } catch (err: any) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setError(language === "lo" ? "ເກີດຂໍ້ຜິດພາດ ກະລຸນາລອງໃໝ່" : "An error occurred, please try again");
      }
      setLoading(false);
      return;
    }

    if (loginMode === "phone" && (!phone.trim() || !password.trim())) {
      setError(language === "lo" ? "ກະລຸນາປ້ອນເບີໂທ ແລະ ລະຫັດຜ່ານ" : "Please enter phone and password");
      return;
    }
    if (loginMode === "email" && (!email.trim() || !password.trim())) {
      setError(language === "lo" ? "ກະລຸນາປ້ອນ Email ແລະ ລະຫັດຜ່ານ" : "Please enter email and password");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const body = loginMode === "email"
        ? { email, password }
        : { phone: fullPhone, password };
      const res = await apiRequest("POST", "/api/auth/login", body);
      const userData = await res.json();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await login(userData);
    } catch (err: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const msg = err.message || "";
      if (msg.includes("401")) {
        setError(language === "lo" ? "ຂໍ້ມູນເຂົ້າສູ່ລະບົບບໍ່ຖືກຕ້ອງ" : "Invalid login credentials");
      } else if (msg.includes("403")) {
        if (msg.includes("ລໍຖ້າ")) {
          setError(language === "lo" ? "ບັນຊີຂອງທ່ານຍັງລໍຖ້າການອະນຸມັດຈາກ Admin" : "Your account is pending admin approval");
        } else {
          setError(language === "lo" ? "ບັນຊີຂອງທ່ານຖືກປະຕິເສດ" : "Your account has been rejected");
        }
      } else {
        setError(language === "lo" ? "ເກີດຂໍ້ຜິດພາດ ກະລຸນາລອງໃໝ່" : "An error occurred, please try again");
      }
    }
    setLoading(false);
  };

  const handleSwitchUser = async () => {
    await clearLastUser();
    setEmail("");
    setPhone("");
    setPassword("");
    setPinInput("");
    setAuthMode("password");
    setLoginMode("phone");
    setError("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const getProfileImageUrl = (imgPath: string | null | undefined) => {
    if (!imgPath) return null;
    if (imgPath.startsWith("http")) return imgPath;
    try {
      const base = getApiUrl();
      return `${base}${imgPath.startsWith("/") ? imgPath.slice(1) : imgPath}`;
    } catch { return null; }
  };
  const lastUserProfileUrl = getProfileImageUrl(lastUser?.profileImage);

  const inputBg = isDark ? "rgba(30,33,50,0.6)" : "rgba(255,255,255,0.2)";
  const inputBorder = isDark ? "rgba(55,60,85,0.5)" : "rgba(255,255,255,0.3)";
  const panelBg = isDark ? "rgba(20,22,38,0.85)" : "rgba(255,255,255,0.4)";
  const panelBorder = isDark ? "rgba(55,60,85,0.4)" : "rgba(255,255,255,0.5)";
  const tabBg = isDark ? "rgba(100,140,255,0.08)" : "rgba(0,53,189,0.05)";
  const tabBorder = isDark ? "rgba(100,140,255,0.15)" : "rgba(0,53,189,0.1)";
  const tabActiveBg = isDark ? "rgba(30,33,50,0.9)" : "#fff";
  const socialBg = isDark ? "rgba(30,33,50,0.6)" : "rgba(255,255,255,0.5)";
  const socialBorder = isDark ? "rgba(55,60,85,0.5)" : "rgba(255,255,255,0.6)";
  const dividerColor = isDark ? "rgba(255,255,255,0.1)" : "rgba(148,163,184,0.3)";

  const tabLabel1 = isReturningUser && lastUser?.pinEnabled
    ? "PIN"
    : t.auth.password;
  const tabLabel2 = "OTP";

  return (
    <View style={[styles.container, { backgroundColor: isDark ? "#0d0f1a" : undefined }]}>
      {!isDark && (
        <LinearGradient
          colors={["#ffffff", "#e0e7ff", "#f3e8ff"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View style={[styles.blob1, { backgroundColor: isDark ? "rgba(0,53,189,0.15)" : "rgba(0,53,189,0.1)" }]} />
      <View style={[styles.blob2, { backgroundColor: isDark ? "rgba(139,92,246,0.1)" : "rgba(168,85,247,0.1)" }]} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: insets.top + webTopInset + 40,
              paddingBottom: insets.bottom + webBottomInset + 40,
            },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <View style={{ flex: 1 }} />
          <View style={styles.logoSection}>
            <Image source={require("../assets/magic-space-logo.png")} style={styles.logoBox} />
            <Text style={[styles.logoTitle, { color: colors.text }]}>Magic Space</Text>
          </View>

          <View style={[styles.glassPanel, { backgroundColor: panelBg, borderColor: panelBorder }]}>
            {isReturningUser ? (
              <View style={styles.returningUserSection}>
                <View style={[styles.returningAvatar, { backgroundColor: isDark ? "rgba(0,53,189,0.15)" : "rgba(0,53,189,0.08)", borderColor: isDark ? "rgba(100,140,255,0.3)" : "rgba(0,53,189,0.2)" }]}>
                  {lastUserProfileUrl ? (
                    <Image source={{ uri: lastUserProfileUrl }} style={styles.returningAvatarImg} />
                  ) : (
                    <Ionicons name="person" size={28} color={PRIMARY} />
                  )}
                </View>
                <Text style={[styles.returningName, { color: colors.text }]}>
                  {lastUser.firstName} {lastUser.lastName}
                </Text>
                <Text style={[styles.returningEmail, { color: colors.textSecondary }]}>
                  {lastUser.email || lastUser.phone}
                </Text>
                <Pressable onPress={handleSwitchUser} style={styles.switchUserBtn}>
                  <Ionicons name="swap-horizontal" size={14} color={PRIMARY} />
                  <Text style={styles.switchUserText}>
                    {language === "lo" ? "ປ່ຽນບັນຊີ" : "Switch account"}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.panelHeader}>
                <Text style={[styles.panelTitle, { color: colors.text }]}>{t.auth.login}</Text>
                <Text style={[styles.panelSubtitle, { color: colors.textSecondary }]}>{language === "lo" ? "ຍິນດີຕ້ອນຮັບສູ່ ERP Super App" : "Welcome to ERP Super App"}</Text>
              </View>
            )}

            {isReturningUser ? (
              <View style={[styles.tabRow, { backgroundColor: tabBg, borderColor: tabBorder }]}>
                <Pressable
                  style={[styles.tab, (authMode === "password" || authMode === "pin") && [styles.tabActive, { backgroundColor: tabActiveBg }]]}
                  onPress={() => {
                    setAuthMode(lastUser?.pinEnabled ? "pin" : "password");
                    setError("");
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <Text style={[styles.tabText, (authMode === "password" || authMode === "pin") ? { color: PRIMARY } : { color: colors.textSecondary }]}>{tabLabel1}</Text>
                </Pressable>
                <Pressable
                  style={[styles.tab, authMode === "otp" && [styles.tabActive, { backgroundColor: tabActiveBg }]]}
                  onPress={() => { setAuthMode("otp"); setError(""); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                >
                  <Text style={[styles.tabText, authMode === "otp" ? { color: PRIMARY } : { color: colors.textSecondary }]}>{tabLabel2}</Text>
                </Pressable>
              </View>
            ) : (
              <View style={[styles.tabRow, { backgroundColor: tabBg, borderColor: tabBorder }]}>
                <Pressable
                  style={[styles.tab, authMode === "password" && [styles.tabActive, { backgroundColor: tabActiveBg }]]}
                  onPress={() => { setAuthMode("password"); setError(""); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                >
                  <Text style={[styles.tabText, authMode === "password" ? { color: PRIMARY } : { color: colors.textSecondary }]}>{t.auth.password}</Text>
                </Pressable>
                <Pressable
                  style={[styles.tab, authMode === "otp" && [styles.tabActive, { backgroundColor: tabActiveBg }]]}
                  onPress={() => { setAuthMode("otp"); setError(""); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                >
                  <Text style={[styles.tabText, authMode === "otp" ? { color: PRIMARY } : { color: colors.textSecondary }]}>OTP</Text>
                </Pressable>
              </View>
            )}

            <View style={styles.formSection}>
              {!isReturningUser && (
                <View style={styles.fieldGroup}>
                  <View style={styles.fieldLabelRow}>
                    <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                      {loginMode === "phone" ? t.auth.phone : "Email"}
                    </Text>
                    <Pressable onPress={() => {
                      setLoginMode(loginMode === "phone" ? "email" : "phone");
                      setError("");
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}>
                      <Text style={styles.forgotText}>
                        {loginMode === "phone" ? (language === "lo" ? "ໃຊ້ Email" : "Use Email") : (language === "lo" ? "ໃຊ້ເບີໂທ" : "Use Phone")}
                      </Text>
                    </Pressable>
                  </View>
                  {loginMode === "phone" ? (
                    <View style={styles.phoneRow}>
                      <View style={[styles.countryCode, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                        <Text style={[styles.countryCodeText, { color: colors.text }]}>+856</Text>
                      </View>
                      <View style={[styles.phoneInput, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                        <TextInput
                          style={[styles.input, { color: colors.text }]}
                          placeholder="20 1234 5678"
                          placeholderTextColor={colors.textMuted}
                          value={phone}
                          onChangeText={(val) => { setPhone(val); setError(""); }}
                          keyboardType="phone-pad"
                          testID="login-phone"
                        />
                      </View>
                    </View>
                  ) : (
                    <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                      <Ionicons name="mail" size={20} color={colors.textMuted} style={styles.inputIcon} />
                      <TextInput
                        style={[styles.input, { color: colors.text }]}
                        placeholder="email@example.com"
                        placeholderTextColor={colors.textMuted}
                        value={email}
                        onChangeText={(val) => { setEmail(val); setError(""); }}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        testID="login-email"
                      />
                    </View>
                  )}
                </View>
              )}

              {authMode === "password" && (
                <View style={styles.fieldGroup}>
                  <View style={styles.fieldLabelRow}>
                    <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t.auth.password}</Text>
                    <Pressable onPress={() => router.push("/forgot-password")}>
                      <Text style={styles.forgotText}>{t.auth.forgotPassword}</Text>
                    </Pressable>
                  </View>
                  <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                    <Ionicons name="lock-closed" size={20} color={colors.textMuted} style={styles.inputIcon} />
                    <TextInput
                      style={[styles.input, { color: colors.text }]}
                      placeholder="••••••••"
                      placeholderTextColor={colors.textMuted}
                      value={password}
                      onChangeText={(val) => { setPassword(val); setError(""); }}
                      secureTextEntry={!showPassword}
                      testID="login-password"
                    />
                    <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                      <Ionicons name={showPassword ? "eye-off" : "eye"} size={20} color={colors.textMuted} />
                    </Pressable>
                  </View>
                  {isReturningUser && lastUser?.pinEnabled && (
                    <Pressable
                      onPress={() => { setAuthMode("pin"); setError(""); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                      style={styles.switchAuthLink}
                    >
                      <Text style={styles.switchAuthText}>
                        {language === "lo" ? "ເຂົ້າດ້ວຍ PIN ແທນ" : "Use PIN instead"}
                      </Text>
                    </Pressable>
                  )}
                </View>
              )}

              {authMode === "pin" && (
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary, marginLeft: 4 }]}>
                    {language === "lo" ? "ລະຫັດ PIN" : "PIN Code"}
                  </Text>
                  <View style={styles.pinDotsRow}>
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <View
                        key={i}
                        style={[
                          styles.pinDotLogin,
                          {
                            backgroundColor: pinInput.length > i ? PRIMARY : (isDark ? "rgba(55,60,85,0.5)" : "rgba(0,0,0,0.08)"),
                            borderColor: pinInput.length === i ? PRIMARY : "transparent",
                          },
                        ]}
                      />
                    ))}
                    <TextInput
                      style={styles.overlayPinInput}
                      value={pinInput}
                      onChangeText={(val) => {
                        const digits = val.replace(/\D/g, "").substring(0, 6);
                        setPinInput(digits);
                        setError("");
                      }}
                      keyboardType="number-pad"
                      maxLength={6}
                      autoFocus
                      testID="login-pin"
                    />
                  </View>
                  <Pressable
                    onPress={() => { setAuthMode("password"); setError(""); setPinInput(""); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                    style={styles.switchAuthLink}
                  >
                    <Text style={styles.switchAuthText}>
                      {language === "lo" ? "ເຂົ້າດ້ວຍລະຫັດຜ່ານແທນ" : "Use password instead"}
                    </Text>
                  </Pressable>
                </View>
              )}

              {authMode === "otp" && (
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{language === "lo" ? "ລະຫັດ OTP" : "OTP Code"}</Text>
                  <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                    <Ionicons name="keypad" size={20} color={colors.textMuted} style={styles.inputIcon} />
                    <TextInput
                      style={[styles.input, { color: colors.text }]}
                      placeholder={language === "lo" ? "ປ້ອນລະຫັດ 6 ຫຼັກ" : "Enter 6-digit code"}
                      placeholderTextColor={colors.textMuted}
                      keyboardType="number-pad"
                      maxLength={6}
                      testID="login-otp"
                    />
                  </View>
                  <Pressable style={styles.sendOtpBtn}>
                    <Text style={styles.sendOtpText}>{language === "lo" ? "ສົ່ງລະຫັດ OTP" : "Send OTP"}</Text>
                  </Pressable>
                </View>
              )}
            </View>

            {error ? (
              <View style={styles.errorContainer}>
                <Ionicons name="alert-circle" size={16} color="#ef4444" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              style={({ pressed }) => [styles.loginBtn, loading && { opacity: 0.7 }, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
              onPress={handleLogin}
              disabled={loading}
              testID="login-button"
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Text style={styles.loginBtnText}>{t.auth.login}</Text>
                  <Ionicons name="log-in-outline" size={20} color="#fff" />
                </>
              )}
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: dividerColor }]} />
              <Text style={[styles.dividerText, { color: colors.textMuted }]}>{language === "lo" ? "ຫຼື ເຂົ້າໃຊ້ດ້ວຍ" : "or login with"}</Text>
              <View style={[styles.dividerLine, { backgroundColor: dividerColor }]} />
            </View>

            <Pressable
              style={({ pressed }) => [styles.googleBtn, { backgroundColor: socialBg, borderColor: socialBorder }, pressed && { opacity: 0.8 }]}
              onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
              testID="google-login"
            >
              <Text style={[styles.googleBtnText, { color: colors.text }]}>{language === "lo" ? "ເຂົ້າສູ່ລະບົບດ້ວຍ AIDC Auth" : "Login with AIDC Auth"}</Text>
            </Pressable>
          </View>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.textSecondary }]}>
              {t.auth.noAccount}{" "}
              <Text style={styles.footerLink} onPress={() => router.push("/register")}>{t.auth.register}</Text>
            </Text>
            <View style={styles.footerLinks}>
              <Text style={[styles.footerSmall, { color: colors.textMuted }]}>{language === "lo" ? "ເງື່ອນໄຂການໃຊ້ງານ" : "Terms of Use"}</Text>
              <Text style={[styles.footerSmall, { color: colors.textMuted }]}>{language === "lo" ? "ນະໂຍບາຍຄວາມເປັນສ່ວນຕົວ" : "Privacy Policy"}</Text>
            </View>
          </View>
          <View style={{ flex: 1 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
  },
  blob1: {
    position: "absolute",
    top: "10%",
    left: "5%",
    width: 300,
    height: 300,
    borderRadius: 150,
    ...Platform.select({ web: { filter: "blur(100px)" }, default: { opacity: 0.5 } }),
  },
  blob2: {
    position: "absolute",
    bottom: "10%",
    right: "5%",
    width: 350,
    height: 350,
    borderRadius: 175,
    ...Platform.select({ web: { filter: "blur(120px)" }, default: { opacity: 0.5 } }),
  },
  logoSection: { alignItems: "center", marginBottom: 28, gap: 8 },
  logoBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: { shadowColor: PRIMARY, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
      android: { elevation: 8 },
      default: {},
    }),
  },
  logoTitle: {
    fontSize: 22,
    fontFamily: "NotoSansLao_700Bold",
    letterSpacing: -0.5,
  },
  glassPanel: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 28,
    gap: 20,
    ...Platform.select({
      ios: { shadowColor: "rgba(31,38,135,0.07)", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 1, shadowRadius: 32 },
      android: { elevation: 4 },
      default: {},
    }),
  },
  panelHeader: { alignItems: "center", gap: 6 },
  panelTitle: { fontSize: 26, fontFamily: "NotoSansLao_700Bold" },
  panelSubtitle: { fontSize: 13, fontFamily: "NotoSansLao_400Regular" },
  returningUserSection: {
    alignItems: "center",
    gap: 6,
  },
  returningAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  returningAvatarImg: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  returningName: {
    fontSize: 20,
    fontFamily: "NotoSansLao_700Bold",
    marginTop: 4,
  },
  returningEmail: {
    fontSize: 13,
    fontFamily: "NotoSansLao_400Regular",
  },
  switchUserBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(0,53,189,0.06)",
  },
  switchUserText: {
    fontSize: 12,
    fontFamily: "NotoSansLao_600SemiBold",
    color: PRIMARY,
  },
  tabRow: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 10,
  },
  tabActive: {
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4 },
      android: { elevation: 2 },
      default: {},
    }),
  },
  tabText: { fontSize: 13, fontFamily: "NotoSansLao_600SemiBold" },
  formSection: { gap: 14 },
  fieldGroup: { gap: 6 },
  fieldLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  fieldLabel: { fontSize: 11, fontFamily: "NotoSansLao_600SemiBold", marginLeft: 4 },
  forgotText: { fontSize: 11, fontFamily: "NotoSansLao_600SemiBold", color: PRIMARY },
  phoneRow: { flexDirection: "row", gap: 10 },
  countryCode: { height: 54, borderRadius: 18, borderWidth: 1, paddingHorizontal: 14, justifyContent: "center" },
  countryCodeText: { fontSize: 15, fontFamily: "NotoSansLao_600SemiBold" },
  phoneInput: { flex: 1, height: 54, borderRadius: 18, borderWidth: 1, paddingHorizontal: 14, justifyContent: "center" },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    height: 54,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  inputIcon: { marginRight: 10 },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "NotoSansLao_400Regular",
    height: "100%",
  },
  eyeBtn: { padding: 4 },
  sendOtpBtn: { alignSelf: "flex-start", marginTop: 4 },
  sendOtpText: { fontSize: 12, fontFamily: "NotoSansLao_600SemiBold", color: PRIMARY },
  pinDotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 14,
    marginVertical: 12,
  },
  pinDotLogin: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
  },
  overlayPinInput: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0,
    fontSize: 16,
    fontFamily: "NotoSansLao_400Regular",
  },
  switchAuthLink: {
    alignSelf: "center",
    marginTop: 4,
  },
  switchAuthText: {
    fontSize: 12,
    fontFamily: "NotoSansLao_600SemiBold",
    color: PRIMARY,
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(239,68,68,0.08)",
    padding: 12,
    borderRadius: 12,
  },
  errorText: { fontSize: 13, fontFamily: "NotoSansLao_500Medium", color: "#ef4444", flex: 1 },
  loginBtn: {
    height: 54,
    borderRadius: 18,
    backgroundColor: PRIMARY,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    ...Platform.select({
      ios: { shadowColor: PRIMARY, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 20 },
      android: { elevation: 8 },
      default: {},
    }),
  },
  loginBtnText: { fontSize: 16, fontFamily: "NotoSansLao_700Bold", color: "#fff" },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 10, fontFamily: "NotoSansLao_500Medium", textTransform: "uppercase", letterSpacing: 1.5 },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 48,
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
  },
  googleBtnText: { fontSize: 13, fontFamily: "NotoSansLao_600SemiBold" },
  footer: { alignItems: "center", marginTop: 28, gap: 14 },
  footerText: { fontSize: 14, fontFamily: "NotoSansLao_500Medium" },
  footerLink: { fontFamily: "NotoSansLao_700Bold", color: PRIMARY },
  footerLinks: { flexDirection: "row", gap: 24 },
  footerSmall: { fontSize: 11, fontFamily: "NotoSansLao_600SemiBold" },
});

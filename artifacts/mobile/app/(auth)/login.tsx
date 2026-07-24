import React, { useState, useEffect } from "react";
import {
  View,
  StyleSheet,
  TextInput as RNTextInput,
  Pressable,
  Platform,
  ActivityIndicator,
  Image,
  Keyboard,
  type TextInputProps,
  type TextProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { readPinData } from "@/lib/pin-storage";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText } from "@/components/LaoText";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import Colors from "@/constants/colors";

const logoImage = require("@/assets/images/mts-logo.png");

const PRIMARY = Colors.primary;
const LOGIN_MAX_FONT_SCALE = 1.1;
const LOGIN_INPUT_FONT_STYLE = {
  fontFamily: Platform.OS === "web" ? "'Noto Sans Lao', sans-serif" : "NotoSansLao_400Regular",
};

function Text({ maxFontSizeMultiplier, ...props }: TextProps) {
  return (
    <LaoText
      {...props}
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? LOGIN_MAX_FONT_SCALE}
    />
  );
}

function TextInput({ maxFontSizeMultiplier, style, ...props }: TextInputProps) {
  return (
    <RNTextInput
      {...props}
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? LOGIN_MAX_FONT_SCALE}
      style={[LOGIN_INPUT_FONT_STYLE, style]}
    />
  );
}

interface LastUser {
  phone?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  mode: "phone" | "email";
  pinEnabled?: boolean;
}

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { signIn } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const { isDark, colors } = useTheme();

  const [authMode] = useState<"password" | "otp">("password");
  const [loginMode, setLoginMode] = useState<"phone" | "email">("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastUser, setLastUser] = useState<LastUser | null>(null);
  const [usePin, setUsePin] = useState(false);
  const [pinValue, setPinValue] = useState("");
  const [showQuickLogin, setShowQuickLogin] = useState(false);
  const [quickLoading, setQuickLoading] = useState<string | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardWillShow", () => setKeyboardVisible(true));
    const hide = Keyboard.addListener("keyboardWillHide", () => setKeyboardVisible(false));
    const showDid = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hideDid = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); showDid.remove(); hideDid.remove(); };
  }, []);

  // Quick-login is dev-only — gate with __DEV__ or an explicit EXPO_PUBLIC_DEMO
  // env flag so production builds strip these credentials from the bundle.
  const showQuickLoginSection = __DEV__ || process.env.EXPO_PUBLIC_DEMO === "1";

  const QUICK_ACCOUNTS = showQuickLoginSection
    ? [
        { id: "minister", label: "ລັດຖະບານ", labelEn: "Government", role: "ລັດຖະບານ", roleEn: "Government", identifier: "+856 20 4444 0001", password: "Minister@123", mode: "phone" as const, icon: "diamond", color: "#0035BD" },
        { id: "company", label: "ວິສາຫະກິດລາວກໍ່ສ້າງ", labelEn: "Lao Construction Co.", role: "ບໍລິສັດ", roleEn: "Company", identifier: "+856 20 8888 0001", password: "Company@123", mode: "phone" as const, icon: "business", color: "#0891b2" },
        { id: "superadmin", label: "Macky Admin", labelEn: "Macky Admin", role: "Superadmin", roleEn: "Superadmin", identifier: "macky@mts.gov.la", password: "Macky2026", mode: "email" as const, icon: "shield-checkmark", color: "#ef4444" },
      ]
    : [];

  const handleQuickLogin = async (acc: typeof QUICK_ACCOUNTS[0]) => {
    setQuickLoading(acc.id);
    setError("");
    try {
      const result = await signIn(acc.identifier, acc.password, acc.mode);
      if (!result.success) setError(language === "lo" ? "ເຂົ້າລະບົບລົ້ມເຫລວ" : "Login failed");
    } catch {
      setError(language === "lo" ? "ເກີດຂໍ້ຜິດພາດ" : "An error occurred");
    }
    setQuickLoading(null);
  };

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem("public_work_last_user").then(stored => {
      if (cancelled || !stored) return;
      const lu: LastUser = JSON.parse(stored);
      setLastUser(lu);
      if (lu.mode === "email" && lu.email) {
        setLoginMode("email");
        setEmail(lu.email);
      } else if (lu.phone) {
        setLoginMode("phone");
        setPhone(lu.phone.replace(/^\+856\s*/, ""));
      }
    }).catch(() => { });
    return () => { cancelled = true; };
  }, []);

  const fullPhone = "+856 " + phone;

  const handleLogin = async () => {
    if (usePin && lastUser) {
      if (pinValue.length < 6) {
        setError(language === "lo" ? "ກະລຸນາປ້ອນ PIN 6 ຕົວ" : "Please enter 6-digit PIN");
        return;
      }
      setLoading(true);
      setError("");
      if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      try {
        const userKey = lastUser.phone || lastUser.email || "";
        const parsed = await readPinData(userKey);
        if (parsed) {
          if (parsed.pin === pinValue) {
            const identifier = lastUser.mode === "email" ? (lastUser.email || "") : (lastUser.phone || "");
            const users = await AsyncStorage.getItem("public_work_users");
            if (users) {
              const allUsers = JSON.parse(users);
              const found = allUsers.find((u: any) => u.phone === identifier || u.email === identifier);
              if (found) {
                await AsyncStorage.setItem("public_work_current_user", JSON.stringify(found));
                const result = await signIn(identifier, found.password, lastUser.mode);
                if (!result.success) {
                  setError(language === "lo" ? "ເກີດຂໍ້ຜິດພາດ" : "Login failed");
                }
              } else {
                setError(language === "lo" ? "ບໍ່ພົບບັນຊີ" : "Account not found");
              }
            }
          } else {
            if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            setError(language === "lo" ? "ລະຫັດ PIN ບໍ່ຖືກຕ້ອງ" : "Incorrect PIN");
            setPinValue("");
          }
        }
      } catch {
        setError(language === "lo" ? "ເກີດຂໍ້ຜິດພາດ" : "An error occurred");
      }
      setLoading(false);
      return;
    }

    if (loginMode === "phone" && (!phone.trim() || !password.trim())) {
      setError(t.auth.errorPhonePassword);
      return;
    }
    if (loginMode === "email" && (!email.trim() || !password.trim())) {
      setError(t.auth.errorEmailPassword);
      return;
    }
    setLoading(true);
    setError("");
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    try {
      const identifier = loginMode === "email" ? email : fullPhone;
      const result = await signIn(identifier, password, loginMode);
      if (!result.success) {
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
        if (result.error === "not_found") {
          setError(t.auth.errorAccountNotFound);
        } else if (result.error === "invalid_credentials") {
          setError(t.auth.errorInvalidCredentials);
        } else {
          setError(t.auth.errorGeneral);
        }
      }
    } catch {
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      setError(t.auth.errorGeneral);
    }
    setLoading(false);
  };

  const inputBg = isDark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.2)";
  const inputBorder = isDark ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.3)";
  const panelBg = isDark ? "rgba(30,33,58,0.85)" : "#ffffff";
  const panelBorder = isDark ? "rgba(255,255,255,0.1)" : "#f1f5f9";
  const tabBg = isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.05)";
  const tabActiveBg = isDark ? "rgba(255,255,255,0.12)" : "#fff";
  const textColor = colors.text;
  const textSecondary = colors.textSecondary;
  const textMuted = colors.textMuted;
  const gradientColors = [...colors.gradientColors] as [string, string, ...string[]];

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={gradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.langToggle}>
        <Pressable
          onPress={() => setLanguage(language === "lo" ? "en" : "lo")}
          style={[styles.langBtn, { top: insets.top + webTopInset + 12, backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.6)", borderColor: isDark ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.8)" }]}
        >
          <Ionicons name="language" size={16} color={PRIMARY} />
          <Text style={styles.langBtnText}>{language === "lo" ? "EN" : "ລາວ"}</Text>
        </Pressable>
      </View>

      <KeyboardAwareScrollViewCompat
        style={styles.flex}
        bottomOffset={Platform.OS === "web" ? undefined : insets.bottom + 24}
        extraKeyboardSpace={Platform.OS === "web" ? undefined : 20}
        disableScrollOnKeyboardHide
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={[
          styles.scrollContent,
          keyboardVisible && styles.scrollContentKeyboard,
          {
            paddingTop: keyboardVisible ? insets.top + webTopInset + 20 : insets.top + webTopInset + 40,
            paddingBottom: keyboardVisible ? insets.bottom + webBottomInset + 160 : insets.bottom + webBottomInset + 40,
          },
        ]}
      >
          <View style={keyboardVisible ? styles.keyboardSpacer : styles.centerSpacer} />

          <View style={[styles.logoSection, keyboardVisible && styles.logoSectionKeyboard]}>
            <Image source={logoImage} style={[styles.logoImage, keyboardVisible && styles.logoImageKeyboard]} />
            <Text style={[styles.logoTitle, keyboardVisible && styles.logoTitleKeyboard, { color: textColor }]}>MTS</Text>
            <Text style={[styles.logoDesc, keyboardVisible && styles.logoDescKeyboard, { color: textMuted }]}>Mineral Tracking System</Text>
          </View>

          <View style={[styles.glassPanel, { backgroundColor: panelBg, borderColor: panelBorder }]}>
            <View style={styles.panelHeader}>
              <Text style={[styles.panelTitle, { color: textColor }]}>{t.auth.login}</Text>
              <Text style={[styles.panelSubtitle, { color: textSecondary }]}>{t.auth.welcomeBack}</Text>
            </View>

            <View style={styles.formSection}>
              {lastUser ? (
                <View style={[styles.lastUserCard, { backgroundColor: isDark ? "rgba(0,53,189,0.12)" : "rgba(0,53,189,0.06)", borderColor: isDark ? "rgba(0,53,189,0.25)" : "rgba(0,53,189,0.15)" }]}>
                  <View style={[styles.lastUserAvatar, { backgroundColor: PRIMARY + "18" }]}>
                    <Ionicons name="person" size={22} color={PRIMARY} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.lastUserName, { color: textColor }]} numberOfLines={1}>
                      {lastUser.firstName} {lastUser.lastName}
                    </Text>
                    <Text style={[styles.lastUserInfo, { color: textSecondary }]}>
                      {lastUser.mode === "email" ? lastUser.email : lastUser.phone}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      setLastUser(null);
                      setPhone("");
                      setEmail("");
                      setPassword("");
                      setError("");
                      AsyncStorage.removeItem("public_work_last_user").catch(() => { });
                      if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    }}
                    style={[styles.switchAccountBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)" }]}
                  >
                    <Ionicons name="swap-horizontal" size={16} color={textSecondary} />
                  </Pressable>
                </View>
              ) : (
                <>
                  <View style={[styles.tabRow, { backgroundColor: tabBg }]}>
                    <Pressable
                      style={[styles.tab, loginMode === "phone" && [styles.tabActive, { backgroundColor: tabActiveBg }]]}
                      onPress={() => {
                        setLoginMode("phone");
                        setError("");
                        if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      }}
                    >
                      <Text style={[styles.tabText, loginMode === "phone" ? { color: PRIMARY } : { color: textSecondary }]}>{t.auth.phone}</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.tab, loginMode === "email" && [styles.tabActive, { backgroundColor: tabActiveBg }]]}
                      onPress={() => {
                        setLoginMode("email");
                        setError("");
                        if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      }}
                    >
                      <Text style={[styles.tabText, loginMode === "email" ? { color: PRIMARY } : { color: textSecondary }]}>{t.auth.email}</Text>
                    </Pressable>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={[styles.fieldLabel, { color: textSecondary, marginLeft: 4 }]}>
                      {loginMode === "phone" ? t.auth.phone : t.auth.email}
                    </Text>
                    {loginMode === "phone" ? (
                      <View style={styles.phoneRow}>
                        <View style={[styles.countryCode, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                          <Text style={[styles.countryCodeText, { color: textColor }]}>+856</Text>
                        </View>
                        <View style={[styles.phoneInput, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                          <TextInput
                            style={[styles.input, { color: textColor }]}
                            placeholder="20 1234 5678"
                            placeholderTextColor={textMuted}
                            value={phone}
                            onChangeText={(val) => { setPhone(val); setError(""); }}
                            keyboardType="phone-pad"
                            testID="login-phone"
                            accessibilityLabel={language === "lo" ? "ເບີໂທລະສັບ" : "Phone number"}
                          />
                        </View>
                      </View>
                    ) : (
                      <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                        <Ionicons name="mail" size={20} color={textMuted} style={styles.inputIcon} />
                        <TextInput
                          style={[styles.input, { color: textColor }]}
                          placeholder="email@example.com"
                          placeholderTextColor={textMuted}
                          value={email}
                          onChangeText={(val) => { setEmail(val); setError(""); }}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          testID="login-email"
                          accessibilityLabel={language === "lo" ? "ອີເມວ" : "Email address"}
                        />
                      </View>
                    )}
                  </View>
                </>
              )}

              {authMode === "password" && (
                <View style={styles.fieldGroup}>
                  {lastUser?.pinEnabled && usePin ? (
                    <>
                      <Text style={[styles.fieldLabel, { color: textSecondary, textAlign: "center", marginBottom: 4 }]}>
                        {language === "lo" ? "ລະຫັດ PIN" : "PIN Code"}
                      </Text>
                      <View style={styles.pinDotsRow}>
                        {[0, 1, 2, 3, 4, 5].map(i => (
                          <View key={i} style={[styles.pinDot, { backgroundColor: i < pinValue.length ? PRIMARY : (isDark ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.1)"), borderWidth: i < pinValue.length ? 0 : 1.5, borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)" }]} />
                        ))}
                      </View>
                      <TextInput
                        style={styles.pinHiddenInput}
                        value={pinValue}
                        onChangeText={(val) => { const clean = val.replace(/[^0-9]/g, "").slice(0, 6); setPinValue(clean); setError(""); }}
                        keyboardType="number-pad"
                        maxLength={6}
                        autoFocus
                        caretHidden
                      />
                      <Pressable
                        onPress={() => { setUsePin(false); setPinValue(""); setError(""); if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                        style={styles.pinSwitchBtn}
                      >
                        <Text style={styles.pinSwitchText}>{language === "lo" ? "ເຂົ້າດ້ວຍລະຫັດຜ່ານແທນ" : "Use password instead"}</Text>
                      </Pressable>
                    </>
                  ) : (
                    <>
                      <View style={styles.fieldLabelRow}>
                        <Text style={[styles.fieldLabel, { color: textSecondary }]}>{t.auth.password}</Text>
                        <Pressable onPress={() => router.push("/(auth)/forgot-password")}>
                          <Text style={styles.forgotText}>{t.auth.forgotPassword}</Text>
                        </Pressable>
                      </View>
                      <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                        <Ionicons name="lock-closed" size={20} color={textMuted} style={styles.inputIcon} />
                        <TextInput
                          style={[styles.input, { color: textColor }]}
                          placeholder="••••••••"
                          placeholderTextColor={textMuted}
                          value={password}
                          onChangeText={(val) => { setPassword(val); setError(""); }}
                          secureTextEntry={!showPassword}
                          autoFocus={!!lastUser}
                          testID="login-password"
                          accessibilityLabel={language === "lo" ? "ລະຫັດຜ່ານ" : "Password"}
                        />
                        <Pressable
                          onPress={() => setShowPassword(!showPassword)}
                          style={styles.eyeBtn}
                          accessibilityRole="button"
                          accessibilityLabel={
                            showPassword
                              ? (language === "lo" ? "ເຊື່ອງລະຫັດຜ່ານ" : "Hide password")
                              : (language === "lo" ? "ສະແດງລະຫັດຜ່ານ" : "Show password")
                          }
                        >
                          <Ionicons name={showPassword ? "eye-off" : "eye"} size={20} color={textMuted} />
                        </Pressable>
                      </View>
                      {lastUser?.pinEnabled && (
                        <Pressable
                          onPress={() => { setUsePin(true); setPassword(""); setError(""); if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                          style={styles.pinSwitchBtn}
                        >
                          <Text style={styles.pinSwitchText}>{language === "lo" ? "ເຂົ້າດ້ວຍ PIN ແທນ" : "Login with PIN instead"}</Text>
                        </Pressable>
                      )}
                    </>
                  )}
                </View>
              )}

              {authMode === "otp" && (
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: textSecondary }]}>{t.auth.otpCode}</Text>
                  <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
                    <Ionicons name="keypad" size={20} color={textMuted} style={styles.inputIcon} />
                    <TextInput
                      style={[styles.input, { color: textColor }]}
                      placeholder={t.auth.enterOtp}
                      placeholderTextColor={textMuted}
                      keyboardType="number-pad"
                      maxLength={6}
                      testID="login-otp"
                    />
                  </View>
                  <Pressable style={styles.sendOtpBtn}>
                    <Text style={styles.sendOtpText}>{t.auth.sendOtp}</Text>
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
              accessibilityRole="button"
              accessibilityLabel={language === "lo" ? "ເຂົ້າສູ່ລະບົບ" : "Sign in"}
              accessibilityState={{ disabled: loading, busy: loading }}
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

          </View>

          {showQuickLoginSection && (
          <View style={styles.quickLoginSection}>
            <Pressable
              style={styles.quickLoginToggle}
              onPress={() => {
                setShowQuickLogin(v => !v);
                if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }}
            >
              <Ionicons name="flash" size={13} color={PRIMARY} />
              <Text style={[styles.quickLoginToggleText, { color: PRIMARY }]}>
                {language === "lo" ? "ເຂົ້າລະບົບດ່ວນ (ທົດສອບ)" : "Quick Login (Demo)"}
              </Text>
              <Ionicons name={showQuickLogin ? "chevron-up" : "chevron-down"} size={13} color={PRIMARY} />
            </Pressable>

            {showQuickLogin && (
              <View style={styles.quickLoginGrid}>
                {QUICK_ACCOUNTS.map(acc => (
                  <Pressable
                    key={acc.id}
                    style={({ pressed }) => [
                      styles.quickLoginCard,
                      { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.75)", borderColor: acc.color + "40", opacity: pressed ? 0.8 : 1 },
                    ]}
                    onPress={() => handleQuickLogin(acc)}
                    disabled={quickLoading !== null}
                  >
                    {quickLoading === acc.id ? (
                      <View style={[styles.quickLoginIcon, { backgroundColor: acc.color + "18" }]}>
                        <ActivityIndicator size="small" color={acc.color} />
                      </View>
                    ) : (
                      <View style={[styles.quickLoginIcon, { backgroundColor: acc.color + "18" }]}>
                        <Ionicons name={acc.icon as any} size={18} color={acc.color} />
                      </View>
                    )}
                    <View>
                      <Text style={[styles.quickLoginLabel, { color: isDark ? "#fff" : "#1e293b" }]} numberOfLines={2}>
                        {language === "lo" ? acc.label : acc.labelEn}
                      </Text>
                      <Text style={[styles.quickLoginRole, { color: acc.color }]} numberOfLines={1}>
                        {language === "lo" ? acc.role : acc.roleEn}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
          )}

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: textSecondary }]}>
              {t.auth.noAccount}{" "}
              <Text style={styles.footerLink} onPress={() => router.push("/(auth)/register")}>{t.auth.register}</Text>
            </Text>
            <Text style={[styles.footerSmall, { color: textMuted }]}>© ລັດຖະບານ</Text>
          </View>

          <View style={keyboardVisible ? styles.keyboardSpacer : styles.centerSpacer} />
      </KeyboardAwareScrollViewCompat>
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
  scrollContentKeyboard: {
    justifyContent: "flex-start",
  },
  centerSpacer: { flex: 1 },
  keyboardSpacer: { height: 0 },
  langToggle: {
    position: "absolute",
    right: 20,
    zIndex: 10,
  },
  langBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  langBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: PRIMARY,
  },
  logoSection: { alignItems: "center", marginBottom: 18, gap: 6 },
  logoSectionKeyboard: {
    marginBottom: 10,
    gap: 4,
  },
  logoImage: {
    width: 72,
    height: 72,
    borderRadius: 18,
  },
  logoImageKeyboard: {
    width: 48,
    height: 48,
    borderRadius: 14,
  },
  logoTitle: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  logoTitleKeyboard: {
    fontSize: 18,
  },
  logoDesc: {
    fontSize: 10,
    fontWeight: "500" as const,
    marginTop: -2,
  },
  logoDescKeyboard: {
    fontSize: 9,
  },
  glassPanel: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    gap: 14,
    ...Platform.select({
      ios: { shadowColor: "rgba(31,38,135,0.07)", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 1, shadowRadius: 32 },
      android: { elevation: 1 },
      default: {},
    }),
  },
  panelHeader: { alignItems: "center", gap: 4 },
  panelTitle: { fontSize: 24, fontWeight: "700" },
  panelSubtitle: { fontSize: 13 },
  tabRow: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 14,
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
  tabText: { fontSize: 13, fontWeight: "600" },
  lastUserCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  lastUserAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  lastUserName: {
    fontSize: 14,
    fontWeight: "700",
  },
  lastUserInfo: {
    fontSize: 12,
    marginTop: 2,
  },
  switchAccountBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  formSection: { gap: 10 },
  fieldGroup: { gap: 6 },
  fieldLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  fieldLabel: { fontSize: 11, fontWeight: "600", marginLeft: 4 },
  forgotText: { fontSize: 11, fontWeight: "600", color: PRIMARY },
  phoneRow: { flexDirection: "row", gap: 10 },
  countryCode: { height: 54, borderRadius: 18, borderWidth: 1, paddingHorizontal: 14, justifyContent: "center" },
  countryCodeText: { fontSize: 15, fontWeight: "600" },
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
    height: "100%",
  },
  eyeBtn: { padding: 4 },
  sendOtpBtn: { alignSelf: "flex-start", marginTop: 4 },
  sendOtpText: { fontSize: 12, fontWeight: "600", color: PRIMARY },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(239,68,68,0.08)",
    padding: 12,
    borderRadius: 12,
  },
  errorText: { fontSize: 13, fontWeight: "500", color: "#ef4444", flex: 1 },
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
  loginBtnText: { fontSize: 16, fontWeight: "700", color: "#fff" },
  dividerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 10, fontWeight: "500", textTransform: "uppercase", letterSpacing: 1.5 },
  socialBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 48,
    borderRadius: 18,
    borderWidth: 1,
    gap: 10,
  },
  socialBtnText: { fontSize: 13, fontWeight: "600" },
  footer: { alignItems: "center", marginTop: 18, gap: 10 },
  footerText: { fontSize: 14, fontWeight: "500" },
  footerLink: { fontWeight: "700", color: PRIMARY },
  footerLinks: { flexDirection: "row", gap: 24 },
  deleteAccountLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
    paddingVertical: 4,
  },
  deleteAccountText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#ef4444",
  },
  footerSmall: { fontSize: 11, fontWeight: "600" },
  pinDotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 14,
    paddingVertical: 16,
  },
  pinDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  pinHiddenInput: {
    position: "absolute",
    opacity: 0,
    height: 1,
    width: 1,
  },
  pinSwitchBtn: {
    alignSelf: "center",
    marginTop: 14,
    paddingVertical: 4,
  },
  pinSwitchText: {
    fontSize: 12,
    fontWeight: "700",
    color: PRIMARY,
  },
  quickLoginSection: {
    marginTop: 14,
    alignItems: "center",
    gap: 10,
  },
  quickLoginToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: PRIMARY + "30",
    backgroundColor: PRIMARY + "0A",
  },
  quickLoginToggleText: {
    fontSize: 12,
    fontWeight: "600",
  },
  quickLoginGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    width: "100%",
  },
  quickLoginCard: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    width: "48.5%",
  },
  quickLoginIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLoginLabel: {
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16,
  },
  quickLoginRole: {
    fontSize: 10,
    fontWeight: "500",
    marginTop: 1,
  },
});

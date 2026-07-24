import React, { useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  Animated,
  Image,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { apiRequest } from "@/lib/query-client";

const PRIMARY = "#0035BD";
const TOTAL_STEPS = 3;

type Gender = "male" | "female" | "other" | "";

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const webBottomInset = Platform.OS === "web" ? 34 : 0;
  const { colors, isDark } = useTheme();
  const { t, language } = useLanguage();

  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const otpRefs = useRef<(TextInput | null)[]>([]);

  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState<Gender>("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [showConfirmation, setShowConfirmation] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registerError, setRegisterError] = useState("");

  const { login } = useAuth();
  const progressAnim = useRef(new Animated.Value(1)).current;

  const inputBg = isDark ? "rgba(30,33,50,0.6)" : "rgba(255,255,255,0.2)";
  const inputBorder = isDark ? "rgba(55,60,85,0.5)" : "rgba(255,255,255,0.3)";
  const panelBg = isDark ? "rgba(20,22,38,0.85)" : "rgba(255,255,255,0.4)";
  const panelBorder = isDark ? "rgba(55,60,85,0.4)" : "rgba(255,255,255,0.5)";

  const animateStep = (newStep: number) => {
    Animated.timing(progressAnim, {
      toValue: newStep,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  const goNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (step < TOTAL_STEPS) {
      const next = step + 1;
      setStep(next);
      animateStep(next);
    } else {
      setShowConfirmation(true);
    }
  };

  const goBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (showConfirmation) {
      setShowConfirmation(false);
      return;
    }
    if (step === 1 && otpSent && !otpVerified) {
      setOtpSent(false);
      setOtp(["", "", "", "", "", ""]);
      return;
    }
    if (step > 1) {
      const prev = step - 1;
      setStep(prev);
      animateStep(prev);
    } else {
      router.back();
    }
  };

  const sendOtp = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setOtpSent(true);
  };

  const handleOtpChange = (text: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = text;
    setOtp(newOtp);
    if (text && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (key: string, index: number) => {
    if (key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const pickImage = async (setter: (uri: string | null) => void) => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      setter(result.assets[0].uri);
    }
  };

  const fullPhone = "+856 " + phone;

  const handleRegister = async () => {
    setLoading(true);
    setRegisterError("");
    try {
      const res = await apiRequest("POST", "/api/auth/register", {
        phone: fullPhone,
        firstName,
        lastName,
        gender,
        password,
        profileImage: profileImage || null,
      });
      const userData = await res.json();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setRegistered(true);
    } catch (err: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const msg = err.message || "";
      if (msg.includes("409")) {
        setRegisterError(language === "lo" ? "ເບີໂທນີ້ລົງທະບຽນແລ້ວ" : "This phone number is already registered");
      } else {
        setRegisterError(language === "lo" ? "ເກີດຂໍ້ຜິດພາດ ກະລຸນາລອງໃໝ່" : "An error occurred, please try again");
      }
    }
    setLoading(false);
  };

  const canProceedStep2 = firstName.trim() && lastName.trim() && gender !== "";
  const canProceedStep3 = password.length >= 6 && password === confirmPassword;

  const genderOptions: { value: Gender; label: string; icon: string }[] = [
    { value: "male", label: t.auth.male, icon: "male" },
    { value: "female", label: t.auth.female, icon: "female" },
    { value: "other", label: language === "lo" ? "ອື່ນໆ" : "Other", icon: "transgender" },
  ];

  if (registered) {
    return (
      <View style={[styles.container, { backgroundColor: isDark ? "#0d0f1a" : undefined }]}>
        {!isDark && (
          <LinearGradient colors={["#ffffff", "#e0e7ff", "#f3e8ff"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        )}
        <View style={[styles.blob1, { backgroundColor: isDark ? "rgba(0,53,189,0.15)" : "rgba(0,53,189,0.1)" }]} />
        <View style={[styles.blob2, { backgroundColor: isDark ? "rgba(139,92,246,0.1)" : "rgba(168,85,247,0.1)" }]} />
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.successContent, { paddingTop: insets.top + webTopInset + 40, paddingBottom: insets.bottom + webBottomInset + 20 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.successIcon, { backgroundColor: isDark ? "rgba(16,185,129,0.12)" : "rgba(16,185,129,0.08)" }]}>
            <Ionicons name="checkmark-circle" size={64} color="#10b981" />
          </View>
          <Text style={[styles.successTitle, { color: colors.text }]}>{language === "lo" ? "ລົງທະບຽນສຳເລັດ!" : "Registration Successful!"}</Text>
          <Text style={[styles.successSubtitle, { color: colors.textSecondary }]}>{language === "lo" ? "ບັນຊີຂອງທ່ານພ້ອມໃຊ້ງານແລ້ວ" : "Your account is ready to use"}</Text>

          <View style={[styles.glassPanel, { backgroundColor: panelBg, borderColor: panelBorder, marginTop: 24, alignSelf: "stretch", marginHorizontal: 24 }]}>
            <View style={styles.successInfoRow}>
              {profileImage ? (
                <Image source={{ uri: profileImage }} style={styles.successAvatar} />
              ) : (
                <View style={[styles.successAvatar, { backgroundColor: PRIMARY + "15", alignItems: "center", justifyContent: "center" }]}>
                  <Ionicons name="person" size={28} color={PRIMARY} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={[styles.successName, { color: colors.text }]}>{firstName} {lastName}</Text>
                <Text style={[styles.successPhone, { color: colors.textSecondary }]}>{fullPhone}</Text>
              </View>
            </View>
            <View style={[styles.successDivider, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }]} />
            <View style={styles.successDetailGrid}>
              <View style={styles.successDetailItem}>
                <Text style={[styles.successDetailLabel, { color: colors.textMuted }]}>{t.auth.gender}</Text>
                <Text style={[styles.successDetailValue, { color: colors.text }]}>
                  {gender === "male" ? t.auth.male : gender === "female" ? t.auth.female : (language === "lo" ? "ອື່ນໆ" : "Other")}
                </Text>
              </View>
            </View>
          </View>

          <View style={[styles.credentialBox, { backgroundColor: isDark ? "rgba(0,53,189,0.12)" : "rgba(0,53,189,0.06)", borderColor: isDark ? "rgba(0,53,189,0.3)" : "rgba(0,53,189,0.15)", alignSelf: "stretch", marginHorizontal: 24, marginTop: 16 }]}>
            <View style={styles.credentialHeader}>
              <Ionicons name="key-outline" size={18} color={PRIMARY} />
              <Text style={[styles.credentialTitle, { color: colors.text }]}>{language === "lo" ? "ຂໍ້ມູນເຂົ້າສູ່ລະບົບ" : "Login Credentials"}</Text>
            </View>
            <View style={styles.credentialRow}>
              <Text style={[styles.credentialLabel, { color: colors.textMuted }]}>{t.auth.phone}</Text>
              <View style={[styles.credentialValueBox, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)" }]}>
                <Ionicons name="call-outline" size={14} color={PRIMARY} />
                <Text style={[styles.credentialValue, { color: colors.text }]} selectable>{fullPhone}</Text>
              </View>
            </View>
            <View style={styles.credentialRow}>
              <Text style={[styles.credentialLabel, { color: colors.textMuted }]}>{t.auth.password}</Text>
              <View style={[styles.credentialValueBox, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.7)" }]}>
                <Ionicons name="lock-closed-outline" size={14} color={PRIMARY} />
                <Text style={[styles.credentialValue, { color: colors.text }]} selectable>{password}</Text>
              </View>
            </View>
            <View style={styles.credentialNote}>
              <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} />
              <Text style={[styles.credentialNoteText, { color: colors.textMuted }]}>{language === "lo" ? "ກະລຸນາແຄັບຈໍ ຫຼື ບັນທຶກຂໍ້ມູນນີ້ໄວ້ ເພື່ອໃຊ້ເຂົ້າສູ່ລະບົບ" : "Please screenshot or save this information for login"}</Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [styles.primaryBtn, { alignSelf: "stretch", marginHorizontal: 24, marginTop: 24 }, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.replace("/login"); }}
            testID="go-login-btn"
          >
            <Ionicons name="log-in-outline" size={20} color="#fff" />
            <Text style={styles.primaryBtnText}>{t.auth.login}</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  const renderCircularStep = () => {
    const displayStep = showConfirmation ? TOTAL_STEPS : step;
    const progress = displayStep / TOTAL_STEPS;
    const size = 40;
    const strokeWidth = 3;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference * (1 - progress);

    return (
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Svg width={size} height={size} style={{ position: "absolute" }}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={isDark ? "rgba(55,60,85,0.4)" : "rgba(0,0,0,0.08)"}
            strokeWidth={strokeWidth}
            fill="none"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={showConfirmation ? "#10b981" : PRIMARY}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={`${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <Text style={{ fontSize: 12, fontFamily: "NotoSansLao_600SemiBold", color: colors.text }}>
          {displayStep}/{TOTAL_STEPS}
        </Text>
      </View>
    );
  };

  const handleVerifyOtp = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setOtpVerified(true);
    setTimeout(() => {
      const next = step + 1;
      setStep(next);
      animateStep(next);
    }, 400);
  };

  const renderStep1Phone = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: colors.text }]}>{language === "lo" ? "ປ້ອນເບີໂທລະສັບ" : "Enter Phone Number"}</Text>
        <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>{language === "lo" ? "ປ້ອນເບີໂທລະສັບເພື່ອຮັບລະຫັດ OTP" : "Enter your phone number to receive OTP"}</Text>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{language === "lo" ? "ເບີໂທ" : "Phone"}</Text>
        <View style={[styles.inputRow]}>
          <View style={[styles.countryCode, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <Text style={[styles.countryCodeText, { color: colors.text }]}>+856</Text>
          </View>
          <View style={[styles.phoneInput, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder="20 XXXX XXXX"
              placeholderTextColor={colors.textMuted}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              testID="reg-phone"
            />
          </View>
        </View>
      </View>

      <View style={[styles.hintBox, { backgroundColor: isDark ? "rgba(0,53,189,0.08)" : "rgba(0,53,189,0.04)", borderColor: isDark ? "rgba(0,53,189,0.2)" : "rgba(0,53,189,0.1)" }]}>
        <Ionicons name="information-circle-outline" size={16} color={PRIMARY} style={{ marginTop: 1 }} />
        <Text style={[styles.hintText, { color: colors.textSecondary }]}>
          {language === "lo"
            ? "ລະຫັດຢືນຢັນຈະຖືກສົ່ງໄປຫາເບີໂທລະສັບຂອງທ່ານທາງ SMS. ກະລຸນາກວດສອບເບີໂທລະສັບໃຫ້ຖືກຕ້ອງກ່ອນຂໍລະຫັດ"
            : "A verification code will be sent to your phone number via SMS. Please verify your phone number before requesting a code"}
        </Text>
      </View>

      <Pressable
        style={({ pressed }) => [styles.sendOtpBtn, phone.length < 8 && styles.btnDisabled, pressed && phone.length >= 8 && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
        onPress={sendOtp}
        disabled={phone.length < 8}
        testID="send-otp-btn"
      >
        <Ionicons name="paper-plane-outline" size={16} color="#fff" />
        <Text style={styles.sendOtpBtnText}>{language === "lo" ? "ສົ່ງລະຫັດ OTP" : "Send OTP"}</Text>
      </Pressable>
    </View>
  );

  const renderStep1Otp = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: colors.text }]}>{language === "lo" ? "ຢືນຢັນລະຫັດ OTP" : "Verify OTP"}</Text>
        <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>{language === "lo" ? "ປ້ອນລະຫັດ 6 ຫຼັກທີ່ສົ່ງໄປທີ່ເບີໂທຂອງທ່ານ" : "Enter the 6-digit code sent to your phone"}</Text>
      </View>

      <View style={[styles.otpPhoneBadge, { backgroundColor: isDark ? "rgba(0,53,189,0.1)" : "rgba(0,53,189,0.05)", borderColor: isDark ? "rgba(0,53,189,0.25)" : "rgba(0,53,189,0.12)" }]}>
        <Ionicons name="call-outline" size={16} color={PRIMARY} />
        <Text style={[styles.otpPhoneText, { color: colors.text }]}>+856 {phone}</Text>
        <Pressable onPress={() => { setOtpSent(false); setOtp(["", "", "", "", "", ""]); }} hitSlop={8}>
          <Text style={[styles.otpChangeText, { color: PRIMARY }]}>{language === "lo" ? "ແກ້ໄຂ" : "Change"}</Text>
        </Pressable>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{language === "lo" ? "ລະຫັດ OTP (6 ຫຼັກ)" : "OTP Code (6 digits)"}</Text>
        <View style={styles.otpRow}>
          {otp.map((digit, i) => (
            <TextInput
              key={i}
              ref={(ref) => { otpRefs.current[i] = ref; }}
              style={[
                styles.otpBox,
                { backgroundColor: inputBg, borderColor: digit ? PRIMARY : inputBorder, color: colors.text },
              ]}
              value={digit}
              onChangeText={(txt) => handleOtpChange(txt.slice(-1), i)}
              onKeyPress={({ nativeEvent }) => handleOtpKeyPress(nativeEvent.key, i)}
              keyboardType="number-pad"
              maxLength={1}
              textAlign="center"
              testID={`otp-${i}`}
            />
          ))}
        </View>
      </View>

      <Pressable
        style={({ pressed }) => [styles.sendOtpBtn, otp.join("").length < 6 && styles.btnDisabled, pressed && otp.join("").length === 6 && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
        onPress={handleVerifyOtp}
        disabled={otp.join("").length < 6}
        testID="verify-otp-btn"
      >
        <Ionicons name="checkmark-circle-outline" size={16} color="#fff" />
        <Text style={styles.sendOtpBtnText}>{language === "lo" ? "ຢືນຢັນ" : "Verify"}</Text>
      </Pressable>

      <Pressable onPress={sendOtp} style={styles.resendRow}>
        <Ionicons name="refresh-outline" size={14} color={PRIMARY} />
        <Text style={styles.resendText}>{language === "lo" ? "ສົ່ງລະຫັດອີກຄັ້ງ" : "Resend code"}</Text>
      </Pressable>
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: colors.text }]}>{language === "lo" ? "ຂໍ້ມູນສ່ວນຕົວ" : "Personal Information"}</Text>
        <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>{language === "lo" ? "ກະລຸນາປ້ອນຂໍ້ມູນຂອງທ່ານ" : "Please enter your information"}</Text>
      </View>

      <Pressable style={styles.avatarPicker} onPress={() => pickImage(setProfileImage)}>
        {profileImage ? (
          <Image source={{ uri: profileImage }} style={styles.avatarImage} />
        ) : (
          <View style={[styles.avatarPlaceholder, { backgroundColor: isDark ? "rgba(55,60,85,0.4)" : "rgba(0,53,189,0.06)" }]}>
            <Ionicons name="camera" size={28} color={colors.textMuted} />
          </View>
        )}
        <View style={styles.avatarBadge}>
          <Ionicons name="add" size={14} color="#fff" />
        </View>
        <Text style={[styles.avatarLabel, { color: colors.textSecondary }]}>{language === "lo" ? "ອັບໂຫຼດຮູບ" : "Upload Photo"}</Text>
      </Pressable>

      <View style={styles.nameRow}>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t.auth.firstName}</Text>
          <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder={language === "lo" ? "ຊື່" : "First name"}
              placeholderTextColor={colors.textMuted}
              value={firstName}
              onChangeText={setFirstName}
              testID="reg-firstname"
            />
          </View>
        </View>
        <View style={[styles.fieldGroup, { flex: 1 }]}>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t.auth.lastName}</Text>
          <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder={language === "lo" ? "ນາມສະກຸນ" : "Last name"}
              placeholderTextColor={colors.textMuted}
              value={lastName}
              onChangeText={setLastName}
              testID="reg-lastname"
            />
          </View>
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t.auth.gender}</Text>
        <View style={styles.genderRow}>
          {genderOptions.map((g) => (
            <Pressable
              key={g.value}
              style={[
                styles.genderOption,
                { backgroundColor: inputBg, borderColor: gender === g.value ? PRIMARY : inputBorder },
                gender === g.value && { borderWidth: 2 },
              ]}
              onPress={() => { setGender(g.value); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
            >
              <Ionicons name={g.icon as any} size={18} color={gender === g.value ? PRIMARY : colors.textMuted} />
              <Text style={[styles.genderText, { color: gender === g.value ? PRIMARY : colors.text }]}>{g.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

    </View>
  );

  const renderStep3 = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: colors.text }]}>{language === "lo" ? "ສ້າງລະຫັດຜ່ານ" : "Create Password"}</Text>
        <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>{language === "lo" ? "ຕັ້ງລະຫັດຜ່ານເພື່ອໃຊ້ເຂົ້າລະບົບ" : "Set a password for your account"}</Text>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t.auth.password}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="lock-closed" size={20} color={colors.textMuted} style={styles.inputIcon} />
          <TextInput
            style={[styles.input, { color: colors.text }]}
            placeholder={language === "lo" ? "ຢ່າງໜ້ອຍ 6 ຕົວອັກສອນ" : "At least 6 characters"}
            placeholderTextColor={colors.textMuted}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            testID="reg-password"
          />
          <Pressable onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
            <Ionicons name={showPassword ? "eye-off" : "eye"} size={20} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t.auth.confirmPassword}</Text>
        <View style={[styles.inputContainer, { backgroundColor: inputBg, borderColor: inputBorder }]}>
          <Ionicons name="lock-closed" size={20} color={colors.textMuted} style={styles.inputIcon} />
          <TextInput
            style={[styles.input, { color: colors.text }]}
            placeholder={language === "lo" ? "ປ້ອນລະຫັດຜ່ານອີກຄັ້ງ" : "Enter password again"}
            placeholderTextColor={colors.textMuted}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showConfirmPassword}
            testID="reg-confirm-password"
          />
          <Pressable onPress={() => setShowConfirmPassword(!showConfirmPassword)} style={styles.eyeBtn}>
            <Ionicons name={showConfirmPassword ? "eye-off" : "eye"} size={20} color={colors.textMuted} />
          </Pressable>
        </View>
        {confirmPassword.length > 0 && password !== confirmPassword && (
          <Text style={styles.errorText}>{language === "lo" ? "ລະຫັດຜ່ານບໍ່ກົງກັນ" : "Passwords do not match"}</Text>
        )}
      </View>

      <View style={[styles.passwordRules, { backgroundColor: isDark ? "rgba(55,60,85,0.2)" : "rgba(0,53,189,0.04)" }]}>
        <Text style={[styles.passwordRuleTitle, { color: colors.text }]}>{language === "lo" ? "ເງື່ອນໄຂລະຫັດຜ່ານ:" : "Password requirements:"}</Text>
        <View style={styles.ruleRow}>
          <Ionicons name={password.length >= 6 ? "checkmark-circle" : "ellipse-outline"} size={16} color={password.length >= 6 ? "#10b981" : colors.textMuted} />
          <Text style={[styles.ruleText, { color: password.length >= 6 ? "#10b981" : colors.textMuted }]}>{language === "lo" ? "ຢ່າງໜ້ອຍ 6 ຕົວອັກສອນ" : "At least 6 characters"}</Text>
        </View>
        <View style={styles.ruleRow}>
          <Ionicons name={/[A-Z]/.test(password) ? "checkmark-circle" : "ellipse-outline"} size={16} color={/[A-Z]/.test(password) ? "#10b981" : colors.textMuted} />
          <Text style={[styles.ruleText, { color: /[A-Z]/.test(password) ? "#10b981" : colors.textMuted }]}>{language === "lo" ? "ມີຕົວພິມໃຫຍ່ 1 ຕົວ" : "At least 1 uppercase letter"}</Text>
        </View>
        <View style={styles.ruleRow}>
          <Ionicons name={/[0-9]/.test(password) ? "checkmark-circle" : "ellipse-outline"} size={16} color={/[0-9]/.test(password) ? "#10b981" : colors.textMuted} />
          <Text style={[styles.ruleText, { color: /[0-9]/.test(password) ? "#10b981" : colors.textMuted }]}>{language === "lo" ? "ມີຕົວເລກ 1 ຕົວ" : "At least 1 number"}</Text>
        </View>
      </View>
    </View>
  );

  const renderConfirmation = () => (
    <View style={styles.stepContent}>
      <View style={styles.stepHeader}>
        <Text style={[styles.stepTitle, { color: colors.text }]}>{language === "lo" ? "ຢືນຢັນຂໍ້ມູນ" : "Confirm Information"}</Text>
        <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>{language === "lo" ? "ກະລຸນາກວດສອບຂໍ້ມູນກ່ອນລົງທະບຽນ" : "Please review your information before registering"}</Text>
      </View>

      <View style={[styles.confirmCard, { backgroundColor: isDark ? "rgba(30,33,50,0.5)" : "rgba(255,255,255,0.3)", borderColor: isDark ? "rgba(55,60,85,0.3)" : "rgba(255,255,255,0.5)" }]}>
        <View style={styles.confirmRow}>
          {profileImage ? (
            <Image source={{ uri: profileImage }} style={styles.confirmAvatar} />
          ) : (
            <View style={[styles.confirmAvatar, { backgroundColor: PRIMARY + "12", alignItems: "center", justifyContent: "center" }]}>
              <Ionicons name="person" size={24} color={PRIMARY} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[styles.confirmName, { color: colors.text }]}>{firstName} {lastName}</Text>
            <Text style={[styles.confirmPhone, { color: colors.textSecondary }]}>{fullPhone}</Text>
          </View>
        </View>
      </View>

      <View style={[styles.confirmCard, { backgroundColor: isDark ? "rgba(30,33,50,0.5)" : "rgba(255,255,255,0.3)", borderColor: isDark ? "rgba(55,60,85,0.3)" : "rgba(255,255,255,0.5)" }]}>
        <View style={styles.confirmSection}>
          <Text style={[styles.confirmSectionTitle, { color: colors.textMuted }]}>{language === "lo" ? "ຂໍ້ມູນສ່ວນຕົວ" : "Personal Information"}</Text>
          <View style={styles.confirmInfoGrid}>
            <View style={styles.confirmInfoItem}>
              <Ionicons name="person-outline" size={16} color={colors.textMuted} />
              <Text style={[styles.confirmInfoLabel, { color: colors.textMuted }]}>{t.auth.gender}</Text>
              <Text style={[styles.confirmInfoValue, { color: colors.text }]}>
                {gender === "male" ? t.auth.male : gender === "female" ? t.auth.female : (language === "lo" ? "ອື່ນໆ" : "Other")}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );

  const currentCanProceed = step === 2 ? canProceedStep2 : canProceedStep3;

  return (
    <View style={[styles.container, { backgroundColor: isDark ? "#0d0f1a" : undefined }]}>
      {!isDark && (
        <LinearGradient colors={["#ffffff", "#e0e7ff", "#f3e8ff"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      )}
      <View style={[styles.blob1, { backgroundColor: isDark ? "rgba(0,53,189,0.15)" : "rgba(0,53,189,0.1)" }]} />
      <View style={[styles.blob2, { backgroundColor: isDark ? "rgba(139,92,246,0.1)" : "rgba(168,85,247,0.1)" }]} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={90}
      >
        <View style={[styles.topBar, { paddingTop: insets.top + webTopInset + 8 }]}>
          <Pressable onPress={goBack} style={styles.backBtn} hitSlop={12}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.topBarTitle, { color: colors.text }]}>{t.auth.register}</Text>
          {renderCircularStep()}
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + webBottomInset + 100 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.glassPanel, { backgroundColor: panelBg, borderColor: panelBorder }]}>
            {!showConfirmation && step === 1 && !otpSent && renderStep1Phone()}
            {!showConfirmation && step === 1 && otpSent && !otpVerified && renderStep1Otp()}
            {!showConfirmation && step === 2 && renderStep2()}
            {!showConfirmation && step === 3 && renderStep3()}
            {showConfirmation && renderConfirmation()}
          </View>
        </ScrollView>

        {(step > 1 || showConfirmation) && (
        <View style={[styles.bottomBar, {
          paddingBottom: insets.bottom + webBottomInset + 12,
          backgroundColor: isDark ? "rgba(13,15,26,0.95)" : "rgba(255,255,255,0.9)",
          borderTopColor: isDark ? "rgba(55,60,85,0.3)" : "rgba(0,0,0,0.06)",
        }]}>
          {registerError ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(239,68,68,0.08)", padding: 10, borderRadius: 12, marginBottom: 6, marginHorizontal: 16 }}>
              <Ionicons name="alert-circle" size={16} color="#ef4444" />
              <Text style={{ fontSize: 13, fontFamily: "NotoSansLao_500Medium", color: "#ef4444", flex: 1 }}>{registerError}</Text>
            </View>
          ) : null}
          {showConfirmation ? (
            <Pressable
              style={({ pressed }) => [styles.primaryBtn, loading && { opacity: 0.7 }, pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
              onPress={handleRegister}
              disabled={loading}
              testID="register-btn"
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                  <Text style={styles.primaryBtnText}>{t.auth.register}</Text>
                </>
              )}
            </Pressable>
          ) : step > 1 ? (
            <Pressable
              style={({ pressed }) => [styles.primaryBtn, !currentCanProceed && styles.btnDisabled, pressed && currentCanProceed && { opacity: 0.9, transform: [{ scale: 0.98 }] }]}
              onPress={goNext}
              disabled={!currentCanProceed}
              testID="next-btn"
            >
              <Text style={styles.primaryBtnText}>{step === TOTAL_STEPS ? (language === "lo" ? "ກວດສອບຂໍ້ມູນ" : "Review") : (language === "lo" ? "ຕໍ່ໄປ" : "Next")}</Text>
              <Ionicons name="arrow-forward" size={20} color="#fff" />
            </Pressable>
          ) : null}
        </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  blob1: {
    position: "absolute", top: "10%", left: "5%", width: 300, height: 300, borderRadius: 150,
    ...Platform.select({ web: { filter: "blur(100px)" }, default: { opacity: 0.5 } }),
  },
  blob2: {
    position: "absolute", bottom: "10%", right: "5%", width: 350, height: 350, borderRadius: 175,
    ...Platform.select({ web: { filter: "blur(120px)" }, default: { opacity: 0.5 } }),
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 8,
    zIndex: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  topBarTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontFamily: "NotoSansLao_700Bold",
  },
  
  scrollContent: {
    paddingHorizontal: 24,
  },
  glassPanel: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    ...Platform.select({
      ios: { shadowColor: "rgba(31,38,135,0.07)", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 1, shadowRadius: 32 },
      android: { elevation: 4 },
      default: {},
    }),
  },
  otpPhoneBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  otpPhoneText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "NotoSansLao_600SemiBold",
  },
  otpChangeText: {
    fontSize: 12,
    fontFamily: "NotoSansLao_600SemiBold",
  },
  hintBox: {
    flexDirection: "row",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  hintText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "NotoSansLao_400Regular",
    lineHeight: 18,
  },
  stepContent: { gap: 18 },
  stepHeader: { gap: 4 },
  stepTitle: { fontSize: 20, fontFamily: "NotoSansLao_700Bold" },
  stepSubtitle: { fontSize: 13, fontFamily: "NotoSansLao_400Regular" },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 11, fontFamily: "NotoSansLao_600SemiBold", marginLeft: 4 },
  inputRow: { flexDirection: "row", gap: 8 },
  countryCode: {
    height: 54,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  countryCodeText: { fontSize: 15, fontFamily: "NotoSansLao_600SemiBold" },
  phoneInput: {
    flex: 1,
    height: 54,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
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
  sendOtpBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderRadius: 14,
    backgroundColor: PRIMARY,
    marginTop: 4,
  },
  sendOtpBtnText: { fontSize: 14, fontFamily: "NotoSansLao_600SemiBold", color: "#fff" },
  btnDisabled: { opacity: 0.4 },
  otpRow: { flexDirection: "row", gap: 8, justifyContent: "center" },
  otpBox: {
    width: 46,
    height: 54,
    borderRadius: 14,
    borderWidth: 2,
    fontSize: 20,
    fontFamily: "NotoSansLao_700Bold",
    textAlign: "center",
  },
  resendRow: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "center", marginTop: 6 },
  resendText: { fontSize: 12, fontFamily: "NotoSansLao_600SemiBold", color: PRIMARY },
  avatarPicker: { alignItems: "center", gap: 6 },
  avatarImage: { width: 80, height: 80, borderRadius: 40 },
  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarBadge: {
    position: "absolute",
    top: 56,
    right: "38%",
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  avatarLabel: { fontSize: 12, fontFamily: "NotoSansLao_500Medium" },
  nameRow: { flexDirection: "row", gap: 10 },
  genderRow: { flexDirection: "row", gap: 8 },
  genderOption: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
  },
  genderText: { fontSize: 13, fontFamily: "NotoSansLao_600SemiBold" },
  docSection: { borderTopWidth: 1, paddingTop: 18, gap: 12 },
  docSectionTitle: { fontSize: 15, fontFamily: "NotoSansLao_700Bold" },
  docTypeRow: { flexDirection: "row", gap: 8 },
  docTypeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
  },
  docTypeText: { fontSize: 12, fontFamily: "NotoSansLao_600SemiBold" },
  docUploadRow: { flexDirection: "row", gap: 10 },
  docUploadBox: {
    flex: 1,
    height: 100,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    overflow: "hidden",
  },
  docImage: { width: "100%", height: "100%", borderRadius: 16 },
  docUploadLabel: { fontSize: 11, fontFamily: "NotoSansLao_500Medium" },
  errorText: { fontSize: 11, fontFamily: "NotoSansLao_500Medium", color: "#f43f5e", marginLeft: 4 },
  passwordRules: {
    padding: 14,
    borderRadius: 14,
    gap: 8,
  },
  passwordRuleTitle: { fontSize: 12, fontFamily: "NotoSansLao_600SemiBold" },
  ruleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  ruleText: { fontSize: 12, fontFamily: "NotoSansLao_400Regular" },
  confirmCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  confirmRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  confirmAvatar: { width: 52, height: 52, borderRadius: 26 },
  confirmName: { fontSize: 17, fontFamily: "NotoSansLao_700Bold" },
  confirmPhone: { fontSize: 13, fontFamily: "NotoSansLao_400Regular", marginTop: 2 },
  confirmSection: { gap: 10 },
  confirmSectionTitle: { fontSize: 11, fontFamily: "NotoSansLao_600SemiBold", textTransform: "uppercase", letterSpacing: 1 },
  confirmInfoGrid: { gap: 10 },
  confirmInfoItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  confirmInfoLabel: { fontSize: 12, fontFamily: "NotoSansLao_500Medium", width: 60 },
  confirmInfoValue: { fontSize: 14, fontFamily: "NotoSansLao_600SemiBold" },
  confirmDocType: { fontSize: 14, fontFamily: "NotoSansLao_600SemiBold" },
  confirmDocRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  confirmDocThumb: { width: 80, height: 54, borderRadius: 10 },
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  primaryBtn: {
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
  primaryBtnText: { fontSize: 16, fontFamily: "NotoSansLao_700Bold", color: "#fff" },
  successContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  successIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  successTitle: { fontSize: 24, fontFamily: "NotoSansLao_700Bold", marginBottom: 6 },
  successSubtitle: { fontSize: 14, fontFamily: "NotoSansLao_400Regular" },
  successInfoRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  successAvatar: { width: 52, height: 52, borderRadius: 26 },
  successName: { fontSize: 17, fontFamily: "NotoSansLao_700Bold" },
  successPhone: { fontSize: 13, fontFamily: "NotoSansLao_400Regular", marginTop: 2 },
  successDivider: { height: 1, marginVertical: 14 },
  successDetailGrid: { gap: 10 },
  successDetailItem: { flexDirection: "row", justifyContent: "space-between" },
  successDetailLabel: { fontSize: 12, fontFamily: "NotoSansLao_500Medium" },
  successDetailValue: { fontSize: 14, fontFamily: "NotoSansLao_600SemiBold" },
  credentialBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  credentialHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 2,
  },
  credentialTitle: {
    fontSize: 15,
    fontFamily: "NotoSansLao_700Bold",
  },
  credentialRow: {
    gap: 4,
  },
  credentialLabel: {
    fontSize: 11,
    fontFamily: "NotoSansLao_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  credentialValueBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  credentialValue: {
    fontSize: 15,
    fontFamily: "NotoSansLao_600SemiBold",
    letterSpacing: 0.5,
  },
  credentialNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  credentialNoteText: {
    fontSize: 11,
    fontFamily: "NotoSansLao_400Regular",
    fontStyle: "italic",
  },
});

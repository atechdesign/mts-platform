// Web-safe in-app feedback (toast + confirm dialog).
//
// WHY: React Native's `Alert.alert(...)` is a SILENT NO-OP on Expo web, so any
// validation warning, error, success message, or confirm dialog shown through
// it is invisible on the web build — the user taps a button and "nothing
// happens". This provider replaces that with overlays built from plain RN
// primitives (View / Modal / Animated) that render on both web and native.
//
// USAGE:
//   const { toast, confirm } = useFeedback();
//   toast("ບັນທຶກສຳເລັດ", "success");
//   if (await confirm({ title: "ຢືນຢັນການໂອນ?", destructive: true })) { ... }
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Animated, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";

export type ToastKind = "success" | "error" | "info" | "warning";

export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button for irreversible/destructive actions. */
  destructive?: boolean;
};

type FeedbackContextValue = {
  /** Transient snackbar. Auto-dismisses; errors linger a little longer. */
  toast: (message: string, kind?: ToastKind) => void;
  /** Web-safe confirm dialog. Resolves true (confirm) / false (cancel/dismiss). */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const noop = () => {};
const FeedbackContext = createContext<FeedbackContextValue>({
  toast: noop,
  confirm: async () => false,
});

export function useFeedback(): FeedbackContextValue {
  return useContext(FeedbackContext);
}

const KIND_META: Record<ToastKind, { color: string; icon: keyof typeof Ionicons.glyphMap }> = {
  success: { color: "#059669", icon: "checkmark-circle" },
  error: { color: "#dc2626", icon: "alert-circle" },
  warning: { color: "#d97706", icon: "warning" },
  info: { color: "#2563eb", icon: "information-circle" },
};

type ToastState = { id: number; message: string; kind: ToastKind } | null;
type ConfirmState = (ConfirmOptions & { resolve: (value: boolean) => void }) | null;

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const insets = useSafeAreaInsets();

  const [toastState, setToastState] = useState<ToastState>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);

  const anim = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counter = useRef(0);

  const hideToast = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    Animated.timing(anim, {
      toValue: 0,
      duration: 160,
      useNativeDriver: Platform.OS !== "web",
    }).start(() => setToastState(null));
  }, [anim]);

  const toast = useCallback(
    (message: string, kind: ToastKind = "info") => {
      const text = String(message ?? "").trim();
      if (!text) return;
      if (timer.current) clearTimeout(timer.current);
      counter.current += 1;
      setToastState({ id: counter.current, message: text, kind });
      anim.setValue(0);
      Animated.timing(anim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: Platform.OS !== "web",
      }).start();
      timer.current = setTimeout(hideToast, kind === "error" ? 4500 : 3000);
    },
    [anim, hideToast],
  );

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ ...options, resolve });
    });
  }, []);

  const resolveConfirm = useCallback(
    (value: boolean) => {
      setConfirmState((prev) => {
        prev?.resolve(value);
        return null;
      });
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const value = useMemo<FeedbackContextValue>(() => ({ toast, confirm }), [toast, confirm]);

  const kindMeta = toastState ? KIND_META[toastState.kind] : null;

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      {toastState && kindMeta ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.toastWrap,
            {
              top: insets.top + 10,
              opacity: anim,
              transform: [
                {
                  translateY: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-14, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Pressable
            onPress={hideToast}
            style={[
              styles.toastCard,
              {
                backgroundColor: isDark ? "#0b1a33" : "#ffffff",
                borderColor: kindMeta.color,
              },
            ]}
          >
            <Ionicons name={kindMeta.icon} size={20} color={kindMeta.color} />
            <Text style={[styles.toastText, { color: colors.text }]} numberOfLines={3}>
              {toastState.message}
            </Text>
          </Pressable>
        </Animated.View>
      ) : null}

      <Modal
        visible={!!confirmState}
        transparent
        animationType="fade"
        onRequestClose={() => resolveConfirm(false)}
      >
        <Pressable style={styles.confirmBackdrop} onPress={() => resolveConfirm(false)}>
          <Pressable
            style={[
              styles.confirmCard,
              { backgroundColor: isDark ? "#0b1a33" : "#ffffff", borderColor: colors.modalBorder },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={[styles.confirmTitle, { color: colors.text }]}>
              {confirmState?.title}
            </Text>
            {confirmState?.message ? (
              <Text style={[styles.confirmMessage, { color: colors.textSecondary }]}>
                {confirmState.message}
              </Text>
            ) : null}
            <View style={styles.confirmActions}>
              <Pressable
                onPress={() => resolveConfirm(false)}
                style={({ pressed }) => [
                  styles.confirmBtn,
                  {
                    backgroundColor: colors.cancelBtnBg,
                    borderColor: colors.cancelBtnBorder,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text style={[styles.confirmBtnText, { color: colors.text }]}>
                  {confirmState?.cancelLabel ?? (lo ? "ຍົກເລີກ" : "Cancel")}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => resolveConfirm(true)}
                style={({ pressed }) => [
                  styles.confirmBtn,
                  {
                    backgroundColor: confirmState?.destructive ? "#dc2626" : "#0035BD",
                    borderColor: "transparent",
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text style={[styles.confirmBtnText, { color: "#ffffff" }]}>
                  {confirmState?.confirmLabel ?? (lo ? "ຢືນຢັນ" : "Confirm")}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </FeedbackContext.Provider>
  );
}

const styles = StyleSheet.create({
  toastWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    paddingHorizontal: 16,
    zIndex: 9999,
  },
  toastCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    maxWidth: 520,
    width: "100%",
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  toastText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  confirmCard: {
    width: "100%",
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: 18,
    padding: 20,
    gap: 8,
  },
  confirmTitle: {
    fontSize: 16,
    fontWeight: "900",
    lineHeight: 23,
  },
  confirmMessage: {
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 19,
  },
  confirmActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
  },
  confirmBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: "800",
  },
});

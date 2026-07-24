import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Image,
  StyleSheet,
  Animated,
  Easing,
  Platform,
} from "react-native";
import { LaoText as Text } from "@/components/LaoText";

const LOGO = require("@/assets/images/splash-icon.png");

interface Props {
  /**
   * Tells the overlay the app is fully ready. The progress bar fast-forwards
   * to 100% and the overlay fades out. Pass `true` once fonts + critical
   * data are loaded; the overlay will dismiss itself shortly after.
   */
  ready?: boolean;
  /** Background color — defaults to match `app.json` splash bg. */
  backgroundColor?: string;
  /** Accent color for the progress bar. */
  accentColor?: string;
  /** Logo edge length in px. Smaller than the native splash by design. */
  logoSize?: number;
  /** How long the progress bar takes to crawl 0 → 90% on its own. */
  durationMs?: number;
  /** Hide-overlay callback fired after the fade-out finishes. */
  onHidden?: () => void;
}

/**
 * Custom splash overlay that takes over from the native splash screen.
 * Renders a smaller logo than the native splash plus an animated progress
 * bar so boot feels intentional rather than frozen.
 *
 * Behavior:
 *   - On mount, the bar animates 0 → 90% over `durationMs`. It pauses at
 *     90% so the user sees clear progress without a fake "100%" while
 *     async work is still happening.
 *   - When `ready` flips to true, the bar springs to 100%, then the whole
 *     overlay fades out and unmounts.
 */
export function SplashOverlay({
  ready = false,
  backgroundColor = "#F5F7FB",
  accentColor = "#0035BD",
  logoSize = 96,
  durationMs = 1800,
  onHidden,
}: Props) {
  const progress = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const [hidden, setHidden] = useState(false);

  // Initial crawl 0 → 0.9 — keeps headroom so we can finish the bar when
  // `ready` arrives without the user seeing it sit at 100% for too long.
  useEffect(() => {
    Animated.timing(progress, {
      toValue: 0.9,
      duration: durationMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [durationMs, progress]);

  // When `ready` flips, sprint to 100% and fade out the overlay.
  useEffect(() => {
    if (!ready) return;

    Animated.sequence([
      Animated.timing(progress, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setHidden(true);
        onHidden?.();
      }
    });
  }, [ready, progress, opacity, onHidden]);

  if (hidden) return null;

  const widthInterpolation = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <Animated.View
      pointerEvents={ready ? "none" : "auto"}
      style={[st.fill, { backgroundColor, opacity }]}
    >
      <View style={st.center}>
        <Image
          source={LOGO}
          style={{ width: logoSize, height: logoSize }}
          resizeMode="contain"
        />
        <Text style={st.appName}>Mineral Tracking System</Text>

        <View style={st.progressTrack}>
          <Animated.View
            style={[
              st.progressFill,
              { width: widthInterpolation, backgroundColor: accentColor },
            ]}
          />
        </View>

        <Text style={st.loadingHint}>Loading…</Text>
      </View>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  // Full-screen overlay with a high zIndex so it sits above route content.
  fill: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    elevation: 1000,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web" ? { position: "fixed" as any } : null),
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
    width: "70%",
    maxWidth: 320,
  },
  appName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1e293b",
    marginTop: 16,
    letterSpacing: 0.3,
  },
  progressTrack: {
    width: "100%",
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(0,53,189,0.12)",
    marginTop: 24,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  loadingHint: {
    fontSize: 11,
    color: "#64748b",
    marginTop: 10,
    fontWeight: "500",
  },
});

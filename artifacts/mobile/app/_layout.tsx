// Patch RN <Text> globally to use Noto Sans Lao before any UI renders.
// Side-effect import — must run before any other component imports the
// `Text` from "react-native".
import "@/lib/lao-text-setup";

import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, router, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import {
  NotoSansLao_400Regular,
  NotoSansLao_500Medium,
  NotoSansLao_600SemiBold,
  NotoSansLao_700Bold,
} from "@expo-google-fonts/noto-sans-lao";
import React, { useEffect, useState } from "react";
import { Platform } from "react-native";
import { SplashOverlay } from "@/components/SplashOverlay";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import * as CrashReporter from "@/lib/crash-reporter";
import { queryClient } from "@/lib/query-client";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { LanguageProvider } from "@/lib/language-context";
import { ThemeProvider, useTheme } from "@/lib/theme-context";
import { PolicyProvider } from "@/lib/policy-context";
import { ModuleProvider } from "@/lib/module-context";
import { QuickActionProvider } from "@/lib/quick-action-context";
import { NotificationProvider } from "@/lib/notification-context";
import { BannerProvider } from "@/lib/banner-context";
import { FeedbackProvider } from "@/lib/feedback-context";
import { NewsProvider } from "@/lib/news-context";
import { PermissionsProvider } from "@/lib/permissions-context";
import { PermitWorkflowProvider } from "@/lib/permit-workflow-context";
import { NetworkProvider } from "@/lib/network-context";
import { GlobalChatbotFAB } from "@/components/GlobalChatbotFAB";
import { OfflineBanner } from "@/components/OfflineBanner";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { initOneSignal, requestPushPermission } from "@/lib/onesignal";

SplashScreen.preventAutoHideAsync();

const SHARED_ROUTE_NAMES = new Set([
  "account-settings",
  "my-signature",
  "help",
  "about",
  "construction-permit",
  "construction-permit-document",
  "water-service",
  "garbage-service",
  "service-detail",
  "personal-info",
  "org-info",
  "notifications",
  "lvis-modules",
  "lvis-report",
  "pw-report",
  "lvis-verification",
  "wallet-topup",
  "wallet-history",
  "wallet-pending",
  "wallet-transfer",
  "news-detail",
  "officer-news",
  "chatbot",
  "gis-map",
  "officer-water-management",
  "quota-sales",
  "royalty-calc",
  "calc-detail",
  "mineral-movement",
  "transport-manifest",
  "transport-manifest-create",
  "checkpoint-duties",
  "approvals",
  "stockpile",
  "concession-watchlist",
  "company-registry",
  "field-incident",
  "fleet-status",
]);

function useProtectedRoute() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (isLoading) return;

    const inAuth = segments[0] === "(auth)";
    const inAdmin = segments[0] === "(admin)";
    const inTabs = segments[0] === "(tabs)";
    const inOfficer = segments[0] === "(officer)";
    const inOperator = segments[0] === "(operator)";
    const inCompany = segments[0] === "(company)";

    const inShared = SHARED_ROUTE_NAMES.has(String(segments[0] ?? ""));

    if (!user) {
      if (!inAuth) {
        router.replace("/(auth)/login");
      }
    } else if (inShared) {
    } else if (user.role === "minister") {
      if (!inOfficer) {
        router.replace("/(officer)");
      }
    } else if (user.role === "admin" || user.role === "superadmin") {
      if (!inAdmin) {
        router.replace("/(admin)");
      }
    } else if (user.role === "officer") {
      if (!inOfficer) {
        router.replace("/(officer)");
      }
    } else if (user.role === "operator") {
      if (!inOperator) {
        router.replace("/(operator)");
      }
    } else if (user.role === "company") {
      // Company users land in the dedicated (company) tab group with
      // Finance / Requests / Workspace etc. — distinct from the citizen
      // (tabs) group.
      if (!inCompany) {
        router.replace("/(company)");
      }
    } else {
      // Designer + citizen (and any unmapped role) share the (tabs) group
      // until the designer feature set has dedicated screens. Avoids routing
      // to a non-existent (designer)/ folder.
      if (!inTabs) {
        router.replace("/(tabs)");
      }
    }
  }, [user, isLoading, segments]);
}

function RootLayoutNav() {
  useProtectedRoute();
  const { isDark } = useTheme();

  return (
    <View style={{ flex: 1 }}>
    <Stack
      screenOptions={{
        headerBackTitle: "Back",
        contentStyle: { backgroundColor: isDark ? "#030912" : Colors.background },
        // Default screen transition — every navigation push slides in from
        // the right (mirrors what we previously set per-screen on
        // account-settings / personal-info / chatbot). Individual screens
        // can still override with their own `animation:` prop.
        animation: "slide_from_right",
        animationDuration: 240,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="(officer)" options={{ headerShown: false }} />
      <Stack.Screen name="(company)" options={{ headerShown: false }} />
      <Stack.Screen name="(operator)" options={{ headerShown: false }} />
      <Stack.Screen name="(admin)" options={{ headerShown: false }} />
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      {/* Account settings — full-screen with a horizontal push transition.
          `presentation: "card"` + `animation: "slide_from_right"` gives the
          screen a standard navigation feel (slide-in from the right on
          open, slide-out to the right on back) instead of a bottom-sheet
          modal. Same behavior across all role groups. */}
      <Stack.Screen
        name="account-settings"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="my-signature"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="help"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="about"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen name="service-detail" options={{ headerShown: false }} />
      <Stack.Screen name="chatbot" options={{ headerShown: false, animation: "slide_from_bottom" }} />
      <Stack.Screen name="news-detail" options={{ headerShown: false }} />
      <Stack.Screen name="officer-news" options={{ headerShown: false }} />
      <Stack.Screen name="gis-map" options={{ headerShown: false }} />
      {/* Personal info — same horizontal push transition as account-settings
          for a consistent navigation feel from profile screens. */}
      <Stack.Screen
        name="personal-info"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      {/* Organization info — full-screen detail view opened from the
          profile menu. Same horizontal push as the other profile children. */}
      <Stack.Screen
        name="org-info"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen name="notifications" options={{ headerShown: false }} />
      <Stack.Screen name="wallet-topup" options={{ headerShown: false }} />
      <Stack.Screen name="wallet-history" options={{ headerShown: false }} />
      <Stack.Screen name="wallet-pending" options={{ headerShown: false }} />
      <Stack.Screen name="wallet-transfer" options={{ headerShown: false }} />
      {/* Quota & Sales Management — opened from the Mineral Operations
          category in the Management tab. Same horizontal push as the other
          shared detail screens. */}
      <Stack.Screen
        name="quota-sales"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      {/* Royalty Calculation — Mineral Operations sibling to quota-sales.
          Same horizontal push presentation. */}
      <Stack.Screen
        name="royalty-calc"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="calc-detail"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      {/* Mineral Movement — opened from the Transport & Vehicles category.
          Same horizontal push as the other shared detail screens. */}
      <Stack.Screen
        name="mineral-movement"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      {/* Transport Manifest — issuance of QR-coded shipment manifests.
          Sibling of mineral-movement; same horizontal push. */}
      <Stack.Screen
        name="transport-manifest"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      {/* Transport Manifest — Create form. Slides up from the bottom as a
          modal so it reads as a focused entry task rather than a navigation
          deeper into the manifest hierarchy. */}
      <Stack.Screen
        name="transport-manifest-create"
        options={{
          headerShown: false,
          presentation: "modal",
          animation: "slide_from_bottom",
          animationDuration: 300,
          gestureEnabled: true,
        }}
      />
      {/* Checkpoint Duties — officer-side QR scan + departure confirmation
          at a checkpoint. Sibling of transport-manifest. */}
      <Stack.Screen
        name="checkpoint-duties"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="approvals"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="stockpile"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="concession-watchlist"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="company-registry"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="field-incident"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="fleet-status"
        options={{
          headerShown: false,
          presentation: "card",
          animation: "slide_from_right",
          animationDuration: 280,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen name="+not-found" />
    </Stack>
    <GlobalChatbotFAB />
    </View>
  );
}

// Initialise crash reporting once at module load — the seam is a no-op
// until a real SDK (e.g. Sentry) is wired in `lib/crash-reporter.ts`.
CrashReporter.init();

export default function RootLayout() {
  // Google's official Noto Sans Lao via @expo-google-fonts/noto-sans-lao.
  // Each named import resolves to the asset module that expo-font registers
  // under the same key (e.g. `NotoSansLao_400Regular`). Web is handled by
  // the Google Fonts <link> injected from `LaoText` / lao-text-setup.
  const [fontsLoaded, fontError] = useFonts(
    Platform.OS === "web"
      ? {}
      : {
          NotoSansLao_400Regular,
          NotoSansLao_500Medium,
          NotoSansLao_600SemiBold,
          NotoSansLao_700Bold,
        }
  );

  useEffect(() => {
    if (Platform.OS === "web") {
      const existing = document.querySelector('link[href*="Noto+Sans+Lao"]');
      if (!existing) {
        const link = document.createElement("link");
        link.href = "https://fonts.googleapis.com/css2?family=Noto+Sans+Lao:wght@400;500;600;700;800;900&display=swap";
        link.rel = "stylesheet";
        document.head.appendChild(link);
      }
    }
  }, []);

  // Initialize OneSignal push once at app start (no-op on web / when
  // EXPO_PUBLIC_ONESIGNAL_APP_ID is unset). Device→user binding happens in
  // auth-context via OneSignal.login() on sign-in.
  useEffect(() => {
    initOneSignal();
    requestPushPermission();
  }, []);

  // Hide the native splash as soon as fonts have a verdict (loaded OR
  // errored). The custom <SplashOverlay> below takes over from here so the
  // user sees a smaller logo + progress bar instead of a frozen native
  // splash. Slight delay before flipping `appReady` lets the overlay's
  // progress bar finish its visual cue rather than disappearing instantly.
  const [appReady, setAppReady] = useState(false);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
      // Small delay so the overlay can show its initial progress crawl
      // rather than fast-forwarding to 100% on the first frame.
      const t = setTimeout(() => setAppReady(true), 600);
      return () => clearTimeout(t);
    }
  }, [fontsLoaded, fontError]);

  // Render the app tree even before fonts are ready — `<SplashOverlay>`
  // covers it during the boot transition.
  // Provider order matters. Outer → inner roughly mirrors dependency direction:
  //   ErrorBoundary           — must wrap everything so unhandled renders surface
  //   QueryClientProvider     — used by AuthProvider on signIn/refresh
  //   GestureHandlerRootView  — required by reanimated/gesture handler at root
  //   KeyboardProvider        — wraps inputs; safe anywhere above screens
  //   LanguageProvider        — Theme + downstream UI read translated strings
  //   ThemeProvider           — Auth + UI screens read colors/isDark
  //   AuthProvider            — Notification/Policy/Permission read user/role
  //   NotificationProvider    — push token registration depends on auth user
  //   PolicyProvider          — gates UI based on role
  //   Banner/News/Module/...  — feature data — order among siblings irrelevant
  // Re-order at your own risk: shuffling Theme above Language, or Auth above
  // Theme, has historically caused color flashes / undefined translations.
  return (
    <ErrorBoundary
      onError={(error, stackTrace) =>
        CrashReporter.captureException(error, { componentStack: stackTrace })
      }
    >
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <NetworkProvider>
            <GestureHandlerRootView>
              <KeyboardProvider>
                <LanguageProvider>
                  <ThemeProvider>
                    <AuthProvider>
                      <NotificationProvider>
                        <PolicyProvider>
                          <BannerProvider>
                            <NewsProvider>
                              <ModuleProvider>
                                <PermissionsProvider>
                                  <QuickActionProvider>
                                    <PermitWorkflowProvider>
                                      <FeedbackProvider>
                                        <RootLayoutNav />
                                        <OfflineBanner />
                                      </FeedbackProvider>
                                    </PermitWorkflowProvider>
                                  </QuickActionProvider>
                                </PermissionsProvider>
                              </ModuleProvider>
                            </NewsProvider>
                          </BannerProvider>
                        </PolicyProvider>
                      </NotificationProvider>
                    </AuthProvider>
                  </ThemeProvider>
                </LanguageProvider>
              </KeyboardProvider>
            </GestureHandlerRootView>
          </NetworkProvider>
        </QueryClientProvider>

        {/* Splash overlay — sits above the entire app tree until fonts +
            critical state finish loading. Auto-dismisses with a fade-out. */}
        <SplashOverlay ready={appReady} />
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const NATIVE_TAB_TOP_PADDING = 8;
const NATIVE_TAB_CONTENT_HEIGHT = 54;
const NATIVE_TAB_MIN_BOTTOM_PADDING = 20;
const ANDROID_EDGE_TO_EDGE_BOTTOM_FALLBACK = 24;

type BottomTabBarMetricsOptions = {
  webHeight?: number;
  webBottomPadding?: number;
};

export function useBottomTabBarMetrics({
  webHeight = 84,
  webBottomPadding = 20,
}: BottomTabBarMetricsOptions = {}) {
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const reportedBottomInset =
    Platform.OS === "android"
      ? Math.max(insets.bottom, ANDROID_EDGE_TO_EDGE_BOTTOM_FALLBACK)
      : insets.bottom;
  const nativeBottomPadding = Math.max(
    NATIVE_TAB_MIN_BOTTOM_PADDING,
    reportedBottomInset
  );

  return {
    height: isWeb
      ? webHeight
      : NATIVE_TAB_TOP_PADDING + NATIVE_TAB_CONTENT_HEIGHT + nativeBottomPadding,
    paddingTop: NATIVE_TAB_TOP_PADDING,
    paddingBottom: isWeb ? webBottomPadding : nativeBottomPadding,
  };
}

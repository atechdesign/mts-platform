import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Pressable, StyleSheet, Platform, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { apiRequest } from "@/lib/query-client";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;

interface BCELRate {
  buy: number;
  sell: number;
  updatedAt: string;
  loading: boolean;
}

const MONTHS_EN = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const MONTHS_LO = [
  "ມັງກອນ", "ກຸມພາ", "ມີນາ", "ເມສາ", "ພຶດສະພາ", "ມິຖຸນາ",
  "ກໍລະກົດ", "ສິງຫາ", "ກັນຍາ", "ຕຸລາ", "ພະຈິກ", "ທັນວາ",
];

function formatDateTime(iso: string, lo: boolean): string {
  if (!iso) return "";
  const d = new Date(iso);
  const day = String(d.getDate()).padStart(2, "0");
  const mo = (lo ? MONTHS_LO : MONTHS_EN)[d.getMonth()];
  const yr = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${day} ${mo} ${yr} · ${hh}:${mm}`;
}

function formatNum(n: number): string {
  return n.toLocaleString("en-US");
}

interface Props {
  /** Override accent color used for the icon and refresh button. */
  accentColor?: string;
  /** Bottom margin of the card (default 14). Pass 0 if the parent owns spacing. */
  marginBottom?: number;
  /**
   * Compact header variant. Renders only the two rates inline (no title,
   * timestamp, or refresh) so the widget fits beside a screen header.
   * Tap to refresh in compact mode — visual feedback is the loading state.
   */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Self-contained BCEL exchange rate widget. Each instance manages its own
 * fetch lifecycle, so dropping it onto multiple screens (Overview, Revenue,
 * etc.) is safe — they each render the latest data independently.
 *
 * Layout: icon + title/timestamp on the left, two rate columns ("ຂາຍ" /
 * "ຊື້") in the middle, refresh button on the right.
 */
export function BcelRateWidget({ accentColor = PRIMARY, marginBottom = 14, compact = false, style }: Props) {
  const { isDark, colors } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";

  const [rate, setRate] = useState<BCELRate>({
    buy: 22185,
    sell: 22071,
    updatedAt: "",
    loading: true,
  });
  const fetchedOnce = useRef(false);

  const fetchRate = useCallback(async () => {
    setRate((r) => ({ ...r, loading: true }));
    try {
      const res = await apiRequest("GET", "/api/exchange-rate/bcel");
      const data = await res.json();
      setRate({
        buy: data.buy,
        sell: data.sell,
        updatedAt: data.updatedAt,
        loading: false,
      });
    } catch {
      setRate((r) => ({ ...r, loading: false }));
    }
  }, []);

  useEffect(() => {
    if (!fetchedOnce.current) {
      fetchedOnce.current = true;
      fetchRate();
    }
  }, [fetchRate]);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // Compact variant — pill matching the notification button height (44px),
  // sits beside it in the page header. Each column stacks the rate label
  // ("ຂາຍ (K/$)" / "ຊື້ (K/$)") above the number so the user can identify
  // which way the rate runs at a glance. Explicit refresh icon on the right.
  if (compact) {
    return (
      <View
        style={[
          st.compactPill,
          {
            backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)",
            borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.12)",
          },
          style,
        ]}
      >
        <View style={st.compactCol}>
          <Text style={[st.compactLabel, { color: colors.textMuted }]}>
            {lo ? "ຂາຍ" : "Sell"}
          </Text>
          <Text style={[st.compactRate, { color: colors.text }]}>
            {rate.loading ? "—" : formatNum(rate.sell)}
          </Text>
        </View>
        <View
          style={[
            st.compactDivider,
            { backgroundColor: isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.18)" },
          ]}
        />
        <View style={st.compactCol}>
          <Text style={[st.compactLabel, { color: colors.textMuted }]}>
            {lo ? "ຊື້" : "Buy"}
          </Text>
          <Text style={[st.compactRate, { color: colors.text }]}>
            {rate.loading ? "—" : formatNum(rate.buy)}
          </Text>
        </View>

        {/* Explicit refresh button — clear affordance that the data is
            re-fetchable. Disabled while a fetch is already in flight. */}
        <Pressable
          onPress={() => { haptic(); fetchRate(); }}
          disabled={rate.loading}
          hitSlop={8}
          style={({ pressed }) => [
            st.compactRefreshBtn,
            { opacity: pressed ? 0.5 : rate.loading ? 0.4 : 1 },
          ]}
        >
          <Ionicons
            name="refresh-outline"
            size={16}
            color={rate.loading ? colors.textMuted : accentColor}
          />
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={[
        st.card,
        {
          backgroundColor: isDark ? "rgba(30,35,60,0.95)" : "#fff",
          borderColor: isDark ? "rgba(255,255,255,0.08)" : "#e8eaf6",
          marginBottom,
        },
        style,
      ]}
    >
      {/* Left: icon + title + timestamp */}
      <View style={st.left}>
        <View style={[st.iconCircle, { backgroundColor: isDark ? "rgba(26,90,232,0.18)" : "#eef2ff" }]}>
          <Ionicons name="trending-up" size={18} color={accentColor} />
        </View>
        <View style={{ marginLeft: 10 }}>
          <Text style={[st.title, { color: colors.text }]}>{lo ? "ອັດຕາ BCEL" : "BCEL Rate"}</Text>
          <Text style={[st.time, { color: colors.textMuted }]}>
            {rate.loading ? "..." : formatDateTime(rate.updatedAt, lo)}
          </Text>
        </View>
      </View>

      {/* Rates: left = sell (higher), right = buy (lower) */}
      <View style={st.rates}>
        <View style={st.rateCol}>
          <Text style={[st.rateLabel, { color: colors.textMuted }]}>
            {lo ? "ຂາຍ (K/$)" : "Sell (K/$)"}
          </Text>
          <Text style={[st.rateVal, { color: colors.text }]}>
            {rate.loading ? "—" : formatNum(rate.sell)}
          </Text>
        </View>
        <View
          style={[
            st.divider,
            { backgroundColor: isDark ? "rgba(255,255,255,0.1)" : "#e8eaf6" },
          ]}
        />
        <View style={st.rateCol}>
          <Text style={[st.rateLabel, { color: colors.textMuted }]}>
            {lo ? "ຊື້ (K/$)" : "Buy (K/$)"}
          </Text>
          <Text style={[st.rateVal, { color: colors.text }]}>
            {rate.loading ? "—" : formatNum(rate.buy)}
          </Text>
        </View>
      </View>

      {/* Refresh */}
      <Pressable
        onPress={() => {
          haptic();
          fetchRate();
        }}
        style={st.refreshBtn}
        hitSlop={8}
      >
        <Ionicons
          name="refresh-outline"
          size={18}
          color={rate.loading ? colors.textMuted : accentColor}
        />
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: "#0035BD",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  left: { flexDirection: "row", alignItems: "center", flex: 1 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 13, fontWeight: "700" },
  time: { fontSize: 10, marginTop: 1 },
  rates: { flexDirection: "row", alignItems: "center", gap: 12 },
  rateCol: { alignItems: "center", minWidth: 60 },
  rateLabel: { fontSize: 10, fontWeight: "500", marginBottom: 2 },
  rateVal: { fontSize: 15, fontWeight: "700" },
  divider: { width: 1, height: 28 },
  refreshBtn: { marginLeft: 10, padding: 4 },

  // Compact header variant — pill matches the 44px notification button
  // height, so the two controls share a clean horizontal baseline. Each
  // column stacks a small label over the rate value.
  compactPill: {
    flexDirection: "row",
    alignItems: "center",
    height: 42,
    paddingHorizontal: 10,
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  compactCol: { alignItems: "center", justifyContent: "center" },
  compactLabel: { fontSize: 9, fontWeight: "500", marginBottom: 1 },
  compactRate: { fontSize: 12, fontWeight: "800", letterSpacing: -0.2 },
  compactDivider: { width: 1, height: 26 },
  // Refresh button slot at the right edge of the compact pill.
  compactRefreshBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 4,
  },
});

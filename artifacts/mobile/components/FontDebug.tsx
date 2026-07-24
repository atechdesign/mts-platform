import React from "react";
import { View, Text as RNText, StyleSheet } from "react-native";
import { LaoText } from "@/components/LaoText";

const SAMPLE = "ສະບາຍດີ ABC 123";

/**
 * Drop-in diagnostic for the Noto Sans Lao font setup. Place anywhere on
 * any screen to see exactly what's working. Compare the rows visually:
 *
 *   row 1 — RN Text default (should be NotoSansLao via the global patch)
 *   row 2 — RN Text with explicit `fontFamily: NotoSansLao-Regular` (proves
 *           whether the .ttf is loaded into the native bundle at all)
 *   row 3 — LaoText (the wrapper component)
 *   rows 4–6 — explicit weights 500 / 600 / 700
 *
 * If row 2 looks the same as row 1 → patch isn't running (JS issue).
 * If rows 1, 2, 3 ALL look like a system font → fonts didn't load
 *   natively, you need to fully rebuild the dev client.
 *
 * Remove after diagnosis.
 */
export function FontDebug() {
  return (
    <View style={s.box}>
      <RNText style={s.label}>1. RN Text (no fontFamily)</RNText>
      <RNText style={s.sample}>{SAMPLE}</RNText>

      <RNText style={s.label}>2. Explicit NotoSansLao_400Regular</RNText>
      <RNText style={[s.sample, { fontFamily: "NotoSansLao_400Regular" }]}>{SAMPLE}</RNText>

      <RNText style={s.label}>3. LaoText (default weight)</RNText>
      <LaoText style={s.sample}>{SAMPLE}</LaoText>

      <RNText style={s.label}>4. NotoSansLao_500Medium</RNText>
      <RNText style={[s.sample, { fontFamily: "NotoSansLao_500Medium" }]}>{SAMPLE}</RNText>

      <RNText style={s.label}>5. NotoSansLao_600SemiBold</RNText>
      <RNText style={[s.sample, { fontFamily: "NotoSansLao_600SemiBold" }]}>{SAMPLE}</RNText>

      <RNText style={s.label}>6. NotoSansLao_700Bold</RNText>
      <RNText style={[s.sample, { fontFamily: "NotoSansLao_700Bold" }]}>{SAMPLE}</RNText>
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    margin: 16,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#eab308",
    backgroundColor: "#fefce8",
    gap: 6,
  },
  label: { fontSize: 10, color: "#854d0e", fontWeight: "600", marginTop: 4 },
  sample: { fontSize: 18, color: "#0f172a" },
});

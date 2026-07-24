import React from "react";
import { View, StyleSheet } from "react-native";
import QRCode from "react-native-qrcode-svg";

interface QRCodeDisplayProps {
  value: string;
  size: number;
  color?: string;
  backgroundColor?: string;
}

/**
 * Real, scannable QR code (react-native-qrcode-svg).
 *
 * Previously this rendered a hash-derived matrix that merely *looked* like a QR
 * but decoded to nothing when scanned. It now encodes `value` into a genuine,
 * phone-scannable QR code — used for wallet top-up payment data and transport
 * manifest references.
 */
export function QRCodeDisplay({
  value,
  size,
  color = "#000",
  backgroundColor = "#fff",
}: QRCodeDisplayProps) {
  const text = (value ?? "").trim();

  return (
    <View
      style={[styles.container, { width: size, height: size, backgroundColor }]}
    >
      {text ? (
        <QRCode
          value={text}
          size={size}
          color={color}
          backgroundColor={backgroundColor}
          ecl="M"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
});

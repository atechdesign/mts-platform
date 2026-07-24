import React, { useRef, useEffect, useCallback } from "react";
import { View, StyleSheet } from "react-native";
import WebView, { WebViewMessageEvent } from "react-native-webview";
import { Parcel } from "@/lib/gis-types";
import { generateLeafletHtml } from "@/lib/leaflet-map-html";
import { useTheme } from "@/lib/theme-context";

export default function GisMapView({
  parcels,
  selectedId,
  onSelectParcel,
  onZoomChange,
  zoomTo,
}: {
  parcels: Parcel[];
  selectedId: string | null;
  onSelectParcel: (p: Parcel) => void;
  onZoomChange: (latDelta: number) => void;
  zoomTo: { latitude: number; longitude: number; ts: number } | null;
}) {
  const { isDark } = useTheme();
  const webviewRef = useRef<WebView>(null);
  const parcelsRef = useRef(parcels);
  parcelsRef.current = parcels;

  // Send GPS zoom command to Leaflet
  useEffect(() => {
    if (!zoomTo) return;
    const msg = JSON.stringify({
      type: "zoomTo",
      lat: zoomTo.latitude,
      lng: zoomTo.longitude,
    });
    webviewRef.current?.injectJavaScript(
      `window.dispatchEvent(new MessageEvent('message', {data: ${JSON.stringify(msg)}})); true;`
    );
  }, [zoomTo?.ts]);

  // Highlight selected parcel in Leaflet
  useEffect(() => {
    if (!selectedId) return;
    const msg = JSON.stringify({ type: "selectParcel", id: selectedId });
    webviewRef.current?.injectJavaScript(
      `window.dispatchEvent(new MessageEvent('message', {data: ${JSON.stringify(msg)}})); true;`
    );
  }, [selectedId]);

  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      try {
        const data = JSON.parse(e.nativeEvent.data);
        if (data.type === "parcelSelected") {
          const parcel = parcelsRef.current.find((p) => p.id === data.id);
          if (parcel) onSelectParcel(parcel);
        } else if (data.type === "zoom") {
          // Convert leaflet zoom to approximate latDelta for filter visibility
          const latDelta = 360 / Math.pow(2, data.zoom);
          onZoomChange(latDelta);
        }
      } catch {}
    },
    [onSelectParcel, onZoomChange]
  );

  const html = generateLeafletHtml(parcels, isDark);

  return (
    <View style={StyleSheet.absoluteFillObject}>
      <WebView
        ref={webviewRef}
        source={{ html }}
        style={styles.webview}
        originWhitelist={["*"]}
        scrollEnabled={false}
        bounces={false}
        onMessage={onMessage}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        onError={(e) => console.warn("GIS WebView error:", e.nativeEvent.description)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  webview: { flex: 1, backgroundColor: "transparent" },
});

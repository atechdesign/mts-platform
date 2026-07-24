import React, { useEffect, useRef, useState, useCallback } from "react";
import { StyleSheet, View } from "react-native";
import MapView, { Polygon, Marker, Region } from "react-native-maps";
import WebView, { WebViewMessageEvent } from "react-native-webview";
import { LaoText as Text } from "@/components/LaoText";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Parcel, PARCEL_STATUS_COLORS } from "@/lib/gis-types";
import { generateLeafletHtml } from "@/lib/leaflet-map-html";
import { useTheme } from "@/lib/theme-context";

const PARCEL_LAT_DELTA_THRESHOLD = 0.035;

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
  const mapRef = useRef<MapView>(null);
  const webviewRef = useRef<WebView>(null);
  const parcelsRef = useRef(parcels);
  parcelsRef.current = parcels;

  // Start zoomed in enough to show parcels immediately
  const [latDelta, setLatDelta] = useState(PARCEL_LAT_DELTA_THRESHOLD - 0.001);
  const [useLeaflet, setUseLeaflet] = useState(false);

  // GPS zoom
  useEffect(() => {
    if (!zoomTo) return;
    if (useLeaflet) {
      const msg = JSON.stringify({ type: "zoomTo", lat: zoomTo.latitude, lng: zoomTo.longitude });
      webviewRef.current?.injectJavaScript(
        `window.dispatchEvent(new MessageEvent('message',{data:${JSON.stringify(msg)}}));true;`
      );
    } else {
      mapRef.current?.animateToRegion(
        {
          latitude: zoomTo.latitude,
          longitude: zoomTo.longitude,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        },
        800
      );
    }
  }, [zoomTo?.ts]);

  const handleRegionChange = (region: Region) => {
    setLatDelta(region.latitudeDelta);
    onZoomChange(region.latitudeDelta);
  };

  const showParcels = latDelta <= PARCEL_LAT_DELTA_THRESHOLD;

  // Leaflet webview message handler
  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      try {
        const data = JSON.parse(e.nativeEvent.data);
        if (data.type === "parcelSelected") {
          const parcel = parcelsRef.current.find((p) => p.id === data.id);
          if (parcel) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            onSelectParcel(parcel);
          }
        } else if (data.type === "zoom") {
          const ld = 360 / Math.pow(2, data.zoom);
          setLatDelta(ld);
          onZoomChange(ld);
        }
      } catch {}
    },
    [onSelectParcel, onZoomChange]
  );

  // Sync selected parcel to Leaflet
  useEffect(() => {
    if (!useLeaflet || !selectedId) return;
    const msg = JSON.stringify({ type: "selectParcel", id: selectedId });
    webviewRef.current?.injectJavaScript(
      `window.dispatchEvent(new MessageEvent('message',{data:${JSON.stringify(msg)}}));true;`
    );
  }, [selectedId, useLeaflet]);

  if (useLeaflet) {
    return (
      <View style={StyleSheet.absoluteFillObject}>
        <WebView
          ref={webviewRef}
          source={{ html: generateLeafletHtml(parcels, isDark) }}
          style={styles.webview}
          originWhitelist={["*"]}
          scrollEnabled={false}
          javaScriptEnabled
          domStorageEnabled
          bounces={false}
          onMessage={onMessage}
        />
        {/* Switch back button */}
        <View style={styles.switchBack} pointerEvents="box-none">
          <View style={styles.switchBackBtn} />
        </View>
      </View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFillObject}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        initialRegion={{
          latitude: 17.966,
          longitude: 102.622,
          latitudeDelta: PARCEL_LAT_DELTA_THRESHOLD - 0.001,
          longitudeDelta: 0.045,
        }}
        mapType="hybrid"
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        onRegionChangeComplete={handleRegionChange}
      >
        {showParcels &&
          parcels.map((parcel) => {
            // Belt-and-suspenders: parcel.status is normalized upstream, but a
            // dirty/off-union value from a future caller would make this fixed-key
            // lookup undefined and crash the whole map at the ErrorBoundary when we
            // read scheme.stroke/scheme.fill below. Fall back to the neutral bucket.
            const scheme = PARCEL_STATUS_COLORS[parcel.status] ?? PARCEL_STATUS_COLORS.vacant;
            const isSelected = parcel.id === selectedId;
            return (
              <React.Fragment key={parcel.id}>
                <Polygon
                  coordinates={parcel.coordinates}
                  fillColor={isSelected ? scheme.stroke + "55" : scheme.fill}
                  strokeColor={isSelected ? "#0035BD" : scheme.stroke}
                  strokeWidth={isSelected ? 4 : 2.5}
                  tappable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    onSelectParcel(parcel);
                  }}
                />
                <Marker
                  coordinate={parcel.centroid}
                  anchor={{ x: 0.5, y: 0.5 }}
                  tracksViewChanges={false}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    onSelectParcel(parcel);
                  }}
                >
                  <View
                    style={[
                      styles.parcelLabel,
                      {
                        borderColor: isSelected ? "#0035BD" : scheme.stroke,
                        backgroundColor: isSelected
                          ? "rgba(0,53,189,0.22)"
                          : scheme.stroke + "22",
                      },
                    ]}
                  >
                    <Text style={[styles.parcelLabelTxt, { color: isSelected ? "#0035BD" : "#fff" }]}>
                      {parcel.landTitleNo.replace("ນສ.3 ເລກທີ ", "")}
                    </Text>
                  </View>
                </Marker>
              </React.Fragment>
            );
          })}
      </MapView>

      {/* Zoom-out hint */}
      {!showParcels && (
        <View style={styles.zoomHint} pointerEvents="none">
          <View style={styles.zoomHintBox}>
            <Ionicons name="search-outline" size={14} color="#fff" />
            <Text style={styles.zoomHintTxt}>ຊູມເຂົ້ານຳໃຊ້ເພື່ອດູຕອນດິນ</Text>
          </View>
        </View>
      )}

      {/* Parcel count badge when showing */}
      {showParcels && (
        <View style={styles.parcelsBadge} pointerEvents="none">
          <View style={styles.parcelsBadgeInner}>
            <Ionicons name="map-outline" size={12} color="#22c55e" />
            <Text style={styles.parcelsBadgeTxt}>{parcels.length} ຕອນດິນ</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  webview: { flex: 1 },
  switchBack: { ...StyleSheet.absoluteFillObject },
  switchBackBtn: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  parcelLabel: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1.5,
  },
  parcelLabelTxt: { fontSize: 9, fontWeight: "700" as const, letterSpacing: 0.2 },
  zoomHint: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
  },
  zoomHintBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 22,
    marginTop: 80,
  },
  zoomHintTxt: { color: "#fff", fontSize: 13, fontWeight: "500" as const },
  parcelsBadge: {
    position: "absolute",
    top: 160,
    alignSelf: "center",
    left: 0,
    right: 0,
    alignItems: "center",
    pointerEvents: "none",
  },
  parcelsBadgeInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  parcelsBadgeTxt: { color: "#22c55e", fontSize: 12, fontWeight: "600" as const },
});

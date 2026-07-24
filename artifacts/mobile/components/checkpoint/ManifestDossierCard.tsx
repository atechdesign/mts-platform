import React from "react";
import { StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LaoText as Text } from "@/components/LaoText";
import type { ManifestDocumentBundle } from "@/lib/checkpoint-inspection";

type Props = {
  bundle: ManifestDocumentBundle;
  lo: boolean;
  isDark: boolean;
  colors: {
    text: string;
    textMuted: string;
    divider: string;
  };
};

function firstText(...values: unknown[]): string {
  for (const value of values) {
    const text = String(value ?? "").trim();
    if (text) return text;
  }
  return "—";
}

function weight(value: unknown): string {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return "—";
  return `${n.toLocaleString("en-US", { maximumFractionDigits: 3 })} T`;
}

function DossierRow({
  icon,
  label,
  value,
  mono,
  colors,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  mono?: boolean;
  colors: Props["colors"];
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowLeft}>
        <Ionicons name={icon} size={15} color={colors.textMuted} />
        <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{label}</Text>
      </View>
      <Text
        style={[
          styles.rowValue,
          { color: colors.text },
          mono ? styles.mono : null,
        ]}
        numberOfLines={2}
        selectable
      >
        {value}
      </Text>
    </View>
  );
}

export function ManifestDossierCard({ bundle, lo, isDark, colors }: Props) {
  const manifest = bundle.manifest ?? {};
  const permit = bundle.permit ?? {};
  const calculation = bundle.calculation ?? {};
  const docs = bundle.documents ?? [];
  const requiredMissing = docs.filter((doc) => doc.required && !doc.present);

  // Movement permit number (ໃບເລື່ອນຍ້າຍ, e.g. 00001/26-MTS-SPD/MOV) — the same
  // official number the officer sees on the admin e-permit page. The API already
  // ships it in the document bundle (permit row + the movement_certificate doc's
  // code); it was previously fetched but only used as a React key, never shown.
  const movementCertDoc = docs.find((doc) => doc.type === "movement_certificate");
  const movementPermitNo = firstText(
    permit.movement_cert_number,
    permit.movementCertNumber,
    movementCertDoc?.code,
  );

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDark ? "rgba(255,255,255,0.055)" : "#ffffff",
          borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.08)",
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons name="document-text" size={22} color="#0035BD" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.eyebrow, { color: colors.textMuted }]}>
            {lo ? "ເລກທີ່ໃບຂົນສົ່ງ" : "Transport manifest no."}
          </Text>
          <Text style={[styles.title, { color: colors.text }]} selectable>
            {firstText(manifest.id)}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {lo ? "ຂໍ້ມູນການຂົນສົ່ງຈາກ QR" : "Transport manifest dossier"}
          </Text>
        </View>
        <View
          style={[
            styles.statusPill,
            {
              backgroundColor:
                String(manifest.status ?? "").toLowerCase() === "approved"
                  ? "rgba(5,150,105,0.12)"
                  : "rgba(217,119,6,0.12)",
            },
          ]}
        >
          <Text
            style={[
              styles.statusText,
              {
                color:
                  String(manifest.status ?? "").toLowerCase() === "approved"
                    ? "#059669"
                    : "#d97706",
              },
            ]}
          >
            {firstText(manifest.status)}
          </Text>
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.divider }]} />

      <DossierRow
        icon="ribbon-outline"
        label={lo ? "ໃບເລື່ອນຍ້າຍ" : "Movement permit no."}
        value={movementPermitNo}
        mono
        colors={colors}
      />
      <DossierRow
        icon="business-outline"
        label={lo ? "ບໍລິສັດ" : "Company"}
        value={firstText(manifest.company, permit.company)}
        colors={colors}
      />
      <DossierRow
        icon="diamond-outline"
        label={lo ? "ແຮ່ທາດ" : "Mineral"}
        value={firstText(manifest.mineral, permit.mineral, calculation.mineral)}
        colors={colors}
      />
      <DossierRow
        icon="car-outline"
        label={lo ? "ລົດ / ຄົນຂັບ" : "Truck / Driver"}
        value={`${firstText(manifest.plate)} · ${firstText(manifest.driver)}`}
        colors={colors}
      />
      <DossierRow
        icon="scale-outline"
        label={lo ? "ນ້ຳໜັກ" : "Weight"}
        value={`${weight(manifest.declared_weight ?? manifest.declaredWeight)} / ${weight(manifest.actual_weight ?? manifest.actualWeight)}`}
        colors={colors}
      />
      <DossierRow
        icon="trail-sign-outline"
        label={lo ? "ເສັ້ນທາງ" : "Route"}
        value={`${firstText(manifest.origin)} → ${firstText(manifest.destination, manifest.checkpoint_id, manifest.checkpointId)}`}
        colors={colors}
      />
      <DossierRow
        icon="shield-checkmark-outline"
        label={lo ? "ດ່ານ" : "Checkpoint"}
        value={firstText(manifest.checkpoint_id, manifest.checkpointId)}
        mono
        colors={colors}
      />

      <View style={[styles.docsBox, { backgroundColor: isDark ? "rgba(255,255,255,0.04)" : "#f8fafc" }]}>
        <Text style={[styles.docsTitle, { color: colors.text }]}>
          {lo ? "ເອກະສານທີ່ກ່ຽວຂ້ອງ" : "Required documents"}
        </Text>
        {docs.map((doc) => (
          <View key={`${doc.type}-${doc.code ?? ""}`} style={styles.docRow}>
            <Ionicons
              name={doc.present ? "checkmark-circle" : "alert-circle"}
              size={15}
              color={doc.present ? "#059669" : "#dc2626"}
            />
            <Text style={[styles.docLabel, { color: colors.text }]} numberOfLines={1}>
              {doc.labelLao}
            </Text>
            {doc.required ? (
              <Text style={styles.requiredText}>{lo ? "ຕ້ອງມີ" : "Required"}</Text>
            ) : null}
          </View>
        ))}
        {requiredMissing.length > 0 ? (
          <Text style={styles.warningText}>
            {lo
              ? "ມີເອກະສານຈຳເປັນທີ່ຍັງບໍ່ພົບ"
              : "Some required documents are missing"}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,53,189,0.1)",
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.3,
    textTransform: "uppercase",
    marginBottom: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: "800",
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  rowLeft: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    minWidth: 112,
  },
  rowLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  rowValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "right",
  },
  mono: {
    fontFamily: "monospace",
  },
  docsBox: {
    marginTop: 4,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  docsTitle: {
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 2,
  },
  docRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  docLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
  },
  requiredText: {
    fontSize: 10,
    color: "#d97706",
    fontWeight: "800",
  },
  warningText: {
    fontSize: 12,
    color: "#dc2626",
    fontWeight: "700",
    marginTop: 2,
  },
});

export default ManifestDossierCard;

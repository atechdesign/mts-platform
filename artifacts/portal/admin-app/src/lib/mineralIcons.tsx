import type { ComponentType, CSSProperties } from "react";
import {
  AnvilIcon,
  AtomIcon,
  BeakerIcon,
  BoxIcon,
  BoxesIcon,
  BrickWallIcon,
  CircleDollarSignIcon,
  CircleIcon,
  CoinsIcon,
  DrillIcon,
  FactoryIcon,
  FlameIcon,
  GemIcon,
  HammerIcon,
  HexagonIcon,
  HotelIcon,
  LandmarkIcon,
  LayersIcon,
  LeafIcon,
  MountainIcon,
  PickaxeIcon,
  ShoppingCartIcon,
  SparklesIcon,
  TreePineIcon,
  WavesIcon,
  DropletsIcon,
} from "lucide-react";
import { cn } from "@admin/lib/utils";

type MineralIconComponent = ComponentType<{
  className?: string;
  style?: CSSProperties;
}>;

export interface MineralIconOption {
  key: string;
  labelLao: string;
  labelEn: string;
  Icon: MineralIconComponent;
}

export interface MineralIconMeta {
  iconKey: string;
  iconColor: string;
  iconBgColor: string;
}

export interface MineralIconRecord {
  code?: string | number | null;
  name?: string | null;
  nameLao?: string | null;
  nameEn?: string | null;
  name_lao?: string | null;
  name_en?: string | null;
  label?: string | null;
  iconKey?: string | null;
  icon_key?: string | null;
  iconColor?: string | null;
  icon_color?: string | null;
  iconBgColor?: string | null;
  icon_bg_color?: string | null;
}

export const MINERAL_ICON_OPTIONS: MineralIconOption[] = [
  { key: "gem", labelLao: "ແກ້ວ/ຫີນປະດັບ", labelEn: "Gem", Icon: GemIcon },
  { key: "coins", labelLao: "ໂລຫະມູນຄ່າ", labelEn: "Precious metal", Icon: CoinsIcon },
  { key: "circle-dollar-sign", labelLao: "ມູນຄ່າສູງ", labelEn: "High value", Icon: CircleDollarSignIcon },
  { key: "mountain", labelLao: "ຫີນ/ພູຜາ", labelEn: "Rock", Icon: MountainIcon },
  { key: "pickaxe", labelLao: "ຂຸດຄົ້ນ", labelEn: "Mining", Icon: PickaxeIcon },
  { key: "hammer", labelLao: "ແຮ່ອຸດສາຫະກຳ", labelEn: "Industrial", Icon: HammerIcon },
  { key: "factory", labelLao: "ໂຮງງານ", labelEn: "Factory", Icon: FactoryIcon },
  { key: "flame", labelLao: "ຖ່ານ/ພະລັງງານ", labelEn: "Coal / energy", Icon: FlameIcon },
  { key: "waves", labelLao: "ນ້ຳ", labelEn: "Water", Icon: WavesIcon },
  { key: "droplets", labelLao: "ເກືອ/ນ້ຳ", labelEn: "Salt / liquid", Icon: DropletsIcon },
  { key: "leaf", labelLao: "ຊັບພະຍາກອນທຳມະຊາດ", labelEn: "Natural resource", Icon: LeafIcon },
  { key: "tree-pine", labelLao: "ໄມ້", labelEn: "Wood", Icon: TreePineIcon },
  { key: "beaker", labelLao: "ເຄມີ", labelEn: "Chemical", Icon: BeakerIcon },
  { key: "atom", labelLao: "ໂລຫະຜະສົມ", labelEn: "Alloy", Icon: AtomIcon },
  { key: "boxes", labelLao: "ຫຼາຍປະເພດ", labelEn: "Mixed", Icon: BoxesIcon },
  { key: "box", labelLao: "ກ້ອນແຮ່", labelEn: "Ore block", Icon: BoxIcon },
  { key: "circle", labelLao: "ທົ່ວໄປ", labelEn: "Generic", Icon: CircleIcon },
  { key: "hexagon", labelLao: "ໂລຫະພື້ນຖານ", labelEn: "Base metal", Icon: HexagonIcon },
  { key: "layers", labelLao: "ແຮ່ຕິດພັນ", labelEn: "Associated minerals", Icon: LayersIcon },
  { key: "sparkles", labelLao: "ແຮ່ຫາຍາກ", labelEn: "Rare / special", Icon: SparklesIcon },
  { key: "brick-wall", labelLao: "ດິນ/ວັດສະດຸກໍ່ສ້າງ", labelEn: "Clay / building", Icon: BrickWallIcon },
  { key: "drill", labelLao: "ສຳຫຼວດ", labelEn: "Drilling", Icon: DrillIcon },
  { key: "anvil", labelLao: "ເຫຼັກ", labelEn: "Iron", Icon: AnvilIcon },
  { key: "landmark", labelLao: "ລັດ/ສຳປະທານ", labelEn: "Government", Icon: LandmarkIcon },
  { key: "hotel", labelLao: "ໂຮງແຮມ", labelEn: "Hotel", Icon: HotelIcon },
  { key: "shopping-cart", labelLao: "ການຄ້າ", labelEn: "Commerce", Icon: ShoppingCartIcon },
];

export const DEFAULT_MINERAL_ICON_META: MineralIconMeta = {
  iconKey: "gem",
  iconColor: "#4f46e5",
  iconBgColor: "#eef2ff",
};

export const MINERAL_ICON_DEFAULTS_BY_CODE: Record<string, MineralIconMeta> = {
  "29": { iconKey: "gem", iconColor: "#d97706", iconBgColor: "#fef3c7" },
  "01": { iconKey: "coins", iconColor: "#7c3aed", iconBgColor: "#ede9fe" },
  "02": { iconKey: "gem", iconColor: "#d97706", iconBgColor: "#fef3c7" },
  "03": { iconKey: "coins", iconColor: "#64748b", iconBgColor: "#f1f5f9" },
  "04": { iconKey: "circle-dollar-sign", iconColor: "#b45309", iconBgColor: "#ffedd5" },
  "05": { iconKey: "hexagon", iconColor: "#2563eb", iconBgColor: "#dbeafe" },
  "07": { iconKey: "anvil", iconColor: "#475569", iconBgColor: "#e2e8f0" },
  "08": { iconKey: "box", iconColor: "#64748b", iconBgColor: "#f1f5f9" },
  "09": { iconKey: "box", iconColor: "#475569", iconBgColor: "#e2e8f0" },
  "10": { iconKey: "mountain", iconColor: "#0891b2", iconBgColor: "#cffafe" },
  "11": { iconKey: "mountain", iconColor: "#c2410c", iconBgColor: "#ffedd5" },
  "12": { iconKey: "brick-wall", iconColor: "#b91c1c", iconBgColor: "#fee2e2" },
  "13": { iconKey: "layers", iconColor: "#7c3aed", iconBgColor: "#ede9fe" },
  "14": { iconKey: "atom", iconColor: "#4f46e5", iconBgColor: "#e0e7ff" },
  "15": { iconKey: "mountain", iconColor: "#059669", iconBgColor: "#d1fae5" },
  "16": { iconKey: "flame", iconColor: "#1f2937", iconBgColor: "#e5e7eb" },
  "17": { iconKey: "mountain", iconColor: "#6b7280", iconBgColor: "#f3f4f6" },
  "18": { iconKey: "gem", iconColor: "#db2777", iconBgColor: "#fce7f3" },
  "19": { iconKey: "brick-wall", iconColor: "#92400e", iconBgColor: "#fef3c7" },
  "20": { iconKey: "sparkles", iconColor: "#9333ea", iconBgColor: "#f3e8ff" },
  "21": { iconKey: "sparkles", iconColor: "#0f766e", iconBgColor: "#ccfbf1" },
  "22": { iconKey: "droplets", iconColor: "#0284c7", iconBgColor: "#e0f2fe" },
  "23": { iconKey: "mountain", iconColor: "#64748b", iconBgColor: "#f1f5f9" },
  "25": { iconKey: "flame", iconColor: "#111827", iconBgColor: "#e5e7eb" },
  "26": { iconKey: "brick-wall", iconColor: "#ca8a04", iconBgColor: "#fef9c3" },
  "27": { iconKey: "brick-wall", iconColor: "#dc2626", iconBgColor: "#fee2e2" },
  "28": { iconKey: "atom", iconColor: "#4338ca", iconBgColor: "#e0e7ff" },
  "30": { iconKey: "sparkles", iconColor: "#7c3aed", iconBgColor: "#ede9fe" },
  "31": { iconKey: "beaker", iconColor: "#0891b2", iconBgColor: "#cffafe" },
  "32": { iconKey: "mountain", iconColor: "#78716c", iconBgColor: "#f5f5f4" },
  "33": { iconKey: "beaker", iconColor: "#16a34a", iconBgColor: "#dcfce7" },
  "34": { iconKey: "gem", iconColor: "#0f766e", iconBgColor: "#ccfbf1" },
  "35": { iconKey: "atom", iconColor: "#7c2d12", iconBgColor: "#ffedd5" },
  "36": { iconKey: "landmark", iconColor: "#4f46e5", iconBgColor: "#e0e7ff" },
  "37": { iconKey: "hotel", iconColor: "#2563eb", iconBgColor: "#dbeafe" },
  "38": { iconKey: "beaker", iconColor: "#0e7490", iconBgColor: "#cffafe" },
  "39": { iconKey: "beaker", iconColor: "#0369a1", iconBgColor: "#e0f2fe" },
  "40": { iconKey: "shopping-cart", iconColor: "#16a34a", iconBgColor: "#dcfce7" },
  "41": { iconKey: "tree-pine", iconColor: "#15803d", iconBgColor: "#dcfce7" },
  "42": { iconKey: "waves", iconColor: "#0284c7", iconBgColor: "#e0f2fe" },
  "43": { iconKey: "sparkles", iconColor: "#0d9488", iconBgColor: "#ccfbf1" },
  "44": { iconKey: "gem", iconColor: "#db2777", iconBgColor: "#fce7f3" },
  "45": { iconKey: "mountain", iconColor: "#475569", iconBgColor: "#e2e8f0" },
};

function safeHexColor(value: string | null | undefined, fallback: string): string {
  const raw = String(value ?? "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toLowerCase() : fallback;
}

function normalizeMineralText(value: unknown): string {
  return String(value ?? "")
    .trim()
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[()\[\]{}\-–—_/.,]/g, "")
    .replace(/\s+/g, "");
}

function recordTextCandidates(record: MineralIconRecord): string[] {
  return [
    record.code,
    record.name,
    record.nameLao,
    record.name_lao,
    record.nameEn,
    record.name_en,
    record.label,
  ]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);
}

export function findMineralIconRecord(
  records: MineralIconRecord[] | null | undefined,
  mineral: unknown,
): MineralIconRecord | null {
  const target = normalizeMineralText(mineral);
  if (!target) return null;

  for (const record of records ?? []) {
    const candidates = recordTextCandidates(record);
    if (candidates.some((candidate) => normalizeMineralText(candidate) === target)) {
      return record;
    }
  }

  for (const record of records ?? []) {
    const candidates = recordTextCandidates(record);
    if (
      candidates.some((candidate) => {
        const normalized = normalizeMineralText(candidate);
        return normalized.length >= 3 && (normalized.includes(target) || target.includes(normalized));
      })
    ) {
      return record;
    }
  }

  return null;
}

export function getMineralIconOption(iconKey?: string): MineralIconOption {
  return (
    MINERAL_ICON_OPTIONS.find((item) => item.key === iconKey) ??
    MINERAL_ICON_OPTIONS[0]
  );
}

export function getMineralIconMeta(input: {
  code?: string | null;
  iconKey?: string | null;
  iconColor?: string | null;
  iconBgColor?: string | null;
}): MineralIconMeta {
  const fallback = input.code
    ? MINERAL_ICON_DEFAULTS_BY_CODE[input.code] ?? DEFAULT_MINERAL_ICON_META
    : DEFAULT_MINERAL_ICON_META;
  return {
    iconKey: input.iconKey || fallback.iconKey,
    iconColor: safeHexColor(input.iconColor, fallback.iconColor),
    iconBgColor: safeHexColor(input.iconBgColor, fallback.iconBgColor),
  };
}

function getMineralIconMetaFromRecord(record: MineralIconRecord): MineralIconMeta {
  return getMineralIconMeta({
    code: record.code == null ? null : String(record.code),
    iconKey: record.iconKey ?? record.icon_key,
    iconColor: record.iconColor ?? record.icon_color,
    iconBgColor: record.iconBgColor ?? record.icon_bg_color,
  });
}

export function MineralIconBadge({
  code,
  iconKey,
  iconColor,
  iconBgColor,
  label,
  className,
}: {
  code?: string | null;
  iconKey?: string | null;
  iconColor?: string | null;
  iconBgColor?: string | null;
  label?: string;
  className?: string;
}): JSX.Element {
  const meta = getMineralIconMeta({ code, iconKey, iconColor, iconBgColor });
  const option = getMineralIconOption(meta.iconKey);
  const Icon = option.Icon;
  return (
    <span
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/70 shadow-sm",
        className,
      )}
      style={{ color: meta.iconColor, backgroundColor: meta.iconBgColor }}
      title={label || option.labelLao}
    >
      <Icon className="size-4" />
    </span>
  );
}

export function MineralIconLabel({
  mineral,
  records,
  record,
  emptyLabel = "—",
  showLabel = true,
  className,
  badgeClassName,
  textClassName,
}: {
  mineral?: string | null;
  records?: MineralIconRecord[] | null;
  record?: MineralIconRecord | null;
  emptyLabel?: string;
  showLabel?: boolean;
  className?: string;
  badgeClassName?: string;
  textClassName?: string;
}): JSX.Element {
  const label = String(mineral ?? "").trim();
  if (!label) {
    return (
      <span className={cn("inline-flex items-center text-[#94a3b8]", className)}>
        {emptyLabel}
      </span>
    );
  }

  const resolvedRecord = record ?? findMineralIconRecord(records, label);
  const meta = resolvedRecord
    ? getMineralIconMetaFromRecord(resolvedRecord)
    : getMineralIconMeta({});

  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <MineralIconBadge
        code={resolvedRecord?.code == null ? null : String(resolvedRecord.code)}
        iconKey={meta.iconKey}
        iconColor={meta.iconColor}
        iconBgColor={meta.iconBgColor}
        label={label}
        className={cn("size-6 rounded-md shadow-none", badgeClassName)}
      />
      {showLabel && (
        <span className={cn("min-w-0 truncate", textClassName)}>{label}</span>
      )}
    </span>
  );
}

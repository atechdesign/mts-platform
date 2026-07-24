import { useState, useMemo, useRef, useEffect } from "react";
import { useLanguage } from "@admin/lib/useLanguage";
import { useTabParam } from "@admin/hooks/useTabParam";
import { useQuery } from "@tanstack/react-query";
import {
  SearchIcon,
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  XIcon,
  DatabaseIcon,
  MapPinIcon,
  PercentIcon,
  GemIcon,
  Building2Icon,
  ShieldCheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SaveIcon,
  FilterIcon,
  ShieldAlertIcon,
  FileUpIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  FileSpreadsheetIcon,
  DownloadIcon,
  CalculatorIcon,
  BriefcaseIcon,
  CoinsIcon,
  RadioTowerIcon,
  ShieldIcon,
  GlobeIcon,
  TruckIcon,
} from "lucide-react";
import { SimpleMasterDataTab } from "@admin/components/SimpleMasterDataTab";
import { ActivitiesMasterTab } from "@admin/components/ActivitiesMasterTab";
import { CurrenciesMasterTab } from "@admin/components/CurrenciesMasterTab";
import { StationsMasterTab } from "@admin/components/StationsMasterTab";
import { CheckpointsMasterTab } from "@admin/components/CheckpointsMasterTab";
import { SimpleRefMasterTab } from "@admin/components/SimpleRefMasterTab";
import { AddressesMasterTab } from "@admin/components/AddressesMasterTab";
import { Button } from "@admin/components/ui/button";
import { Badge } from "@admin/components/ui/badge";
import { formatNumber } from "@admin/lib/utils";
import { Link, useLocation } from "wouter";
import { adminHomeUrl } from "@admin/lib/portalView";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";

import { normalizeSearchText } from "@admin/lib/searchText";
import { upsertMineralOverride } from "@admin/lib/useMineralOverrides";
// "minerals" and "rates" tabs were removed — they were non-persisting
// mock UIs that misled admins (changes lost on reload). The canonical
// source for mineral metadata + royalty rates lives in
// /formula-management (system_config.formula_config). The tab union
// keeps the legacy values temporarily so the conditional branches
// below stay type-valid until they get refactored away.
//
// New simple-CRUD tabs (activities, currencies, stations, checkpoints,
// countries, mineralTypes, transportTypes) are rendered via the
// generic SimpleMasterDataTab component — see below.
type MasterTab =
  | "minerals"
  | "provinces"
  | "rates"
  | "units"
  | "activities"
  | "currencies"
  | "stations"
  | "checkpoints"
  | "countries"
  | "mineralTypes"
  | "transportTypes";

// URL slugs for the `?tab=` query param. Order mirrors the visible TABS
// array below — `activities` sits first there, so it is the default tab
// when the user lands on /master-data with no `?tab=` value. The legacy
// "minerals" + "rates" slugs sit at the end so any deep links that still
// point at them keep matching (no UI pill, but no broken redirect).
const MASTER_TAB_SLUGS = [
  "activities",
  "currencies",
  "stations",
  "checkpoints",
  "provinces",
  "countries",
  "units",
  "mineralTypes",
  "transportTypes",
  "minerals",
  "rates",
] as const;

interface MineralRecord {
  id: number;
  nameLao: string;
  nameEn: string;
  code: string;
  category: string;
  unit: string;
  marketPrice: string;
  status: "active" | "inactive";
  // Round 1: per-mineral unit configuration. baseUnit = the canonical
  // accounting unit; allowedUnits = which input units the company is
  // permitted to declare in (always includes baseUnit). Stored in the
  // master_data JSONB blob.
  baseUnit?: string;
  allowedUnits?: string[];
}

// Hardcoded list of supported units. Future enhancement: read from the
// units master_data table so admins can extend.
const MINERAL_UNIT_OPTIONS: { value: string; label: string }[] = [
  { value: "g", label: "g (gram)" },
  { value: "oz", label: "oz (ounce)" },
  { value: "kg", label: "kg (kilogram)" },
  { value: "t", label: "t (ton)" },
  { value: "ct", label: "ct (carat)" },
  { value: "m³", label: "m³ (cubic meter)" },
  { value: "L", label: "L (litre)" },
];

interface ProvinceRecord {
  id: number;
  nameLao: string;
  nameEn: string;
  code: string;
  region: string;
  districtCount: number;
  status: "active" | "inactive";
}

interface RateRecord {
  id: number;
  mineralType: string;
  ratePercent: number;
  effectiveDate: string;
  expiryDate: string;
  source: string;
  status: "active" | "expired";
  formula: string;
  category?: string;
  itemCode?: string;
  qualitySpec?: string;
  priceDetermination?: string;
  notes?: string;
  website?: string;
  unit?: string;
}

interface UnitRecord {
  id: number;
  nameLao: string;
  nameEn: string;
  abbreviation: string;
  category: string;
  conversionFactor: string;
  status: "active" | "inactive";
}

const initialMinerals: MineralRecord[] = [
  {
    id: 1,
    nameLao: "ເພັດ",
    nameEn: "Diamond",
    code: "1.1",
    category: "ແກ້ວປະເສີດ ແລະ ຢົກ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 2,
    nameLao: "ຣູບີ",
    nameEn: "Ruby",
    code: "1.2",
    category: "ແກ້ວປະເສີດ ແລະ ຢົກ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 3,
    nameLao: "ຊັບຟາຍ",
    nameEn: "Sapphire",
    code: "1.3",
    category: "ແກ້ວປະເສີດ ແລະ ຢົກ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 4,
    nameLao: "ມໍລະດົກ",
    nameEn: "Emerald",
    code: "1.4",
    category: "ແກ້ວປະເສີດ ແລະ ຢົກ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 5,
    nameLao: "ຢົກ",
    nameEn: "Jade",
    code: "1.5",
    category: "ແກ້ວປະເສີດ ແລະ ຢົກ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 6,
    nameLao: "ມຸກ",
    nameEn: "Pearl",
    code: "2.1",
    category: "ເຄີ່ງແກ້ວປະເສີດ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 7,
    nameLao: "ອາເລັງຊັງໄຣດ",
    nameEn: "Alexandrite",
    code: "2.2",
    category: "ເຄີ່ງແກ້ວປະເສີດ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 8,
    nameLao: "ອາເອໂຣອິດ",
    nameEn: "Aeroid",
    code: "2.3",
    category: "ເຄີ່ງແກ້ວປະເສີດ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 9,
    nameLao: "ໂຣໂດໄຣດ",
    nameEn: "Rhodolite",
    code: "2.4",
    category: "ເຄີ່ງແກ້ວປະເສີດ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 10,
    nameLao: "ປີຣົກ",
    nameEn: "Pyrope",
    code: "2.5",
    category: "ເຄີ່ງແກ້ວປະເສີດ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 11,
    nameLao: "ເບຣີກ",
    nameEn: "Beryl",
    code: "2.6",
    category: "ເຄີ່ງແກ້ວປະເສີດ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 12,
    nameLao: "ສະປີແນນ",
    nameEn: "Spinel",
    code: "2.7",
    category: "ເຄີ່ງແກ້ວປະເສີດ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 13,
    nameLao: "ກວັດສ (ແກ້ວນາງຝານ)",
    nameEn: "Quartz",
    code: "2.8",
    category: "ເຄີ່ງແກ້ວປະເສີດ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 14,
    nameLao: "ອາເມຕິສ",
    nameEn: "Amethyst",
    code: "2.9",
    category: "ເຄີ່ງແກ້ວປະເສີດ",
    unit: "ກະລັດ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 15,
    nameLao: "ເງີນ",
    nameEn: "Silver",
    code: "3.1",
    category: "ໂລຫະປະເສີດ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 16,
    nameLao: "ຄໍາ",
    nameEn: "Gold",
    code: "3.2",
    category: "ໂລຫະປະເສີດ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 17,
    nameLao: "ປລາຕີນ",
    nameEn: "Platinum",
    code: "3.3",
    category: "ໂລຫະປະເສີດ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 18,
    nameLao: "ທອງ",
    nameEn: "Copper",
    code: "4.1",
    category: "ໂລຫະພື້ນຖານ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 19,
    nameLao: "ຊືນ",
    nameEn: "Tin",
    code: "4.2",
    category: "ໂລຫະພື້ນຖານ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 20,
    nameLao: "ກົ່ວ",
    nameEn: "Lead",
    code: "4.3",
    category: "ໂລຫະພື້ນຖານ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 21,
    nameLao: "ສັງກະສີ",
    nameEn: "Zinc",
    code: "4.4",
    category: "ໂລຫະພື້ນຖານ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 22,
    nameLao: "ອາລູມີນຽມ",
    nameEn: "Aluminium",
    code: "4.5",
    category: "ໂລຫະພື້ນຖານ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 23,
    nameLao: "ເຫຼັກ",
    nameEn: "Iron Ore",
    code: "5.1",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 24,
    nameLao: "ຕີຕານ",
    nameEn: "Titanium",
    code: "5.2",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 25,
    nameLao: "ມັງການ",
    nameEn: "Manganese",
    code: "5.3",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 26,
    nameLao: "ໂກຼມ",
    nameEn: "Chromium",
    code: "5.4",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 27,
    nameLao: "ວານາດຽມ",
    nameEn: "Vanadium",
    code: "5.5",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 28,
    nameLao: "ນິແກນ",
    nameEn: "Nickel",
    code: "5.6",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 29,
    nameLao: "ໂຄບານ",
    nameEn: "Cobalt",
    code: "5.7",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 30,
    nameLao: "ໂມລິບແດນ",
    nameEn: "Molybdenum",
    code: "5.8",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 31,
    nameLao: "ຕັງສະແຕນ",
    nameEn: "Tungsten",
    code: "5.9",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 32,
    nameLao: "ອັງຕີມອນ",
    nameEn: "Antimony",
    code: "6.1",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 33,
    nameLao: "ອັກເຊນິກ",
    nameEn: "Arsenic",
    code: "6.2",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 34,
    nameLao: "ເບຣິລຽມ",
    nameEn: "Beryllium",
    code: "6.3",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 35,
    nameLao: "ແຄັດມຽມ",
    nameEn: "Cadmium",
    code: "6.4",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 36,
    nameLao: "ບີສມຸດ",
    nameEn: "Bismuth",
    code: "6.5",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 37,
    nameLao: "ແມັກນິຊຽມ",
    nameEn: "Magnesium",
    code: "6.6",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 38,
    nameLao: "ບາຫຼອດ",
    nameEn: "Gallium",
    code: "6.7",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 39,
    nameLao: "ຣີດຽມ ແລະ ຊິລີນຽມ",
    nameEn: "Rhenium & Selenium",
    code: "6.8",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 40,
    nameLao: "ໂຄຣຸມບຽມ",
    nameEn: "Columbium",
    code: "6.9",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 41,
    nameLao: "ໂທທານຽມ",
    nameEn: "Thorium",
    code: "6.10",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 42,
    nameLao: "ເຊີໂກນຽມ",
    nameEn: "Zirconium",
    code: "6.11",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 43,
    nameLao: "ແຮ່ທາດຫາຍາກ",
    nameEn: "Rare Earth",
    code: "6.12",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 44,
    nameLao: "ຫີນກາວ",
    nameEn: "Gypsum",
    code: "7.1",
    category: "ເກືອ ແລະ ແຮ່ທາດເຄມີ",
    unit: "ໂຕນ",
    marketPrice: "15",
    status: "active",
  },
  {
    id: 45,
    nameLao: "ອານຣີໄດຣ",
    nameEn: "Anhydrite",
    code: "7.2",
    category: "ເກືອ ແລະ ແຮ່ທາດເຄมີ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 46,
    nameLao: "ເກືອມັກເຍ",
    nameEn: "Magnesium Salt",
    code: "7.3",
    category: "ເກືອ ແລະ ແຮ່ທາດເຄມີ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 47,
    nameLao: "ເກືອໂປຕັສ",
    nameEn: "Potash",
    code: "7.4",
    category: "ເກືອ ແລະ ແຮ່ທາດເຄມີ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 48,
    nameLao: "ເກືອກີນ",
    nameEn: "Table Salt",
    code: "7.5",
    category: "ເກືອ ແລະ ແຮ່ທາດເຄມີ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 49,
    nameLao: "ເກືອໂບຣມ",
    nameEn: "Bromide Salt",
    code: "7.6",
    category: "ເກືອ ແລະ ແຮ່ທາດເຄມີ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 50,
    nameLao: "ຟລູອໍໄຣຕ",
    nameEn: "Fluorite",
    code: "8.1",
    category: "ແຮ່ທາດອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 51,
    nameLao: "ບາໄຣຕ",
    nameEn: "Barite",
    code: "8.2",
    category: "ແຮ່ທາດອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 52,
    nameLao: "ຟົດຟໍໄຣຕ",
    nameEn: "Phosphorite",
    code: "8.3",
    category: "ແຮ່ທາດອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 53,
    nameLao: "ໄມກາ",
    nameEn: "Mica",
    code: "8.4",
    category: "ແຮ່ທາດອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 54,
    nameLao: "ຫີນປູນ",
    nameEn: "Limestone",
    code: "9.1",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "15",
    status: "active",
  },
  {
    id: 55,
    nameLao: "ຫີນໂດໂລໂມຕ",
    nameEn: "Dolomite",
    code: "9.2",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 56,
    nameLao: "ມາເຍໄຊບ",
    nameEn: "Magnesite",
    code: "9.3",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 57,
    nameLao: "ຫີນລາເຕຣິດ",
    nameEn: "Laterite",
    code: "9.4",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 58,
    nameLao: "ດິນໜຽວ",
    nameEn: "Clay",
    code: "9.5",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 59,
    nameLao: "ດີນກາວແລງ",
    nameEn: "Kaolin",
    code: "9.6",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 60,
    nameLao: "ຕູຟ",
    nameEn: "Tuff",
    code: "9.7",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 61,
    nameLao: "ອາສເບສໂຕສ",
    nameEn: "Asbestos",
    code: "9.8",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 62,
    nameLao: "ຊາຍຜະລິດແກ້ວ",
    nameEn: "Glass Sand",
    code: "9.9",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 63,
    nameLao: "ຕານຄ",
    nameEn: "Talc",
    code: "9.10",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 64,
    nameLao: "ອາລູໄນຕ",
    nameEn: "Alunite",
    code: "9.11",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 65,
    nameLao: "ຫີນແຮ່",
    nameEn: "Ore Stone",
    code: "9.12",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 66,
    nameLao: "ຫີນກຣາໄນຕ",
    nameEn: "Granite",
    code: "9.13",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 67,
    nameLao: "ຫີນໄດໂອໄຣ",
    nameEn: "Diorite",
    code: "9.14",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 68,
    nameLao: "ຫີນກາບໂປຼ",
    nameEn: "Gabbro",
    code: "9.15",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 69,
    nameLao: "ຫີນໄຣໂອໄຣສ",
    nameEn: "Rhyolite",
    code: "9.16",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 70,
    nameLao: "ຫີນແຜ່ນ",
    nameEn: "Slate",
    code: "9.17",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 71,
    nameLao: "ຫີນການິດ",
    nameEn: "Garnet Stone",
    code: "10.1",
    category: "ຫີນປະດັບ",
    unit: "ໂຕນ",
    marketPrice: "180",
    status: "active",
  },
  {
    id: 72,
    nameLao: "ຫີນອ່ອນ",
    nameEn: "Marble",
    code: "10.2",
    category: "ຫີນປະດັບ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 73,
    nameLao: "ຫີນໄນ",
    nameEn: "Gneiss",
    code: "10.3",
    category: "ຫີນປະດັບ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 74,
    nameLao: "ຫີນສະເລດ",
    nameEn: "Slate Stone",
    code: "10.4",
    category: "ຫີນປະດັບ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 75,
    nameLao: "ປາໂກໄດຕ",
    nameEn: "Pagodite",
    code: "10.5",
    category: "ຫີນປະດັບ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 76,
    nameLao: "ລິກໄນ",
    nameEn: "Lignite",
    code: "11.1",
    category: "ຖ່ານຫີນ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 77,
    nameLao: "ຊັບບີທູມີນັດ",
    nameEn: "Sub-bituminous",
    code: "11.2",
    category: "ຖ່ານຫີນ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 78,
    nameLao: "ບີທູມິນັດ",
    nameEn: "Bituminous",
    code: "11.3",
    category: "ຖ່ານຫີນ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 79,
    nameLao: "ແອນຕຣາໄຊ",
    nameEn: "Anthracite",
    code: "11.4",
    category: "ຖ່ານຫີນ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 80,
    nameLao: "ຖ່ານຕົມ",
    nameEn: "Peat",
    code: "11.5",
    category: "ຖ່ານຫີນ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 81,
    nameLao: "ຫີນນໍ້ມັນ",
    nameEn: "Oil Shale",
    code: "11.6",
    category: "ຖ່ານຫີນ",
    unit: "ໂຕນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 82,
    nameLao: "ນໍ້າມັນ ແລະ ອາຍແກັດທໍາມະຊາດ",
    nameEn: "Oil & Natural Gas",
    code: "12",
    category: "ນໍ້າມັນ ແລະ ອາຍແກັດ",
    unit: "ບາເຣວ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 83,
    nameLao: "ດິນດໍາ",
    nameEn: "Black Soil",
    code: "ຂ.1",
    category: "ແຮ່ທາດກໍ່ສ້າງ",
    unit: "ແມັດກ້ອນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 84,
    nameLao: "ດິນແດງ",
    nameEn: "Red Soil",
    code: "ຂ.2",
    category: "ແຮ່ທາດກໍ່ສ້າງ",
    unit: "ແມັດກ້ອນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 85,
    nameLao: "ດິນໜຽວ (ກໍ່ສ້າງ)",
    nameEn: "Clay (Construction)",
    code: "ຂ.3",
    category: "ແຮ່ທາດກໍ່ສ້າງ",
    unit: "ແມັດກ້ອນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 86,
    nameLao: "ຊາຍ",
    nameEn: "Sand",
    code: "ຂ.4",
    category: "ແຮ່ທາດກໍ່ສ້າງ",
    unit: "ແມັດກ້ອນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 87,
    nameLao: "ຫີນແຮ່ (ກໍ່ສ້າງ)",
    nameEn: "Ore Stone (Construction)",
    code: "ຂ.5",
    category: "ແຮ່ທາດກໍ່ສ້າງ",
    unit: "ແມັດກ້ອນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 88,
    nameLao: "ຫີນຫາດ",
    nameEn: "River Stone",
    code: "ຂ.6",
    category: "ແຮ່ທາດກໍ່ສ້າງ",
    unit: "ແມັດກ້ອນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 89,
    nameLao: "ຫີນຜາ",
    nameEn: "Rock",
    code: "ຂ.7",
    category: "ແຮ່ທາດກໍ່ສ້າງ",
    unit: "ແມັດກ້ອນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 90,
    nameLao: "ຫີນໂດໂລໄມຕ",
    nameEn: "Dolomite (Construction)",
    code: "ຂ.7.1",
    category: "ແຮ່ທາດກໍ່ສ້າງ",
    unit: "ແມັດກ້ອນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 91,
    nameLao: "ກຣາໄນຕ-ໄດໂອໄຣ",
    nameEn: "Granite-Diorite",
    code: "ຂ.7.2",
    category: "ແຮ່ທາດກໍ່ສ້າງ",
    unit: "ແມັດກ້ອນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 92,
    nameLao: "ຫີນບາຊານ",
    nameEn: "Basalt",
    code: "ຂ.7.3",
    category: "ແຮ່ທາດກໍ່ສ້າງ",
    unit: "ແມັດກ້ອນ",
    marketPrice: "-",
    status: "active",
  },
  {
    id: 93,
    nameLao: "ຫີນຊາຍ",
    nameEn: "Sandstone",
    code: "ຂ.7.4",
    category: "ແຮ່ທາດກໍ່ສ້າງ",
    unit: "ແມັດກ້ອນ",
    marketPrice: "-",
    status: "active",
  },
];

const initialProvinces: ProvinceRecord[] = [
  {
    id: 1,
    nameLao: "ນະຄອນຫຼວງວຽງຈັນ",
    nameEn: "Vientiane Capital",
    code: "VTE",
    region: "ພາກກາງ",
    districtCount: 9,
    status: "active",
  },
  {
    id: 2,
    nameLao: "ແຂວງຫຼວງພະບາງ",
    nameEn: "Luang Prabang",
    code: "LPB",
    region: "ພາກເໜືອ",
    districtCount: 12,
    status: "active",
  },
  {
    id: 3,
    nameLao: "ແຂວງສະຫວັນນະເຂດ",
    nameEn: "Savannakhet",
    code: "SVK",
    region: "ພາກກາງ",
    districtCount: 15,
    status: "active",
  },
  {
    id: 4,
    nameLao: "ແຂວງຈຳປາສັກ",
    nameEn: "Champasak",
    code: "CPS",
    region: "ພາກໃຕ້",
    districtCount: 10,
    status: "active",
  },
  {
    id: 5,
    nameLao: "ແຂວງວຽງຈັນ",
    nameEn: "Vientiane Province",
    code: "VTP",
    region: "ພາກກາງ",
    districtCount: 11,
    status: "active",
  },
  {
    id: 6,
    nameLao: "ແຂວງຄຳມ່ວນ",
    nameEn: "Khammouane",
    code: "KHM",
    region: "ພາກກາງ",
    districtCount: 10,
    status: "active",
  },
  {
    id: 7,
    nameLao: "ແຂວງຫົວພັນ",
    nameEn: "Houaphan",
    code: "HPH",
    region: "ພາກເໜືອ",
    districtCount: 8,
    status: "active",
  },
  {
    id: 8,
    nameLao: "ແຂວງຊຽງຂວາງ",
    nameEn: "Xiengkhouang",
    code: "XKH",
    region: "ພາກເໜືອ",
    districtCount: 7,
    status: "active",
  },
];

const initialRates: RateRecord[] = [
  {
    id: 1,
    mineralType: "ເພັດ",
    ratePercent: 13,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 2,
    mineralType: "ຣູບີ",
    ratePercent: 13,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 3,
    mineralType: "ຊັບຟາຍ",
    ratePercent: 13,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 4,
    mineralType: "ມໍລະດົກ",
    ratePercent: 13,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 5,
    mineralType: "ຢົກ",
    ratePercent: 13,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 6,
    mineralType: "ມຸກ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 7,
    mineralType: "ອາເລັງຊັງໄຣດ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 8,
    mineralType: "ອາເອໂຣອິດ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 9,
    mineralType: "ໂຣໂດໄຣດ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 10,
    mineralType: "ປີຣົກ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 11,
    mineralType: "ເບຣີກ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 12,
    mineralType: "ສະປີແນນ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 13,
    mineralType: "ກວັດສ (ແກ້ວນາງຝານ)",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 14,
    mineralType: "ອາເມຕິສ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 15,
    mineralType: "ເງີນ",
    ratePercent: 12,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "www.kitco.com",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 16,
    mineralType: "ຄໍາ",
    ratePercent: 12,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "www.kitco.com",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 17,
    mineralType: "ປລາຕີນ",
    ratePercent: 12,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 18,
    mineralType: "ທອງ",
    ratePercent: 9,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "www.lme.com",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 19,
    mineralType: "ຊືນ",
    ratePercent: 9,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "www.lme.com",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 20,
    mineralType: "ກົ່ວ",
    ratePercent: 9,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "www.lme.com",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 21,
    mineralType: "ສັງກະສີ",
    ratePercent: 9,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "www.lme.com",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 22,
    mineralType: "ອາລູມີນຽມ",
    ratePercent: 9,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "www.lme.com",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 23,
    mineralType: "ເຫຼັກ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 24,
    mineralType: "ຕີຕານ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 25,
    mineralType: "ມັງການ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 26,
    mineralType: "ໂກຼມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 27,
    mineralType: "ວານາດຽມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 28,
    mineralType: "ນິແກນ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 29,
    mineralType: "ໂຄບານ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 30,
    mineralType: "ໂມລິບແດນ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 31,
    mineralType: "ຕັງສະແຕນ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 32,
    mineralType: "ອັງຕີມອນ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 33,
    mineralType: "ອັກເຊນິກ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 34,
    mineralType: "ເບຣິລຽມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 35,
    mineralType: "ແຄັດມຽມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 36,
    mineralType: "ບີສມຸດ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 37,
    mineralType: "ແມັກນິຊຽມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 38,
    mineralType: "ບາຫຼອດ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 39,
    mineralType: "ຣີດຽມ ແລະ ຊິລີນຽມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 40,
    mineralType: "ໂຄຣຸມບຽມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 41,
    mineralType: "ໂທທານຽມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 42,
    mineralType: "ເຊີໂກນຽມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 43,
    mineralType: "ແຮ່ທາດຫາຍາກ",
    ratePercent: 20,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "www.metal.com",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 44,
    mineralType: "ຫີນກາວ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 45,
    mineralType: "ອານຣີໄດຣ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 46,
    mineralType: "ເກືອມັກເຍ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "www.sunsirs.com",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 47,
    mineralType: "ເກືອໂປຕັສ",
    ratePercent: 5,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "www.sunsirs.com",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 48,
    mineralType: "ເກືອກີນ",
    ratePercent: 2,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "www.sunsirs.com",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 49,
    mineralType: "ເກືອໂບຣມ",
    ratePercent: 7,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "www.sunsirs.com",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 50,
    mineralType: "ຟລູອໍໄຣຕ",
    ratePercent: 7,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 51,
    mineralType: "ບາໄຣຕ",
    ratePercent: 7,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 52,
    mineralType: "ຟົດຟໍໄຣຕ",
    ratePercent: 7,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 53,
    mineralType: "ໄມກາ",
    ratePercent: 7,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 54,
    mineralType: "ຫີນປູນ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 55,
    mineralType: "ຫີນໂດໂລໂມຕ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 56,
    mineralType: "ມາເຍໄຊບ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 57,
    mineralType: "ຫີນລາເຕຣິດ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 58,
    mineralType: "ດິນໜຽວ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 59,
    mineralType: "ດີນກາວແລງ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 60,
    mineralType: "ຕູຟ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 61,
    mineralType: "ອາສເບສໂຕສ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 62,
    mineralType: "ຊາຍຜະລິດແກ້ວ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 63,
    mineralType: "ຕານຄ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 64,
    mineralType: "ອາລູໄນຕ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 65,
    mineralType: "ຫີນແຮ່",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 66,
    mineralType: "ຫີນກຣາໄນຕ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 67,
    mineralType: "ຫີນໄດໂອໄຣ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 68,
    mineralType: "ຫີນກາບໂປຼ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 69,
    mineralType: "ຫີນໄຣໂອໄຣສ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 70,
    mineralType: "ຫີນແຜ່ນ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 71,
    mineralType: "ຫີນການິດ",
    ratePercent: 6,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 72,
    mineralType: "ຫີນອ່ອນ",
    ratePercent: 6,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 73,
    mineralType: "ຫີນໄນ",
    ratePercent: 6,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 74,
    mineralType: "ຫີນສະເລດ",
    ratePercent: 6,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 75,
    mineralType: "ປາໂກໄດຕ",
    ratePercent: 7,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 76,
    mineralType: "ລິກໄນ",
    ratePercent: 6,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 77,
    mineralType: "ຊັບບີທູມີນັດ",
    ratePercent: 6,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 78,
    mineralType: "ບີທູມິນັດ",
    ratePercent: 6,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 79,
    mineralType: "ແອນຕຣາໄຊ",
    ratePercent: 6,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 80,
    mineralType: "ຖ່ານຕົມ",
    ratePercent: 2,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 81,
    mineralType: "ຫີນນໍ້ມັນ",
    ratePercent: 3,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 82,
    mineralType: "ດິນດໍາ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 83,
    mineralType: "ດິນແດງ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 84,
    mineralType: "ດິນໜຽວ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 85,
    mineralType: "ຊາຍ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 86,
    mineralType: "ຫີນແຮ່",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 87,
    mineralType: "ຫີນຫາດ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 88,
    mineralType: "ຫີນຜາ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 89,
    mineralType: "ຫີນໂດໂລໄມຕ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 90,
    mineralType: "ກຣາໄນຕ-ໄດໂອໄຣ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 91,
    mineralType: "ຫີນບາຊານ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 92,
    mineralType: "ຫີນຊາຍ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 93,
    mineralType:
      "ຕົ້ນໄມ້ເກີດຢູ່ທໍາມະຊາດຕ່າງໆຂະໜາດນ້ອຍ 20 ຊັງຕີແມັດລົງມາ ທີ່ນໍາໃຊ້ເປັນໄມ້ປະດັບ",
    ratePercent: 50,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 94,
    mineralType: "ຊີ້ນສ່ວນໄມ້ເກດສະໜາ",
    ratePercent: 40,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 95,
    mineralType: "ຊີ້ນສ່ວນໄມ້ຈັນຫອມ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 96,
    mineralType: "ຊີ້ນສ່ວນໄມ້ຈັນໃດ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 97,
    mineralType: "ຊີ້ນສ່ວນໄມ້ຈັນແດງ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 98,
    mineralType: "ຊີ້ນສ່ວນໄມ້ຈັນຂາວ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 99,
    mineralType: "ເສັ້ນຫວາຍທູນ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 100,
    mineralType: "ເສັ້ນຫວາຍນ້ອຍ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 101,
    mineralType: "ຍອດຫວາຍ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 102,
    mineralType: "ຍອດບຸ່ນ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 103,
    mineralType: "ຍອດຕາວ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 104,
    mineralType: "ເຄືອແຫມ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 105,
    mineralType: "ເຄືອຕຽງ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 106,
    mineralType: "ເຄືອຕິບຕິ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 107,
    mineralType: "ເຄືອເຂົາຮໍ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 108,
    mineralType: "ເຄືອສະຄ່ານ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 109,
    mineralType: "ຖ່ານດັງໄຟ",
    ratePercent: 20,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 110,
    mineralType: "ໄມ້ປ່ອງ",
    ratePercent: 15,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 111,
    mineralType: "ໄມ້ລວງປຸກ",
    ratePercent: 15,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 112,
    mineralType: "ແກ່ນຄູນ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 113,
    mineralType: "ຢ່າງເກື້ອມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 114,
    mineralType: "ຢາງແປກ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 115,
    mineralType: "ຢາງໄມ້ແດງ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 116,
    mineralType: "ຢາງໄມ້ດູ່",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 117,
    mineralType: "ຢາງບົງ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 118,
    mineralType: "ຢາງໄມ້ແຄນ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 119,
    mineralType: "ນໍ້າມັນຍາງ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 120,
    mineralType: "ນໍ້າມັນຍານ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 121,
    mineralType: "ໝາກຈອງ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 122,
    mineralType: "ໝາກຈອງບານ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 123,
    mineralType: "ໝາກຕາວ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 124,
    mineralType: "ໝາກແສງເບື່ອ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 125,
    mineralType: "ໝາກຂາມແພບ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 126,
    mineralType: "ໝາກແໜ່ງ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 127,
    mineralType: "ໝາກກະເບົາ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 128,
    mineralType: "ໝາກເກືອ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 129,
    mineralType: "ໝາກຄອນແຄນ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 130,
    mineralType: "ໝາກຄໍ້ສົ້ມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 131,
    mineralType: "ໝາກແຕກ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 132,
    mineralType: "ໝາກເກື້ອມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 133,
    mineralType: "ໝາກຂາໄກ່",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 134,
    mineralType: "ໝາກຫວາຍ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 135,
    mineralType: "ໝາກຂ່າ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 136,
    mineralType: "ໝາກກໍ່",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 137,
    mineralType: "ໝາກໂປງເປັ່ງ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 138,
    mineralType: "ໝາກແຫຼະ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 139,
    mineralType: "ໝາກສາມສີບ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 140,
    mineralType: "ໝາກກ້າ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 141,
    mineralType: "ເປືອກບົງ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 142,
    mineralType: "ເປືອກເມືອກ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 143,
    mineralType: "ເປືອກສຽດ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 144,
    mineralType: "ເປືອກປໍສາ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 145,
    mineralType: "ເປືອກຫີນ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 146,
    mineralType: "ເປືອກແຄ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 147,
    mineralType: "ເປືອກຫາດ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 148,
    mineralType: "ເປືອກສາມາຫາງ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 149,
    mineralType: "ຢາຫົວ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 150,
    mineralType: "ຫົວດຸກເດືອ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 151,
    mineralType: "ຫົວກະປຸກ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 152,
    mineralType: "ຫົວກອຍ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 153,
    mineralType: "ຫົວດອກກາຝາກ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 154,
    mineralType: "ຫົວສີນໍ້າ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 155,
    mineralType: "ໃບຂີ້ເຫຼັກ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 156,
    mineralType: "ໃບບົວບົກ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 157,
    mineralType: "ໃບໝາກເຜັດ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 158,
    mineralType: "ກະທຽມ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 159,
    mineralType: "ຫວ້ານ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 160,
    mineralType: "ສະໝຸນໄພ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 161,
    mineralType: "ໂກນ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 162,
    mineralType: "ເຄືອ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 163,
    mineralType: "ໄມ້ຟືນ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 164,
    mineralType: "ໄມ້ຫຼັກຮົ້ວ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 165,
    mineralType: "ໜໍ່ໄມ້ທຸກຊະນິດ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 166,
    mineralType: "ເຫັດທຸກຊະນິດ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 167,
    mineralType: "ນໍ້າກ້ຽງ",
    ratePercent: 5,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 168,
    mineralType: "ຜັກປ່າທຸກຊະນິດ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 169,
    mineralType: "ດອກແຂມ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 170,
    mineralType: "ໃບຊາປ່າ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 171,
    mineralType: "ຂີ້ຊີ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 172,
    mineralType: "ຂີ້ຄັ່ງ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 173,
    mineralType: "ຂີ້ເຈຍ",
    ratePercent: 4,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 174,
    mineralType: "ໂສມຜາ",
    ratePercent: 30,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 175,
    mineralType: "ຫົວຂ່າຮົ່ມສາມເມືອງ",
    ratePercent: 50,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 176,
    mineralType: "ອື່ນທີ່ບໍ່ມີຢູ່ໃນລາຍການຂ້າງເທີງ",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 177,
    mineralType:
      "ໂຄງການໄຟຟ້າພະລັງງານນໍ້າ ແລະ ຄວາມຮ້ອນ (ຖ່ານຫີນ) ທີ່ມີການສົ່ງອອກຂາຍໄປຕ່າງປະເທດ",
    ratePercent: 5,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 178,
    mineralType:
      "ໂຄງການໄຟຟ້າພະລັງງານນໍ້າ ແລະ ຄວາມຮ້ອນ (ຖ່ານຫີນ) ທີ່ມີການສະໜອງໄຟຟ້າໃຫ້ແກ່ພາຍໃນປະເທດສະເພາະ ແລະ ກໍາລັງການຜະລິດ ຫຼາຍກວ່າ 5 ເມກາວັດ",
    ratePercent: 5,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 179,
    mineralType:
      "ໂຄງການໄຟຟ້າພະລັງງານນໍ້າ ແລະ ຄວາມຮ້ອນ (ຖ່ານຫີນ) ທີ່ມີການສະໜອງໄຟຟ້າໃຫ້ແກ່ພາຍໃນປະເທດສະເພາະ ແລະ ກໍາລັງການຜະລິດ ໜ້ອຍກວ່າ ຫຼື ເທົ່າກັບ 5 ເມກາວັດ",
    ratePercent: 2,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 180,
    mineralType:
      "ໂຄງການໄຟຟ້າແສງຕາເວັນ ແລະ ພະລັງງານລົມ, ພະລັງງານຊີວະມວນ ທີ່ມີການສະໜອງໄຟຟ້າໃຫ້ແກ່ພາຍໃນປະເທດ",
    ratePercent: 1,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 181,
    mineralType: "ການນໍາໃຊ້ນໍ້າທໍາມະຊາດ ເຂົ້າໃນການຜະລິດອຸດສາຫະກໍາ",
    ratePercent: 5,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 182,
    mineralType: "ການນໍາໃຊ້ນໍ້າທໍາມະຊາດ ເຂົ້າໃນກິດຈະການບໍ່ແຮ່",
    ratePercent: 10,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 183,
    mineralType:
      "ການນໍາໃຊ້ນໍ້າທໍາມະຊາດ ໃນກິດຈະການທ່ອງທ່ຽວ ແລະ ກິລາ ເຊັ່ນ: ຣີສອດ, ໂຮງແຮມ, ເຮືອນພັກ, ຮ້ານອາຫານ ແລະ ກິດຈະການບໍລິການກິລາຕ່າງໆ",
    ratePercent: 5,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
  {
    id: 184,
    mineralType: "ການນໍ້າໃຊ້ນໍ້າທໍາມະຊາດ ເຂົ້າໃນການຜະລິດນໍ້າປະປາ",
    ratePercent: 5,
    effectiveDate: "2026-01-01",
    expiryDate: "2026-12-31",
    source: "ກະຊວງການເງິນ",
    status: "active",
    formula: "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
  },
];

const initialUnits: UnitRecord[] = [
  {
    id: 1,
    nameLao: "ໂຕນ",
    nameEn: "Metric Ton",
    abbreviation: "MT",
    category: "ນ້ຳໜັກ",
    conversionFactor: "1,000 kg",
    status: "active",
  },
  {
    id: 2,
    nameLao: "ກິໂລກຣາມ",
    nameEn: "Kilogram",
    abbreviation: "kg",
    category: "ນ້ຳໜັກ",
    conversionFactor: "1 kg",
    status: "active",
  },
  {
    id: 3,
    nameLao: "ກຣາມ",
    nameEn: "Gram",
    abbreviation: "g",
    category: "ນ້ຳໜັກ",
    conversionFactor: "0.001 kg",
    status: "active",
  },
  {
    id: 4,
    nameLao: "ລິດ",
    nameEn: "Liter",
    abbreviation: "L",
    category: "ປະລິມາດ",
    conversionFactor: "1 L",
    status: "active",
  },
  {
    id: 5,
    nameLao: "ແມັດກ້ອນ",
    nameEn: "Cubic Meter",
    abbreviation: "m³",
    category: "ປະລິມາດ",
    conversionFactor: "1,000 L",
    status: "active",
  },
  {
    id: 6,
    nameLao: "ເຮັກຕາ",
    nameEn: "Hectare",
    abbreviation: "ha",
    category: "ເນື້ອທີ່",
    conversionFactor: "10,000 m²",
    status: "active",
  },
];

// Tabs surfaced in the UI. "minerals" + "rates" used to live here but
// were removed because they didn't persist — admins go to
// /formula-management for those settings instead. Province + unit
// directories remain because they're locally managed reference data.
// Tab order mirrors the user's 9-category screenshot. Existing
// province + unit tabs are kept (relabeled where appropriate) and
// the 7 new categories slot in around them — no duplicates.
const TABS: { key: MasterTab; label: string; icon: typeof GemIcon }[] = [
  { key: "activities", label: "ຂໍ້ມູນກິດຈະການ", icon: BriefcaseIcon },
  { key: "currencies", label: "ຂໍ້ມູນສະກຸນເງິນ", icon: CoinsIcon },
  { key: "stations", label: "ຂໍ້ມູນສະຖານີ", icon: RadioTowerIcon },
  { key: "checkpoints", label: "ຂໍ້ມູນດ່ານ", icon: ShieldIcon },
  { key: "provinces", label: "ຂໍ້ມູນທີ່ຢູ່", icon: MapPinIcon },
  { key: "countries", label: "ຂໍ້ມູນປະເທດ", icon: GlobeIcon },
  { key: "units", label: "ຂໍ້ມູນຫົວໜ່ວຍ", icon: DatabaseIcon },
  { key: "mineralTypes", label: "ປະເພດແຮ່ທາດ", icon: GemIcon },
  { key: "transportTypes", label: "ຮູບແບບການຂົນສົ່ງ", icon: TruckIcon },
];

export const MasterDataPage = (): JSX.Element => {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useTabParam(MASTER_TAB_SLUGS);
  const [searchQuery, setSearchQuery] = useState("");
  const [minerals, setMinerals] = useState(initialMinerals);
  const [provinces, setProvinces] = useState(initialProvinces);
  const [rates, setRates] = useState(initialRates);
  const [units, setUnits] = useState(initialUnits);
  const [currentPage, setCurrentPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [mineralCategoryVal, setMineralCategoryVal] = useState("ໂລຫະພື້ນຖານ");
  const [mineralStatusVal, setMineralStatusVal] = useState("active");
  const [mineralBaseUnitVal, setMineralBaseUnitVal] = useState<string>("t");
  const [mineralAllowedUnits, setMineralAllowedUnits] = useState<string[]>([
    "t",
  ]);
  const [provinceRegionVal, setProvinceRegionVal] = useState("ພາກກາງ");
  const [provinceStatusVal, setProvinceStatusVal] = useState("active");
  const [rateStatusVal, setRateStatusVal] = useState("active");
  const [unitCategoryVal, setUnitCategoryVal] = useState("ນ້ຳໜັກ");
  const [unitStatusVal, setUnitStatusVal] = useState("active");

  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [importResult, setImportResult] = useState<{
    show: boolean;
    success: number;
    errors: string[];
    tab: string;
  } | null>(null);
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);
  const [pg3, setPg3] = useState(1);
  const [pg4, setPg4] = useState(1);

  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pageSize = 10;

  const isSuperAdmin = (() => {
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (stored) {
        const user = JSON.parse(stored);
        return user.role === "Super Admin";
      }
    } catch (err) { console.warn("[Ignored Error]", err); }
    return false;
  })();

  useEffect(() => {
    if (!isSuperAdmin) {
      navigate(adminHomeUrl());
    }
  }, [isSuperAdmin, navigate]);

  if (!isSuperAdmin) {
    return (
      <div className="w-full min-h-screen bg-[#f8f9fc] dark:bg-[#0f111a] flex items-center justify-center p-4">
        <div className="text-center">
          <ShieldAlertIcon className="w-16 h-16 text-[#dc2626] mx-auto mb-4" />
          <h1 className="font-bold text-[#202020] dark:text-white text-xl mb-2">
            {isLo ? "ບໍ່ມີສິດເຂົ້າເຖິງ" : "Access Denied"}
          </h1>
          <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
            {isLo
              ? "ໜ້ານີ້ສະເພາະສຳລັບ Super Admin ເທົ່ານັ້ນ"
              : "This page is for Super Admin only"}
          </p>
        </div>
      </div>
    );
  }

  const tabStats = useMemo(
    () => ({
      minerals: {
        total: minerals.length,
        active: minerals.filter((m) => m.status === "active").length,
      },
      provinces: {
        total: provinces.length,
        active: provinces.filter((p) => p.status === "active").length,
      },
      rates: {
        total: rates.length,
        active: rates.filter((r) => r.status === "active").length,
      },
      units: {
        total: units.length,
        active: units.filter((u) => u.status === "active").length,
      },
    }),
    [minerals, provinces, rates, units],
  );

  const handleAdd = () => {
    setEditingItem(null);
    setMineralCategoryVal("ໂລຫະພື້ນຖານ");
    setMineralStatusVal("active");
    setMineralBaseUnitVal("t");
    setMineralAllowedUnits(["t"]);
    setProvinceRegionVal("ພາກກາງ");
    setProvinceStatusVal("active");
    setRateStatusVal("active");
    setUnitCategoryVal("ນ້ຳໜັກ");
    setUnitStatusVal("active");
    setShowModal(true);
  };

  const handleEdit = (item: any) => {
    setEditingItem(item);
    if (activeTab === "minerals") {
      setMineralCategoryVal(item?.category || "ໂລຫະພື້ນຖານ");
      setMineralStatusVal(item?.status || "active");
      const baseFromItem = (item as MineralRecord | null)?.baseUnit;
      const allowedFromItem = (item as MineralRecord | null)?.allowedUnits;
      const fallbackBase = item?.unit || "t";
      const initialAllowed =
        Array.isArray(allowedFromItem) && allowedFromItem.length > 0
          ? allowedFromItem
          : [fallbackBase];
      setMineralBaseUnitVal(baseFromItem || fallbackBase);
      setMineralAllowedUnits(initialAllowed);
    } else if (activeTab === "provinces") {
      setProvinceRegionVal(item?.region || "ພາກກາງ");
      setProvinceStatusVal(item?.status || "active");
    } else if (activeTab === "rates") {
      setRateStatusVal(item?.status || "active");
    } else if (activeTab === "units") {
      setUnitCategoryVal(item?.category || "ນ້ຳໜັກ");
      setUnitStatusVal(item?.status || "active");
    }
    setShowModal(true);
  };

  const handleDelete = (id: number) => {
    if (activeTab === "minerals")
      setMinerals((prev) => prev.filter((m) => m.id !== id));
    if (activeTab === "provinces")
      setProvinces((prev) => prev.filter((p) => p.id !== id));
    if (activeTab === "rates")
      setRates((prev) => prev.filter((r) => r.id !== id));
    if (activeTab === "units")
      setUnits((prev) => prev.filter((u) => u.id !== id));
    setDeleteConfirm(null);
  };

  const getExpectedColumns = (
    tab: MasterTab,
  ): { key: string; label: string }[] => {
    switch (tab) {
      case "minerals":
        return [
          { key: "nameLao", label: "ຊື່ (ລາວ)" },
          { key: "nameEn", label: "Name (EN)" },
          { key: "code", label: "Code" },
          { key: "category", label: "ໝວດໝູ່" },
          { key: "unit", label: "ຫົວໜ່ວຍ" },
          { key: "marketPrice", label: "ລາຄາຕະຫຼາດ (USD)" },
          { key: "status", label: "ສະຖານະ" },
        ];
      case "provinces":
        return [
          { key: "nameLao", label: "ຊື່ (ລາວ)" },
          { key: "nameEn", label: "Name (EN)" },
          { key: "code", label: "Code" },
          { key: "region", label: "ພາກ" },
          { key: "districtCount", label: "ຈຳນວນເມືອງ" },
          { key: "status", label: "ສະຖານະ" },
        ];
      case "rates":
        return [
          { key: "mineralType", label: "ປະເພດແຮ່ທາດ" },
          { key: "ratePercent", label: "ອັດຕາ (%)" },
          { key: "effectiveDate", label: "ວັນທີມີຜົນ" },
          { key: "expiryDate", label: "ວັນໝົດອາຍຸ" },
          { key: "formula", label: "ສູດຄິດໄລ່" },
          { key: "source", label: "ແຫຼ່ງຂໍ້ມູນ" },
          { key: "status", label: "ສະຖານະ" },
        ];
      case "units":
        return [
          { key: "nameLao", label: "ຊື່ (ລາວ)" },
          { key: "nameEn", label: "Name (EN)" },
          { key: "abbreviation", label: "ຕົວຫຍໍ້" },
          { key: "category", label: "ໝວດໝູ່" },
          { key: "conversionFactor", label: "ອັດຕາແປງ" },
          { key: "status", label: "ສະຖານະ" },
        ];
      // Simple-CRUD tabs render their own table + Excel import isn't
      // wired through this helper, so return an empty schema.
      default:
        return [];
    }
  };

  const handleDownloadTemplate = async () => {
    const cols = getExpectedColumns(activeTab);
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    const ws = workbook.addWorksheet(getTabLabel());
    ws.addRow(cols.map((c) => c.label));
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `template_${activeTab}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const buffer = evt.target?.result as ArrayBuffer;
        const { default: ExcelJS } = await import("exceljs");
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(buffer);
        const ws = workbook.worksheets[0];
        const jsonRows: any[][] = [];
        ws.eachRow((row) => { jsonRows.push((row.values as any[]).slice(1)); });
        if (jsonRows.length < 2) {
          setImportResult({
            show: true,
            success: 0,
            errors: ["ໄຟລ໌ບໍ່ມີຂໍ້ມູນ ຫຼື ມີແຕ່ header ເທົ່ານັ້ນ"],
            tab: getTabLabel(),
          });
          return;
        }

        const cols = getExpectedColumns(activeTab);
        const headerRow = jsonRows[0].map((h: any) => String(h || "").trim());
        const colMap: Record<string, number> = {};
        cols.forEach((col) => {
          const idx = headerRow.findIndex(
            (h: string) =>
              h === col.label || normalizeSearchText(h) === normalizeSearchText(col.key),
          );
          if (idx >= 0) colMap[col.key] = idx;
        });

        const errors: string[] = [];
        let successCount = 0;

        const dataRows = jsonRows
          .slice(1)
          .filter((row: any[]) =>
            row.some(
              (cell) =>
                cell !== null &&
                cell !== undefined &&
                String(cell).trim() !== "",
            ),
          );

        if (activeTab === "minerals") {
          const nextId = Math.max(0, ...minerals.map((m) => m.id)) + 1;
          const newItems: MineralRecord[] = [];
          dataRows.forEach((row: any[], ri: number) => {
            const get = (key: string) =>
              colMap[key] !== undefined
                ? String(row[colMap[key]] ?? "").trim()
                : "";
            const nameLao = get("nameLao");
            const nameEn = get("nameEn");
            const code = get("code");
            if (!nameLao && !nameEn) {
              errors.push(`ແຖວ ${ri + 2}: ຂາດຊື່ແຮ່ທາດ`);
              return;
            }
            newItems.push({
              id: nextId + newItems.length,
              nameLao,
              nameEn,
              code,
              category: get("category") || "ໂລຫະພື້ນຖານ",
              unit: get("unit") || "ໂຕນ",
              marketPrice: get("marketPrice") || "0",
              status: get("status") === "inactive" ? "inactive" : "active",
            });
            successCount++;
          });
          if (newItems.length > 0)
            setMinerals((prev) => [...prev, ...newItems]);
        } else if (activeTab === "provinces") {
          const nextId = Math.max(0, ...provinces.map((p) => p.id)) + 1;
          const newItems: ProvinceRecord[] = [];
          dataRows.forEach((row: any[], ri: number) => {
            const get = (key: string) =>
              colMap[key] !== undefined
                ? String(row[colMap[key]] ?? "").trim()
                : "";
            const nameLao = get("nameLao");
            const nameEn = get("nameEn");
            if (!nameLao && !nameEn) {
              errors.push(`ແຖວ ${ri + 2}: ຂາດຊື່ແຂວງ`);
              return;
            }
            newItems.push({
              id: nextId + newItems.length,
              nameLao,
              nameEn,
              code: get("code") || "",
              region: get("region") || "ພາກກາງ",
              districtCount: parseInt(get("districtCount")) || 0,
              status: get("status") === "inactive" ? "inactive" : "active",
            });
            successCount++;
          });
          if (newItems.length > 0)
            setProvinces((prev) => [...prev, ...newItems]);
        } else if (activeTab === "rates") {
          const nextId = Math.max(0, ...rates.map((r) => r.id)) + 1;
          const newItems: RateRecord[] = [];
          dataRows.forEach((row: any[], ri: number) => {
            const get = (key: string) =>
              colMap[key] !== undefined
                ? String(row[colMap[key]] ?? "").trim()
                : "";
            const mineralType = get("mineralType");
            if (!mineralType) {
              errors.push(`ແຖວ ${ri + 2}: ຂາດປະເພດແຮ່ທາດ`);
              return;
            }
            newItems.push({
              id: nextId + newItems.length,
              mineralType,
              ratePercent: parseFloat(get("ratePercent")) || 0,
              effectiveDate: get("effectiveDate") || "",
              expiryDate: get("expiryDate") || "",
              source: get("source") || "",
              status: get("status") === "expired" ? "expired" : "active",
              formula:
                get("formula") || "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
            });
            successCount++;
          });
          if (newItems.length > 0) setRates((prev) => [...prev, ...newItems]);
        } else {
          const nextId = Math.max(0, ...units.map((u) => u.id)) + 1;
          const newItems: UnitRecord[] = [];
          dataRows.forEach((row: any[], ri: number) => {
            const get = (key: string) =>
              colMap[key] !== undefined
                ? String(row[colMap[key]] ?? "").trim()
                : "";
            const nameLao = get("nameLao");
            const nameEn = get("nameEn");
            if (!nameLao && !nameEn) {
              errors.push(`ແຖວ ${ri + 2}: ຂາດຊື່ຫົວໜ່ວຍ`);
              return;
            }
            newItems.push({
              id: nextId + newItems.length,
              nameLao,
              nameEn,
              abbreviation: get("abbreviation") || "",
              category: get("category") || "ນ້ຳໜັກ",
              conversionFactor: get("conversionFactor") || "",
              status: get("status") === "inactive" ? "inactive" : "active",
            });
            successCount++;
          });
          if (newItems.length > 0) setUnits((prev) => [...prev, ...newItems]);
        }

        setImportResult({
          show: true,
          success: successCount,
          errors,
          tab: getTabLabel(),
        });
        setCurrentPage(1);
      } catch (err: any) {
        setImportResult({
          show: true,
          success: 0,
          errors: [`ບໍ່ສາມາດອ່ານໄຟລ໌ໄດ້: ${err.message || "Unknown error"}`],
          tab: getTabLabel(),
        });
      }
    };
    reader.readAsArrayBuffer(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  useEffect(() => {
    // Simple-CRUD tabs own their own pagination state inside
    // SimpleMasterDataTab, so this clamp only applies to legacy tabs.
    const stats = (tabStats as Record<string, { total: number } | undefined>)[
      activeTab
    ];
    if (!stats) return;
    const maxPage = Math.max(1, Math.ceil(stats.total / pageSize));
    if (currentPage > maxPage) setCurrentPage(maxPage);
  }, [
    minerals.length,
    provinces.length,
    rates.length,
    units.length,
    activeTab,
    currentPage,
  ]);

  const renderMineralsTable = () => {
    const filtered = minerals.filter(
      (m) =>
        m.nameLao.includes(searchQuery) ||
        normalizeSearchText(m.nameEn).includes(normalizeSearchText(searchQuery)) ||
        normalizeSearchText(m.code).includes(normalizeSearchText(searchQuery)),
    );
    const totalPages = Math.ceil(filtered.length / pageSize);
    const paged = filtered.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize,
    );

    return (
      <>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px]">
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ລ/ດ
                </th>
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ຊື່ແຮ່ທາດ (ລາວ)
                </th>
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  Name (EN)
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  Code
                </th>
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ໝວດໝູ່
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ຫົວໜ່ວຍ
                </th>
                <th className="px-4 py-3 text-right font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ລາຄາຕະຫຼາດ (USD)
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ສະຖານະ
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ຈັດການ
                </th>
              </tr>
            </thead>
            <tbody>
              {paged.slice((pg1 - 1) * 10, pg1 * 10).map((m, idx) => (
                <tr
                  key={m.id}
                  className="border-b border-[#e2e8f0] dark:border-[#2a2d3e] hover:bg-[#f8fafc] dark:hover:bg-[#1a1d2e] transition-colors"
                >
                  <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0]">
                    {(currentPage - 1) * pageSize + idx + 1}
                  </td>
                  <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                    {m.nameLao}
                  </td>
                  <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0]">
                    {m.nameEn}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge className="bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] dark:text-[#a5b4fc] hover:bg-[#eef2ff] font-bold text-xs">
                      {m.code}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {m.category}
                  </td>
                  <td className="px-4 py-3 text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {m.unit}
                  </td>
                  <td className="px-4 py-3 text-right text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold">
                    ${formatNumber(m.marketPrice, { fallback: "-" })}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge
                      className={`text-xs font-normal ${m.status === "active" ? "bg-[#ecfdf5] text-[#059669] hover:bg-[#ecfdf5] dark:bg-[#064e3b] dark:text-[#6ee7b7]" : "bg-[#fef2f2] text-[#dc2626] hover:bg-[#fef2f2] dark:bg-[#450a0a] dark:text-[#fca5a5]"}`}
                    >
                      {m.status === "active" ? "ໃຊ້ງານ" : "ປິດໃຊ້ງານ"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => handleEdit(m)}
                        className="p-1.5 rounded-lg hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5] transition-colors"
                        data-testid={`button-edit-mineral-${m.id}`}
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      {deleteConfirm === m.id ? (
                        <div className="flex gap-1">
                          <button
                            onClick={() => handleDelete(m.id)}
                            className="p-1.5 rounded-lg bg-[#dc2626] text-white text-xs"
                            data-testid={`button-confirm-delete-mineral-${m.id}`}
                          >
                            <Trash2Icon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(null)}
                            className="p-1.5 rounded-lg bg-[#f1f5f9] dark:bg-[#1a1d2e] text-[#64748b] text-xs"
                          >
                            <XIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirm(m.id)}
                          className="p-1.5 rounded-lg hover:bg-[#fef2f2] dark:hover:bg-[#450a0a] text-[#dc2626] transition-colors"
                          data-testid={`button-delete-mineral-${m.id}`}
                        >
                          <Trash2Icon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && renderPagination(filtered.length, totalPages)}
      </>
    );
  };

  const renderProvincesTable = () => {
    const filtered = provinces.filter(
      (p) =>
        p.nameLao.includes(searchQuery) ||
        normalizeSearchText(p.nameEn).includes(normalizeSearchText(searchQuery)) ||
        normalizeSearchText(p.code).includes(normalizeSearchText(searchQuery)),
    );
    const totalPages = Math.ceil(filtered.length / pageSize);
    const paged = filtered.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize,
    );

    return (
      <>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px]">
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ລ/ດ
                </th>
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ຊື່ແຂວງ (ລາວ)
                </th>
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  Name (EN)
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  Code
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ພາກ
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ຈຳນວນເມືອງ
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ສະຖານະ
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ຈັດການ
                </th>
              </tr>
            </thead>
            <tbody>
              {paged.slice((pg2 - 1) * 10, pg2 * 10).map((p, idx) => (
                <tr
                  key={p.id}
                  className="border-b border-[#e2e8f0] dark:border-[#2a2d3e] hover:bg-[#f8fafc] dark:hover:bg-[#1a1d2e] transition-colors"
                >
                  <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0]">
                    {(currentPage - 1) * pageSize + idx + 1}
                  </td>
                  <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                    {p.nameLao}
                  </td>
                  <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0]">
                    {p.nameEn}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge className="bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] dark:text-[#a5b4fc] hover:bg-[#eef2ff] font-bold text-xs">
                      {p.code}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {p.region}
                  </td>
                  <td className="px-4 py-3 text-center text-sm text-[#202020] dark:text-[#e2e8f0] font-semibold">
                    {formatNumber(p.districtCount)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge
                      className={`text-xs font-normal ${p.status === "active" ? "bg-[#ecfdf5] text-[#059669] hover:bg-[#ecfdf5] dark:bg-[#064e3b] dark:text-[#6ee7b7]" : "bg-[#fef2f2] text-[#dc2626] hover:bg-[#fef2f2] dark:bg-[#450a0a] dark:text-[#fca5a5]"}`}
                    >
                      {p.status === "active" ? "ໃຊ້ງານ" : "ປິດໃຊ້ງານ"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => handleEdit(p)}
                        className="p-1.5 rounded-lg hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5] transition-colors"
                        data-testid={`button-edit-province-${p.id}`}
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      {deleteConfirm === p.id ? (
                        <div className="flex gap-1">
                          <button
                            onClick={() => handleDelete(p.id)}
                            className="p-1.5 rounded-lg bg-[#dc2626] text-white text-xs"
                          >
                            <Trash2Icon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(null)}
                            className="p-1.5 rounded-lg bg-[#f1f5f9] dark:bg-[#1a1d2e] text-[#64748b] text-xs"
                          >
                            <XIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirm(p.id)}
                          className="p-1.5 rounded-lg hover:bg-[#fef2f2] dark:hover:bg-[#450a0a] text-[#dc2626] transition-colors"
                          data-testid={`button-delete-province-${p.id}`}
                        >
                          <Trash2Icon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && renderPagination(filtered.length, totalPages)}
      </>
    );
  };

  const renderRatesTable = () => {
    const filtered = rates.filter(
      (r) =>
        r.mineralType.includes(searchQuery) ||
        normalizeSearchText(r.mineralType).includes(normalizeSearchText(searchQuery)) ||
        r.source.includes(searchQuery),
    );
    const totalPages = Math.ceil(filtered.length / pageSize);
    const paged = filtered.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize,
    );

    return (
      <>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px]">
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ລ/ດ
                </th>
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ປະເພດແຮ່ທາດ
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ອັດຕາ (%)
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ວັນທີມີຜົນ
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ວັນໝົດອາຍຸ
                </th>
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ສູດຄິດໄລ່
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ແຫຼ່ງຂໍ້ມູນ
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ສະຖານະ
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ຈັດການ
                </th>
              </tr>
            </thead>
            <tbody>
              {paged.slice((pg3 - 1) * 10, pg3 * 10).map((r, idx) => (
                <tr
                  key={r.id}
                  className="border-b border-[#e2e8f0] dark:border-[#2a2d3e] hover:bg-[#f8fafc] dark:hover:bg-[#1a1d2e] transition-colors"
                >
                  <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0]">
                    {(currentPage - 1) * pageSize + idx + 1}
                  </td>
                  <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                    {r.mineralType}
                  </td>
                  <td className="px-4 py-3 text-center text-sm text-[#4f46e5] dark:text-[#a5b4fc] font-bold">
                    {r.ratePercent}%
                  </td>
                  <td className="px-4 py-3 text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {r.effectiveDate}
                  </td>
                  <td className="px-4 py-3 text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {r.expiryDate}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <CalculatorIcon className="w-3.5 h-3.5 text-[#7c3aed] dark:text-[#c4b5fd] shrink-0" />
                      <span
                        className="text-xs text-[#7c3aed] dark:text-[#c4b5fd] bg-[#f5f3ff] dark:bg-[#2e1065] px-2 py-0.5 rounded-md"
                        data-testid={`text-formula-rate-${r.id}`}
                      >
                        {r.formula}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {r.source}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge
                      className={`text-xs font-normal ${r.status === "active" ? "bg-[#ecfdf5] text-[#059669] hover:bg-[#ecfdf5] dark:bg-[#064e3b] dark:text-[#6ee7b7]" : "bg-[#fef2f2] text-[#dc2626] hover:bg-[#fef2f2] dark:bg-[#450a0a] dark:text-[#fca5a5]"}`}
                    >
                      {r.status === "active" ? "ໃຊ້ງານ" : "ໝົດອາຍຸ"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => handleEdit(r)}
                        className="p-1.5 rounded-lg hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5] transition-colors"
                        data-testid={`button-edit-rate-${r.id}`}
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      {deleteConfirm === r.id ? (
                        <div className="flex gap-1">
                          <button
                            onClick={() => handleDelete(r.id)}
                            className="p-1.5 rounded-lg bg-[#dc2626] text-white text-xs"
                          >
                            <Trash2Icon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(null)}
                            className="p-1.5 rounded-lg bg-[#f1f5f9] dark:bg-[#1a1d2e] text-[#64748b] text-xs"
                          >
                            <XIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirm(r.id)}
                          className="p-1.5 rounded-lg hover:bg-[#fef2f2] dark:hover:bg-[#450a0a] text-[#dc2626] transition-colors"
                          data-testid={`button-delete-rate-${r.id}`}
                        >
                          <Trash2Icon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && renderPagination(filtered.length, totalPages)}
      </>
    );
  };

  const renderUnitsTable = () => {
    const filtered = units.filter(
      (u) =>
        u.nameLao.includes(searchQuery) ||
        normalizeSearchText(u.nameEn).includes(normalizeSearchText(searchQuery)) ||
        normalizeSearchText(u.abbreviation).includes(normalizeSearchText(searchQuery)),
    );
    const totalPages = Math.ceil(filtered.length / pageSize);
    const paged = filtered.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize,
    );

    return (
      <>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px]">
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ລ/ດ
                </th>
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ຊື່ (ລາວ)
                </th>
                <th className="px-4 py-3 text-left font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  Name (EN)
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ຕົວຫຍໍ້
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ໝວດໝູ່
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ອັດຕາແປງ
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ສະຖານະ
                </th>
                <th className="px-4 py-3 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                  ຈັດການ
                </th>
              </tr>
            </thead>
            <tbody>
              {paged.slice((pg4 - 1) * 10, pg4 * 10).map((u, idx) => (
                <tr
                  key={u.id}
                  className="border-b border-[#e2e8f0] dark:border-[#2a2d3e] hover:bg-[#f8fafc] dark:hover:bg-[#1a1d2e] transition-colors"
                >
                  <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0]">
                    {(currentPage - 1) * pageSize + idx + 1}
                  </td>
                  <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0] font-medium">
                    {u.nameLao}
                  </td>
                  <td className="px-4 py-3 text-sm text-[#202020] dark:text-[#e2e8f0]">
                    {u.nameEn}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge className="bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] dark:text-[#a5b4fc] hover:bg-[#eef2ff] font-bold text-xs">
                      {u.abbreviation}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {u.category}
                  </td>
                  <td className="px-4 py-3 text-center text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {u.conversionFactor}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge
                      className={`text-xs font-normal ${u.status === "active" ? "bg-[#ecfdf5] text-[#059669] hover:bg-[#ecfdf5] dark:bg-[#064e3b] dark:text-[#6ee7b7]" : "bg-[#fef2f2] text-[#dc2626] hover:bg-[#fef2f2] dark:bg-[#450a0a] dark:text-[#fca5a5]"}`}
                    >
                      {u.status === "active" ? "ໃຊ້ງານ" : "ປິດໃຊ້ງານ"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => handleEdit(u)}
                        className="p-1.5 rounded-lg hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5] transition-colors"
                        data-testid={`button-edit-unit-${u.id}`}
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      {deleteConfirm === u.id ? (
                        <div className="flex gap-1">
                          <button
                            onClick={() => handleDelete(u.id)}
                            className="p-1.5 rounded-lg bg-[#dc2626] text-white text-xs"
                          >
                            <Trash2Icon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(null)}
                            className="p-1.5 rounded-lg bg-[#f1f5f9] dark:bg-[#1a1d2e] text-[#64748b] text-xs"
                          >
                            <XIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirm(u.id)}
                          className="p-1.5 rounded-lg hover:bg-[#fef2f2] dark:hover:bg-[#450a0a] text-[#dc2626] transition-colors"
                          data-testid={`button-delete-unit-${u.id}`}
                        >
                          <Trash2Icon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && renderPagination(filtered.length, totalPages)}
      </>
    );
  };

  const renderPagination = (total: number, totalPages: number) => (
    <div className="flex items-center justify-between px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2a2d3e]">
      <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
        ສະແດງ {formatNumber((currentPage - 1) * pageSize + 1)}-
        {formatNumber(Math.min(currentPage * pageSize, total))} ຈາກ{" "}
        {formatNumber(total)} ລາຍການ
      </p>
      <div className="flex items-center gap-1">
        <button
          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          disabled={currentPage === 1}
          className="p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1a1d2e] disabled:opacity-30 transition-colors"
          data-testid="button-prev-page"
        >
          <ChevronLeftIcon className="w-4 h-4 text-[#64748b]" />
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            onClick={() => setCurrentPage(p)}
            className={`w-8 h-8 rounded-lg text-xs font-medium transition-colors ${currentPage === p ? "bg-[#4f46e5] text-white" : "text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#1a1d2e]"}`}
            data-testid={`button-page-${p}`}
          >
            {p}
          </button>
        ))}
        <button
          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          disabled={currentPage === totalPages}
          className="p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1a1d2e] disabled:opacity-30 transition-colors"
          data-testid="button-next-page"
        >
          <ChevronRightIcon className="w-4 h-4 text-[#64748b]" />
        </button>
      </div>
    </div>
  );

  const renderActiveTable = () => {
    switch (activeTab) {
      case "minerals":
        return renderMineralsTable();
      case "provinces":
        // AddressesMasterTab — grouped view (province → district → village).
        // Backed by /api/master-data/addresses with 13137-row seed from
        // Master Data/ຂໍ້ມູນທີ່ຢູ່.xlsx via migration 0015.
        return <AddressesMasterTab />;
      case "rates":
        return renderRatesTable();
      case "units":
        return (
          <SimpleRefMasterTab
            endpoint="/api/master-data/units"
            entityLao="ຫົວໜ່ວຍ"
            entityEn="units"
            codePlaceholder="01"
          />
        );
      // Generic simple-CRUD tabs — each one is a thin wrapper around
      // SimpleMasterDataTab with category-specific labels + seed data.
      case "activities":
        // ActivitiesMasterTab pulls the 5 canonical stages from the
        // concession-project module and shows live project counts per
        // stage. The legacy SimpleMasterDataTab seed (ACT001–005 with
        // generic mining-activity labels) was replaced because those
        // labels weren't joined to any real records.
        return <ActivitiesMasterTab />;
      case "currencies":
        // CurrenciesMasterTab seeds 95 ISO 4217 currencies from
        // Master Data/ຂໍ້ມູນສະກຸນເງິນ.xlsx with full CRUD + the same
        // MTS table chrome as ActivitiesMasterTab.
        return <CurrenciesMasterTab />;
      case "stations":
        // StationsMasterTab is DB-backed (mts-api-v3 /api/master-data/stations,
        // seeded from Master Data/ຂໍ້ມູນສະຖານີ.xlsx via migration 0013).
        return <StationsMasterTab />;
      case "checkpoints":
        // CheckpointsMasterTab is DB-backed (mts-api-v3 /api/master-data/checkpoints,
        // seeded from Master Data/ຂໍ້ມູນດ່ານ.xlsx via migration 0014).
        return <CheckpointsMasterTab />;
      case "countries":
        return (
          <SimpleRefMasterTab
            endpoint="/api/master-data/countries"
            entityLao="ປະເທດ"
            entityEn="countries"
            codePlaceholder="LA"
          />
        );
      case "mineralTypes":
        return (
          <SimpleRefMasterTab
            endpoint="/api/master-data/mineral-types"
            entityLao="ປະເພດແຮ່ທາດ"
            entityEn="mineral types"
            codePlaceholder="29"
            laoColumnLabel="ຊື່ແຮ່ທາດ (ລາວ)"
            enableIcons
          />
        );
      case "transportTypes":
        return (
          <SimpleRefMasterTab
            endpoint="/api/master-data/transport-types"
            entityLao="ຮູບແບບການຂົນສົ່ງ"
            entityEn="transport types"
            codePlaceholder="01"
          />
        );
    }
  };

  const getTabLabel = () => {
    const tab = TABS.find((t) => t.key === activeTab);
    return tab?.label || "";
  };

  const inputCls =
    "w-full h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2a2d3e] bg-white dark:bg-[#0f111a] text-sm text-[#202020] dark:text-[#e2e8f0] outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]";
  const labelCls = "text-xs text-[#374151] dark:text-[#94a3b8] mb-1 block";

  return (
    <div className="w-full min-h-screen bg-[#f8f9fc] dark:bg-[#0f111a] pt-[64px]">
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm bg-[#f8f9fc]/95 dark:bg-[#0f111a]/95 px-4 sm:px-6 lg:px-8 py-4">
        {/* Breadcrumb — MTS standard. text-sm + text-[#64748b] for
            inactive crumbs, text-[#4f46e5] font-medium for the active
            page. Previously this used text-[12px] which was visibly
            smaller than every other MTS page header. */}
        <div className="flex items-center gap-2 text-sm text-[#64748b] mb-2">
          {/* Wouter <Link>, not a raw <a> — the browser would own a raw href
              and do a full document load, throwing away the React Query cache
              and re-bootstrapping the SPA just to move within it. */}
          <Link
            href={adminHomeUrl()}
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            data-testid="link-home"
          >
            ໜ້າຫຼັກ
          </Link>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">{isLo ? "ຈັດການ Master Data" : "Master Data Management"}</span>
        </div>
        <div>
          <h1
            className="font-bold text-[#1e293b] dark:text-white text-[22px] sm:text-[26px] leading-tight"
            data-testid="text-page-title"
          >
            {isLo ? "ຈັດການ Master Data" : "Master Data Management"}
          </h1>
          <p className="text-sm text-[#64748b] mt-0.5 ">
            {isLo
              ? "ຂໍ້ມູນຕົ້ນສະບັບລວມສູນ — ປະເພດແຮ່, ສ່ວຍ, ສູດ, ດ່ານ ແລະ ຂໍ້ມູນອ້າງອີງທີ່ໃຊ້ໃນທຸກໂມດູນ"
              : "Centralized master data — mineral types, fees, formulas, checkpoints, and reference data used across all modules"}
          </p>
        </div>
        <div className="flex items-center gap-1 mt-4 bg-white dark:bg-[#1a1d2e] rounded-xl p-1 border border-[#e2e8f0] dark:border-[#2d3348] overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                data-testid={`tab-${tab.key}`}
                onClick={() => {
                  setActiveTab(tab.key);
                  setCurrentPage(1);
                  setSearchQuery("");
                  setDeleteConfirm(null);
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap transition-all ${
                  isActive
                    ? "bg-[#4f46e5] text-white "
                    : "text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#252a3e]"
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${isActive ? "text-white" : "text-[#94a3b8] dark:text-[#64748b]"}`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="p-4 sm:p-6 lg:p-8 mb-[55px]">
        {/* Simple-CRUD tabs supply their own card chrome (heading +
            search + add button + table), so we render the table
            output directly. Legacy tabs (provinces, units, etc.)
            keep the outer card with shared toolbar. */}
        {[
          "activities",
          "currencies",
          "stations",
          "checkpoints",
          "countries",
          "mineralTypes",
          "transportTypes",
          // provinces + units are now DB-backed (AddressesMasterTab /
          // SimpleRefMasterTab) and ship their own card chrome.
          "provinces",
          "units",
        ].includes(activeTab) ? (
          renderActiveTable()
        ) : (
          <div className="bg-white dark:bg-[#16192a] rounded-xl border border-[#e2e8f0] dark:border-[#2a2d3e] ">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
              <div className="flex items-center gap-2 flex-1 flex-wrap">
                <h2 className="font-bold text-[#202020] dark:text-white text-base">
                  {getTabLabel()}
                </h2>
                <div className="relative flex-1 sm:w-[260px] sm:flex-none">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="ຄົ້ນຫາ..."
                    className="w-full h-9 pl-9 pr-4 rounded-lg border border-[#e2e8f0] dark:border-[#2a2d3e] bg-white dark:bg-[#0f111a] text-sm text-[#202020] dark:text-[#e2e8f0] placeholder:text-[#94a3b8] outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] transition-colors"
                    data-testid="input-search-master"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadTemplate}
                  className="h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2a2d3e] bg-white dark:bg-[#1a1d2e] text-sm font-medium text-[#64748b] dark:text-[#94a3b8] flex items-center gap-1.5 shrink-0 hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] transition-colors"
                  data-testid="button-download-csv"
                >
                  <DownloadIcon className="w-4 h-4" />
                  <span>{isLo ? "ດາວໂຫຼດ" : "Download"}</span>
                </button>
                <button
                  onClick={handleAdd}
                  className="h-9 px-4 rounded-lg text-white text-sm font-medium flex items-center gap-1.5 shrink-0 transition-opacity hover:opacity-90"
                  style={{
                    background:
                      "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
                  }}
                  data-testid="button-add-new"
                >
                  <PlusIcon className="w-4 h-4" />
                  ເພີ່ມໃໝ່
                </button>
              </div>
            </div>

            <div>{renderActiveTable()}</div>
          </div>
        )}

        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
              onClick={() => setShowModal(false)}
            />
            <div className="relative bg-white dark:bg-[#16192a] rounded-2xl border border-[#e2e8f0] dark:border-[#2a2d3e] w-full max-w-[500px] max-h-[85vh] overflow-y-auto animate-fade-up">
              <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                <h3 className="font-bold text-[#202020] dark:text-white text-lg">
                  {editingItem ? "ແກ້ໄຂຂໍ້ມູນ" : "ເພີ່ມຂໍ້ມູນໃໝ່"} -{" "}
                  {getTabLabel()}
                </h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1a1d2e] text-[#64748b] transition-colors"
                  data-testid="button-close-modal"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5">{renderModalForm()}</div>
            </div>
          </div>
        )}

        {importResult?.show && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
              onClick={() => setImportResult(null)}
            />
            <div className="relative bg-white dark:bg-[#16192a] rounded-2xl border border-[#e2e8f0] dark:border-[#2a2d3e] w-full max-w-[460px] overflow-hidden animate-fade-up">
              <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                <div className="flex items-center gap-2">
                  <FileSpreadsheetIcon className="w-5 h-5 text-[#4f46e5]" />
                  <h3 className="font-bold text-[#202020] dark:text-white text-lg">
                    ຜົນການ Import - {importResult.tab}
                  </h3>
                </div>
                <button
                  onClick={() => setImportResult(null)}
                  className="p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1a1d2e] text-[#64748b] transition-colors"
                  data-testid="button-close-import-result"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5">
                {importResult.success > 0 && (
                  <div className="flex items-center gap-3 p-3 bg-[#ecfdf5] dark:bg-[#064e3b] rounded-lg mb-3">
                    <CheckCircle2Icon className="w-5 h-5 text-[#059669] shrink-0" />
                    <p className="text-sm text-[#059669] dark:text-[#6ee7b7]">
                      Import ສຳເລັດ{" "}
                      <span className="font-bold">
                        {formatNumber(importResult.success)}
                      </span>{" "}
                      ລາຍການ
                    </p>
                  </div>
                )}
                {importResult.errors.length > 0 && (
                  <div className="p-3 bg-[#fef2f2] dark:bg-[#450a0a] rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertTriangleIcon className="w-4 h-4 text-[#dc2626] shrink-0" />
                      <p className="text-sm font-bold text-[#dc2626] dark:text-[#fca5a5]">
                        ຂໍ້ຜິດພາດ ({importResult.errors.length})
                      </p>
                    </div>
                    <div className="max-h-[200px] overflow-y-auto space-y-1">
                      {importResult.errors.map((err, i) => (
                        <p
                          key={i}
                          className="text-xs text-[#dc2626] dark:text-[#fca5a5]"
                        >
                          • {err}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
                {importResult.success === 0 &&
                  importResult.errors.length === 0 && (
                    <p className="text-sm text-[#64748b] text-center py-4">
                      ບໍ່ມີຂໍ້ມູນທີ່ Import ໄດ້
                    </p>
                  )}
                <button
                  onClick={() => setImportResult(null)}
                  className="w-full mt-4 h-10 rounded-lg text-white text-sm font-bold flex items-center justify-center"
                  style={{
                    background:
                      "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
                  }}
                  data-testid="button-close-import-result-ok"
                >
                  ຕົກລົງ
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const get = (name: string) => ((fd.get(name) as string) || "").trim();
    const nextId = (arr: { id: number }[]) =>
      Math.max(0, ...arr.map((x) => x.id)) + 1;

    if (activeTab === "minerals") {
      // Ensure baseUnit is included in allowedUnits — invariant the
      // declaration form relies on (you should always be able to declare
      // in the canonical unit).
      const allowedUnitsClean = Array.from(
        new Set(
          [...mineralAllowedUnits, mineralBaseUnitVal].filter(Boolean),
        ),
      );
      const record: MineralRecord = {
        id: editingItem?.id || nextId(minerals),
        nameLao: get("nameLao"),
        nameEn: get("nameEn"),
        code: get("code"),
        category: get("category"),
        // Top-level `unit` keeps existing API/Excel readers working —
        // mirror baseUnit so they can't drift.
        unit: mineralBaseUnitVal || get("unit"),
        marketPrice: get("marketPrice"),
        status: get("status") as "active" | "inactive",
        baseUnit: mineralBaseUnitVal,
        allowedUnits: allowedUnitsClean,
      };
      if (editingItem) {
        setMinerals((prev) =>
          prev.map((m) => (m.id === record.id ? record : m)),
        );
      } else {
        setMinerals((prev) => [...prev, record]);
      }
      // Push the unit + rate overrides into the shared localStorage
      // store keyed by lowercase English name so the calc form +
      // letter consume them without round-tripping through this page's
      // local state. nameEn is mapped to RESOURCE_MINERALS.value by
      // case-insensitive equality (e.g. "Gold" → "gold").
      const overrideValue = (record.nameEn || "").trim().toLowerCase();
      if (overrideValue) {
        upsertMineralOverride({
          value: overrideValue,
          baseUnit: record.baseUnit,
          allowedUnits: record.allowedUnits,
          unit: record.unit,
          // marketPrice in master-data is a free-form string; only
          // surface it if it parses to a positive rate-like number.
        });
      }
    } else if (activeTab === "provinces") {
      const record: ProvinceRecord = {
        id: editingItem?.id || nextId(provinces),
        nameLao: get("nameLao"),
        nameEn: get("nameEn"),
        code: get("code"),
        region: get("region"),
        districtCount: parseInt(get("districtCount")) || 0,
        status: get("status") as "active" | "inactive",
      };
      if (editingItem) {
        setProvinces((prev) =>
          prev.map((p) => (p.id === record.id ? record : p)),
        );
      } else {
        setProvinces((prev) => [...prev, record]);
      }
    } else if (activeTab === "rates") {
      const record: RateRecord = {
        id: editingItem?.id || nextId(rates),
        mineralType: get("mineralType"),
        ratePercent: parseFloat(get("ratePercent")) || 0,
        effectiveDate: get("effectiveDate"),
        expiryDate: get("expiryDate"),
        source: get("source"),
        status: get("status") as "active" | "expired",
        formula:
          get("formula") || "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%",
      };
      if (editingItem) {
        setRates((prev) => prev.map((r) => (r.id === record.id ? record : r)));
      } else {
        setRates((prev) => [...prev, record]);
      }
    } else {
      const record: UnitRecord = {
        id: editingItem?.id || nextId(units),
        nameLao: get("nameLao"),
        nameEn: get("nameEn"),
        abbreviation: get("abbreviation"),
        category: get("category"),
        conversionFactor: get("conversionFactor"),
        status: get("status") as "active" | "inactive",
      };
      if (editingItem) {
        setUnits((prev) => prev.map((u) => (u.id === record.id ? record : u)));
      } else {
        setUnits((prev) => [...prev, record]);
      }
    }
    setShowModal(false);
  }

  function renderModalForm() {
    if (activeTab === "minerals") {
      const item = editingItem as MineralRecord | null;
      return (
        <form onSubmit={handleFormSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={` ${labelCls}`}>{isLo ? "ຊື່ແຮ່ທາດ (ລາວ)" : "Mineral Name (Lao)"}</label>
              <input
                name="nameLao"
                defaultValue={item?.nameLao || ""}
                className={` ${inputCls}`}
                required
                data-testid="input-mineral-name-lao"
              />
            </div>
            <div>
              <label className={` ${labelCls}`}>Name (EN)</label>
              <input
                name="nameEn"
                defaultValue={item?.nameEn || ""}
                className={` ${inputCls}`}
                required
                data-testid="input-mineral-name-en"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={` ${labelCls}`}>Code</label>
              <input
                name="code"
                defaultValue={item?.code || ""}
                className={` ${inputCls}`}
                required
                data-testid="input-mineral-code"
              />
            </div>
            <div>
              <label className={` ${labelCls}`}>ໝວດໝູ່</label>
              <SearchableDropdown
                value={mineralCategoryVal}
                onChange={setMineralCategoryVal}
                name="category"
                options={[
                  { value: "ແກ້ວປະເສີດ ແລະ ຢົກ", label: "ແກ້ວປະເສີດ ແລະ ຢົກ" },
                  { value: "ເຄີ່ງແກ້ວປະເສີດ", label: "ເຄີ່ງແກ້ວປະເສີດ" },
                  { value: "ໂລຫະປະເສີດ", label: "ໂລຫະປະເສີດ" },
                  { value: "ໂລຫະພື້ນຖານ", label: "ໂລຫະພື້ນຖານ" },
                  {
                    value: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
                    label: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
                  },
                  { value: "ໂລຫະທີ່ມີໜ້ອຍ", label: "ໂລຫະທີ່ມີໜ້ອຍ" },
                  {
                    value: "ເກືອ ແລະ ແຮ່ທາດເຄມີ",
                    label: "ເກືອ ແລະ ແຮ່ທາດເຄມີ",
                  },
                  { value: "ແຮ່ທາດອຸດສາຫະກໍາ", label: "ແຮ່ທາດອຸດສາຫະກໍາ" },
                  { value: "ດິນ-ຫີນອຸດສາຫະກໍາ", label: "ດິນ-ຫີນອຸດສາຫະກໍາ" },
                  { value: "ຫີນປະດັບ", label: "ຫີນປະດັບ" },
                  { value: "ຖ່ານຫີນ", label: "ຖ່ານຫີນ" },
                  {
                    value: "ນໍ້າມັນ ແລະ ອາຍແກັດ",
                    label: "ນໍ້າມັນ ແລະ ອາຍແກັດ",
                  },
                  { value: "ແຮ່ທາດກໍ່ສ້າງ", label: "ແຮ່ທາດກໍ່ສ້າງ" },
                ]}
                data-testid="select-mineral-category"
              />
            </div>
            <div>
              <label className={` ${labelCls}`}>
                {isLo ? "ຫົວໜ່ວຍຫຼັກ (Base)" : "Base Unit"}
              </label>
              <SearchableDropdown
                value={mineralBaseUnitVal}
                onChange={(v) => {
                  setMineralBaseUnitVal(v);
                  // Auto-include base unit in allowed list — admins
                  // can never declare in a unit that isn't whitelisted,
                  // and the base unit is by definition whitelisted.
                  setMineralAllowedUnits((prev) =>
                    prev.includes(v) ? prev : [...prev, v],
                  );
                }}
                name="baseUnit"
                options={MINERAL_UNIT_OPTIONS}
                data-testid="select-mineral-base-unit"
              />
            </div>
          </div>
          {/* Allowed Units — multi-select chips. Companies declaring
              this mineral must pick one of these as the input unit;
              tax engine converts to baseUnit before applying market
              price (Round 3 work). */}
          <div>
            <label className={` ${labelCls}`}>
              {isLo
                ? "ຫົວໜ່ວຍທີ່ອະນຸຍາດ (Allowed Input Units)"
                : "Allowed Input Units"}
            </label>
            <div className="flex flex-wrap gap-2 p-2 rounded-lg border border-[#e2e8f0] dark:border-[#2a2d3e] bg-white dark:bg-[#0f111a] min-h-[44px]">
              {MINERAL_UNIT_OPTIONS.map((opt) => {
                const checked = mineralAllowedUnits.includes(opt.value);
                const isBase = mineralBaseUnitVal === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      // Base unit is locked-in — clicking it is a no-op
                      // because we want to guarantee declarations in the
                      // canonical unit are always possible.
                      if (isBase) return;
                      setMineralAllowedUnits((prev) =>
                        checked
                          ? prev.filter((u) => u !== opt.value)
                          : [...prev, opt.value],
                      );
                    }}
                    className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[11px] font-semibold border transition-colors ${
                      checked
                        ? isBase
                          ? "bg-[#4f46e5] text-white border-[#4f46e5] cursor-default"
                          : "bg-[#eef2ff] text-[#4f46e5] border-[#c7d2fe] hover:bg-[#e0e7ff]"
                        : "bg-white dark:bg-[#0f111a] text-[#64748b] border-[#e2e8f0] dark:border-[#2a2d3e] hover:border-[#4f46e5] hover:text-[#4f46e5]"
                    }`}
                    data-testid={`chip-allowed-unit-${opt.value}`}
                  >
                    {checked && (
                      <svg
                        className="w-3 h-3"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="3"
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    )}
                    {opt.label}
                    {isBase && (
                      <span className="ml-0.5 text-[8px] uppercase tracking-wide opacity-80">
                        base
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[10px] text-[#64748b] dark:text-[#94a3b8]">
              {isLo
                ? "ຄ່າ Base ຖືກບັງຄັບໃຫ້ຢູ່ໃນລາຍການ. ຫົວໜ່ວຍ ອື່ນ — ກົດ ເພື່ອອະນຸຍາດ ຫຼື ບໍ່ອະນຸຍາດ."
                : "Base unit is always selected. Click other units to allow / disallow."}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={` ${labelCls}`}>{isLo ? "ລາຄາຕະຫຼາດ (USD)" : "Market Price (USD)"}</label>
              <input
                name="marketPrice"
                defaultValue={item?.marketPrice || ""}
                className={` ${inputCls}`}
                data-testid="input-mineral-price"
              />
            </div>
            <div>
              <label className={` ${labelCls}`}>{isLo ? "ສະຖານະ" : "Status"}</label>
              <SearchableDropdown
                value={mineralStatusVal}
                onChange={setMineralStatusVal}
                name="status"
                options={[
                  { value: "active", label: "ໃຊ້ງານ" },
                  { value: "inactive", label: "ປິດໃຊ້ງານ" },
                ]}
                data-testid="select-mineral-status"
              />
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              className="flex-1 h-10 rounded-lg text-white text-sm font-bold flex items-center justify-center gap-1.5"
              style={{
                background:
                  "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
              }}
              data-testid="button-save-mineral"
            >
              <SaveIcon className="w-4 h-4" />
              ບັນທຶກ
            </button>
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="h-10 px-6 rounded-lg bg-[#f1f5f9] dark:bg-[#1a1d2e] text-sm font-medium text-[#334155] dark:text-[#94a3b8] hover:bg-[#e2e8f0] dark:hover:bg-[#2a2d3e] transition-colors"
              data-testid="button-cancel-modal"
            >
              ຍົກເລີກ
            </button>
          </div>
        </form>
      );
    }

    if (activeTab === "provinces") {
      const item = editingItem as ProvinceRecord | null;
      return (
        <form onSubmit={handleFormSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={` ${labelCls}`}>{isLo ? "ຊື່ແຂວງ (ລາວ)" : "Province Name (Lao)"}</label>
              <input
                name="nameLao"
                defaultValue={item?.nameLao || ""}
                className={` ${inputCls}`}
                required
                data-testid="input-province-name-lao"
              />
            </div>
            <div>
              <label className={` ${labelCls}`}>Name (EN)</label>
              <input
                name="nameEn"
                defaultValue={item?.nameEn || ""}
                className={` ${inputCls}`}
                required
                data-testid="input-province-name-en"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={` ${labelCls}`}>Code</label>
              <input
                name="code"
                defaultValue={item?.code || ""}
                className={` ${inputCls}`}
                required
                data-testid="input-province-code"
              />
            </div>
            <div>
              <label className={` ${labelCls}`}>{isLo ? "ພາກ" : "Region"}</label>
              <SearchableDropdown
                value={provinceRegionVal}
                onChange={setProvinceRegionVal}
                name="region"
                options={[
                  { value: "ພາກເໜືອ", label: "ພາກເໜືອ" },
                  { value: "ພາກກາງ", label: "ພາກກາງ" },
                  { value: "ພາກໃຕ້", label: "ພາກໃຕ້" },
                ]}
                data-testid="select-province-region"
              />
            </div>
            <div>
              <label className={` ${labelCls}`}>{isLo ? "ຈຳນວນເມືອງ" : "Number of Districts"}</label>
              <input
                name="districtCount"
                type="number"
                defaultValue={item?.districtCount || ""}
                className={` ${inputCls}`}
                data-testid="input-province-district-count"
              />
            </div>
          </div>
          <div>
            <label className={` ${labelCls}`}>ສະຖານະ</label>
            <SearchableDropdown
              value={provinceStatusVal}
              onChange={setProvinceStatusVal}
              name="status"
              options={[
                { value: "active", label: "ໃຊ້ງານ" },
                { value: "inactive", label: "ປິດໃຊ້ງານ" },
              ]}
              data-testid="select-province-status"
            />
          </div>
          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              className="flex-1 h-10 rounded-lg text-white text-sm font-bold flex items-center justify-center gap-1.5"
              style={{
                background:
                  "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
              }}
              data-testid="button-save-province"
            >
              <SaveIcon className="w-4 h-4" />
              ບັນທຶກ
            </button>
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="h-10 px-6 rounded-lg bg-[#f1f5f9] dark:bg-[#1a1d2e] text-sm font-medium text-[#334155] dark:text-[#94a3b8] hover:bg-[#e2e8f0] dark:hover:bg-[#2a2d3e] transition-colors"
            >
              ຍົກເລີກ
            </button>
          </div>
        </form>
      );
    }

    if (activeTab === "rates") {
      const item = editingItem as RateRecord | null;
      return (
        <form onSubmit={handleFormSubmit} className="flex flex-col gap-4">
          <div>
            <label className={` ${labelCls}`}>ປະເພດແຮ່ທາດ</label>
            <input
              name="mineralType"
              defaultValue={item?.mineralType || ""}
              className={` ${inputCls}`}
              required
              data-testid="input-rate-mineral"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={` ${labelCls}`}>{isLo ? "ອັດຕາ (%)" : "Rate (%)"}</label>
              <input
                name="ratePercent"
                type="number"
                step="0.1"
                defaultValue={item?.ratePercent || ""}
                className={` ${inputCls}`}
                required
                data-testid="input-rate-percent"
              />
            </div>
            <div>
              <label className={` ${labelCls}`}>{isLo ? "ວັນທີມີຜົນ" : "Effective Date"}</label>
              <input
                name="effectiveDate"
                type="date"
                defaultValue={item?.effectiveDate || ""}
                className={` ${inputCls}`}
                data-testid="input-rate-effective"
              />
            </div>
            <div>
              <label className={` ${labelCls}`}>{isLo ? "ວັນໝົດອາຍຸ" : "Expiry Date"}</label>
              <input
                name="expiryDate"
                type="date"
                defaultValue={item?.expiryDate || ""}
                className={` ${inputCls}`}
                data-testid="input-rate-expiry"
              />
            </div>
          </div>
          <div>
            <label className={` ${labelCls}`}>
              <span className="flex items-center gap-1.5">
                <CalculatorIcon className="w-3.5 h-3.5 text-[#7c3aed]" />
                ສູດຄິດໄລ່ຄ່າຊັບພະຍາກອນ
              </span>
            </label>
            <textarea
              name="formula"
              defaultValue={
                item?.formula || "ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%"
              }
              rows={2}
              className={` ${inputCls} resize-none`}
              placeholder="ເຊັ່ນ: ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ%"
              data-testid="input-rate-formula"
            />
            <div className="mt-1.5 p-2 bg-[#f5f3ff] dark:bg-[#2e1065] rounded-lg border border-[#e9e5ff] dark:border-[#3b0764]">
              <p className="text-[10px] text-[#7c3aed] dark:text-[#c4b5fd] leading-relaxed">
                ຕົວແປທີ່ໃຊ້ໄດ້:{" "}
                <span className="font-medium">
                  ຈຳນວນ, ລາຄາຕະຫຼາດ, ອັດຕາ%, ນ້ຳໜັກ, ຄວາມບໍລິສຸດ
                </span>
              </p>
              <p className="text-[10px] text-[#7c3aed] dark:text-[#c4b5fd] mt-0.5">
                ຕົວຢ່າງ: ຄ່າຊັບພະຍາກອນ = ຈຳນວນ × ລາຄາຕະຫຼາດ × ອັດຕາ% ×
                ຄວາມບໍລິສຸດ
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={` ${labelCls}`}>{isLo ? "ແຫຼ່ງຂໍ້ມູນ" : "Data Source"}</label>
              <input
                name="source"
                defaultValue={item?.source || ""}
                className={` ${inputCls}`}
                data-testid="input-rate-source"
              />
            </div>
            <div>
              <label className={` ${labelCls}`}>{isLo ? "ສະຖານະ" : "Status"}</label>
              <SearchableDropdown
                value={rateStatusVal}
                onChange={setRateStatusVal}
                name="status"
                options={[
                  { value: "active", label: "ໃຊ້ງານ" },
                  { value: "expired", label: "ໝົດອາຍຸ" },
                ]}
                data-testid="select-rate-status"
              />
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              className="flex-1 h-10 rounded-lg text-white text-sm font-bold flex items-center justify-center gap-1.5"
              style={{
                background:
                  "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
              }}
              data-testid="button-save-rate"
            >
              <SaveIcon className="w-4 h-4" />
              ບັນທຶກ
            </button>
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="h-10 px-6 rounded-lg bg-[#f1f5f9] dark:bg-[#1a1d2e] text-sm font-medium text-[#334155] dark:text-[#94a3b8] hover:bg-[#e2e8f0] dark:hover:bg-[#2a2d3e] transition-colors"
            >
              ຍົກເລີກ
            </button>
          </div>
        </form>
      );
    }

    const item = editingItem as UnitRecord | null;
    return (
      <form onSubmit={handleFormSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={` ${labelCls}`}>ຊື່ (ລາວ)</label>
            <input
              name="nameLao"
              defaultValue={item?.nameLao || ""}
              className={` ${inputCls}`}
              required
              data-testid="input-unit-name-lao"
            />
          </div>
          <div>
            <label className={` ${labelCls}`}>Name (EN)</label>
            <input
              name="nameEn"
              defaultValue={item?.nameEn || ""}
              className={` ${inputCls}`}
              required
              data-testid="input-unit-name-en"
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={` ${labelCls}`}>ຕົວຫຍໍ້</label>
            <input
              name="abbreviation"
              defaultValue={item?.abbreviation || ""}
              className={` ${inputCls}`}
              required
              data-testid="input-unit-abbreviation"
            />
          </div>
          <div>
            <label className={` ${labelCls}`}>ໝວດໝູ່</label>
            <SearchableDropdown
              value={unitCategoryVal}
              onChange={setUnitCategoryVal}
              name="category"
              options={[
                { value: "ນ້ຳໜັກ", label: "ນ້ຳໜັກ" },
                { value: "ປະລິມາດ", label: "ປະລິມາດ" },
                { value: "ເນື້ອທີ່", label: "ເນື້ອທີ່" },
              ]}
              data-testid="select-unit-category"
            />
          </div>
          <div>
            <label className={` ${labelCls}`}>ອັດຕາແປງ</label>
            <input
              name="conversionFactor"
              defaultValue={item?.conversionFactor || ""}
              className={` ${inputCls}`}
              data-testid="input-unit-conversion"
            />
          </div>
        </div>
        <div>
          <label className={` ${labelCls}`}>ສະຖານະ</label>
          <SearchableDropdown
            value={unitStatusVal}
            onChange={setUnitStatusVal}
            name="status"
            options={[
              { value: "active", label: "ໃຊ້ງານ" },
              { value: "inactive", label: "ປິດໃຊ້ງານ" },
            ]}
            data-testid="select-unit-status"
          />
        </div>
        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            className="flex-1 h-10 rounded-lg text-white text-sm font-bold flex items-center justify-center gap-1.5"
            style={{
              background:
                "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
            }}
            data-testid="button-save-unit"
          >
            <SaveIcon className="w-4 h-4" />
            ບັນທຶກ
          </button>
          <button
            type="button"
            onClick={() => setShowModal(false)}
            className="h-10 px-6 rounded-lg bg-[#f1f5f9] dark:bg-[#1a1d2e] text-sm font-medium text-[#334155] dark:text-[#94a3b8] hover:bg-[#e2e8f0] dark:hover:bg-[#2a2d3e] transition-colors"
          >
            ຍົກເລີກ
          </button>
        </div>
      </form>
    );
  }
};

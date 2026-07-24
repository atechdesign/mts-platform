import { useState, useEffect, useRef } from "react";
import { Button } from "@admin/components/ui/button";
import { Input } from "@admin/components/ui/input";
import { Label } from "@admin/components/ui/label";
import { Switch } from "@admin/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@admin/components/ui/select";
import { useToast } from "@admin/hooks/use-toast";
import { useLanguage } from "@admin/lib/useLanguage";
import {
  SettingsIcon,
  ImageIcon,
  TypeIcon,
  GlobeIcon,
  PaletteIcon,
  ShieldIcon,
  SaveIcon,
  UploadIcon,
  XIcon,
  RotateCcwIcon,
  BuildingIcon,
  MailIcon,
  PhoneIcon,
  MapPinIcon,
  CheckIcon,
  ChevronRightIcon,
} from "lucide-react";
import mtsLogoPath from "@admin/assets/mts-logo.png";

interface SystemSettings {
  systemNameLo: string;
  systemNameEn: string;
  organizationLo: string;
  organizationEn: string;
  logoBase64: string;
  contactEmail: string;
  contactPhone: string;
  addressLo: string;
  addressEn: string;
  defaultLanguage: "lo" | "en";
  primaryColor: string;
  sessionTimeout: number;
  maintenanceMode: boolean;
  footerTextLo: string;
  footerTextEn: string;
}

const DEFAULT_SETTINGS: SystemSettings = {
  systemNameLo: "ລະບົບຕິດຕາມແຮ່ທາດ",
  systemNameEn: "Mineral Tracking System",
  organizationLo: "ກະຊວງການເງິນ",
  organizationEn: "Ministry of Finance",
  logoBase64: "",
  contactEmail: "info@mof.gov.la",
  contactPhone: "+856 21 412 142",
  addressLo: "ຖະໜົນລ້ານຊ້າງ, ນະຄອນຫຼວງວຽງຈັນ",
  addressEn: "Lane Xang Avenue, Vientiane Capital",
  defaultLanguage: "lo",
  primaryColor: "#4f46e5",
  sessionTimeout: 30,
  maintenanceMode: false,
  footerTextLo: "© ກະຊວງການເງິນ",
  footerTextEn: "© Ministry of Finance",
};

// loadSettings now falls back to defaults; actual settings are loaded from the API
// via useEffect on component mount.
function loadSettings(): SystemSettings {
  return { ...DEFAULT_SETTINGS };
}

const LABELS = {
  pageTitle: { lo: "ຕັ້ງຄ່າລະບົບ", en: "System Settings" },
  pageDesc: {
    lo: "ຈັດການການຕັ້ງຄ່າທົ່ວໄປຂອງລະບົບ",
    en: "Manage general system configuration",
  },
  branding: { lo: "ແບຣນ ແລະ ໂລໂກ້", en: "Branding & Logo" },
  brandingDesc: {
    lo: "ປ່ຽນໂລໂກ້ ແລະ ຊື່ລະບົບ",
    en: "Change logo and system name",
  },
  systemNameLo: { lo: "ຊື່ລະບົບ (ລາວ)", en: "System Name (Lao)" },
  systemNameEn: { lo: "ຊື່ລະບົບ (ອັງກິດ)", en: "System Name (English)" },
  currentLogo: { lo: "ໂລໂກ້ປະຈຸບັນ", en: "Current Logo" },
  changeLogo: { lo: "ປ່ຽນໂລໂກ້", en: "Change Logo" },
  removeLogo: { lo: "ລຶບໂລໂກ້", en: "Remove Custom Logo" },
  logoHint: {
    lo: "ແນະນຳ: PNG ຫຼື JPG, ຂະໜາດບໍ່ເກີນ 2MB",
    en: "Recommended: PNG or JPG, max 2MB",
  },
  organization: { lo: "ຂໍ້ມູນອົງກອນ", en: "Organization Info" },
  orgDesc: {
    lo: "ຂໍ້ມູນພື້ນຖານຂອງອົງກອນ",
    en: "Basic organization information",
  },
  orgNameLo: { lo: "ຊື່ອົງກອນ (ລາວ)", en: "Organization Name (Lao)" },
  orgNameEn: { lo: "ຊື່ອົງກອນ (ອັງກິດ)", en: "Organization Name (English)" },
  contactEmail: { lo: "ອີເມລ", en: "Email" },
  contactPhone: { lo: "ເບີໂທ", en: "Phone" },
  addressLo: { lo: "ທີ່ຢູ່ (ລາວ)", en: "Address (Lao)" },
  addressEn: { lo: "ທີ່ຢູ່ (ອັງກິດ)", en: "Address (English)" },
  display: { lo: "ການສະແດງຜົນ", en: "Display & Appearance" },
  displayDesc: {
    lo: "ພາສາ ແລະ ສີຫຼັກຂອງລະບົບ",
    en: "Language and primary color",
  },
  defaultLang: { lo: "ພາສາເລີ່ມຕົ້ນ", en: "Default Language" },
  lao: { lo: "ລາວ", en: "Lao" },
  english: { lo: "ອັງກິດ", en: "English" },
  primaryColor: { lo: "ສີຫຼັກ", en: "Primary Color" },
  security: { lo: "ຄວາມປອດໄພ", en: "Security & Access" },
  securityDesc: {
    lo: "ການໝົດເວລາ ແລະ ໂໝດບຳລຸງຮັກສາ",
    en: "Session timeout and maintenance mode",
  },
  sessionTimeout: { lo: "ໝົດເວລາ (ນາທີ)", en: "Session Timeout (minutes)" },
  maintenanceMode: { lo: "ໂໝດບຳລຸງຮັກສາ", en: "Maintenance Mode" },
  maintenanceDesc: {
    lo: "ເມື່ອເປີດ, ເຂົ້າໄດ້ສະເພາະ Super Admin",
    en: "When enabled, only Super Admin can access",
  },
  footer: { lo: "ຂໍ້ຄວາມທ້າຍໜ້າ", en: "Footer Text" },
  footerDesc: {
    lo: "ຂໍ້ຄວາມລິຂະສິດທ້າຍ sidebar",
    en: "Copyright text at the bottom of sidebar",
  },
  footerLo: { lo: "ຂໍ້ຄວາມ (ລາວ)", en: "Footer Text (Lao)" },
  footerEn: { lo: "ຂໍ້ຄວາມ (ອັງກິດ)", en: "Footer Text (English)" },
  save: { lo: "ບັນທຶກ", en: "Save Changes" },
  reset: { lo: "ຣີເຊັດ", en: "Reset to Default" },
  saved: { lo: "ບັນທຶກສຳເລັດ", en: "Settings saved" },
  savedDesc: {
    lo: "ການຕັ້ງຄ່າໄດ້ຖືກອັບເດດແລ້ວ",
    en: "Configuration has been updated",
  },
  resetDone: { lo: "ຣີເຊັດສຳເລັດ", en: "Settings reset" },
  resetDesc: { lo: "ກັບຄືນສູ່ຄ່າເລີ່ມຕົ້ນ", en: "Reverted to default values" },
  errorTitle: { lo: "ໄຟລ໌ໃຫຍ່ເກີນໄປ", en: "File too large" },
  errorDesc: { lo: "ຂະໜາດສູງສຸດ 2MB", en: "Maximum size is 2MB" },
};

function t(entry: { lo: string; en: string }, lang: "lo" | "en") {
  return entry[lang] || entry.lo;
}

function SettingSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-gray-200 dark:border-[#2d3348] p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-9 h-9 rounded-lg bg-[#f0eeff] dark:bg-[#312e5f] flex items-center justify-center shrink-0">
          <Icon className="w-[18px] h-[18px] text-[#4f46e5]" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
            {title}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {description}
          </p>
        </div>
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

export function SystemSettingsPage() {
  const { language: lang } = useLanguage();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [settings, setSettings] = useState<SystemSettings>(loadSettings);
  const [hasChanges, setHasChanges] = useState(false);
  const [saving, setSaving] = useState(false);

  // Load settings from the DB on mount (localStorage no longer used)
  useEffect(() => {
    fetch("/api/system-config/system_settings", { credentials: "include" })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data && typeof data === "object") {
          setSettings({ ...DEFAULT_SETTINGS, ...data });
        }
      })
      .catch(() => { /* use defaults */ });
  }, []);

  const update = <K extends keyof SystemSettings>(
    key: K,
    value: SystemSettings[K],
  ) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  const applyLogoNow = (logoBase64: string) => {
    const updated = { ...settings, logoBase64 };
    setSettings(updated);
    setHasChanges(true);
    window.dispatchEvent(
      new CustomEvent("system-settings-changed", { detail: updated }),
    );
    fetch("/api/system-config/system_settings", { credentials: "include",
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    }).catch((err) => console.error("Failed to save settings", err));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: t(LABELS.errorTitle, lang),
        description: t(LABELS.errorDesc, lang),
        variant: "destructive",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      applyLogoNow(reader.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSave = () => {
    setSaving(true);
    fetch("/api/system-config/system_settings", { credentials: "include",
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    }).finally(() => {
      setHasChanges(false);
      setSaving(false);
      window.dispatchEvent(
        new CustomEvent("system-settings-changed", { detail: settings }),
      );
      toast({
        variant: "success",
        title: t(LABELS.saved, lang),
        description: t(LABELS.savedDesc, lang),
      });
    });
  };

  const handleReset = () => {
    setSettings({ ...DEFAULT_SETTINGS });
    setHasChanges(true);
    toast({
      variant: "success",
      title: t(LABELS.resetDone, lang),
      description: t(LABELS.resetDesc, lang),
    });
  };

  const logoSrc = settings.logoBase64 || mtsLogoPath;

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8faff]/95 dark:bg-[#0f111a]/95 flex flex-col gap-3 pb-3 px-4 sm:px-6 pt-[18px]">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">ໜ້າຫຼັກ</span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">{t(LABELS.pageTitle, lang)}</span>
        </nav>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1
              className="text-2xl font-bold text-[#1e293b] dark:text-white leading-tight"
              data-testid="text-page-title"
            >
              {t(LABELS.pageTitle, lang)}
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5">
              {t(LABELS.pageDesc, lang)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="gap-1.5 text-xs h-8"
              data-testid="button-reset"
            >
              <RotateCcwIcon className="w-3.5 h-3.5" />
              {t(LABELS.reset, lang)}
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={!hasChanges || saving}
              className="gap-1.5 text-xs h-8 bg-[#4f46e5] hover:bg-[#4338ca]"
              data-testid="button-save"
            >
              {saving ? (
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <SaveIcon className="w-3.5 h-3.5" />
              )}
              {saving ? "..." : t(LABELS.save, lang)}
            </Button>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-6 py-5 space-y-5">
        <div className="space-y-5">
          <SettingSection
            icon={ImageIcon}
            title={t(LABELS.branding, lang)}
            description={t(LABELS.brandingDesc, lang)}
          >
            <div className="flex items-start gap-6">
              <div className="flex flex-col items-center gap-2 shrink-0">
                <Label className="text-xs text-gray-500">
                  {t(LABELS.currentLogo, lang)}
                </Label>
                <div
                  className="w-24 h-24 rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center overflow-hidden bg-gray-50 dark:bg-[#12141f] relative group cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <img
                    src={logoSrc}
                    alt="Logo"
                    className="w-20 h-20 object-contain rounded-xl"
                    data-testid="img-current-logo"
                  />
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl">
                    <UploadIcon className="w-6 h-6 text-white" />
                  </div>
                </div>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={handleLogoUpload}
                  data-testid="input-logo-file"
                />
                <div className="flex gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-[11px] h-7 gap-1"
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="button-upload-logo"
                  >
                    <UploadIcon className="w-3 h-3" />
                    {t(LABELS.changeLogo, lang)}
                  </Button>
                  {settings.logoBase64 && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-[11px] h-7 gap-1 text-red-500 hover:text-red-600"
                      onClick={() => applyLogoNow("")}
                      data-testid="button-remove-logo"
                    >
                      <XIcon className="w-3 h-3" />
                    </Button>
                  )}
                </div>
                <p className="text-[10px] text-gray-400 text-center max-w-[120px]">
                  {t(LABELS.logoHint, lang)}
                </p>
              </div>
              <div className="flex-1 space-y-3 min-w-0">
                <div>
                  <Label className="text-xs text-gray-600 dark:text-gray-400">
                    {t(LABELS.systemNameLo, lang)}
                  </Label>
                  <Input
                    value={settings.systemNameLo}
                    onChange={(e) => update("systemNameLo", e.target.value)}
                    className="mt-1 text-sm"
                    placeholder="ລະບົບຕິດຕາມແຮ່ທາດ"
                    data-testid="input-system-name-lo"
                  />
                </div>
                <div>
                  <Label className="text-xs text-gray-600 dark:text-gray-400">
                    {t(LABELS.systemNameEn, lang)}
                  </Label>
                  <Input
                    value={settings.systemNameEn}
                    onChange={(e) => update("systemNameEn", e.target.value)}
                    className="mt-1 text-sm"
                    placeholder="Mineral Tracking System"
                    data-testid="input-system-name-en"
                  />
                </div>
              </div>
            </div>
          </SettingSection>

          <SettingSection
            icon={BuildingIcon}
            title={t(LABELS.organization, lang)}
            description={t(LABELS.orgDesc, lang)}
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-gray-600 dark:text-gray-400">
                  {t(LABELS.orgNameLo, lang)}
                </Label>
                <Input
                  value={settings.organizationLo}
                  onChange={(e) => update("organizationLo", e.target.value)}
                  className="mt-1 text-sm"
                  placeholder="ກະຊວງການເງິນ"
                  data-testid="input-org-name-lo"
                />
              </div>
              <div>
                <Label className="text-xs text-gray-600 dark:text-gray-400">
                  {t(LABELS.orgNameEn, lang)}
                </Label>
                <Input
                  value={settings.organizationEn}
                  onChange={(e) => update("organizationEn", e.target.value)}
                  className="mt-1 text-sm"
                  placeholder="Ministry of Finance"
                  data-testid="input-org-name-en"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1">
                  <MailIcon className="w-3 h-3" />{" "}
                  {t(LABELS.contactEmail, lang)}
                </Label>
                <Input
                  value={settings.contactEmail}
                  onChange={(e) => update("contactEmail", e.target.value)}
                  className="mt-1 text-sm"
                  placeholder="info@mof.gov.la"
                  data-testid="input-email"
                />
              </div>
              <div>
                <Label className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1">
                  <PhoneIcon className="w-3 h-3" />{" "}
                  {t(LABELS.contactPhone, lang)}
                </Label>
                <Input
                  value={settings.contactPhone}
                  onChange={(e) => update("contactPhone", e.target.value)}
                  className="mt-1 text-sm"
                  placeholder="+856 21 412 142"
                  data-testid="input-phone"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1">
                  <MapPinIcon className="w-3 h-3" /> {t(LABELS.addressLo, lang)}
                </Label>
                <Input
                  value={settings.addressLo}
                  onChange={(e) => update("addressLo", e.target.value)}
                  className="mt-1 text-sm"
                  placeholder="ຖະໜົນລ້ານຊ້າງ..."
                  data-testid="input-address-lo"
                />
              </div>
              <div>
                <Label className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1">
                  <MapPinIcon className="w-3 h-3" /> {t(LABELS.addressEn, lang)}
                </Label>
                <Input
                  value={settings.addressEn}
                  onChange={(e) => update("addressEn", e.target.value)}
                  className="mt-1 text-sm"
                  placeholder="Lane Xang Avenue..."
                  data-testid="input-address-en"
                />
              </div>
            </div>
          </SettingSection>

          <SettingSection
            icon={PaletteIcon}
            title={t(LABELS.display, lang)}
            description={t(LABELS.displayDesc, lang)}
          >
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1 mb-1.5">
                  <GlobeIcon className="w-3 h-3" />{" "}
                  {t(LABELS.defaultLang, lang)}
                </Label>
                <Select
                  value={settings.defaultLanguage}
                  onValueChange={(v) =>
                    update("defaultLanguage", v as "lo" | "en")
                  }
                >
                  <SelectTrigger
                    className="text-sm"
                    data-testid="select-language"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lo">{t(LABELS.lao, lang)}</SelectItem>
                    <SelectItem value="en">
                      {t(LABELS.english, lang)}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-gray-600 dark:text-gray-400 flex items-center gap-1 mb-1.5">
                  <PaletteIcon className="w-3 h-3" />{" "}
                  {t(LABELS.primaryColor, lang)}
                </Label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={settings.primaryColor}
                    onChange={(e) => update("primaryColor", e.target.value)}
                    className="w-9 h-9 rounded-lg border border-gray-200 dark:border-gray-600 cursor-pointer p-0.5"
                    data-testid="input-primary-color"
                  />
                  <Input
                    value={settings.primaryColor}
                    onChange={(e) => update("primaryColor", e.target.value)}
                    className="flex-1 text-sm font-mono"
                    maxLength={7}
                    placeholder="#4f46e5"
                    data-testid="input-primary-color-text"
                  />
                </div>
              </div>
            </div>
          </SettingSection>

          <SettingSection
            icon={ShieldIcon}
            title={t(LABELS.security, lang)}
            description={t(LABELS.securityDesc, lang)}
          >
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-gray-600 dark:text-gray-400 mb-1.5 block">
                  {t(LABELS.sessionTimeout, lang)}
                </Label>
                <Input
                  type="number"
                  min={5}
                  max={480}
                  value={settings.sessionTimeout}
                  onChange={(e) =>
                    update("sessionTimeout", parseInt(e.target.value) || 30)
                  }
                  className="text-sm"
                  data-testid="input-session-timeout"
                />
              </div>
              <div className="flex flex-col justify-center">
                <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-[#12141f] rounded-xl border border-gray-200 dark:border-[#2d3348]">
                  <div>
                    <Label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                      {t(LABELS.maintenanceMode, lang)}
                    </Label>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      {t(LABELS.maintenanceDesc, lang)}
                    </p>
                  </div>
                  <Switch
                    checked={settings.maintenanceMode}
                    onCheckedChange={(v) => update("maintenanceMode", v)}
                    data-testid="switch-maintenance"
                  />
                </div>
              </div>
            </div>
          </SettingSection>

          <SettingSection
            icon={TypeIcon}
            title={t(LABELS.footer, lang)}
            description={t(LABELS.footerDesc, lang)}
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs text-gray-600 dark:text-gray-400">
                  {t(LABELS.footerLo, lang)}
                </Label>
                <Input
                  value={settings.footerTextLo}
                  onChange={(e) => update("footerTextLo", e.target.value)}
                  className="mt-1 text-sm"
                  placeholder="© ກະຊວງການເງິນ"
                  data-testid="input-footer-lo"
                />
              </div>
              <div>
                <Label className="text-xs text-gray-600 dark:text-gray-400">
                  {t(LABELS.footerEn, lang)}
                </Label>
                <Input
                  value={settings.footerTextEn}
                  onChange={(e) => update("footerTextEn", e.target.value)}
                  className="mt-1 text-sm"
                  placeholder="© Ministry of Finance"
                  data-testid="input-footer-en"
                />
              </div>
            </div>
          </SettingSection>

          {hasChanges && (
            <div className="flex items-center justify-between p-4 bg-[#eef2ff] dark:bg-[#312e5f] rounded-xl border border-[#4f46e5]/20">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#4f46e5] animate-pulse" />
                <span className="text-sm text-[#4f46e5] font-medium">
                  {lang === "lo"
                    ? "ມີການປ່ຽນແປງທີ່ຍັງບໍ່ໄດ້ບັນທຶກ"
                    : "You have unsaved changes"}
                </span>
              </div>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={saving}
                className="gap-1.5 text-xs h-8 bg-[#4f46e5] hover:bg-[#4338ca]"
                data-testid="button-save-bottom"
              >
                <CheckIcon className="w-3.5 h-3.5" />
                {t(LABELS.save, lang)}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

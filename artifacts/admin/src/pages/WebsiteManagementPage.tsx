import { useEffect, useMemo, useState } from "react";
import {
  HomeIcon,
  PackageIcon,
  NewspaperIcon,
  PhoneIcon,
  SaveIcon,
  PlusIcon,
  Trash2Icon,
  RefreshCwIcon,
  ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { useTabParam } from "@/hooks/useTabParam";
import { cn } from "@/lib/utils";

// ════════════════════════════════════════════════════════════════════════════
// Website Management (CMS) — admin-only content management for the public
// landing page. Section-based forms, no code editing required.
//
// Tabs are deep-linked via ?tab=<slug>. Each form reads/writes via the
// existing portal-cms API:
//   GET  /api/admin/portal           → { data: { hero_title, ..., contact_* } }
//   PUT  /api/admin/portal           → upsert one { key, value } (admin-only)
//   GET  /api/admin/news             → list news articles
//   POST /api/admin/news             → create news article (admin-only)
//
// MVP scope (Phase 1): forms + save + list. Audit log / version history /
// rollback / live preview are intentionally deferred to Phase 2.
// ════════════════════════════════════════════════════════════════════════════

const TABS = ["hero", "services", "news", "contact"] as const;
type TabKey = (typeof TABS)[number];

interface PortalBlob {
  [key: string]: unknown;
}
interface NewsArticle {
  id: number;
  title?: string;
  titleEn?: string;
  excerpt?: string;
  body?: string;
  coverImage?: string;
  publish?: boolean;
  publishAt?: string | null;
}

const TAB_META: { key: TabKey; labelLo: string; labelEn: string; icon: React.ElementType }[] = [
  { key: "hero", labelLo: "ໜ້າຫຼັກ", labelEn: "Homepage", icon: HomeIcon },
  { key: "services", labelLo: "ບໍລິການຂອງພວກເຮົາ", labelEn: "Our Services", icon: PackageIcon },
  { key: "news", labelLo: "ຂ່າວສານ", labelEn: "News", icon: NewspaperIcon },
  { key: "contact", labelLo: "ຂໍ້ມູນຕິດຕໍ່", labelEn: "Contact Info", icon: PhoneIcon },
];

async function jsonGet(url: string): Promise<any> {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
async function putPortalKey(key: string, value: unknown): Promise<void> {
  const res = await fetch("/api/admin/portal", {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, value }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || `HTTP ${res.status}`);
}

// ── Field helper ─────────────────────────────────────────────────────────────
function Field({
  label,
  value,
  onChange,
  textarea,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  textarea?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-[#64748b] mb-1 block">
        {label}
      </label>
      {textarea ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full min-h-[80px] rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] px-3 py-2 text-sm outline-none focus:border-[#4f46e5]"
        />
      ) : (
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="h-10 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-sm"
        />
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Page
// ════════════════════════════════════════════════════════════════════════════
export function WebsiteManagementPage(): JSX.Element {
  const { language } = useLanguage();
  const lo = language === "lo";
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useTabParam(TABS);

  const [portal, setPortal] = useState<PortalBlob>({});
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const loadPortal = async () => {
    setLoading(true);
    try {
      const json = await jsonGet("/api/admin/portal");
      const data = json?.data ?? json ?? {};
      setPortal(data);
    } catch (e: any) {
      toast({
        title: lo ? "ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ" : "Failed to load",
        description: e?.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    loadPortal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const v = (k: string): string => String((portal as any)[k] ?? "");
  const set = (k: string, val: string) =>
    setPortal((p) => ({ ...p, [k]: val }));
  const saveKey = async (k: string) => {
    setSavingKey(k);
    try {
      await putPortalKey(k, (portal as any)[k] ?? "");
      toast({
        variant: "success",
        title: lo ? "ບັນທຶກສຳເລັດ" : "Saved",
        description: k,
      });
    } catch (e: any) {
      toast({
        variant: "destructive",
        title: lo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Save failed",
        description: e?.message,
      });
    } finally {
      setSavingKey(null);
    }
  };
  const saveMany = async (keys: string[]) => {
    setSavingKey("__many__");
    try {
      for (const k of keys) {
        await putPortalKey(k, (portal as any)[k] ?? "");
      }
      toast({
        variant: "success",
        title: lo ? "ບັນທຶກສຳເລັດ" : "Saved",
        description: `${keys.length} fields`,
      });
    } catch (e: any) {
      toast({
        variant: "destructive",
        title: lo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Save failed",
        description: e?.message,
      });
    } finally {
      setSavingKey(null);
    }
  };

  const SaveBtn = ({ keys }: { keys: string[] }) => (
    <Button
      onClick={() => saveMany(keys)}
      disabled={savingKey !== null}
      className="h-9 bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-lg px-4 text-sm font-semibold flex items-center gap-1.5"
    >
      <SaveIcon className="size-4" />
      {savingKey === "__many__" ? (lo ? "ກຳລັງບັນທຶກ..." : "Saving...") : lo ? "ບັນທຶກ" : "Save"}
    </Button>
  );

  const card = "bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5";
  const sectionTitle = "text-base font-bold text-[#1e293b] dark:text-white mb-4";

  return (
    <div className="min-h-full bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="px-6 py-6">
        {/* Header */}
        <div className="mb-5">
          <h1 className="text-2xl font-bold tracking-tight text-[#1e293b] dark:text-white">
            {lo ? "ການຈັດການເວັບໄຊທ໌" : "Website Management"}
          </h1>
          <p className="mt-1 text-sm text-[#64748b]">
            {lo
              ? "ຈັດການເນື້ອຫາໜ້າເວັບໄຊທ໌ສາທາລະນະ — ໜ້າຫຼັກ, ບໍລິການ, ຂ່າວສານ, ຂໍ້ມູນຕິດຕໍ່"
              : "Manage public landing-page content — Homepage, Services, News, Contact"}
          </p>
        </div>

        {/* Tab strip (admin segmented style) */}
        <div className="mb-5 flex items-center gap-1 self-start rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-1 w-fit">
          {TAB_META.map((t) => {
            const Icon = t.icon;
            const on = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium transition-all",
                  on
                    ? "bg-[#4f46e5] text-white shadow-sm"
                    : "text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:text-[#1e293b] dark:text-white",
                )}
              >
                <Icon className="size-4" />
                {lo ? t.labelLo : t.labelEn}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-10 text-center text-sm text-[#94a3b8]">
            {lo ? "ກຳລັງໂຫຼດ..." : "Loading..."}
          </div>
        ) : (
          <>
            {/* ── Hero / Homepage tab ── */}
            {activeTab === "hero" && (
              <div className={card}>
                <div className="flex items-center justify-between mb-4">
                  <h2 className={sectionTitle}>
                    {lo ? "ສ່ວນ Hero ໜ້າຫຼັກ" : "Homepage Hero Section"}
                  </h2>
                  <SaveBtn keys={["hero_title_lo", "hero_title_en", "hero_subtitle_lo", "hero_subtitle_en", "hero_image"]} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field
                    label={lo ? "ຫົວຂໍ້ຫຼັກ (ລາວ)" : "Title (Lao)"}
                    value={v("hero_title_lo")}
                    onChange={(x) => set("hero_title_lo", x)}
                    placeholder="ລະບົບຄຸ້ມຄອງການຂຸດຄົ້ນແຮ່ທາດ"
                  />
                  <Field
                    label={lo ? "ຫົວຂໍ້ຫຼັກ (ອັງກິດ)" : "Title (English)"}
                    value={v("hero_title_en")}
                    onChange={(x) => set("hero_title_en", x)}
                    placeholder="Mineral Tracking System"
                  />
                  <div className="sm:col-span-2">
                    <Field
                      label={lo ? "ຄຳອະທິບາຍ (ລາວ)" : "Description (Lao)"}
                      value={v("hero_subtitle_lo")}
                      onChange={(x) => set("hero_subtitle_lo", x)}
                      textarea
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Field
                      label={lo ? "ຄຳອະທິບາຍ (ອັງກິດ)" : "Description (English)"}
                      value={v("hero_subtitle_en")}
                      onChange={(x) => set("hero_subtitle_en", x)}
                      textarea
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Field
                      label={lo ? "URL ຮູບພື້ນຫຼັງ" : "Background Image URL"}
                      value={v("hero_image")}
                      onChange={(x) => set("hero_image", x)}
                      placeholder="https://..."
                    />
                    <p className="mt-1.5 text-[11px] text-[#94a3b8] flex items-center gap-1">
                      <ImageIcon className="size-3" />
                      {lo
                        ? "ໃສ່ URL ຮູບໂດຍກົງ — ການອັບໂຫຼດໄຟລ໌ຈະຮອງຮັບໃນເຟສຕໍ່ໄປ"
                        : "Paste a direct image URL — file upload coming in a later phase"}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ── Services tab ── */}
            {activeTab === "services" && (
              <div className={card}>
                <div className="flex items-center justify-between mb-4">
                  <h2 className={sectionTitle}>
                    {lo ? "ບໍລິການ 5 ລາຍການ" : "Service Cards (5 items)"}
                  </h2>
                  <SaveBtn
                    keys={Array.from({ length: 5 }, (_, i) => [
                      `service_${i + 1}_title_lo`,
                      `service_${i + 1}_title_en`,
                      `service_${i + 1}_desc_lo`,
                      `service_${i + 1}_desc_en`,
                    ]).flat()}
                  />
                </div>
                <div className="space-y-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-[#f1f5f9] bg-[#fafbff] p-4"
                    >
                      <div className="mb-3 text-xs font-bold text-[#4f46e5]">
                        {lo ? `ບໍລິການ #${i}` : `Service #${i}`}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Field
                          label={lo ? "ຊື່ (ລາວ)" : "Title (Lao)"}
                          value={v(`service_${i}_title_lo`)}
                          onChange={(x) => set(`service_${i}_title_lo`, x)}
                        />
                        <Field
                          label={lo ? "ຊື່ (ອັງກິດ)" : "Title (English)"}
                          value={v(`service_${i}_title_en`)}
                          onChange={(x) => set(`service_${i}_title_en`, x)}
                        />
                        <div className="sm:col-span-2">
                          <Field
                            label={lo ? "ຄຳອະທິບາຍ (ລາວ)" : "Description (Lao)"}
                            value={v(`service_${i}_desc_lo`)}
                            onChange={(x) => set(`service_${i}_desc_lo`, x)}
                            textarea
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <Field
                            label={lo ? "ຄຳອະທິບາຍ (ອັງກິດ)" : "Description (English)"}
                            value={v(`service_${i}_desc_en`)}
                            onChange={(x) => set(`service_${i}_desc_en`, x)}
                            textarea
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── News tab ── */}
            {activeTab === "news" && <NewsTab lo={lo} />}

            {/* ── Contact tab ── */}
            {activeTab === "contact" && (
              <div className={card}>
                <div className="flex items-center justify-between mb-4">
                  <h2 className={sectionTitle}>
                    {lo ? "ຂໍ້ມູນຕິດຕໍ່" : "Contact Information"}
                  </h2>
                  <SaveBtn
                    keys={[
                      "contact_phone",
                      "contact_email",
                      "contact_address",
                      "contact_hours",
                      "contact_facebook",
                      "contact_twitter",
                      "contact_linkedin",
                    ]}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field
                    label={lo ? "ເບີໂທ" : "Phone"}
                    value={v("contact_phone")}
                    onChange={(x) => set("contact_phone", x)}
                    placeholder="(856) 21 412 001"
                  />
                  <Field
                    label={lo ? "ອີເມວ" : "Email"}
                    value={v("contact_email")}
                    onChange={(x) => set("contact_email", x)}
                    placeholder="info@mts.com"
                  />
                  <div className="sm:col-span-2">
                    <Field
                      label={lo ? "ທີ່ຢູ່" : "Address"}
                      value={v("contact_address")}
                      onChange={(x) => set("contact_address", x)}
                      textarea
                      placeholder="123 Setthathirath Road, Vientiane Capital, Lao PDR"
                    />
                  </div>
                  <Field
                    label={lo ? "ເວລາທຳການ" : "Office Hours"}
                    value={v("contact_hours")}
                    onChange={(x) => set("contact_hours", x)}
                    placeholder="ຈັນ - ສຸກ : 08:30 AM - 5:00 PM"
                  />
                  <div />
                  <Field
                    label="Facebook URL"
                    value={v("contact_facebook")}
                    onChange={(x) => set("contact_facebook", x)}
                    placeholder="https://facebook.com/..."
                  />
                  <Field
                    label="X (Twitter) URL"
                    value={v("contact_twitter")}
                    onChange={(x) => set("contact_twitter", x)}
                    placeholder="https://x.com/..."
                  />
                  <Field
                    label="LinkedIn URL"
                    value={v("contact_linkedin")}
                    onChange={(x) => set("contact_linkedin", x)}
                    placeholder="https://linkedin.com/company/..."
                  />
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default WebsiteManagementPage;

// ════════════════════════════════════════════════════════════════════════════
// News tab — list + create. Edit/delete deferred to Phase 2 (endpoints exist
// but UI surface is intentionally minimal for the MVP).
// ════════════════════════════════════════════════════════════════════════════
function NewsTab({ lo }: { lo: boolean }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");

  const reload = async () => {
    setLoading(true);
    try {
      const json = await jsonGet("/api/admin/news");
      const data = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
      setRows(data);
    } catch (e: any) {
      toast({
        title: lo ? "ໂຫຼດຂ່າວສານບໍ່ສຳເລັດ" : "Failed to load news",
        description: e?.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createNews = async () => {
    if (!draftTitle.trim()) {
      toast({ title: lo ? "ກະລຸນາໃສ່ຫົວຂໍ້" : "Please enter a title", variant: "destructive" });
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/admin/news", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draftTitle,
          body: draftBody,
          publish: false,
        }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || `HTTP ${res.status}`);
      setDraftTitle("");
      setDraftBody("");
      toast({ variant: "success", title: lo ? "ສ້າງຂ່າວສຳເລັດ — ສະຖານະ: ຮ່າງ" : "News article created — status: draft" });
      reload();
    } catch (e: any) {
      toast({ title: lo ? "ສ້າງຂ່າວບໍ່ສຳເລັດ" : "Create failed", description: e?.message, variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  const sorted = useMemo(
    () =>
      [...rows].sort(
        (a, b) =>
          (b.publishAt ? new Date(b.publishAt).getTime() : 0) -
          (a.publishAt ? new Date(a.publishAt).getTime() : 0),
      ),
    [rows],
  );

  return (
    <div className="space-y-4">
      {/* Create */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
            {lo ? "ສ້າງຂ່າວສານໃໝ່" : "Create News Article"}
          </h2>
          <Button
            onClick={createNews}
            disabled={creating}
            className="h-9 bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-lg px-4 text-sm font-semibold flex items-center gap-1.5"
          >
            <PlusIcon className="size-4" />
            {creating ? (lo ? "ກຳລັງສ້າງ..." : "Creating...") : lo ? "ສ້າງ (ຮ່າງ)" : "Create (Draft)"}
          </Button>
        </div>
        <div className="space-y-3">
          <Field
            label={lo ? "ຫົວຂໍ້" : "Title"}
            value={draftTitle}
            onChange={setDraftTitle}
          />
          <Field
            label={lo ? "ເນື້ອຫາ" : "Body"}
            value={draftBody}
            onChange={setDraftBody}
            textarea
          />
        </div>
      </div>

      {/* List */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#f1f5f9] p-4">
          <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
            {lo ? "ລາຍການຂ່າວສານ" : "News Articles"} ({sorted.length})
          </h2>
          <button
            onClick={reload}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] px-3 text-sm text-[#475569] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
          >
            <RefreshCwIcon className={cn("size-4", loading && "animate-spin")} />
            {lo ? "ໂຫຼດໃໝ່" : "Reload"}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]">
                <th className="px-4 py-2.5 text-left text-xs font-medium text-[#64748b]">#</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-[#64748b]">{lo ? "ຫົວຂໍ້" : "Title"}</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-[#64748b]">{lo ? "ສະຖານະ" : "Status"}</th>
                <th className="px-4 py-2.5 text-left text-xs font-medium text-[#64748b]">{lo ? "ວັນທີເຜີຍແຜ່" : "Publish At"}</th>
                <th className="px-4 py-2.5 text-center text-xs font-medium text-[#64748b]" style={{ width: 80 }}>
                  {lo ? "ຈັດການ" : "Actions"}
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-sm text-[#94a3b8]">
                    {lo ? "ຍັງບໍ່ມີຂ່າວສານ" : "No news articles yet"}
                  </td>
                </tr>
              )}
              {sorted.map((a, idx) => (
                <tr key={a.id} className="border-b border-[#f1f5f9] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]">
                  <td className="px-4 py-3 text-xs text-[#94a3b8]">{idx + 1}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#1e293b] dark:text-white">{a.title || "—"}</div>
                    {a.excerpt && (
                      <div className="text-[11px] text-[#94a3b8] truncate max-w-[420px]">{a.excerpt}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {a.publish ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        {lo ? "ເຜີຍແຜ່" : "Published"}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                        {lo ? "ຮ່າງ" : "Draft"}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#475569]">
                    {a.publishAt ? new Date(a.publishAt).toISOString().slice(0, 10) : "—"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      disabled
                      title={lo ? "ແກ້ໄຂ/ລຶບຈະຮອງຮັບໃນເຟສຕໍ່ໄປ" : "Edit/Delete coming in Phase 2"}
                      className="inline-flex size-8 items-center justify-center rounded-lg text-[#cbd5e1] cursor-not-allowed"
                    >
                      <Trash2Icon className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

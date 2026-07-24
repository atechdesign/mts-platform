// Cloned from the Public-Works platform's document-templates module
// (artifacts/public-works/web/src/pages/DocumentTemplates.tsx) — design and
// layout kept 1:1. Only the adapter layer changed to fit MTS conventions:
//   - useLang()/t(lo,en)      → useLanguage() + a local t(lo,en) helper
//   - useTheme() (ThemeContext) → useTheme() from @/lib/useTheme (same shape)
//   - api.get/post/put/del    → apiRequest() from @/lib/queryClient
//   - MODULE_OPTIONS          → imported from ApprovalWorkflowPage (MTS's own
//                                approval-workflow module vocabulary)
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  FileText,
  Plus,
  Edit,
  Trash2,
  ArrowLeft,
  FileCode,
  Save,
  Check,
  ChevronRight,
  Eye,
  FilePlus2,
  FileMinus2,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { useTheme } from "@/lib/useTheme";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { MODULE_OPTIONS } from "./ApprovalWorkflowPage";
import GrapesEditor, { countPageSheets, type GrapesEditorHandle } from "./GrapesEditor";
import CustomSelect, { type SelectOption } from "@/components/CustomSelect";

const PW = "#4f46e5";

// Thin wrapper around apiRequest matching the shape the cloned page expects
// (api.get<T>/post<T>/put<T>/del).
const api = {
  get: async <T,>(path: string): Promise<T> => {
    const res = await apiRequest("GET", `/api${path}`);
    return res.json();
  },
  post: async <T,>(path: string, body: unknown): Promise<T> => {
    const res = await apiRequest("POST", `/api${path}`, body);
    return res.json();
  },
  put: async <T,>(path: string, body: unknown): Promise<T> => {
    const res = await apiRequest("PUT", `/api${path}`, body);
    return res.json();
  },
  del: async <T,>(path: string): Promise<T> => {
    const res = await apiRequest("DELETE", `/api${path}`);
    return res.json();
  },
};

// Pill switch — indigo track + white knob with a check when ON.
function Switch({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  const W = 44, H = 24, K = H - 6;
  return (
    <button type="button" onClick={onChange}
      className="relative inline-flex items-center rounded-full transition-colors shrink-0"
      style={{ width: W, height: H, background: checked ? PW : "#cbd5e1", boxShadow: checked ? `0 0 0 3px rgba(79,70,229,0.133)` : "none" }}>
      <span className="absolute rounded-full bg-white dark:bg-[#1a1d2e] flex items-center justify-center transition-all duration-200"
        style={{ width: K, height: K, top: 3, left: checked ? W - K - 3 : 3, boxShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>
        {checked && <Check size={10} strokeWidth={3} style={{ color: PW }} />}
      </span>
    </button>
  );
}

interface DocumentTemplate {
  id: string;
  templateName: string;
  moduleType: string;
  filePathOrHtml: string;
  paperSize: string;
  orientation: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const AVAILABLE_TOKENS = [
  "{{applicant_name}}",
  "{{company_name}}",
  "{{tin}}",
  "{{ref_no}}",
  "{{mineral_type}}",
  "{{quantity}}",
  "{{location}}",
  "{{issue_date}}",
  "{{organization_name}}",
];

const PAPER_SIZES = ["A4", "A3", "B5", "Legal", "Letter"] as const;

// portrait W×H in millimetres
const PAPER_MM: Record<string, { w: number; h: number }> = {
  A4: { w: 210, h: 297 },
  A3: { w: 297, h: 420 },
  B5: { w: 176, h: 250 },
  Legal: { w: 216, h: 356 },
  Letter: { w: 216, h: 279 },
};

function moduleLabel(value: string, lang: "lo" | "en") {
  const m = MODULE_OPTIONS.find((o) => o.value === value);
  if (!m) return value;
  return lang === "lo" ? m.labelLo : m.labelEn;
}

const MM_TO_PX = 96 / 25.4;

// Live preview of a saved template (its `<style>…</style>html`) on a real-sized
// white page, scaled to fit the pane — rendered inside an isolated iframe.
function TemplatePreview({ tpl, isDark }: { tpl: DocumentTemplate; isDark: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  const base = PAPER_MM[tpl.paperSize] || PAPER_MM.A4;
  const land = tpl.orientation === "landscape";
  const pw = (land ? base.h : base.w) * MM_TO_PX;
  const ph = (land ? base.w : base.h) * MM_TO_PX;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const avail = el.clientWidth - 48; // horizontal padding
      setScale(Math.min(1, avail / pw));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pw]);

  const srcDoc =
    `<!DOCTYPE html><html><head><meta charset="utf-8">` +
    `<style>@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Lao:wght@400;500;600;700&display=swap');` +
    `html,body{margin:0}body{font-family:'Noto Sans Lao',sans-serif}</style></head>` +
    `<body>${tpl.filePathOrHtml || ""}</body></html>`;

  return (
    <div
      ref={wrapRef}
      className="flex-1 min-h-0 overflow-auto flex justify-center p-6"
      style={{ background: isDark ? "#0d1117" : "#e9edf5" }}
    >
      <div style={{ width: pw * scale, height: ph * scale, flexShrink: 0 }}>
        <iframe
          title="template-preview"
          srcDoc={srcDoc}
          style={{
            width: pw,
            height: ph,
            border: "none",
            background: "#fff",
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            boxShadow: "0 2px 24px rgba(0,0,0,0.18)",
            borderRadius: 2,
          }}
        />
      </div>
    </div>
  );
}

export default function DocumentTemplatesPage() {
  const { language } = useLanguage();
  const lang = language as "lo" | "en";
  const isLo = lang === "lo";
  const t = (lo: string, en: string) => (isLo ? lo : en);
  const { isDark } = useTheme();
  const { toast } = useToast();

  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [delTarget, setDelTarget] = useState<DocumentTemplate | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // keep a valid selection as templates load / change
  useEffect(() => {
    if (templates.length === 0) { setSelectedId(null); return; }
    setSelectedId((cur) => (cur && templates.some((x) => x.id === cur) ? cur : templates[0].id));
  }, [templates]);
  const selected = templates.find((x) => x.id === selectedId) ?? null;

  // editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<DocumentTemplate | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [moduleType, setModuleType] = useState(MODULE_OPTIONS[0].value);
  const [isActive, setIsActive] = useState(true);
  const [paperSize, setPaperSize] = useState<string>("A4");
  const [orientation, setOrientation] = useState<string>("portrait");
  const [saving, setSaving] = useState(false);
  const [pageCount, setPageCount] = useState(1);

  const initialHtmlRef = useRef<string>("");
  const grapesRef = useRef<GrapesEditorHandle>(null);

  const card = isDark ? "bg-[#1a1d2e] border-[#2d3348]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]";
  const textMain = isDark ? "text-white" : "text-[#0f172a] dark:text-white";
  const textSub = isDark ? "text-[#94a3b8]" : "text-[#64748b]";

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ data: DocumentTemplate[] }>("/document-templates");
      setTemplates(res.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ", "Failed to load templates"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setTemplateName("");
    setModuleType(MODULE_OPTIONS[0].value);
    setIsActive(true);
    setPaperSize("A4");
    setOrientation("portrait");
    initialHtmlRef.current = "";
    setPageCount(1);
    setError(null);
    setEditorOpen(true);
  };

  const openEdit = (tpl: DocumentTemplate) => {
    setEditing(tpl);
    setTemplateName(tpl.templateName);
    setModuleType(tpl.moduleType);
    setIsActive(tpl.isActive);
    setPaperSize(PAPER_MM[tpl.paperSize] ? tpl.paperSize : "A4");
    setOrientation(tpl.orientation === "landscape" ? "landscape" : "portrait");
    initialHtmlRef.current = tpl.filePathOrHtml ?? "";
    setPageCount(countPageSheets(tpl.filePathOrHtml ?? ""));
    setError(null);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditing(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const html = grapesRef.current?.getHtml() ?? "";
      const css = grapesRef.current?.getCss() ?? "";
      const filePathOrHtml = "<style>" + css + "</style>" + html;
      const body = {
        templateName,
        moduleType,
        filePathOrHtml,
        paperSize,
        orientation,
        isActive,
      };
      if (editing) {
        await api.put<{ data: DocumentTemplate }>(`/document-templates/${editing.id}`, body);
      } else {
        await api.post<{ data: DocumentTemplate }>("/document-templates", body);
      }
      toast({
        variant: "success",
        title: editing
          ? t("ອັບເດດເທັມເພຼດສຳເລັດ", "Template updated")
          : t("ສ້າງເທັມເພຼດສຳເລັດ", "Template created"),
      });
      closeEditor();
      await load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : t("ບັນທຶກບໍ່ສຳເລັດ", "Failed to save");
      setError(msg);
      toast({ variant: "destructive", title: t("ບັນທຶກບໍ່ສຳເລັດ", "Failed to save"), description: msg });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!delTarget) return;
    setDeleting(true);
    try {
      await api.del(`/document-templates/${delTarget.id}`);
      toast({ variant: "success", title: t("ລຶບເທັມເພຼດແລ້ວ", "Template deleted") });
      setDelTarget(null);
      await load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : t("ລຶບບໍ່ສຳເລັດ", "Failed to delete");
      setError(msg);
      toast({ variant: "destructive", title: t("ລຶບບໍ່ສຳເລັດ", "Failed to delete"), description: msg });
    } finally {
      setDeleting(false);
    }
  };

  // ---- toolbar UI helpers ----
  const divider = `w-px h-6 mx-1 ${isDark ? "bg-[#2d3348]" : "bg-[#e2e8f0]"}`;
  const topInput = `rounded-lg px-3 h-9 text-sm border outline-none transition-colors ${
    isDark
      ? "bg-[#1a1d2e] border-[#2d3348] text-white placeholder-[#484f58] focus:border-[#4f46e5]"
      : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#0f172a] dark:text-white placeholder-[#94a3b8] focus:border-[#4f46e5]"
  }`;

  // ============================ FULL-SCREEN EDITOR ============================
  if (editorOpen) {
    return (
      <div className={`pt-[64px] h-screen flex flex-col ${isDark ? "bg-[#0f111a]" : "bg-[#f8fafc] dark:bg-[#0f111a]"}`}>
        {/* (a) Top toolbar — back + breadcrumb/title left, Save right */}
        <div className={`shrink-0 border-b ${isDark ? "bg-[#0f111a] border-[#2d3348]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]"}`}>
          {/* Row 1: back · breadcrumb/title · save */}
          <div className="flex items-center justify-between gap-4 px-5 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <button type="button" onClick={closeEditor}
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${isDark ? "border-[#2d3348] text-[#94a3b8] hover:bg-[#1c2128]" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] hover:bg-[#f8faff]"}`}>
                <ArrowLeft size={16} />
              </button>
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0" style={{ background: isDark ? "rgba(79,70,229,0.133)" : "#dbeafe" }}>
                <FileCode size={20} style={{ color: PW }} />
              </div>
              <div className="min-w-0">
                <div className={`flex items-center gap-1.5 text-[11px] ${textSub}`}>
                  <span className="cursor-pointer hover:underline" onClick={closeEditor}>{t("ຈັດການເທັມເພຼດເອກະສານ", "Document Templates")}</span>
                  <span>›</span>
                  <span className="font-medium" style={{ color: PW }}>{editing ? t("ແກ້ໄຂ", "Edit") : t("ສ້າງໃໝ່", "New")}</span>
                </div>
                <h1 className={`text-lg font-bold truncate ${textMain}`}>{templateName.trim() || t("ເທັມເພຼດເອກະສານ", "Document Template")}</h1>
              </div>
              {/* Status toggle — top-left */}
              <div className={`flex items-center gap-2 pl-3 ml-1 border-l shrink-0 ${isDark ? "border-[#2d3348]" : "border-[#e2e8f0] dark:border-[#2d3348]"}`}>
                <Switch checked={isActive} onChange={() => setIsActive((v) => !v)} />
                <span className={`text-xs font-semibold ${isActive ? "" : textSub}`} style={isActive ? { color: PW } : {}}>
                  {isActive ? t("ເປີດໃຊ້", "Active") : t("ປິດໃຊ້", "Inactive")}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={closeEditor}
                className={`flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold border transition-colors ${isDark ? "border-[#2d3348] text-[#94a3b8] hover:bg-[#1c2128]" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] hover:bg-[#f8faff]"}`}>
                {t("ຍົກເລີກ", "Cancel")}
              </button>
              <button type="button" onClick={handleSave} disabled={saving || !templateName.trim()}
                className="flex items-center gap-1.5 h-9 px-5 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50" style={{ background: PW }}>
                <Save size={13} />{saving ? t("ກຳລັງບັນທຶກ...", "Saving...") : t("ບັນທຶກ", "Save")}
              </button>
            </div>
          </div>

          {/* Row 2: document settings (name · module · active · paper size · orientation) */}
          <div className={`flex items-center gap-3 px-5 py-2.5 border-t flex-wrap ${isDark ? "border-[#2d3348] bg-[#0f111a]" : "border-[#f1f5f9] bg-[#f8fafc] dark:bg-[#0f111a]"}`}>
            <input
              className={`${topInput} flex-1 min-w-[180px] max-w-xs`}
              placeholder={t("ຊື່ເທັມເພຼດ", "Template Name")}
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
            />
            <div className="w-52">
              <CustomSelect
                value={moduleType}
                onChange={setModuleType}
                options={MODULE_OPTIONS.map((m): SelectOption => ({ value: m.value, label: isLo ? m.labelLo : m.labelEn }))}
              />
            </div>
            <div className={divider} />
            <div className="flex items-center gap-1.5">
              <span className={`text-xs font-semibold ${textSub}`}>{t("ຂະໜາດໜ້າກະດາດ", "Paper Size")}</span>
              <div className="w-28">
                <CustomSelect
                  value={paperSize}
                  onChange={setPaperSize}
                  options={PAPER_SIZES.map((p): SelectOption => ({ value: p, label: p }))}
                />
              </div>
            </div>
            <div className={`flex items-center rounded-lg p-0.5 ${isDark ? "bg-[#1c2128]" : "bg-[#f1f5f9]"}`}>
              {[
                { key: "portrait", label: t("ແນວຕັ້ງ", "Portrait") },
                { key: "landscape", label: t("ແນວນອນ", "Landscape") },
              ].map((o) => (
                <button key={o.key} type="button" onClick={() => setOrientation(o.key)}
                  className={`px-2.5 h-8 rounded-md text-xs font-semibold transition-colors ${orientation === o.key ? "text-white" : isDark ? "text-[#94a3b8]" : "text-[#64748b]"}`}
                  style={orientation === o.key ? { background: PW } : {}}>
                  {o.label}
                </button>
              ))}
            </div>

            {/* ── Page management ── */}
            <div className={divider} />
            <div className="flex items-center gap-2 shrink-0">
              <span className={`text-xs font-semibold ${textSub}`}>
                {t("ໜ້າ", "Pages")}:
              </span>
              {/* page counter pill */}
              <span
                className="inline-flex items-center justify-center min-w-[32px] h-7 px-2 rounded-lg text-xs font-bold border"
                style={{ background: isDark ? "rgba(79,70,229,0.133)" : "#eef2ff", color: PW, borderColor: isDark ? "#3730a3" : "#c7d2fe" }}
              >
                {pageCount}
              </span>
              {/* Add page */}
              <button
                type="button"
                title={t("ເພີ່ມໜ້າ", "Add page")}
                onClick={() => {
                  grapesRef.current?.addPage();
                  setPageCount((n) => n + 1);
                }}
                className={`flex items-center gap-1 h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${isDark ? "border-[#2d3348] text-[#c9d1d9] hover:bg-[#1c2128]" : "border-[#e2e8f0] text-[#475569] hover:bg-[#f8faff]"}`}
              >
                <FilePlus2 size={13} />
                <span className="hidden sm:inline">{t("ເພີ່ມໜ້າ", "Add page")}</span>
              </button>
              {/* Remove last page */}
              <button
                type="button"
                title={t("ລຶບໜ້າສຸດທ້າຍ", "Remove last page")}
                disabled={pageCount <= 1}
                onClick={() => {
                  grapesRef.current?.removePage();
                  setPageCount((n) => Math.max(1, n - 1));
                }}
                className={`flex items-center gap-1 h-8 px-3 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-40 ${isDark ? "border-[#2d3348] text-[#94a3b8] hover:bg-[#1c2128]" : "border-[#e2e8f0] text-[#64748b] hover:bg-[#f8faff]"}`}
              >
                <FileMinus2 size={13} />
                <span className="hidden sm:inline">{t("ລຶບໜ້າ", "Remove page")}</span>
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="px-4 py-2 text-sm text-red-500 bg-red-500/10 border-b border-red-500/30">{error}</div>
        )}

        {/* (b)+(c) GrapesJS drag-and-drop page builder */}
        <GrapesEditor
          ref={grapesRef}
          initialHtml={initialHtmlRef.current}
          paperSize={paperSize}
          orientation={orientation}
          tokens={AVAILABLE_TOKENS}
          isDark={isDark}
          onPageCountChange={setPageCount}
        />
      </div>
    );
  }

  // ================================ LIST VIEW ================================
  return (
    <div className={`h-screen flex flex-col ${isDark ? "bg-[#0f111a]" : "bg-[#f8faff]"} pt-[64px] px-4 sm:px-6 pb-6`}>
      {/* Header toolbar — static (the page itself never scrolls; the
          template rail + preview pane scroll internally below). */}
      <div className="shrink-0 pt-6 pb-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className={`text-base font-bold ${textMain}`}>
              {t("ຈັດການເທັມເພຼດເອກະສານ", "Document Templates")}
            </h2>
            <p className={`text-[13px] ${textSub}`}>
              {t("ສ້າງ ແລະ ຈັດການ ແມ່ແບບໃບອະນຸຍາດ/ເອກະສານ", "Create and manage certificate/document layouts")}
            </p>
          </div>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white hover:opacity-90 transition-opacity"
            style={{ background: PW }}
          >
            <Plus size={16} />
            {t("ເພີ່ມເທັມເພຼດ", "Add Template")}
          </button>
        </div>
      </div>

      {error && (
        <div className="shrink-0 mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-500">
          {error}
        </div>
      )}

      {loading ? (
        <div className={`rounded-2xl border p-10 text-center text-sm ${card} ${textSub}`}>
          {t("ກຳລັງໂຫຼດ...", "Loading...")}
        </div>
      ) : templates.length === 0 ? (
        <div className={`rounded-2xl border p-10 text-center ${card}`}>
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3" style={{ background: isDark ? "rgba(79,70,229,0.145)" : "#D6E1FF" }}>
            <FileText size={22} style={{ color: PW }} />
          </div>
          <div className={`text-sm font-semibold ${textMain}`}>
            {t("ຍັງບໍ່ມີເທັມເພຼດ", "No templates yet")}
          </div>
          <div className={`text-xs mt-1 ${textSub}`}>
            {t("ກົດ \"ເພີ່ມເທັມເພຼດ\" ເພື່ອສ້າງອັນທຳອິດ", "Click \"Add Template\" to create your first one")}
          </div>
        </div>
      ) : (
        <div className="flex gap-5 flex-1 min-h-0">
          {/* ── Left rail: template list ── */}
          <div className="w-80 shrink-0 flex flex-col gap-2 overflow-y-auto pr-1">
            {templates.map((tpl) => {
              const active = selectedId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  onClick={() => setSelectedId(tpl.id)}
                  className={`text-left rounded-2xl border p-3.5 transition-all ${
                    active
                      ? `border-[#4f46e5] ring-1 ring-[rgba(79,70,229,0.3)] ${isDark ? "bg-[rgba(79,70,229,0.1)]" : "bg-[#eff4ff]"}`
                      : `${card} hover:border-[rgba(79,70,229,0.4)]`
                  } ${!tpl.isActive ? "opacity-60" : ""}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: isDark ? "rgba(79,70,229,0.145)" : "#D6E1FF" }}>
                      <FileText size={18} style={{ color: PW }} />
                    </div>
                    <div className="min-w-0 flex-1">
                      {/* Status first — sits above the template name on every card */}
                      <span className={`inline-block text-[10px] px-2 py-0.5 rounded-full font-semibold mb-1 ${tpl.isActive ? "bg-green-500/15 text-green-600" : isDark ? "bg-[#1c2128] text-[#94a3b8]" : "bg-[#f1f5f9] text-[#94a3b8]"}`}>
                        {tpl.isActive ? t("ເປີດໃຊ້", "Active") : t("ປິດໃຊ້", "Inactive")}
                      </span>
                      <div className={`text-sm font-semibold truncate ${textMain}`}>{tpl.templateName}</div>
                      <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: isDark ? "rgba(79,70,229,0.145)" : "#D6E1FF", color: PW }}>
                          {moduleLabel(tpl.moduleType, lang)}
                        </span>
                        {tpl.paperSize && (
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${isDark ? "bg-[#1c2128] text-[#94a3b8]" : "bg-[#f1f5f9] text-[#64748b]"}`}>
                            {tpl.paperSize}{tpl.orientation === "landscape" ? " · " + t("ແນວນອນ", "Landscape") : " · " + t("ແນວຕັ້ງ", "Portrait")}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight size={16} className={`shrink-0 mt-0.5 transition-colors ${active ? "text-[#4f46e5]" : isDark ? "text-[#2d3348]" : "text-[#cbd5e1]"}`} />
                  </div>
                </button>
              );
            })}
          </div>

          {/* ── Right pane: preview ── */}
          <div className={`flex-1 min-w-0 rounded-2xl border flex flex-col overflow-hidden ${card}`}>
            {selected ? (
              <>
                {/* preview header */}
                <div className={`shrink-0 flex items-center justify-between gap-3 px-5 py-3.5 border-b ${isDark ? "border-[#2d3348]" : "border-[#f1f5f9]"}`}>
                  <div className="min-w-0">
                    <div className={`text-sm font-bold truncate ${textMain}`}>{selected.templateName}</div>
                    <div className={`text-[11px] ${textSub}`}>
                      {moduleLabel(selected.moduleType, lang)} · {selected.paperSize} · {selected.orientation === "landscape" ? t("ແນວນອນ", "Landscape") : t("ແນວຕັ້ງ", "Portrait")}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => openEdit(selected)}
                      className={`flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold border transition-colors ${isDark ? "border-[#2d3348] text-[#c9d1d9] hover:bg-[#1c2128]" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] hover:bg-[#f8faff]"}`}
                    >
                      <Edit size={14} />{t("ແກ້ໄຂ", "Edit")}
                    </button>
                    <button
                      onClick={() => setDelTarget(selected)}
                      className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-semibold border border-red-200 text-red-500 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 size={14} />{t("ລຶບ", "Delete")}
                    </button>
                  </div>
                </div>
                {/* preview body */}
                <TemplatePreview tpl={selected} isDark={isDark} />
              </>
            ) : (
              <div className={`flex-1 flex flex-col items-center justify-center text-center p-8 ${textSub}`}>
                <Eye size={28} className="mb-2 opacity-60" />
                <div className="text-sm font-medium">{t("ເລືອກເທັມເພຼດເພື່ອເບິ່ງຕົວຢ່າງ", "Select a template to preview")}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Delete Confirm Modal ── */}
      {delTarget && createPortal(
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4" onClick={() => !deleting && setDelTarget(null)}>
          <div onClick={(e) => e.stopPropagation()}
            className={`rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden ${isDark ? "bg-[#1a1d2e] border border-[#2d3348]" : "bg-white dark:bg-[#1a1d2e]"}`}>
            <div className="px-6 pt-6 pb-4 flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-3 bg-red-100">
                <Trash2 size={22} className="text-red-500" />
              </div>
              <h3 className={`font-bold text-base ${textMain}`}>
                {t("ລຶບເທັມເພຼດ?", "Delete template?")}
              </h3>
              <p className={`text-[13px] mt-1.5 leading-relaxed ${textSub}`}>
                {t("ທ່ານກຳລັງຈະລຶບ", "You are about to delete")}{" "}
                <span className={`font-semibold ${textMain}`}>{delTarget.templateName}</span>{" "}
                {t("ການກະທຳນີ້ບໍ່ສາມາດກັບຄືນໄດ້.", "This action cannot be undone.")}
              </p>
              <div className="flex items-center gap-2.5 mt-4 px-3 py-2.5 rounded-xl w-full" style={{ background: isDark ? "#1c2128" : "#f8f9fc" }}>
                <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: isDark ? "rgba(79,70,229,0.145)" : "#D6E1FF" }}>
                  <FileText size={16} style={{ color: PW }} />
                </div>
                <div className="min-w-0 text-left">
                  <p className={`text-sm font-medium truncate ${textMain}`}>{delTarget.templateName}</p>
                  <p className={`text-[11px] truncate ${textSub}`}>
                    {moduleLabel(delTarget.moduleType, lang)} · {delTarget.paperSize}
                  </p>
                </div>
              </div>
            </div>
            <div className="px-6 pb-5 pt-1 flex gap-2">
              <button onClick={() => setDelTarget(null)} disabled={deleting}
                className={`flex-1 px-4 py-2.5 rounded-xl border text-sm font-semibold disabled:opacity-50 ${isDark ? "border-[#2d3348] text-[#94a3b8] hover:bg-[#2d3348]" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] hover:bg-[#f8f9fc]"}`}>
                {t("ຍົກເລີກ", "Cancel")}
              </button>
              <button onClick={confirmDelete} disabled={deleting}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-red-500 hover:bg-red-600 disabled:opacity-50 transition-colors">
                <Trash2 size={14} />
                {deleting ? t("ກຳລັງລຶບ...", "Deleting...") : t("ລຶບ", "Delete")}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

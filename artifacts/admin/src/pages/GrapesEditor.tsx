// Cloned from the Public-Works platform's document-templates module
// (artifacts/public-works/web/src/pages/GrapesEditor.tsx) — a self-contained
// GrapesJS page-builder (loads from CDN, no server dependency). Only the
// accent color was adapted (#4f46e5 MTS indigo instead of #0035BD PW blue).
// Multi-page support added: each physical page is a `.mts-page-sheet` div;
// addPage / removePage / getPageCount are exposed via the imperative handle.
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Move, Rows3 } from "lucide-react";

export interface GrapesEditorHandle {
  getHtml: () => string;
  getCss: () => string;
  addPage: (html?: string) => void;
  removePage: () => void;
  getPageCount: () => number;
}

interface Props {
  initialHtml: string;
  paperSize: string;
  orientation: string;
  tokens: string[];
  isDark: boolean;
  onPageCountChange?: (count: number) => void;
}

// ---- CDN loader (module-level, runs once, cached in a module Promise) ----
let grapesPromise: Promise<any> | null = null;

function loadGrapes(): Promise<any> {
  if (grapesPromise) return grapesPromise;
  grapesPromise = new Promise((resolve, reject) => {
    if ((window as any).grapesjs) {
      resolve((window as any).grapesjs);
      return;
    }

    // stylesheet
    if (!document.querySelector('link[data-grapesjs="1"]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/grapesjs/dist/css/grapes.min.css";
      link.setAttribute("data-grapesjs", "1");
      document.head.appendChild(link);
    }

    // script
    const existing = document.querySelector(
      'script[data-grapesjs="1"]'
    ) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () =>
        resolve((window as any).grapesjs)
      );
      existing.addEventListener("error", () =>
        reject(new Error("Failed to load GrapesJS"))
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "https://unpkg.com/grapesjs";
    script.setAttribute("data-grapesjs", "1");
    script.onload = () => {
      if ((window as any).grapesjs) {
        resolve((window as any).grapesjs);
      } else {
        reject(new Error("GrapesJS not available after load"));
      }
    };
    script.onerror = () => reject(new Error("Failed to load GrapesJS"));
    document.head.appendChild(script);
  });
  return grapesPromise;
}

// ---- Clean light theme (Canva / Google-Docs style) — overrides GrapesJS' dark default ----
function ensureLightTheme() {
  if (document.getElementById("gjs-light-theme")) return;
  const css = `
    /* base palette */
    .gjs-one-bg { background-color: #ffffff !important; }
    .gjs-two-color, .gjs-two-color-h:hover { color: #334155 !important; }
    .gjs-two-bg { background-color: #334155 !important; }
    .gjs-three-bg { background-color: #4f46e5 !important; }
    .gjs-four-color, .gjs-four-color-h:hover { color: #4f46e5 !important; }

    /* panels */
    .gjs-pn-panel { background: #ffffff !important; }
    .gjs-editor, .gjs-pn-views-container { border-color: #e8edf5 !important; }

    /* canvas workspace (the area around the white paper) */
    .gjs-cv-canvas { background-color: #f1f5f9 !important; }
    .gjs-cv-canvas__frames { background: transparent !important; }

    /* block manager — Canva-style vertical list of cards */
    .gjs-blocks-c { display: flex !important; flex-direction: column !important; padding: 8px !important; gap: 6px !important; }
    .gjs-block {
      width: 100% !important; max-width: 100% !important; min-height: 0 !important; margin: 0 !important;
      display: flex !important; flex-direction: row !important; align-items: center !important; gap: 10px !important;
      padding: 9px 11px !important; box-sizing: border-box;
      background: #ffffff !important; border: 1px solid #e8edf5 !important;
      border-radius: 12px !important; box-shadow: 0 1px 2px rgba(15,23,42,.04) !important;
      color: #475569 !important; cursor: grab; transition: all .15s ease;
    }
    .gjs-block:hover {
      border-color: #4f46e5 !important; color: #4f46e5 !important;
      box-shadow: 0 6px 16px rgba(79,70,229,.14) !important; transform: translateX(2px);
    }
    .gjs-block .blk-ic {
      width: 36px; height: 36px; flex-shrink: 0; display: flex; align-items: center; justify-content: center;
      background: #eef2ff; border-radius: 9px; color: #4f46e5; transition: all .15s ease;
    }
    .gjs-block:hover .blk-ic { background: #4f46e5; color: #fff; }
    .gjs-block .blk-ic svg { width: 18px; height: 18px; }
    .gjs-block-label { font-size: 12px; font-weight: 500; color: inherit !important; text-align: left !important; line-height: 1.25; }

    /* section / category titles */
    .gjs-title, .gjs-sm-sector-title, .gjs-block-category .gjs-title {
      background: #f8fafc !important; color: #475569 !important;
      border-bottom: 1px solid #f1f5f9 !important; font-weight: 600;
    }
    .gjs-sm-sector { border-bottom: 1px solid #f1f5f9 !important; }

    /* style manager fields + selectors */
    .gjs-sm-label, .gjs-label, .gjs-clm-tags-field, .gjs-clm-sels-info,
    .gjs-radio-item-label, .gjs-field-label { color: #475569 !important; }
    .gjs-field, .gjs-sm-field input, .gjs-sm-field select, .gjs-clm-tags, .gjs-field input, .gjs-field select {
      background: #ffffff !important; border: 1px solid #e8edf5 !important;
      color: #334155 !important; border-radius: 8px !important;
    }
    .gjs-field-arrow-u, .gjs-field-arrow-d { border-bottom-color: #94a3b8 !important; border-top-color: #94a3b8 !important; }
    .gjs-radio-item { border-color: #e8edf5 !important; }
    .gjs-radio-item input:checked + .gjs-radio-item-label { background: #4f46e5 !important; color: #fff !important; }

    /* on-canvas component badge / toolbar / resizers — PW accent */
    .gjs-badge, .gjs-toolbar { background-color: #4f46e5 !important; }
    .gjs-resizer-h { border-color: #4f46e5 !important; background: #fff !important; }
    .gjs-selected, .gjs-comp-selected { outline-color: #4f46e5 !important; }
    .gjs-highlighter, .gjs-highlighter-sel { outline-color: rgba(79,70,229,.5) !important; }

    /* clean scrollbars */
    .gjs-pn-panel::-webkit-scrollbar, .gjs-blocks-c::-webkit-scrollbar { width: 8px; height: 8px; }
    .gjs-pn-panel::-webkit-scrollbar-thumb, .gjs-blocks-c::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 4px; }

    /* modal + asset manager (image upload) — clean light */
    .gjs-mdl-dialog { background: #fff !important; border-radius: 16px !important; box-shadow: 0 20px 60px rgba(15,23,42,.25) !important; overflow: hidden; }
    .gjs-mdl-header { background: #f8fafc !important; border-bottom: 1px solid #f1f5f9 !important; }
    .gjs-mdl-title, .gjs-mdl-header * { color: #1e293b !important; }
    .gjs-mdl-content { background: #fff !important; color: #475569 !important; }
    .gjs-am-assets-header { background: #fff !important; border-bottom: 1px solid #f1f5f9 !important; }
    .gjs-am-add-asset .gjs-am-add-field input, .gjs-am-add-asset input {
      background: #fff !important; border: 1px solid #e8edf5 !important; color: #334155 !important; border-radius: 8px !important;
    }
    .gjs-am-add-asset .gjs-btn-prim, .gjs-btn-prim {
      background: #4f46e5 !important; color: #fff !important; border-radius: 8px !important; border: none !important;
    }
    .gjs-am-file-uploader #gjs-am-uploadFile, .gjs-am-file-uploader .gjs-am-dropzone {
      background: #f8fafc !important; border: 2px dashed #cbd5e1 !important; border-radius: 12px !important; color: #64748b !important;
    }
    .gjs-am-assets { background: #fff !important; }
    .gjs-am-asset { background: #fff !important; border: 1px solid #e8edf5 !important; border-radius: 10px !important; }
    .gjs-am-preview-cont { background: #f1f5f9 !important; }
    .gjs-am-meta, .gjs-am-name { color: #475569 !important; }
  `;
  const el = document.createElement("style");
  el.id = "gjs-light-theme";
  el.innerHTML = css;
  document.head.appendChild(el);
}

const PAPER_MM: Record<string, { w: number; h: number }> = {
  A4: { w: 210, h: 297 },
  A3: { w: 297, h: 420 },
  B5: { w: 176, h: 250 },
  Legal: { w: 216, h: 356 },
  Letter: { w: 216, h: 279 },
};

/** Build CSS rule for .mts-page-sheet matching the selected paper/orientation. */
function buildPageSheetCss(size: string, orient: string): string {
  const base = PAPER_MM[size] || PAPER_MM.A4;
  const w = orient === "landscape" ? base.h : base.w;
  const h = orient === "landscape" ? base.w : base.h;
  return (
    `.mts-page-sheet {` +
    `display:block;` +
    `width:${w}mm;` +
    `min-height:${h}mm;` +
    `padding:20mm;` +
    `margin:16px auto;` +
    `background:#fff;` +
    `box-shadow:0 2px 20px rgba(0,0,0,.15);` +
    `box-sizing:border-box;` +
    `break-after:page;` +
    `page-break-after:always;` +
    `}`
  );
}

/** Inject / update the .mts-page-sheet style into the canvas iframe. */
function injectPageStyles(editor: any, size: string, orient: string) {
  try {
    const doc = editor.Canvas.getDocument?.();
    if (!doc) return;
    let el = doc.getElementById("mts-page-styles") as HTMLStyleElement | null;
    if (!el) {
      el = doc.createElement("style") as HTMLStyleElement;
      el.id = "mts-page-styles";
      doc.head.appendChild(el);
    }
    el.innerHTML = buildPageSheetCss(size, orient);
  } catch {
    /* ignore — non-fatal */
  }
}

/** Set the GrapesJS wrapper to be a transparent scroll container (not a page). */
function applyWrapper(editor: any) {
  try {
    editor.getWrapper().addStyle({
      padding: "0",
      margin: "0",
      background: "transparent",
      "box-shadow": "none",
      width: "auto",
      "min-height": "0",
    });
  } catch {
    /* ignore */
  }
}

/** Blank page HTML snippet — used when adding a new empty page. */
function blankPage(size: string, orient: string) {
  // The actual dimensions are handled by the injected CSS class.
  void size; void orient;
  return `<div class="mts-page-sheet"><p style="padding:8px;color:#94a3b8;font-size:11px">ໜ້າ / Page</p></div>`;
}

/** Count how many .mts-page-sheet elements are in an HTML string. */
export function countPageSheets(html: string): number {
  const m = html.match(/class="[^"]*mts-page-sheet[^"]*"/g);
  return m ? m.length : 1;
}

/** Wrap legacy HTML (no page sheets) in a single page sheet. */
function wrapInPage(html: string): string {
  if (!html.trim()) return `<div class="mts-page-sheet"><p style="padding:8px"></p></div>`;
  if (html.includes("mts-page-sheet")) return html;
  return `<div class="mts-page-sheet">${html}</div>`;
}

// Icon chip wrapper for a block's media (Canva-style).
const ic = (svg: string) => `<div class="blk-ic">${svg}</div>`;
const SV = (inner: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const ICONS = {
  text: SV('<line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="14" y2="17"/>'),
  heading: SV('<path d="M6 4v16M18 4v16M6 12h12"/>'),
  col2: SV('<rect x="3" y="4" width="7" height="16" rx="1"/><rect x="14" y="4" width="7" height="16" rx="1"/>'),
  col3: SV('<rect x="3" y="5" width="4.5" height="14" rx="1"/><rect x="9.75" y="5" width="4.5" height="14" rx="1"/><rect x="16.5" y="5" width="4.5" height="14" rx="1"/>'),
  image: SV('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>'),
  table: SV('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M12 3v18"/>'),
  divider: SV('<line x1="4" y1="12" x2="20" y2="12"/>'),
  pagebreak: SV('<line x1="3" y1="12" x2="9" y2="12"/><line x1="15" y1="12" x2="21" y2="12"/><path d="M9 5v14M15 5v14"/>'),
};

function registerBlocks(editor: any) {
  const bm = editor.BlockManager;
  const category = "ບລັອກ / Blocks";

  bm.add("text", {
    label: "ຂໍ້ຄວາມ / Text", category, media: ic(ICONS.text),
    content: `<div data-gjs-type="text" style="padding:6px">ຂໍ້ຄວາມ / Text</div>`,
  });
  bm.add("heading", {
    label: "ຫົວຂໍ້ / Heading", category, media: ic(ICONS.heading),
    content: `<h2 style="margin:0 0 8px">ຫົວຂໍ້ / Heading</h2>`,
  });
  bm.add("col2", {
    label: "2 ຖັນ / 2 Cols", category, media: ic(ICONS.col2),
    content: `<div style="display:flex;gap:10px"><div style="flex:1;padding:8px;border:1px dashed #cbd5e1"></div><div style="flex:1;padding:8px;border:1px dashed #cbd5e1"></div></div>`,
  });
  bm.add("col3", {
    label: "3 ຖັນ / 3 Cols", category, media: ic(ICONS.col3),
    content: `<div style="display:flex;gap:10px"><div style="flex:1;padding:8px;border:1px dashed #cbd5e1"></div><div style="flex:1;padding:8px;border:1px dashed #cbd5e1"></div><div style="flex:1;padding:8px;border:1px dashed #cbd5e1"></div></div>`,
  });
  bm.add("image", {
    label: "ຮູບ / Image", category, media: ic(ICONS.image),
    content: { type: "image" },
  });
  bm.add("table", {
    label: "ຕາຕະລາງ / Table", category, media: ic(ICONS.table),
    content: `<table style="width:100%;border-collapse:collapse"><tr><td style="border:1px solid #000;padding:6px">​</td><td style="border:1px solid #000;padding:6px">​</td></tr><tr><td style="border:1px solid #000;padding:6px">​</td><td style="border:1px solid #000;padding:6px">​</td></tr></table>`,
  });
  bm.add("divider", {
    label: "ເສັ້ນ / Divider", category, media: ic(ICONS.divider),
    content: `<hr style="border:none;border-top:1px solid #cbd5e1;margin:12px 0"/>`,
  });
  bm.add("pagebreak", {
    label: "ຕັດໜ້າ / Page break", category, media: ic(ICONS.pagebreak),
    content: `<div style="break-after:page;page-break-after:always;border-top:1px dashed #94a3b8;margin:12px 0"></div>`,
  });
}

const GrapesEditor = forwardRef<GrapesEditorHandle, Props>(function GrapesEditor(
  { initialHtml, paperSize, orientation, tokens, isDark, onPageCountChange },
  ref
) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const blocksRef = useRef<HTMLDivElement | null>(null);
  const stylesRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<any>(null);
  const paperSizeRef = useRef(paperSize);
  const orientationRef = useRef(orientation);

  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // Free-drag (absolute, Canva-like) vs. guideline flow (default).
  const [dragFree, setDragFree] = useState(false);

  // Keep refs up to date for use inside GrapesJS callbacks.
  paperSizeRef.current = paperSize;
  orientationRef.current = orientation;

  /** Recount pages in wrapper and fire the callback. */
  const syncPageCount = (editor: any) => {
    try {
      const count = Math.max(1, editor.getWrapper().find(".mts-page-sheet").length);
      onPageCountChange?.(count);
    } catch {
      /* ignore */
    }
  };

  useImperativeHandle(ref, () => ({
    getHtml: () => editorRef.current?.getHtml() ?? "",
    getCss: () => editorRef.current?.getCss() ?? "",

    addPage: (html?: string) => {
      const editor = editorRef.current;
      if (!editor) return;
      const pageHtml = html ?? blankPage(paperSizeRef.current, orientationRef.current);
      editor.getWrapper().append(pageHtml);
      syncPageCount(editor);
    },

    removePage: () => {
      const editor = editorRef.current;
      if (!editor) return;
      const pages = editor.getWrapper().find(".mts-page-sheet");
      if (pages && pages.length > 1) {
        pages[pages.length - 1].remove();
        syncPageCount(editor);
      }
    },

    getPageCount: () => {
      const editor = editorRef.current;
      if (!editor) return 1;
      try {
        return Math.max(1, editor.getWrapper().find(".mts-page-sheet").length);
      } catch {
        return 1;
      }
    },
  }));

  // init once
  useEffect(() => {
    let cancelled = false;

    loadGrapes()
      .then((grapesjs) => {
        if (cancelled || editorRef.current || !canvasRef.current) return;
        ensureLightTheme();

        // Always wrap initial content in page sheets so the multi-page model is consistent.
        const initContent = wrapInPage(initialHtml || "");

        const editor = grapesjs.init({
          container: canvasRef.current,
          height: "100%",
          width: "auto",
          storageManager: false,
          fromElement: false,
          components: initContent,
          canvas: {
            styles: [
              "https://fonts.googleapis.com/css2?family=Noto+Sans+Lao:wght@400;500;600;700&display=swap",
            ],
          },
          blockManager: { appendTo: blocksRef.current },
          selectorManager: { appendTo: stylesRef.current },
          styleManager: { appendTo: stylesRef.current },
          panels: { defaults: [] },
          deviceManager: { devices: [] },
          // Local image upload — embed the picked file straight into the template as
          // base64 (no server endpoint needed). Drag-drop or click to browse both work.
          assetManager: {
            embedAsBase64: true,
            upload: false,
            dropzone: true,
            openAssetsOnDrop: true,
            uploadText: "ລາກຮູບໃສ່ນີ້ ຫຼື ກົດເພື່ອເລືອກໄຟລ໌ / Drop image here or click to browse",
            addBtnText: "ເພີ່ມຮູບຈາກ URL / Add from URL",
          },
        });

        editorRef.current = editor;

        // Embed any locally-picked/dropped image as a base64 data-URL asset
        // (no server endpoint needed). Guarded so a missing API never breaks init.
        try {
          const am = editor.AssetManager;
          const amCfg = am.getConfig?.() ?? am.config;
          if (amCfg) {
            amCfg.embedAsBase64 = true;
            amCfg.uploadFile = (ev: any) => {
              const files: FileList | undefined =
                ev?.dataTransfer?.files ?? ev?.target?.files;
              if (!files) return;
              Array.from(files).forEach((file) => {
                if (!file.type.startsWith("image/")) return;
                const reader = new FileReader();
                reader.onload = (e) => {
                  const dataUrl = e.target?.result as string;
                  const apply = (src: string) => {
                    am.add({ src, name: file.name });
                    const sel = editor.getSelected();
                    if (sel && sel.is && sel.is("image")) sel.set("src", src);
                  };
                  // Downscale large photos so the embedded base64 stays small (avoids HTTP 413).
                  const img = new Image();
                  img.onload = () => {
                    const MAX = 1200;
                    let w = img.width, h = img.height;
                    if (w > MAX || h > MAX) {
                      const r = Math.min(MAX / w, MAX / h);
                      w = Math.round(w * r);
                      h = Math.round(h * r);
                    }
                    try {
                      const canvas = document.createElement("canvas");
                      canvas.width = w;
                      canvas.height = h;
                      const ctx = canvas.getContext("2d");
                      if (!ctx) return apply(dataUrl);
                      ctx.drawImage(img, 0, 0, w, h);
                      const isPng = file.type === "image/png";
                      apply(canvas.toDataURL(isPng ? "image/png" : "image/jpeg", isPng ? undefined : 0.85));
                    } catch {
                      apply(dataUrl);
                    }
                  };
                  img.onerror = () => apply(dataUrl);
                  img.src = dataUrl;
                };
                reader.readAsDataURL(file);
              });
            };
          }
        } catch {
          /* ignore — falls back to URL-only asset manager */
        }

        // Dropping the Image block (or double-clicking an image) opens the picker.
        editor.on("component:add", (comp: any) => {
          try {
            if (comp?.get?.("type") === "image") {
              setTimeout(() => editor.runCommand("open-assets", { target: comp }), 0);
            }
          } catch {
            /* ignore */
          }
          syncPageCount(editor);
        });

        editor.on("component:remove", () => syncPageCount(editor));

        // On canvas load: inject page styles, set transparent wrapper, sync page count.
        editor.on("load", () => {
          try {
            const doc = editor.Canvas.getDocument();
            if (doc) {
              const style = doc.createElement("style");
              style.innerHTML =
                "body{font-family:'Noto Sans Lao',sans-serif;color:#111;} *{box-sizing:border-box;}";
              doc.head.appendChild(style);
            }
          } catch {
            /* ignore */
          }
          applyWrapper(editor);
          injectPageStyles(editor, paperSizeRef.current, orientationRef.current);
          syncPageCount(editor);
        });

        registerBlocks(editor);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (editorRef.current) {
        try {
          editorRef.current.destroy();
        } catch {
          /* ignore */
        }
        editorRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-inject page styles when paper size / orientation changes.
  useEffect(() => {
    if (editorRef.current && ready) {
      injectPageStyles(editorRef.current, paperSize, orientation);
    }
  }, [paperSize, orientation, ready]);

  // toggle free-drag (absolute positioning) vs. guideline flow
  useEffect(() => {
    const ed = editorRef.current;
    if (!ed || !ready) return;
    const mode = dragFree ? "absolute" : "";
    try {
      if (typeof ed.setDragMode === "function") ed.setDragMode(mode);
      ed.getWrapper()?.set("dmode", mode);
    } catch {
      /* ignore */
    }
  }, [dragFree, ready]);

  const insertToken = (token: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    const sel = editor.getSelected();
    if (sel && sel.append) {
      sel.append(token);
    } else {
      editor
        .getWrapper()
        .append('<span data-gjs-type="text">' + token + "</span>");
    }
  };

  // Editor chrome is always clean & light (Canva / Google-Docs style), regardless of app theme —
  // the document being designed is a white page, so a light workspace reads best.
  void isDark;
  const panelChrome = "bg-white dark:bg-[#1a1d2e] border-[#e8edf5]";
  const dockChrome = "bg-white dark:bg-[#1a1d2e] border-[#e8edf5]";
  const badge = "bg-[#eef2ff] border-[#dbe2ff] text-[#4f46e5] hover:bg-[#dbe4ff]";

  if (failed) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center p-8 bg-white dark:bg-[#1a1d2e]">
        <div className="text-center text-sm text-[#64748b]">
          <div>ບໍ່ສາມາດໂຫຼດ editor (ຕ້ອງການອິນເຕີເນັດ)</div>
          <div className="mt-1">Couldn't load the editor (needs internet)</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* token dock */}
      <div
        className={`shrink-0 flex items-center gap-2 px-3 py-2 border-b ${dockChrome}`}
      >
        {/* left: variable tokens */}
        <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
          <span className="text-xs font-semibold mr-1 text-[#64748b]">
            ຕົວແປ / Tokens
          </span>
          {tokens.map((tok) => (
            <button
              key={tok}
              type="button"
              onClick={() => insertToken(tok)}
              className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${badge}`}
            >
              {tok}
            </button>
          ))}
        </div>

        {/* right: drag-mode toggle — free (absolute) vs guideline flow */}
        <div className="flex items-center gap-1 rounded-lg p-0.5 shrink-0 bg-[#f1f5f9] border border-[#e8edf5]">
          {[
            { free: false, Icon: Rows3, label: "ຕາມເສັ້ນ", title: "ຈັດວາງຕາມເສັ້ນ (Guideline flow)" },
            { free: true, Icon: Move, label: "ລາກອິສระ", title: "ລາກວາງອິສະຫຼະ (Free drag)" },
          ].map((o) => {
            const active = dragFree === o.free;
            return (
              <button
                key={o.label}
                type="button"
                title={o.title}
                onClick={() => setDragFree(o.free)}
                className="flex items-center gap-1.5 px-2.5 h-8 rounded-md text-xs font-semibold transition-colors"
                style={active ? { background: "#4f46e5", color: "#fff" } : { color: "#64748b" }}
              >
                <o.Icon size={14} />
                <span className="hidden md:inline">{o.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* editor layout */}
      <div className="flex-1 min-h-0 flex flex-row relative">
        {/* blocks panel */}
        <div
          ref={blocksRef}
          className={`w-52 shrink-0 overflow-auto border-r ${panelChrome}`}
        />
        {/* canvas */}
        <div ref={canvasRef} className="flex-1 min-w-0 overflow-hidden bg-[#f1f5f9]" />
        {/* styles / settings panel */}
        <div
          ref={stylesRef}
          className={`w-60 shrink-0 overflow-auto border-l ${panelChrome}`}
        />

        {/* loading spinner */}
        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#f8fafc] dark:bg-[#0f111a]">
            <div
              className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
              style={{ borderColor: "#4f46e5", borderTopColor: "transparent" }}
            />
          </div>
        )}
      </div>
    </div>
  );
});

export default GrapesEditor;

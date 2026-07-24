type ArtifactField = {
  label: string;
  value: unknown;
  mono?: boolean;
};

type ArtifactSection = {
  title: string;
  fields: ArtifactField[];
};

export type OfficialHtmlArtifactInput = {
  title: string;
  subtitle: string;
  documentNumber?: string | null;
  status?: string | null;
  issuedAt?: string | null;
  signerName?: string | null;
  signerRole?: string | null;
  primaryHash?: string | null;
  sections: ArtifactSection[];
};

function escapeHtml(value: unknown): string {
  return String(value ?? "-")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatValue(value: unknown): string {
  if (value == null || value === "") return "-";
  if (Array.isArray(value)) return value.length ? value.map(formatValue).join(", ") : "-";
  if (typeof value === "object") return escapeHtml(JSON.stringify(value));
  return escapeHtml(value);
}

function fieldRows(fields: ArtifactField[]): string {
  return fields
    .map((field) => {
      const valueClass = field.mono ? "value mono" : "value";
      return `<div class="field"><div class="label">${escapeHtml(field.label)}</div><div class="${valueClass}">${formatValue(field.value)}</div></div>`;
    })
    .join("");
}

export function renderOfficialHtmlArtifact(input: OfficialHtmlArtifactInput): string {
  const generatedAt = new Date().toISOString();
  const sections = input.sections
    .map(
      (section) => `
        <section>
          <h2>${escapeHtml(section.title)}</h2>
          <div class="grid">${fieldRows(section.fields)}</div>
        </section>
      `,
    )
    .join("");

  return `<!doctype html>
<html lang="lo">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(input.title)} ${escapeHtml(input.documentNumber ?? "")}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: #f1f5f9;
      color: #0f172a;
      font-family: "Noto Sans Lao", "Phetsarath OT", "DejaVu Sans", Arial, sans-serif;
      line-height: 1.55;
    }
    .toolbar {
      align-items: center;
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      margin: 16px auto;
      max-width: 920px;
    }
    .toolbar button {
      background: #4f46e5;
      border: 0;
      border-radius: 8px;
      color: white;
      cursor: pointer;
      font-weight: 700;
      padding: 9px 14px;
    }
    .page {
      background: white;
      border: 1px solid #cbd5e1;
      box-shadow: 0 16px 44px rgba(15, 23, 42, 0.12);
      margin: 0 auto 24px;
      max-width: 920px;
      min-height: 1180px;
      padding: 42px 46px;
    }
    header {
      border-bottom: 2px solid #0f172a;
      margin-bottom: 24px;
      padding-bottom: 18px;
      text-align: center;
    }
    .ministry { font-size: 13px; font-weight: 700; letter-spacing: .02em; }
    h1 { font-size: 24px; margin: 10px 0 4px; }
    .subtitle { color: #475569; font-size: 14px; }
    .status-row {
      display: grid;
      gap: 10px;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      margin: 18px 0 22px;
    }
    .pill {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 9px 10px;
    }
    .pill span { color: #64748b; display: block; font-size: 10px; font-weight: 700; text-transform: uppercase; }
    .pill strong { display: block; font-size: 12px; margin-top: 2px; overflow-wrap: anywhere; }
    section {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      margin-top: 14px;
      padding: 16px;
    }
    h2 { font-size: 15px; margin: 0 0 12px; }
    .grid {
      display: grid;
      gap: 10px;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .field {
      border-bottom: 1px dashed #e2e8f0;
      min-height: 48px;
      padding-bottom: 8px;
    }
    .label { color: #64748b; font-size: 11px; font-weight: 700; }
    .value { font-size: 13px; font-weight: 650; overflow-wrap: anywhere; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; }
    footer {
      border-top: 1px solid #cbd5e1;
      color: #64748b;
      font-size: 11px;
      margin-top: 28px;
      padding-top: 12px;
    }
    @media print {
      body { background: white; }
      .toolbar { display: none; }
      .page {
        border: 0;
        box-shadow: none;
        margin: 0;
        max-width: none;
        min-height: 0;
        padding: 0;
      }
      section { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button type="button" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <main class="page">
    <header>
      <div class="ministry">Mineral Tracking System · Ministry Workflow Document</div>
      <h1>${escapeHtml(input.title)}</h1>
      <div class="subtitle">${escapeHtml(input.subtitle)}</div>
    </header>

    <div class="status-row">
      <div class="pill"><span>Document No.</span><strong>${escapeHtml(input.documentNumber ?? "-")}</strong></div>
      <div class="pill"><span>Status</span><strong>${escapeHtml(input.status ?? "-")}</strong></div>
      <div class="pill"><span>Issued/Signed</span><strong>${escapeHtml(input.issuedAt ?? "-")}</strong></div>
      <div class="pill"><span>Signer</span><strong>${escapeHtml([input.signerName, input.signerRole].filter(Boolean).join(" · ") || "-")}</strong></div>
    </div>

    ${sections}

    <footer>
      <div>Document hash / signed hash: <span class="mono">${escapeHtml(input.primaryHash ?? "-")}</span></div>
      <div>Generated at: <span class="mono">${escapeHtml(generatedAt)}</span></div>
      <div>This artifact is generated from workflow records and omits raw signature images, stamp images, private storage keys and verification-token hashes.</div>
    </footer>
  </main>
</body>
</html>`;
}

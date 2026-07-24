# MTS Design System
**Mineral Tracking System — ລາວ (Lao PDR)**
> Version 1.0 · Stack: React + Vite + Tailwind CSS v4 + shadcn/ui · Font: Noto Sans Lao + Inter

---

## Table of Contents
1. [Design Principles](#1-design-principles)
2. [Color Tokens](#2-color-tokens)
3. [Typography](#3-typography)
4. [Spacing & Layout](#4-spacing--layout)
5. [Border Radius](#5-border-radius)
6. [Shadows](#6-shadows)
7. [CSS Variables (Full)](#7-css-variables-full)
8. [Component Patterns](#8-component-patterns)
   - [Page Shell](#81-page-shell)
   - [Sticky Header](#82-sticky-header)
   - [KPI Cards](#83-kpi-cards)
   - [Filter Cards](#84-filter-cards)
   - [Buttons](#85-buttons)
   - [Status Badges](#86-status-badges)
   - [Search & Inputs](#87-search--inputs)
   - [Filter Bar](#88-filter-bar)
   - [Table](#89-table)
   - [Empty State](#810-empty-state)
   - [Modal / Dialog](#811-modal--dialog)
9. [Dark Mode](#9-dark-mode)
10. [Tailwind Config Integration](#10-tailwind-config-integration)
11. [Icon System](#11-icon-system)
12. [Lao Language Notes](#12-lao-language-notes)

---

## 1. Design Principles

| Principle | Description |
|-----------|-------------|
| **Flat over elevated** | `shadow-none` on all cards; subtle `border` instead of drop shadows |
| **Rounded always** | `rounded-[20px]` for all containers; `rounded-full` for pills/badges |
| **Indigo primary** | `#4f46e5` light · `#818cf8` dark — consistent throughout |
| **Bilingual first** | All UI must support Lao + English; font stack prioritises Noto Sans Lao |
| **Semantic color** | Green = success/active · Orange = warning/expiring · Red = danger/expired |
| **Backdrop blur headers** | Sticky headers use `backdrop-blur-sm` for depth without shadow |

---

## 2. Color Tokens

### 2.1 Primary — Indigo

| Token | Light | Dark | Tailwind |
|-------|-------|------|---------|
| `primary-01` | `#4f46e5` | `#818cf8` | `text-[#4f46e5] dark:text-[#818cf8]` |
| `primary-02` | `#4338ca` | `#6366f1` | `text-[#4338ca]` |
| `primary-03` | `#deddff` | `#312e5f` | `bg-[#deddff] dark:bg-[#312e5f]` |
| `primary-04` | `#f1f0ff` | `#232146` | `bg-[#f1f0ff] dark:bg-[#232146]` |
| `primary-700` | `#4338ca` | — | `bg-[#4338ca]` |

### 2.2 Backgrounds

| Role | Light | Dark | Usage |
|------|-------|------|-------|
| App background | `#f8faff` | `#0f111a` | Page outer wrapper |
| Surface / Card | `#ffffff` | `#1a1d2e` | Card, modal, panel |
| Subtle (table header) | `#f8fafc` | `#151827` | `<thead>`, dividers |
| Layer 3 | `#f1f0ff` | `#232146` | Highlighted sections |
| Sidebar / Nav | `#ffffff` | `#16192a` | Sidebar background |

### 2.3 Neutral / Text

| Role | Light | Dark | Tailwind |
|------|-------|------|---------|
| Text Primary | `#1e2235` | `#e2e8f0` | `text-[#1e2235] dark:text-white` |
| Text Secondary | `#6b7280` | `#8892b0` | `text-[#6b7280] dark:text-[#8892b0]` |
| Text Muted | `#9ca3af` | `#64748b` | `text-[#9ca3af]` |
| Border | `#e2e8f0` | `#2d3348` | `border-[#e2e8f0] dark:border-[#2d3348]` |
| Neutral black | `#202020` | `#e2e8f0` | — |
| Dark grey | `#616161` | `#94a3b8` | — |

### 2.4 Semantic Colors

| Semantic | Light | Dark | bg tint | border |
|----------|-------|------|---------|--------|
| **Success** | `#00b248` | `#00e676` | `bg-[#00e676]/10` | `border-[#00e676]/30` |
| **Warning** | `#ff9100` | `#ffab40` | `bg-[#ff9100]/10` | `border-[#ff9100]/30` |
| **Danger** | `#ff1744` | `#ff5252` | `bg-[#ff1744]/10` | `border-[#ff1744]/30` |
| **Info / Blue** | `#2196f3` | `#64b5f6` | `bg-[#2196f3]/10` | `border-[#2196f3]/30` |
| **Error (alias)** | `#fc4242` | — | — | — |

### 2.5 Secondary / Accent

| Token | Value | Usage |
|-------|-------|-------|
| `green-100` | `#dcfce7` | Success badge background |
| `green-800` | `#16a34a` | Success badge text |
| `blue-700` | `#0f317a` | Legacy blue accent |

---

## 3. Typography

### Font Stack
```css
font-family: 'Noto Sans Lao', 'Inter', Helvetica, sans-serif;
```

> **Rule:** Always declare this font stack on the page/component root. Lao script requires Noto Sans Lao — do NOT use system-ui or sans-serif alone.

### Tailwind inline shorthand
```html
style={{ fontFamily: "'Noto Sans Lao', 'Inter', sans-serif" }}
<!-- or -->
class="font-['Noto_Sans_Lao','Inter',sans-serif]"
```

### Type Scale

| Level | Size | Weight | Line Height | Usage |
|-------|------|--------|-------------|-------|
| **H1** | `24px` | `700` | `1.33` | Page title |
| **H2** | `20px` | `700` | `1.6` | Section heading |
| **H3 / Card title** | `15px` | `700` | `1.4` | Card, sticky header |
| **Body 1** | `14px` | `400` | `1.5` | Default content |
| **Body 2** | `13px` | `400` | `1.43` | Secondary content |
| **Caption** | `11px` | `500` | `1.5` | Labels, meta |
| **Table header** | `10px` | `700` | `1` | `<th>` uppercase |
| **Micro** | `9px` | `500` | `1` | Icon labels |
| **Mono** | `12px` | `mono` | `1` | IDs, codes, values |

### Display font (headings)
```css
font-family: "Public Sans", "Noto Sans Lao", Helvetica;
font-size: 20px;
font-weight: 600;
letter-spacing: 0.1px;
line-height: 30px;
```

---

## 4. Spacing & Layout

### Navbar
```
height: 64px
position: fixed
top: 0
z-index: 20
```

### Sidebar
```
width: 250px
position: fixed
left: 0
top: 64px
```

### Page Outer Wrapper
```html
<div class="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen">
```

### Sticky Header
```html
<div class="sticky top-[64px] z-10 backdrop-blur-sm
            bg-[#f8faff]/90 dark:bg-[#0f111a]/90
            border-b border-[#e2e8f0] dark:border-[#2d3348]
            px-4 sm:px-6 pt-[18px] pb-3">
```

### Content Area
```html
<div class="px-4 sm:px-6 pb-10">
```

### Grid Systems

| Use | Classes |
|-----|---------|
| KPI cards (4-up) | `grid grid-cols-2 sm:grid-cols-4 gap-3` |
| KPI cards (3-up) | `grid grid-cols-1 sm:grid-cols-3 gap-4` |
| Filter cards | `grid grid-cols-2 sm:grid-cols-4 gap-3` |
| Detail 2-col | `grid grid-cols-1 md:grid-cols-2 gap-6` |
| Company detail | `grid grid-cols-1 xl:grid-cols-7 gap-6` |

### Spacing Scale

| Name | px | Tailwind |
|------|----|---------|
| XS | 4px | `p-1` / `gap-1` |
| SM | 8px | `p-2` / `gap-2` |
| MD | 12px | `p-3` / `gap-3` |
| LG | 16px | `p-4` / `gap-4` |
| XL | 24px | `p-6` / `gap-6` |
| 2XL | 40px | `p-10` |

---

## 5. Border Radius

| Name | Value | Tailwind | Usage |
|------|-------|---------|-------|
| **MTS Card** | `20px` | `rounded-[20px]` | Cards, containers, table wrappers, buttons |
| **Medium** | `12px` | `rounded-xl` | Inputs, search bars, inner blocks |
| **Small** | `8px` | `rounded-lg` | Tags, small chips |
| **XSmall** | `4px` | `rounded` | Inline labels |
| **Pill** | `9999px` | `rounded-full` | Badges, status chips, filter pills |
| **None** | `0px` | `rounded-none` | Table cells, full-width rows |

---

## 6. Shadows

| Name | Value | Usage |
|------|-------|-------|
| **None (default)** | `box-shadow: none` | All MTS cards (`shadow-none`) |
| **Small** | `0px 1px 4px 0px rgba(0,0,0,0.12)` | `--shadow-small` (hover states only) |
| **Subtle hover** | Tailwind `hover:shadow-sm` | Card hover |

> **Rule:** Do NOT use `shadow` / `shadow-md` / `shadow-lg` on cards. Always override with `shadow-none`. Depth is created by borders, not shadows.

---

## 7. CSS Variables (Full)

Paste this block into your `index.css` / `globals.css`:

```css
:root {
  /* === MTS Brand Tokens === */
  --mtsbackgroundbackground-01: rgba(255, 255, 255, 1);   /* Surface */
  --mtsbackgroundbackground-02: rgba(248, 250, 255, 1);   /* App BG */
  --mtsbackgroundbackground-03: rgba(241, 240, 255, 1);   /* Layer 3 */
  --mtsdangerdanger-01:         rgba(252, 66, 66, 1);     /* Danger */
  --mtsneutralblack:            rgba(32, 32, 32, 1);      /* Text primary */
  --mtsneutraldark-grey:        rgba(97, 97, 97, 1);      /* Text secondary */
  --mtsneutralneutral-01:       rgba(255, 255, 255, 1);
  --mtsneutralneutral-03:       rgba(189, 189, 189, 1);
  --mtsneutralneutral-04:       rgba(97, 97, 97, 1);
  --mtsneutralneutral-05:       rgba(32, 32, 32, 1);
  --mtsprimaryprimary-01:       rgba(79, 70, 229, 1);     /* #4f46e5 */
  --mtsprimaryprimary-02:       rgba(63, 56, 183, 1);     /* #4338ca */
  --mtsprimaryprimary-03:       rgba(222, 221, 255, 1);   /* #deddff */
  --mtsprimaryprimary-04:       rgba(241, 240, 255, 0.99);
  --primaryprimary-700-default: rgba(67, 56, 202, 1);
  --secondarygreengreen-100:    rgba(220, 252, 231, 1);
  --secondarygreengreen-800:    rgba(22, 163, 74, 1);
  --shadow-small:               0px 1px 4px 0px rgba(0, 0, 0, 0.12);
  --statuserror:                rgba(252, 66, 66, 1);
  --white:                      rgba(255, 255, 255, 1);

  /* === Shadcn/ui HSL Variables === */
  --background:            0 0% 100%;
  --foreground:            222.2 84% 4.9%;
  --card:                  0 0% 100%;
  --card-foreground:       222.2 84% 4.9%;
  --popover:               0 0% 100%;
  --popover-foreground:    222.2 84% 4.9%;
  --primary:               243 75% 59%;
  --primary-foreground:    210 40% 98%;
  --secondary:             210 40% 96.1%;
  --secondary-foreground:  222.2 47.4% 11.2%;
  --muted:                 210 40% 96.1%;
  --muted-foreground:      215.4 16.3% 46.9%;
  --accent:                210 40% 96.1%;
  --accent-foreground:     222.2 47.4% 11.2%;
  --destructive:           0 84.2% 60.2%;
  --destructive-foreground:210 40% 98%;
  --border:                214.3 31.8% 91.4%;
  --input:                 214.3 31.8% 91.4%;
  --ring:                  243 75% 59%;
  --radius:                0.5rem;

  /* === Charts === */
  --chart-1: 12 76% 61%;
  --chart-2: 173 58% 39%;
  --chart-3: 197 37% 24%;
  --chart-4: 43 74% 66%;
  --chart-5: 27 87% 67%;

  /* === Sidebar === */
  --sidebar:                  0 0% 100%;
  --sidebar-foreground:       222.2 84% 4.9%;
  --sidebar-border:           214.3 31.8% 91.4%;
  --sidebar-primary:          243 75% 59%;
  --sidebar-primary-foreground:210 40% 98%;
  --sidebar-accent:           210 40% 96.1%;
  --sidebar-accent-foreground:222.2 47.4% 11.2%;
  --sidebar-ring:             243 75% 59%;

  /* === App Fonts === */
  --app-font-sans: "Inter", "Noto Sans Lao", Helvetica, sans-serif;
  --app-font-serif: Georgia, serif;
  --app-font-mono: Menlo, monospace;
}

.dark {
  /* === MTS Brand Tokens (Dark) === */
  --mtsbackgroundbackground-01: rgba(22, 25, 42, 1);
  --mtsbackgroundbackground-02: rgba(15, 17, 26, 1);
  --mtsbackgroundbackground-03: rgba(35, 33, 70, 1);
  --mtsneutralblack:            rgba(226, 232, 240, 1);
  --mtsneutraldark-grey:        rgba(148, 163, 184, 1);
  --mtsneutralneutral-01:       rgba(22, 25, 42, 1);
  --mtsneutralneutral-03:       rgba(100, 116, 139, 1);
  --mtsneutralneutral-04:       rgba(148, 163, 184, 1);
  --mtsneutralneutral-05:       rgba(226, 232, 240, 1);
  --mtsprimaryprimary-01:       rgba(129, 120, 255, 1);   /* #8178ff */
  --mtsprimaryprimary-02:       rgba(99, 90, 220, 1);
  --mtsprimaryprimary-03:       rgba(49, 46, 95, 1);
  --mtsprimaryprimary-04:       rgba(35, 33, 70, 0.99);

  /* === Shadcn/ui HSL Variables (Dark) === */
  --background:            222 47% 7%;
  --foreground:            210 40% 98%;
  --card:                  222 47% 9%;
  --card-foreground:       210 40% 98%;
  --popover:               222 47% 9%;
  --popover-foreground:    210 40% 98%;
  --primary:               243 75% 74%;
  --primary-foreground:    222 47% 7%;
  --secondary:             217.2 32.6% 17.5%;
  --secondary-foreground:  210 40% 98%;
  --muted:                 217.2 32.6% 17.5%;
  --muted-foreground:      215 20.2% 65.1%;
  --accent:                217.2 32.6% 17.5%;
  --accent-foreground:     210 40% 98%;
  --destructive:           0 62.8% 55%;
  --destructive-foreground:210 40% 98%;
  --border:                217.2 32.6% 17.5%;
  --input:                 217.2 32.6% 17.5%;
  --ring:                  243 75% 74%;

  /* === Charts (Dark) === */
  --chart-1: 220 70% 50%;
  --chart-2: 160 60% 45%;
  --chart-3: 30 80% 55%;
  --chart-4: 280 65% 60%;
  --chart-5: 340 75% 55%;

  /* === Sidebar (Dark) === */
  --sidebar:                   222 47% 9%;
  --sidebar-foreground:        210 40% 98%;
  --sidebar-border:            217.2 32.6% 17.5%;
  --sidebar-primary:           243 75% 74%;
  --sidebar-primary-foreground:222 47% 7%;
  --sidebar-accent:            217.2 32.6% 17.5%;
  --sidebar-accent-foreground: 210 40% 98%;
  --sidebar-ring:              243 75% 74%;
}
```

---

## 8. Component Patterns

All patterns use Tailwind CSS utility classes. Copy-paste ready.

---

### 8.1 Page Shell

```tsx
// Outer wrapper — applied once per page
<div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen font-['Noto_Sans_Lao','Inter',sans-serif]">
  {/* Sticky Header */}
  {/* Content */}
</div>
```

---

### 8.2 Sticky Header

```tsx
<div className="sticky top-[64px] z-10 backdrop-blur-sm
                bg-[#f8faff]/90 dark:bg-[#0f111a]/90
                border-b border-[#e2e8f0] dark:border-[#2d3348]
                px-4 sm:px-6 pt-[18px] pb-3">
  <div className="flex items-center justify-between flex-wrap gap-3">

    {/* Left: Title + subtitle */}
    <div>
      <h1 className="text-[15px] font-bold text-[#1e2235] dark:text-white leading-tight">
        Page Title
      </h1>
      <p className="text-[11px] text-[#6b7280] dark:text-[#8892b0]">
        Subtitle / count
      </p>
    </div>

    {/* Right: Actions */}
    <div className="flex items-center gap-2">
      {/* Outline button */}
      <button className="h-9 px-3 rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348]
                         bg-white dark:bg-[#1a1d2e] text-[#6b7280] dark:text-[#8892b0]
                         text-[12px] font-semibold flex items-center gap-1.5
                         hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors">
        Refresh
      </button>

      {/* Primary button */}
      <button className="h-9 px-4 rounded-[20px] bg-[#4f46e5] hover:bg-[#4338ca]
                         text-white text-[12px] font-semibold flex items-center gap-1.5 transition-colors">
        + Add New
      </button>
    </div>
  </div>
</div>
```

---

### 8.3 KPI Cards

```tsx
{/* KPI Card Grid */}
<div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
  {kpiData.map((kpi) => (
    <div key={kpi.label}
         className="bg-white dark:bg-[#1a1d2e]
                    border border-[#e2e8f0] dark:border-[#2d3348]
                    rounded-[20px] p-4 shadow-none">

      {/* Icon + Trend row */}
      <div className="flex items-center justify-between mb-3">
        <div className="w-8 h-8 rounded-xl flex items-center justify-center"
             style={{ background: `${kpi.color}18` }}>
          <kpi.icon size={15} style={{ color: kpi.color }} />
        </div>
        <span className={`text-[10px] font-bold flex items-center gap-0.5
                          ${kpi.up ? 'text-[#00b248]' : 'text-[#ff1744]'}`}>
          {kpi.up ? '↑' : '↓'} {kpi.trend}
        </span>
      </div>

      {/* Value */}
      <p className="text-[22px] font-bold text-[#1e2235] dark:text-white">
        {kpi.value}
      </p>

      {/* Label */}
      <p className="text-[11px] font-medium text-[#1e2235] dark:text-[#e2e8f0] mt-0.5">
        {kpi.label}
      </p>

      {/* Sub-label */}
      <p className="text-[10px] text-[#9ca3af] mt-0.5">{kpi.sub}</p>
    </div>
  ))}
</div>
```

---

### 8.4 Filter Cards

```tsx
{/* Clickable filter cards — e.g. All / Active / Expiring / Expired */}
<div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
  {filterCards.map((card) => (
    <button key={card.filter}
            onClick={() => setFilter(card.filter)}
            className={`rounded-[20px] border p-4 text-left transition-all
                        ${activeFilter === card.filter
                          ? 'border-[#4f46e5] bg-[#4f46e5]/5 dark:bg-[#4f46e5]/10'
                          : 'border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]
                             hover:border-[#c7d2fe] dark:hover:border-[#4f46e5]/50'}`}>
      <p className={`text-[22px] font-bold
                     ${activeFilter === card.filter
                       ? 'text-[#4f46e5] dark:text-[#818cf8]'
                       : 'text-[#1e2235] dark:text-white'}`}>
        {card.value}
      </p>
      <p className="text-[11px] text-[#6b7280] dark:text-[#8892b0] mt-1">
        {card.label}
      </p>
    </button>
  ))}
</div>
```

---

### 8.5 Buttons

```tsx
{/* Primary */}
<button className="h-9 px-4 rounded-[20px] bg-[#4f46e5] hover:bg-[#4338ca]
                   text-white text-[12px] font-semibold flex items-center gap-1.5 transition-colors">
  Primary
</button>

{/* Outline (default) */}
<button className="h-9 px-4 rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348]
                   bg-white dark:bg-[#1a1d2e] text-[#6b7280] dark:text-[#8892b0]
                   text-[12px] font-semibold flex items-center gap-1.5
                   hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors">
  Outline
</button>

{/* Accent (tinted) */}
<button className="h-9 px-3 rounded-[20px] border border-[#4f46e5]/30
                   bg-[#4f46e5]/10 dark:bg-[#4f46e5]/20
                   text-[#4f46e5] dark:text-[#818cf8]
                   text-[12px] font-semibold flex items-center gap-1.5
                   hover:bg-[#4f46e5]/20 transition-colors">
  Accent
</button>

{/* Ghost */}
<button className="h-9 px-4 rounded-[20px] bg-transparent
                   text-[#6b7280] hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]
                   hover:text-[#4f46e5] text-[12px] font-semibold transition-colors">
  Ghost
</button>

{/* Danger */}
<button className="h-9 px-4 rounded-[20px] bg-[#ff1744]/10 border border-[#ff1744]/30
                   text-[#ff1744] text-[12px] font-semibold flex items-center gap-1.5 transition-colors">
  Delete
</button>

{/* Icon only */}
<button className="w-9 h-9 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]
                   bg-white dark:bg-[#1a1d2e] text-[#6b7280]
                   hover:border-[#4f46e5] hover:text-[#4f46e5]
                   flex items-center justify-center transition-colors">
  <RefreshIcon size={14} />
</button>
```

#### Button Sizes

| Size | Height | Padding | Font |
|------|--------|---------|------|
| SM | `h-8` | `px-3` | `text-[11px]` |
| MD (default) | `h-9` | `px-4` | `text-[12px]` |
| LG | `h-10` | `px-6` | `text-[13px]` |

---

### 8.6 Status Badges

```tsx
{/* Active / ໃຊ້ງານໄດ້ */}
<span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold
                 bg-[#00e676]/10 text-[#00b248] border border-[#00e676]/30
                 dark:text-[#00e676]">
  ● Active
</span>

{/* Expiring / ໃກ້ໝົດ */}
<span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold
                 bg-[#ff9100]/10 text-[#ff9100] border border-[#ff9100]/30">
  ⚠ Expiring
</span>

{/* Expired / ໝົດອາຍຸ */}
<span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold
                 bg-[#ff1744]/10 text-[#ff1744] border border-[#ff1744]/30">
  ✕ Expired
</span>

{/* Pending / ລໍຖ້າ */}
<span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold
                 bg-[#2196f3]/10 text-[#2196f3] border border-[#2196f3]/30">
  ◷ Pending
</span>

{/* Suspended / ໂຈະ */}
<span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold
                 bg-[#6b7280]/10 text-[#6b7280] border border-[#6b7280]/30">
  ⊘ Suspended
</span>

{/* Type tag / mineral chip */}
<span className="px-2.5 py-1 rounded-full text-[11px] font-semibold
                 bg-[#f1f0ff] dark:bg-[#312e5f]
                 text-[#4f46e5] dark:text-[#818cf8]
                 border border-[#4f46e5]/20">
  ທອງ
</span>
```

---

### 8.7 Search & Inputs

```tsx
{/* Search field */}
<div className="relative">
  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#9ca3af]" />
  <input
    placeholder="ຄົ້ນຫາ... Search"
    className="w-full h-9 pl-9 pr-3 text-sm rounded-xl
               border border-[#e2e8f0] dark:border-[#2d3348]
               bg-white dark:bg-[#1a1d2e]
               text-[#1e2235] dark:text-white
               placeholder:text-[#9ca3af]
               focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
  />
</div>

{/* Standard input */}
<input
  className="w-full h-9 px-3 text-sm rounded-xl
             border border-[#e2e8f0] dark:border-[#2d3348]
             bg-[#f8faff] dark:bg-[#131627]
             text-[#1e2235] dark:text-white
             placeholder:text-[#9ca3af]
             focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
/>

{/* Select / Dropdown */}
<select className="h-9 px-3 text-[12px] rounded-xl
                   border border-[#e2e8f0] dark:border-[#2d3348]
                   bg-white dark:bg-[#1a1d2e]
                   text-[#1e2235] dark:text-white
                   focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30">
  <option>Option</option>
</select>
```

---

### 8.8 Filter Bar

```tsx
<div className="flex items-center gap-2 flex-wrap
                p-3 bg-[#f8faff] dark:bg-[#131627]
                rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348]">

  <FilterIcon className="w-3 h-3 text-[#9ca3af] flex-shrink-0" />

  <div className="flex items-center gap-1.5 flex-wrap flex-1">
    {filters.map((f, i) => (
      <button key={f.key}
              onClick={() => setActive(f.key)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors
                          ${active === f.key
                            ? 'bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5] border-[#c7d2fe] dark:border-[#4f46e5]/50'
                            : 'bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#6b7280] hover:text-[#4f46e5] hover:border-[#c7d2fe]'}`}>
        {f.label}
      </button>
    ))}
  </div>

  <span className="text-[11px] text-[#9ca3af] ml-auto shrink-0">
    {count} ລາຍການ
  </span>
</div>
```

---

### 8.9 Table

```tsx
{/* Table wrapper */}
<div className="bg-white dark:bg-[#1a1d2e]
                border border-[#e2e8f0] dark:border-[#2d3348]
                rounded-[20px] overflow-hidden shadow-none">
  <table className="w-full">

    {/* Header */}
    <thead>
      <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]
                     bg-[#f8fafc] dark:bg-[#151827]">
        <th className="px-4 py-3 text-left text-[10px] font-bold
                       text-[#6b7280] dark:text-[#8892b0]
                       uppercase tracking-wider whitespace-nowrap">
          Column
        </th>
      </tr>
    </thead>

    {/* Body */}
    <tbody>
      {rows.map((row) => (
        <tr key={row.id}
            className="border-b border-[#e2e8f0] dark:border-[#2d3348]
                       hover:bg-[#f8faff] dark:hover:bg-[#1e2235]/50
                       transition-colors">

          {/* Row number */}
          <td className="px-4 py-3 text-[11px] text-[#9ca3af] font-mono">
            {row.no}
          </td>

          {/* Main text */}
          <td className="px-4 py-3 text-[13px] font-semibold text-[#1e2235] dark:text-white">
            {row.name}
          </td>

          {/* Muted / secondary */}
          <td className="px-4 py-3 text-[12px] text-[#6b7280] dark:text-[#8892b0] font-mono">
            {row.date}
          </td>

          {/* Action button */}
          <td className="px-4 py-3">
            <button className="w-7 h-7 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348]
                               hover:border-[#4f46e5] hover:text-[#4f46e5]
                               flex items-center justify-center text-[#9ca3af] transition-colors">
              <ChevronRightIcon size={13} />
            </button>
          </td>
        </tr>
      ))}
    </tbody>
  </table>
</div>
```

---

### 8.10 Empty State

```tsx
<div className="flex flex-col items-center gap-3 py-16 text-center">
  <div className="w-12 h-12 rounded-[20px] bg-[#f1f0ff] dark:bg-[#312e5f]
                  flex items-center justify-center">
    <GemIcon size={22} className="text-[#4f46e5] dark:text-[#818cf8]" />
  </div>
  <div>
    <p className="text-[14px] font-semibold text-[#1e2235] dark:text-white">
      ບໍ່ພົບຂໍ້ມູນ
    </p>
    <p className="text-[12px] text-[#6b7280] dark:text-[#8892b0] mt-1">
      ລອງປ່ຽນ filter ຫຼື ຄົ້ນຫາໃໝ່
    </p>
  </div>
  <button className="h-9 px-4 rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348]
                     text-[12px] text-[#4f46e5] flex items-center gap-1.5
                     hover:bg-[#eef2ff] transition-colors">
    Reset Filter
  </button>
</div>
```

---

### 8.11 Modal / Dialog

```tsx
{/* Overlay */}
<div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">

  {/* Panel */}
  <div className="bg-white dark:bg-[#1a1d2e]
                  border border-[#e2e8f0] dark:border-[#2d3348]
                  rounded-[20px] w-full max-w-lg shadow-none">

    {/* Header */}
    <div className="flex items-center justify-between
                    px-6 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
      <h3 className="text-[15px] font-bold text-[#1e2235] dark:text-white">
        Modal Title
      </h3>
      <button className="w-7 h-7 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348]
                         flex items-center justify-center text-[#9ca3af]
                         hover:text-[#ff1744] hover:border-[#ff1744]/30 transition-colors">
        ✕
      </button>
    </div>

    {/* Body */}
    <div className="p-6">
      {/* content */}
    </div>

    {/* Footer */}
    <div className="flex items-center justify-end gap-3
                    px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
      <button className="h-9 px-4 rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348]
                         text-[#6b7280] text-[12px] font-semibold
                         hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors">
        Cancel
      </button>
      <button className="h-9 px-4 rounded-[20px] bg-[#4f46e5] hover:bg-[#4338ca]
                         text-white text-[12px] font-semibold transition-colors">
        Confirm
      </button>
    </div>
  </div>
</div>
```

---

## 9. Dark Mode

MTS uses a `.dark` class strategy (not `prefers-color-scheme` media query).

```tsx
// Toggle
document.documentElement.classList.toggle('dark');

// Read
const isDark = document.documentElement.classList.contains('dark');
```

### Token Mapping Quick Reference

| Role | Light hex | Dark hex |
|------|-----------|----------|
| App background | `#f8faff` | `#0f111a` |
| Card surface | `#ffffff` | `#1a1d2e` |
| Table header | `#f8fafc` | `#151827` |
| Modal / Sidebar | `#ffffff` | `#16192a` |
| Border | `#e2e8f0` | `#2d3348` |
| Primary | `#4f46e5` | `#818cf8` |
| Text primary | `#1e2235` | `#e2e8f0` |
| Text secondary | `#6b7280` | `#8892b0` |
| Text muted | `#9ca3af` | `#64748b` |
| Primary tint bg | `#4f46e5`/10% | `#4f46e5`/20% |
| Primary active bg | `#eef2ff` | `#1e1b4b` |
| Success | `#00b248` | `#00e676` |
| Warning | `#ff9100` | `#ffab40` |
| Danger | `#ff1744` | `#ff5252` |

---

## 10. Tailwind Config Integration

### tailwind.config.ts (v4 — Vite)
```ts
// index.css — use @theme inline block to expose CSS vars to Tailwind
@theme inline {
  --color-mtsbackgroundbackground-01: var(--mtsbackgroundbackground-01);
  --color-mtsbackgroundbackground-02: var(--mtsbackgroundbackground-02);
  --color-mtsprimaryprimary-01:       var(--mtsprimaryprimary-01);
  --color-mtsprimaryprimary-02:       var(--mtsprimaryprimary-02);
  --color-mtsprimaryprimary-03:       var(--mtsprimaryprimary-03);
  --color-mtsneutralblack:            var(--mtsneutralblack);
  --color-mtsneutraldark-grey:        var(--mtsneutraldark-grey);
  --color-mtsdangerdanger-01:         var(--mtsdangerdanger-01);

  /* Fonts */
  --font-sans:  var(--app-font-sans);
  --font-serif: var(--app-font-serif);
  --font-mono:  var(--app-font-mono);

  /* Radius */
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);
}
```

### Custom Variant for Dark Mode
```css
@custom-variant dark (&:is(.dark *));
```

### Font Import (Google Fonts / local)
```css
@font-face {
  font-family: 'Noto Sans Lao';
  src: url('/fonts/NotoSansLao-Regular.ttf') format('truetype');
  font-display: swap;
}
```
> Download from: https://fonts.google.com/noto/specimen/Noto+Sans+Lao

---

## 11. Icon System

MTS uses **Lucide React** exclusively.

```bash
npm install lucide-react
# or
pnpm add lucide-react
```

### Standard Icon Sizes

| Context | Size |
|---------|------|
| Button icon | `size={13}` — `size={14}` |
| Inline text icon | `size={14}` — `size={16}` |
| Card icon | `size={15}` — `size={18}` |
| KPI card icon | `size={15}` |
| Empty state icon | `size={22}` |
| Header / nav icon | `size={18}` — `size={20}` |

### Common Icons Used in MTS

| Module | Icons |
|--------|-------|
| Navigation | `LayoutDashboard`, `ChevronRight`, `ChevronDown` |
| Companies | `Building`, `Building2` |
| Licenses | `FileText`, `ShieldCheck` |
| Transport | `Truck`, `Package`, `Route` |
| Finance | `Wallet`, `Coins`, `DollarSign`, `Receipt` |
| Minerals | `Gem`, `Pickaxe`, `Flask` |
| Alerts | `AlertTriangle`, `Bell`, `BellRing` |
| Status | `CheckCircle2`, `XCircle`, `Clock` |
| Actions | `Plus`, `Search`, `Download`, `RefreshCw`, `Filter` |
| AI | `Bot`, `Sparkles` |
| Charts | `BarChart3`, `TrendingUp`, `TrendingDown` |
| Maps | `Map`, `MapPin`, `Satellite` |

---

## 12. Lao Language Notes

### Always use Unicode escape in scripts
When writing Lao text in Node.js build scripts, use unicode escapes to avoid silent encoding corruption:
```js
// BAD  — can corrupt in scripts
const label = "ໃບອະນຸຍາດ";

// SAFE in React TSX (UTF-8 files are fine)
<p>ໃບອະນຸຍາດ</p>
```

### Bilingual helper pattern
```tsx
type Lang = "lo" | "en";
const lo = (lao: string, eng: string) => lang === "lo" ? lao : eng;

// Usage
<p>{lo("ໃບອະນຸຍາດ", "License")}</p>
```

### Common Lao UI strings

| English | Lao |
|---------|-----|
| Loading... | ກຳລັງໂຫຼດ... |
| No data found | ບໍ່ພົບຂໍ້ມູນ |
| Search | ຄົ້ນຫາ |
| Add new | ເພີ່ມໃໝ່ |
| Save | ບັນທຶກ |
| Cancel | ຍົກເລີກ |
| Confirm | ຢືນຢັນ |
| Delete | ລຶບ |
| Edit | ແກ້ໄຂ |
| View detail | ເບິ່ງລາຍລະອຽດ |
| Active | ໃຊ້ງານໄດ້ |
| Expiring | ໃກ້ໝົດ |
| Expired | ໝົດອາຍຸ |
| Suspended | ໂຈະ |
| Pending | ລໍຖ້າ |
| Records | ລາຍການ |
| All | ທັງໝົດ |
| License | ໃບອະນຸຍາດ |
| Company | ບໍລິສັດ |
| Concession | ສຳປະທານ |
| Mineral | ແຮ່ທາດ |
| Transport | ຂົນສົ່ງ |
| Fee | ຄ່າທຳນຽມ |
| Fine | ຄ່າປັບ |
| Tax | ສ່ວຍສາ |
| Revenue | ລາຍຮັບ |
| Province | ແຂວງ |
| District | ເມືອງ |
| Date issued | ວັນທີອອກ |
| Expiry date | ວັນໝົດອາຍຸ |

---

## Quick Reference Card

```
┌─────────────────────────────────────────────────┐
│              MTS TOKEN QUICK REF                │
├──────────────────────┬──────────────────────────┤
│ Primary              │ #4f46e5 / dark:#818cf8   │
│ App BG               │ #f8faff / dark:#0f111a   │
│ Card Surface         │ #fff    / dark:#1a1d2e   │
│ Table Header         │ #f8fafc / dark:#151827   │
│ Border               │ #e2e8f0 / dark:#2d3348   │
│ Text Primary         │ #1e2235 / dark:#e2e8f0   │
│ Text Secondary       │ #6b7280 / dark:#8892b0   │
│ Text Muted           │ #9ca3af                  │
│ Success              │ #00b248 / dark:#00e676   │
│ Warning              │ #ff9100                  │
│ Danger               │ #ff1744                  │
├──────────────────────┼──────────────────────────┤
│ Card Radius          │ rounded-[20px]           │
│ Button Radius        │ rounded-[20px]           │
│ Input Radius         │ rounded-xl               │
│ Badge Radius         │ rounded-full             │
│ Shadow               │ shadow-none              │
│ Navbar Height        │ 64px                     │
│ Font                 │ Noto Sans Lao + Inter    │
└──────────────────────┴──────────────────────────┘
```

---

*MTS Design System · Lao PDR Ministry of Energy & Mines · v1.0*

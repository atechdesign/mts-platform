# MTS (Mineral Tracking System) - Replit Agent Guide

## Overview
MTS is a bilingual (Lao/English) cross-platform mobile application for the Laos Ministry of Public Works and Transport. It serves as a full ERP system for mineral extraction tracking, revenue collection, permit management, and checkpoint operations. The application features an Expo (React Native) frontend and an Express.js backend. It utilizes a glassmorphic UI with gradient backgrounds and a primary brand color of #0035BD.

## User Preferences
Preferred communication style: Simple, everyday language (Lao primary).

## MTS ERP Architecture (V.2026)

### 5-Tab Navigation Structure (All Roles)
Every role uses the same 5-tab MTS structure, with content tailored per role:
1. **Overview** — GIS map + KPI dashboard
2. **Revenue** — Financial hub (Customs, Tax, Royalty, Fees, Concession, Fines)
3. **Workspace** — Field tools (QR Scanner, Production Logs, role-specific tools)
4. **Requests** — Approval hub (Quota, Transport Permits, Sales Notifications) with badge
5. **Profile** — Account, Security, Language

### Role Screen Mappings
| Role | Layout | Tab1 | Tab2 | Tab3 | Tab4 | Tab5 |
|------|--------|------|------|------|------|------|
| Officer/Minister | `(officer)/` | `index` | `reports` | `mywork` | `requests` | `profile` |
| Company | `(tabs)/` | `index` | `payments` | `documents` | `requests` | `profile` |
| Admin/Superadmin | `(admin)/` | `index` | `management` | `messages` | `chatbot` | `profile` |
| Operator | `(operator)/` | `index` | `tasks` | `today` | `reports` | `profile` |

### Role-Specific Colors
- Officer/Minister: `#0035BD` (blue)
- Company: `#0891b2` (cyan)
- Admin: `#0035BD` (blue) — same as officer
- Operator: `#059669` (green)

## System Architecture

### UI/UX Decisions
The application employs a glassmorphic design with theme-aware gradient backgrounds and cards. The primary brand color is #0035BD. It includes a custom theme system supporting dark/light modes, Noto Sans Lao font, and a dedicated `LaoText` component for bilingual content.

### Technical Implementations
- **Frontend**: Built with Expo SDK 54 and React Native 0.81, using `expo-router` for file-based routing.
- **State Management**: TanStack React Query for server state; React Context for auth, theme, language, modules, and notifications.
- **Authentication**: Client-side token-based authentication with `AsyncStorage` and role-based routing.
- **Language System**: Bilingual (Lao/English) via `useLanguage()` hook. `lo = language === "lo"` pattern throughout.
- **Styling**: Custom StyleSheet with glassmorphic elements and theme-aware gradients. Web insets: 67px top, 34px bottom.
- **Backend**: Express.js server with Node.js and TypeScript, exposing RESTful APIs on port 5000.
- **Database**: PostgreSQL managed with Drizzle ORM.

### Key Screens Per Role

#### Officer (`app/(officer)/`)
- `index.tsx` — GIS/LaoPDRMap + national KPI dashboard
- `reports.tsx` — Revenue Hub: 6 categories (Customs, Tax, Royalty, Fees, Concession, Fines), bar charts, risk scores
- `mywork.tsx` — Workspace: QR Scanner modal, Production Log modal, 4+4 tool grid
- `requests.tsx` — Approval Hub: quota/sales/transport requests, AI risk scores pre-populated, approve/reject actions

#### Company (`app/(tabs)/`)
- `index.tsx` — Company concessions GIS overview, active licenses, payments, requests summary
- `payments.tsx` — Revenue & Obligations: royalty/customs/tax/fee/concession with due dates, overdue alerts, payment history
- `documents.tsx` — Workspace: Permit tools (quota apply, LP, sales notify, license renew), Production reporting, Document upload
- `requests.tsx` — My Requests: quota/transport/sales/license with approval timeline modal, search + filter

#### Admin (`app/(admin)/`)
- `index.tsx` — National KPI dashboard, province summary, revenue chart
- `management.tsx` — National Revenue: 6-category breakdown, province share bars, period filters (week/month/quarter/year)
- `messages.tsx` — Admin Workspace: User/Permission tools, Mineral admin tools, System tools (3 sections × 4 tools)
- `chatbot.tsx` — All Requests: AI risk scores, approve/reject actions, high-risk red-border flags, detail modal

#### Operator (`app/(operator)/`)
- `index.tsx` — Active trucks, checkpoint status, activity log
- `tasks.tsx` — Checkpoint Revenue: bar chart, checkpoint breakdown, recent transactions with AI risk
- `today.tsx` — Workspace: Checkpoint tools (QR scan, weigh bridge, manifest, gate control), Field tools, QR scan modal
- `reports.tsx` — Requests: quota/transport/sales requests with AI risk, category filters, detail modal

### Key Reusable Components
- `GradientBackground` — full-screen gradient wrapper
- `GlassCard` — glassmorphic card container
- `LaoText` (imported as `Text`) — bilingual text component
- `LaoPDRMap` — Laos province GIS map
- `useTheme()` — `{ colors, isDark }`
- `useLanguage()` — `{ language }` → `lo = language === "lo"`
- `useSafeAreaInsets()` — safe area handling
- `LinearGradient` — hero cards and summary strips

### AI Features
- AI compliance check in Officer Requests (`/api/ai/compliance-check`)
- AI risk scores pre-populated on all request items (low/medium/high with score 0-100)
- Color coding: low=green, medium=amber, high=red
- High-risk requests show red left border in admin/officer views

## Workflows
- `Start Backend` — Express server on port 5000 (`npm run server:dev`)
- `Start Frontend` — Expo dev server on port 8081 (`npm run expo:dev`)
- HMR handles most code changes automatically

## External Dependencies

### Core Services
- **PostgreSQL**: Primary database.
- **Replit Environment**: For configuration and deployment.

### Key NPM Packages
- **expo**: Frontend framework (SDK 54)
- **express**: Backend server framework
- **drizzle-orm** + **drizzle-kit**: ORM for database interactions
- **pg**: PostgreSQL client driver
- **@tanstack/react-query**: Frontend data fetching and caching
- **react-native-reanimated**: UI animations
- **@react-native-async-storage/async-storage**: Client-side data persistence
- **expo-notifications**: Push and local notifications
- **expo-linear-gradient**, **expo-blur**, **expo-haptics**: UI enhancements
- **react-native-svg**: SVG bar charts (Rect, G, Text as SvgText)
- **@expo/vector-icons** (Ionicons): All icons throughout the app

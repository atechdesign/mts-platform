# Project Overview - MTS Exporter Frontend

> **Note for GitHub Copilot**: This document provides comprehensive project structure and setup information. Use this context when suggesting code related to project configuration, dependencies, or folder structure.

## About the Project
MTS Exporter Frontend เป็น modern data export interface สำหรับระบบ MTS ที่สร้างด้วย Next.js พร้อมระบบ authentication และการจัดการการ export ข้อมูลต่างๆ ผ่าน API เท่านั้น

## Tech Stack

### Core Technologies
- **Framework**: Next.js 15+ (App Router)
- **Runtime**: React 18+
- **Language**: TypeScript 5+ (Strict mode เสมอ)
- **Data Layer**: API-first approach (ไม่มี direct database access)
- **Authentication**: JWT-based authentication with secure tokens

### UI & Styling
- **UI Framework**: Material-UI (MUI) v5+ for component library
- **Styling**: MUI's emotion-based styling system + Tailwind CSS for utilities
- **Design System**: MUI theming with custom admin design tokens
- **Components**: MUI components customized for admin interface
- **State Management**: Redux Toolkit (RTK) with RTK Query for server state
- **Local State**: React hooks และ Context API สำหรับ local component state
- **Forms**: React Hook Form with MUI form components
- **Internationalization**: Multi-language support (Lao, English) with react-i18next

### Additional Services
- **API Communication**: RTK Query for data fetching with caching
- **State Persistence**: Redux Persist for state hydration
- **DevTools**: Redux DevTools for debugging
- **Export Processing**: File generation and download management
- **Data Streaming**: Large dataset export handling
- **Deployment**: Production-ready deployment configuration
- **Monitoring**: Error tracking and performance monitoring

## Project Structure

```
mts-exporter-frontend/
├── src/
│   ├── app/                    # Next.js app router pages
│   │   ├── (auth)/             # Auth pages (login, register)
│   │   ├── dashboard/          # Dashboard pages
│   │   ├── exports/            # Export management pages
│   │   ├── data-sources/       # Data source configuration pages
│   │   ├── templates/          # Export template management pages
│   │   ├── history/            # Export history and logs pages
│   │   ├── settings/           # System settings pages
│   │   ├── layout.tsx          # Root layout with exporter navigation
│   │   ├── page.tsx            # Dashboard home page
│   │   └── loading.tsx         # Global loading component
│   │
│   ├── features/               # Feature-based modules
│   │   ├── auth/               # Authentication & Authorization
│   │   │   ├── components/     # LoginForm, AuthGuard
│   │   │   ├── hooks/          # useAuth, usePermissions
│   │   │   └── services/       # authService (API calls)
│   │   ├── dashboard/          # Dashboard & Analytics
│   │   │   ├── components/     # StatsCard, ExportStatusWidget
│   │   │   ├── hooks/          # useDashboardData
│   │   │   └── services/       # dashboardService (API calls)
│   │   ├── exports/            # Export Management
│   │   │   ├── components/     # ExportTable, ExportForm, ExportModal
│   │   │   ├── hooks/          # useExports, useExportActions
│   │   │   └── services/       # exportService (API calls)
│   │   ├── data-sources/       # Data Source Configuration
│   │   │   ├── components/     # DataSourceTable, DataSourceForm
│   │   │   ├── hooks/          # useDataSources
│   │   │   └── services/       # dataSourceService (API calls)
│   │   ├── templates/          # Export Template Management
│   │   │   ├── components/     # TemplateTable, TemplateEditor
│   │   │   ├── hooks/          # useTemplates
│   │   │   └── services/       # templateService (API calls)
│   │   ├── history/            # Export History & Logs
│   │   │   ├── components/     # HistoryTable, LogViewer
│   │   │   ├── hooks/          # useExportHistory
│   │   │   └── services/       # historyService (API calls)
│   │   └── settings/           # System Settings
│   │       ├── components/     # SettingsForm, ConfigPanel
│   │       ├── hooks/          # useSettings
│   │       └── services/       # settingsService (API calls)
│   │
│   ├── shared/                 # Shared resources
│   │   ├── components/         # Common UI components
│   │   │   ├── ui/             # MUI-based components (Button, Card, Input, etc.)
│   │   │   ├── layout/         # MUI layout components (Sidebar, Header, Navigation)
│   │   │   ├── forms/          # MUI form components with validation
│   │   │   ├── data/           # MUI DataGrid, Tables, Pagination, Filters
│   │   │   └── feedback/       # MUI feedback components (Alerts, Snackbars, etc.)
│   │   ├── constants/          # App constants and configurations
│   │   ├── contexts/           # React contexts (Auth, Theme, Language, etc.)
│   │   ├── hooks/              # Common hooks และ RTK Query hooks
│   │   ├── store/              # Redux store configuration
│   │   │   ├── index.ts        # Store setup and configuration
│   │   │   ├── rootReducer.ts  # Root reducer combining all slices
│   │   │   ├── middleware.ts   # Custom middleware setup
│   │   │   └── slices/         # Redux slices
│   │   │       ├── authSlice.ts       # Authentication state
│   │   │       ├── uiSlice.ts         # UI state (sidebar, modals, etc.)
│   │   │       ├── settingsSlice.ts   # App settings
│   │   │       └── api/               # RTK Query API slices
│   │   │           ├── baseApi.ts     # Base API configuration
│   │   │           ├── authApi.ts     # Auth endpoints
│   │   │           ├── exportsApi.ts  # Export endpoints
│   │   │           ├── dataSourcesApi.ts # Data source endpoints
│   │   │           ├── templatesApi.ts   # Template endpoints
│   │   │           └── historyApi.ts     # Export history endpoints
│   │   ├── i18n/               # Internationalization
│   │   │   ├── locales/        # Translation files
│   │   │   │   ├── lo/         # Lao translations
│   │   │   │   │   ├── common.json
│   │   │   │   │   ├── auth.json
│   │   │   │   │   ├── dashboard.json
│   │   │   │   │   ├── exports.json
│   │   │   │   │   ├── templates.json
│   │   │   │   │   ├── history.json
│   │   │   │   │   └── errors.json
│   │   │   │   └── en/         # English translations
│   │   │   │       ├── common.json
│   │   │   │       ├── auth.json
│   │   │   │       ├── dashboard.json
│   │   │   │       ├── exports.json
│   │   │   │       ├── templates.json
│   │   │   │       ├── history.json
│   │   │   │       └── errors.json
│   │   │   ├── config.ts       # i18next configuration
│   │   │   └── resources.ts    # Translation resources
│   │   ├── services/           # Shared API services and utilities
│   │   ├── theme/              # MUI theme configuration
│   │   │   ├── index.ts        # Main theme configuration
│   │   │   ├── palette.ts      # Color palette for exporter interface
│   │   │   ├── typography.ts   # Typography settings
│   │   │   ├── components.ts   # MUI component overrides
│   │   │   └── breakpoints.ts  # Responsive breakpoints
│   │   ├── types/              # TypeScript types and interfaces
│   │   └── utils/              # Utility functions
│   │       ├── api.ts          # API client configuration
│   │       ├── auth.ts         # Auth utilities
│   │       ├── date.ts         # Date formatting utilities
│   │       ├── export.ts       # Export utilities and helpers
│   │       ├── format.ts       # Data formatting utilities
│   │       ├── i18n.ts         # i18n utilities
│   │       ├── mui.ts          # MUI utilities and helpers
│   │       └── validation.ts   # Validation schemas
│   │
│   └── styles/                 # Global styles
│       ├── globals.css         # Global CSS with Tailwind
│       ├── components.css      # Component-specific styles
│       └── exporter.css        # Exporter-specific styles
│
├── public/                     # Static files
│   ├── icons/                  # Exporter interface icons
│   ├── images/                 # Static images
│   └── favicon.ico             # Favicon
│
├── docs/                       # Documentation
│   ├── api.md                  # API documentation
│   ├── deployment.md           # Deployment guide
│   └── development.md          # Development guide
│
└── config/                     # Configuration files
    ├── env.ts                  # Environment configuration
    └── constants.ts            # App-wide constants
```

## Key Features

### Export Dashboard
- Real-time export status และ progress tracking
- Interactive charts และ export statistics visualization
- Customizable dashboard widgets
- Quick access to export actions
- System health monitoring

### Export Management
- Export job CRUD operations (Create, Read, Update, Delete)
- Template-based export configuration
- Export scheduling และ automation
- Bulk export operations
- Export progress tracking และ notifications

### Data Source Management
- Data source configuration และ connection management
- Support for multiple database types
- Connection testing และ validation
- Data preview และ schema inspection
- Data source access control

### Template & Format Management
- Export template creation และ management
- Multiple output formats (CSV, Excel, JSON, XML, PDF)
- Custom field mapping และ transformation
- Template versioning และ history
- Reusable template library

### Export History & Monitoring
- Complete export history และ audit trail
- Export job logs และ error tracking
- Performance metrics และ statistics
- Download management และ file retention
- Export success/failure notifications

### Security & Authentication
- JWT-based secure authentication
- Role-based access control (RBAC)
- Session management
- API security with proper validation
- Audit logs สำหรับ export activities

### Performance & UX
- Fast page loads with optimized bundles
- MUI responsive design สำหรับ all devices
- MUI loading states (Skeleton, CircularProgress) และ feedback components
- Error boundaries และ graceful error handling with MUI alerts
- MUI DataGrid with infinite scroll และ pagination
- Multi-language support (Lao/English) with automatic language detection
- Material Design principles for consistent UX
- Large dataset handling with streaming และ chunking

### Internationalization Features
- **Language Support**: ລາວ (Lao) และ English
- **Auto Detection**: ตรวจจับภาษาจาก browser preference
- **RTL Support**: รองรับการแสดงผลแบบ Right-to-Left (สำหรับอนาคต)
- **Date/Number Formatting**: รูปแบบวันที่และตัวเลขตามภาษา
- **Translation Management**: จัดการคำแปลแบบ namespace
- **Fallback System**: ระบบ fallback เมื่อไม่มีคำแปล

## Environment Variables

```bash
# Required environment variables
NEXT_PUBLIC_API_URL=             # Backend API URL
NEXT_PUBLIC_APP_URL=             # Frontend application URL
JWT_SECRET=                      # JWT signing secret (32+ characters)
REFRESH_TOKEN_SECRET=            # Refresh token secret

# Optional environment variables
NEXT_PUBLIC_GA_ID=               # Google Analytics ID
NEXT_PUBLIC_SENTRY_DSN=          # Sentry error tracking DSN
NODE_ENV=                        # Environment (development/production)
NEXT_PUBLIC_APP_VERSION=         # Application version

# Internationalization
NEXT_PUBLIC_DEFAULT_LOCALE=      # Default language (lo/en)
NEXT_PUBLIC_SUPPORTED_LOCALES=   # Supported languages (lo,en)

# Development only
NEXT_PUBLIC_MOCK_API=            # Enable mock API for development (true/false)
NEXT_PUBLIC_DEBUG=               # Enable debug mode (true/false)
```

## Development Commands

```bash
# Development
npm run dev          # Development server
npm run build        # Production build
npm run start        # Production server
npm run lint         # ESLint with TypeScript support
npm run lint:fix     # Auto-fix ESLint issues
npm run type-check   # TypeScript type checking

# Testing
npm run test         # Run all tests
npm run test:watch   # Run tests in watch mode
npm run test:coverage # Generate test coverage report
npm run test:e2e     # Run end-to-end tests

# Code Quality
npm run format       # Format code with Prettier
npm run format:check # Check code formatting
npm run audit        # Security audit
npm run analyze      # Bundle analyzer

# Internationalization
npm run i18n:extract # Extract translation keys from code
npm run i18n:sync    # Sync translation files
npm run i18n:validate # Validate translation completeness

# MUI Development
npm run mui:theme    # Generate MUI theme TypeScript definitions
npm run mui:icons    # Optimize MUI icons bundle

# Redux Development
npm run redux:devtools # Open Redux DevTools
npm run redux:reset    # Reset persisted state (for development)

# Development utilities
npm run clean        # Clean build artifacts
npm run mock-api     # Start mock API server for development
npm run storybook    # Start Storybook for MUI component development
```

## Redux State Management Overview

### Global State Structure
```typescript
interface RootState {
  auth: AuthState;           // User authentication state
  ui: UIState;               // UI state (modals, sidebar, etc.)
  settings: SettingsState;   // App settings and preferences
  api: ApiState;             // RTK Query cache and loading states
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  permissions: string[];
  loading: boolean;
}

interface UIState {
  sidebarOpen: boolean;
  activeModal: string | null;
  notifications: Notification[];
  theme: 'light' | 'dark';
  language: SupportedLanguage;
}
```

### RTK Query API Structure
```
authApi              # Authentication endpoints
├── login            # POST /api/auth/login
├── logout           # POST /api/auth/logout
├── refresh          # POST /api/auth/refresh
└── getCurrentUser   # GET /api/auth/me

usersApi             # User management
├── getUsers         # GET /api/users (with caching)
├── getUserById      # GET /api/users/:id
├── createUser       # POST /api/users
├── updateUser       # PUT /api/users/:id
└── deleteUser       # DELETE /api/users/:id

productsApi          # Product management
ordersApi            # Order management
reportsApi           # Reporting endpoints
settingsApi          # System settings
```

### State Management Principles
- **Redux Toolkit**: ใช้ RTK เป็นหลักสำหรับ global state
- **RTK Query**: จัดการ server state และ caching
- **Local State**: ใช้ React hooks สำหรับ component-level state
- **Persistence**: ใช้ Redux Persist สำหรับ state hydration
- **DevTools**: ใช้ Redux DevTools สำหรับ debugging

## Development Workflow

### Branch Strategy
- `main` - Production branch
- `develop` - Development branch
- `feature/*` - Feature branches
- `content/*` - Content update branches
- `fix/*` - Bug fix branches

### Commit Convention
```
<type>(<scope>): <subject>

Types: feat, fix, docs, style, refactor, test, perf
Scopes: auth, users, products, orders, dashboard, reports, settings, ui

Examples:
feat(users): add bulk user operations
fix(auth): resolve token refresh issue
refactor(dashboard): improve chart performance
test(orders): add order processing tests
```

## Component Development

### Component Guidelines
- **Reusable Components**: สร้าง components ที่ใช้ซ้ำได้
- **TypeScript Props**: ใช้ TypeScript interfaces สำหรับ props
- **Error Boundaries**: จัดการ errors อย่างเหมาะสม
- **Loading States**: แสดง loading indicators
- **Accessibility**: ใช้ ARIA attributes และ semantic HTML

### Form Handling
- **React Hook Form**: ใช้สำหรับ form management
- **Validation**: Zod schemas สำหรับ validation
- **Error Messages**: แสดง error messages ที่เข้าใจง่าย
- **Submit States**: จัดการ loading และ success states

## Quick Start Guide

```bash
# 1. Clone repository
git clone <repository-url>
cd mts-admin-frontend

# 2. Install dependencies
npm install

# 3. Setup environment variables
cp .env.example .env.local
# Edit .env.local with your API endpoints and secrets

# 4. Start development server
npm run dev

# 5. (Optional) Start with mock API for development
npm run mock-api  # In separate terminal
NEXT_PUBLIC_MOCK_API=true npm run dev
```

## Production Deployment

### Pre-deployment Checklist
- [ ] Environment variables configured สำหรับ production
- [ ] API endpoints tested และ accessible
- [ ] Authentication system working properly
- [ ] Security headers configured
- [ ] HTTPS enforced
- [ ] Error monitoring setup (Sentry)
- [ ] Performance monitoring active
- [ ] Build optimization completed

### Performance Targets
- **Lighthouse Score**: 90+ for all metrics
- **Core Web Vitals**: All green
- **Time to First Byte**: < 300ms
- **First Contentful Paint**: < 2s
- **Largest Contentful Paint**: < 3s
- **Cumulative Layout Shift**: < 0.1

## 🚨 สำคัญ: API-First Architecture

### หลักการสำคัญ
1. **ห้ามเรียก Database โดยตรง**: Frontend จะเรียก API เท่านั้น
2. **ใช้ API Services**: ทุก data operation ผ่าน API services
3. **Error Handling**: จัดการ API errors อย่างเหมาะสม
4. **Authentication**: ใช้ JWT tokens สำหรับ security
5. **Caching**: ใช้ client-side caching เพื่อ performance

Remember: MTS Admin Frontend เป็น modern, secure admin dashboard ที่ใช้ API-first approach เสมอ. ให้ความสำคัญกับ security, performance และ user experience ในทุกการตัดสินใจ.

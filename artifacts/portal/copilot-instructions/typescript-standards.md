# TypeScript & Coding Standards - MTS Exporter Frontend

> **Note for GitHub Copilot**: This document defines TypeScript conventions, naming standards, and coding practices. Use these standards when generating TypeScript code, interfaces, or type definitions.

## TypeScript Configuration

### Strict Mode Requirements

```json
// tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "noImplicitReturns": true,
    "noImplicitThis": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true
  }
}
```

## Naming Conventions

### Components

```typescript
// PascalCase for React components
export default function ExportCard() {}
export default function ExportForm() {}
export default function DataSourceModal() {}
export default function TemplateEditor() {}

// Component files should match component names
// ExportCard.tsx, ExportForm.tsx, DataSourceModal.tsx, TemplateEditor.tsx
```

### Functions & Hooks

```typescript
// camelCase for functions
function formatDate(date: Date): string {}
function calculateExportProgress(current: number, total: number): number {}
function validateExportConfig(config: ExportConfig): boolean {}

// camelCase for custom hooks (must start with 'use')
export function useExports() {}
export function useDataSources() {}
export function useTemplates() {}
export function useExportHistory() {}
export function useLocalStorage() {}

// camelCase for utility functions
export function debounce() {}
export function throttle() {}
```

### Constants

```typescript
// UPPER_SNAKE_CASE for constants
const MAX_UPLOAD_SIZE = 5 * 1024 * 1024; // 5MB
const API_ENDPOINTS = {
  EXPORTS: "/api/exports",
  DATA_SOURCES: "/api/data-sources",
  TEMPLATES: "/api/templates",
  HISTORY: "/api/history",
  AUTH: "/api/auth",
} as const;

const DEFAULT_PAGINATION = {
  LIMIT: 20,
  MAX_LIMIT: 100,
} as const;
```

### Interfaces & Types

```typescript
// PascalCase for interfaces and types
interface ExportData {
  id: string;
  name: string;
  description: string;
  status: ExportStatus;
  format: ExportFormat;
  progress: number;
  createdAt: Date;
  completedAt?: Date;
}

interface DataSource {
  id: string;
  name: string;
  type: DataSourceType;
  connection: ConnectionConfig;
  isActive: boolean;
}

interface ExportTemplate {
  id: string;
  name: string;
  format: ExportFormat;
  fields: FieldMapping[];
  filters: FilterConfig[];
}

type ExportStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";
type ExportFormat = "csv" | "excel" | "json" | "xml" | "pdf";
type DataSourceType = "mysql" | "postgresql" | "mongodb" | "api" | "file";
type UserRole = "admin" | "operator" | "viewer";

// Internationalization types
type SupportedLanguage = "lo" | "en";
type TranslationNamespace =
  | "common"
  | "auth"
  | "dashboard"
  | "exports"
  | "templates"
  | "history"
  | "settings"
  | "errors";

interface TranslationKey {
  [key: string]: string | TranslationKey;
}

interface LanguageResource {
  [namespace: string]: TranslationKey;
}

// MUI Theme types
type AdminThemeMode = "light" | "dark";
type AdminColor =
  | "primary"
  | "secondary"
  | "error"
  | "warning"
  | "info"
  | "success";
type MuiSize = "small" | "medium" | "large";
type MuiVariant = "text" | "outlined" | "contained";

interface AdminThemeConfig {
  mode: AdminThemeMode;
  primaryColor: string;
  secondaryColor: string;
  borderRadius: number;
  spacing: number;
}

// MUI Component Props types
interface AdminCardProps {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  loading?: boolean;
  elevation?: number;
}

interface AdminTableColumn<T = any> {
  field: keyof T;
  headerName: string;
  width?: number;
  sortable?: boolean;
  filterable?: boolean;
  renderCell?: (params: any) => ReactNode;
}

// Redux types
interface RootState {
  auth: AuthState;
  ui: UIState;
  settings: SettingsState;
  api: ApiState;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  permissions: string[];
  loading: boolean;
  error: string | null;
}

interface UIState {
  sidebarOpen: boolean;
  activeModal: string | null;
  notifications: Notification[];
  theme: "light" | "dark";
  language: SupportedLanguage;
  loading: Record<string, boolean>;
}

// RTK Query types
interface ApiResponse<T> {
  data: T;
  message?: string;
  success: boolean;
}

interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface ApiError {
  status: number;
  data: {
    message: string;
    errors?: Record<string, string[]>;
  };
}

// Mutation types
interface CreateExportRequest {
  name: string;
  description?: string;
  templateId: string;
  dataSourceId: string;
  format: ExportFormat;
  filters?: FilterConfig[];
}

interface UpdateExportRequest {
  name?: string;
  description?: string;
  status?: ExportStatus;
}

interface CreateDataSourceRequest {
  name: string;
  type: DataSourceType;
  connection: ConnectionConfig;
}

interface CreateTemplateRequest {
  name: string;
  format: ExportFormat;
  fields: FieldMapping[];
  filters?: FilterConfig[];
}

// Use 'I' prefix for interfaces if needed for disambiguation
interface IExportService {
  getExports(): Promise<ExportData[]>;
  createExport(data: CreateExportRequest): Promise<ExportData>;
}

// Use 'T' prefix for generic type parameters
interface Repository<TEntity> {
  findById(id: string): Promise<TEntity | null>;
}
```

### Enums

```typescript
// PascalCase for enum names, UPPER_SNAKE_CASE for values
enum ExportStatus {
  PENDING = "PENDING",
  RUNNING = "RUNNING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
  CANCELLED = "CANCELLED",
}

enum ExportFormat {
  CSV = "CSV",
  EXCEL = "EXCEL",
  JSON = "JSON",
  XML = "XML",
  PDF = "PDF",
}

enum DataSourceType {
  MYSQL = "MYSQL",
  POSTGRESQL = "POSTGRESQL",
  MONGODB = "MONGODB",
  API = "API",
  FILE = "FILE",
}

enum UserRole {
  ADMIN = "ADMIN",
  OPERATOR = "OPERATOR",
  VIEWER = "VIEWER",
}
```

## File Naming Conventions

### Components

```
components/ExportCard.tsx         # React components - PascalCase
components/ExportForm.tsx
components/DataSourceModal.tsx
components/TemplateEditor.tsx
components/ui/Button.tsx
```

### Hooks

```
hooks/useExports.ts               # Custom hooks - camelCase
hooks/useDataSources.ts
hooks/useTemplates.ts
hooks/useExportHistory.ts
hooks/useAuth.ts
hooks/useLocalStorage.ts
```

### Services & Utils

```
services/exportService.ts         # Services - camelCase
services/dataSourceService.ts
services/templateService.ts
services/authService.ts
utils/formatDate.ts               # Utilities - camelCase
utils/exportUtils.ts
utils/validation.ts
```

### Pages & API Routes

```
pages/exports/index.tsx           # Pages - lowercase
pages/data-sources/index.tsx
api/exports/[id]/route.ts         # API routes - lowercase
app/exports/[id]/page.tsx         # App router - lowercase
app/templates/page.tsx
```

## Type Safety Rules

### 1. Avoid `any` Type

```typescript
// ❌ Bad - using any
function processData(data: any): any {
  return data.someProperty;
}

// ✅ Good - using proper types
interface ProcessableData {
  someProperty: string;
}

function processData(data: ProcessableData): string {
  return data.someProperty;
}

// ✅ Good - using generics when type is unknown
function processData<T>(data: T): T {
  return data;
}
```

### 2. Explicit Return Types

```typescript
// ✅ Always define return types for functions
function formatDate(date: Date): string {
  return date.toLocaleDateString();
}

async function fetchPosts(): Promise<Post[]> {
  const response = await fetch("/api/posts");
  return response.json();
}

// ✅ For complex return types
type PostWithStats = Post & {
  stats: {
    views: number;
    likes: number;
    comments: number;
  };
};

function enrichPostWithStats(post: Post): PostWithStats {
  return {
    ...post,
    stats: {
      views: 0,
      likes: 0,
      comments: 0,
    },
  };
}
```

### 3. Prefer Interfaces over Types

```typescript
// ✅ Good - use interfaces for object shapes
interface PostData {
  id: string;
  title: string;
  content: string;
  author: AuthorData;
}

interface AuthorData {
  id: string;
  name: string;
  email: string;
}

// ✅ Use types for unions, primitives, and computed types
type Status = "loading" | "success" | "error";
type PostKeys = keyof PostData;
type PartialPost = Partial<PostData>;
```

### 4. Use Utility Types

```typescript
// Leverage TypeScript utility types
type CreatePostData = Omit<PostData, "id" | "createdAt" | "updatedAt">;
type UpdatePostData = Partial<Pick<PostData, "title" | "content" | "status">>;

interface PostResponse {
  data: PostData;
  meta: {
    total: number;
    page: number;
  };
}

// Extract types from existing interfaces
type PostMeta = PostResponse["meta"];
```

## Component Structure Template

### Standard Component Structure with i18n

```typescript
'use client'; // Only if needed (client components)

// 1. React/Next.js imports
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';

// 2. Third-party library imports
import { toast } from 'sonner';

// 3. Internal imports (absolute paths)
import { UserService } from '@/features/users/services/userService';
import { formatDate } from '@/shared/utils/formatDate';
import { AdminCard } from '@/shared/components/ui/AdminCard';
import { useTranslation } from '@/shared/hooks/useTranslation';
import { useLanguage } from '@/shared/contexts/LanguageContext';
import { useTheme } from '@/shared/hooks/useTheme';

// 4. MUI imports
import {
  Button,
  TextField,
  Box,
  Stack,
  Typography,
  CircularProgress
} from '@mui/material';

// 5. Redux imports
import { useAppDispatch, useAppSelector } from '@/shared/hooks/redux';
import { useGetUsersQuery, useCreateUserMutation } from '@/shared/store/api/usersApi';
import { openModal, addNotification } from '@/shared/store/slices/uiSlice';

// 6. Relative imports
import './ComponentName.css';

// 7. Types/Interfaces with i18n, MUI, and Redux support
interface ComponentProps {
  title?: string; // Optional since we might use translation
  onClose: () => void;
  variant?: 'default' | 'large';
  className?: string;
  namespace?: TranslationNamespace; // For specific translation namespace
}

// 8. Component with internationalization, MUI, and Redux
export default function ComponentName({
  title,
  onClose,
  variant = 'default',
  className,
  namespace = 'common'
}: ComponentProps) {
  // 9. Hooks (in order of dependency)
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);
  const { sidebarOpen } = useAppSelector((state) => state.ui);

  // RTK Query hooks
  const { data: users, isLoading, error } = useGetUsersQuery({ page: 1, limit: 25 });
  const [createUser, { isLoading: isCreating }] = useCreateUserMutation();

  // Other hooks
  const { t } = useTranslation(namespace);
  const { currentLanguage } = useLanguage();
  const { theme, isMobile, getSpacing } = useTheme();
  const [localState, setLocalState] = useState('');

  // 10. Effects
  useEffect(() => {
    // Effect logic
  }, []);

  // 11. Callbacks and handlers with Redux actions
  const handleCreateUser = useCallback(async (userData: CreateUserRequest) => {
    try {
      await createUser(userData).unwrap();
      dispatch(addNotification({
        type: 'success',
        message: t('users.createSuccess'),
      }));
      onClose();
    } catch (err) {
      dispatch(addNotification({
        type: 'error',
        message: t('users.createError'),
      }));
    }
  }, [createUser, dispatch, t, onClose]);

  const handleOpenModal = useCallback(() => {
    dispatch(openModal('create-user'));
  }, [dispatch]);

  // 12. Early returns with loading states from RTK Query
  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" p={getSpacing(3)}>
        <CircularProgress />
        <Typography variant="body2" sx={{ ml: 2 }}>
          {t('loading.users')}
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <AdminCard>
        <Box textAlign="center" p={getSpacing(2)}>
          <Typography color="error" gutterBottom>
            {t('errors.loadFailed')}
          </Typography>
          <Button variant="outlined" onClick={() => window.location.reload()}>
            {t('actions.retry')}
          </Button>
        </Box>
      </AdminCard>
    );
  }

  if (!isAuthenticated) {
    return (
      <AdminCard>
        <Typography color="error" textAlign="center">
          {t('errors.unauthorized')}
        </Typography>
      </AdminCard>
    );
  }

  // 13. Main render with Redux state and MUI
  return (
    <AdminCard
      title={
        <Stack direction="row" alignItems="center" spacing={1}>
          <Typography variant="h5" component="h1">
            {title || t('title')}
          </Typography>
          <Typography variant="caption" color="textSecondary">
            ({users?.pagination.total || 0} {t('users.total')})
          </Typography>
        </Stack>
      }
      action={
        <Stack direction={isMobile ? 'column' : 'row'} spacing={1} alignItems="center">
          <Button
            variant="contained"
            onClick={handleOpenModal}
            disabled={isCreating}
            startIcon={isCreating ? <CircularProgress size={16} /> : undefined}
          >
            {t('users.create')}
          </Button>
        </Stack>
      }
    >
      <Box sx={{ p: getSpacing(2) }}>
        <Typography variant="body1" color="textSecondary" gutterBottom>
          {t('welcome', { name: user?.name })} - {t('currentLanguage')}: {currentLanguage === 'lo' ? 'ລາວ' : 'English'}
        </Typography>

        {/* Display users data */}
        {users?.data.map((user) => (
          <Box key={user.id} sx={{ mb: 1 }}>
            <Typography variant="body2">
              {user.name} - {user.email}
            </Typography>
          </Box>
        ))}
      </Box>
    </AdminCard>
  );
}
```

### Custom Hook Structure

```typescript
// hooks/useCustomHook.ts
import { useState, useEffect, useCallback } from "react";

interface UseCustomHookOptions {
  enabled?: boolean;
  refetchInterval?: number;
}

interface UseCustomHookReturn {
  data: DataType | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useCustomHook(
  param: string,
  options: UseCustomHookOptions = {}
): UseCustomHookReturn {
  const { enabled = true, refetchInterval } = options;

  const [data, setData] = useState<DataType | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!enabled) return;

    try {
      setLoading(true);
      setError(null);

      const result = await api.fetchData(param);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  }, [param, enabled]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Auto-refetch interval
  useEffect(() => {
    if (!refetchInterval || !enabled) return;

    const interval = setInterval(fetchData, refetchInterval);
    return () => clearInterval(interval);
  }, [fetchData, refetchInterval, enabled]);

  const refetch = useCallback(() => {
    fetchData();
  }, [fetchData]);

  return {
    data,
    loading,
    error,
    refetch,
  };
}
```

## Code Quality Standards

### 1. JSDoc Comments

````typescript
/**
 * Calculate the estimated reading time for a given text
 * @param text - The text content to analyze
 * @param wordsPerMinute - Average reading speed (default: 200 WPM)
 * @returns Reading time in minutes, rounded up to nearest minute
 *
 * @example
 * ```typescript
 * const readingTime = calculateReadingTime("Hello world...", 200);
 * console.log(readingTime); // 1
 * ```
 */
function calculateReadingTime(
  text: string,
  wordsPerMinute: number = 200
): number {
  const wordCount = text.trim().split(/\s+/).length;
  return Math.ceil(wordCount / wordsPerMinute);
}

/**
 * Custom hook for managing posts with pagination and filtering
 * @param options - Configuration options for fetching posts
 * @returns Object containing posts data, loading state, and utility functions
 */
export function usePosts(options: PostListOptions = {}): UsePostsReturn {
  // Implementation
}
````

### 2. Error Handling

```typescript
// ✅ Proper error handling with specific error types
class ValidationError extends Error {
  constructor(
    message: string,
    public field: string,
    public code: string
  ) {
    super(message);
    this.name = "ValidationError";
  }
}

class NetworkError extends Error {
  constructor(
    message: string,
    public status: number,
    public statusText: string
  ) {
    super(message);
    this.name = "NetworkError";
  }
}

// Service with proper error handling
export class PostService {
  static async createPost(data: CreatePostData): Promise<Post> {
    try {
      const response = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new NetworkError(
          "Failed to create post",
          response.status,
          response.statusText
        );
      }

      return response.json();
    } catch (error) {
      // Re-throw known errors
      if (error instanceof NetworkError) {
        throw error;
      }

      // Wrap unknown errors
      throw new Error(
        error instanceof Error ? error.message : "Unknown error occurred"
      );
    }
  }
}
```

### 3. State Management

```typescript
// ✅ Prefer specific state over general objects
function PostForm() {
  // Good - specific state variables
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ❌ Avoid - general state object
  // const [state, setState] = useState({
  //   title: '',
  //   content: '',
  //   loading: false,
  //   error: null
  // });
}

// ✅ Use reducers for complex state
interface PostFormState {
  title: string;
  content: string;
  tags: string[];
  loading: boolean;
  error: string | null;
  isDirty: boolean;
}

type PostFormAction =
  | { type: "SET_TITLE"; payload: string }
  | { type: "SET_CONTENT"; payload: string }
  | { type: "ADD_TAG"; payload: string }
  | { type: "REMOVE_TAG"; payload: string }
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_ERROR"; payload: string | null }
  | { type: "RESET_FORM" };

function postFormReducer(
  state: PostFormState,
  action: PostFormAction
): PostFormState {
  switch (action.type) {
    case "SET_TITLE":
      return { ...state, title: action.payload, isDirty: true };
    case "SET_CONTENT":
      return { ...state, content: action.payload, isDirty: true };
    case "SET_LOADING":
      return { ...state, loading: action.payload };
    case "SET_ERROR":
      return { ...state, error: action.payload, loading: false };
    case "RESET_FORM":
      return initialState;
    default:
      return state;
  }
}
```

### 4. Import Organization

```typescript
// 1. React/Next.js imports
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

// 2. Third-party libraries (alphabetically)
import { useUser } from "@clerk/nextjs";
import { toast } from "sonner";
import { z } from "zod";

// 3. Internal imports with absolute paths (alphabetically)
import { Button } from "@/shared/components/ui/Button";
import { PostService } from "@/features/blog/services/postService";
import { formatDate } from "@/shared/utils/formatDate";
import { useAuth } from "@/features/auth/hooks/useAuth";

// 4. Relative imports
import "./ComponentName.css";
import { LocalComponent } from "./LocalComponent";
```

### 5. Performance Optimizations

```typescript
// ✅ Memoize expensive computations
const PostList = ({ posts, searchTerm }: PostListProps) => {
  const filteredPosts = useMemo(() => {
    if (!searchTerm) return posts;

    return posts.filter(post =>
      post.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      post.content.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [posts, searchTerm]);

  return (
    <div>
      {filteredPosts.map(post => (
        <PostCard key={post.id} post={post} />
      ))}
    </div>
  );
};

// ✅ Memoize callbacks to prevent unnecessary re-renders
const PostCard = ({ post, onLike, onShare }: PostCardProps) => {
  const handleLike = useCallback(() => {
    onLike(post.id);
  }, [post.id, onLike]);

  const handleShare = useCallback(() => {
    onShare(post.url);
  }, [post.url, onShare]);

  return (
    <article>
      <h2>{post.title}</h2>
      <Button onClick={handleLike}>Like</Button>
      <Button onClick={handleShare}>Share</Button>
    </article>
  );
};

// ✅ Memoize expensive component renders
const PostCard = memo(({ post }: PostCardProps) => {
  return (
    <article>
      <h2>{post.title}</h2>
      <p>{post.excerpt}</p>
    </article>
  );
});
```

## Testing Guidelines

### Test ID Standards

```typescript
// Use consistent data-testid naming convention
// Pattern: [component-name]__[element-name]--[variant]

// Component with test IDs
export default function PostCard({ post }: PostCardProps) {
  return (
    <article
      data-testid="post-card"
      className="bg-white rounded-lg shadow-md p-6"
    >
      <h2 data-testid="post-card__title">{post.title}</h2>
      <p data-testid="post-card__excerpt">{post.excerpt}</p>

      <div data-testid="post-card__actions" className="flex gap-2 mt-4">
        <button
          data-testid="post-card__like-button"
          onClick={handleLike}
        >
          Like ({post._count.likes})
        </button>
        <button
          data-testid="post-card__share-button"
          onClick={handleShare}
        >
          Share
        </button>
      </div>

      {post.status === 'draft' && (
        <span
          data-testid="post-card__status-badge--draft"
          className="badge badge-warning"
        >
          Draft
        </span>
      )}
    </article>
  );
}

// Form components with test IDs
export default function LoginForm() {
  return (
    <form data-testid="login-form" onSubmit={handleSubmit}>
      <div data-testid="login-form__email-field">
        <input
          data-testid="login-form__email-input"
          type="email"
          name="email"
          placeholder="Email"
        />
      </div>

      <div data-testid="login-form__password-field">
        <input
          data-testid="login-form__password-input"
          type="password"
          name="password"
          placeholder="Password"
        />
      </div>

      <button
        data-testid="login-form__submit-button"
        type="submit"
      >
        Sign In
      </button>

      {error && (
        <div
          data-testid="login-form__error-message"
          className="text-red-500"
        >
          {error}
        </div>
      )}
    </form>
  );
}

// List components with indexed test IDs
export default function PostList({ posts }: PostListProps) {
  return (
    <div data-testid="post-list">
      {posts.map((post, index) => (
        <div
          key={post.id}
          data-testid={`post-list__item-${index}`}
          data-post-id={post.id}
        >
          <PostCard post={post} />
        </div>
      ))}

      {posts.length === 0 && (
        <div data-testid="post-list__empty-state">
          No posts found
        </div>
      )}
    </div>
  );
}
```

### Test ID Helper Utilities

```typescript
// utils/testIds.ts - Centralized test ID management
export const testIds = {
  // Navigation
  nav: {
    main: 'main-navigation',
    logo: 'main-navigation__logo',
    menuToggle: 'main-navigation__menu-toggle',
    userMenu: 'main-navigation__user-menu',
    loginButton: 'main-navigation__login-button',
  },

  // Post components
  post: {
    card: 'post-card',
    title: 'post-card__title',
    excerpt: 'post-card__excerpt',
    author: 'post-card__author',
    publishDate: 'post-card__publish-date',
    readMore: 'post-card__read-more-button',
    likeButton: 'post-card__like-button',
    shareButton: 'post-card__share-button',
  },

  // Forms
  forms: {
    login: {
      container: 'login-form',
      emailInput: 'login-form__email-input',
      passwordInput: 'login-form__password-input',
      submitButton: 'login-form__submit-button',
      errorMessage: 'login-form__error-message',
    },
    comment: {
      container: 'comment-form',
      textArea: 'comment-form__text-area',
      submitButton: 'comment-form__submit-button',
      cancelButton: 'comment-form__cancel-button',
    },
  },

  // Modals and overlays
  modal: {
    overlay: 'modal-overlay',
    container: 'modal-container',
    closeButton: 'modal__close-button',
    title: 'modal__title',
    content: 'modal__content',
    actions: 'modal__actions',
  },
} as const;

// Usage in components
export default function Navigation() {
  return (
    <nav data-testid={testIds.nav.main}>
      <Link data-testid={testIds.nav.logo} href="/">
        <Logo />
      </Link>

      <button
        data-testid={testIds.nav.menuToggle}
        onClick={toggleMenu}
      >
        Menu
      </button>
    </nav>
  );
}

// Dynamic test ID generator
export const generateTestId = (base: string, ...parts: (string | number)[]) => {
  return [base, ...parts.filter(Boolean)].join('__');
};

// Usage
<div data-testid={generateTestId('post-list', 'item', index)}>
  {/* content */}
</div>
```

### Type-Safe Testing with Test IDs

```typescript
// Define test types
interface MockPost extends Post {
  __isMock: true;
}

const createMockPost = (overrides: Partial<Post> = {}): MockPost => ({
  id: 'mock-id',
  title: 'Mock Post',
  content: 'Mock content',
  slug: 'mock-post',
  createdAt: new Date(),
  updatedAt: new Date(),
  __isMock: true,
  ...overrides
});

// Test utilities with test ID selectors
export const testUtils = {
  // Get element by test ID
  getByTestId: (testId: string) => screen.getByTestId(testId),
  queryByTestId: (testId: string) => screen.queryByTestId(testId),

  // Get multiple elements by test ID pattern
  getAllByTestIdPattern: (pattern: RegExp) =>
    screen.getAllByTestId(pattern),

  // Wait for element by test ID
  waitForTestId: (testId: string, options?: any) =>
    screen.findByTestId(testId, options),

  // Custom selectors
  selectors: {
    postCard: (index?: number) =>
      index !== undefined
        ? `post-list__item-${index}`
        : 'post-card',

    formField: (form: string, field: string) =>
      `${form}__${field}-input`,

    button: (component: string, action: string) =>
      `${component}__${action}-button`,
  },
};

// Type-safe test utilities
const renderWithProviders = (
  ui: React.ReactElement,
  options: RenderOptions = {}
) => {
  const AllTheProviders = ({ children }: { children: React.ReactNode }) => {
    return (
      <AuthProvider>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </AuthProvider>
    );
  };

  return render(ui, { wrapper: AllTheProviders, ...options });
};

// Test examples with test IDs
describe('PostCard', () => {
  it('should render post title and content', () => {
    const mockPost = createMockPost({
      title: 'Test Post',
      content: 'Test content'
    });

    renderWithProviders(<PostCard post={mockPost} />);

    expect(testUtils.getByTestId(testIds.post.title))
      .toHaveTextContent('Test Post');
    expect(testUtils.getByTestId(testIds.post.excerpt))
      .toHaveTextContent('Test content');
  });

  it('should handle like button click', async () => {
    const mockPost = createMockPost();
    const onLike = jest.fn();

    renderWithProviders(<PostCard post={mockPost} onLike={onLike} />);

    const likeButton = testUtils.getByTestId(testIds.post.likeButton);
    await userEvent.click(likeButton);

    expect(onLike).toHaveBeenCalledWith(mockPost.id);
  });

  it('should show draft badge for draft posts', () => {
    const draftPost = createMockPost({ status: 'draft' });

    renderWithProviders(<PostCard post={draftPost} />);

    expect(testUtils.getByTestId('post-card__status-badge--draft'))
      .toBeInTheDocument();
  });
});

describe('PostList', () => {
  it('should render multiple posts with indexed test IDs', () => {
    const posts = [
      createMockPost({ id: '1', title: 'Post 1' }),
      createMockPost({ id: '2', title: 'Post 2' }),
    ];

    renderWithProviders(<PostList posts={posts} />);

    expect(testUtils.getByTestId('post-list__item-0')).toBeInTheDocument();
    expect(testUtils.getByTestId('post-list__item-1')).toBeInTheDocument();
  });

  it('should show empty state when no posts', () => {
    renderWithProviders(<PostList posts={[]} />);

    expect(testUtils.getByTestId('post-list__empty-state'))
      .toHaveTextContent('No posts found');
  });
});

describe('LoginForm', () => {
  it('should handle form submission', async () => {
    const onSubmit = jest.fn();

    renderWithProviders(<LoginForm onSubmit={onSubmit} />);

    const emailInput = testUtils.getByTestId(testIds.forms.login.emailInput);
    const passwordInput = testUtils.getByTestId(testIds.forms.login.passwordInput);
    const submitButton = testUtils.getByTestId(testIds.forms.login.submitButton);

    await userEvent.type(emailInput, 'test@example.com');
    await userEvent.type(passwordInput, 'password123');
    await userEvent.click(submitButton);

    expect(onSubmit).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'password123'
    });
  });
});
```

## Common Patterns & Best Practices

### 1. Conditional Types

```typescript
// Create conditional types for better type safety
type ApiResponse<T> =
  | {
      data: T;
      error: null;
      loading: false;
    }
  | {
      data: null;
      error: string;
      loading: false;
    }
  | {
      data: null;
      error: null;
      loading: true;
    };

// Usage
function useApiData<T>(url: string): ApiResponse<T> {
  // Implementation
}
```

### 2. Discriminated Unions

```typescript
// Use discriminated unions for better type narrowing
type LoadingState = {
  status: 'loading';
};

type SuccessState = {
  status: 'success';
  data: Post[];
};

type ErrorState = {
  status: 'error';
  error: string;
};

type AsyncState = LoadingState | SuccessState | ErrorState;

// Usage with type narrowing
function renderContent(state: AsyncState) {
  switch (state.status) {
    case 'loading':
      return <LoadingSpinner />;
    case 'success':
      return <PostList posts={state.data} />; // TypeScript knows data exists
    case 'error':
      return <ErrorMessage error={state.error} />; // TypeScript knows error exists
  }
}
```

### 3. Generic Constraints

```typescript
// Use generic constraints for better type safety
interface Identifiable {
  id: string;
}

function updateEntity<T extends Identifiable>(
  entities: T[],
  id: string,
  updates: Partial<T>
): T[] {
  return entities.map((entity) =>
    entity.id === id ? { ...entity, ...updates } : entity
  );
}

// Usage - TypeScript ensures T has an id property
const updatedPosts = updateEntity(posts, "post-1", { title: "New Title" });
```

Remember: TypeScript is a tool to help you write better JavaScript. Use its features to catch errors early, improve code documentation, and enhance developer experience.

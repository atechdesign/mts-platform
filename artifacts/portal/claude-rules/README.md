# GitHub Copilot Instructions

This directory contains comprehensive development standards and guidelines for the MTS Exporter Frontend project. These instructions help GitHub Copilot understand your project's architecture, coding standards, and best practices to provide more accurate and contextual code suggestions.

## 📋 Documentation Index

### Core Standards
1. **[Project Overview](./project-overview.md)** - Project structure, tech stack, environment setup, and quick start guide
2. **[Architecture Patterns](./architecture-patterns.md)** - API-first design patterns, architectural decisions, and code organization strategies
3. **[TypeScript Standards](./typescript-standards.md)** - TypeScript conventions, naming rules, and coding standards
4. **[API Conventions](./api-conventions.md)** - RESTful API patterns, security requirements, and response formats
5. **[Security Guidelines](./security-guidelines.md)** - OWASP Top 10 compliance, security practices, and implementation guides
6. **[Performance Guide](./performance-guide.md)** - Performance optimization strategies and Core Web Vitals targets
7. **[Styling Standards](./styling-standards.md)** - Tailwind CSS conventions, design system, and component styling

## 🎯 Key Principles

### 1. Security First
- OWASP Top 10 compliance
- Mandatory input validation and sanitization
- Comprehensive audit logging
- Rate limiting and authentication on all endpoints

### 2. API-First Architecture
- Frontend เรียก API เท่านั้น ไม่มี direct database access
- RESTful API design with proper HTTP methods
- JWT-based authentication and authorization
- Client-side caching for performance optimization

### 3. Type Safety
- TypeScript strict mode always enabled
- No `any` types unless absolutely necessary
- Explicit return types for all functions
- Comprehensive interface definitions

### 4. Export UX Excellence
- Intuitive data export interface design
- Responsive design for desktop and tablet
- Loading states and error handling
- Keyboard shortcuts for power users
- Export progress visualization and status reporting

### 5. Maintainable Architecture
- Feature-based code organization
- API service layer abstraction
- Consistent naming conventions
- Comprehensive documentation
- Error boundaries and graceful error handling

## 🚨 Critical Safety Rules

### API-First Architecture Rules
**NEVER do these:**
```typescript
// ❌ DANGEROUS - Direct database access from frontend
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

// ❌ DANGEROUS - Bypassing API layer
const users = await prisma.user.findMany();
```

**ALWAYS do this:**
```typescript
// ✅ CORRECT - Use API services only
import { UserService } from '@/features/users/services/userService';
const users = await UserService.getUsers();

// ✅ CORRECT - API client pattern
import { ApiClient } from '@/shared/services/ApiClient';
const users = await ApiClient.get<User[]>('/users');
```

### Mandatory Requirements
- **API-Only Access**: Frontend จะเรียก API เท่านั้น ไม่มี direct database access
- **Authentication**: ใช้ JWT tokens ใน Authorization header
- **Input Validation**: All API calls must validate input with Zod schemas
- **Error Handling**: Consistent error handling across all API services
- **Security Logging**: All security events must be logged with proper context
- **Export Security**: All export operations must be authenticated and authorized

## 🤖 Using with GitHub Copilot

### How GitHub Copilot Uses These Instructions
GitHub Copilot automatically reads instructions from:
1. **`.github/copilot-instructions.md`** - Main instructions file (already created)
2. **This directory** - Detailed guidelines for specific aspects of the project

### Getting Better Suggestions from Copilot
1. **Be Specific**: Add comments describing what you want before writing code
2. **Use Context**: Open related files so Copilot understands the context
3. **Follow Patterns**: Copilot learns from existing code patterns in your project
4. **Iterate**: If suggestions aren't quite right, add more context or comments

### Example Usage
```typescript
// Create a new export card component that:
// - Displays export name, status, and progress
// - Uses MUI Card and Typography
// - Supports both Lao and English
// - Shows a loading state while fetching
// - Handles errors gracefully
export default function ExportCard() {
  // GitHub Copilot will now suggest code following your standards
}
```

## 🛠️ Development Workflow

### 1. Before Starting Development
- [ ] Read the relevant documentation files in this directory
- [ ] Review `.github/copilot-instructions.md` for quick reference
- [ ] Understand the API-first architecture patterns
- [ ] Review security guidelines for your feature
- [ ] Check API endpoints documentation

### 2. During Development
- [ ] Add descriptive comments to guide Copilot suggestions
- [ ] Follow TypeScript standards and naming conventions
- [ ] Use API services only - no direct database access
- [ ] Implement proper error handling and boundaries
- [ ] Add comprehensive input validation
- [ ] Write accessible and responsive export UI components
- [ ] Test API integrations thoroughly
- [ ] Use translation keys for all user-facing text

### 3. Before Deployment
- [ ] Run security audit (`npm run audit`)
- [ ] Check TypeScript compilation (`npm run type-check`)
- [ ] Verify API connectivity and authentication
- [ ] Test export interface functionality
- [ ] Check performance metrics
- [ ] Verify both Lao and English translations work correctly

## 📚 Quick References

### Export Component Template with MUI + Redux + i18n
```typescript
'use client'; // Only if needed

// Organized imports: React → Third-party → Internal → MUI → Redux → Relative
import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/shared/hooks/useTranslation';
import { useLanguage } from '@/shared/contexts/LanguageContext';
import { useTheme } from '@/shared/hooks/useTheme';
import { AdminCard } from '@/shared/components/ui/AdminCard';

// MUI imports
import { 
  Box,
  Button,
  Typography,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Alert,
  CircularProgress,
  Stack,
  Chip
} from '@mui/material';
import { Refresh as RefreshIcon } from '@mui/icons-material';

// Redux imports
import { useAppDispatch, useAppSelector } from '@/shared/hooks/redux';
import { useGetUsersQuery, useCreateUserMutation } from '@/shared/store/api/usersApi';
import { openModal, addNotification } from '@/shared/store/slices/uiSlice';

interface ExportComponentProps {
  title?: string; // Optional - use translation if not provided
  namespace?: TranslationNamespace;
}

export default function ExportComponentName({ 
  title,
  namespace = 'common' 
}: ExportComponentProps) {
  // Redux hooks
  const dispatch = useAppDispatch();
  const { user, isAuthenticated, permissions } = useAppSelector((state) => state.auth);
  const { sidebarOpen } = useAppSelector((state) => state.ui);
  
  // RTK Query hooks
  const { data: users, isLoading, error, refetch } = useGetUsersQuery({ 
    page: 1, 
    limit: 25 
  });
  const [createUser, { isLoading: isCreating }] = useCreateUserMutation();
  
  // Other hooks
  const { t } = useTranslation(namespace);
  const { currentLanguage, changeLanguage, supportedLanguages } = useLanguage();
  const { theme, isMobile, getSpacing } = useTheme();
  
  // Permission check
  const hasPermission = (permission: string) => {
    return permissions.includes(permission) || permissions.includes('admin.all');
  };
  
  // Handlers
  const handleCreateUser = useCallback(async (userData: CreateUserRequest) => {
    try {
      await createUser(userData).unwrap();
      dispatch(addNotification({
        type: 'success',
        message: t('users.createSuccess'),
      }));
    } catch (err) {
      dispatch(addNotification({
        type: 'error',
        message: t('users.createError'),
      }));
    }
  }, [createUser, dispatch, t]);
  
  const handleOpenModal = useCallback(() => {
    dispatch(openModal('create-user'));
  }, [dispatch]);
  
  // Early returns
  if (!isAuthenticated) {
    return (
      <ExportCard>
        <Alert severity="error" sx={{ textAlign: 'center' }}>
          {t('errors.unauthorized')}
        </Alert>
      </ExportCard>
    );
  }
  
  if (!hasPermission('export.view')) {
    return (
      <ExportCard>
        <Alert severity="error" sx={{ textAlign: 'center' }}>
          {t('errors.accessDenied')}
        </Alert>
      </ExportCard>
    );
  }
  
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
  
  return (
    <ExportCard 
      title={
        <Stack direction="row" alignItems="center" spacing={1}>
          <Typography variant="h5" component="h1">
            {title || t('title')}
          </Typography>
          <Chip 
            label={currentLanguage === 'lo' ? 'ລາວ' : 'English'}
            size="small" 
            color="primary"
            variant="outlined"
          />
        </Stack>
      }
      action={
        <Stack direction={isMobile ? 'column' : 'row'} spacing={1} alignItems="center">
          {/* Language Switcher */}
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>{t('language')}</InputLabel>
            <Select
              value={currentLanguage}
              onChange={(e) => changeLanguage(e.target.value as SupportedLanguage)}
              label={t('language')}
            >
              {supportedLanguages.map((lang) => (
                <MenuItem key={lang.code} value={lang.code}>
                  {lang.nativeName}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          
          {/* Create User Button */}
          <Button 
            variant="contained"
            onClick={handleOpenModal}
            disabled={isCreating}
            startIcon={isCreating ? <CircularProgress size={16} /> : undefined}
            size={isMobile ? 'small' : 'medium'}
          >
            {t('users.create')}
          </Button>
          
          {/* Refresh Button */}
          <Button 
            variant="outlined"
            onClick={() => refetch()}
            startIcon={<RefreshIcon />}
            size={isMobile ? 'small' : 'medium'}
          >
            {t('actions.refresh')}
          </Button>
        </Stack>
      }
    >
      <Box sx={{ p: getSpacing(2) }}>
        <Typography variant="body1" color="textSecondary" gutterBottom>
          {t('welcome', { name: user?.name })} | 
          {t('users.total')}: {users?.pagination.total || 0}
        </Typography>
        
        {/* Display users */}
        <Stack spacing={getSpacing(1)} sx={{ mt: getSpacing(2) }}>
          {users?.data.map((user) => (
            <Box
              key={user.id}
              sx={{
                p: getSpacing(2),
                bgcolor: theme.palette.background.default,
                borderRadius: theme.shape.borderRadius,
                border: 1,
                borderColor: 'divider',
              }}
            >
              <Typography variant="subtitle1" gutterBottom>
                {user.name}
              </Typography>
              <Typography variant="body2" color="textSecondary">
                {user.email} • {user.role}
              </Typography>
            </Box>
          ))}
        </Stack>
        
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {t('errors.loadFailed')}
          </Alert>
        )}
      </Box>
    </ExportCard>
  );
}
```

### Redux Store Provider Template
```typescript
// app/layout.tsx or providers/ReduxProvider.tsx
'use client';

import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { store, persistor } from '@/shared/store';
import { CircularProgress, Box } from '@mui/material';

interface ReduxProviderProps {
  children: React.ReactNode;
}

export function ReduxProvider({ children }: ReduxProviderProps) {
  return (
    <Provider store={store}>
      <PersistGate 
        loading={
          <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
            <CircularProgress />
          </Box>
        } 
        persistor={persistor}
      >
        {children}
      </PersistGate>
    </Provider>
  );
}
```

### RTK Query Hook Usage Template
```typescript
// features/users/components/UsersList.tsx
import { useGetUsersQuery, useDeleteUserMutation } from '@/shared/store/api/usersApi';
import { useAppDispatch } from '@/shared/hooks/redux';
import { addNotification } from '@/shared/store/slices/uiSlice';

export function UsersList() {
  const dispatch = useAppDispatch();
  
  // Query with automatic caching and refetching
  const { 
    data: users, 
    isLoading, 
    error, 
    refetch 
  } = useGetUsersQuery(
    { page: 1, limit: 25 }, 
    {
      // Optional: polling every 30 seconds
      pollingInterval: 30000,
      // Optional: skip query based on condition
      skip: false,
      // Optional: refetch on mount/window focus
      refetchOnMountOrArgChange: true,
    }
  );
  
  // Mutation for deleting users
  const [deleteUser, { isLoading: isDeleting }] = useDeleteUserMutation();
  
  const handleDelete = async (userId: string) => {
    try {
      await deleteUser(userId).unwrap();
      dispatch(addNotification({
        type: 'success',
        message: 'User deleted successfully',
      }));
    } catch (err) {
      dispatch(addNotification({
        type: 'error',
        message: 'Failed to delete user',
      }));
    }
  };
  
  if (isLoading) return <CircularProgress />;
  if (error) return <Alert severity="error">Failed to load users</Alert>;
  
  return (
    <div>
      {users?.data.map((user) => (
        <div key={user.id}>
          <span>{user.name}</span>
          <Button 
            onClick={() => handleDelete(user.id)}
            disabled={isDeleting}
          >
            Delete
          </Button>
        </div>
      ))}
    </div>
  );
}
```

### Custom Redux Hook Template
```typescript
// shared/hooks/useAuth.ts
import { useAppSelector, useAppDispatch } from './redux';
import { logout } from '@/shared/store/slices/authSlice';
import { useLoginMutation, useLogoutMutation } from '@/shared/store/api/authApi';

export function useAuth() {
  const dispatch = useAppDispatch();
  const { user, isAuthenticated, permissions, loading, error } = useAppSelector(
    (state) => state.auth
  );
  
  const [loginMutation] = useLoginMutation();
  const [logoutMutation] = useLogoutMutation();
  
  const login = async (credentials: LoginCredentials) => {
    try {
      await loginMutation(credentials).unwrap();
    } catch (err) {
      throw err;
    }
  };
  
  const handleLogout = async () => {
    try {
      await logoutMutation().unwrap();
    } catch (err) {
      // Even if API call fails, clear local state
      dispatch(logout());
    }
  };
  
  const hasPermission = (permission: string) => {
    return permissions.includes(permission) || permissions.includes('admin.all');
  };
  
  const hasAnyPermission = (permissionsList: string[]) => {
    return permissionsList.some(permission => hasPermission(permission));
  };
  
  return {
    user,
    isAuthenticated,
    permissions,
    loading,
    error,
    login,
    logout: handleLogout,
    hasPermission,
    hasAnyPermission,
  };
}
```

### API Service Template (Legacy - for comparison)
```typescript
// features/users/services/userService.ts (Old approach - replaced by RTK Query)
import { ApiClient } from '@/shared/services/ApiClient';
import { z } from 'zod';

const userListSchema = z.object({
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
  search: z.string().optional(),
  role: z.string().optional(),
});

export class UserService {
  static async getUsers(options: UserListOptions): Promise<UserListResponse> {
    // 1. Validate input
    const validatedOptions = userListSchema.parse(options);
    
    // 2. Build query parameters
    const params = new URLSearchParams();
    Object.entries(validatedOptions).forEach(([key, value]) => {
      if (value !== undefined) {
        params.set(key, value.toString());
      }
    });
    
    // 3. Call API (not database!)
    const response = await ApiClient.get<UserListResponse>(`/users?${params}`);
    
    return response;
  }
  
  static async createUser(userData: CreateUserData): Promise<User> {
    return ApiClient.post<User>('/users', userData);
  }
  
  static async updateUser(id: string, userData: UpdateUserData): Promise<User> {
    return ApiClient.patch<User>(`/users/${id}`, userData);
  }
  
  static async deleteUser(id: string): Promise<void> {
    return ApiClient.delete(`/users/${id}`);
  }
}
```

### Custom Hook Template
```typescript
// features/users/hooks/useUsers.ts
import { useState, useEffect, useCallback } from 'react';
import { UserService } from '../services/userService';

export function useUsers(options: UserListOptions = {}) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      // เรียก API service เท่านั้น
      const response = await UserService.getUsers(options);
      
      setUsers(response.data);
      setPagination(response.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setLoading(false);
    }
  }, [options]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const refetch = useCallback(() => {
    fetchUsers();
  }, [fetchUsers]);

  const deleteUser = useCallback(async (id: string) => {
    try {
      await UserService.deleteUser(id);
      setUsers(prev => prev.filter(user => user.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถลบผู้ใช้ได้');
      throw err;
    }
  }, []);

  return {
    users,
    loading,
    error,
    pagination,
    refetch,
    deleteUser
  };
}
```

### MUI Form Component Template
```typescript
// shared/components/forms/AdminFormField.tsx
import { Controller, useFormContext } from 'react-hook-form';
import { TextField, TextFieldProps } from '@mui/material';
import { useTranslation } from '@/shared/hooks/useTranslation';

interface AdminFormFieldProps extends Omit<TextFieldProps, 'name'> {
  name: string;
  namespace?: TranslationNamespace;
  translateLabel?: boolean;
  translateError?: boolean;
}

export function AdminFormField({ 
  name, 
  namespace = 'common',
  translateLabel = true,
  translateError = true,
  ...textFieldProps 
}: AdminFormFieldProps) {
  const { t } = useTranslation(namespace);
  const { control, formState: { errors } } = useFormContext();
  
  const error = errors[name];
  const errorMessage = error?.message as string;
  
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <TextField
          {...field}
          {...textFieldProps}
          label={translateLabel && textFieldProps.label 
            ? t(textFieldProps.label as string) 
            : textFieldProps.label
          }
          error={!!error}
          helperText={
            errorMessage 
              ? (translateError ? t(errorMessage) : errorMessage)
              : textFieldProps.helperText
          }
          variant="outlined"
          fullWidth
        />
      )}
    />
  );
}
```

### MUI Data Table Template
```typescript
// shared/components/data/AdminDataTable.tsx
import { useState } from 'react';
import { 
  DataGrid, 
  GridColDef, 
  GridPaginationModel 
} from '@mui/x-data-grid';
import { Box, Typography, Button } from '@mui/material';
import { Add as AddIcon } from '@mui/icons-material';
import { AdminCard } from '@/shared/components/ui/AdminCard';
import { useTranslation } from '@/shared/hooks/useTranslation';
import { useTheme } from '@/shared/hooks/useTheme';

interface AdminDataTableProps<T> {
  title: string;
  data: T[];
  columns: GridColDef[];
  loading?: boolean;
  onAdd?: () => void;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  namespace?: TranslationNamespace;
}

export function AdminDataTable<T extends { id: string }>({ 
  title,
  data,
  columns,
  loading = false,
  onAdd,
  onEdit,
  onDelete,
  namespace = 'common'
}: AdminDataTableProps<T>) {
  const { t } = useTranslation(namespace);
  const { isMobile } = useTheme();
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: 25,
  });
  
  const enhancedColumns: GridColDef[] = [
    ...columns,
    {
      field: 'actions',
      headerName: t('table.actions'),
      width: 120,
      sortable: false,
      filterable: false,
      renderCell: (params) => (
        <Box display="flex" gap={1}>
          {onEdit && (
            <Button 
              size="small" 
              variant="outlined"
              onClick={() => onEdit(params.row.id)}
            >
              {t('actions.edit')}
            </Button>
          )}
          {onDelete && (
            <Button 
              size="small" 
              variant="outlined" 
              color="error"
              onClick={() => onDelete(params.row.id)}
            >
              {t('actions.delete')}
            </Button>
          )}
        </Box>
      ),
    },
  ];
  
  return (
    <AdminCard
      title={
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
      }
      action={
        onAdd && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={onAdd}
            size={isMobile ? 'small' : 'medium'}
          >
            {t('actions.add')}
          </Button>
        )
      }
    >
      <Box sx={{ height: 600, width: '100%' }}>
        <DataGrid
          rows={data}
          columns={enhancedColumns}
          loading={loading}
          paginationModel={paginationModel}
          onPaginationModelChange={setPaginationModel}
          pageSizeOptions={[10, 25, 50, 100]}
          checkboxSelection
          disableRowSelectionOnClick
          localeText={{
            noRowsLabel: t('table.noData'),
            footerRowSelected: (count) => t('table.selectedRows', { count }),
          }}
          sx={{
            border: 'none',
            '& .MuiDataGrid-cell': {
              borderColor: 'divider',
            },
            '& .MuiDataGrid-columnHeaders': {
              bgcolor: 'background.default',
            },
          }}
        />
      </Box>
    </AdminCard>
  );
}
```

## 🔗 External Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [React Documentation](https://react.dev/)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Material-UI (MUI) Documentation](https://mui.com/)
- [MUI X Data Grid](https://mui.com/x/react-data-grid/)
- [MUI Icons](https://mui.com/material-ui/material-icons/)
- [MUI Theming](https://mui.com/material-ui/customization/theming/)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Zod Validation Library](https://zod.dev/)
- [OWASP Top 10](https://owasp.org/Top10/)
- [JWT Best Practices](https://auth0.com/blog/a-look-at-the-latest-draft-for-jwt-bcp/)
- [React Hook Form](https://react-hook-form.com/)
- [react-i18next Documentation](https://react.i18next.com/)
- [i18next Documentation](https://www.i18next.com/)
- [Notistack (MUI Notifications)](https://notistack.com/)
- [Redux Toolkit Documentation](https://redux-toolkit.js.org/)
- [RTK Query Documentation](https://redux-toolkit.js.org/rtk-query/overview)
- [Redux Persist](https://github.com/rt2zz/redux-persist)

---

## 🌐 Internationalization Guidelines

### Multi-language Support
- **Supported Languages**: ລາວ (Lao) และ English
- **Default Language**: English (fallback)
- **Language Detection**: Auto-detect from browser, with localStorage persistence
- **Translation Structure**: Namespace-based organization (common, auth, dashboard, users, etc.)

### Translation Best Practices
1. **Use Translation Keys**: Always use `t('key')` instead of hardcoded strings
2. **Namespace Organization**: Group related translations by feature/module
3. **Fallback Strategy**: Provide English fallback for missing translations
4. **Context Awareness**: Include context in translation keys (e.g., `buttons.save`, `messages.success`)
5. **Pluralization**: Use i18next pluralization features when needed

### Example Translation Files
```json
// lo/common.json
{
  "language": "ພາສາ",
  "title": "ຫົວຂໍ້",
  "actions": {
    "save": "ບັນທຶກ",
    "cancel": "ຍົກເລີກ",
    "refresh": "ໂຫຼດໃໝ່"
  },
  "messages": {
    "success": "ສຳເລັດແລ້ວ",
    "error": "ເກີດຂໍ້ຜິດພາດ"
  }
}

// en/common.json
{
  "language": "Language",
  "title": "Title",
  "actions": {
    "save": "Save",
    "cancel": "Cancel", 
    "refresh": "Refresh"
  },
  "messages": {
    "success": "Success",
    "error": "An error occurred"
  }
}
```

---

## 💡 Tips for Working with GitHub Copilot

### Effective Prompting
1. **Start with comments**: Write clear comments about what you want to build
2. **Provide context**: Open related files in your editor
3. **Use descriptive names**: Function and variable names help Copilot understand intent
4. **Break down tasks**: Split complex features into smaller, manageable pieces
5. **Review suggestions**: Always review and test Copilot's suggestions

### Common Scenarios

#### Creating a New Component
```typescript
// TODO: Create a data export card component with:
// - MUI Card layout
// - Export name and description
// - Status badge (success, error, pending)
// - Progress bar for active exports
// - Download button for completed exports
// - Supports i18n (Lao/English)
// - Uses TypeScript strict mode
```

#### Creating an API Service
```typescript
// TODO: Create export service with methods to:
// - Fetch all exports (with pagination)
// - Create new export job
// - Get export by ID
// - Update export status
// - Delete export (soft delete)
// - Download export file
// Uses ApiClient and proper TypeScript types
```

#### Creating an API Route
```typescript
// TODO: Create POST /api/exports endpoint that:
// - Verifies JWT authentication
// - Validates input with Zod schema
// - Calls backend API
// - Returns proper error responses
// - Logs all operations
```

---

**Remember**: These standards exist to ensure we build a secure, performant, and maintainable data export platform using API-first architecture with full internationalization support. Frontend จะเรียก API เท่านั้น ไม่มี direct database access เด็ดขาด และรองรับภาษาลาว/อังกฤษในทุก component. 

When in doubt:
1. Check `.github/copilot-instructions.md` for quick reference
2. Refer to detailed documentation files in this directory
3. Look at existing code patterns in the project
4. Ask GitHub Copilot with specific, detailed comments

// Core types for MTS Exporter Frontend
export type SupportedLanguage = "lo" | "en";
export type TranslationNamespace =
  | "common"
  | "auth"
  | "dashboard"
  | "exports"
  | "templates"
  | "history"
  | "settings"
  | "errors";

export type ExportStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";
export type ExportFormat = "csv" | "excel" | "json" | "xml" | "pdf";
export type DataSourceType =
  | "mysql"
  | "postgresql"
  | "mongodb"
  | "api"
  | "file";
export type UserRole = "admin" | "operator" | "viewer";

export interface ExportData {
  id: string;
  name: string;
  description?: string;
  status: ExportStatus;
  format: ExportFormat;
  progress: number;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  fileSize?: number;
  recordCount?: number;
  userId: string;
  templateId: string;
  dataSourceId: string;
}

export interface DataSource {
  id: string;
  name: string;
  type: DataSourceType;
  connection: ConnectionConfig;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExportTemplate {
  id: string;
  name: string;
  format: ExportFormat;
  fields: FieldMapping[];
  filters?: FilterConfig[];
  createdAt: Date;
  updatedAt: Date;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  permissions: string[];
  createdAt: Date;
  updatedAt: Date;
}

// Configuration types
export interface ConnectionConfig {
  host?: string;
  port?: number;
  database?: string;
  username?: string;
  password?: string;
  apiUrl?: string;
  apiKey?: string;
  filePath?: string;
}

export interface FieldMapping {
  sourceField: string;
  targetField: string;
  dataType: "string" | "number" | "date" | "boolean";
  required: boolean;
  transform?: string;
}

export interface FilterConfig {
  field: string;
  operator:
    | "equals"
    | "contains"
    | "startsWith"
    | "endsWith"
    | "greaterThan"
    | "lessThan";
  value: string | number | Date;
}

// API Response types
export interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiError {
  status: number;
  data: {
    message: string;
    errors?: Record<string, string[]>;
  };
}

// Request types
export interface CreateExportRequest {
  name: string;
  description?: string;
  templateId: string;
  dataSourceId: string;
  format: ExportFormat;
  filters?: FilterConfig[];
}

export interface UpdateExportRequest {
  name?: string;
  description?: string;
  status?: ExportStatus;
}

export interface CreateDataSourceRequest {
  name: string;
  type: DataSourceType;
  connection: ConnectionConfig;
}

export interface CreateTemplateRequest {
  name: string;
  format: ExportFormat;
  fields: FieldMapping[];
  filters?: FilterConfig[];
}
export interface DataUser {
  id: string;
  email: string;
  first_name_en: string;
  last_name_en: string;
  role: string;
  phone_main: string;
  profile_img: string | null;
  company_verification_status: string;
  company_detail: {
    id: string;
    business_id: string;
    enterprise_number: string;
    company_name: string;
    tax_information_number: string;
    address: string;
    phone_of_business: string;
    email_of_business: string;
    logo_company: string;
    owner_name: string;
  };
}

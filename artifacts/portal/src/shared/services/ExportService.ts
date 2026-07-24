import { z } from "zod";
import ApiClient from "./ApiClient";
import { API_ENDPOINTS } from "@/shared/constants";
import {
  ExportData,
  CreateExportRequest,
  UpdateExportRequest,
  PaginatedResponse,
  ExportStatus,
  ExportFormat,
} from "@/shared/types";

// Validation schemas
const exportListSchema = z.object({
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(25),
  search: z.string().optional(),
  status: z
    .enum(["pending", "running", "completed", "failed", "cancelled"])
    .optional(),
  format: z.enum(["csv", "excel", "json", "xml", "pdf"]).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

const createExportSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  templateId: z.string().uuid(),
  dataSourceId: z.string().uuid(),
  format: z.enum(["csv", "excel", "json", "xml", "pdf"]),
  filters: z
    .array(
      z.object({
        field: z.string(),
        operator: z.enum([
          "equals",
          "contains",
          "startsWith",
          "endsWith",
          "greaterThan",
          "lessThan",
        ]),
        value: z.union([z.string(), z.number(), z.date()]),
      }),
    )
    .optional(),
});

const updateExportSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional(),
  status: z
    .enum(["pending", "running", "completed", "failed", "cancelled"])
    .optional(),
});

export interface ExportListOptions {
  page?: number;
  limit?: number;
  search?: string;
  status?: ExportStatus;
  format?: ExportFormat;
  dateFrom?: string;
  dateTo?: string;
}

export class ExportService {
  /**
   * Get paginated list of exports with optional filtering
   */
  static async getExports(
    options: ExportListOptions = {},
  ): Promise<PaginatedResponse<ExportData>> {
    // Validate input parameters
    const validatedOptions = exportListSchema.parse(options);

    // Build query parameters
    const params = new URLSearchParams();
    Object.entries(validatedOptions).forEach(([key, value]) => {
      if (value !== undefined) {
        if (typeof value === "string") {
          params.set(key, value);
        } else if (typeof value === "number" || typeof value === "boolean") {
          params.set(key, String(value));
        } else {
          params.set(key, JSON.stringify(value));
        }
      }
    });

    // Call API (not database!)
    return ApiClient.get<PaginatedResponse<ExportData>>(
      `${API_ENDPOINTS.EXPORTS}?${params}`,
    );
  }

  /**
   * Get single export by ID
   */
  static async getExportById(id: string): Promise<ExportData> {
    if (!id) {
      throw new Error("Export ID is required");
    }

    return ApiClient.get<ExportData>(`${API_ENDPOINTS.EXPORTS}/${id}`);
  }

  /**
   * Create new export job
   */
  static async createExport(
    exportData: CreateExportRequest,
  ): Promise<ExportData> {
    // Validate input data
    const validatedData = createExportSchema.parse(exportData);

    return ApiClient.post<ExportData>(API_ENDPOINTS.EXPORTS, validatedData);
  }

  /**
   * Update existing export
   */
  static async updateExport(
    id: string,
    updateData: UpdateExportRequest,
  ): Promise<ExportData> {
    if (!id) {
      throw new Error("Export ID is required");
    }

    // Validate input data
    const validatedData = updateExportSchema.parse(updateData);

    return ApiClient.patch<ExportData>(
      `${API_ENDPOINTS.EXPORTS}/${id}`,
      validatedData,
    );
  }

  /**
   * Delete export by ID
   */
  static async deleteExport(id: string): Promise<void> {
    if (!id) {
      throw new Error("Export ID is required");
    }

    return ApiClient.delete<void>(`${API_ENDPOINTS.EXPORTS}/${id}`);
  }

  /**
   * Cancel running export
   */
  static async cancelExport(id: string): Promise<ExportData> {
    if (!id) {
      throw new Error("Export ID is required");
    }

    return ApiClient.post<ExportData>(`${API_ENDPOINTS.EXPORTS}/${id}/cancel`);
  }

  /**
   * Start export execution
   */
  static async startExport(id: string): Promise<ExportData> {
    if (!id) {
      throw new Error("Export ID is required");
    }

    return ApiClient.post<ExportData>(`${API_ENDPOINTS.EXPORTS}/${id}/start`);
  }

  /**
   * Download export result file
   */
  static async downloadExport(id: string, filename?: string): Promise<void> {
    if (!id) {
      throw new Error("Export ID is required");
    }

    return ApiClient.downloadFile(
      `${API_ENDPOINTS.EXPORTS}/${id}/download`,
      filename,
    );
  }

  /**
   * Get export progress/status
   */
  static async getExportProgress(
    id: string,
  ): Promise<{ progress: number; status: ExportStatus; message?: string }> {
    if (!id) {
      throw new Error("Export ID is required");
    }

    return ApiClient.get<{
      progress: number;
      status: ExportStatus;
      message?: string;
    }>(`${API_ENDPOINTS.EXPORTS}/${id}/progress`);
  }

  /**
   * Get export statistics
   */
  static async getExportStats(): Promise<{
    total: number;
    pending: number;
    running: number;
    completed: number;
    failed: number;
    totalSize: number;
  }> {
    return ApiClient.get<{
      total: number;
      pending: number;
      running: number;
      completed: number;
      failed: number;
      totalSize: number;
    }>(`${API_ENDPOINTS.EXPORTS}/stats`);
  }
}

import type { PaginationMeta } from "./pagination";

export interface OkResponse<T> {
  status: "ok";
  data: T;
}

export interface OkPaginatedResponse<T> {
  status: "ok";
  data: T[];
  pagination: PaginationMeta;
}

export interface ErrorResponse {
  status: "error";
  message: string;
  code?: string;
}

export function ok<T>(data: T): OkResponse<T> {
  return { status: "ok", data };
}

export function okPaginated<T>(
  data: T[],
  pagination: PaginationMeta,
): OkPaginatedResponse<T> {
  return { status: "ok", data, pagination };
}

export function fail(message: string, code?: string): ErrorResponse {
  return code
    ? { status: "error", message, code }
    : { status: "error", message };
}

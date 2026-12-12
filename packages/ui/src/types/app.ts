import { LucideIcon } from "lucide-react";

export interface HttpResponse<T> {
  data: T;
  message: string;
  status: number;
  success: boolean;
}

export interface PagedResponse<T> {
  data: T[];
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface HttpError {
  errors: Record<string, string>;
  message: string;
  requestId: string;
  status: number;
  success: boolean;
}

export interface DefaultParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export type StatusVariant =
  "amber" | "danger" | "draft" | "info" | "neutral" | "success" | "warning";

export type Maybe<T> = T | null | undefined;

export type MaybePromie<T> = T | Promise<T>;

export type Option = {
  label: string;
  value: string;
  description?: string;
  disabled?: boolean;
  icon?: LucideIcon;
};

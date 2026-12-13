"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { adminRequest } from "@/api/admin.js";

export const emptyPagination = {
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 1,
  hasNextPage: false,
  hasPrevPage: false,
};

export function paginationFor(total, page = 1, limit = 10) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, limit)));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return {
    total,
    page: safePage,
    limit,
    totalPages,
    hasNextPage: safePage < totalPages,
    hasPrevPage: safePage > 1,
  };
}

/** Safely normalizes an API payload into an array regardless of wrapper shape. */
export function asArray(value) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return [];
  for (const key of ["items", "categories", "brands", "products", "orders", "customers", "coupons", "returns", "transactions", "data"]) {
    if (Array.isArray(value[key])) return value[key];
  }
  return [];
}

/** Single-resource query using .then().catch() error normalization. */
export function useAdminQuery(key, path) {
  return useQuery({
    queryKey: [...key],
    queryFn: () =>
      adminRequest(path)
        .then((result) => {
          if (!result?.success || result.data === undefined || result.data === null) {
            throw new Error(result?.message || "Unable to load data.");
          }
          return result.data;
        })
        .catch((error) => {
          throw new Error(error?.message || "Unable to load data.");
        }),
  });
}

/** List query that normalizes BFF pagination & rows via .then().catch(). */
export function useAdminList(key, path) {
  const initial = { items: [], pagination: emptyPagination };

  const query = useQuery({
    queryKey: [...key],
    queryFn: () =>
      adminRequest(path)
        .then((result) => {
          if (!result?.success) {
            throw new Error(result?.message || "Unable to load records.");
          }
          const items = asArray(result.data);
          return {
            items,
            pagination: result.pagination ?? paginationFor(items.length, 1, items.length || 10),
          };
        })
        .catch((error) => {
          throw new Error(error?.message || "Unable to load records.");
        }),
    placeholderData: initial,
    staleTime: 10_000,
  });

  return { ...query, data: query.data ?? initial };
}

/** Mutation wrapper for live admin endpoints preserving field validation errors. */
export function useAdminAction() {
  return useMutation({
    mutationFn: ({ path, method = "POST", body }) =>
      adminRequest(path, { method, body })
        .then((result) => {
          if (!result?.success) {
            const err = new Error(result?.message || "Request failed.");
            err.errors = Array.isArray(result?.errors) ? result.errors : undefined;
            err.status = result?.status;
            throw err;
          }
          return result.data;
        })
        .catch((error) => {
          if (error instanceof Error && (error.errors || error.status !== undefined)) {
            throw error;
          }
          throw new Error(error?.message || "Request failed.");
        }),
  });
}

/** Converts backend `{ errors: [{ field, message }] }` into a field map + toast message. */
export function parseApiFieldErrors(error) {
  const fieldMap = {};
  if (Array.isArray(error?.errors)) {
    for (const item of error.errors) {
      if (item?.field && !fieldMap[item.field]) {
        fieldMap[item.field] = item.message;
      }
    }
  }
  const firstFieldMsg = Array.isArray(error?.errors) && error.errors.length > 0
    ? error.errors.map((e) => (e.field ? `${e.field}: ${e.message}` : e.message)).slice(0, 2).join(" • ")
    : "";
  const message = firstFieldMsg || error?.message || "Request failed.";
  return { fieldMap, message };
}

/** Resolves populated-or-string relations returned by the API. */
export function entityName(value, fallback = "—") {
  if (!value) return fallback;
  if (typeof value === "string") return value;
  return value.name || value.email || fallback;
}

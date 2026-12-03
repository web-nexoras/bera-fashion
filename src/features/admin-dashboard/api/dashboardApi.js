import { adminRequest } from "@/api/admin.js";

/**
 * Executes an admin GET request with explicit .then().catch() handling.
 */
function fetchAdminResource(path, fallbackMessage, unwrapFn = (res) => res?.data) {
  return adminRequest(path)
    .then((result) => {
      if (!result?.success || result.data === undefined || result.data === null) {
        throw new Error(result?.message || fallbackMessage);
      }
      return unwrapFn(result);
    })
    .catch((error) => {
      throw new Error(error?.message || fallbackMessage);
    });
}

/** Part 1: Core store metrics (revenue, orders, customers, active products). */
export function fetchDashboardStats() {
  return fetchAdminResource("admin/dashboard", "Unable to load store metrics.");
}

/** Part 2: Monthly revenue & order volume chart data. */
export function fetchMonthlySales() {
  return fetchAdminResource(
    "admin/dashboard/monthly-sales",
    "Unable to load monthly sales.",
    (res) => (Array.isArray(res.data) ? res.data : [])
  );
}

/** Part 3: Recent admin orders summary list. */
export function fetchRecentDashboardOrders(limit = 50) {
  return fetchAdminResource(
    `orders/admin/all?page=1&limit=${limit}`,
    "Unable to load recent orders.",
    (res) => ({
      items: Array.isArray(res.data) ? res.data : [],
      pagination: res.pagination,
    })
  );
}

/** Part 4: Low-stock inventory variant alerts. */
export function fetchLowStockAlerts() {
  return fetchAdminResource(
    "inventory/low-stock",
    "Unable to load low-stock variants.",
    (res) => ({
      items: Array.isArray(res.data) ? res.data : [],
      pagination: res.pagination,
    })
  );
}

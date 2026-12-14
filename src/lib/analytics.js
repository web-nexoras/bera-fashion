const VISITOR_STORAGE_KEY = "bera_visitor_id";

export function getVisitorId() {
  if (typeof window === "undefined") return "";
  try {
    let existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (!existing || existing.length < 4) {
      existing =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(VISITOR_STORAGE_KEY, existing);
    }
    return existing;
  } catch {
    return "";
  }
}

export function trackAnalyticsEvent({
  eventType,
  productId = null,
  variantId = null,
  orderId = null,
  quantity = 1,
  searchQuery = "",
} = {}) {
  if (typeof window === "undefined" || !eventType) return;
  const visitorId = getVisitorId();
  if (!visitorId) return;

  const payload = {
    eventType,
    visitorId,
    productId: productId || undefined,
    variantId: variantId || undefined,
    orderId: orderId || undefined,
    quantity,
    searchQuery: searchQuery ? String(searchQuery).trim().slice(0, 160) : undefined,
    referrer: document.referrer || "",
    path: window.location.pathname || "/",
  };

  fetch("/api/backend/analytics/events", {
    method: "POST",
    keepalive: true,
    headers: {
      "Content-Type": "application/json",
      "X-Visitor-Id": visitorId,
    },
    body: JSON.stringify(payload),
  }).catch(() => {});
}

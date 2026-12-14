"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export const UNSEEN_COUNT_QUERY_KEY = ["admin", "orders", "unseen-count"];

export async function fetchUnseenOrdersCount() {
  const res = await fetch("/api/admin/orders/unseen-count", {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    throw new Error(payload?.message ?? "Unable to fetch unseen order count.");
  }
  return Number(payload.data?.unseenCount ?? 0);
}

export async function markOrderSeenRequest(orderId) {
  const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/seen`, {
    method: "PATCH",
    credentials: "same-origin",
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    throw new Error(payload?.message ?? "Unable to mark order as seen.");
  }
  return payload.data;
}

export async function markAllOrdersSeenRequest() {
  const res = await fetch("/api/admin/orders/mark-all-seen", {
    method: "PATCH",
    credentials: "same-origin",
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    throw new Error(payload?.message ?? "Unable to mark orders as seen.");
  }
  return payload.data;
}

export function formatUnseenBadge(count) {
  const n = Number(count ?? 0);
  if (!Number.isFinite(n) || n <= 0) return "";
  return n > 99 ? "99+" : String(n);
}

/**
 * Polls the unseen orders count every 25s while the tab is visible,
 * pauses when hidden, and refetches on window focus.
 */
export function useAdminUnseenOrders() {
  const queryClient = useQueryClient();
  const [visible, setVisible] = useState(
    () => typeof document === "undefined" || document.visibilityState === "visible",
  );

  useEffect(() => {
    const onVisibility = () => {
      const isNowVisible = document.visibilityState === "visible";
      setVisible(isNowVisible);
      if (isNowVisible) {
        void queryClient.invalidateQueries({ queryKey: UNSEEN_COUNT_QUERY_KEY });
      }
    };
    const onFocus = () => {
      void queryClient.invalidateQueries({ queryKey: UNSEEN_COUNT_QUERY_KEY });
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
    };
  }, [queryClient]);

  const query = useQuery({
    queryKey: UNSEEN_COUNT_QUERY_KEY,
    queryFn: fetchUnseenOrdersCount,
    refetchInterval: visible ? 25_000 : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  const unseenCount = Number(query.data ?? 0);
  return {
    ...query,
    unseenCount,
    badgeLabel: formatUnseenBadge(unseenCount),
  };
}

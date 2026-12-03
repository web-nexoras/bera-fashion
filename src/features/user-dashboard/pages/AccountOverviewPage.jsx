"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import {
  fetchUserOrders,
  fetchUserReturns,
  fetchUserWishlist,
} from "../api/userDashboardApi";
import { OverviewQuickActions } from "../components/overview/OverviewQuickActions";
import { OverviewRecentOrders } from "../components/overview/OverviewRecentOrders";
import { OverviewStatsGrid } from "../components/overview/OverviewStatsGrid";
import { OverviewWelcomeBanner } from "../components/overview/OverviewWelcomeBanner";

export default function AccountOverviewPage() {
  const { user } = useAuth();

  // Separate part-by-part queries backed by explicit .then().catch() API handlers.
  const ordersQuery = useQuery({
    queryKey: ["account", "orders"],
    queryFn: fetchUserOrders,
  });
  const wishlistQuery = useQuery({
    queryKey: ["account", "wishlist"],
    queryFn: fetchUserWishlist,
  });
  const returnsQuery = useQuery({
    queryKey: ["account", "returns"],
    queryFn: fetchUserReturns,
  });

  const orders = ordersQuery.data ?? [];
  const totalSpent =
    orders.length > 0
      ? orders
          .filter((order) => order.orderStatus !== "cancelled")
          .reduce((sum, order) => sum + order.pricing.total, 0)
      : (user?.totalSpent ?? 0);

  return (
    <div className="animate-fade-up space-y-8">
      <OverviewWelcomeBanner user={user} />

      <OverviewStatsGrid
        orderCount={orders.length || (user?.totalOrders ?? 0)}
        totalSpent={totalSpent}
        wishlistCount={wishlistQuery.data?.length ?? 0}
        returnsCount={returnsQuery.data?.length ?? 0}
        loading={ordersQuery.isLoading || wishlistQuery.isLoading || returnsQuery.isLoading}
      />

      <OverviewRecentOrders orders={orders} loading={ordersQuery.isLoading} />

      <OverviewQuickActions />
    </div>
  );
}

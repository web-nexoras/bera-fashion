"use client";

import { Banknote, Boxes, PackageCheck, ShoppingCart, TrendingUp, Users } from "lucide-react";
import { formatBDT } from "@/lib/utils";
import { formatAdminNumber } from "../../data/adminDashboardData";
import { StatCard } from "../StatCard";

export function DashboardStatsGrid({ stats }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard
        href="/admin/reports"
        label="Total revenue"
        value={stats ? formatBDT(stats.totalRevenue ?? 0) : "—"}
        icon={<Banknote className="size-5" />}
        growth={stats?.revenueGrowth}
        hint={
          stats
            ? `${formatBDT(stats.revenueToday ?? stats.todaysRevenue ?? 0)} today`
            : "Live data unavailable"
        }
      />
      <StatCard
        href="/admin/reports"
        label="Net profit"
        value={stats ? formatBDT(stats.totalProfit ?? 0) : "—"}
        icon={<TrendingUp className="size-5" />}
        hint={
          stats
            ? stats.hasCostPricesConfigured
              ? `Cost: ${formatBDT(stats.totalCost ?? 0)} deducted`
              : "Add Cost Price on variants for exact profit"
            : "Live data unavailable"
        }
      />
      <StatCard
        href="/admin/orders"
        label="Items sold"
        value={stats ? `${formatAdminNumber(stats.totalItemsSold ?? 0)} pcs` : "—"}
        icon={<PackageCheck className="size-5" />}
        hint={
          stats
            ? `${formatAdminNumber(stats.itemsSoldToday ?? 0)} pcs today · ${formatAdminNumber(stats.deliveredOrders ?? 0)} delivered`
            : "Live data unavailable"
        }
      />
      <StatCard
        href="/admin/orders"
        label="Total orders"
        value={stats ? formatAdminNumber(stats.totalOrders ?? 0) : "—"}
        icon={<ShoppingCart className="size-5" />}
        growth={stats?.orderGrowth}
        hint={stats ? `${stats.pendingOrders ?? 0} awaiting fulfilment` : "Live data unavailable"}
      />
      <StatCard
        href="/admin/customers"
        label="Customers"
        value={stats ? formatAdminNumber(stats.totalCustomers ?? 0) : "—"}
        icon={<Users className="size-5" />}
        growth={stats?.customerGrowth}
        hint={
          stats
            ? `${formatAdminNumber(stats.newCustomersToday ?? 0)} new today`
            : "Live data unavailable"
        }
      />
      <StatCard
        href="/admin/products"
        label="Active products"
        value={stats ? formatAdminNumber(stats.totalProducts ?? 0) : "—"}
        icon={<Boxes className="size-5" />}
        hint={
          stats
            ? `${stats.lowStockVariants ?? stats.lowStockItems ?? 0} variants low in stock`
            : "Live data unavailable"
        }
        trend="flat"
      />
    </div>
  );
}

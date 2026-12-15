"use client";

import { Banknote, Boxes, ShoppingCart, Users } from "lucide-react";
import { formatBDT } from "@/lib/utils";
import { formatAdminNumber } from "../../data/adminDashboardData";
import { StatCard } from "../StatCard";

export function DashboardStatsGrid({ stats }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        href="/admin/reports"
        label="Total revenue"
        value={stats ? formatBDT(stats.totalRevenue) : "—"}
        icon={<Banknote className="size-5" />}
        growth={stats?.revenueGrowth}
        hint={
          stats
            ? `${formatBDT(stats.revenueToday ?? stats.todaysRevenue ?? 0)} today`
            : "Live data unavailable"
        }
      />
      <StatCard
        href="/admin/orders"
        label="Total orders"
        value={stats ? formatAdminNumber(stats.totalOrders) : "—"}
        icon={<ShoppingCart className="size-5" />}
        growth={stats?.orderGrowth}
        hint={stats ? `${stats.pendingOrders ?? 0} awaiting fulfilment` : "Live data unavailable"}
      />
      <StatCard
        href="/admin/customers"
        label="Customers"
        value={stats ? formatAdminNumber(stats.totalCustomers) : "—"}
        icon={<Users className="size-5" />}
        growth={stats?.customerGrowth}
        hint={stats ? "Registered accounts" : "Live data unavailable"}
      />
      <StatCard
        href="/admin/products"
        label="Active products"
        value={stats ? formatAdminNumber(stats.totalProducts) : "—"}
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

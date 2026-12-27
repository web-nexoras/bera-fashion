"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Banknote, ClipboardList, Plus, Warehouse } from "lucide-react";
import { Skeleton } from "@/components/ui/feedback";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeading } from "@/components/ui/section-heading";
import { ORDER_STATUSES } from "@/lib/constants";
import { titleCase } from "@/lib/utils";
import {
  fetchDashboardStats,
  fetchLowStockAlerts,
  fetchMonthlySales,
  fetchRecentDashboardOrders,
} from "../api/dashboardApi";
import { MONTH_LABELS } from "../data/adminDashboardData";
import { DashboardStatsGrid } from "../components/overview/DashboardStatsGrid";
import { LowStockAlertCard } from "../components/overview/LowStockAlertCard";
import { RecentOrdersCard } from "../components/overview/RecentOrdersCard";

const RevenueAreaChart = dynamic(
  () => import("../components/Charts").then((mod) => mod.RevenueAreaChart),
  { loading: () => <Skeleton className="h-[280px] w-full" /> }
);
const OrdersBarChart = dynamic(
  () => import("../components/Charts").then((mod) => mod.OrdersBarChart),
  { loading: () => <Skeleton className="h-[250px] w-full" /> }
);
const OrderStatusDonut = dynamic(
  () => import("../components/Charts").then((mod) => mod.OrderStatusDonut),
  { loading: () => <Skeleton className="h-[260px] w-full" /> }
);

export default function AdminDashboardPage() {
  // Fetch each dashboard section independently using separate part-by-part functions.
  const statsQuery = useQuery({
    queryKey: ["admin", "dashboard", "stats"],
    queryFn: fetchDashboardStats,
  });
  const salesQuery = useQuery({
    queryKey: ["admin", "dashboard", "monthly-sales"],
    queryFn: fetchMonthlySales,
  });
  const ordersQuery = useQuery({
    queryKey: ["admin", "dashboard", "recent-orders"],
    queryFn: () => fetchRecentDashboardOrders(50),
  });
  const stockQuery = useQuery({
    queryKey: ["admin", "dashboard", "low-stock"],
    queryFn: fetchLowStockAlerts,
  });

  const stats = statsQuery.data;
  const sales = (salesQuery.data ?? []).map((row) => ({
    ...row,
    month: typeof row.month === "number" ? (MONTH_LABELS[row.month - 1] ?? String(row.month)) : row.month,
  }));
  const orders = useMemo(() => ordersQuery.data?.items ?? [], [ordersQuery.data]);
  const lowStockItems = stockQuery.data?.items ?? [];

  const statusSlices = useMemo(() => {
    const counts = ORDER_STATUSES.reduce((acc, status) => {
      acc[status] = 0;
      return acc;
    }, {});
    orders.forEach((order) => {
      counts[order.orderStatus] = (counts[order.orderStatus] ?? 0) + 1;
    });
    return ORDER_STATUSES.map((status) => ({ name: titleCase(status), value: counts[status] ?? 0 }));
  }, [orders]);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Dashboard"
        description="A live overview of store performance, orders and inventory health."
        action={
          <ButtonLink href="/admin/products/new" size="md">
            <Plus className="size-4" /> Add product
          </ButtonLink>
        }
      />

      <DashboardStatsGrid stats={stats} />

      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <Link href="/admin/reports" className="block rounded-2xl transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
        <Card>
          <CardHeader
            title="Revenue & profit overview"
            description="Monthly sales revenue and net profit across the current year"
            action={
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">
                <Banknote className="size-3.5" /> BDT
              </span>
            }
          />
          <CardBody className="pt-3">
            <RevenueAreaChart data={sales} />
          </CardBody>
        </Card>
        </Link>
        <Link href="/admin/orders" className="block rounded-2xl transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
        <Card>
          <CardHeader title="Order status" description="Distribution of recent orders" />
          <CardBody className="pt-3">
            <OrderStatusDonut data={statusSlices} />
          </CardBody>
        </Card>
        </Link>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <Link href="/admin/orders" className="block rounded-2xl transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
        <Card>
          <CardHeader title="Order volume" description="Orders placed each month" />
          <CardBody className="pt-3">
            <OrdersBarChart data={sales} height={250} />
          </CardBody>
        </Card>
        </Link>
        <LowStockAlertCard items={lowStockItems} />
      </div>

      <RecentOrdersCard orders={orders} />

      <Card>
        <CardHeader title="Quick actions" description="Common tasks, one click away" />
        <CardBody className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { href: "/admin/products/new", label: "Add a product", hint: "Create a new listing", icon: Plus },
            {
              href: "/admin/orders",
              label: "Review orders",
              hint: stats ? `${stats.pendingOrders} pending` : "Open orders",
              icon: ClipboardList,
            },
            {
              href: "/admin/inventory",
              label: "Adjust stock",
              hint: stats ? `${stats.lowStockVariants ?? stats.lowStockItems ?? 0} low items` : "View stock",
              icon: Warehouse,
            },
            { href: "/admin/reports", label: "View reports", hint: "Sales & inventory", icon: Banknote },
          ].map((action) => {
            const Icon = action.icon;
            return (
              <ButtonLink key={action.href} href={action.href} variant="outline" className="h-auto items-start gap-3 p-4 text-left">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Icon className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-ink-900">{action.label}</span>
                  <span className="mt-0.5 block text-[11px] font-normal text-ink-500">{action.hint}</span>
                </span>
              </ButtonLink>
            );
          })}
        </CardBody>
      </Card>
    </div>
  );
}

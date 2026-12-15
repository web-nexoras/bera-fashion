"use client";
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { toast } from "sonner";
import { Banknote, ClipboardList, Download, Eye, Package, Search, ShoppingBag, ShoppingCart, TrendingUp } from "lucide-react";
import { useAdminQuery } from "@/features/admin-dashboard/api/adminQuery";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { StatCard } from "@/features/admin-dashboard/components/StatCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/section-heading";
import { MONTH_LABELS } from "@/features/admin-dashboard/data/adminDashboardData";
import { formatBDT, formatDate, formatDateTime } from "@/lib/utils";
import { Pagination } from "@/components/ui/pagination";

const RevenueAreaChart = dynamic(() => import("@/features/admin-dashboard/components/Charts").then((mod) => mod.RevenueAreaChart), {
  loading: () => <Skeleton className="h-[300px] w-full" />,
});
const OrdersBarChart = dynamic(() => import("@/features/admin-dashboard/components/Charts").then((mod) => mod.OrdersBarChart), {
  loading: () => <Skeleton className="h-[300px] w-full" />,
});
const monthDate = (month) => {
    const year = new Date().getFullYear();
    const monthIndex = typeof month === "number"
        ? month - 1
        : MONTH_LABELS.findIndex((label) => label.toLowerCase() === String(month).slice(0, 3).toLowerCase());
    const idx = monthIndex >= 0 ? monthIndex : 0;
    return `${year}-${String(idx + 1).padStart(2, "0")}-01`;
};
export default function AdminReportsPage() {
    const salesQuery = useAdminQuery(["admin", "reports", "monthly-sales"], "admin/dashboard/monthly-sales");
    const inventoryQuery = useAdminQuery(["admin", "reports", "inventory"], "admin/reports/inventory");
    const analyticsQuery = useAdminQuery(["admin", "analytics", "overview"], "analytics/admin/overview?days=30&abandonedAfterMinutes=30");
    const [visitorPage, setVisitorPage] = useState(1);
    const [productPage, setProductPage] = useState(1);
    const visitorsQuery = useAdminQuery(
      ["admin", "analytics", "visitors", visitorPage],
      `analytics/admin/visitors?days=30&page=${visitorPage}&limit=10`,
    );
    const topProductsQuery = useAdminQuery(
      ["admin", "analytics", "top-products", productPage],
      `analytics/admin/top-products?page=${productPage}&limit=10`,
    );
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const sales = useMemo(() => {
        const raw = Array.isArray(salesQuery.data) ? salesQuery.data : [];
        return raw.map((row) => ({
            ...row,
            month: typeof row.month === "number" ? (MONTH_LABELS[row.month - 1] ?? String(row.month)) : row.month,
        }));
    }, [salesQuery.data]);
    const inventory = useMemo(() => {
        const raw = inventoryQuery.data;
        if (!raw) return null;
        if (!Array.isArray(raw)) return raw;
        return {
            totalVariants: raw.length,
            lowStock: raw.filter((v) => v.stock > 0 && v.stock <= (v.lowStockThreshold ?? 5)).length,
            outOfStock: raw.filter((v) => v.stock === 0).length,
            totalValue: raw.reduce((sum, v) => sum + Number(v.price ?? 0) * Number(v.stock ?? 0), 0),
        };
    }, [inventoryQuery.data]);
    const filtered = useMemo(() => (Array.isArray(sales) ? sales : []).filter((row) => {
        const date = monthDate(row.month);
        return (!from || date >= from) && (!to || date <= to);
    }), [sales, from, to]);
    const totalRevenue = filtered.reduce((sum, row) => sum + row.revenue, 0);
    const totalOrders = filtered.reduce((sum, row) => sum + row.orders, 0);
    const averageOrder = totalOrders ? totalRevenue / totalOrders : 0;
    const bdToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const [bdYear, bdMonth, bdDay] = bdToday.split("-").map(Number);
    const yesterdayDate = new Date(Date.UTC(bdYear, bdMonth - 1, bdDay - 1, 6));
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const bdYesterday = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(yesterdayDate);
    const todayVisitors = analyticsQuery.data?.daily?.find((row) => row.dateKey === bdToday)?.uniqueVisitors ?? 0;
    const yesterdayVisitors = analyticsQuery.data?.daily?.find((row) => row.dateKey === bdYesterday)?.uniqueVisitors ?? 0;
    const exportCsv = () => {
        const csv = [
            "Month,Revenue (BDT),Orders",
            ...filtered.map((row) => `${row.month},${row.revenue},${row.orders}`),
        ].join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `bera-sales-report-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        toast.success("Sales report exported as CSV.");
    };
    return (<div className="space-y-6">
      <PageHeading title="Reports" description="Sales performance and inventory health at a glance." action={<Button onClick={exportCsv} disabled={!sales?.length}>
            <Download className="size-4"/> Export CSV
          </Button>}/>

      <Card>
        <CardBody className="flex flex-wrap items-end gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-700">From</label>
            <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="w-44"/>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-700">To</label>
            <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="w-44"/>
          </div>
          <div className="flex flex-wrap gap-2 pb-0.5">
            <Badge tone="brand">{filtered.length} months in range</Badge>
            <button onClick={() => { setFrom(""); setTo(""); }} className="text-xs font-semibold text-brand-700 hover:underline">
              Reset range
            </button>
          </div>
        </CardBody>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue in range" value={Array.isArray(sales) ? formatBDT(totalRevenue) : "—"} icon={<Banknote className="size-5"/>} hint="BDT · filtered period" trend="flat"/>
        <StatCard label="Orders in range" value={Array.isArray(sales) ? totalOrders.toLocaleString("en-BD") : "—"} icon={<ClipboardList className="size-5"/>} hint="Across selected months" trend="flat"/>
        <StatCard label="Average order value" value={Array.isArray(sales) ? formatBDT(Math.round(averageOrder)) : "—"} icon={<TrendingUp className="size-5"/>} hint="Revenue ÷ orders" trend="flat"/>
        <StatCard label="Inventory value" value={inventory ? formatBDT(inventory.totalValue) : "—"} icon={<Package className="size-5"/>} hint="At current retail prices" trend="flat"/>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Sales report" description="Revenue by month for the selected range"/>
          <CardBody className="pt-3">
            <RevenueAreaChart data={filtered} height={300}/>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Order volume" description="Orders placed by month"/>
          <CardBody className="pt-3">
            <OrdersBarChart data={filtered} height={300}/>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Inventory report" description="Snapshot of catalogue stock health"/>
        <CardBody className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Total variants", value: inventory?.totalVariants ?? "—", note: "Across all products", tone: "text-ink-900" },
            { label: "Low stock", value: inventory?.lowStock ?? "—", note: "Needs restocking", tone: "text-amber-600" },
            { label: "Out of stock", value: inventory?.outOfStock ?? "—", note: "Currently unavailable", tone: "text-red-600" },
            { label: "Stock value", value: inventory ? formatBDT(inventory.totalValue) : "—", note: "Retail valuation", tone: "text-brand-700" },
        ].map((item) => (<div key={item.label} className="rounded-xl border border-ink-100 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">{item.label}</p>
              <p className={`mt-2 font-display text-2xl font-bold ${item.tone}`}>{item.value}</p>
              <p className="mt-1 text-[11px] text-ink-400">{item.note}</p>
            </div>))}
        </CardBody>
      </Card>

      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Product views (30d)" value={(analyticsQuery.data?.summary?.productViews ?? 0).toLocaleString("en-BD")} icon={<Eye className="size-5"/>} hint="Bots & staff excluded" trend="flat"/>
          <StatCard label="Cart additions (30d)" value={(analyticsQuery.data?.summary?.addToCarts ?? 0).toLocaleString("en-BD")} icon={<ShoppingCart className="size-5"/>} hint="Items added to bag" trend="flat"/>
          <StatCard label="Checkout starts (30d)" value={(analyticsQuery.data?.summary?.checkoutStarts ?? 0).toLocaleString("en-BD")} icon={<ShoppingBag className="size-5"/>} hint={`Conversion: ${analyticsQuery.data?.summary?.viewToOrderRate ?? 0}%`} trend="flat"/>
          <StatCard label="Abandoned carts" value={(analyticsQuery.data?.summary?.abandonedCartCount ?? 0).toLocaleString("en-BD")} icon={<Search className="size-5"/>} hint="Idle 30m+ with items" trend="flat"/>
        </div>

        <Card>
          <CardHeader
            title="Recent visitors"
            description="Unique visitors and product activity from the last 30 days"
            action={<div className="flex gap-2"><Badge tone="brand">Today {todayVisitors}</Badge><Badge tone="neutral">Yesterday {yesterdayVisitors}</Badge></div>}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead><tr className="border-b border-ink-100 bg-ink-50/60 text-[10px] font-bold uppercase tracking-wider text-ink-500">
                <th className="px-5 py-3">Visitor</th><th className="px-5 py-3">Account</th><th className="px-5 py-3">Last active</th><th className="px-5 py-3 text-right">Product views</th><th className="px-5 py-3 text-right">Events</th>
              </tr></thead>
              <tbody className="divide-y divide-ink-100">
                {(visitorsQuery.data?.visitors ?? []).map((visitor) => <tr key={visitor.visitorId}>
                  <td className="px-5 py-3 font-mono text-ink-700">{visitor.visitorId}</td>
                  <td className="px-5 py-3 text-ink-700">{visitor.name || visitor.email || "Guest"}</td>
                  <td className="px-5 py-3 text-ink-500">{formatDateTime(visitor.lastSeenAt)}</td>
                  <td className="px-5 py-3 text-right font-semibold text-ink-800">{visitor.productViews}</td>
                  <td className="px-5 py-3 text-right text-ink-600">{visitor.events}</td>
                </tr>)}
                {!(visitorsQuery.data?.visitors?.length) && <tr><td colSpan={5} className="px-5 py-8 text-center text-ink-500">{visitorsQuery.isLoading ? "Loading visitor activity…" : "No visitor activity in this period."}</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="border-t border-ink-100 px-5 py-3">{visitorsQuery.data?.pagination && <Pagination pagination={visitorsQuery.data.pagination} onPage={setVisitorPage} />}</div>
        </Card>

        <Card>
          <CardHeader title="Most viewed products" description="Products attracting the most shopper attention" />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead><tr className="border-b border-ink-100 bg-ink-50/60 text-[10px] font-bold uppercase tracking-wider text-ink-500">
                <th className="px-5 py-3">Product</th><th className="px-5 py-3 text-right">Views</th><th className="px-5 py-3 text-right">Carts</th><th className="px-5 py-3 text-right">Orders</th><th className="px-5 py-3 text-right">Price</th>
              </tr></thead>
              <tbody className="divide-y divide-ink-100">
                {(topProductsQuery.data?.products ?? []).map((product) => <tr key={product._id}>
                  <td className="px-5 py-3"><Link href={`/admin/products/${product._id}`} className="font-semibold text-ink-900 hover:text-brand-700 hover:underline">{product.name}</Link><p className="mt-0.5 text-[11px] text-ink-400">SKU: {product.sku}</p></td>
                  <td className="px-5 py-3 text-right font-semibold text-ink-800">{Number(product.viewCount || 0).toLocaleString("en-BD")}</td>
                  <td className="px-5 py-3 text-right text-ink-600">{Number(product.cartCount || 0).toLocaleString("en-BD")}</td>
                  <td className="px-5 py-3 text-right text-ink-600">{Number(product.purchaseCount || 0).toLocaleString("en-BD")}</td>
                  <td className="px-5 py-3 text-right font-semibold text-ink-800">{formatBDT(product.price)}</td>
                </tr>)}
                {!(topProductsQuery.data?.products?.length) && <tr><td colSpan={5} className="px-5 py-8 text-center text-ink-500">{topProductsQuery.isLoading ? "Loading product activity…" : "No product views yet."}</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="border-t border-ink-100 px-5 py-3">{topProductsQuery.data?.pagination && <Pagination pagination={topProductsQuery.data.pagination} onPage={setProductPage} />}</div>
        </Card>

        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader title="Viewed but not purchased" description="Products drawing shopper interest without matching orders"/>
            <CardBody>
              {analyticsQuery.isLoading ? (
                <Skeleton className="h-44 w-full" />
              ) : (analyticsQuery.data?.viewedNotPurchased?.length ?? 0) === 0 ? (
                <EmptyState icon={<Eye className="size-5"/>} title="No unpurchased view gaps yet" description="Once shoppers browse products without ordering them, insights appear here." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-ink-100 text-[10px] font-bold uppercase tracking-wider text-ink-400">
                        <th className="py-2 pr-3">Product</th>
                        <th className="py-2 pr-3">Views</th>
                        <th className="py-2 pr-3">Carts</th>
                        <th className="py-2 pr-3">Orders</th>
                        <th className="py-2 text-right">Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-50">
                      {analyticsQuery.data.viewedNotPurchased.map((item) => (
                        <tr key={item._id} className="hover:bg-cream-50/60">
                          <td className="py-2.5 pr-3">
                            <Link href={`/admin/products/${item._id}`} className="font-semibold text-ink-900 hover:text-brand-700 hover:underline">
                              {item.name}
                            </Link>
                            <p className="text-[11px] text-ink-400">SKU: {item.sku}</p>
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-ink-800">{item.viewCount}</td>
                          <td className="py-2.5 pr-3 text-ink-600">{item.cartCount}</td>
                          <td className="py-2.5 pr-3 text-ink-600">{item.purchaseCount}</td>
                          <td className="py-2.5 text-right font-semibold text-ink-900">{formatBDT(item.price)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Abandoned carts" description="Customer and guest carts inactive for over 30 minutes"/>
            <CardBody>
              {analyticsQuery.isLoading ? (
                <Skeleton className="h-44 w-full" />
              ) : (analyticsQuery.data?.abandonedCarts?.length ?? 0) === 0 ? (
                <EmptyState icon={<ShoppingCart className="size-5"/>} title="No abandoned carts" description="Active carts older than 30 minutes with items appear here automatically." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-ink-100 text-[10px] font-bold uppercase tracking-wider text-ink-400">
                        <th className="py-2 pr-3">Shopper</th>
                        <th className="py-2 pr-3">Items</th>
                        <th className="py-2 pr-3">Subtotal</th>
                        <th className="py-2 text-right">Last updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-50">
                      {analyticsQuery.data.abandonedCarts.map((cart) => (
                        <tr key={cart._id} className="hover:bg-cream-50/60">
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-ink-900">{cart.customerName}</p>
                            <p className="text-[11px] text-ink-400">{cart.customerEmail || cart.customerPhone || "Anonymous session"}</p>
                          </td>
                          <td className="py-2.5 pr-3 text-ink-700">
                            {cart.itemCount} item{cart.itemCount === 1 ? "" : "s"}
                            {cart.items?.[0]?.name && (
                              <p className="truncate max-w-[160px] text-[11px] text-ink-400">{cart.items[0].name}</p>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-brand-700">{formatBDT(cart.subtotal)}</td>
                          <td className="py-2.5 text-right text-ink-500">{formatDate(cart.updatedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        {(analyticsQuery.data?.topSearches?.length ?? 0) > 0 && (
          <Card>
            <CardHeader title="Top customer searches (30d)" description="Real search phrases entered by storefront shoppers"/>
            <CardBody className="flex flex-wrap gap-2">
              {analyticsQuery.data.topSearches.map((item) => (
                <Badge key={item.query} tone="brand">
                  {item.query} ({item.count})
                </Badge>
              ))}
            </CardBody>
          </Card>
        )}
      </div>
    </div>);
}

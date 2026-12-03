import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { Skeleton } from "@/components/ui/feedback";
import { formatBDT, formatDate } from "@/lib/utils";

export function OverviewRecentOrders({ orders = [], loading }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Recent orders"
        description="Your latest purchases at a glance"
        action={
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
          >
            View all <ArrowRight className="size-3.5" />
          </Link>
        }
      />
      {loading ? (
        <div className="space-y-3 p-5">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : (
        <DataTable
          columns={[
            { key: "order", label: "Order" },
            { key: "date", label: "Date" },
            { key: "items", label: "Items" },
            { key: "total", label: "Total", align: "right" },
            { key: "status", label: "Status" },
          ]}
          rows={orders.slice(0, 5).map((order) => ({
            order: (
              <Link href={`/account/orders/${order._id}`} className="font-bold text-ink-800 hover:text-brand-700">
                {order.orderNumber}
              </Link>
            ),
            date: <span className="text-ink-500">{formatDate(order.createdAt)}</span>,
            items: (
              <span className="text-ink-500">
                {order.items.length} item{order.items.length > 1 ? "s" : ""}
              </span>
            ),
            total: <span className="font-semibold text-ink-900">{formatBDT(order.pricing.total)}</span>,
            status: <Badge status={order.orderStatus} dot />,
          }))}
          empty="No orders yet. Your first order will appear here."
        />
      )}
    </Card>
  );
}

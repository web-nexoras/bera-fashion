"use client";

import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { formatBDT, formatDate } from "@/lib/utils";
import { entityName } from "../../api/adminQuery";

export function RecentOrdersCard({ orders = [] }) {
  return (
    <Card>
      <CardHeader
        title="Recent orders"
        description="The latest activity across your store"
        action={
          <ButtonLink href="/admin/orders" variant="secondary" size="sm">
            View all orders <ArrowRight className="size-3.5" />
          </ButtonLink>
        }
      />
      <DataTable
        columns={[
          { key: "order", label: "Order" },
          { key: "customer", label: "Customer" },
          { key: "date", label: "Date" },
          { key: "items", label: "Items", align: "center" },
          { key: "total", label: "Total", align: "right" },
          { key: "payment", label: "Payment" },
          { key: "status", label: "Status" },
        ]}
        rows={orders.slice(0, 6).map((order) => ({
          order: (
            <ButtonLink
              href={`/admin/orders?order=${order._id}`}
              variant="ghost"
              size="sm"
              className="-ml-3 font-semibold text-brand-700"
            >
              {order.orderNumber}
            </ButtonLink>
          ),
          customer: entityName(order.user),
          date: formatDate(order.createdAt),
          items: order.items.length,
          total: <span className="font-semibold text-ink-900">{formatBDT(order.pricing.total)}</span>,
          payment: <Badge status={order.paymentStatus} />,
          status: <Badge status={order.orderStatus} dot />,
        }))}
        empty="No orders yet."
      />
    </Card>
  );
}

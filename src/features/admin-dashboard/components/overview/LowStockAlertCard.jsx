"use client";

import { ArrowRight, PackageSearch } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

export function LowStockAlertCard({ items = [] }) {
  const lowStock = items.slice(0, 6);

  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Low stock alert"
        description="Variants that need restocking soon"
        action={
          <ButtonLink href="/admin/inventory" variant="ghost" size="sm">
            Manage <ArrowRight className="size-3.5" />
          </ButtonLink>
        }
      />
      <CardBody className="flex-1 space-y-1 p-3">
        {lowStock.length ? (
          lowStock.map((item) => (
            <div
              key={item._id}
              className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-brand-50/40"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-500">
                <PackageSearch className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ink-800">
                  {item.product?.name ?? item.productName ?? "Product"}
                </p>
                <p className="truncate text-[11px] text-ink-500">
                  {item.sku} {item.size ? `· ${item.size}` : ""}
                </p>
              </div>
              <Badge tone={item.stock === 0 ? "danger" : "warning"}>{item.stock} left</Badge>
            </div>
          ))
        ) : (
          <p className="px-3 py-10 text-center text-xs text-ink-500">All variants are well stocked.</p>
        )}
      </CardBody>
    </Card>
  );
}

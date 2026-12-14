"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BarChart3 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { SectionHeading } from "@/components/ui/section-heading";
import { ProductForm } from "../../../components/ProductForm";
import { ProductMediaVariants } from "../../../components/ProductMediaVariants";
import {
  parseApiFieldErrors,
  useAdminAction,
  useAdminList,
  useAdminQuery,
} from "../../../api/adminQuery";

export default function AdminEditProductPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const productQuery = useAdminQuery(["admin", "product", id], `/products/${id}`);
  const statsQuery = useAdminQuery(["admin", "analytics", "product", id], `/analytics/admin/products/${id}`);
  const categories = useAdminList(["admin", "categories"], "/categories?limit=100");
  const brands = useAdminList(["admin", "brands"], "/brands?limit=100");
  const action = useAdminAction();
  const [serverErrors, setServerErrors] = useState({});

  const handleUpdate = async (payload) => {
    if (action.isPending) return;
    setServerErrors({});
    try {
      await action.mutateAsync({
        path: `/products/${id}`,
        method: "PUT",
        body: payload,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "product", id] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
      ]);
      toast.success("Product updated successfully");
    } catch (error) {
      const { fieldMap, message } = parseApiFieldErrors(error);
      setServerErrors(fieldMap);
      toast.error(message);
    }
  };

  if (productQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (productQuery.isError || !productQuery.data) {
    return (
      <ErrorState
        message={productQuery.error?.message || "Could not load this product."}
        onRetry={() => productQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <SectionHeading
          eyebrow="Catalog"
          title={productQuery.data.name}
          description={`SKU: ${productQuery.data.sku}`}
        />
        <Link href="/admin/products">
          <Button variant="outline" size="sm">
            <ArrowLeft className="size-4" /> Back to products
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader
          title="Product performance"
          description="Live conversion counters tracked from customer browsing, cart additions, and purchases"
          action={<BarChart3 className="size-4 text-brand-700" />}
        />
        <CardBody className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "Views", value: statsQuery.data?.viewCount ?? productQuery.data.viewCount ?? 0, sub: `${statsQuery.data?.recent30d?.views ?? 0} in 30d` },
            { label: "Cart adds", value: statsQuery.data?.cartCount ?? productQuery.data.cartCount ?? 0, sub: `${statsQuery.data?.addToCartRate ?? 0}% of views` },
            { label: "Purchases", value: statsQuery.data?.purchaseCount ?? productQuery.data.purchaseCount ?? 0, sub: `${statsQuery.data?.conversionRate ?? 0}% view conversion` },
            { label: "30d purchases", value: statsQuery.data?.recent30d?.purchases ?? 0, sub: "Completed units" },
            { label: "Total units sold", value: statsQuery.data?.totalSold ?? productQuery.data.totalSold ?? 0, sub: "Lifetime sales" },
          ].map((metric) => (
            <div key={metric.label} className="rounded-xl border border-ink-100 bg-cream-50/60 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-500">{metric.label}</p>
              <p className="mt-1.5 font-display text-2xl font-bold text-ink-900">{metric.value}</p>
              <p className="mt-0.5 text-[11px] text-ink-400">{metric.sub}</p>
            </div>
          ))}
        </CardBody>
      </Card>

      <ProductForm
        key={productQuery.data._id}
        initial={productQuery.data}
        categories={categories.data.items}
        brands={brands.data.items}
        onSubmit={handleUpdate}
        submitting={action.isPending}
        submitLabel="Update product"
        serverErrors={serverErrors}
      />

      <ProductMediaVariants
        product={productQuery.data}
        onUpdated={() => productQuery.refetch()}
      />
    </div>
  );
}

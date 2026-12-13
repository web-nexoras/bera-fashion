"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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

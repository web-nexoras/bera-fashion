"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import api from "@/api/client.js";
import { ProductForm } from "../../../components/ProductForm";
import { parseApiFieldErrors, useAdminAction, useAdminList } from "../../../api/adminQuery";

export default function AdminNewProductPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const categories = useAdminList(["admin", "categories"], "/categories?limit=100");
  const brands = useAdminList(["admin", "brands"], "/brands?limit=100");
  const action = useAdminAction();
  const [serverErrors, setServerErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const handleCreate = async (payload, imageFiles = [], initialVariant = null) => {
    if (busy || action.isPending) return;
    setBusy(true);
    setServerErrors({});

    try {
      const created = await action.mutateAsync({ path: "/products", body: payload });
      const productId = created?._id;
      if (!productId) {
        throw new Error("Product created without an ID.");
      }

      if (imageFiles.length > 0) {
        const formData = new FormData();
        imageFiles.forEach((file) => formData.append("images", file));
        const imgRes = await api.post(`/products/${productId}/images`, formData);
        if (!imgRes.data?.success) {
          toast.warning(imgRes.data?.message || "Product created, but image upload failed.");
        }
      }

      if (initialVariant) {
        const varRes = await api.post(`/products/${productId}/variants`, {
          variants: [initialVariant],
        });
        if (!varRes.data?.success) {
          toast.warning(varRes.data?.message || "Product created, but initial variant failed.");
        }
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
      ]);
      toast.success("Product created successfully");
      router.push(`/admin/products/${productId}`);
    } catch (error) {
      const { fieldMap, message } = parseApiFieldErrors(error);
      setServerErrors(fieldMap);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <SectionHeading
          eyebrow="Catalog"
          title="New product"
          description="Create a product with images and optional opening stock variant in one step."
        />
        <Link href="/admin/products">
          <Button variant="outline" size="sm">
            <ArrowLeft className="size-4" /> Back to products
          </Button>
        </Link>
      </div>

      <ProductForm
        categories={categories.data.items}
        brands={brands.data.items}
        onSubmit={handleCreate}
        submitting={busy || action.isPending}
        submitLabel="Create product"
        serverErrors={serverErrors}
        enableInitialMedia
      />
    </div>
  );
}

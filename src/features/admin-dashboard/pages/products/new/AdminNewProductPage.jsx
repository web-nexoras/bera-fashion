"use client";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ProductForm } from "@/features/admin-dashboard/components/ProductForm";
import { useAdminAction } from "@/features/admin-dashboard/api/adminQuery";
import { PageHeading } from "@/components/ui/section-heading";

export default function AdminProductNewPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const create = useAdminAction();

  return (
    <div className="space-y-6">
      <PageHeading
        title="New product"
        description="Create your listing first, then upload product photos and add size/color variants."
      />
      <ProductForm
        pending={create.isPending}
        onSubmit={(values) =>
          create.mutate(
            { path: "products", method: "POST", body: values },
            {
              onSuccess: (created) => {
                toast.success("Product created! Now add photos and variants.");
                void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
                void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
                if (created?._id) {
                  router.push(`/admin/products/${created._id}`);
                } else {
                  router.push("/admin/products");
                }
              },
              onError: (error) => toast.error(error.message),
            },
          )
        }
      />
    </div>
  );
}

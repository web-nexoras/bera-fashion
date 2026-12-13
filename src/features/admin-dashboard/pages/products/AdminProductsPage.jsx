"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Pagination } from "@/components/ui/pagination";
import { SectionHeading } from "@/components/ui/section-heading";
import { formatBDT, mainImage, safeImageSrc } from "@/lib/utils";
import { useAdminAction, useAdminList } from "../../api/adminQuery";

export default function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  const params = new URLSearchParams({
    page: String(page),
    limit: "10",
    sort,
  });
  if (search.trim()) params.set("search", search.trim());
  if (category) params.set("category", category);
  if (status) params.set("status", status);

  const productsQuery = useAdminList(
    ["admin", "products", { page, search, category, status, sort }],
    `/products?${params.toString()}`,
  );
  const categoriesQuery = useAdminList(["admin", "categories"], "/categories?limit=100");
  const action = useAdminAction();

  const items = productsQuery.data.items;
  const pagination = productsQuery.data.pagination;

  const invalidateCatalog = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
      queryClient.invalidateQueries({ queryKey: ["products"] }),
    ]);
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const allOnPageSelected =
    items.length > 0 && items.every((item) => selectedIds.includes(item._id));

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      const pageIds = new Set(items.map((item) => item._id));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...items.map((item) => item._id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleToggleStatus = async (product) => {
    const nextStatus = product.status === "active" ? "draft" : "active";
    setTogglingId(product._id);
    try {
      await action.mutateAsync({
        path: `/products/${product._id}/status`,
        method: "PATCH",
        body: { status: nextStatus },
      });
      toast.success(`${product.name} marked ${nextStatus}`);
      await invalidateCatalog();
    } catch (error) {
      toast.error(error?.message || "Failed to update status");
    } finally {
      setTogglingId(null);
    }
  };

  const handleSingleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await action.mutateAsync({
        path: `/products/${deleteTarget._id}`,
        method: "DELETE",
      });
      toast.success("Product deleted");
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget._id));
      setDeleteTarget(null);
      await invalidateCatalog();
    } catch (error) {
      toast.error(error?.message || "Could not delete product");
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    try {
      const result = await action.mutateAsync({
        path: "/products/bulk-delete",
        method: "POST",
        body: { ids: selectedIds },
      });
      const count = result?.deleted?.length ?? selectedIds.length;
      toast.success(`${count} product(s) deleted`);
      setSelectedIds([]);
      setBulkDeleteOpen(false);
      await invalidateCatalog();
    } catch (error) {
      toast.error(error?.message || "Bulk delete failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <SectionHeading
          eyebrow="Catalog"
          title="Products"
          description="Search, filter, toggle status, bulk delete, and manage winter inventory."
        />
        <Link href="/admin/products/new">
          <Button size="md">
            <Plus className="size-4" /> Add product
          </Button>
        </Link>
      </div>

      <div className="surface p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by product name or SKU…"
              className="pl-10"
            />
          </div>

          <Select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {categoriesQuery.data.items.map((cat) => (
              <option key={cat._id} value={cat._id}>
                {cat.name}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-2">
            <Select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All status</option>
              <option value="active">Active</option>
              <option value="draft">Draft</option>
              <option value="inactive">Inactive</option>
              <option value="out_of_stock">Out of stock</option>
            </Select>

            <Select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price ↑</option>
              <option value="price_desc">Price ↓</option>
              <option value="name_asc">Name A-Z</option>
              <option value="popular">Popular</option>
            </Select>
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-2.5 text-xs dark:border-brand-800 dark:bg-brand-950/40">
            <span className="font-semibold text-brand-900 dark:text-brand-100">
              {selectedIds.length} product(s) selected
            </span>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>
                Clear
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setBulkDeleteOpen(true)}
              >
                <Trash2 className="size-3.5" /> Delete selected
              </Button>
            </div>
          </div>
        )}
      </div>

      {productsQuery.isError ? (
        <div className="surface">
          <ErrorState
            message={productsQuery.error?.message}
            onRetry={() => productsQuery.refetch()}
          />
        </div>
      ) : productsQuery.isFetching && items.length === 0 ? (
        <div className="surface space-y-3 p-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="surface">
          <EmptyState
            icon={<Package className="size-6" />}
            title="No products match"
            description="Adjust your filters or add a new winter product to your catalog."
            action={
              <Link href="/admin/products/new">
                <Button size="sm">Add product</Button>
              </Link>
            }
          />
        </div>
      ) : (
        <div className="surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-ink-100 bg-ink-50/70 text-xs uppercase tracking-wider text-ink-500 dark:border-ink-800 dark:bg-ink-800/60 dark:text-ink-300">
                <tr>
                  <th className="w-10 px-4 py-3.5">
                    <input
                      type="checkbox"
                      aria-label="Select all products on page"
                      checked={allOnPageSelected}
                      onChange={toggleSelectAll}
                      className="size-4 accent-brand-700"
                    />
                  </th>
                  <th className="px-4 py-3.5 font-semibold">Product</th>
                  <th className="px-4 py-3.5 font-semibold">Category</th>
                  <th className="px-4 py-3.5 font-semibold">Price</th>
                  <th className="px-4 py-3.5 font-semibold">Stock</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-4 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100 dark:divide-ink-800">
                {items.map((product) => {
                  const totalStock = (product.variants ?? []).reduce(
                    (sum, v) => sum + Number(v.stock || 0),
                    0,
                  );
                  return (
                    <tr key={product._id} className="hover:bg-ink-50/50 dark:hover:bg-ink-800/30">
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${product.name}`}
                          checked={selectedIds.includes(product._id)}
                          onChange={() => toggleSelect(product._id)}
                          className="size-4 accent-brand-700"
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element -- dynamic image */}
                          <img
                            src={mainImage(product.images)}
                            alt={product.name}
                            className="size-11 shrink-0 rounded-lg border border-ink-200 object-cover dark:border-ink-700"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink-900 dark:text-white">
                              {product.name}
                            </p>
                            <p className="font-mono text-xs text-ink-400">{product.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-600 dark:text-ink-300">
                        {product.category?.name ?? "Uncategorized"}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-ink-900 dark:text-white">
                        {formatBDT(product.minPrice ?? product.basePrice)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-600 dark:text-ink-300">
                        {totalStock} units
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          disabled={togglingId === product._id}
                          onClick={() => handleToggleStatus(product)}
                          title="Click to toggle active/draft status"
                          className="cursor-pointer disabled:opacity-50"
                        >
                          <Badge status={product.status} dot />
                        </button>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPreviewProduct(product)}
                            aria-label={`View ${product.name}`}
                            className="rounded-lg p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-900 dark:hover:bg-ink-800"
                          >
                            <Eye className="size-4" />
                          </button>
                          <Link
                            href={`/admin/products/${product._id}`}
                            aria-label={`Edit ${product.name}`}
                            className="rounded-lg p-2 text-ink-500 hover:bg-brand-50 hover:text-brand-700"
                          >
                            <Pencil className="size-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(product)}
                            aria-label={`Delete ${product.name}`}
                            className="rounded-lg p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-ink-100 px-4 py-3 dark:border-ink-800">
            <Pagination pagination={pagination} onPageChange={setPage} />
          </div>
        </div>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete product?"
        description="Products with order history are archived safely; unused products are permanently deleted."
        size="sm"
      >
        <p className="text-sm text-ink-700 dark:text-ink-200">
          Are you sure you want to delete <strong>{deleteTarget?.name}</strong>?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            size="sm"
            loading={action.isPending}
            onClick={handleSingleDelete}
          >
            Delete
          </Button>
        </div>
      </Modal>

      <Modal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        title={`Delete ${selectedIds.length} products?`}
        description="Confirm bulk deletion for selected catalog items."
        size="sm"
      >
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setBulkDeleteOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            size="sm"
            loading={action.isPending}
            onClick={handleBulkDelete}
          >
            Delete all ({selectedIds.length})
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(previewProduct)}
        onClose={() => setPreviewProduct(null)}
        title={previewProduct?.name ?? "Product preview"}
        description={previewProduct?.sku}
        size="md"
      >
        {previewProduct && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-3 gap-2">
              {(previewProduct.images ?? []).slice(0, 3).map((img, i) => (
                // eslint-disable-next-line @next/next/no-img-element -- dynamic preview
                <img
                  key={img._id ?? i}
                  src={safeImageSrc(img.url)}
                  alt={previewProduct.name}
                  className="aspect-[3/4] w-full rounded-xl object-cover"
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge status={previewProduct.status} dot />
              <span className="font-bold text-ink-900 dark:text-white">
                {formatBDT(previewProduct.basePrice)}
              </span>
            </div>
            <p className="text-ink-600 dark:text-ink-300">{previewProduct.description}</p>
            <div className="flex justify-end">
              <Link href={`/admin/products/${previewProduct._id}`}>
                <Button size="sm">Edit product</Button>
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ImagePlus, Pencil, Plus, Search, Trash2, UploadCloud, X } from "lucide-react";
import api from "@/api/client.js";
import {
  asArray,
  parseApiFieldErrors,
  useAdminAction,
  useAdminList,
} from "@/features/admin-dashboard/api/adminQuery";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { ErrorState, Skeleton } from "@/components/ui/feedback";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { PageHeading } from "@/components/ui/section-heading";
import { Pagination } from "@/components/ui/pagination";
import { paginationFor } from "@/features/admin-dashboard/api/adminQuery";
import { cn, safeImageSrc, slugify } from "@/lib/utils";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const {
    data,
    isFetching,
    isError,
    error: listError,
    refetch,
  } = useAdminList(["admin", "categories"], "categories?includeInactive=true");
  const action = useAdminAction();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState({ name: "", description: "", image: "", isActive: true });
  const [fieldErrors, setFieldErrors] = useState({});
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (imagePreview.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  const categories = useMemo(() => asArray(data?.items), [data?.items]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return categories.filter((category) => {
      if (!category) return false;
      const name = String(category.name ?? "").toLowerCase();
      const slug = String(category.slug ?? "").toLowerCase();
      return !term || name.includes(term) || slug.includes(term);
    });
  }, [categories, search]);
  const pagination = paginationFor(filtered.length, page, 10);
  const rows = filtered.slice((pagination.page - 1) * 10, pagination.page * 10);

  const resetImageState = () => {
    if (imagePreview.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview("");
    setRemoveExistingImage(false);
  };

  const openCreate = () => {
    resetImageState();
    setEditing(null);
    setFieldErrors({});
    setForm({ name: "", description: "", image: "", isActive: true });
    setOpen(true);
  };

  const openEdit = (category) => {
    resetImageState();
    setEditing(category);
    setFieldErrors({});
    setForm({
      name: category.name ?? "",
      description: category.description ?? "",
      image: category.image ?? "",
      isActive: Boolean(category.isActive),
    });
    setOpen(true);
  };

  const handleSelectFile = (files) => {
    const file = files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error("Only JPEG, PNG, and WebP images are allowed.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Category image must be 5 MB or smaller.");
      return;
    }
    if (imagePreview.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setRemoveExistingImage(false);
  };

  const handleClearImage = () => {
    if (imagePreview.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview("");
    setForm((prev) => ({ ...prev, image: "" }));
    if (editing?.image) setRemoveExistingImage(true);
  };

  const invalidateCategories = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "categories"] }),
      queryClient.invalidateQueries({ queryKey: ["categories"] }),
    ]);
  };

  const save = async (event) => {
    event.preventDefault();
    if (saving || action.isPending) return;

    const name = form.name.trim();
    if (!name) {
      setFieldErrors({ name: "Category name is required." });
      toast.error("A category name is required.");
      return;
    }

    setSaving(true);
    setFieldErrors({});
    try {
      const body = {
        name,
        slug: slugify(name),
        description: form.description.trim(),
        isActive: form.isActive,
        ...(!imageFile && !removeExistingImage && form.image.trim()
          ? { image: form.image.trim() }
          : {}),
        ...(removeExistingImage ? { image: "" } : {}),
      };

      const savedCategory = await action.mutateAsync(
        editing
          ? { path: `categories/${editing._id}`, method: "PUT", body }
          : { path: "categories", method: "POST", body },
      );

      const categoryId = savedCategory?._id ?? editing?._id;
      if (categoryId && imageFile) {
        const formData = new FormData();
        formData.append("image", imageFile);
        const imgRes = await api.post(`/categories/${categoryId}/image`, formData);
        if (!imgRes.data?.success) {
          toast.warning(imgRes.data?.message || "Category saved, but image upload failed.");
        }
      } else if (categoryId && removeExistingImage && editing?.image) {
        await api.delete(`/categories/${categoryId}/image`).catch(() => null);
      }

      await invalidateCategories();
      toast.success(editing ? "Category updated." : "Category created.");
      setOpen(false);
      resetImageState();
    } catch (error) {
      const { fieldMap, message } = parseApiFieldErrors(error);
      setFieldErrors(fieldMap);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!target || action.isPending) return;
    try {
      await action.mutateAsync({ path: `categories/${target._id}`, method: "DELETE" });
      await invalidateCategories();
      toast.success("Category deleted.");
      setTarget(null);
    } catch (error) {
      toast.error(error?.message || "Could not delete category.");
    }
  };

  const activePreviewSrc = imagePreview || (removeExistingImage ? "" : form.image.trim());

  return (
    <div className="space-y-6">
      <PageHeading
        title="Categories"
        description="Organise products into visual collections for your storefront."
        action={
          <Button onClick={openCreate}>
            <Plus className="size-4" /> New category
          </Button>
        }
      />

      {isError ? (
        <div className="surface">
          <ErrorState message={listError?.message} onRetry={() => refetch()} />
        </div>
      ) : isFetching && categories.length === 0 ? (
        <div className="surface space-y-3 p-6">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-14 w-full" />
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader title="All categories" description={`${filtered.length} categories`} />
          <CardBody className="border-b border-ink-100 dark:border-ink-800">
            <div className="relative max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
              <Input
                value={search}
                onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                placeholder="Search categories"
                className="pl-10"
                aria-label="Search categories"
              />
            </div>
          </CardBody>
          <DataTable
            columns={[
              { key: "name", label: "Category" },
              { key: "slug", label: "Slug" },
              { key: "products", label: "Products", align: "center" },
              { key: "status", label: "Status" },
              { key: "actions", label: "Actions", align: "right" },
            ]}
            rows={rows.map((category) => ({
              name: (
                <div className="flex items-center gap-3">
                  {category.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- dynamic category image
                    <img
                      src={safeImageSrc(category.image)}
                      alt={category.name}
                      className="size-11 shrink-0 rounded-lg border border-ink-200 object-cover dark:border-ink-700"
                    />
                  ) : (
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-display text-sm font-bold text-brand-700">
                      {String(category.name ?? "?").charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900 dark:text-white">{category.name}</p>
                    <p className="max-w-64 truncate text-[11px] text-ink-500">
                      {category.description || "No description"}
                    </p>
                  </div>
                </div>
              ),
              slug: <span className="font-mono text-xs text-ink-500">{category.slug}</span>,
              products: category.productCount ?? "—",
              status: <Badge status={category.isActive ? "active" : "inactive"} dot />,
              actions: (
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openEdit(category)}
                    aria-label={`Edit ${category.name}`}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setTarget(category)}
                    aria-label={`Delete ${category.name}`}
                  >
                    <Trash2 className="size-4 text-red-600" />
                  </Button>
                </div>
              ),
            }))}
            empty="No categories found. Create your first category to organise products."
          />
          <div className="border-t border-ink-100 px-4 py-3 dark:border-ink-800"><Pagination pagination={pagination} onPage={setPage} /></div>
        </Card>
      )}

      <Modal
        open={open}
        onClose={() => {
          if (!saving) {
            setOpen(false);
            resetImageState();
          }
        }}
        title={editing ? "Edit category" : "New category"}
        description="Add a name, description, and cover image shown on Shop by Category cards."
      >
        <form onSubmit={save} className="space-y-5">
          <Field label="Name" required error={fieldErrors.name}>
            <Input
              value={form.name}
              onChange={(event) => {
                setFieldErrors((prev) => ({ ...prev, name: undefined }));
                setForm({ ...form, name: event.target.value });
              }}
              placeholder="e.g. Women Sweaters"
            />
          </Field>

          <Field
            label="Category image"
            hint="Upload JPG, PNG, or WebP (max 5 MB) — displayed on homepage & categories showcase."
            error={fieldErrors.image}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                handleSelectFile(e.target.files);
                e.target.value = "";
              }}
            />

            {activePreviewSrc ? (
              <div className="relative flex items-center gap-4 rounded-xl border border-ink-200 p-3 dark:border-ink-700">
                {/* eslint-disable-next-line @next/next/no-img-element -- local or Cloudinary preview */}
                <img
                  src={activePreviewSrc}
                  alt="Category cover preview"
                  className="size-20 shrink-0 rounded-lg object-cover"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlus className="size-3.5" /> Change image
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleClearImage}
                    className="text-red-600 hover:bg-red-50"
                  >
                    <X className="size-3.5" /> Remove
                  </Button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleSelectFile(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
                  dragOver
                    ? "border-brand-600 bg-brand-50/70 dark:bg-brand-950/30"
                    : "border-ink-200 hover:border-brand-400 dark:border-ink-700",
                )}
              >
                <UploadCloud className="mb-1.5 size-6 text-brand-700" />
                <p className="text-xs font-semibold text-ink-800 dark:text-ink-100">
                  Click or drop category photo here
                </p>
                <p className="mt-0.5 text-[11px] text-ink-400">JPG, PNG or WebP up to 5 MB</p>
              </div>
            )}

            <Input
              className="mt-2.5"
              value={form.image}
              onChange={(e) => {
                setImageFile(null);
                if (imagePreview.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
                setImagePreview("");
                setRemoveExistingImage(false);
                setForm({ ...form, image: e.target.value });
              }}
              placeholder="Or paste an image URL (https://...)"
            />
          </Field>

          <Field label="Description" error={fieldErrors.description}>
            <Textarea
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="What belongs in this collection?"
            />
          </Field>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-700 dark:text-ink-200">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
              className="size-4 accent-brand-700"
            />
            Active (visible in the storefront)
          </label>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} disabled={saving}>
              {editing ? "Save changes" : "Create category"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title="Delete category"
        description="Products in this category will remain, but lose their grouping."
        size="sm"
      >
        <div className="space-y-5">
          <p className="text-sm text-ink-600 dark:text-ink-300">
            Delete <strong className="text-ink-900 dark:text-white">{target?.name}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={remove} loading={action.isPending}>
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

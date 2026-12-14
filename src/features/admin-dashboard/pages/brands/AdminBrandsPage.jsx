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

export default function AdminBrandsPage() {
  const queryClient = useQueryClient();
  const {
    data,
    isFetching,
    isError,
    error: listError,
    refetch,
  } = useAdminList(["admin", "brands"], "brands?includeInactive=true");
  const action = useAdminAction();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState({ name: "", description: "", website: "", logo: "", isActive: true });
  const [fieldErrors, setFieldErrors] = useState({});
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [removeExistingLogo, setRemoveExistingLogo] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  const brands = useMemo(() => asArray(data?.items), [data?.items]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return brands.filter((brand) => {
      if (!brand) return false;
      const name = String(brand.name ?? "").toLowerCase();
      const slug = String(brand.slug ?? "").toLowerCase();
      return !term || name.includes(term) || slug.includes(term);
    });
  }, [brands, search]);
  const pagination = paginationFor(filtered.length, page, 10);
  const rows = filtered.slice((pagination.page - 1) * 10, pagination.page * 10);

  const resetLogoState = () => {
    if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
    setLogoFile(null);
    setLogoPreview("");
    setRemoveExistingLogo(false);
  };

  const openCreate = () => {
    resetLogoState();
    setEditing(null);
    setFieldErrors({});
    setForm({ name: "", description: "", website: "", logo: "", isActive: true });
    setOpen(true);
  };

  const openEdit = (brand) => {
    resetLogoState();
    setEditing(brand);
    setFieldErrors({});
    setForm({
      name: brand.name ?? "",
      description: brand.description ?? "",
      website: brand.website ?? "",
      logo: brand.logo ?? "",
      isActive: Boolean(brand.isActive),
    });
    setOpen(true);
  };

  const handleSelectLogo = (files) => {
    const file = files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error("Only JPEG, PNG, and WebP images are allowed.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Brand logo must be 5 MB or smaller.");
      return;
    }
    if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setRemoveExistingLogo(false);
  };

  const handleClearLogo = () => {
    if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
    setLogoFile(null);
    setLogoPreview("");
    setForm((prev) => ({ ...prev, logo: "" }));
    if (editing?.logo) setRemoveExistingLogo(true);
  };

  const invalidateBrands = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "brands"] }),
      queryClient.invalidateQueries({ queryKey: ["brands"] }),
    ]);
  };

  const save = async (event) => {
    event.preventDefault();
    if (saving || action.isPending) return;

    const name = form.name.trim();
    if (!name) {
      setFieldErrors({ name: "Brand name is required." });
      toast.error("A brand name is required.");
      return;
    }

    setSaving(true);
    setFieldErrors({});
    try {
      const body = {
        name,
        slug: slugify(name),
        description: form.description.trim(),
        website: form.website.trim() || undefined,
        isActive: form.isActive,
        ...(!logoFile && !removeExistingLogo && form.logo.trim() ? { logo: form.logo.trim() } : {}),
        ...(removeExistingLogo ? { logo: "" } : {}),
      };

      const savedBrand = await action.mutateAsync(
        editing
          ? { path: `brands/${editing._id}`, method: "PUT", body }
          : { path: "brands", method: "POST", body },
      );

      const brandId = savedBrand?._id ?? editing?._id;
      if (brandId && logoFile) {
        const formData = new FormData();
        formData.append("logo", logoFile);
        const logoRes = await api.post(`/brands/${brandId}/logo`, formData);
        if (!logoRes.data?.success) {
          toast.warning(logoRes.data?.message || "Brand saved, but logo upload failed.");
        }
      } else if (brandId && removeExistingLogo && editing?.logo) {
        await api.delete(`/brands/${brandId}/logo`).catch(() => null);
      }

      await invalidateBrands();
      toast.success(editing ? "Brand updated." : "Brand created.");
      setOpen(false);
      resetLogoState();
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
      await action.mutateAsync({ path: `brands/${target._id}`, method: "DELETE" });
      await invalidateBrands();
      toast.success("Brand deleted.");
      setTarget(null);
    } catch (error) {
      toast.error(error?.message || "Could not delete brand.");
    }
  };

  const activeLogoSrc = logoPreview || (removeExistingLogo ? "" : form.logo.trim());

  return (
    <div className="space-y-6">
      <PageHeading
        title="Brands"
        description="Manage brand partners and ateliers across your catalog."
        action={
          <Button onClick={openCreate}>
            <Plus className="size-4" /> New brand
          </Button>
        }
      />

      {isError ? (
        <div className="surface">
          <ErrorState message={listError?.message} onRetry={() => refetch()} />
        </div>
      ) : isFetching && brands.length === 0 ? (
        <div className="surface space-y-3 p-6">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-14 w-full" />
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader title="All brands" description={`${filtered.length} brands`} />
          <CardBody className="border-b border-ink-100 dark:border-ink-800">
            <div className="relative max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
              <Input
                value={search}
                onChange={(event) => { setSearch(event.target.value); setPage(1); }}
                placeholder="Search brands"
                className="pl-10"
                aria-label="Search brands"
              />
            </div>
          </CardBody>
          <DataTable
            columns={[
              { key: "name", label: "Brand" },
              { key: "slug", label: "Slug" },
              { key: "website", label: "Website" },
              { key: "status", label: "Status" },
              { key: "actions", label: "Actions", align: "right" },
            ]}
            rows={rows.map((brand) => ({
              name: (
                <div className="flex items-center gap-3">
                  {brand.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- dynamic brand logo
                    <img
                      src={safeImageSrc(brand.logo)}
                      alt={brand.name}
                      className="size-10 shrink-0 rounded-lg border border-ink-200 object-cover dark:border-ink-700"
                    />
                  ) : (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-display text-sm font-bold text-brand-700">
                      {String(brand.name ?? "?").charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900 dark:text-white">{brand.name}</p>
                    <p className="max-w-64 truncate text-[11px] text-ink-500">
                      {brand.description || "No description"}
                    </p>
                  </div>
                </div>
              ),
              slug: <span className="font-mono text-xs text-ink-500">{brand.slug}</span>,
              website: <span className="text-xs text-ink-500">{brand.website || "—"}</span>,
              status: <Badge status={brand.isActive ? "active" : "inactive"} dot />,
              actions: (
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openEdit(brand)}
                    aria-label={`Edit ${brand.name}`}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setTarget(brand)}
                    aria-label={`Delete ${brand.name}`}
                  >
                    <Trash2 className="size-4 text-red-600" />
                  </Button>
                </div>
              ),
            }))}
            empty="No brands found. Add your first brand partner."
          />
          <div className="border-t border-ink-100 px-4 py-3 dark:border-ink-800"><Pagination pagination={pagination} onPage={setPage} /></div>
        </Card>
      )}

      <Modal
        open={open}
        onClose={() => {
          if (!saving) {
            setOpen(false);
            resetLogoState();
          }
        }}
        title={editing ? "Edit brand" : "New brand"}
        description="Add a brand name, logo, and optional website."
      >
        <form onSubmit={save} className="space-y-5">
          <Field label="Name" required error={fieldErrors.name}>
            <Input
              value={form.name}
              onChange={(event) => {
                setFieldErrors((prev) => ({ ...prev, name: undefined }));
                setForm({ ...form, name: event.target.value });
              }}
              placeholder="e.g. Atelier 21"
            />
          </Field>

          <Field
            label="Brand logo"
            hint="Upload JPG, PNG, or WebP (max 5 MB) or paste a URL."
            error={fieldErrors.logo}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                handleSelectLogo(e.target.files);
                e.target.value = "";
              }}
            />

            {activeLogoSrc ? (
              <div className="relative flex items-center gap-4 rounded-xl border border-ink-200 p-3 dark:border-ink-700">
                {/* eslint-disable-next-line @next/next/no-img-element -- local or Cloudinary preview */}
                <img
                  src={activeLogoSrc}
                  alt="Brand logo preview"
                  className="size-16 shrink-0 rounded-lg object-cover"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlus className="size-3.5" /> Change logo
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleClearLogo}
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
                  handleSelectLogo(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors",
                  dragOver
                    ? "border-brand-600 bg-brand-50/70 dark:bg-brand-950/30"
                    : "border-ink-200 hover:border-brand-400 dark:border-ink-700",
                )}
              >
                <UploadCloud className="mb-1 size-5 text-brand-700" />
                <p className="text-xs font-semibold text-ink-800 dark:text-ink-100">
                  Click or drop brand logo
                </p>
              </div>
            )}

            <Input
              className="mt-2.5"
              value={form.logo}
              onChange={(e) => {
                setLogoFile(null);
                if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview);
                setLogoPreview("");
                setRemoveExistingLogo(false);
                setForm({ ...form, logo: e.target.value });
              }}
              placeholder="Or paste a logo URL (https://...)"
            />
          </Field>

          <Field label="Description" error={fieldErrors.description}>
            <Textarea
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="Tell customers about this brand"
            />
          </Field>
          <Field label="Website" hint="Optional" error={fieldErrors.website}>
            <Input
              value={form.website}
              onChange={(event) => setForm({ ...form, website: event.target.value })}
              placeholder="https://brand-website.com"
            />
          </Field>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-700 dark:text-ink-200">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
              className="size-4 accent-brand-700"
            />
            Active brand
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving} disabled={saving}>
              {editing ? "Save changes" : "Create brand"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title="Delete brand"
        description="Products under this brand will stay active."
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

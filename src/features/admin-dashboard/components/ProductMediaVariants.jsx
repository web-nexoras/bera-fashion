"use client";
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Layers, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import api from "@/api/client.js";
import { useAdminAction } from "@/features/admin-dashboard/api/adminQuery";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { formatBDT } from "@/lib/utils";

export function ProductMediaAndVariants({ product }) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const action = useAdminAction();

  const [variantForm, setVariantForm] = useState({
    size: "M",
    color: "Rosewood",
    colorCode: "#8b2949",
    sku: product?.sku ? `${product.sku}-M` : "",
    price: Number(product?.basePrice || 0),
    regularPrice: Number(product?.basePrice || 0),
    stock: 20,
  });

  if (!product?._id) return null;

  const refreshProduct = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "product", product._id] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
    ]);
  };

  const handleFilesSelected = async (event) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;

    const formData = new FormData();
    files.forEach((file) => formData.append("images", file));

    setUploading(true);
    const response = await api.post(`/products/${product._id}/images`, formData);
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";

    if (!response.data?.success) {
      toast.error(response.data?.message ?? "Failed to upload product images.");
      return;
    }

    toast.success(`${files.length} image${files.length > 1 ? "s" : ""} uploaded.`);
    await refreshProduct();
  };

  const handleDeleteImage = (imageId) => {
    action.mutate(
      { path: `products/${product._id}/images/${imageId}`, method: "DELETE" },
      {
        onSuccess: async () => {
          toast.success("Image removed.");
          await refreshProduct();
        },
        onError: (err) => toast.error(err.message),
      },
    );
  };

  const handleAddVariant = (event) => {
    event.preventDefault();
    if (!variantForm.sku.trim()) {
      toast.error("Variant SKU is required.");
      return;
    }
    const price = Number(variantForm.price);
    const regularPrice = Number(variantForm.regularPrice || variantForm.price);
    const stock = Number(variantForm.stock);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(regularPrice) || regularPrice <= 0) {
      toast.error("Variant price must be greater than 0.");
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      toast.error("Stock must be a whole number (0 or greater).");
      return;
    }
    action.mutate(
      {
        path: `products/${product._id}/variants`,
        method: "POST",
        body: {
          variants: [
            {
              size: variantForm.size.trim(),
              color: variantForm.color.trim(),
              colorCode: variantForm.colorCode.trim(),
              sku: variantForm.sku.trim().toUpperCase(),
              price: Number(variantForm.price),
              regularPrice: Number(variantForm.regularPrice || variantForm.price),
              stock: Number(variantForm.stock),
            },
          ],
        },
      },
      {
        onSuccess: async () => {
          toast.success("Variant added.");
          setVariantForm((prev) => ({ ...prev, sku: "" }));
          await refreshProduct();
        },
        onError: (err) => toast.error(err.message),
      },
    );
  };

  const handleDeleteVariant = (variantId) => {
    action.mutate(
      { path: `products/${product._id}/variants/${variantId}`, method: "DELETE" },
      {
        onSuccess: async () => {
          toast.success("Variant removed.");
          await refreshProduct();
        },
        onError: (err) => toast.error(err.message),
      },
    );
  };

  const images = product.images ?? [];
  const variants = product.variants ?? [];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Product images"
          description="Upload JPEG, PNG, or WebP photos (up to 5 MB each). The first image becomes the main cover."
          action={
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
              />
              <Button type="button" size="sm" loading={uploading} onClick={() => fileInputRef.current?.click()}>
                <Upload className="size-4" /> Upload images
              </Button>
            </>
          }
        />
        <CardBody>
          {images.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-5">
              {images.map((image) => (
                <div key={image._id} className="group relative aspect-4/5 overflow-hidden rounded-xl border border-ink-100 bg-ink-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image.url} alt={product.name} className="size-full object-cover" />
                  {image.isMain && (
                    <Badge tone="brand" className="absolute left-2 top-2">
                      Main
                    </Badge>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteImage(image._id)}
                    aria-label="Delete image"
                    className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-lg bg-white/90 text-red-600 opacity-0 shadow transition-opacity group-hover:opacity-100"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink-200 bg-ink-50/40 py-10 text-center transition-colors hover:border-brand-300 hover:bg-brand-50/30"
            >
              <ImagePlus className="size-7 text-brand-600" />
              <p className="text-sm font-semibold text-ink-800">Click to upload product images</p>
              <p className="text-xs text-ink-500">Select one or multiple photos to showcase this item</p>
            </button>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Variants & stock"
          description="Customers need at least one active variant (size/color/stock) to add this item to their bag."
          action={
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500">
              <Layers className="size-4 text-brand-600" /> {variants.length} variant{variants.length === 1 ? "" : "s"}
            </span>
          }
        />
        <CardBody className="space-y-6">
          {variants.length > 0 && (
            <div className="divide-y divide-ink-100 rounded-xl border border-ink-100">
              {variants.map((variant) => (
                <div key={variant._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div className="flex items-center gap-3">
                    {variant.colorCode && (
                      <span
                        className="size-5 rounded-full border border-ink-200"
                        style={{ backgroundColor: variant.colorCode }}
                      />
                    )}
                    <div>
                      <p className="font-semibold text-ink-900">
                        {[variant.size, variant.color].filter(Boolean).join(" · ") || "Standard"}
                      </p>
                      <p className="font-mono text-[11px] text-ink-400">{variant.sku}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-semibold text-ink-900">{formatBDT(variant.price)}</span>
                    <Badge tone={variant.stock === 0 ? "danger" : variant.stock <= 5 ? "warning" : "success"}>
                      {variant.stock} in stock
                    </Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteVariant(variant._id)}
                      aria-label="Delete variant"
                    >
                      <Trash2 className="size-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddVariant} className="rounded-2xl border border-ink-100 bg-ink-50/50 p-4 space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-600">Add a variant</p>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <Field label="Size">
                <Input
                  value={variantForm.size}
                  onChange={(e) => setVariantForm({ ...variantForm, size: e.target.value })}
                  placeholder="M"
                />
              </Field>
              <Field label="Color">
                <Input
                  value={variantForm.color}
                  onChange={(e) => setVariantForm({ ...variantForm, color: e.target.value })}
                  placeholder="Ivory"
                />
              </Field>
              <Field label="Hex">
                <Input
                  value={variantForm.colorCode}
                  onChange={(e) => setVariantForm({ ...variantForm, colorCode: e.target.value })}
                  placeholder="#8b2949"
                />
              </Field>
              <Field label="Variant SKU" required>
                <Input
                  value={variantForm.sku}
                  onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })}
                  placeholder="BF-0001-M"
                />
              </Field>
              <Field label="Price (BDT)" required>
                <Input
                  type="number"
                  min={0}
                  value={variantForm.price}
                  onChange={(e) => setVariantForm({ ...variantForm, price: Number(e.target.value) })}
                />
              </Field>
              <Field label="Stock" required>
                <Input
                  type="number"
                  min={0}
                  value={variantForm.stock}
                  onChange={(e) => setVariantForm({ ...variantForm, stock: Number(e.target.value) })}
                />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" loading={action.isPending}>
                <Plus className="size-4" /> Add variant
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/api/client.js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { NumberInput, toOptionalNumber, toRequiredNumber } from "@/components/ui/number-input";
import { resolveColorHex } from "@/lib/colors";
import { formatBDT, safeImageSrc } from "@/lib/utils";
import { parseApiFieldErrors } from "../api/adminQuery";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function ProductMediaVariants({ product, onUpdated }) {
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const [replacingId, setReplacingId] = useState(null);
  const [deletingImageId, setDeletingImageId] = useState(null);
  const [reordering, setReordering] = useState(false);

  const [variantForm, setVariantForm] = useState({
    size: "",
    color: "",
    colorCode: "",
    sku: "",
    price: "",
    regularPrice: "",
    costPrice: "",
    stock: "",
    weight: "",
  });
  const [variantErrors, setVariantErrors] = useState({});
  const [savingVariant, setSavingVariant] = useState(false);
  const [deletingVariantId, setDeletingVariantId] = useState(null);
  const [editingVariantId, setEditingVariantId] = useState("");

  const replaceInputRef = useRef(null);
  const replaceTargetRef = useRef(null);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin", "product", product._id] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    await onUpdated?.();
  };

  const handleUpload = async (event) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;

    const validFiles = [];
    for (const file of files) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        toast.error(`${file.name}: Only JPEG, PNG, and WebP images are allowed.`);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(`${file.name}: Exceeds 5 MB limit.`);
        continue;
      }
      validFiles.push(file);
    }
    if (!validFiles.length) return;

    const formData = new FormData();
    validFiles.forEach((file) => formData.append("images", file));

    setUploading(true);
    try {
      const response = await api.post(`/products/${product._id}/images`, formData);
      if (!response.data?.success) {
        throw new Error(response.data?.message || "Image upload failed");
      }
      toast.success(`${validFiles.length} image(s) uploaded`);
      await refresh();
    } catch (error) {
      toast.error(error?.message || "Could not upload image");
    } finally {
      setUploading(false);
    }
  };

  const triggerReplace = (imageId) => {
    replaceTargetRef.current = imageId;
    replaceInputRef.current?.click();
  };

  const handleReplaceFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    const imageId = replaceTargetRef.current;
    replaceTargetRef.current = null;
    if (!file || !imageId) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error("Only JPEG, PNG, and WebP images are allowed.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Replacement image must be 5 MB or smaller.");
      return;
    }

    const formData = new FormData();
    formData.append("image", file);

    setReplacingId(imageId);
    try {
      const response = await api.put(`/products/${product._id}/images/${imageId}`, formData);
      if (!response.data?.success) {
        throw new Error(response.data?.message || "Could not replace image");
      }
      toast.success("Image replaced");
      await refresh();
    } catch (error) {
      toast.error(error?.message || "Could not replace image");
    } finally {
      setReplacingId(null);
    }
  };

  const handleDeleteImage = async (imageId) => {
    setDeletingImageId(imageId);
    try {
      const response = await api.delete(`/products/${product._id}/images/${imageId}`);
      if (!response.data?.success) {
        throw new Error(response.data?.message || "Could not remove image");
      }
      toast.success("Image removed");
      await refresh();
    } catch (error) {
      toast.error(error?.message || "Could not remove image");
    } finally {
      setDeletingImageId(null);
    }
  };

  const commitReorder = async (nextImages, mainImageId) => {
    setReordering(true);
    try {
      const response = await api.put(`/products/${product._id}/images/reorder`, {
        imageIds: nextImages.map((img) => img._id),
        mainImageId,
      });
      if (!response.data?.success) {
        throw new Error(response.data?.message || "Could not reorder images");
      }
      toast.success("Gallery order updated");
      await refresh();
    } catch (error) {
      toast.error(error?.message || "Could not reorder images");
    } finally {
      setReordering(false);
    }
  };

  const moveImage = (index, direction) => {
    const images = [...(product.images ?? [])];
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const [picked] = images.splice(index, 1);
    images.splice(target, 0, picked);
    const currentMain = images.find((img) => img.isMain)?._id ?? images[0]?._id;
    commitReorder(images, currentMain);
  };

  const setMainImage = (imageId) => {
    const images = [...(product.images ?? [])];
    commitReorder(images, imageId);
  };

  const setVarField = (key, value) => {
    setVariantErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setVariantForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveVariant = async (event) => {
    event.preventDefault();
    if (savingVariant) return;

    const nextErrors = {};
    const sku = variantForm.sku.trim().toUpperCase();
    const price = toRequiredNumber(variantForm.price);
    const regularPrice = toOptionalNumber(variantForm.regularPrice);
    const costPrice = toOptionalNumber(variantForm.costPrice);
    const stock = toRequiredNumber(variantForm.stock);
    const weight = toOptionalNumber(variantForm.weight);

    if (sku.length < 2) nextErrors.sku = "SKU must be at least 2 characters";
    if (!Number.isFinite(price)) nextErrors.price = "Required";
    else if (price < 0) nextErrors.price = "Price cannot be negative";
    if (regularPrice !== undefined && regularPrice < 0) nextErrors.regularPrice = "Cannot be negative";
    if (costPrice !== undefined && costPrice < 0) nextErrors.costPrice = "Cannot be negative";
    if (!editingVariantId && !Number.isFinite(stock)) nextErrors.stock = "Required";
    else if (!editingVariantId && (!Number.isInteger(stock) || stock < 0)) nextErrors.stock = "Must be a non-negative integer";
    if (weight !== undefined && weight < 0) nextErrors.weight = "Cannot be negative";

    if (Object.keys(nextErrors).length > 0) {
      setVariantErrors(nextErrors);
      toast.error(Object.values(nextErrors)[0]);
      return;
    }

    setSavingVariant(true);
    setVariantErrors({});
    try {
      const cleanColor = variantForm.color.trim();
      const resolvedHex = cleanColor
        ? resolveColorHex(cleanColor, variantForm.colorCode)
        : "";
      const variantPayload = {
        sku,
        size: variantForm.size.trim(),
        color: cleanColor,
        colorCode: resolvedHex,
        price,
        regularPrice: regularPrice ?? price,
        ...(costPrice !== undefined ? { costPrice } : {}),
        ...(weight !== undefined ? { weight } : {}),
      };
      const response = editingVariantId
        ? await api.put(`/products/${product._id}/variants/${editingVariantId}`, variantPayload)
        : await api.post(`/products/${product._id}/variants`, { variants: [{ ...variantPayload, stock }] });
      if (!response.data?.success) {
        const err = new Error(response.data?.message || (editingVariantId ? "Could not update variant" : "Could not add variant"));
        err.errors = response.data?.errors;
        throw err;
      }
      toast.success(editingVariantId ? "Variant updated" : "Variant added");
      setEditingVariantId("");
      setVariantForm({
        size: "",
        color: "",
        colorCode: "",
        sku: "",
        price: "",
        regularPrice: "",
        costPrice: "",
        stock: "",
        weight: "",
      });
      await refresh();
    } catch (error) {
      const { fieldMap, message } = parseApiFieldErrors(error);
      setVariantErrors(fieldMap);
      toast.error(message);
    } finally {
      setSavingVariant(false);
    }
  };

  const startEditVariant = (variant) => {
    setEditingVariantId(variant._id);
    setVariantErrors({});
    setVariantForm({
      size: variant.size || "",
      color: variant.color || "",
      colorCode: variant.colorCode || "",
      sku: variant.sku || "",
      price: String(variant.price ?? ""),
      regularPrice: String(variant.regularPrice ?? ""),
      costPrice: String(variant.costPrice ?? ""),
      stock: String(variant.stock ?? ""),
      weight: String(variant.weight ?? ""),
    });
    document.getElementById("variant-editor")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleDeleteVariant = async (variantId) => {
    setDeletingVariantId(variantId);
    try {
      const response = await api.delete(`/products/${product._id}/variants/${variantId}`);
      if (!response.data?.success) {
        throw new Error(response.data?.message || "Could not delete variant");
      }
      toast.success("Variant deleted");
      await refresh();
    } catch (error) {
      toast.error(error?.message || "Could not delete variant");
    } finally {
      setDeletingVariantId(null);
    }
  };

  const images = product.images ?? [];
  const variants = product.variants ?? [];

  return (
    <div className="space-y-6">
      <div className="surface p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 pb-4 dark:border-ink-800">
          <div>
            <h2 className="font-display text-lg font-bold text-ink-900 dark:text-white">
              Product gallery ({images.length})
            </h2>
            <p className="mt-1 text-xs text-ink-400">
              JPEG, PNG, WebP up to 5 MB. Reorder, set cover, replace, or remove images.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-ink-200 bg-white px-3.5 py-2 text-xs font-semibold text-ink-800 shadow-xs transition-colors hover:border-brand-500 hover:text-brand-700 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100">
            <ImagePlus className="size-4" />
            {uploading ? "Uploading…" : "Upload images"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={uploading}
              onChange={handleUpload}
              className="hidden"
            />
          </label>
        </div>

        <input
          ref={replaceInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleReplaceFile}
          className="hidden"
        />

        {images.length === 0 ? (
          <div className="rounded-xl border border-dashed border-ink-200 py-10 text-center text-xs text-ink-400 dark:border-ink-700">
            No images uploaded yet. Upload your first product photo above.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {images.map((image, idx) => (
              <div
                key={image._id}
                className="overflow-hidden rounded-xl border border-ink-200 bg-ink-50 dark:border-ink-700 dark:bg-ink-800"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element -- dynamic Cloudinary asset */}
                  <img
                    src={safeImageSrc(image.url)}
                    alt={`${product.name} preview ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  {image.isMain && (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-brand-700 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                      <Star className="size-2.5 fill-current" /> Cover
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1 border-t border-ink-200 bg-white px-2 py-2 text-[11px] dark:border-ink-700 dark:bg-ink-900">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0 || reordering}
                      onClick={() => moveImage(idx, -1)}
                      aria-label="Move image left"
                      className="rounded p-1 text-ink-600 hover:bg-ink-100 disabled:opacity-30 dark:text-ink-300 dark:hover:bg-ink-800"
                    >
                      <ArrowLeft className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === images.length - 1 || reordering}
                      onClick={() => moveImage(idx, 1)}
                      aria-label="Move image right"
                      className="rounded p-1 text-ink-600 hover:bg-ink-100 disabled:opacity-30 dark:text-ink-300 dark:hover:bg-ink-800"
                    >
                      <ArrowRight className="size-3.5" />
                    </button>
                    {!image.isMain && (
                      <button
                        type="button"
                        disabled={reordering}
                        onClick={() => setMainImage(image._id)}
                        className="rounded px-1.5 py-0.5 font-semibold text-brand-700 hover:bg-brand-50"
                      >
                        Cover
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={replacingId === image._id}
                      onClick={() => triggerReplace(image._id)}
                      aria-label="Replace image"
                      title="Replace image"
                      className="rounded p-1 text-ink-600 hover:bg-ink-100 disabled:opacity-40 dark:text-ink-300 dark:hover:bg-ink-800"
                    >
                      <RefreshCw
                        className={`size-3.5 ${replacingId === image._id ? "animate-spin" : ""}`}
                      />
                    </button>
                    <button
                      type="button"
                      disabled={deletingImageId === image._id}
                      onClick={() => handleDeleteImage(image._id)}
                      aria-label="Delete image"
                      title="Delete image"
                      className="rounded p-1 text-red-600 hover:bg-red-50 disabled:opacity-40 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="surface p-6">
        <div className="mb-5 border-b border-ink-100 pb-4 dark:border-ink-800">
          <h2 className="font-display text-lg font-bold text-ink-900 dark:text-white">
            Size & color variants ({variants.length})
          </h2>
          <p className="mt-1 text-xs text-ink-400">
            Pricing & stock per SKU. Optional cost price and weight are omitted when left empty.
          </p>
        </div>

        {variants.length > 0 && (
          <div className="mb-6 overflow-x-auto rounded-xl border border-ink-100 dark:border-ink-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-ink-50 text-ink-500 dark:bg-ink-800/60 dark:text-ink-300">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">SKU</th>
                  <th className="px-3 py-2.5 font-semibold">Size / Color</th>
                  <th className="px-3 py-2.5 font-semibold">Price</th>
                  <th className="px-3 py-2.5 font-semibold">Stock</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100 dark:divide-ink-800">
                {variants.map((item) => (
                  <tr key={item._id}>
                    <td className="px-3 py-2.5 font-mono font-semibold text-ink-800 dark:text-ink-100">
                      {item.sku}
                    </td>
                    <td className="px-3 py-2.5 text-ink-600 dark:text-ink-300">
                      <span className="inline-flex items-center gap-2">
                        {item.color && (
                          <span
                            aria-hidden
                            className="size-3.5 shrink-0 rounded-full border border-ink-200 shadow-xs"
                            style={{ backgroundColor: resolveColorHex(item.color, item.colorCode) }}
                          />
                        )}
                        <span>{[item.size, item.color].filter(Boolean).join(" • ") || "Default"}</span>
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-ink-900 dark:text-white">
                      {formatBDT(item.price)}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge tone={item.stock > 0 ? "success" : "danger"}>
                        {item.stock} in stock
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => startEditVariant(item)}
                        className="mr-1 rounded-lg p-1.5 text-ink-600 hover:bg-brand-50 hover:text-brand-700"
                        aria-label={`Edit variant ${item.sku}`}
                      >
                        <Pencil className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingVariantId === item._id}
                        onClick={() => handleDeleteVariant(item._id)}
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-40"
                        aria-label={`Delete variant ${item.sku}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <form id="variant-editor" onSubmit={handleSaveVariant} noValidate className="grid gap-3.5 sm:grid-cols-3">
          <div className="sm:col-span-3">
            <h3 className="text-sm font-bold text-ink-900">{editingVariantId ? "Update variant" : "Add a variant"}</h3>
            {editingVariantId && <p className="mt-1 text-xs text-ink-500">Stock is managed separately from variant details.</p>}
          </div>
          <Field label="Variant SKU" required error={variantErrors.sku}>
            <Input
              name="variantSku"
              value={variantForm.sku}
              onChange={(e) => setVarField("sku", e.target.value.toUpperCase())}
              placeholder={`${product.sku}-L`}
            />
          </Field>
          <Field label="Size" error={variantErrors.size}>
            <Input
              name="variantSize"
              value={variantForm.size}
              onChange={(e) => setVarField("size", e.target.value)}
              placeholder="L"
            />
          </Field>
          <Field label="Color" error={variantErrors.color}>
            <div className="flex items-center gap-2">
              <Input
                name="variantColor"
                value={variantForm.color}
                onChange={(e) => setVarField("color", e.target.value)}
                placeholder="e.g. Navy Blue"
              />
              <input
                type="color"
                aria-label="Color swatch"
                title="Pick custom swatch color"
                value={resolveColorHex(variantForm.color, variantForm.colorCode)}
                onChange={(e) => setVarField("colorCode", e.target.value)}
                className="h-10 w-11 shrink-0 cursor-pointer rounded-xl border border-ink-200 bg-white p-1"
              />
            </div>
          </Field>
          <Field label="Selling price (৳)" required error={variantErrors.price}>
            <NumberInput
              name="variantPrice"
              min={0}
              allowDecimal
              placeholder="0.00"
              value={variantForm.price}
              onChange={(v) => setVarField("price", v)}
            />
          </Field>
          <Field label="Regular price (৳)" error={variantErrors.regularPrice}>
            <NumberInput
              name="variantRegularPrice"
              min={0}
              allowDecimal
              placeholder="Optional"
              value={variantForm.regularPrice}
              onChange={(v) => setVarField("regularPrice", v)}
            />
          </Field>
          <Field label="Cost price (৳)" error={variantErrors.costPrice}>
            <NumberInput
              name="variantCostPrice"
              min={0}
              allowDecimal
              placeholder="Optional"
              value={variantForm.costPrice}
              onChange={(v) => setVarField("costPrice", v)}
            />
          </Field>
          {!editingVariantId && <Field label="Stock quantity" required error={variantErrors.stock}>
            <NumberInput
              name="variantStock"
              min={0}
              allowDecimal={false}
              placeholder="0"
              value={variantForm.stock}
              onChange={(v) => setVarField("stock", v)}
            />
          </Field>}
          <Field label="Weight (grams)" error={variantErrors.weight}>
            <NumberInput
              name="variantWeight"
              min={0}
              allowDecimal={false}
              placeholder="Optional"
              value={variantForm.weight}
              onChange={(v) => setVarField("weight", v)}
            />
          </Field>
          <div className="flex items-end">
            <Button
              type="submit"
              loading={savingVariant}
              disabled={savingVariant}
              className="w-full"
            >
              {editingVariantId ? <><Pencil className="size-4" /> Save changes</> : <><Plus className="size-4" /> Add variant</>}
            </Button>
            {editingVariantId && <Button type="button" variant="outline" onClick={() => {
              setEditingVariantId("");
              setVariantForm({ size: "", color: "", colorCode: "", sku: "", price: "", regularPrice: "", costPrice: "", stock: "", weight: "" });
              setVariantErrors({});
            }}>Cancel</Button>}
          </div>
        </form>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import {
  NumberInput,
  formatInitialNumberValue,
  toOptionalNumber,
  toRequiredNumber,
} from "@/components/ui/number-input";
import { cn } from "@/lib/utils";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 10;

function slugify(value) {
  return String(value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function emptyState(initial = {}) {
  return {
    name: initial.name ?? "",
    slug: initial.slug ?? "",
    sku: initial.sku ?? "",
    category:
      typeof initial.category === "object"
        ? initial.category?._id ?? ""
        : initial.category ?? "",
    brand:
      typeof initial.brand === "object"
        ? initial.brand?._id ?? ""
        : initial.brand ?? "",
    basePrice: formatInitialNumberValue(initial.basePrice),
    costPrice: formatInitialNumberValue(initial.costPrice),
    shortDescription: initial.shortDescription ?? "",
    description: initial.description ?? "",
    status: initial.status ?? "active",
    isFeatured: Boolean(initial.isFeatured),
    isNewArrival: Boolean(initial.isNewArrival),
    isBestSeller: Boolean(initial.isBestSeller),
  };
}

export function ProductForm({
  initial,
  categories = [],
  brands = [],
  onSubmit,
  submitting = false,
  submitLabel = "Save product",
  serverErrors = {},
  enableInitialMedia = false,
}) {
  const [values, setValues] = useState(() => emptyState(initial));
  const [slugTouched, setSlugTouched] = useState(Boolean(initial?.slug));
  const [clientErrors, setClientErrors] = useState({});
  const [queuedImages, setQueuedImages] = useState([]);
  const [dragOver, setDragOver] = useState(false);

  // Optional initial variant on product creation
  const [addVariant, setAddVariant] = useState(false);
  const [variant, setVariant] = useState({
    sku: "",
    size: "",
    color: "",
    price: "",
    regularPrice: "",
    costPrice: "",
    stock: "",
    weight: "",
  });

  const fileInputRef = useRef(null);
  const queuedRef = useRef([]);

  useEffect(() => {
    queuedRef.current = queuedImages;
  }, [queuedImages]);

  useEffect(() => {
    return () => {
      for (const item of queuedRef.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const errors = { ...serverErrors, ...clientErrors };

  const set = (key, value) => {
    setClientErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setValues((current) => {
      const next = { ...current, [key]: value };
      if (key === "name" && !slugTouched) {
        next.slug = slugify(value);
      }
      return next;
    });
  };

  const setVariantField = (key, value) => {
    const errorKey = `variant_${key}`;
    setClientErrors((prev) => {
      if (!prev[errorKey]) return prev;
      const next = { ...prev };
      delete next[errorKey];
      return next;
    });
    setVariant((prev) => ({ ...prev, [key]: value }));
  };

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList ?? []);
    if (!incoming.length) return;

    const accepted = [];
    for (const file of incoming) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        toast.error(`${file.name}: Only JPEG, PNG, and WebP images are allowed.`);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(`${file.name}: Image must be 5 MB or smaller.`);
        continue;
      }
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (!accepted.length) return;
    setQueuedImages((prev) => {
      const merged = [...prev, ...accepted];
      if (merged.length > MAX_FILES) {
        toast.warning(`Maximum ${MAX_FILES} images allowed. Extra files were skipped.`);
        merged.slice(MAX_FILES).forEach((item) => URL.revokeObjectURL(item.previewUrl));
      }
      return merged.slice(0, MAX_FILES);
    });
  };

  const removeQueuedImage = (id) => {
    setQueuedImages((prev) => {
      const found = prev.find((item) => item.id === id);
      if (found?.previewUrl) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const moveQueuedImage = (index, direction) => {
    setQueuedImages((prev) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return copy;
    });
  };

  const setQueuedCover = (index) => {
    if (index === 0) return;
    setQueuedImages((prev) => {
      const copy = [...prev];
      const [picked] = copy.splice(index, 1);
      copy.unshift(picked);
      return copy;
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = {};
    const trimmedName = values.name.trim();
    const trimmedSku = values.sku.trim().toUpperCase();
    const trimmedDesc = values.description.trim();
    const trimmedShort = values.shortDescription.trim();
    const priceNum = toRequiredNumber(values.basePrice);
    const costNum = toOptionalNumber(values.costPrice);

    if (trimmedName.length < 2) {
      nextErrors.name = "Product name must be at least 2 characters";
    }
    if (trimmedSku.length < 2) {
      nextErrors.sku = "SKU must be at least 2 characters";
    }
    if (!values.category) {
      nextErrors.category = "Please select a category";
    }
    if (!Number.isFinite(priceNum)) {
      nextErrors.basePrice = "Required";
    } else if (priceNum < 0) {
      nextErrors.basePrice = "Price cannot be negative";
    }
    if (costNum !== undefined && costNum < 0) {
      nextErrors.costPrice = "Buying price cannot be negative";
    }
    if (trimmedDesc.length < 10) {
      nextErrors.description = "Description must be at least 10 characters";
    }
    if (trimmedShort.length > 500) {
      nextErrors.shortDescription = "Short description must be at most 500 characters";
    }

    let initialVariantPayload = null;
    if (enableInitialMedia && addVariant) {
      const vSku = variant.sku.trim().toUpperCase();
      const vPrice = toRequiredNumber(variant.price);
      const vRegular = toOptionalNumber(variant.regularPrice);
      const vCost = toOptionalNumber(variant.costPrice);
      const vStock = toRequiredNumber(variant.stock);
      const vWeight = toOptionalNumber(variant.weight);

      if (vSku.length < 2) nextErrors.variant_sku = "Variant SKU must be at least 2 characters";
      if (!Number.isFinite(vPrice) || vPrice < 0) nextErrors.variant_price = "Valid selling price required";
      if (!Number.isInteger(vStock) || vStock < 0) nextErrors.variant_stock = "Valid integer stock required";
      if (vRegular !== undefined && vRegular < 0) nextErrors.variant_regularPrice = "Cannot be negative";
      if (vCost !== undefined && vCost < 0) nextErrors.variant_costPrice = "Cannot be negative";
      if (vWeight !== undefined && vWeight < 0) nextErrors.variant_weight = "Cannot be negative";

      if (!Object.keys(nextErrors).some((k) => k.startsWith("variant_"))) {
        initialVariantPayload = {
          sku: vSku,
          size: variant.size.trim(),
          color: variant.color.trim(),
          price: vPrice,
          regularPrice: vRegular ?? vPrice,
          stock: vStock,
          ...(vCost !== undefined ? { costPrice: vCost } : {}),
          ...(vWeight !== undefined ? { weight: vWeight } : {}),
        };
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setClientErrors(nextErrors);
      toast.error(Object.values(nextErrors)[0]);
      return;
    }

    const payload = {
      name: trimmedName,
      slug: values.slug.trim() || slugify(trimmedName),
      sku: trimmedSku,
      category: values.category,
      brand: values.brand || null,
      basePrice: priceNum,
      ...(costNum !== undefined ? { costPrice: costNum } : {}),
      shortDescription: trimmedShort,
      description: trimmedDesc,
      status: values.status,
      isFeatured: values.isFeatured,
      isNewArrival: values.isNewArrival,
      isBestSeller: values.isBestSeller,
    };

    onSubmit(
      payload,
      queuedImages.map((item) => item.file),
      initialVariantPayload,
    );
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div className="surface p-6">
        <div className="mb-5 border-b border-ink-100 pb-4 dark:border-ink-800">
          <h2 className="font-display text-lg font-bold text-ink-900 dark:text-white">
            Product identity & pricing
          </h2>
          <p className="mt-1 text-xs text-ink-400">
            Fields marked with * are validated against the catalog schema before saving.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Product name" required error={errors.name} className="sm:col-span-2">
            <Input
              name="name"
              required
              value={values.name}
              onChange={(event) => set("name", event.target.value)}
              placeholder="e.g. Merino Cable Knit Sweater"
            />
          </Field>

          <Field label="URL slug" error={errors.slug}>
            <Input
              name="slug"
              value={values.slug}
              onChange={(event) => {
                setSlugTouched(true);
                set("slug", event.target.value);
              }}
              placeholder="merino-cable-knit-sweater"
            />
          </Field>

          <Field label="SKU" required error={errors.sku}>
            <Input
              name="sku"
              required
              value={values.sku}
              onChange={(event) => set("sku", event.target.value.toUpperCase())}
              placeholder="BERA-WIN-015"
            />
          </Field>

          <Field label="Category" required error={errors.category}>
            <Select
              name="category"
              required
              value={values.category}
              onChange={(event) => set("category", event.target.value)}
            >
              <option value="">Select category…</option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Brand" error={errors.brand}>
            <Select
              name="brand"
              value={values.brand}
              onChange={(event) => set("brand", event.target.value)}
            >
              <option value="">No brand (BERA Atelier)</option>
              {brands.map((brand) => (
                <option key={brand._id} value={brand._id}>
                  {brand.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Selling price (৳)" required error={errors.basePrice}>
            <NumberInput
              name="basePrice"
              required
              min={0}
              allowDecimal
              placeholder="0.00"
              value={values.basePrice}
              onChange={(nextValue) => set("basePrice", nextValue)}
            />
          </Field>

          <Field
            label="Main / Buying price (৳)"
            hint={(() => {
              const s = toOptionalNumber(values.basePrice);
              const c = toOptionalNumber(values.costPrice);
              if (s !== undefined && c !== undefined) {
                const margin = Math.round((s - c) * 100) / 100;
                return margin >= 0
                  ? `Estimated profit: +৳${margin} per piece`
                  : `Loss warning: -৳${Math.abs(margin)} per piece`;
              }
              return "Your purchase cost — auto-calculates Net Profit in dashboard charts.";
            })()}
            error={errors.costPrice}
          >
            <NumberInput
              name="costPrice"
              min={0}
              allowDecimal
              placeholder="e.g. 500"
              value={values.costPrice}
              onChange={(nextValue) => set("costPrice", nextValue)}
            />
          </Field>

          <Field label="Publish status" error={errors.status}>
            <Select
              name="status"
              value={values.status}
              onChange={(event) => set("status", event.target.value)}
            >
              <option value="active">Active (Live on Store)</option>
              <option value="draft">Draft (Hidden)</option>
              <option value="inactive">Inactive</option>
              <option value="out_of_stock">Out of stock</option>
            </Select>
          </Field>

          <Field
            label="Short summary"
            hint="Displayed on product cards and search results (max 500 chars)."
            error={errors.shortDescription}
            className="sm:col-span-2"
          >
            <Input
              name="shortDescription"
              value={values.shortDescription}
              onChange={(event) => set("shortDescription", event.target.value)}
              placeholder="Soft brushed winter knit tailored for cold evenings."
            />
          </Field>

          <Field label="Full description" required error={errors.description} className="sm:col-span-2">
            <Textarea
              name="description"
              required
              value={values.description}
              onChange={(event) => set("description", event.target.value)}
              placeholder="Fabric composition, fit notes, warmth level, and care instructions (min 10 characters)…"
            />
          </Field>
        </div>

        <div className="mt-5 grid gap-3 border-t border-ink-100 pt-5 dark:border-ink-800 sm:grid-cols-3">
          {[
            { key: "isFeatured", label: "Featured on home" },
            { key: "isNewArrival", label: "New arrival badge" },
            { key: "isBestSeller", label: "Bestseller shelf" },
          ].map((flag) => (
            <label
              key={flag.key}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-ink-200 px-3.5 py-3 text-sm font-medium text-ink-700 hover:border-brand-300 dark:border-ink-700 dark:text-ink-200"
            >
              <input
                type="checkbox"
                checked={values[flag.key]}
                onChange={(event) => set(flag.key, event.target.checked)}
                className="size-4 accent-brand-700"
              />
              {flag.label}
            </label>
          ))}
        </div>
      </div>

      {enableInitialMedia && (
        <>
          <div className="surface p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-ink-900 dark:text-white">
                  Product images
                </h3>
                <p className="mt-0.5 text-xs text-ink-400">
                  Upload up to {MAX_FILES} images (JPEG, PNG, WebP — max 5 MB each). First image becomes cover.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="size-4" /> Select images
              </Button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = "";
              }}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                addFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors",
                dragOver
                  ? "border-brand-600 bg-brand-50/70 dark:bg-brand-950/30"
                  : "border-ink-200 hover:border-brand-400 dark:border-ink-700",
              )}
            >
              <UploadCloud className="mb-2 size-8 text-brand-700" />
              <p className="text-sm font-semibold text-ink-800 dark:text-ink-100">
                Drop product photos here, or click to browse
              </p>
              <p className="mt-1 text-xs text-ink-400">
                JPG, PNG, or WebP up to 5 MB per file
              </p>
            </div>

            {queuedImages.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {queuedImages.map((item, idx) => (
                  <div
                    key={item.id}
                    className="group relative overflow-hidden rounded-xl border border-ink-200 bg-ink-50 dark:border-ink-700 dark:bg-ink-800"
                  >
                    <div className="relative aspect-[3/4] w-full overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="h-full w-full object-cover"
                      />
                      {idx === 0 && (
                        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-brand-700 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                          <Star className="size-2.5 fill-current" /> Cover
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeQueuedImage(item.id)}
                        aria-label={`Remove ${item.file.name}`}
                        className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-lg bg-white/95 text-red-600 shadow hover:bg-red-50"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-1 border-t border-ink-200 bg-white px-2 py-1.5 text-[11px] dark:border-ink-700 dark:bg-ink-900">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveQueuedImage(idx, -1)}
                          aria-label="Move left"
                          className="rounded p-1 hover:bg-ink-100 disabled:opacity-30 dark:hover:bg-ink-800"
                        >
                          <ArrowLeft className="size-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === queuedImages.length - 1}
                          onClick={() => moveQueuedImage(idx, 1)}
                          aria-label="Move right"
                          className="rounded p-1 hover:bg-ink-100 disabled:opacity-30 dark:hover:bg-ink-800"
                        >
                          <ArrowRight className="size-3" />
                        </button>
                      </div>
                      {idx !== 0 && (
                        <button
                          type="button"
                          onClick={() => setQueuedCover(idx)}
                          className="font-semibold text-brand-700 hover:underline"
                        >
                          Set cover
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="surface p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-ink-900 dark:text-white">
                  Initial size & stock variant (optional)
                </h3>
                <p className="mt-0.5 text-xs text-ink-400">
                  Add a ready-to-sell variant now, or add multiple variants after creation.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-700 dark:text-ink-200">
                <input
                  type="checkbox"
                  checked={addVariant}
                  onChange={(e) => setAddVariant(e.target.checked)}
                  className="size-4 accent-brand-700"
                />
                Include variant
              </label>
            </div>

            {addVariant && (
              <div className="mt-4 grid gap-4 border-t border-ink-100 pt-4 dark:border-ink-800 sm:grid-cols-3">
                <Field label="Variant SKU" required error={errors.variant_sku}>
                  <Input
                    value={variant.sku}
                    onChange={(e) => setVariantField("sku", e.target.value.toUpperCase())}
                    placeholder="BERA-WIN-015-M"
                  />
                </Field>
                <Field label="Size">
                  <Input
                    value={variant.size}
                    onChange={(e) => setVariantField("size", e.target.value)}
                    placeholder="M"
                  />
                </Field>
                <Field label="Color">
                  <Input
                    value={variant.color}
                    onChange={(e) => setVariantField("color", e.target.value)}
                    placeholder="Maroon"
                  />
                </Field>
                <Field label="Selling price (৳)" required error={errors.variant_price}>
                  <NumberInput
                    min={0}
                    allowDecimal
                    placeholder="0.00"
                    value={variant.price}
                    onChange={(v) => setVariantField("price", v)}
                  />
                </Field>
                <Field label="Regular / Compare price (৳)" error={errors.variant_regularPrice}>
                  <NumberInput
                    min={0}
                    allowDecimal
                    placeholder="Optional"
                    value={variant.regularPrice}
                    onChange={(v) => setVariantField("regularPrice", v)}
                  />
                </Field>
                <Field label="Cost price (৳)" error={errors.variant_costPrice}>
                  <NumberInput
                    min={0}
                    allowDecimal
                    placeholder="Optional"
                    value={variant.costPrice}
                    onChange={(v) => setVariantField("costPrice", v)}
                  />
                </Field>
                <Field label="Opening stock" required error={errors.variant_stock}>
                  <NumberInput
                    min={0}
                    allowDecimal={false}
                    placeholder="0"
                    value={variant.stock}
                    onChange={(v) => setVariantField("stock", v)}
                  />
                </Field>
                <Field label="Weight (grams)" error={errors.variant_weight}>
                  <NumberInput
                    min={0}
                    allowDecimal={false}
                    placeholder="Optional"
                    value={variant.weight}
                    onChange={(v) => setVariantField("weight", v)}
                  />
                </Field>
              </div>
            )}
          </div>
        </>
      )}

      <div className="flex justify-end gap-3">
        <Button type="submit" loading={submitting} disabled={submitting} size="lg">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

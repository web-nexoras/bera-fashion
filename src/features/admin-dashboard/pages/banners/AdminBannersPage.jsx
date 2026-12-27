"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { PageHeading } from "@/components/ui/section-heading";
import { cn, safeImageSrc } from "@/lib/utils";

const PLACEMENT_OPTIONS = [
  { value: "hero", label: "Hero Slider (Top Carousel)" },
  { value: "promo_left", label: "Promo Banner — Left" },
  { value: "promo_right", label: "Promo Banner — Right" },
];

const PLACEMENT_TABS = [
  { key: "all", label: "All Banners" },
  { key: "hero", label: "Hero Slider" },
  { key: "promo_left", label: "Promo Left" },
  { key: "promo_right", label: "Promo Right" },
];

const LINK_PRESETS = [
  { label: "All Products", href: "/products" },
  { label: "New Arrivals", href: "/products?isNewArrival=true" },
  { label: "Best Sellers", href: "/products?isBestSeller=true" },
  { label: "Categories", href: "/categories" },
];

const INITIAL_FORM = {
  placement: "hero",
  eyebrow: "",
  title: "",
  highlight: "",
  subtitle: "",
  ctaLabel: "Shop now",
  ctaHref: "/products",
  isActive: true,
};

function placementLabel(value) {
  switch (value) {
    case "promo_left":
      return "Promo Left";
    case "promo_right":
      return "Promo Right";
    default:
      return "Hero Slider";
  }
}

export default function AdminBannersPage() {
  const [filter, setFilter] = useState("all");
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const fileInputRef = useRef(null);

  const triggerReload = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (filter !== "all") params.set("placement", filter);

    fetch(`/api/backend/banners/admin?${params.toString()}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((envelope) => {
        if (cancelled) return;
        if (!envelope?.success) {
          throw new Error(envelope?.message || "Failed to load banners.");
        }
        setBanners(Array.isArray(envelope.data) ? envelope.data : []);
      })
      .catch((err) => {
        if (!cancelled) toast.error(err?.message || "Could not load banners.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filter, reloadKey]);

  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const openCreateModal = () => {
    setEditingBanner(null);
    setForm({
      ...INITIAL_FORM,
      placement: filter !== "all" ? filter : "hero",
    });
    setImageFile(null);
    setImagePreview("");
    setModalOpen(true);
  };

  const openEditModal = (banner) => {
    setEditingBanner(banner);
    setForm({
      placement: banner.placement || "hero",
      eyebrow: banner.eyebrow || "",
      title: banner.title || "",
      highlight: banner.highlight || "",
      subtitle: banner.subtitle || "",
      ctaLabel: banner.ctaLabel || "Shop now",
      ctaHref: banner.ctaHref || "/products",
      isActive: banner.isActive !== false,
    });
    setImageFile(null);
    setImagePreview(banner.imageUrl || "");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditingBanner(null);
    setImageFile(null);
    setImagePreview("");
  };

  const handleFilePick = (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Only JPG, PNG, or WebP banner images are supported.");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      toast.error("Banner image must be smaller than 6 MB.");
      return;
    }
    if (imagePreview && imagePreview.startsWith("blob:")) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.title.trim()) {
      toast.error("Please enter a banner headline.");
      return;
    }
    if (!editingBanner && !imageFile) {
      toast.error("Please upload a banner image.");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("placement", form.placement);
      fd.append("eyebrow", form.eyebrow.trim());
      fd.append("title", form.title.trim());
      fd.append("highlight", form.highlight.trim());
      fd.append("subtitle", form.subtitle.trim());
      fd.append("ctaLabel", form.ctaLabel.trim() || "Shop now");
      fd.append("ctaHref", form.ctaHref.trim() || "/products");
      fd.append("isActive", String(Boolean(form.isActive)));
      if (imageFile) {
        fd.append("image", imageFile);
      }

      const url = editingBanner
        ? `/api/backend/banners/${editingBanner._id}`
        : "/api/backend/banners";
      const method = editingBanner ? "PUT" : "POST";

      const response = await fetch(url, { method, body: fd });
      const envelope = await response.json();
      if (!envelope?.success) {
        throw new Error(envelope?.message || "Could not save banner.");
      }
      toast.success(editingBanner ? "Banner updated on storefront." : "Banner uploaded to storefront.");
      setModalOpen(false);
      setEditingBanner(null);
      setImageFile(null);
      setImagePreview("");
      triggerReload();
    } catch (err) {
      toast.error(err?.message || "Failed to save banner.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner) => {
    setBusyId(banner._id);
    try {
      const fd = new FormData();
      fd.append("isActive", String(!banner.isActive));
      const response = await fetch(`/api/backend/banners/${banner._id}`, {
        method: "PUT",
        body: fd,
      });
      const envelope = await response.json();
      if (!envelope?.success) {
        throw new Error(envelope?.message || "Could not update banner status.");
      }
      toast.success(banner.isActive ? "Banner hidden from storefront." : "Banner is now live.");
      triggerReload();
    } catch (err) {
      toast.error(err?.message || "Could not toggle banner.");
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (banner, direction) => {
    const group = banners.filter((b) => b.placement === banner.placement);
    const idx = group.findIndex((b) => b._id === banner._id);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= group.length) return;

    const reordered = [...group];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);

    setBusyId(banner._id);
    try {
      const response = await fetch("/api/backend/banners/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds: reordered.map((item) => item._id) }),
      });
      const envelope = await response.json();
      if (!envelope?.success) {
        throw new Error(envelope?.message || "Could not reorder banners.");
      }
      toast.success("Banner order updated.");
      triggerReload();
    } catch (err) {
      toast.error(err?.message || "Could not reorder banners.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (banner) => {
    if (!window.confirm(`Delete banner "${banner.title}"? This cannot be undone.`)) {
      return;
    }
    setBusyId(banner._id);
    try {
      const response = await fetch(`/api/backend/banners/${banner._id}`, {
        method: "DELETE",
      });
      const envelope = await response.json();
      if (!envelope?.success) {
        throw new Error(envelope?.message || "Could not delete banner.");
      }
      toast.success("Banner deleted.");
      triggerReload();
    } catch (err) {
      toast.error(err?.message || "Could not delete banner.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeading
          title="Homepage Banners"
          description="Upload and manage hero carousel slides and promotional banners directly from your dashboard."
        />
        <Button type="button" onClick={openCreateModal}>
          <Plus className="size-4" />
          Upload Banner
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PLACEMENT_TABS.map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                active
                  ? "bg-[#800000] text-white shadow-xs"
                  : "border border-ink-200 bg-white text-ink-600 hover:border-[#800000]/40 hover:text-[#800000]"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <Card className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500">
          <Loader2 className="size-5 animate-spin text-[#800000]" />
          Loading banners...
        </Card>
      ) : banners.length === 0 ? (
        <Card className="px-6 py-16 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#800000]/10 text-[#800000]">
            <ImagePlus className="size-7" />
          </div>
          <h3 className="mt-4 font-serif text-lg font-semibold text-ink-900">
            No custom banners uploaded yet
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-500">
            Upload your first hero slide or promo banner image here. Until you add custom banners, your storefront shows the default seasonal lookbook.
          </p>
          <Button type="button" className="mt-5" onClick={openCreateModal}>
            <Upload className="size-4" />
            Upload your first banner
          </Button>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {banners.map((banner) => {
            const samePlacement = banners.filter((b) => b.placement === banner.placement);
            const pos = samePlacement.findIndex((b) => b._id === banner._id);
            const busy = busyId === banner._id;

            return (
              <Card key={banner._id} className="overflow-hidden">
                <div className="relative aspect-[16/8] w-full bg-ink-100">
                  <Image
                    src={safeImageSrc(banner.imageUrl)}
                    alt={banner.title}
                    fill
                    unoptimized
                    className={cn(
                      "object-cover transition-opacity",
                      !banner.isActive && "opacity-50 grayscale"
                    )}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    <Badge tone="brand">{placementLabel(banner.placement)}</Badge>
                    <Badge tone={banner.isActive ? "success" : "neutral"}>
                      {banner.isActive ? "Live" : "Hidden"}
                    </Badge>
                  </div>
                  <div className="absolute inset-x-4 bottom-3 text-white">
                    {banner.eyebrow && (
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2D58B]">
                        {banner.eyebrow}
                      </p>
                    )}
                    <h3 className="mt-0.5 line-clamp-1 font-serif text-lg font-bold">
                      {banner.title}{" "}
                      {banner.highlight && (
                        <em className="text-[#F2D58B]">{banner.highlight}</em>
                      )}
                    </h3>
                    {banner.subtitle && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-white/85">
                        {banner.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div className="text-xs text-ink-500">
                    Button:{" "}
                    <span className="font-semibold text-ink-800">{banner.ctaLabel || "Shop now"}</span>{" "}
                    <span className="text-ink-400">({banner.ctaHref || "/products"})</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {samePlacement.length > 1 && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy || pos <= 0}
                          onClick={() => handleMove(banner, -1)}
                          aria-label="Move banner up"
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy || pos >= samePlacement.length - 1}
                          onClick={() => handleMove(banner, 1)}
                          aria-label="Move banner down"
                        >
                          <ArrowDown className="size-3.5" />
                        </Button>
                      </>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => handleToggleActive(banner)}
                      aria-label={banner.isActive ? "Hide banner" : "Show banner"}
                    >
                      {banner.isActive ? (
                        <EyeOff className="size-3.5" />
                      ) : (
                        <Eye className="size-3.5" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => openEditModal(banner)}
                      aria-label="Edit banner"
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => handleDelete(banner)}
                      className="text-rose-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                      aria-label="Delete banner"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingBanner ? "Edit Banner" : "Upload Banner"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/60 p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-ink-100 px-6 py-4">
              <div>
                <h2 className="font-serif text-lg font-semibold text-ink-900">
                  {editingBanner ? "Edit Banner" : "Upload New Banner"}
                </h2>
                <p className="text-xs text-ink-500">
                  Recommended size: 1600×800px (JPG, PNG, or WebP, max 6 MB).
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="rounded-xl p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
              >
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-700">
                  Banner Image {!editingBanner && <span className="text-rose-600">*</span>}
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleFilePick(file);
                  }}
                  className="group relative flex min-h-44 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-ink-200 bg-[#FAF7F5] transition-colors hover:border-[#800000]/50"
                >
                  {imagePreview ? (
                    <>
                      <Image
                        src={imagePreview}
                        alt="Banner preview"
                        fill
                        unoptimized
                        className="object-cover"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                        <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-ink-900 shadow">
                          <Upload className="size-3.5" /> Replace image
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="px-4 py-8 text-center">
                      <Upload className="mx-auto size-7 text-[#800000]" />
                      <p className="mt-2 text-xs font-semibold text-ink-800">
                        Click to browse or drag & drop a banner photo
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-400">
                        JPG, PNG or WebP up to 6 MB
                      </p>
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleFilePick(e.target.files?.[0])}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink-700">
                    Placement
                  </label>
                  <select
                    value={form.placement}
                    onChange={(e) => setForm((f) => ({ ...f, placement: e.target.value }))}
                    className="h-11 w-full rounded-xl border border-ink-200 bg-white px-3 text-sm text-ink-900 focus:border-[#800000] focus:outline-none"
                  >
                    {PLACEMENT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink-700">
                    Eyebrow Tag (optional)
                  </label>
                  <Input
                    value={form.eyebrow}
                    onChange={(e) => setForm((f) => ({ ...f, eyebrow: e.target.value }))}
                    placeholder="e.g. Winter Knitwear · 2026"
                    maxLength={80}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-ink-700">
                    Headline <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="e.g. Warmth tailored to"
                    maxLength={140}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink-700">
                    Gold Highlight (optional)
                  </label>
                  <Input
                    value={form.highlight}
                    onChange={(e) => setForm((f) => ({ ...f, highlight: e.target.value }))}
                    placeholder="e.g. your style."
                    maxLength={60}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-700">
                  Subtitle / Description
                </label>
                <Textarea
                  rows={2}
                  value={form.subtitle}
                  onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
                  placeholder="Short description shown below the headline..."
                  maxLength={320}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink-700">
                    Button Text
                  </label>
                  <Input
                    value={form.ctaLabel}
                    onChange={(e) => setForm((f) => ({ ...f, ctaLabel: e.target.value }))}
                    placeholder="Shop the collection"
                    maxLength={40}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink-700">
                    Button Link
                  </label>
                  <Input
                    value={form.ctaHref}
                    onChange={(e) => setForm((f) => ({ ...f, ctaHref: e.target.value }))}
                    placeholder="/products"
                    maxLength={240}
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {LINK_PRESETS.map((preset) => (
                      <button
                        key={preset.href}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, ctaHref: preset.href }))}
                        className="rounded-md bg-ink-100 px-2 py-0.5 text-[10px] font-medium text-ink-600 hover:bg-[#800000]/10 hover:text-[#800000]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2.5 pt-1 text-xs font-semibold text-ink-800">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  className="size-4 rounded border-ink-300 accent-[#800000]"
                />
                Show this banner live on the storefront immediately
              </label>

              <div className="flex items-center justify-end gap-2 border-t border-ink-100 pt-4">
                <Button type="button" variant="outline" onClick={closeModal} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Saving...
                    </>
                  ) : editingBanner ? (
                    "Save Changes"
                  ) : (
                    "Upload Banner"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

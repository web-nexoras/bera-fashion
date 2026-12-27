"use client";
import Link from "next/link";
import Image from "next/image";
import { Heart, ShoppingBag, Star } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useCart } from "@/features/cart/context/CartContext.jsx";
import { useWishlist } from "@/features/wishlist/context/WishlistContext.jsx";
import { cn, discountPercent, formatBDT, mainImage, productCompareAt, productPrice } from "@/lib/utils";

export function ProductCard({ product, priority = false }) {
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [busy, setBusy] = useState(false);
  const favorite = isWishlisted(product._id);
  const price = productPrice(product);
  const compareAt = productCompareAt(product);
  const discount = discountPercent(price, compareAt);

  const variants = Array.isArray(product.variants) ? product.variants : [];
  const activeVariants = variants.filter((variant) => variant.isActive !== false);
  const totalStock =
    typeof product.totalStock === "number"
      ? Math.max(0, product.totalStock)
      : activeVariants.reduce((sum, variant) => sum + Math.max(0, Number(variant.stock ?? 0)), 0);
  const firstVariant =
    activeVariants.find((variant) => Number(variant.stock ?? 0) > 0) ??
    activeVariants[0] ??
    variants[0];
  const inStock = totalStock > 0 && Boolean(firstVariant);

  const rawRating = Number(product.averageRating ?? 0);
  const displayRating = rawRating > 0 ? rawRating : 5;
  const filledStars = Math.round(displayRating);

  const toggleFavorite = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    await toggleWishlist(product);
  };

  const quickAdd = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!firstVariant || !inStock) {
      toast.error("This product is currently out of stock");
      return;
    }
    setBusy(true);
    await addItem(product._id, firstVariant._id, 1);
    setBusy(false);
  };

  return (
    <article className="group surface overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative aspect-4/5 overflow-hidden bg-brand-50">
        <Link href={`/products/${product.slug}`} className="relative block size-full">
          <Image
            src={mainImage(product.images)}
            alt={product.name}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        <div className="pointer-events-none absolute left-2 top-2 z-20 flex flex-col gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 sm:left-3 sm:top-3 sm:gap-1.5">
          {discount > 0 && <Badge tone="danger">-{discount}%</Badge>}
          {product.isNewArrival && <Badge tone="brand">New</Badge>}
          {product.isBestSeller && !product.isNewArrival && <Badge tone="gold">Bestseller</Badge>}
        </div>

        <button
          type="button"
          onClick={toggleFavorite}
          aria-label={favorite ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={favorite}
          className={cn(
            "absolute right-2 top-2 z-20 flex size-7 items-center justify-center rounded-full bg-white/95 opacity-0 shadow-sm backdrop-blur transition-all duration-200 group-hover:opacity-100 group-focus-within:opacity-100 sm:right-3 sm:top-3 sm:size-9",
            favorite ? "text-brand-700" : "text-ink-500 hover:text-brand-700",
          )}
        >
          <Heart className={cn("size-3.5 sm:size-4", favorite && "fill-current")} />
        </button>

        {!inStock && (
          <div
            data-testid="product-out-of-stock-overlay"
            className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-ink-900/45 backdrop-blur-[1px]"
          >
            <span className="rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-brand-800 shadow-sm sm:px-3.5 sm:py-1.5 sm:text-xs">
              Out of Stock
            </span>
          </div>
        )}

        {inStock && (
          <button
            type="button"
            onClick={quickAdd}
            disabled={busy}
            className="absolute inset-x-2.5 bottom-2.5 z-20 hidden h-9 translate-y-16 items-center justify-center gap-2 rounded-xl bg-brand-700 text-xs font-bold text-white opacity-0 shadow-lg transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 disabled:opacity-70 sm:inset-x-3 sm:bottom-3 sm:flex sm:h-10"
          >
            <ShoppingBag className="size-4" /> Quick add
          </button>
        )}
      </div>

      <div className="p-2.5 sm:p-4">
        <div className="mb-1 flex items-center justify-between gap-1 sm:mb-1.5 sm:gap-2">
          <span className="hidden truncate text-[10px] font-bold uppercase tracking-wider text-ink-400 sm:inline">
            {product.brand?.name || "BERA"}
          </span>
          <span
            data-testid="product-star-rating"
            aria-label={`Rated ${displayRating.toFixed(1)} out of 5`}
            className="flex shrink-0 items-center gap-0.5 text-[10px] font-semibold text-ink-600 sm:text-[11px]"
          >
            {Array.from({ length: 5 }, (_, idx) => (
              <Star
                key={idx}
                className={cn(
                  "size-2.5 sm:size-3",
                  idx < filledStars ? "fill-gold-500 text-gold-500" : "text-ink-200",
                )}
              />
            ))}
            <span className="ml-0.5">{displayRating.toFixed(1)}</span>
          </span>
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="line-clamp-2 min-h-8 text-xs font-bold leading-snug text-ink-800 transition-colors hover:text-brand-700 sm:min-h-10 sm:text-sm"
        >
          {product.name}
        </Link>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 sm:mt-2.5 sm:gap-2">
          <div className="flex items-baseline gap-1.5 sm:gap-2">
            <span className="text-sm font-extrabold text-brand-700 sm:text-base">{formatBDT(price)}</span>
            {compareAt && compareAt > price && (
              <span className="text-[10px] text-ink-400 line-through sm:text-xs">{formatBDT(compareAt)}</span>
            )}
          </div>
          <span
            data-testid="product-stock-status"
            className={cn(
              "rounded-full px-1.5 py-0.5 text-[9px] font-semibold sm:px-2 sm:text-[10px]",
              inStock ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700",
            )}
          >
            {inStock ? "In Stock" : "Out of Stock"}
          </span>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="surface overflow-hidden">
      <div className="aspect-4/5 animate-pulse bg-ink-100" />
      <div className="space-y-2 p-4">
        <div className="h-3 w-1/3 animate-pulse rounded bg-ink-100" />
        <div className="h-4 w-full animate-pulse rounded bg-ink-100" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-ink-100" />
        <div className="h-5 w-1/2 animate-pulse rounded bg-ink-100" />
      </div>
    </div>
  );
}

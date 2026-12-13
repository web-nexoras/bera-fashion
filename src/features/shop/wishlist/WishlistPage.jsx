"use client";

import Link from "next/link";
import { Heart, HeartCrack, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import { useCart } from "@/features/cart/context/CartContext.jsx";
import { useWishlist } from "@/features/wishlist/context/WishlistContext.jsx";
import { ProductCard, ProductCardSkeleton } from "@/components/store/product-card";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { PageHeading } from "@/components/ui/section-heading";

export default function WishlistPage() {
  const { isAuthenticated } = useAuth();
  const { addItem } = useCart();
  const { items: products, loading, removeItem } = useWishlist();

  const moveToCart = async (product) => {
    const variants = Array.isArray(product.variants) ? product.variants : [];
    const variant =
      variants.find((item) => item.isActive && Number(item.stock ?? 0) > 0) ??
      variants.find((item) => item.isActive) ??
      variants[0];

    if (!variant) {
      toast.error("Please select a size/color on the product page.");
      return;
    }

    const added = await addItem(product._id, variant._id, 1);
    if (added) {
      await removeItem(product._id);
    }
  };

  return (
    <div className="container-x py-10 sm:py-14">
      <PageHeading
        title="Your wishlist"
        description="The pieces you saved for later, all in one place."
        action={
          <ButtonLink href="/products" variant="outline" size="sm">
            Browse collection
          </ButtonLink>
        }
      />

      {!isAuthenticated && products.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs text-ink-700">
          <span>Your favourites are saved in this browser. Sign in to sync them across devices.</span>
          <Link href="/sign-in?next=%2Fwishlist" className="font-bold text-brand-700 underline underline-offset-4">
            Sign in to sync
          </Link>
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="surface">
          <EmptyState
            icon={<HeartCrack className="size-6" />}
            title="No favourites yet"
            description="Tap the heart on any product to save it here for later."
            action={
              <ButtonLink href="/products" size="lg">
                Find something you love
              </ButtonLink>
            }
            className="py-24"
          />
        </div>
      ) : (
        <>
          <p className="mb-5 text-sm font-semibold text-ink-500">
            {products.length} {products.length === 1 ? "piece" : "pieces"} saved
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <div key={product._id} className="animate-fade-up flex flex-col gap-2">
                <ProductCard product={product} />
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" size="sm" variant="secondary" onClick={() => void moveToCart(product)}>
                    <ShoppingBag className="size-3.5" /> Move to bag
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => void removeItem(product._id)}>
                    <Trash2 className="size-3.5" /> Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-8 flex items-center justify-center gap-1.5 text-xs text-ink-400">
            <Heart className="size-3.5 text-brand-400" /> Saved items stay here until you remove them.
          </p>
        </>
      )}
    </div>
  );
}

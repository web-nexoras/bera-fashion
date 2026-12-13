"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import { addToWishlist, getWishlist, removeFromWishlist } from "@/api/wishlist.js";

const GUEST_WISHLIST_KEY = "bera:guest-wishlist";

function compactProduct(product) {
  if (!product || !product._id) return null;
  return {
    _id: String(product._id),
    name: product.name ?? "Product",
    slug: product.slug ?? String(product._id),
    basePrice: Number(product.basePrice ?? 0),
    compareAtPrice: product.compareAtPrice ? Number(product.compareAtPrice) : undefined,
    images: Array.isArray(product.images) ? product.images.slice(0, 2) : [],
    brand: typeof product.brand === "object" && product.brand ? { name: product.brand.name, slug: product.brand.slug } : product.brand,
    averageRating: Number(product.averageRating ?? 0),
    isNewArrival: Boolean(product.isNewArrival),
    isBestSeller: Boolean(product.isBestSeller),
    variants: Array.isArray(product.variants) ? product.variants : [],
  };
}

function readGuestWishlist() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GUEST_WISHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) => item && item._id) : [];
  } catch {
    return [];
  }
}

function writeGuestWishlist(items) {
  if (typeof window === "undefined") return;
  try {
    if (!items || items.length === 0) {
      window.localStorage.removeItem(GUEST_WISHLIST_KEY);
      return;
    }
    const compact = items.map(compactProduct).filter(Boolean);
    window.localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota errors.
  }
}

function normalizeWishlistItems(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data.filter(Boolean);
  return (data.items ?? []).map((entry) => entry?.product ?? entry).filter((p) => p && p._id);
}

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const queryClient = useQueryClient();
  const { isAuthenticated, user, loading: authLoading } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const itemsRef = useRef([]);
  const prevAuthRef = useRef(false);

  const setSyncedItems = useCallback((nextOrUpdater) => {
    setItems((prev) => {
      const next = typeof nextOrUpdater === "function" ? nextOrUpdater(prev) : nextOrUpdater;
      itemsRef.current = next;
      return next;
    });
  }, []);

  const refreshWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      const guestItems = readGuestWishlist();
      setSyncedItems(guestItems);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const envelope = await getWishlist();
      if (envelope?.success) {
        setSyncedItems(normalizeWishlistItems(envelope.data));
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, setSyncedItems]);

  useEffect(() => {
    if (authLoading) return;
    const justLoggedIn = !prevAuthRef.current && isAuthenticated;
    prevAuthRef.current = isAuthenticated;

    let cancelled = false;
    void Promise.resolve().then(async () => {
      if (cancelled) return;
      if (!isAuthenticated) {
        setSyncedItems(readGuestWishlist());
        setLoading(false);
        return;
      }

      setLoading(true);
      const guestItems = readGuestWishlist();
      if (justLoggedIn && guestItems.length > 0) {
        await Promise.all(
          guestItems.map((item) => addToWishlist(String(item._id)).catch(() => null))
        );
        writeGuestWishlist([]);
      }
      const envelope = await getWishlist();
      if (!cancelled) {
        if (envelope?.success) {
          setSyncedItems(normalizeWishlistItems(envelope.data));
        }
        setLoading(false);
        void queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [authLoading, isAuthenticated, user?._id, queryClient, setSyncedItems]);

  const savedIds = useMemo(() => new Set(items.map((item) => String(item._id))), [items]);

  const isWishlisted = useCallback((productId) => {
    if (!productId) return false;
    return savedIds.has(String(productId));
  }, [savedIds]);

  const toggleWishlist = useCallback(async (product) => {
    const productId = String(product?._id ?? product ?? "");
    if (!productId) return false;

    const currentlySaved = itemsRef.current.some((item) => String(item._id) === productId);
    const snapshot = itemsRef.current;

    if (currentlySaved) {
      const next = snapshot.filter((item) => String(item._id) !== productId);
      setSyncedItems(next);
      if (!isAuthenticated) {
        writeGuestWishlist(next);
        toast.info("Removed from wishlist");
        return false;
      }
      const envelope = await removeFromWishlist(productId);
      if (!envelope?.success) {
        setSyncedItems(snapshot);
        toast.error(envelope?.message || "Could not remove from wishlist");
        return true;
      }
      toast.info("Removed from wishlist");
      void queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      return false;
    }

    const compact = compactProduct(typeof product === "object" ? product : { _id: productId });
    const next = compact ? [compact, ...snapshot.filter((item) => String(item._id) !== productId)] : snapshot;
    setSyncedItems(next);

    if (!isAuthenticated) {
      writeGuestWishlist(next);
      toast.success("Saved to wishlist");
      return true;
    }

    const envelope = await addToWishlist(productId);
    if (!envelope?.success) {
      setSyncedItems(snapshot);
      toast.error(envelope?.message || "Could not save to wishlist");
      return false;
    }
    toast.success("Saved to wishlist");
    void queryClient.invalidateQueries({ queryKey: ["wishlist"] });
    return true;
  }, [isAuthenticated, queryClient, setSyncedItems]);

  const removeItem = useCallback(async (productId) => {
    const id = String(productId ?? "");
    if (!id) return false;
    const snapshot = itemsRef.current;
    const next = snapshot.filter((item) => String(item._id) !== id);
    setSyncedItems(next);

    if (!isAuthenticated) {
      writeGuestWishlist(next);
      toast.info("Removed from wishlist");
      return true;
    }

    const envelope = await removeFromWishlist(id);
    if (!envelope?.success) {
      setSyncedItems(snapshot);
      toast.error(envelope?.message || "Could not remove item");
      return false;
    }
    toast.info("Removed from wishlist");
    void queryClient.invalidateQueries({ queryKey: ["wishlist"] });
    return true;
  }, [isAuthenticated, queryClient, setSyncedItems]);

  const value = useMemo(() => ({
    items,
    count: items.length,
    loading,
    isWishlisted,
    toggleWishlist,
    removeItem,
    refreshWishlist,
  }), [items, loading, isWishlisted, toggleWishlist, removeItem, refreshWishlist]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return ctx;
}

"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/features/auth/context/AuthContext.jsx";
import {
  addCartItem,
  applyCartCoupon,
  clearCart as clearCartRequest,
  getCart,
  mergeCart as mergeCartRequest,
  removeCartCoupon,
  removeCartItem,
  updateCartItem,
} from "@/api/cart.js";

const GUEST_CART_STORAGE_KEY = "bera:guest-cart";
const QTY_DEBOUNCE_MS = 260;

const emptyCart = {
  _id: "",
  items: [],
  appliedCoupon: null,
  summary: { subtotal: 0, shippingCharge: 0, discountAmount: 0, total: 0, itemCount: 0 },
};

function recomputeCart(items, appliedCoupon, prevSummary = emptyCart.summary) {
  const normalizedItems = items.map((item) => {
    const price = Number(item.price ?? 0);
    const quantity = Number(item.quantity ?? 1);
    return {
      ...item,
      price,
      quantity,
      subtotal: Number((price * quantity).toFixed(2)),
    };
  });
  const subtotal = Number(normalizedItems.reduce((sum, item) => sum + item.subtotal, 0).toFixed(2));
  const discountAmount = Number(appliedCoupon?.discountAmount ?? 0);
  const shippingCharge = normalizedItems.length > 0 ? Number(prevSummary?.shippingCharge ?? 0) : 0;
  const total = Number(Math.max(0, subtotal + shippingCharge - discountAmount).toFixed(2));
  const itemCount = normalizedItems.reduce((sum, item) => sum + item.quantity, 0);

  return {
    items: normalizedItems,
    appliedCoupon: normalizedItems.length > 0 ? appliedCoupon : null,
    summary: { subtotal, shippingCharge, discountAmount: normalizedItems.length > 0 ? discountAmount : 0, total, itemCount },
  };
}

function readGuestStorage() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GUEST_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestStorage(items) {
  if (typeof window === "undefined") return;
  try {
    if (!items || items.length === 0) {
      window.localStorage.removeItem(GUEST_CART_STORAGE_KEY);
      return;
    }
    const compact = items.map((item) => ({
      productId: String(item.productId),
      variantId: String(item.variantId),
      quantity: Number(item.quantity ?? 1),
      name: item.name ?? "",
      image: item.image ?? "/images/placeholder.svg",
      size: item.size ?? "",
      color: item.color ?? "",
      price: Number(item.price ?? 0),
      slug: item.slug ?? String(item.productId),
      sku: item.sku ?? "",
      stock: Number(item.stock ?? 99),
    }));
    window.localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

function clearGuestStorage() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(GUEST_CART_STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly.
  }
}

function normalizeCartPayload(data) {
  if (!data) return emptyCart;
  const rawCart = data.cart ?? data;
  const totals = data.totals ?? data.summary ?? {};

  const items = (rawCart.items ?? []).map((item) => {
    const productObj = item.product && typeof item.product === "object" ? item.product : null;
    const variantObj = item.variant && typeof item.variant === "object" ? item.variant : null;
    const productId = productObj?._id ?? item.productId ?? item.product ?? "";
    const variantId = variantObj?._id ?? item.variantId ?? item.variant ?? "";
    const price = Number(item.price ?? variantObj?.price ?? 0);
    const quantity = Number(item.quantity ?? 1);
    return {
      ...item,
      productId: String(productId),
      variantId: String(variantId),
      slug: productObj?.slug ?? item.slug ?? String(productId),
      sku: variantObj?.sku ?? item.sku ?? "",
      stock: Number(variantObj?.stock ?? item.stock ?? 99),
      image: item.image || productObj?.images?.[0]?.url || "/images/placeholder.svg",
      price,
      quantity,
      subtotal: Number((price * quantity).toFixed(2)),
    };
  });

  const subtotal = Number(
    totals.subtotal ?? items.reduce((sum, item) => sum + item.subtotal, 0),
  );
  const discountAmount = Number(totals.discountAmount ?? rawCart.appliedCoupon?.discountAmount ?? 0);
  const shippingCharge = Number(totals.shippingCharge ?? 0);
  const total = Number(totals.total ?? Math.max(0, subtotal + shippingCharge - discountAmount));
  const itemCount = Number(
    totals.itemCount ?? items.reduce((sum, item) => sum + item.quantity, 0),
  );

  return {
    _id: rawCart._id ?? "",
    items,
    appliedCoupon: rawCart.appliedCoupon ?? null,
    summary: { subtotal, shippingCharge, discountAmount, total, itemCount },
  };
}

/** @type {import("react").Context<any>} */
const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [cart, setCart] = useState(emptyCart);
  const [isLoading, setIsLoading] = useState(true);
  const committedCartRef = useRef(emptyCart);
  const cartRef = useRef(emptyCart);
  const mutationVersion = useRef(0);
  const pendingMutations = useRef(0);
  const qtyTimersRef = useRef(new Map());
  const qtySeqRef = useRef(new Map());
  const prevAuthRef = useRef(null);

  const commitCart = useCallback(
    (nextCart, { persistGuest = true } = {}) => {
      committedCartRef.current = nextCart;
      cartRef.current = nextCart;
      setCart(nextCart);
      if (persistGuest && !isAuthenticated) {
        writeGuestStorage(nextCart.items);
      }
    },
    [isAuthenticated],
  );

  const replayLocalGuestItems = useCallback(async (existingItems, guestItems) => {
    let latestPayload = null;
    const existingByVariant = new Map(
      existingItems.map((item) => [String(item.variantId), Number(item.quantity)]),
    );

    for (const guestItem of guestItems) {
      if (!guestItem?.productId || !guestItem?.variantId) continue;
      const desiredQty = Math.max(1, Number(guestItem.quantity || 1));
      const existingQty = existingByVariant.get(String(guestItem.variantId)) ?? 0;
      const qtyToAdd = existingQty === 0 ? desiredQty : 0;
      if (qtyToAdd <= 0) continue;

      const added = await addCartItem({
        productId: guestItem.productId,
        variantId: guestItem.variantId,
        quantity: qtyToAdd,
      });
      if (added?.success && added.data) {
        latestPayload = added.data;
      }
    }
    return latestPayload;
  }, []);

  const refresh = useCallback(async () => {
    const version = mutationVersion.current;
    try {
      const response = await getCart();
      if (version !== mutationVersion.current || pendingMutations.current > 0) return;

      let normalized = response?.success ? normalizeCartPayload(response.data) : emptyCart;

      // If logged out and the server guest cart is empty (e.g. rotated cookie/new browser session),
      // restore persisted guest items from localStorage so the user's bag never disappears.
      if (!isAuthenticated && normalized.items.length === 0) {
        const storedGuest = readGuestStorage();
        if (storedGuest.length > 0) {
          const replayed = await replayLocalGuestItems([], storedGuest);
          if (replayed) {
            normalized = normalizeCartPayload(replayed);
          } else {
            normalized = { _id: "", ...recomputeCart(storedGuest, null) };
          }
        }
      }

      commitCart(normalized);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, commitCart, replayLocalGuestItems]);

  const mergeGuestCartOnLogin = useCallback(async () => {
    setIsLoading(true);
    try {
      const localGuestItems = readGuestStorage();
      let mergedCart = null;

      // 1. Merge MongoDB sessionId guest cart into authenticated user cart.
      const mergeRes = await mergeCartRequest().catch(() => null);
      if (mergeRes?.success && mergeRes.data?.cart) {
        mergedCart = normalizeCartPayload(mergeRes.data);
      }

      // 2. Fetch authoritative user cart if merge returned no populated cart payload.
      if (!mergedCart) {
        const currentRes = await getCart().catch(() => null);
        if (currentRes?.success && currentRes.data) {
          mergedCart = normalizeCartPayload(currentRes.data);
        }
      }

      // 3. Replay any remaining items from localStorage if the sessionId didn't carry them.
      if (!mergeRes?.data?.merged && localGuestItems.length > 0) {
        const replayed = await replayLocalGuestItems(mergedCart?.items ?? [], localGuestItems);
        if (replayed) {
          mergedCart = normalizeCartPayload(replayed);
        }
      }

      clearGuestStorage();
      if (mergedCart) {
        commitCart(mergedCart, { persistGuest: false });
      } else {
        await refresh();
      }
    } finally {
      setIsLoading(false);
    }
  }, [commitCart, refresh, replayLocalGuestItems]);

  useEffect(() => {
    if (authLoading) return;
    const prevAuth = prevAuthRef.current;
    prevAuthRef.current = isAuthenticated;

    // Transition from guest -> authenticated triggers cart merge immediately.
    if (prevAuth === false && isAuthenticated === true) {
      void mergeGuestCartOnLogin();
      return;
    }

    // Initial mount as authenticated user still checks localStorage in case user logged in via redirect/new page.
    if (prevAuth === null && isAuthenticated === true && readGuestStorage().length > 0) {
      void mergeGuestCartOnLogin();
      return;
    }

    void refresh();
  }, [authLoading, isAuthenticated, mergeGuestCartOnLogin, refresh]);

  useEffect(() => {
    const timers = qtyTimersRef.current;
    return () => {
      timers.forEach((timerId) => clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const mutate = useCallback(
    async (request, { resetOnEmpty = false } = {}) => {
      const version = ++mutationVersion.current;
      pendingMutations.current += 1;
      try {
        const response = await request;
        if (version === mutationVersion.current && response.success) {
          if (response.data) {
            commitCart(normalizeCartPayload(response.data));
          } else if (resetOnEmpty) {
            commitCart(emptyCart);
          }
        }
        return response;
      } finally {
        pendingMutations.current -= 1;
      }
    },
    [commitCart],
  );

  const addItem = useCallback(
    async (productId, variantId, quantity = 1) => {
      const response = await mutate(addCartItem({ productId, variantId, quantity }));
      if (response.success) toast.success("Added to your bag");
      else toast.error(response.message ?? "Could not add item");
      return Boolean(response.success);
    },
    [mutate],
  );

  /**
   * Optimistic UI update + per-variant debounced sync so rapid '+' / '-' clicks
   * update immediately with zero lag and coalesce into one backend request.
   */
  const updateQuantity = useCallback(
    (variantId, nextQuantity) => {
      const currentCart = cartRef.current;
      const targetItem = currentCart.items.find((item) => item.variantId === variantId);
      if (!targetItem) return Promise.resolve();

      const maxQty = Math.max(1, Number(targetItem.stock ?? 99));
      const clampedQty = Math.min(maxQty, Math.max(1, Number(nextQuantity || 1)));
      if (clampedQty === targetItem.quantity) return Promise.resolve();

      const optimisticItems = currentCart.items.map((item) =>
        item.variantId === variantId ? { ...item, quantity: clampedQty } : item,
      );
      const optimisticCart = {
        ...currentCart,
        ...recomputeCart(optimisticItems, currentCart.appliedCoupon, currentCart.summary),
      };

      cartRef.current = optimisticCart;
      setCart(optimisticCart);
      if (!isAuthenticated) {
        writeGuestStorage(optimisticCart.items);
      }

      const prevTimer = qtyTimersRef.current.get(variantId);
      if (prevTimer) clearTimeout(prevTimer);

      const nextSeq = (qtySeqRef.current.get(variantId) ?? 0) + 1;
      qtySeqRef.current.set(variantId, nextSeq);

      return new Promise((resolve) => {
        const timerId = setTimeout(() => {
          qtyTimersRef.current.delete(variantId);
          pendingMutations.current += 1;
          updateCartItem(variantId, { quantity: clampedQty })
            .then((response) => {
              if (qtySeqRef.current.get(variantId) !== nextSeq) {
                resolve(response);
                return;
              }
              if (response?.success && response.data) {
                commitCart(normalizeCartPayload(response.data));
              } else {
                const rollback = committedCartRef.current;
                cartRef.current = rollback;
                setCart(rollback);
                if (!isAuthenticated) writeGuestStorage(rollback.items);
                toast.error(response?.message ?? "Could not update quantity");
              }
              resolve(response);
            })
            .catch(() => {
              if (qtySeqRef.current.get(variantId) === nextSeq) {
                const rollback = committedCartRef.current;
                cartRef.current = rollback;
                setCart(rollback);
                if (!isAuthenticated) writeGuestStorage(rollback.items);
                toast.error("Could not update quantity");
              }
              resolve({ success: false });
            })
            .finally(() => {
              pendingMutations.current = Math.max(0, pendingMutations.current - 1);
            });
        }, QTY_DEBOUNCE_MS);
        qtyTimersRef.current.set(variantId, timerId);
      });
    },
    [commitCart, isAuthenticated],
  );

  const removeItem = useCallback(
    async (variantId) => {
      const prevTimer = qtyTimersRef.current.get(variantId);
      if (prevTimer) {
        clearTimeout(prevTimer);
        qtyTimersRef.current.delete(variantId);
      }
      const response = await mutate(removeCartItem(variantId));
      if (response.success) toast.success("Item removed");
      else toast.error(response.message ?? "Could not remove item");
    },
    [mutate],
  );

  const applyCoupon = useCallback(
    async (code) => {
      const response = await mutate(applyCartCoupon(code));
      if (response.success) toast.success(`Coupon ${code.toUpperCase()} applied`);
      else toast.error(response.message ?? "Invalid coupon");
      return Boolean(response.success);
    },
    [mutate],
  );

  const removeCoupon = useCallback(async () => {
    const response = await mutate(removeCartCoupon());
    if (response.success) toast.success("Coupon removed");
  }, [mutate]);

  const clearCart = useCallback(async () => {
    qtyTimersRef.current.forEach((timerId) => clearTimeout(timerId));
    qtyTimersRef.current.clear();
    clearGuestStorage();
    await mutate(clearCartRequest(), { resetOnEmpty: true });
  }, [mutate]);

  const value = useMemo(
    () => ({
      cart,
      summary: cart.summary,
      isLoading,
      refresh,
      addItem,
      updateQuantity,
      removeItem,
      applyCoupon,
      removeCoupon,
      clearCart,
    }),
    [cart, isLoading, refresh, addItem, updateQuantity, removeItem, applyCoupon, removeCoupon, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
